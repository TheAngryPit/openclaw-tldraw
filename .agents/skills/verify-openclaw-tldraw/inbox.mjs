import {chromium} from 'playwright'
import {randomBytes} from 'node:crypto'
import {createServer,request} from 'node:http'
import {spawn} from 'node:child_process'
import {resolve,join} from 'node:path'
import {mkdirSync,writeFileSync} from 'node:fs'
import {once} from 'node:events'
const root=resolve(process.argv[2]),dir=join(root,'scratch'),home=join(dir,randomBytes(6).toString('hex'))
mkdirSync(home)
const nonce=()=>randomBytes(16).toString('hex')
const users=[nonce()+'@example.invalid',nonce()+'@example.invalid'],cookie=nonce()
const proxy=createServer()
proxy.listen(0,'127.0.0.1')
await once(proxy,'listening')
const origin='http://127.0.0.1:'+proxy.address().port
function relay(req,res,head){
 const i=['0','1'].find(i=>req.headers.cookie?.split('; ').includes('lab='+cookie+i))
 if(!i||req.headers.host!==new URL(origin).host||req.headers.origin&&req.headers.origin!==origin)return res.destroy()
 const headers={...req.headers,'x-forwarded-user':users[i],'x-forwarded-for':'192.0.2.'+(Number(i)+1),'x-forwarded-host':req.headers.host,'x-forwarded-proto':'http'}
 delete headers.cookie
 const r=request({host:'127.0.0.1',port:31738,path:req.url,headers,method:req.method},up=>{if(head)return res.destroy();res.writeHead(up.statusCode,up.headers);up.pipe(res)})
 r.on('error',()=>res.destroy())
 r.on('upgrade',(up,s,h)=>{res.write('HTTP/1.1 101 Switching Protocols\r\n'+Object.entries(up.headers).map(([k,v])=>k+': '+v).join('\r\n')+'\r\n\r\n');if(h.length)res.write(h);if(head.length)s.write(head);res.pipe(s).pipe(res);res.on('close',()=>s.destroy());s.on('error',()=>res.destroy());res.on('error',()=>s.destroy())})
 req.pipe(r)
}
proxy.on('request',relay);proxy.on('upgrade',relay)
const dashboard=process.argv.includes('--dashboard')
const embedded=dashboard||process.argv.includes('--embedded')
const viewer=process.argv.includes('--viewer')
const reader=viewer||process.argv.includes('--reader')
const cfg=join(home,'openclaw.json')
writeFileSync(cfg,JSON.stringify({gateway:{mode:'local',trustedProxies:['127.0.0.1'],auth:{mode:'trusted-proxy',identityScopes:Object.fromEntries(users.map((u,i)=>[u,reader&&i===1?['operator.read']:['operator.read','operator.write']])),trustedProxy:{deviceAutoApprove:{enabled:true,scopes:['operator.read','operator.write']},allowLoopback:true,allowUsers:users,userHeader:'x-forwarded-user',requiredHeaders:['x-forwarded-proto','x-forwarded-host']}},controlUi:{allowedOrigins:[origin]}},plugins:{allow:['tldraw'],load:{paths:[resolve('release')]},entries:{tldraw:{enabled:true}}}}))
const env={...Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('OPENCLAW_')&&!/KEY|TOKEN|SECRET|PASSWORD/i.test(k))),OPENCLAW_HOME:home,OPENCLAW_STATE_DIR:home,OPENCLAW_CONFIG_PATH:cfg,OPENCLAW_GATEWAY_PORT:'31738',OPENCLAW_SKIP_CHANNELS:'1',OPENCLAW_SKIP_CRON:'1',OPENCLAW_DISABLE_BONJOUR:'1',TEMP:home,TMP:home}
const seed=nonce()
const config=JSON.parse((await import('node:fs')).readFileSync(cfg,'utf8'))
writeFileSync(cfg,JSON.stringify({...config,gateway:{mode:'local',auth:{mode:'token',token:seed}}}))
const cli=process.env.TLDRAW_TEST_CLI||join(dir,'node_modules/openclaw/openclaw.mjs')
const init=spawn(process.execPath,[cli,'gateway','run','--port','31738','--bind','loopback'],{env,windowsHide:true,stdio:'ignore'})
try{
 while(init.exitCode===null&&!(await fetch('http://127.0.0.1:31738/readyz').catch(()=>null))?.ok)await new Promise(r=>setTimeout(r,500))
 if(init.exitCode!==null)throw Error('seed startup')
 const patch=spawn(process.execPath,[cli,'gateway','call','sessions.patch','--params',JSON.stringify({key:'agent:main:main',label:'Workshop'})],{env:{...env,OPENCLAW_GATEWAY_TOKEN:seed},windowsHide:true,stdio:'ignore'})
 if((await once(patch,'exit'))[0])throw Error('seed failed')
 if(dashboard){
   const widget={sessionKey:'agent:main:main',name:'sketch',title:'Whiteboard',content:{kind:'plugin',pluginKind:'tldraw:canvas',props:{boardId:'main'}},placement:{size:'lg'}}
   const put=spawn(process.execPath,[cli,'gateway','call','board.widget.put','--params',JSON.stringify(widget)],{env:{...env,OPENCLAW_GATEWAY_TOKEN:seed},windowsHide:true,stdio:['ignore','ignore','inherit']})
   if((await once(put,'exit'))[0])throw Error('widget seed failed')
 }
 console.log('Workshop seeded')
}finally{if(init.exitCode===null){init.kill();await once(init,'exit')};writeFileSync(cfg,JSON.stringify(config))}
if(reader){
 if(viewer){
   config.plugins.entries.tldraw.config={viewerAccess:true}
   config.gateway.auth.identityScopes[users[1]].push('operator.sessions.read')
   config.gateway.auth.trustedProxy.deviceAutoApprove.scopes.push('operator.sessions.read')
 }
 const core=resolve(cli,'..')
 config.gateway.roles={default:'creator',definitions:{
   creator:{agents:['main'],scopes:['operator.read','operator.write'],sessions:{others:'write'}},
   spectator:{agents:['main'],scopes:config.gateway.auth.identityScopes[users[1]],sessions:{others:'view'}}
 }}
 writeFileSync(cfg,JSON.stringify(config))
 const profiles=spawn(process.execPath,['--import','tsx','--input-type=module','-e',`
   import {ensureProfileForEmail} from './src/state/user-profiles.ts'
   import {setUserProfileRole} from './src/state/user-profile-writes.worker.ts'
   if(${embedded&&!dashboard}){
     const {replaceSessionEntrySync,appendTranscriptMessage}=await import('./src/config/sessions/session-accessor.ts')
     const sessionKey='agent:main:main',sessionId='board-proof',env=process.env,agentId='main'
     replaceSessionEntrySync({sessionKey,agentId,env},{sessionId,updatedAt:Date.now(),label:'Workshop',visibility:'shared'})
     const pluginId='tldraw',toolName='whiteboard_show',toolCallId='live-board',summary='Session whiteboard'
     await appendTranscriptMessage({agentId,sessionKey,sessionId,env},{message:{
       role:'toolResult',toolName,toolCallId,timestamp:Date.now(),content:[{type:'text',text:summary}],
       details:{pluginInlineView:{pluginId,viewId:'board',version:1,payload:{boardId:'main'},summary},
         pluginInlineViewInvocation:{pluginId,toolName,toolCallId}},__openclaw:{runId:'board-proof'}
     }})
   }
   for(const [i,user] of process.argv.slice(1).entries()){
     const profile=ensureProfileForEmail(user)
     setUserProfileRole(profile.id,i?'spectator':'creator')
   }
 `,...users],{env,cwd:core,windowsHide:true,stdio:'inherit'})
 if((await once(profiles,'exit'))[0])throw Error('profile seed failed')
}
const child=spawn(process.execPath,[cli,'gateway','run','--port','31738','--bind','loopback'],{env,windowsHide:true})
const safe=s=>s.replace(/[a-f0-9]{20,}/ig,'…').replace(/https?:\S+/g,'URL').slice(0,400)
for(const st of [child.stderr,child.stdout])st.on('data',d=>{if(/errorCode|refused/.test(d))console.log(safe(String(d)))})
let browser,page
const delivery=Promise.withResolvers()
async function open(i){
 const p=page=await browser.newPage({colorScheme:i?'dark':'light',viewport:{width:1440,height:850}})
 await p.context().addCookies([{url:origin,name:'lab',value:cookie+i,httpOnly:true}])
 p.on('websocket',ws=>{
   const calls=new Set()
   ws.on('framesent',({payload})=>{
     try{const m=JSON.parse(payload);if(m.method==='tldraw.notify')calls.add(m.id)}catch{}
   })
   ws.on('framereceived',({payload})=>{
     try{
       const m=JSON.parse(payload)
       if(embedded && m.payload?.inlineViews)console.log('catalog',m.payload.inlineViews,m.payload.plugins?.map(x=>x.pluginId))
       if(!calls.delete(m.id))return
       console.log('Notification RPC',m.ok?Object.keys(m.payload??{}).join(','):m.error?.code)
       if(!m.payload?.pending)delivery.resolve(m.payload)
     }catch{}
   })
 })
 p.on('websocket',ws=>ws.on('framereceived',({payload})=>{try{const m=JSON.parse(payload);if(m.error)console.log(safe(m.error.message));if(m.payload?.type==='hello-ok')console.log('connected',i,m.payload.auth?.scopes)}catch{}}))
 if(embedded)p.on('console',m=>{if(m.type()==='error'&&/plugin|tldraw/i.test(m.text()))console.log(safe(m.text()))})
 await p.goto(origin+(dashboard?'/dashboard/main':'/?session=agent:main:main'))
 if(!embedded)await p.locator('[aria-label*=Whiteboard]').first().click({timeout:15000})
 if(reader&&!viewer&&i===1){
   await p.getByRole('alert').filter({hasText:'Check your access'}).waitFor({timeout:15000})
   if(await p.locator('.oc-board [data-live=true]').count())throw Error('Reader joined as editor')
   await p.screenshot({path:join(root,'reader.png')})
   return p
 }
 await p.locator('.oc-board [data-live=true]').waitFor({timeout:embedded?30000:10000})
 if(embedded)console.log('Board bounds',await p.locator('.oc-board').first().boundingBox())
 if(embedded)await p.screenshot({path:join(root,(dashboard?'dashboard-':'chat-')+i+'.png')})
 return p
}
try{
 while(child.exitCode===null&&!(await fetch('http://127.0.0.1:31738/readyz').catch(()=>null))?.ok)await new Promise(r=>setTimeout(r,500))
 if(child.exitCode!==null)throw Error('gateway exited')
 console.log('Gateway ready')
 browser=await chromium.launch({channel:'chrome'})
 const a=await open(0),b=await open(1)
 if(viewer){
   const draw=async(p,y)=>{
     await p.bringToFront()
     page=p
     const canvas=p.locator('.oc-board:visible .tl-canvas').first()
     await canvas.click({position:{x:65,y}})
     if(dashboard&&p===a){
       console.log('Canvas focused',await canvas.evaluate(el=>el.closest('.oc-board').contains(document.activeElement)))
       await p.keyboard.press('r')
       if(await p.locator('textarea').evaluateAll(nodes=>nodes.some(n=>n.value==='r')))throw Error('Shortcut typed in chat')
     }
     else if(p===a)await p.locator('.oc-board:visible [data-testid="tools.rectangle"]').first().click()
     else {
       await canvas.evaluate(el=>el.closest('.tl-container').focus())
       if(!dashboard)await p.keyboard.press('r')
     }
     const box=await canvas.boundingBox()
     await p.mouse.move(box.x+75,box.y+y)
     await p.mouse.down()
     await p.mouse.move(box.x+210,box.y+y+70,{steps:10})
     await p.mouse.up()
     await p.keyboard.press('Escape')
   }
   const shape=p=>p.locator('.oc-board:visible .tl-shape')
   await draw(a,dashboard?65:120)
   if(dashboard)await a.locator('.tl-shape[data-shape-type=geo]').first().waitFor()
   await shape(a).first().waitFor()
   page=b
   await b.bringToFront()
   await shape(b).first().waitFor()
   console.log('Editor shape visible to viewer')
   await draw(b,dashboard?90:embedded?155:240)
   await draw(a,dashboard?140:embedded?195:360)
   await shape(b).nth(1).waitFor()
   if(process.argv.includes('--mermaid')){
     const canvas=a.locator('.oc-board:visible .tl-container').first()
     await canvas.focus()
     await canvas.evaluate(el=>{
       const clipboardData=new DataTransfer()
       clipboardData.setData('text/plain','flowchart LR\nA[Plan] --> B[Build]')
       el.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}))
     })
     for(const p of [a,b]){
       page=p
       await p.bringToFront()
       const board=p.locator('.oc-board:visible')
       await board.locator('.tl-shape[data-shape-type=arrow]').waitFor({state:'attached'})
       await board.screenshot({path:join(root,p===a?'flow-editor.png':'flow-viewer.png')})
     }
     await a.bringToFront()
     await a.keyboard.press('Control+z')
     await b.locator('.oc-board:visible .tl-shape[data-shape-type=arrow]').waitFor({state:'detached'})
     console.log('Mermaid flowchart reached viewer. Undo removed diagram.')
   }
   let keys
   for(const p of [a,b]){
     await p.bringToFront()
     page=p
     const board=p.locator('.oc-board:visible')
     await board.getByText('People · 2',{exact:true}).click()
     const rows=board.locator('.oc-people li')
     for(const role of ['Editor','Viewer'])await rows.getByText(role,{exact:true}).waitFor()
     if(await shape(p).count()!==2)throw Error('Incorrect shape count')
     const ids=await shape(p).evaluateAll(nodes=>nodes.map(el=>el.dataset.shapeId).sort())
     if(!ids.every(Boolean)||new Set(ids).size!==2||keys&&keys!==ids.join(','))throw Error('Different shape records')
     keys=ids.join(',')
     const colors=await board.evaluate(el=>{
       const line=el.querySelector('.tl-shape svg path')
       return {theme:el.querySelector('.tl-theme__dark')?'dark':'light',canvas:getComputedStyle(el.querySelector('.tl-canvas')).backgroundColor,stroke:line&&getComputedStyle(line).stroke}
     })
     console.log('Palette',colors)
     await board.screenshot({path:join(root,p===a?'editor.png':'viewer.png')})
   }
   console.log('Both clients show Editor and Viewer. Two editor shapes, no viewer shape.')
 }else if(reader){
   await a.bringToFront()
   await a.locator('.oc-board [data-live=true]').waitFor()
   console.log('Editor live, reader denied on write-only Gateway')
 }else{
 console.log('Both boards live')
 await a.bringToFront();page=a
 const board=a.locator('.oc-board:visible')
 await board.getByText('People · 2',{exact:true}).click()
 for(const editor of [a,b]){
   const rows=editor.locator('.oc-board:visible .oc-people li')
   await rows.nth(1).waitFor({state:'attached'})
   if(await rows.count()!==2||await rows.getByText('Editor',{exact:true}).count()!==2)throw Error('Expected two Gateway editors')
 }
 console.log('Two authenticated editors in both board rosters')
 await board.getByText('People · 2',{exact:true}).click()
 await board.locator('button[title*="Comment"]:visible,button[aria-label*="Comment"]:visible').first().click()
 const box=await board.locator('.tl-canvas').boundingBox()
 await a.mouse.click(box.x+125,box.y+215)
 const input=board.locator('.tlui-cmt-composer [contenteditable=true]:visible').last()
 await input.click();await a.keyboard.type('@')
 await a.locator('.tlui-cmt-mention-list__name').first().click({timeout:5000})
 await a.keyboard.insertText(' Review the board');await a.keyboard.press('Enter')
 page=b
 await b.getByText('1 unread mention',{exact:true}).waitFor({timeout:6000})
 console.log('Human mention received on board')
 const outcome=await Promise.race([delivery.promise,a.getByText('Inbox delivery unconfirmed',{exact:true}).waitFor().then(()=>null,()=>null)])
 if(!outcome?.[process.argv.includes('--board-only')?'local':'sent'])throw Error('Unexpected notification delivery')
 if(process.argv.includes('--board-only')){
   await a.getByText('Board mention only. Inbox unavailable for this recipient.',{exact:true}).waitFor()
   console.log('Board-only fallback displayed to sender')
   await a.locator('.oc-board:visible').first().screenshot({path:join(root,'local.png')})
 }else{
 await b.bringToFront()
 const inbox=b.locator('openclaw-sidebar-attention button:visible').first()
 await b.getByText('1 notification',{exact:true}).or(b.getByText('1 inbox item',{exact:true})).first().waitFor()
 console.log('Inbox control',safe(await inbox.evaluate(n=>[n.title,n.getAttribute('aria-label'),n.innerText].join(' '))))

 await inbox.click()

 const row=b.locator('[data-attention-kind=mention]').first()
 await row.waitFor({timeout:5000})
 const launch=row.locator('.sidebar-mention-row__actions a')
 if(!await launch.isVisible())await row.getByText(/mentioned you/).first().click({timeout:5000})
 await launch.waitFor({timeout:5000})
 await b.screenshot({path:join(root,'inbox.png')})
 await launch.click()
 console.log('Opened native Inbox link')
 await b.locator('.oc-board:visible').getByText('Review the board',{exact:false}).first().waitFor({timeout:10000})
 await b.locator('.oc-board:visible').first().screenshot({path:join(root,'opened.png')})
 console.log('Inbox opened original comment')
 }

 }
}catch(e){console.log(safe(e.message));if(page){console.log(safe(await page.locator('body').innerText()));await page.screenshot({path:join(root,'diagnostic.png')})};process.exitCode=1}
finally{await browser?.close();proxy.close();child.kill();if(child.exitCode===null&&child.signalCode===null)await once(child,'exit')}
