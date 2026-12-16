import {ask} from './terra-ask.mjs'
import {writeFileSync} from 'node:fs'
const request='Collaboratively draw a beautiful blue sailboat with a warm sun, birds and waves. Transform it progressively into a hand-drawn lowercase tldraw across the top, a multiplication cross centered underneath and a red OpenClaw lobster symbol below, with two claws, dark eyes and antennae.'
const plan=await ask('lead',request+' Plan two simultaneous agent parts for each phase. Board usable x=100..700 y=75..540, centered at x400. Provide anchors. Have main draw boat then lettering, scout sky and sea then lobster. Assign the cross too. Use freehand polylines. Return {"main":"brief","scout":"brief"}.')
console.log(plan)
writeFileSync('proof/film-plan.json',JSON.stringify({request,plan}))
