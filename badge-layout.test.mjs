import {test} from 'node:test'
import assert from 'node:assert/strict'
import {placeBadges} from './badge-layout.mjs'
test('badges avoid artwork and each other within viewport',()=>{
 const boxes=placeBadges([{x:170,y:100,w:80},{x:170,y:100,w:80}], [{x:140,y:70,w:80,h:80}],{w:600,h:300})
 for(const b of boxes){assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=600&&b.y+b.h<=300);assert.ok(b.x+b.w<=140||b.x>=220||b.y+b.h<=70||b.y>=150)}
 assert.ok(boxes[0].x+boxes[0].w<=boxes[1].x||boxes[1].x+boxes[1].w<=boxes[0].x||boxes[0].y+boxes[0].h<=boxes[1].y||boxes[1].y+boxes[1].h<=boxes[0].y)
})
test('ten concurrent names fit without overlapping on a busy board',()=>{
 const points=Array.from({length:10},(_,i)=>({x:260+i*12,y:150,w:70+i*2}))
 const artwork=[{x:170,y:110,w:260,h:80}]
 const boxes=placeBadges(points,artwork,{w:800,h:500})
 for(let i=0;i<boxes.length;i++)for(const b of [...artwork,...boxes.slice(0,i)]){
  const a=boxes[i]
  assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y)
 }
})
test('fully occupied viewport routes every concurrent marker to the outside shelf',()=>{
 assert.deepEqual(placeBadges([{x:90,y:70,w:70},{x:120,y:80,w:90}],[{x:0,y:0,w:320,h:180}],{w:320,h:180}),[null,null])
})

test('a name wider than the viewport uses the shelf instead of being clipped',()=>{
 assert.deepEqual(placeBadges([{x:20,y:20,w:321}],[],{w:320,h:180}),[null])
})

test('straight dimension lines remain visible beside a badge',()=>{
 const [box]=placeBadges([{x:80,y:110,w:80}],[{x:100,y:20,w:0,h:180},{x:0,y:90,w:200,h:0}],{w:400,h:240})
 assert.ok(box)
 assert.ok(box.x+box.w<=96||box.x>=104||box.y>=204)
 assert.ok(box.y+box.h<=86||box.y>=94||box.x>=204)
})

test('a large floor plan leaves a usable margin beyond the local search',()=>{
 const [badge]=placeBadges([{x:800,y:480,w:75}],[{x:0,y:0,w:1600,h:910}],{w:1600,h:980})
 assert.ok(badge && badge.y>=914 && badge.y+badge.h<=980)
})
