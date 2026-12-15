import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

export async function settingsThemes(page){
  const board=page.locator('.oc-board:visible')
  const theme=page.getByRole('tabpanel',{name:'Theme'})
  const result=[]
  const button=(name)=>page.getByRole('button',{name,exact:true})
  const canvas=board.locator('.tl-canvas')
  const activation=await page.locator('.oc-board').filter({visible:false}).locator('.tl-canvas').first().elementHandle({timeout:4000}).catch(()=>null)
  for(const [name,mode] of [['Claw','Dark'],['CRT','Dark'],['Beacon','Light'],['Import','Light'],['Amethyst Haze','Dark'],['Accent','Dark']]){
    await board.getByRole('button',{name:'Fit board'}).click()
    await page.waitForTimeout(450)
    await canvas.click({position:{x:105,y:140}})
    await page.keyboard.press('Control+a')
    await board.getByText('To chat · 5',{exact:true}).waitFor({timeout:4000})
    const original=await canvas.elementHandle()
    await page.getByRole('button',{name:/Identity and app menu/}).click()
    await page.getByRole('menuitem',{name:'Settings',exact:true}).click()
    await theme.waitFor()
    await theme.getByRole('radio',{name:mode,exact:true}).click()
    if(name==='Accent'){
      const input=theme.getByRole('textbox',{name:'Custom color'})
      await input.fill('#31bca4')
      await input.press('Enter')
    }else{
      await theme.getByRole('group',{name:'Theme',exact:true}).getByRole('button',{name,exact:true}).click()
      if(name==='Import'){
        await theme.getByRole('textbox',{name:'Theme link or ID'}).fill('amethyst-haze')
        await button('Import theme').click()
        await theme.getByRole('button',{name:'Amethyst Haze',pressed:true}).waitFor()
      }
    }
    await page.waitForTimeout(650)
    const expected=await page.evaluate(()=>({
      theme:document.documentElement.dataset.theme,
      accent:getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
    }))
    if(name==='Accent')assert.equal(expected.accent,'#31bca4')
    if(name==='Import'||name==='Amethyst Haze')assert.match(expected.theme,/^custom/)
    const live=await activation?.evaluate(el=>el.isConnected&&getComputedStyle(el).getPropertyValue('--tl-color-selected').trim())
    await page.screenshot({path:'proof/settings-'+name+'.png'})
    await button('Back to app').click()
    await board.locator('[data-live=true]').waitFor()
    await board.getByText('Decision map',{exact:true}).waitFor()
    await board.locator('.tl-theme__'+mode.toLowerCase()).first().waitFor()
    await board.getByText('Decision',{exact:true}).first().waitFor({state:'attached'})
    await page.waitForTimeout(550)
    const actual=await board.evaluate(el=>{
      const css=getComputedStyle(el.querySelector('.tl-container'))
      const token=k=>css.getPropertyValue(k).trim()
      return {accent:token('--tl-color-selected'),focus:token('--tl-color-focus'),stroke:token('--tl-color-selection-stroke'),
        background:token('--tl-color-background'),surface:token('--tl-color-panel'),text:token('--tl-color-text'),
        font:getComputedStyle(el).fontFamily,shapes:el.querySelectorAll('.tl-shape').length}
    })
    const retained=await original.evaluate(el=>el.isConnected&&el.clientWidth>0)
    const selected=await board.getByText('To chat · 5',{exact:true}).isVisible()
    const row={name,mode,expected,actual,live,retained,selected}
    result.push(row)
    console.log(JSON.stringify(row))
    await writeFile('settings.json',JSON.stringify(result,null,2))
    await page.screenshot({path:'proof/board-'+name+'.png'})
    for(const key of ['accent','focus','stroke'])assert.equal(actual[key],expected.accent)
    assert.equal(actual.shapes,5)
  }
  assert.notEqual(result[0].actual.accent,result[1].actual.accent)
  assert.notEqual(result[3].actual.background,result[4].actual.background)
  if(result.some(r=>!r.retained||!r.selected))console.warn('Continuity regression: inspect retained and selected in settings.json')
}
