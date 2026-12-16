import {ask} from './terra-ask.mjs'
import assert from 'node:assert/strict'
export const request=process.argv[2]||'Draw a playful sailboat on waves below a sunny sky with birds. Make one cohesive two-color sketch.'
export const plan=await ask('lead',request+' Divide the drawing into two complementary simultaneous freehand tasks for main and scout, sharing one page in pixels x=70..590 y=80..480. Provide specific coordinates and anchors to align their artwork. Return {"main":"brief","scout":"brief"}.')
log('division',plan)
export const agents=['main','scout']
export async function draw(id,review){
 const lines=await ask(id,JSON.stringify({request,plan,review})+(review?' These are both agents accepted strokes. Review them as a whole. Add exactly ONE small complementary detail to your own part, no duplicates. Return {"lines":[[[x,y],[x,y],...]]} as integers. You are '+id:' You are '+id+'. Draw ONLY your assignment as 4-10 clean polylines, smooth curves with sufficient points. Return {"lines":[[[x,y],[x,y]],...]} using absolute page coordinates, integers only. No labels.'))
 assert.ok(lines.lines.length>=(review?1:2)&&lines.lines.length<=50)
 return lines.lines.map(line=>{
 assert.ok(line.length>=2&&line.length<=500)
 return {op:'draw',color:id==='main'?'blue':'orange',x:0,y:0,points:line.map(([x,y])=>{assert.ok(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<=700&&y>=0&&y<=600);return {x,y}})}
 })
}
