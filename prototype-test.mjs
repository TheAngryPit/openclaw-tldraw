import {choose} from './picker-fixture.mjs'
import {annotation,setPlan} from './fixture.mjs'
import assert from 'node:assert/strict'
export async function run(a,b,shape,direct=false){
 await a.bringToFront()
 await shape(a,'r',75,110,220,90,'Checkout')
 await a.locator('.tl-canvas:visible').first().click({position:{x:50,y:60}})
 await a.keyboard.press('Control+a')
 const make=a.getByRole('button',{name:'Make prototype'})
 await make.click()
 await a.getByText(/^Give This conversation/).waitFor()
 await a.getByLabel('This conversation',{exact:true}).click()
 await choose(a,'Board access for agent:main:main','Full access')
 await a.getByRole('button',{name:'Done',exact:true}).first().click()
 const actions=[]
 for(const [as,text,x] of [['cart','Cart',400],['paid','Confirmed',850]])
   actions.push({op:'frame',as,text,x,y:60,w:320,h:300})
 for(const [as,text,x,to,target] of [['buy','Checkout',450,'cart','paid'],['again','Return',900,'paid','cart']]){
   actions.push({op:'geo',as,text,x,y:180,w:210,h:70,color:'blue',fill:'semi'},
   {op:'reparent',id:as,to},{op:'navigate',id:as,to:target})
 }
 if(!direct)setPlan({actions:[...actions,{op:'fit'}]})
 await a.getByLabel('Prototype instructions').fill('Use exactly two frames named Cart and Confirmed with one linked geo button per frame. Label the first button Checkout and the second Return.')
 await make.click()
 const surface=p=>p.getByRole('region',{name:'Whiteboard',exact:true}).first()
 const jump=(p,name)=>surface(p).getByRole('button',{name:'Preview '+name,exact:true}).first()
 await jump(a,'Confirmed').waitFor({timeout:direct||process.argv.includes('--terra')?180000:30000})
 if(!direct)assert.match(await annotation.promise,/^data:image\//)
 await a.locator('.oc-board:visible').first().screenshot({path:'proof/prototype.png'})
 await jump(a,'Confirmed').click()
 await jump(a,'Cart').click()
 await b.bringToFront()
 await b.getByRole('button',{name:'Fit board'}).first().click()
 await jump(b,'Confirmed').click()
 await jump(b,'Cart').click()
 await b.locator('.oc-board:visible').first().screenshot({path:'proof/prototype-peer.png'})
 await a.bringToFront()
 const panel=surface(a)
 if(direct)await a.getByRole('button',{name:/Stop generation|Stop responding|Stop run/i}).first().waitFor({state:'hidden',timeout:120000})
 const id=await jump(a,'Confirmed').getAttribute('data-source')
 const checkout=panel.locator('.oc-board .tl-shape[data-shape-id="'+id+'"]').first()
 const box=await checkout.boundingBox()
 await a.mouse.click(box.x+2,box.y+box.height/2)
 await panel.getByRole('button',{name:'Revise prototype'}).waitFor()
 await panel.getByLabel('Prototype instructions').fill('Rename this button to Pay now')
 await panel.getByRole('button',{name:'Revise prototype'}).click()
 for(const page of [a,b]){
   await page.bringToFront()
   await surface(page).locator('[data-shape-id="'+id+'"]').filter({hasText:'Pay now'}).first().waitFor({state:'attached',timeout:120000})
   await surface(page).getByText('Pay now',{exact:true}).filter({visible:true}).first().waitFor()
   await surface(page).screenshot({path:page===a?'proof/revised-owner.png':'proof/revised-peer.png'})
   if(page===b)await jump(page,'Confirmed').click()
 }
 await a.bringToFront()
 await a.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.screenSpec=text}}))

 await panel.getByText('Copy screens',{exact:true}).click()
 const spec=await a.evaluate(()=>JSON.parse(window.screenSpec))
 assert.ok(spec.screens.some(s=>s.id===id&&s.text==='Pay now'&&s.navigate))
 await jump(a,'Confirmed').click()
 console.log('Both clients received the new label on the same shape and followed its preserved link')
 console.log('Both clients followed both links.')
}
