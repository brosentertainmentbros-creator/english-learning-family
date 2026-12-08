const assert=require('node:assert/strict');
const rows=require('./content.json');
assert.equal(rows.length,396);
assert.equal(new Set(rows.map(r=>r[0])).size,396);
for(let grade=1;grade<=12;grade++)assert.equal(rows.filter(r=>r[1]===grade).length,33);
for(const [id,grade,topic,skill,prompt,raw,correct,explanation,audio] of rows){
 const opts=JSON.parse(raw);assert.equal(opts.length,4,id);assert.equal(new Set(opts).size,4,id);assert.ok(correct>=0&&correct<4,id);assert.ok(prompt&&explanation&&topic&&skill,id);if(skill==='Nghe')assert.equal(opts[correct],audio,id);
}
console.log('PASS: 396 unique questions, 12 grades, 4 distinct choices and valid keys.');
