export async function shape(p,key,x,y,w,h,label){
   const box=await p.locator('.tl-canvas').first().boundingBox()
   x+=box.x; y+=box.y
   await p.mouse.click(x,y)
   await p.locator(key==='r'?'[data-testid="tools.rectangle"]':'[data-testid="tools.arrow"]').first().click()
   await p.mouse.move(x,y)
   await p.mouse.down()
   await p.mouse.move(x+w,y+h,{steps:10})
   await p.mouse.up()
   if(label){
     await p.mouse.dblclick(x+w/2,y+h/2)
     await p.locator('[contenteditable=true]:focus').first().waitFor({timeout:3000})
     await p.keyboard.insertText(label)
     await p.keyboard.press('Escape')
   }
   await p.keyboard.press('Escape')
 }
