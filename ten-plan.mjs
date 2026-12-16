import {ask} from './terra-ask.mjs'
import {writeFileSync} from 'node:fs'
const roles=['main','scout','nova','atlas','pixel','luna','coral','wave','sky','ember']
const request='Draw together a blue sailboat, waves, warm sun and birds. Then progressively replace it with handwritten lowercase tldraw on top, a centered multiplication sign and a red OpenClaw lobster symbol with two pincers, black eyes and antennae beneath.'
const plan=await ask('lead',request+' Divide BOTH scenes among exactly '+roles.join(', ')+'. Each agent needs 2-4 freehand strokes in EACH scene. Assign one letter each to first six agents, x to seventh, lobster body with eyes to eighth, respective pincers and antennae to last two. Give exact shared anchors for every part in page pixels. Use x=205..700 y=85..550. Center x=450. Boat deck y=365, mast to y=145. Letters x=220..680 y=100..200. Cross y=238..282. Lobster body x=394..506 y=343..490. JSON object keyed by role with short string briefs, no other keys.')
for(const role of roles)if(typeof plan[role]!=='string')throw Error(role)
writeFileSync('proof/ten-plan.json',JSON.stringify({request,plan,roles}))
console.log(plan)
