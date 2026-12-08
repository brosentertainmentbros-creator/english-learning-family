-- Run once in a new Supabase project (SQL Editor). No private data belongs in Git.
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 nickname text not null check(length(nickname) between 1 and 40),
 grade int not null check(grade between 1 and 12),
 created_at timestamptz not null default now()
);
create table public.admins (id uuid primary key references auth.users(id) on delete cascade);
create table public.questions (
 id text primary key, grade int not null check(grade between 1 and 12),
 topic text not null, skill text not null, prompt text not null,
 options jsonb not null, correct int not null check(correct between 0 and 3),
 explanation text not null, audio text
);
create table public.tasks (
 id uuid primary key default gen_random_uuid(), student uuid not null references public.profiles(id) on delete cascade,
 day date not null, grade int not null, kind text not null check(kind in ('daily','practice')),
 question_ids text[] not null, created_at timestamptz default now(), unique(id,student)
);
create unique index one_daily on public.tasks(student,day) where kind='daily';
create table public.attempts (
 id uuid primary key default gen_random_uuid(), task uuid not null unique references public.tasks(id) on delete cascade,
 student uuid not null references public.profiles(id) on delete cascade, answers jsonb not null,
 score int not null, total int not null, submitted_at timestamptz not null default now()
);
create index attempts_student on public.attempts(student,submitted_at desc);
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.questions enable row level security;
alter table public.tasks enable row level security;
alter table public.attempts enable row level security;
create policy own_profile_read on public.profiles for select to authenticated using(id=auth.uid());
create policy own_profile_insert on public.profiles for insert to authenticated with check(id=auth.uid());
create policy own_profile_update on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy own_tasks on public.tasks for select to authenticated using(student=auth.uid());
create policy own_attempts on public.attempts for select to authenticated using(student=auth.uid());
revoke all on public.questions,public.admins,public.tasks,public.attempts from anon,authenticated;
grant select on public.tasks,public.attempts to authenticated;
grant select,insert,update on public.profiles to authenticated;

create function public.vn_today() returns date language sql stable set search_path='' as $$
 select (now() at time zone 'Asia/Ho_Chi_Minh')::date
$$;
create function public.is_admin() returns boolean language sql security definer stable set search_path='' as $$
 select exists(select 1 from public.admins where id=auth.uid())
$$;
create function public.start_task(p_grade int default null,p_topic text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.profiles; t public.tasks; ids text[]; target int; mode text;
begin
 select * into p from public.profiles where id=auth.uid();
 if not found then raise exception 'Profile required'; end if;
 mode:=case when p_grade is null then 'daily' else 'practice' end;
 target:=coalesce(p_grade,p.grade);
 if target not between 1 and 12 then raise exception 'Invalid grade'; end if;
 if mode='daily' then
  select * into t from public.tasks where student=p.id and day=public.vn_today() and kind='daily';
 end if;
 if t.id is null then
  -- Prioritize past mistakes and mix with new questions of the selected grade.
  with recent as (
   select distinct key qid from public.attempts a cross join lateral jsonb_each(a.answers) e
   join public.questions q on q.id=e.key
   where a.student=p.id and a.submitted_at>now()-interval '30 days' and (e.value#>>'{}')::int<>q.correct
  ), candidates as (
   select q.id, case when r.qid is not null then 0 else 1 end priority,
   case when mode='practice' then md5(q.id||random()::text) else md5(q.id||public.vn_today()::text||p.id::text) end ordering
   from public.questions q left join recent r on r.qid=q.id
   where q.grade=target and (p_topic is null or q.topic=p_topic)
  ) select array_agg(id order by priority,ordering) into ids from
   (select * from candidates order by priority,ordering limit 10) c;
  if coalesce(cardinality(ids),0)=0 then raise exception 'No questions'; end if;
  insert into public.tasks(student,day,grade,kind,question_ids) values(p.id,public.vn_today(),target,mode,ids)
   on conflict(student,day) where kind='daily' do nothing returning * into t;
  if t.id is null then select * into t from public.tasks where student=p.id and day=public.vn_today() and kind='daily'; end if;
 end if;
 return jsonb_build_object('id',t.id,'grade',t.grade,'kind',t.kind,'day',t.day,
 'completed',exists(select 1 from public.attempts where task=t.id),
 'questions',(select jsonb_agg(jsonb_build_object('id',q.id,'topic',q.topic,'skill',q.skill,'prompt',q.prompt,'options',q.options,'audio',q.audio) order by array_position(t.question_ids,q.id)) from public.questions q where q.id=any(t.question_ids)));
end $$;
create function public.submit_task(p_task uuid,p_answers jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.tasks; a public.attempts; result jsonb; points int;
begin
 select * into t from public.tasks where id=p_task and student=auth.uid() for update;
 if not found then raise exception 'Task not found'; end if;
 select * into a from public.attempts where task=t.id;
 if not found then
  if p_answers is null or jsonb_typeof(p_answers)<>'object' then raise exception 'Invalid answers'; end if;
  if (select count(*) from jsonb_object_keys(p_answers))<>cardinality(t.question_ids) or exists(select 1 from unnest(t.question_ids) as z(qid) where not (p_answers ? z.qid) or coalesce(p_answers->>z.qid,'') !~ '^[0-3]$') then raise exception 'Answer all questions'; end if;
  select count(*) into points from public.questions q where q.id=any(t.question_ids) and (p_answers->>q.id)::int=q.correct;
  insert into public.attempts(task,student,answers,score,total) values(t.id,t.student,p_answers,points,cardinality(t.question_ids)) returning * into a;
 end if;
 select jsonb_agg(jsonb_build_object('id',q.id,'prompt',q.prompt,'topic',q.topic,'correct',q.correct,'answer',a.answers->q.id,'options',q.options,'explanation',q.explanation) order by array_position(t.question_ids,q.id)) into result from public.questions q where q.id=any(t.question_ids);
 return jsonb_build_object('score',a.score,'total',a.total,'review',result);
end $$;
create function public.learning_history() returns jsonb language sql security definer stable set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(x) order by x.submitted_at desc),'[]'::jsonb) from (
 select a.id,a.task,a.score,a.total,a.submitted_at,t.grade,t.kind,t.day from public.attempts a join public.tasks t on t.id=a.task where a.student=auth.uid() order by a.submitted_at desc limit 200) x
$$;
create function public.admin_report(p_day date default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare d date:=coalesce(p_day,public.vn_today());
begin
 if not public.is_admin() then raise exception 'Forbidden'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(r) order by r.nickname),'[]'::jsonb) from (
 select p.id,p.nickname,p.grade,p.created_at,
 case when exists(select 1 from public.tasks t join public.attempts a on a.task=t.id where t.student=p.id and t.day=d and t.kind='daily') then 'completed'
 when exists(select 1 from public.tasks t where t.student=p.id and t.day=d) then 'started' else 'not_started' end status,
 (select count(*) from public.attempts a where a.student=p.id and (a.submitted_at at time zone 'Asia/Ho_Chi_Minh')::date=d) completed_count,
 (select round(avg(100.0*a.score/a.total)) from public.attempts a where a.student=p.id and (a.submitted_at at time zone 'Asia/Ho_Chi_Minh')::date=d) average,
 (select max(a.submitted_at) from public.attempts a where a.student=p.id) last_submission,
 (select coalesce(jsonb_agg(to_jsonb(h) order by h.submitted_at desc),'[]'::jsonb) from (select a.score,a.total,a.submitted_at,t.grade,t.kind,t.day from public.attempts a join public.tasks t on t.id=a.task where a.student=p.id order by a.submitted_at desc limit 100) h) history
 from public.profiles p where not exists(select 1 from public.admins ad where ad.id=p.id)
 ) r);
end $$;
revoke execute on function public.vn_today(),public.is_admin(),public.start_task(int,text),public.submit_task(uuid,jsonb),public.learning_history(),public.admin_report(date) from public,anon;
grant execute on function public.is_admin(),public.start_task(int,text),public.submit_task(uuid,jsonb),public.learning_history(),public.admin_report(date) to authenticated;

revoke all on public.profiles from anon;
create schema if not exists english_private;
revoke all on schema english_private from public, anon;
grant usage on schema english_private to authenticated;
alter function public.is_admin() set schema english_private;
alter function public.start_task(int,text) set schema english_private;
alter function public.submit_task(uuid,jsonb) set schema english_private;
alter function public.learning_history() set schema english_private;
alter function public.admin_report(date) set schema english_private;
create function public.is_admin() returns boolean language sql stable security invoker set search_path='' as $$ select english_private.is_admin() $$;
create function public.start_task(p_grade int default null,p_topic text default null) returns jsonb language sql security invoker set search_path='' as $$ select english_private.start_task(p_grade,p_topic) $$;
create function public.submit_task(p_task uuid,p_answers jsonb) returns jsonb language sql security invoker set search_path='' as $$ select english_private.submit_task(p_task,p_answers) $$;
create function public.learning_history() returns jsonb language sql stable security invoker set search_path='' as $$ select english_private.learning_history() $$;
create function public.admin_report(p_day date default null) returns jsonb language sql security invoker set search_path='' as $$ select english_private.admin_report(p_day) $$;
revoke execute on function public.is_admin(),public.start_task(int,text),public.submit_task(uuid,jsonb),public.learning_history(),public.admin_report(date) from public,anon;
grant execute on function public.is_admin(),public.start_task(int,text),public.submit_task(uuid,jsonb),public.learning_history(),public.admin_report(date) to authenticated;
