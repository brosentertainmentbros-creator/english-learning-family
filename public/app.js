'use strict';
const app=document.querySelector('#app'),nav=document.querySelector('#nav');
const cfg=window.ENGLISH_CONFIG||{};
let session=null,profile=null,admin=false,task=null,answers={},position=0,history=[],busy=false;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateVN=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dt=x=>x?new Date(x).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
const grades=Array.from({length:12},(_,i)=>i+1);
const gradeOptions=g=>grades.map(n=>'<option value="'+n+'" '+(n===g?'selected':'')+'>Lớp '+n+'</option>').join('');
const configured=()=>/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg.url||'')&&!!cfg.key;
function save(s){session=s;try{if(s)localStorage.setItem('eg-session',JSON.stringify(s));else localStorage.removeItem('eg-session')}catch{}}
function message(e){let el=document.querySelector('#error');if(!el){el=document.createElement('p');el.id='error';app.prepend(el)}el.className='error';el.textContent=e.message||String(e)}
async function api(path,method='GET',data,auth=true,retry=true){
 const res=await fetch(cfg.url+path,{method,headers:{apikey:cfg.key,...(auth&&session?{Authorization:'Bearer '+session.access_token}:{}),'Content-Type':'application/json',Prefer:'return=representation'},body:data===undefined?undefined:JSON.stringify(data)});
 if(res.status===401&&auth&&session?.refresh_token&&retry){await refresh();return api(path,method,data,auth,false)}
 const raw=await res.text();let json;try{json=JSON.parse(raw)}catch{json=raw}
 if(!res.ok)throw Error(json?.message||json?.msg||json?.error_description||'Yêu cầu không thành công ('+res.status+')');
 return json;
}
async function refresh(){save(await api('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:session.refresh_token},false,false))}
const rpc=(name,data={})=>api('/rest/v1/rpc/'+name,'POST',data);
let modalOpen=false;
function toast(content,type='info'){const box=document.querySelector('#toast');box.textContent=content;box.className='toast show '+type;clearTimeout(toast.timer);toast.timer=setTimeout(()=>box.className='toast',3000)}
function popup({icon='✨',title,body,primary='Tiếp tục',secondary='',onPrimary=()=>{},onSecondary=()=>{}}){
 const d=document.querySelector('#popup');if(d.open)d.close();d.innerHTML='<div class="modal-icon">'+esc(icon)+'</div><h2>'+esc(title)+'</h2><p class="muted">'+esc(body)+'</p><div class="modal-actions"><button id="modalPrimary">'+esc(primary)+'</button>'+(secondary?'<button class="secondary" id="modalSecondary">'+esc(secondary)+'</button>':'')+'</div>';
 d.querySelector('#modalPrimary').onclick=()=>{d.close();onPrimary()};if(secondary)d.querySelector('#modalSecondary').onclick=()=>{d.close();onSecondary()};d.showModal();
}
function celebrate(){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const el=document.querySelector('#confetti');el.replaceChildren();for(let i=0;i<32;i++){const s=document.createElement('i');s.style.setProperty('--x',Math.random()*100+'%');s.style.setProperty('--delay',Math.random()*.5+'s');s.style.setProperty('--h',Math.floor(Math.random()*360));s.style.setProperty('--spin',Math.random()*720+'deg');el.appendChild(s)}setTimeout(()=>el.replaceChildren(),2200)}
async function run(fn){if(busy)return;busy=true;document.body.classList.add('working');try{await fn()}catch(e){message(e);toast(e.message||'Có lỗi xảy ra','danger')}finally{busy=false;document.body.classList.remove('working')}}
function authPage(signup=false){
 nav.innerHTML='';document.body.dataset.page='auth';
 app.innerHTML='<section class="hero"><p class="pill" style="color:#175b4a">LỚP 1 – LỚP 12</p><div class="hero-orbit" aria-hidden="true"><span>ABC</span><span>✦</span><span>🎧</span><span>📚</span><strong>🌱</strong></div><h1>Mỗi ngày giỏi hơn một chút.</h1><p class="muted">Học theo lớp của em, luyện thêm bất kỳ khối nào và theo dõi kết quả qua từng ngày.</p></section><form class="card auth" id="auth"><h2>'+(signup?'Tạo tài khoản':'Chào mừng trở lại!')+'</h2><p class="muted">'+(signup?'Chọn tên đăng nhập từ 3–24 ký tự, không dấu. Không cần địa chỉ email cá nhân. Hãy ghi nhớ mật khẩu vì không có email khôi phục.':'Đăng nhập để học tiếp.')+'</p><div id="error"></div><label for="username">Tên đăng nhập</label><input id="username" type="text" required maxlength="'+(signup?'24':'254')+'" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Ví dụ: minh123"><label for="password">Mật khẩu</label><input id="password" type="password" required minlength="8" autocomplete="'+(signup?'new-password':'current-password')+'">'+(signup?'<label for="confirmPassword">Nhập lại mật khẩu</label><input id="confirmPassword" type="password" required minlength="8" autocomplete="new-password">':'')+'<button class="wide" type="submit">'+(signup?'Đăng ký':'Đăng nhập')+'</button><button type="button" class="link wide" id="switch">'+(signup?'Đã có tài khoản? Đăng nhập':'Chưa có tài khoản? Đăng ký')+'</button></form>';
 document.querySelector('#switch').onclick=()=>authPage(!signup);
 document.querySelector('#auth').onsubmit=e=>{e.preventDefault();run(async()=>{
 const username=document.querySelector('#username').value.trim().toLowerCase(),password=document.querySelector('#password').value;
 if(signup&& !/^[a-z0-9_]{3,24}$/.test(username))throw Error('Tên đăng nhập phải có 3–24 ký tự, chỉ gồm chữ không dấu, số và dấu gạch dưới.');
 if(signup&&password!==document.querySelector('#confirmPassword').value)throw Error('Hai mật khẩu chưa giống nhau.');
 if(!username.includes('@')&&!/^[a-z0-9_]{3,24}$/.test(username))throw Error('Tên đăng nhập không hợp lệ.');
 const email=username.includes('@')?username:username+'@english-garden.example.com';
 const result=await api(signup?'/auth/v1/signup':'/auth/v1/token?grant_type=password','POST',{email,password},false);
 if(!result.access_token){message(Error('Chưa thể đăng nhập ngay. Quản trị viên cần hoàn tất cài đặt đăng ký không xác nhận email.'));return}
 save(result);await load();toast(signup?'Chào mừng đến English Garden!':'Đăng nhập thành công','success');
 })};
}
async function load(){
 document.body.dataset.page='learning';const user=await api('/auth/v1/user');
 admin=await rpc('is_admin');
 if(admin){renderNav();await report();return}
 profile=(await api('/rest/v1/profiles?id=eq.'+user.id+'&select=*'))[0];
 if(!profile){setupProfile(user.id);return}
 renderNav();await home();
}
function setupProfile(id){
 document.body.dataset.page='profile';renderNav();app.innerHTML='<form class="card auth" id="profile"><h2>Em học lớp mấy?</h2><p class="muted">Chọn lớp để nhận bài mỗi ngày. Em vẫn có thể học tất cả các lớp khác.</p><label for="nickname">Tên hoặc biệt danh</label><input id="nickname" required maxlength="40"><label for="grade">Lớp hiện tại</label><select id="grade">'+gradeOptions(1)+'</select><button class="wide">Bắt đầu học</button></form>';
 document.querySelector('#profile').onsubmit=e=>{e.preventDefault();run(async()=>{await api('/rest/v1/profiles','POST',{id,nickname:document.querySelector('#nickname').value.trim(),grade:Number(document.querySelector('#grade').value)});await load()})};
}
function renderNav(){
 nav.innerHTML=admin?'<button class="secondary" data-nav="report">Quản trị</button>':profile?'<button class="secondary" data-nav="home">⌂ Hôm nay</button><button class="secondary" data-nav="library">▤ Thư viện</button><button class="secondary" data-nav="history">◷ Lịch sử</button><button class="secondary" data-nav="settings">⚙ Hồ sơ</button>':'';
 nav.innerHTML+='<button class="link" data-nav="logout">Đăng xuất</button>';
}
nav.onclick=e=>{let action=e.target.dataset.nav;if(!action)return;run(async()=>{if(action==='logout'){try{await api('/auth/v1/logout','POST')}finally{save(null);profile=null;admin=false;authPage()}}else if(action==='home')await home();else if(action==='library')library();else if(action==='history'){await getHistory();showHistory()}else if(action==='report')await report();else if(action==='settings')settings()})};
async function getHistory(){history=await rpc('learning_history')}
function weekSummary(){
 const names=['CN','T2','T3','T4','T5','T6','T7'], today=dateVN(), base=new Date(today+'T12:00:00Z'), days=Array.from({length:7},(_,i)=>{let d=new Date(base);d.setUTCDate(d.getUTCDate()-6+i);let key=d.toISOString().slice(0,10);return {key,label:names[d.getUTCDay()],date:d.getUTCDate(),done:history.some(x=>x.day===key&&x.kind==='daily')}}), completed=days.filter(x=>x.done).length;
 return '<section class="card weekly levels"><div class="section-heading"><span class="section-icon">📅</span><div><h3>Lịch học 7 ngày</h3><p class="muted">Hoàn thành '+completed+'/7 bài mỗi ngày trong tuần vừa qua.</p></div></div><div class="week-grid">'+days.map(d=>'<div class="week-day '+(d.done?'done':'')+' '+(d.key===today?'current':'')+'"><small>'+d.label+'</small><b>'+d.date+'</b><span aria-label="'+(d.done?'Đã hoàn thành':'Chưa hoàn thành')+'">'+(d.done?'✓':'·')+'</span></div>').join('')+'</div></section>';
}
async function home(){
 document.body.dataset.page='home';await getHistory();
 const today=history.find(x=>x.day===dateVN()&&x.kind==='daily'),days=new Set(history.map(x=>x.day)).size;
 app.innerHTML='<section class="hero"><p class="pill" style="color:#175b4a">LỚP '+profile.grade+' · '+dateVN()+'</p><div class="hero-orbit" aria-hidden="true"><span>ABC</span><span>✦</span><span>🎧</span><span>📚</span><strong>🌱</strong></div><h1>Chào '+esc(profile.nickname)+'!</h1><p class="muted">Sẵn sàng cho 10 câu hỏi hôm nay chưa? Bài luyện ưu tiên những kiến thức em đã từng trả lời sai.</p><button id="daily" class="secondary">'+(today?'Xem kết quả hôm nay':'Bắt đầu bài hôm nay')+'</button></section><div class="grid levels"><div class="card metric"><div class="metric-icon">📝</div><p class="muted">Bài hôm nay</p><div class="stat">'+(today?today.score+'/'+today.total:'10 câu')+'</div><span class="pill '+(today?'green':'orange')+'">'+(today?'Đã hoàn thành':'Chưa hoàn thành')+'</span></div><div class="card metric"><div class="metric-icon">⭐</div><p class="muted">Tổng số bài đã nộp</p><div class="stat">'+history.length+'</div></div><div class="card metric"><div class="metric-icon">🔥</div><p class="muted">Ngày có bài nộp</p><div class="stat">'+days+'</div></div></div>'+weekSummary()+'<section class="levels"><h2>Học thêm mọi khối lớp</h2><p class="muted">Không bị giới hạn bởi lớp đã đăng ký.</p>'+gradeGrid()+'</section>';
 document.querySelector('#daily').onclick=()=>run(()=>start());
 bindGrades();
}
const gradeTopics=["Màu sắc & đồ vật","Gia đình & động vật","Trường học & bạn bè","Thói quen & thời gian","Địa điểm & kế hoạch","Cuộc sống & trường học","Sức khỏe & cộng đồng","Thiên nhiên & công nghệ","Học tập & nghề nghiệp","Xã hội & môi trường","Giáo dục & phát triển","Hội nhập & tương lai"];
const gradeGrid=()=>[["Tiểu học","🌈","primary",grades.slice(0,5)],["THCS","🚀","middle",grades.slice(5,9)],["THPT","🎓","high",grades.slice(9)]].map(([title,icon,cls,items])=>'<section class="levels grade-section '+cls+'"><div class="section-heading"><span class="section-icon">'+icon+'</span><div><h3>'+title+'</h3><p class="muted">Khám phá và luyện tập theo trình độ</p></div></div><div class="grade-grid">'+items.map(g=>'<button class="grade" data-grade="'+g+'"><span class="grade-number">'+g+'</span><b>Lớp '+g+'</b><span class="grade-topic">'+gradeTopics[g-1]+'</span><span class="grade-action">Luyện ngay ›</span></button>').join('')+'</div></section>').join('');
function bindGrades(){app.querySelectorAll('[data-grade]').forEach(b=>b.onclick=()=>run(()=>start(Number(b.dataset.grade))))}
function library(){document.body.dataset.page='library';app.innerHTML='<h1>Thư viện tiếng Anh</h1><p class="muted">Luyện từ vựng, nghe và ngữ pháp theo lớp. Đây là kho nội dung khởi đầu, chưa phải toàn bộ chương trình.</p>'+gradeGrid();bindGrades()}
function settings(){document.body.dataset.page='settings';app.innerHTML='<form class="card auth" id="settings"><h2>Hồ sơ học tập</h2><label for="nickname">Biệt danh</label><input id="nickname" maxlength="40" required value="'+esc(profile.nickname)+'"><label for="grade">Lớp hiện tại</label><select id="grade">'+gradeOptions(profile.grade)+'</select><button class="wide">Lưu thay đổi</button></form>';document.querySelector('#settings').onsubmit=e=>{e.preventDefault();run(async()=>{const data={nickname:document.querySelector('#nickname').value.trim(),grade:Number(document.querySelector('#grade').value)};await api('/rest/v1/profiles?id=eq.'+profile.id,'PATCH',data);profile={...profile,...data};await home()})}}
async function start(g){
 document.body.dataset.page='quiz';task=await rpc('start_task',{p_grade:g??null});answers={};position=0;
 if(task.completed){showResult(await rpc('submit_task',{p_task:task.id,p_answers:{}}));return}
 quiz();
}
function quiz(){
 document.body.dataset.page='quiz';const q=task.questions[position];app.innerHTML='<section class="quiz"><div class="quiz-header"><span class="pill">'+(task.kind==='daily'?'🔥 Nhiệm vụ hôm nay':'📚 Luyện thêm')+'</span><button class="link" id="exitQuiz">✕ Thoát</button></div><div class="row"><span class="pill">Lớp '+task.grade+' · '+esc(q.skill)+'</span><strong>Câu '+(position+1)+'/'+task.questions.length+'</strong></div><div class="bar"><span style="width:'+((position+1)/task.questions.length*100)+'%"></span></div><div class="card"><p class="muted">'+esc(q.topic)+'</p><h2>'+esc(q.prompt)+'</h2>'+(q.audio?'<button id="listen" class="secondary">🔊 Nghe tiếng Anh</button>':'')+q.options.map((x,i)=>'<button class="option '+(answers[q.id]===i?'selected':'')+'" data-option="'+i+'">'+'<span class="option-letter">'+String.fromCharCode(65+i)+'</span><span>'+esc(x)+'</span>'+'</button>').join('')+'<div class="row"><button id="prev" class="secondary" '+(position===0?'disabled':'')+'>Câu trước</button><button id="next" '+(answers[q.id]===undefined?'disabled':'')+'>'+(position===task.questions.length-1?'Nộp bài':'Tiếp tục')+'</button></div></div></section>';
 document.querySelector('#exitQuiz').onclick=()=>popup({icon:'💭',title:'Thoát bài luyện?',body:'Câu trả lời chưa nộp sẽ không được lưu.',primary:'Tiếp tục học',secondary:'Thoát bài',onSecondary:()=>run(home)});
 if(q.audio)document.querySelector('#listen').onclick=()=>{if(!('speechSynthesis'in window)){message(Error('Trình duyệt không hỗ trợ đọc giọng nói.'));return}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(q.audio);u.lang='en-US';u.rate=.85;speechSynthesis.speak(u)};
 app.querySelectorAll('[data-option]').forEach(b=>b.onclick=()=>{answers[q.id]=Number(b.dataset.option);quiz();toast('Đã chọn đáp án','success')});
 document.querySelector('#prev').onclick=()=>{position--;quiz()};
 document.querySelector('#next').onclick=()=>{if(position<task.questions.length-1){position++;quiz()}else popup({icon:'📝',title:'Sẵn sàng nộp bài?',body:'Em đã trả lời '+Object.keys(answers).length+'/'+task.questions.length+' câu. Hệ thống sẽ chấm và lưu điểm.',primary:'Nộp bài',secondary:'Kiểm tra lại',onPrimary:()=>run(async()=>showResult(await rpc('submit_task',{p_task:task.id,p_answers:answers}),true))})};
}
function showResult(r,justSubmitted=false){
 document.body.dataset.page='result';const percent=Math.round(100*r.score/r.total);app.innerHTML='<div class="quiz"><section class="hero result-hero"><div class="score-ring" style="--score:'+percent+'%"><span>'+percent+'%</span></div><p>HOÀN THÀNH BÀI TẬP</p><h1>'+r.score+'/'+r.total+' câu đúng</h1><p class="muted">Hệ thống đã lưu kết quả. Cùng xem lại đáp án nhé!</p><button id="back" class="secondary">Về trang học</button></section><section class="levels"><h2>Giải thích đáp án</h2>'+r.review.map((q,i)=>'<div class="card '+(q.answer===q.correct?'correct':'wrong')+'"><span class="pill '+(q.answer===q.correct?'green':'red')+'">'+(q.answer===q.correct?'Đúng':'Chưa đúng')+'</span><h3>'+esc(q.prompt)+'</h3><p>Em chọn: '+esc(q.options[q.answer])+'</p><p><b>Đáp án:</b> '+esc(q.options[q.correct])+'</p><p class="muted">'+esc(q.explanation)+'</p><button class="secondary review-detail" data-review="'+i+'">Xem giải thích</button></div>').join('')+'</section></div>';
 document.querySelector('#back').onclick=()=>run(home);
 app.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>{const q=r.review[Number(b.dataset.review)];popup({icon:q.answer===q.correct?'✅':'💡',title:q.answer===q.correct?'Chính xác!':'Cùng học lại nhé!',body:q.prompt+' — Đáp án: '+q.options[q.correct]+'. '+q.explanation,primary:'Đã hiểu'})});
 if(justSubmitted){if(percent>=70)celebrate();popup({icon:percent>=80?'🏆':percent>=50?'🌟':'🌱',title:percent>=80?'Tuyệt vời!':percent>=50?'Làm tốt lắm!':'Cố lên nhé!',body:'Em đạt '+r.score+'/'+r.total+' câu đúng. Điểm đã được lưu. Hãy xem lại những câu chưa đúng để tiến bộ!',primary:'Xem lời giải',secondary:'Về trang học',onSecondary:()=>run(home)})}
}
const historyTable=items=>items.length?'<div class="tablewrap"><table><thead><tr><th>Thời điểm nộp</th><th>Lớp</th><th>Loại bài</th><th>Điểm</th></tr></thead><tbody>'+items.map(x=>'<tr><td>'+esc(dt(x.submitted_at))+'</td><td>'+x.grade+'</td><td>'+(x.kind==='daily'?'Hằng ngày':'Luyện thêm')+'</td><td><b>'+x.score+'/'+x.total+'</b></td></tr>').join('')+'</tbody></table></div>':'<p class="muted">Chưa có bài nộp.</p>';
function showHistory(){document.body.dataset.page='history';app.innerHTML='<h1>Lịch sử học tập</h1><div class="card">'+historyTable(history)+'</div>'}
async function report(day=dateVN()){
 document.body.dataset.page='admin';const records=await rpc('admin_report',{p_day:day});
 app.innerHTML='<section class="hero"><p class="pill" style="color:#175b4a">QUẢN TRỊ · DỮ LIỆU THẬT</p><h1>Tiến độ lớp học</h1><p class="muted">Theo dõi các em học và nộp bài theo từng ngày.</p></section><div class="grid levels">'+[['Học sinh',records.length],['Hoàn thành',records.filter(r=>r.status==='completed').length],['Đã mở bài',records.filter(r=>r.status==='started').length],['Chưa học',records.filter(r=>r.status==='not_started').length]].map(([l,n])=>'<div class="card"><p class="muted">'+l+'</p><div class="stat">'+n+'</div></div>').join('')+'</div><section class="card levels"><div class="grid"><div><label for="day">Ngày xem</label><input id="day" type="date" value="'+esc(day)+'" max="'+dateVN()+'"></div><div><label for="filter">Tìm học sinh</label><input id="filter" placeholder="Tên hoặc biệt danh"></div><div><label for="gradeFilter">Khối lớp</label><select id="gradeFilter"><option value="">Tất cả</option>'+gradeOptions(0)+'</select></div></div><div id="records" class="levels"></div></section>';
 const draw=()=>{const q=document.querySelector('#filter').value.toLowerCase(),g=document.querySelector('#gradeFilter').value;document.querySelector('#records').innerHTML=records.filter(r=>r.nickname.toLowerCase().includes(q)&&(!g||r.grade===Number(g))).map(r=>'<details class="card"><summary>'+esc(r.nickname)+' · Lớp '+r.grade+' <span class="pill '+({completed:'green',started:'orange',not_started:'red'}[r.status])+'">'+({completed:'Hoàn thành',started:'Đã mở bài',not_started:'Chưa học'}[r.status])+'</span></summary><p class="muted">Bài đã nộp: '+r.completed_count+' · Điểm TB: '+(r.average===null?'—':r.average+'%')+' · Nộp gần nhất: '+esc(dt(r.last_submission))+'</p>'+historyTable(r.history)+'</details>').join('')||'<p class="muted">Không có học sinh phù hợp.</p>'};
 document.querySelector('#day').onchange=e=>run(()=>report(e.target.value));document.querySelector('#filter').oninput=draw;document.querySelector('#gradeFilter').onchange=draw;draw();
}
(async()=>{
 if(!configured()){app.innerHTML='<section class="hero"><h1>English Garden</h1><p>Học tiếng Anh từ lớp 1 đến lớp 12.</p></section><div class="card levels"><h2>Đang chờ kết nối cơ sở dữ liệu</h2><p>Quản trị viên cần cấu hình Supabase trước khi đăng ký và học tập. Không có dữ liệu giả.</p></div>';return}
 try{session=JSON.parse(localStorage.getItem('eg-session')||'null')}catch{}
 if(session)try{await load();return}catch(e){save(null)}
 authPage();
})();
