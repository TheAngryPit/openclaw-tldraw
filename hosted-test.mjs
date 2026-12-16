import {model} from './fixture.mjs'
await new Promise(resolve=>model.listen(process.argv.includes('--login')?31759:31859,'127.0.0.1',resolve))
import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {join} from 'node:path'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
const dir=mkdtempSync(join(tmpdir(),'oc-tldraw-'))
mkdirSync('proof',{recursive:true})
const manual=process.argv.includes('--login')
const port=manual?31758:31858
const token=randomBytes(32).toString('hex')
const cfg=join(dir,'openclaw.json')
writeFileSync(cfg,JSON.stringify({tools:{toolSearch:false,alsoAllow:['whiteboard_draw']},models:{providers:{example:{baseUrl:'http://127.0.0.1:'+(port+1)+'/v1',api:'openai-completions',apiKey:'synthetic',models:[{id:'example',name:'example'}]}}},agents:{defaults:{model:{primary:'example/example'}}},gateway:{mode:'local',auth:{mode:'token'},controlUi:{allowedOrigins:['http://127.0.0.1:'+port]}},plugins:{allow:['tldraw'],load:{paths:[join(process.cwd(),'release')]},entries:{tldraw:{enabled:true}}}}))
const env={...process.env,OPENCLAW_HOME:dir,OPENCLAW_STATE_DIR:dir,OPENCLAW_CONFIG_PATH:cfg,OPENCLAW_GATEWAY_TOKEN:token,OPENCLAW_GATEWAY_PORT:String(port),OPENCLAW_SKIP_CHANNELS:'1',OPENCLAW_SKIP_CRON:'1',OPENCLAW_DISABLE_BONJOUR:'1'}
const cli=join(env.APPDATA,'npm/node_modules/openclaw/openclaw.mjs')
const child=spawn(process.execPath,[cli,'gateway','run','--port',String(port),'--bind','loopback'],{env,windowsHide:true})
const log=()=>{}
child.stdout.on('data',log);child.stderr.on('data',log)
const origin='http://127.0.0.1:'+port
let browser
try {
 while(child.exitCode===null && !(await fetch(origin+'/readyz').catch(()=>null))?.ok) await new Promise(r=>setTimeout(r,500))
 if(child.exitCode!==null)throw Error('gateway exited')
 const init=spawn(process.execPath,[cli,"gateway","call","sessions.patch","--params",JSON.stringify({key:"agent:main:main",label:"Workshop"})],{env,windowsHide:true})
 init.stderr.on("data",log)
 if(await new Promise(resolve=>init.on('exit',resolve))) throw Error('session creation failed')
 browser=await chromium.launch({channel:'chrome',headless:!manual})
 async function open(){
   const p=await browser.newPage({viewport:{width:1440,height:800}})
   await p.goto(origin+'/?session=agent:main:main#token='+token)
   await p.locator('[aria-label*=Whiteboard]').first().click()
   await p.locator('.oc-board [data-live=true]').waitFor()
   await p.locator('.tl-canvas').first().waitFor()
   return p
 }

 const a=await open()
 await a.getByText('Board + chat',{exact:true}).click()
 await a.getByRole('button',{name:'tldraw.com',exact:true}).click()
 await a.getByRole('button',{name:'Open file',exact:true}).click()
 await a.getByText(/Paste a file link first/).waitFor()
 await a.reload()
 await a.locator('input[name=file]').fill('https://tldraw.com.invalid/f/test')
 await a.getByRole('button',{name:'Open file',exact:true}).click()
 await a.locator('.oc-hosted [role=alert]').waitFor()
 for(const path of ['f','r','ro','v','s','p']){
   await a.locator('input[name=file]').fill('https://tldraw.com/'+path+'/test-proof-98a71?ignored=1')
   await a.getByRole('button',{name:'Open file',exact:true}).click()
   const src=await a.locator('.oc-hosted iframe').getAttribute('src')
   if(src!=='https://www.tldraw.com/'+path+'/test-proof-98a71')throw Error('wrong link')
   const guide=a.locator('.oc-login-tip')
   await guide.locator('summary').click()
   await guide.getByText(path==='f'?'Anyone with the link':/original editable file/).waitFor()
   if(path==='f')await guide.screenshot({path:'proof/hosted-sharing.png'})
   await guide.locator('summary').click()
   await a.getByText('Switch file',{exact:true}).click()
 }
 for(const target of ['pPage2','sOne.Two','v-50.10.900.600.Page2']){
   await a.locator('input[name=file]').fill('https://tldraw.com/f/test-proof-98a71?ignored=1&d='+target+'#ignored')
   await a.getByRole('button',{name:'Open file',exact:true}).click()
   const expected='https://www.tldraw.com/f/test-proof-98a71?d='+target
   if(await a.locator('.oc-hosted iframe').getAttribute('src')!==expected)throw Error('Missing canvas location')
   if(await a.getByRole('link',{name:/Open in tab/}).getAttribute('href')!==expected)throw Error('Wrong tab location')
   await a.getByText('Switch file',{exact:true}).click()
 }
 await a.locator('input[name=file]').fill('https://tldraw.com/f/test-proof-98a71?d=v0.0.0.0')
 await a.getByRole('button',{name:'Open file',exact:true}).click()
 await a.getByText(/Invalid canvas location/).waitFor()
 console.log('Page, selection, viewport and invalid location passed')
 if(process.env.TLDRAW_EMPTY_TEST_FILE){
   const url=process.env.TLDRAW_EMPTY_TEST_FILE
   if(!/^https:\/\/www\.tldraw\.com\/f\/[\w-]+$/.test(url))throw Error('Use an empty test file')
   await a.locator('input[name=file]').fill(url)
   await a.getByRole('button',{name:'Open file',exact:true}).click()
   const frame=a.frameLocator('.oc-hosted iframe')
   const peer=await browser.newPage()
   await peer.goto(url,{waitUntil:'domcontentloaded'})
   for(const surface of [frame,peer]){
     await surface.locator('.tl-canvas').first().waitFor()
     await surface.getByText('Opt out',{exact:true}).click({timeout:3000}).catch(()=>{})
     const marker=process.env.TLDRAW_CODEX_MARKER
     if(marker){
       if(!/^shape:[a-zA-Z0-9_-]+$/.test(marker))throw Error('Invalid marker')
       await surface.locator('[data-shape-id="'+marker+'"]').first().waitFor({timeout:15000})
       console.log('Codex marker verified on',surface===peer?'browser':'OpenClaw')
     }
     if(await surface.locator('.tl-shape').count()!==(marker?1:0))throw Error('Unexpected shape in test file')
   }
   for(const [sender,recipient,page] of [[peer,frame,peer],[frame,peer,a]]){
     await page.bringToFront()
     const canvas=sender.locator('.tl-canvas').first()
     const box=await canvas.boundingBox()
     await canvas.click({position:{x:310,y:220}})
     await page.keyboard.press('r')
     await page.mouse.move(box.x+310,box.y+220)
     await page.mouse.down()
     await page.mouse.move(box.x+440,box.y+315,{steps:10})
     await page.mouse.up()
     const shape=sender.locator('.tl-shape[data-shape-type=geo]').filter({visible:true}).and(sender.locator(':not([data-shape-id="'+(process.env.TLDRAW_CODEX_MARKER||'')+'"])')).first()
     await shape.waitFor({timeout:5000})
     const id=await shape.getAttribute('data-shape-id')
     const remote=recipient.locator('[data-shape-id="'+id+'"]').first()
     try{
       await remote.waitFor({timeout:10000})
       console.log('Same rectangle observed on',sender===peer?'OpenClaw':'independent browser')
     }finally{
       await page.keyboard.press('Control+z')
       await shape.waitFor({state:'detached',timeout:5000})
     }
     await remote.waitFor({state:'detached',timeout:5000})
   }
   await peer.close()
   await a.getByText('Switch file',{exact:true}).click()
   console.log('Both temporary shapes removed')
 }
 await a.getByRole('button',{name:'Open tldraw.com',exact:true}).click()
 const f=a.frameLocator('.oc-hosted iframe')
 const login=f.getByText('Sign in to share',{exact:true})
 await login.waitFor()
 const tabReady=a.context().waitForEvent('page')
 await a.getByRole('link',{name:/Sign in on tldraw/}).click()
 const tab=await tabReady
 await tab.getByText('Continue with email',{exact:true}).waitFor()
 if(await tab.evaluate(()=>!!window.opener||!!document.referrer))throw Error('opener or referrer leaked')
 if(!manual){
   await tab.close()
   await a.getByText('Reload board',{exact:true}).click()
   await login.waitFor()
   await f.getByText('Opt out',{exact:true}).click()
   const canvas=f.locator('.tl-canvas').first()
   await canvas.click()
   await a.keyboard.press('r')
   const box=await canvas.boundingBox()
   await a.mouse.move(box.x+320,box.y+215)
   await a.mouse.down()
   await a.mouse.move(box.x+480,box.y+310,{steps:10})
   await a.mouse.up()
   const shape=f.locator('.tl-shape[data-shape-type=geo]').first()
   await shape.waitFor()
   await a.waitForTimeout(2000)
   await a.getByText('Switch file',{exact:true}).click()
   await a.locator('.oc-hosted iframe').waitFor({state:'detached'})
   await a.getByRole('button',{name:'Open tldraw.com',exact:true}).click()
   await shape.waitFor()
   console.log('Anonymous rectangle persisted across editor remount')
   await a.getByText('Local board',{exact:true}).click()
   await a.locator('.oc-board [data-live=true]:visible').waitFor()
   console.log('Local board live again')
 }else{
 await a.screenshot({path:'proof/hosted-check.png'})
 console.log('Editor ready')
 await tab.bringToFront()

 console.log('Sign in ready')
 await a.waitForEvent('close',{timeout:0})
}}finally{await browser?.close();child.kill();model.close()}
