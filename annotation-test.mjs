import {annotation} from './fixture.mjs'
import assert from 'node:assert/strict'
export async function run(a,b){
 const board=a.locator('.oc-board:visible').first()
 const button=name=>a.getByRole('button',{name,exact:true}).first()
 const image='.tl-shape[data-shape-type=image]'
 const stroke='.tl-shape[data-shape-type=draw]'
 const png=await a.evaluate(()=>{
   const c=document.createElement('canvas')
   c.width=240;c.height=160
   const ctx=c.getContext('2d')
   ctx.fillStyle='#ffcb48';ctx.fillRect(0,0,240,160)
   return c.toDataURL().split(',')[1]
 })
 const picker=a.waitForEvent('filechooser')
 await button('Annotate image').click()
 await (await picker).setFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
 await b.locator(image).first().waitFor()
 const box=await board.locator(image).first().boundingBox()
 console.log('Shared image',box)
 await board.getByTestId('tools.draw').first().click()
 const x=box.x+box.width/2,y=box.y+box.height/2
 await a.mouse.move(x-40,y)
 await a.mouse.down()
 await a.mouse.move(x,y+20,{steps:10})
 await a.mouse.move(x+40,y-30,{steps:10})
 await a.mouse.up()
 await b.locator(stroke).first().waitFor()
 await a.keyboard.press('Escape')
 await a.keyboard.press('Control+a')
 await board.screenshot({path:'proof/annotation.png'})
 await button('Send PNG to chat').click()
 await board.getByText(/^Sent to chat|^Send unconfirmed|^Could not save/).first().waitFor()
 console.log(await board.locator('.oc-tools').innerText())
 await board.getByText(/^Sent to chat/).waitFor()
 await button('Library').click()
 await a.getByText(/^Annotation /).filter({visible:true}).last().waitFor()
 await button('Restore copy').click()
 await board.getByText(/^Restored/).first().waitFor()
 assert.equal(await board.locator(image).count(),1)
 assert.equal(await board.locator(stroke).count(),1)
 const url=await annotation.promise
 assert.ok(url?.startsWith('data:image/'), 'Expected image input at the test provider')
 const pixels=await a.evaluate(async src=>{
   const img=new Image()
   img.src=src
   await img.decode()
   const c=document.createElement('canvas')
   c.width=img.width;c.height=img.height
   const ctx=c.getContext('2d')
   ctx.drawImage(img,0,0)
   const buf=ctx.getImageData(0,0,c.width,c.height).data
   let yellow=0,ink=0
   for(let i=0;i<buf.length;i+=4){
     if(buf[i]>220&&buf[i+1]>165&&buf[i+2]<120)yellow++
     if(buf[i]<140&&buf[i+1]<150&&buf[i+3]>200)ink++
   }
   return {yellow,ink}
 },url)
 console.log('Provider image pixels',pixels)
 assert.ok(pixels.yellow>10000&&pixels.ink>50)
 const copy=board.locator(stroke)
 await copy.first().waitFor()
 await board.getByTestId('tools.select').first().click()
 await button('Fit board').click()
 await a.waitForFunction(()=>document.querySelector('.oc-board .tl-shape[data-shape-type=image]')?.getBoundingClientRect().width>0)
 const hit=await copy.evaluate(el=>{
   const path=el.querySelector('path')
   const p=path.getPointAtLength(path.getTotalLength()/4).matrixTransform(path.getScreenCTM())
   return {x:p.x,y:p.y}
 })
 await a.mouse.click(hit.x,hit.y)
 await board.getByText('To chat · 1',{exact:true}).waitFor()
 await a.keyboard.press('Delete')
 await copy.waitFor({state:'detached'})
 assert.equal(await board.locator(image).count(),1)
 console.log('Restored and removed only the stroke')
}
