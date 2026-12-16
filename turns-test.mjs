import {shape} from './draw-fixture.mjs'
import {autoPrompt,showPrompt,model,plans,completed} from './fixture.mjs'
import assert from 'node:assert/strict'
const point=process.argv.includes('--direct-point')
const prototype=process.argv.includes('--direct-prototype')
const visualize=process.argv.includes("--visualize")
const direct=visualize||prototype||point||process.argv.includes('--direct-board')
if(!direct)await new Promise(resolve=>model.listen(31879,'127.0.0.1',resolve))
import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {join} from 'node:path'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
const dir=mkdtempSync(join(tmpdir(),'oc-tldraw-'))
mkdirSync('proof',{recursive:true})
const native=process.env.NATIVE_TEAM==='1'
const auto=direct||process.argv.includes('--auto-board')
const show=auto||process.argv.includes('--show-board')
const ten=native||process.env.TERRA_TEN==='1'
const team=native||show?['main']:ten?['main','scout','nova','atlas','pixel','luna','coral','wave','sky','ember']:['main','scout']
const port=31878
const token=randomBytes(32).toString('hex')
const cfg=join(dir,'openclaw.json')
const config=direct?{
  tools:{allow:['whiteboard_draw','whiteboard_show','show_widget'],toolSearch:false},
  agents:{defaults:{model:{primary:'openai/gpt-6.1-terra'},workspace:join(dir,'workspace')},list:[{id:'main',default:true}]},
  gateway:{mode:'local',auth:{mode:'token'},controlUi:{allowedOrigins:['http://127.0.0.1:'+port]}},
  plugins:{allow:['openai','codex','tldraw'],load:{paths:[join(process.cwd(),'release')]},
    entries:{openai:{enabled:true},codex:{enabled:true,config:{appServer:{homeScope:'user'}}},tldraw:{enabled:true}}}
}:{tools:{toolSearch:false,alsoAllow:show?['whiteboard_show','whiteboard_draw']:['whiteboard_draw']},models:{providers:{example:{baseUrl:'http://127.0.0.1:31879/v1',api:'openai-completions',apiKey:'synthetic',models:[{id:'example',name:'example'}]}}},agents:{list:team.map(id=>({id,default:id==='main'})),defaults:{...(ten?{maxConcurrent:10,...(native?{subagents:{maxConcurrent:10,maxChildrenPerAgent:10}}:{})}:{}),model:{primary:'example/example'}}},gateway:{mode:'local',auth:{mode:'token'},controlUi:{allowedOrigins:['http://127.0.0.1:'+port]}},plugins:{allow:['tldraw'],load:{paths:[join(process.cwd(),'release')]},entries:{tldraw:{enabled:true}}}}
const card=process.argv.includes('--inline-card')
if(card){
  assert.ok(show&&!auto,'Use --show-board --inline-card')
  const review=(await import('./consumer-fixture.mjs')).prepareConsumer(dir,config.plugins.load.paths[0])
  config.plugins.allow.push('design-review')
  config.plugins.load.paths.push(review)
  config.plugins.entries['design-review']={enabled:true}
}
writeFileSync(cfg,JSON.stringify(config))
const env={...process.env,OPENCLAW_HOME:dir,OPENCLAW_STATE_DIR:dir,OPENCLAW_CONFIG_PATH:cfg,OPENCLAW_GATEWAY_TOKEN:token,OPENCLAW_GATEWAY_PORT:String(port),OPENCLAW_SKIP_CHANNELS:'1',OPENCLAW_SKIP_CRON:'1',OPENCLAW_DISABLE_BONJOUR:'1'}
if(direct){env.CODEX_HOME=process.env.CODEX_HOME||join(process.env.USERPROFILE,'.codex');mkdirSync(config.agents.defaults.workspace,{recursive:true})}
const cli=process.env.TLDRAW_TEST_CLI||join(env.APPDATA,'npm/node_modules/openclaw/openclaw.mjs')
const child=spawn(process.execPath,[cli,'gateway','run','--port',String(port),'--bind','loopback'],{env,windowsHide:true})
const log=()=>{}
child.stdout.on('data',log);child.stderr.on('data',log)
const origin='http://127.0.0.1:'+port
let browser
try {
 while(child.exitCode===null && !(await fetch(origin+'/readyz').catch(()=>null))?.ok) await new Promise(r=>setTimeout(r,500))
 if(child.exitCode!==null)throw Error('gateway exited')
 await Promise.all(team.map(async id=>{
 const init=spawn(process.execPath,[cli,"gateway","call","sessions.patch","--params",JSON.stringify({key:"agent:"+id+":main",label:ten?id:id==="main"?"Workshop":"Research"})],{env,windowsHide:true})
 init.stderr.on("data",log)
 if(await new Promise(resolve=>init.on('exit',resolve))) throw Error('session creation failed')
 }))
 browser=await chromium.launch({channel:'chrome'})
 if(prototype){
   async function open(){
     const p=await browser.newPage({viewport:{width:1440,height:800}})
     await p.goto(origin+'/?session=agent:main:main#token='+token)
     await p.locator('[aria-label*=Whiteboard]').first().click()
     await p.locator('.oc-board [data-live=true]').waitFor()
     return p
   }
   const a=await open(),b=await open()
   try{await (await import('./prototype-test.mjs')).run(a,b,shape,true)}
   finally{await a.screenshot({path:'proof/direct-prototype.png'})}
 }else if(point){

   const chat=await browser.newPage()
   const board=await browser.newPage({viewport:{width:1440,height:800}})
   for(const p of [chat,board])await p.goto(origin+'/?session=agent:main:main#token='+token)
   await board.locator('[aria-label*=Whiteboard]').first().click()
   await board.locator('.oc-board [data-live=true]').waitFor()
   const labels=[0,1].map(()=>crypto.randomUUID().slice(0,8))
   for(const [i,label] of labels.entries())await shape(board,'r',70,130+i*145,180,90,label)
   await board.getByText('Agents · 0').first().click()
   await board.getByLabel('This conversation',{exact:true}).filter({visible:true}).first().click()
   const mode=board.getByLabel(/Board access for/).first()
   await mode.selectOption('review')
   await board.locator('select[aria-label^="Board access"]:enabled option[value="review"]:checked').waitFor({state:'attached'})
   await board.getByText('Done',{exact:true}).filter({visible:true}).first().click()
   await board.getByRole('button',{name:'Point',exact:true}).click()
   const target=labels[Math.floor(Math.random()*2)]
   const geo=board.locator('.tl-shape[data-shape-type=geo]').filter({hasText:target}).first()
   const box=await geo.boundingBox()
   const pen=await board.context().newCDPSession(board)
   for(const type of ['mousePressed','mouseReleased'])await pen.send('Input.dispatchMouseEvent',{
     type,pointerType:'pen',button:'left',buttons:type==='mousePressed'?1:0,clickCount:1,
     x:box.x+box.width/2,y:box.y+box.height/2,force:0.6
   })
   await pen.detach()
   await board.getByText('Clear point',{exact:true}).waitFor()
   await board.screenshot({path:'proof/direct-point-board.png'})
   const input=chat.locator('textarea:visible,[contenteditable=true]:visible').last()
   await input.fill('What does this one say on our board? Reply only with the exact label I am pointing at.')
   await input.press('Enter')
   console.log('Pointed at',target,'among',labels)
   try{
     await chat.getByText(target,{exact:true}).first().waitFor({timeout:180000})
     console.log('Matched pointed label in a separate chat window')
   }finally{await chat.screenshot({path:'proof/direct-point-chat.png'})}
 }else if(show){
   const page=await browser.newPage()
   await page.goto(origin+'/?session=agent:main:main#token='+token)
   if(auto){
     await page.locator('[aria-label*=Whiteboard]').first().click()
     await page.locator('.oc-board [data-live=true]').waitFor()
     await page.getByText('Agents · 0').first().click()
     await page.getByText('Allow diagrams for 15 minutes').click()
     await page.getByText(/^Stop diagrams/).waitFor()
     await page.getByText('Done',{exact:true}).filter({visible:true}).first().click()
     const close=page.locator('[aria-label*="Close" i],[title*="Close" i]').filter({visible:true})
     const button=close.and(page.locator('[aria-label*="Whiteboard" i],[title*="Whiteboard" i]'))
     if(await button.count())await button.first().click()
     else await page.mouse.click(1078,22)
     await page.locator('.tl-canvas').first().waitFor({state:'detached'})
   }
   const input=page.locator('textarea:visible,[contenteditable=true]:visible').last()
   const prompt=visualize?'/visualize '+autoPrompt:auto?autoPrompt:showPrompt
   await input.fill(prompt)
   if(direct)console.log('Direct request',prompt)
   await input.press('Enter')
   const board=page.locator('[data-plugin-inline-view] .oc-board [data-live=true]').first()
   await board.waitFor({timeout:240000})
   const inline=page.locator('[data-plugin-inline-view]').filter({has:page.locator('.oc-board')}).first()
   if(card){
     await inline.getByRole('button',{name:'Library',exact:true}).click()
     await page.getByRole('button',{name:'Review card',exact:true}).click()
     const peer=await browser.newPage()
     await peer.goto(origin+'/?session=agent:main:main#token='+token)
     const peerBoard=peer.locator('[data-plugin-inline-view] .oc-board').first()
     await peerBoard.getByRole('button',{name:'Approve design'}).waitFor()
     await page.bringToFront()
     await inline.getByRole('button',{name:'Approve design'}).click()
     await peerBoard.getByRole('button',{name:'Reopen review'}).waitFor()
     console.log('Approval reached a second thread client')
     await inline.getByRole('button',{name:'Reopen review'}).waitFor()
     await page.screenshot({path:'proof/inline-card.png'})
     console.log('Approved inside thread')
   }
   if(auto){
     const drawing=page.locator('[data-plugin-inline-view] .tl-shape[data-shape-type=geo]')
     await drawing.nth(2).waitFor()
     await page.locator('[data-plugin-inline-view] .tl-shape[data-shape-type=arrow]').nth(1).waitFor()
     await page.locator('[data-plugin-inline-view] .tlui-style-panel:visible').first().waitFor({state:'hidden'})
     await page.waitForFunction(()=>{
       const root=document.querySelector('[data-plugin-inline-view] .tl-canvas')
       if(!root)return false
       const box=root.getBoundingClientRect()
       return [...root.querySelectorAll('.tl-shape[data-shape-type=geo]')].every(el=>{
         const r=el.getBoundingClientRect()
         return r.top>=box.top+40&&r.bottom<=box.bottom-100&&r.left>=box.left&&r.right<=box.right
       })
     })
     console.log('Inline drawing',await drawing.allTextContents())
     await page.screenshot({path:visualize?'proof/visualize.png':direct?'proof/direct-board.png':'proof/auto-board.png'})
   }
   await page.reload()
   await board.waitFor()
   if(auto)await page.locator('[data-plugin-inline-view] .tl-shape[data-shape-type=geo]').nth(2).waitFor()
   if(card){
     await inline.getByRole('button',{name:'Reopen review'}).click().catch(async error=>{
       await page.screenshot({path:'proof/card-reload.png'})
       throw error
     })
     await inline.getByRole('button',{name:'Approve design'}).waitFor()
     console.log('Reopened inline after reload')
   }
   if(!auto&&!card)await page.screenshot({path:'proof/show-board.png'})
   console.log('Live board visible after reload')
 }else{
 async function open(record=false){
   const p=await browser.newPage({...(record?{recordVideo:{dir:'proof/recordings',size:{width:1440,height:800}}}:{}),viewport:{width:1440,height:800}})
   await p.goto(origin+'/?session=agent:main:main#token='+token)
   await p.locator('[aria-label*=Whiteboard]').first().click()
   await p.locator('.oc-board [data-live=true]').waitFor()
   await p.locator('.tl-canvas').first().waitFor()
   return p
 }
 const film=ten||process.env.TERRA_FILM==='1'
 const a=await open(film&&!native), b=await open()
 if(film){
   await a.getByText('Board + chat',{exact:true}).click()
   await a.getByText('Back to chat',{exact:true}).waitFor()
   await a.locator('.oc-board:visible [data-live=true]').waitFor()
   if(!native)console.log('Recording',await a.video().path())
 }
 console.log('Both boards live')
 async function invite(page,other){
   const visible=label=>page.getByText(label,{exact:true}).filter({visible:true}).first()
   await visible('Agents · 0').click()
   if(other){
     await page.getByLabel('Filter by agent').selectOption('scout')
     await page.locator('.oc-invite label').filter({hasText:'scout'}).first().click()
     await page.getByLabel('Board access for agent:scout:main').selectOption('full')
     await page.getByLabel('Board access for agent:scout:main').evaluate(el=>new Promise(resolve=>{
       if(!el.disabled)return resolve()
       const observer=new MutationObserver(()=>{if(!el.disabled){observer.disconnect();resolve()}})
       observer.observe(el,{attributes:true})
     }))
   }else await page.getByLabel('This conversation',{exact:true}).click()
   await visible('Agents · 1').waitFor()
   await visible('Done').click()
 }
 if(ten){
   const board=a.locator('.oc-board:visible').first()
   await board.getByText('Agents · 0',{exact:true}).click()
   for(const role of team){
     if(role==='main')await board.getByLabel('This conversation',{exact:true}).click()
     else{
       await board.getByLabel('Filter by agent').selectOption(role)
       await board.locator('.oc-invite label').filter({hasText:role}).first().click()
     }
     const select=board.getByLabel('Board access for agent:'+role+':main')
     await select.selectOption('full')
     await select.evaluate(el=>new Promise(resolve=>{
       if(!el.disabled)return resolve()
       const observer=new MutationObserver(()=>{if(!el.disabled){observer.disconnect();resolve()}})
       observer.observe(el,{attributes:true})
     }))
     console.log('Invited',role)
   }
   await board.getByText('Done',{exact:true}).click()
   await board.getByText('Agents · '+team.length,{exact:true}).waitFor()
   const {run}=await import(native?'./native-team.mjs':'./ten.mjs')
   await run({a,b,plans,cli,env,roles:team})
 }else{
 await invite(a,false)
 await invite(b,true)
 console.log('Separate invitations on shared owner connections')
 if(film){
   const {run}=await import('./film.mjs')
   await run({a,b,plans,cli,env,roles:team})
 }else if(process.env.TERRA_SWARM==="1"){
   const {run}=await import("./terra-board.mjs")
   await run({a,b,plans,cli,env,roles:team})
 }else{
 if(!process.env.MENTION_ONLY){
 const ids=['main','scout']
 async function send(id){
   const marker='board-'+id+'-'+randomBytes(4).toString('hex')
   plans.set(marker,{text:marker,x:180,y:id==='main'?110:365})
   const params={sessionKey:'agent:'+id+':main',message:'Use whiteboard_draw to add '+marker,idempotencyKey:randomBytes(12).toString('hex')}
   const proc=spawn(process.execPath,[cli,'gateway','call','chat.send','--params',JSON.stringify(params)],{env,windowsHide:true,stdio:'ignore'})
   assert.equal(await new Promise(resolve=>proc.once('exit',resolve)),0)
   return marker
 }
 const markers=await Promise.all(ids.map(send))
 for(const page of [a,b])for(const marker of markers)
   await page.getByText(marker,{exact:false}).first().waitFor({state:'attached',timeout:45000})
 for(const page of [a,b]){
   const avatars=await page.locator('.oc-agent .oc-avatar').evaluateAll(nodes=>nodes.map(el=>({name:el.parentElement.textContent,native:el.childElementCount>0})))
   console.log('Avatar mounts',avatars)
   assert.equal(avatars.length,2)
   assert.equal(await page.locator('.oc-presence>span').filter({hasText:'Added note'}).count(),2)
 }
 await a.screenshot({path:'proof/presence-gateway.png'})
 assert.deepEqual(completed,new Set(markers))
 console.log('Both synthetic turns received tool success. Both boards rendered both unique notes.')
 }
 const box=await b.locator('.tl-canvas').first().boundingBox()
 await b.mouse.click(box.x+box.width*.22,box.y+box.height*.38)
 await b.locator('.oc-board button[title*="Comment"]:visible,.oc-board button[aria-label*="Comment"]:visible').first().click()
 await b.mouse.click(box.x+box.width*.22,box.y+box.height*.38)
 await b.locator('.oc-board .tlui-cmt-composer [contenteditable=true]:visible').last().click({timeout:4000})
 await b.keyboard.type('@sco')
 await b.locator('.tlui-cmt-mention-list__name').filter({hasText:'scout'}).click()
 await b.keyboard.insertText(' Please review')
 await b.keyboard.press('Enter')
 await b.getByText('Mention sent to scout',{exact:true}).waitFor()
 if(!await b.locator('.tlui-cmt-composer:visible').count())await b.locator('.tlui-cmt-canvas-pin__marker').first().click()
 await b.getByText('Synthetic review received',{exact:true}).first().waitFor({timeout:45000})
 await b.locator('.oc-board').first().screenshot({path:'proof/mention-gateway.png'})
 console.log('Native mention triggered a Gateway turn and a synthetic reply in the thread.')
 }
 }
}
}catch(error){if(browser&&direct)await browser.contexts().at(-1)?.pages()[0]?.screenshot({path:'proof/direct-error.png'}).catch(()=>{});if(browser&&!show)await browser.contexts().at(-1)?.pages()[0]?.locator('.oc-board').first().screenshot({path:'proof/mention-debug.png'}).catch(()=>{});throw error}finally{await browser?.close();child.kill();if(!direct)model.close()}
