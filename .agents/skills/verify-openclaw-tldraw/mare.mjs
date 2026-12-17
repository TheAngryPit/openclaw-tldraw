import assert from 'node:assert/strict'
import {examples} from '../../../examples/mare/catalog.mjs'
import {mkdirSync} from 'node:fs'

export async function drive(a,b){
 const root='proof/mare/'
 mkdirSync(root,{recursive:true})
 const button=(p,name)=>p.getByRole('button',{name,exact:true}).filter({visible:true}).first()
 const lib=async p=>{await button(p,'Library').click();await p.getByLabel('Title',{exact:true}).waitFor()}
 const shot=async(p,id)=>p.screenshot({path:root+id+'.png'})
 const board=p=>p.locator('.oc-board:visible').first()
 const ready=async(p,name)=>{
   await p.locator('.oc-library').waitFor({state:'hidden',timeout:5500})
   await board(p).getByText(name,{exact:true}).first().waitFor({timeout:8000})
   await board(p).locator('.tl-shape').first().waitFor()
   await button(p,'Fit board').click()
   await p.waitForTimeout(480)
 }
 const show=async(p,name,create)=>{
   await lib(p)
   if(create){
     await p.locator('.oc-library summary').click()
     await button(p.locator('.oc-library details'),name).click()
   }else await button(p.locator('.oc-library'),name).click()
   await ready(p,name)
 }
 try{
 await a.bringToFront()
 for(const p of [a,b])await p.emulateMedia({colorScheme:'dark'})
 for(const {id,name} of examples){
   await show(a,name,true)
   if(id==='mare-studio'){
     await show(b,name,false)
     const shapes=p=>board(p).locator('.tl-shape')
     const ids=async p=>shapes(p).evaluateAll(ns=>ns.map(n=>n.dataset.shapeId).sort())
     const original=await ids(a)
     assert.equal(original.length,19)
     assert.deepEqual(await ids(b),original)
     const thread=p=>board(p).locator('.tlui-cmt-canvas-pin__marker').first()
     const input=p=>board(p).locator('.tlui-cmt-composer [contenteditable=true]:visible').last()
     await board(a).locator('button[title*="Comment"]:visible,button[aria-label*="Comment"]:visible').first().click()
     await board(a).locator('.tl-canvas').first().click({position:{x:165,y:210}})
     await input(a).fill('Same wave on the apron?')
     await a.keyboard.press('Enter')
     await thread(b).click()
     await b.getByText('Same wave on the apron?',{exact:true}).first().waitFor()
     await input(b).fill('In red, on the pocket.')
     await b.keyboard.press('Enter')
     await thread(a).waitFor()
     if(!await input(a).isVisible())await thread(a).click()
     await a.getByText('In red, on the pocket.',{exact:true}).first().waitFor()
     await shot(a,'thread')
     const draw=async(p,x)=>{
       await p.keyboard.press('Escape')
       await board(p).locator('[data-testid="tools.draw"]:visible').first().click()
       const r=await board(p).locator('.tl-canvas').first().boundingBox()
       await p.mouse.move(r.x+x,r.y+125)
       await p.mouse.down()
       for(let j=1;j<=36;j++)await p.mouse.move(r.x+x+j*2,r.y+125+Math.sin(j/9)*12)
       await p.mouse.up()
     }
     await Promise.all([draw(a,75),draw(b,254)])
     for(const p of [a,b])await p.waitForFunction(()=>document.querySelectorAll('.oc-board .tl-shape').length===21)
     const edited=await ids(a)
     assert.deepEqual(await ids(b),edited)
     await shot(b,'guest')
     await lib(b)
     await button(b,'Main').click()
     await board(b).locator('header strong').filter({hasText:'Local board'}).waitFor()
     await show(b,name,false)
     assert.deepEqual(await ids(b),edited)
     await thread(b).click()
     await b.getByText('In red, on the pocket.',{exact:true}).first().waitFor()
     console.log('Matched shape IDs on both editors and after reopen. Cross-client comments and two strokes passed.')
   }
   await button(a,'Fullscreen').click()
   await a.waitForTimeout(430)
   const n=await board(a).locator('.tl-shape').count()
   assert.ok(n>0,id)
   if(id==='mare-lamp'){
     await button(a,'Brass').click()
     await show(b,name,false)
     await board(b).locator('button[aria-pressed=true]').filter({hasText:'Brass'}).first().waitFor()
   }
   console.log(id,n)
   await shot(a,id)
   await button(a,'Fullscreen').click()
   await a.waitForTimeout(200)
 }
 }finally{await shot(a,'last');await shot(b,'lastGuest')}
}
