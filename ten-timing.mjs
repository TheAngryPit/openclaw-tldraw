import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const rows=readFileSync('proof/ten.log','utf8').trim().split(/\r?\n/).map(x=>x.split(' '))
const {roles}=JSON.parse(readFileSync('proof/ten-plan.json'))
const intervals=(start,end,stage)=>roles.map(role=>{
 const times=kind=>rows.filter(r=>r[1]===role&&r[2]===kind&&(stage===undefined||+r[3]===stage)).map(r=>Date.parse(r[0]))
 return [Math.min(...times(start)),Math.max(...times(end))]
})
function overlap(spans){
 const ms=Math.min(...spans.map(s=>s[1]))-Math.max(...spans.map(s=>s[0]))
 assert.ok(ms>0)
 return ms
}
const summary={models:rows.filter(r=>r[2]==='finished'&&r[3]==='gpt-6.1-terra').map(r=>r[1]),inferenceOverlapMs:overlap(intervals('start','finished'))}
assert.deepEqual(new Set(summary.models),new Set(roles))
for(const stage of [0,1]){
 const spans=intervals('stroke','confirmed',stage)
 summary[stage?'logo':'boat']={commonWindowMs:overlap(spans),confirmed:rows.filter(r=>r[2]==='confirmed'&&+r[3]===stage).length,first:new Date(Math.min(...spans.map(s=>s[0]))),last:new Date(Math.max(...spans.map(s=>s[1])))}
}
console.log(summary)
writeFileSync('proof/ten-timing.json',JSON.stringify(summary,null,2))
