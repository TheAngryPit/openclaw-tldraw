import {annotation,setPlan} from './fixture.mjs'
import assert from 'node:assert/strict'
export async function run(a,b,shape){
 await a.bringToFront()
 await shape(a,'r',75,110,220,90,'Checkout')
 await a.locator('.tl-canvas:visible').first().click({position:{x:50,y:60}})
 await a.keyboard.press('Control+a')
 const make=a.getByRole('button',{name:'Make prototype'})
 await make.click()
 await a.getByText(/^Give This conversation/).waitFor()
 await a.getByLabel('This conversation',{exact:true}).click()
 const access=a.locator('select[aria-label^="Board access for "]').first()
 await access.selectOption('full')
 await a.getByRole('button',{name:'Done',exact:true}).first().click()
 const actions=[]
 for(const [as,text,x] of [['cart','Cart',400],['paid','Confirmed',850]])
   actions.push({op:'frame',as,text,x,y:60,w:320,h:300})
 for(const [as,text,x,to,target] of [['buy','Checkout',450,'cart','paid'],['again','Return',900,'paid','cart']]){
   actions.push({op:'geo',as,text,x,y:180,w:210,h:70,color:'blue',fill:'semi'},
   {op:'reparent',id:as,to},{op:'navigate',id:as,to:target})
 }
 setPlan({actions:[...actions,{op:'fit'}]})
 await a.getByLabel('Prototype instructions').fill('Use Cart and Confirmed screens')
 await make.click()
 const jump=(p,name)=>p.getByRole('button',{name:'Preview '+name,exact:true}).first()
 await jump(a,'Confirmed').waitFor({timeout:process.argv.includes('--terra')?180000:30000})
 assert.match(await annotation.promise,/^data:image\//)
 await a.locator('.oc-board:visible').first().screenshot({path:'proof/prototype.png'})
 await jump(a,'Confirmed').click()
 await jump(a,'Cart').click()
 await b.bringToFront()
 await b.getByRole('button',{name:'Fit board'}).first().click()
 await jump(b,'Confirmed').click()
 await jump(b,'Cart').click()
 await b.locator('.oc-board:visible').first().screenshot({path:'proof/prototype-peer.png'})
 await a.bringToFront()
 const id=await jump(a,'Confirmed').getAttribute('data-source')
 const checkout=a.locator('.oc-board .tl-shape[data-shape-id="'+id+'"]').first()
 const box=await checkout.boundingBox()
 await a.mouse.click(box.x+2,box.y+box.height/2)
 await a.getByRole('button',{name:'Revise prototype'}).waitFor()
 await a.getByLabel('Prototype instructions').fill('Rename this button to Pay now')
 await a.getByRole('button',{name:'Revise prototype'}).click()
 for(const page of [a,b]){
   await page.bringToFront()
   await page.locator('[data-shape-id="'+id+'"]').filter({hasText:'Pay now'}).first().waitFor({timeout:120000})
   await jump(page,'Confirmed').click()
 }
 console.log('Both clients received the new label on the same shape and followed its preserved link')
 console.log('Selection sent to test provider. Both clients followed both links.')
}
