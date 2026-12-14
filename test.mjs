import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { WebSocket } from 'ws'
import plugin from './index.mjs'

test('two Control UI clients share only the authorized session', async t => {
  let service, method, route, tool, invite, board
  const stateDir = mkdtempSync(join(tmpdir(), 'board-test-'))
  const handlers=new Map()
  const grants = []
  let viewerId
  plugin.register({
    pluginConfig:{viewerAccess:true},
    registerTool(factory){tool=factory},
    registerService(s) { service = s },
    registerGatewayMethod(name, handler, options) {
      handlers.set(name,handler)
      if(name==='tldraw.watch')assert.deepEqual(options,{scope:'operator.sessions.read',sessionAccess:{mode:'read'}})
      if(name==='tldraw.invite'){invite=handler;return}
      if(name!=='tldraw.join')return
      assert.equal(options.sessionAccess.mode, 'write')
      method = handler
    },
    registerHttpRoute(r) { route = r },
  })
  service.start({ stateDir })
  function issue(sessionId,watch=false,boardId='main') {
    const controller = new AbortController()
    grants.push(controller)
    let reply
    const endpoint=watch?handlers.get('tldraw.watch'):method
    endpoint({params:{boardId},client:{connId:String(grants.length),authenticatedUserProfile:{profileId:String(grants.length),displayName:'Participant '+grants.length}},sessionAccessAuthority: {
      target: { agentId:'example', sessionKey:'same-key', sessionId },
      assertCurrent() {},
      retain: () => ({signal:controller.signal, assertCurrent(){controller.signal.throwIfAborted()}, release(){controller.released = true; controller.done?.()}}),
    }, respond(ok, result){ assert.ok(ok); reply = result } })
    if(watch)viewerId=reply.view
    if(sessionId==='A')board??=reply.view
    return reply
  }
  for (const access of [undefined, {sandboxRequired:true}]) {
    method({sessionAccessAuthority:access, respond(ok){assert.equal(ok,false)}})
  }
  const server = createServer(async(req,res) => {
    if(req.url.startsWith("/rpc/")){
      let body=""
      for await(const part of req)body+=part
      handlers.get(req.url.slice(5))({params:JSON.parse(body),client:{connId:"2"},respond(ok,result){res.end(JSON.stringify(result??{}))}})
      return
    }
    if (/^\/[\w-]+\.js$/.test(req.url) || req.url === '/index.css') {
      res.setHeader('content-type', req.url.endsWith('js')?'text/javascript':'text/css')
      return res.end(readFileSync('dist/control-ui'+req.url))
    }
    if(req.url==='/join/Viewer')return res.end(JSON.stringify(issue('A',true)))
    if (req.url.startsWith('/join/')) return res.end(JSON.stringify(issue(req.url.slice(6))))
    res.setHeader('content-type','text/html')
    res.end(`<!doctype html><link rel="stylesheet" href="/index.css"><style>body{margin:0}main{height:100vh}</style><main></main>
    <script type=module>
      import plugin from '/index.js'
      let panel, action
      const host = {basePath:'',request:async (method,params)=>{
        const {sessionKey}=params
        if(method!=='tldraw.join') return (await fetch('/rpc/'+method,{method:'POST',body:JSON.stringify(params)})).json()
        return (await fetch('/join/'+sessionKey)).json()
      },ui:{
        registerPage(){}, registerPanel(p){panel=p}, registerAction(a){action=a},
        openPanel(id,props){window.view=panel.mount(document.querySelector('main'),{props})}
      }}
      plugin.activate(host)
      action.run({sessionKey:location.pathname.slice(1)})
    </script>`)
  })
  server.on('upgrade',(req,socket,head)=>route.handleUpgrade(req,socket,head))
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const origin = 'http://127.0.0.1:'+server.address().port
  t.after(()=>{service.stop();server.closeAllConnections();server.close()})
  const url = origin.replace('http','ws')+route.path+'?ticket='+issue('test').ticket
  const connect = (source) => new Promise(resolve=>{
    const ws = new WebSocket(url,{origin:source})
    ws.on('unexpected-response',(_,res)=>{res.resume();resolve(res.statusCode)})
    ws.on('open',()=>resolve(ws))
    ws.on('error',()=>{})
  })
  assert.equal(await connect('https://invalid.example'),403)
  const first = await connect(origin)
  assert.equal(await connect(origin),403)
  const closed = new Promise(resolve=>first.once('close',resolve))
  const released = new Promise(resolve=>grants[0].done=resolve)
  grants[0].abort()
  await released
  await closed
  assert.ok(grants[0].released)
  const browser = await chromium.launch({channel:'chrome'})
  t.after(()=>browser.close())
  async function open(id) {
    const page = await browser.newPage({viewport:{width:850,height:530}})
    page.on('pageerror',err=>console.log(err.message.slice(0,200)))
    page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,150))})
    await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
    await page.goto(origin+'/'+id)
    await page.getByText('Gateway live',{exact:true}).waitFor({timeout:8000})
    await page.locator('.tl-canvas').first().waitFor({timeout:5000})
    return page
  }
  const a = await open('A'), b = await open('A'), c = await open('B')
  const draw = async (page,x,y,key)=>{
    await page.mouse.click(350,180)
    await page.keyboard.press(key)
    await page.mouse.move(x,y)
    await page.mouse.down()
    await page.mouse.move(x+180,y+100,{steps:10})
    await page.mouse.up()
  }
  await draw(a,145,145,'r')
  await b.locator('.tl-shape').first().waitFor({timeout:5000})
  await draw(b,510,245,'o')
  await a.locator('.tl-shape').nth(1).waitFor({timeout:5000})
  assert.equal(await c.locator('.tl-shape').count(),0)
  mkdirSync('proof',{recursive:true})
  assert.match(await a.locator('.tlui-icon').first().evaluate(x=>getComputedStyle(x).maskImage),/image\/svg/)
  await a.screenshot({path:'proof/live.png'})
  const source=agentId=>({agentId,sessionKey:'agent:'+agentId+':main',sessionId:'run-'+agentId,assertInvocationCurrent(){}})
  function link(agentId,enable,connId='2',mode='notes'){
    const access=new AbortController()
    const grantMode=mode==='notes'?invite:handlers.get('tldraw.delegate')
    grantMode({client:{connId},params:{view:board,enable,mode},sessionAccessAuthority:{
      target:source(agentId),assertCurrent(){},
      retain:()=>({signal:access.signal,assertCurrent(){access.signal.throwIfAborted()},release(){}})
    },respond(ok){assert.equal(ok,connId==='2')}})
    return access
  }
  const add=(name,ctx={})=>tool({...source(name),...ctx}).execute('demo',{text:'Draft from '+name,x:name==='Scout'?90:470,y:125})
  link('Scout',true,'foreign')
  await assert.rejects(add('Scout'))
  const scout=link('Scout',true)
  link('Aegis',true)
  await assert.rejects(add('Scout',{sandboxed:true}))
  await assert.rejects(add('Scout',{sessionId:'other'}))
  await assert.rejects(add('Scout',{assertInvocationCurrent(){throw Error('expired')}}))
  await Promise.all([add('Scout'),add('Aegis')])
  for(const page of [a,b]){
    await page.locator('.tl-shape[data-shape-type=note]').nth(1).waitFor({timeout:4000})
    assert.equal(await page.locator('.oc-agent').count(),2)
  }
  assert.equal(await c.locator('.tl-shape').count(),0)
  await a.screenshot({path:'proof/agents.png'})
  const edit=async(actions)=>JSON.parse((await tool(source('Artist')).execute('demo',{actions})).content[0].text)
  link('Artist',true)
  await assert.rejects(edit([{op:'inspect'}]))
  link('Artist',true,'2','review')
  const [review]=await edit([{op:'inspect'}])
  const [reviewNote]=await edit([{op:'comment',id:review.shapes[0].id,text:'Check alignment'}])
  await edit([{op:'reply',id:reviewNote.id,text:'Reviewed'}])
  await assert.rejects(add('Artist'),/Review access/)
  for(const op of ['snapshot','delete','move','resolve','page','draw','unknown']){
    await assert.rejects(edit([{op:'inspect'},{op,id:reviewNote.id}]),/does not allow/)
  }
  const artist=link('Artist',true,'2','full')
  const [before]=await edit([{op:'inspect'}])
  const [one,two,arrow]=await edit([{op:'geo',geo:'rectangle',x:10,y:15,text:'Alpha',as:'a'},{op:'geo',geo:'ellipse',x:360,y:50,text:'Beta',as:'b'},{op:'arrow',from:'a',to:'b'}])
  await edit([{op:'update',id:two.id,text:'Gamma'},{op:'move',id:one.id,x:15,y:25}])
  const [state]=await edit([{op:'inspect'}])
  assert.equal(state.total,before.total+3)
  assert.equal(state.shapes.find(s=>s.id===arrow.id).links.length,2)
  await b.getByText('Gamma',{exact:true}).first().waitFor({timeout:3000})
  await assert.rejects(edit([{op:'note',text:'abort'},{op:'move',id:'missing'}]))
  assert.equal((await edit([{op:'inspect'}]))[0].total,state.total)
  const snap=await tool(source('Artist')).execute('demo',{actions:[{op:'snapshot'}]})
  assert.ok(snap.content[1].data.startsWith('iVBOR'))
  const [comment]=await edit([{op:'comment',id:one.id,text:'Review'}])
  await edit([{op:'reply',id:comment.id,text:'OK'},{op:'resolve',id:comment.id}])
  await edit([{op:'draw',points:[{x:0,y:0},{x:20,y:10}]},{op:'highlight',points:[{x:20,y:30},{x:40,y:20}]},{op:'text',text:'test'},{op:'frame',text:'Frame'}])
  await edit([{op:'align',ids:[one.id,two.id],axis:'top'},{op:'stack',ids:[one.id,two.id]},{op:'rotate',id:two.id,degrees:30},{op:'resize',id:one.id,w:100,h:50}])
  const [frame]=await edit([{op:'frame',text:'Research',x:600,y:200}])
  await edit([{op:'reparent',id:comment.id,to:frame.id}])
  const [filtered]=await edit([{op:'inspect',text:'Gamma'}])
  assert.equal(filtered.total,1)
  await edit([{op:'select',id:one.id},{op:'zoom',id:one.id},{op:'pan',x:100,y:100},{op:'fit'},{op:'front',id:one.id},{op:'back',id:one.id},{op:'flip',id:one.id},{op:'point',x:50,y:40}])
  const [copy]=await edit([{op:'duplicate',id:one.id}])
  assert.notEqual(copy.id,one.id)
  await edit([{op:'distribute',ids:[one.id,two.id,copy.id]},{op:'pack',ids:[one.id,two.id,copy.id]}])
  const [group]=await edit([{op:'group',ids:[one.id,two.id]}])
  await edit([{op:'ungroup',id:group.id},{op:'delete',ids:[one.id,two.id]}])
  await edit([{op:'page',text:'New'},{op:'renamePage',text:'Renamed'},{op:'switchPage',id:before.page}])
  artist.abort()
  await assert.rejects(edit([{op:'inspect'}]))
  scout.abort()
  link('Aegis',false)
  await assert.rejects(add('Scout'))
  await assert.rejects(add('Aegis'))
  const viewer=await open('Viewer')
  await viewer.getByText('View only').waitFor()
  await viewer.locator('.tl-shape').first().waitFor()
  assert.equal(await viewer.getByText(/Agents ·/).count(),0)
  await a.locator('.tl-canvas').first().waitFor({timeout:3000})
  const beforeWatch=await a.locator('.tl-shape').count()
  await draw(viewer,210,270,'r')
  const targetViewer={agentId:'example',sessionKey:'same-key',sessionId:'A'}
  for(const name of ['invite','delegate','background']){
    handlers.get('tldraw.'+name)({params:{view:viewerId,enable:true,mode:name==='delegate'?'full':'notes'},
      client:{connId:String(grants.length)},sessionAccessAuthority:{target:targetViewer,assertCurrent(){},retain(){throw Error('viewer escalated')}},
      respond(ok){assert.equal(ok,false)}})
  }
  await draw(a,230,260,'r')
  await viewer.locator('.tl-shape').nth(beforeWatch).waitFor()
  assert.equal(await a.locator('.tl-shape').count(),beforeWatch+1)
  function rpc(view,connId,method,sessionId,params){
    let result
    handlers.get(method)({client:{connId},sessionAccessAuthority:{
      target:{agentId:'example',sessionKey:'same-key',sessionId},assertCurrent(){}
    },params:{view,...params},respond(ok,data){result=ok?data:false}})
    return result
  }
  const guest=(method,params)=>rpc(viewerId,String(grants.length),method,'A',params)
  const owner=params=>rpc(board,'2','tldraw.library','A',params)
  assert.equal(guest('tldraw.library',{action:'new',template:'blank',name:'Forbidden'}),false)
  assert.equal(guest('tldraw.browse',{action:'duplicate',name:'Forbidden'}),false)
  assert.equal(rpc(board,'2','tldraw.library','B',{action:'list'}),false)
  assert.equal(rpc(board,'3','tldraw.library','A',{action:'list'}),false)
  const retro=owner({action:'new',name:'Retro',template:'retro'})
  assert.ok(retro.id)
  assert.ok(guest('tldraw.browse',{action:'list'}).boards.some(b=>b.id===retro.id))
  for(const boardId of [retro.id,'../library','other']){
    method({params:{boardId},sessionAccessAuthority:{target:{agentId:'example',sessionKey:'same-key',sessionId:'B'},assertCurrent(){}},respond(ok){assert.equal(ok,false)}})
  }
  const saved=owner({action:'save',name:'Checkpoint'})
  assert.equal(saved.versions[0].name,'Checkpoint')
  assert.equal(owner({action:'restore',version:'not-a-version',name:'Clone'}),false)
  await viewer.screenshot({path:'proof/viewer.png'})
  await viewer.close()
  const controller=new AbortController()
  const target={agentId:'example',sessionKey:'same-key',sessionId:'A'}
  const ctx={...target,assertInvocationCurrent(){}}
  const background=tool(ctx)
  const enable=(key,okExpected,mode='notes')=>handlers.get('tldraw.background')({params:{view:board,enable:true,mode},client:{connId:'2'},
    sessionAccessAuthority:{target:{...target,sessionKey:key},assertCurrent(){},retain:()=>({signal:controller.signal,release(){},assertCurrent(){controller.signal.throwIfAborted()}})},
    respond(ok){assert.equal(ok,okExpected)}})
  enable('other',false)
  enable('same-key',true)
  const actions=[{op:'geo',as:'a',text:'Input',x:60,y:300},{op:'geo',as:'b',geo:'ellipse',text:'Result',x:430,y:300},{op:'arrow',from:'a',to:'b'}]
  await assert.rejects(background.execute('notes-only',{actions}))
  enable('same-key',false,'full')
  enable('same-key',true,process.env.BROWSER_EDIT?'browser':'diagram')
  await Promise.all([a.close(),b.close(),c.close()])
  if(process.env.BROWSER_EDIT){
    const find=async()=>JSON.parse((await background.execute('list',{actions:[{op:'inspect'}]})).content[0].text)[0]
    const first=await find()
    const shape=first.shapes.find(s=>s.type==='geo')
    assert.ok(shape)
    await background.execute('edit',{actions:[{op:'update',id:shape.id,text:'Background edit'}]})
    assert.equal((await find()).shapes.find(s=>s.id===shape.id).text,'Background edit')
    const update=()=>background.execute('concurrent',{actions:[{op:'move',id:shape.id,x:5,y:0}]})
    const firstEdit=update()
    await assert.rejects(update(),/Another agent/)
    await firstEdit
    const interrupted=update()
    controller.abort()
    await assert.rejects(interrupted)
    await assert.rejects(find())
    const reopened=await open('A')
    await reopened.getByText('Background edit',{exact:true}).first().waitFor({state:'attached'})
    await reopened.close()
    return
  }
  await assert.rejects(background.execute('edit',{actions:[{op:'inspect'}]}))
  await assert.rejects(background.execute('remove',{actions:[{op:'delete',id:one.id}]}))
  await assert.rejects(background.execute('invalid',{actions:[{...actions[0],text:'Must roll back'},{op:'arrow',from:'a',to:one.id}]}))
  const diagram=await background.execute('append',{actions})
  assert.equal(diagram.details.items.length,3)
  const added=await background.execute('closed',{text:'After closing'})
  assert.ok(added.details.id)
  controller.abort()
  await assert.rejects(background.execute('expired diagram',{actions}))
  await assert.rejects(background.execute('revoked',{text:'Denied'}))
  service.stop()
  service.start({stateDir})
  assert.ok(issue('A',false,retro.id).ticket)
  const restored = await open('A')
  await restored.locator('.tl-shape').nth(1).waitFor({timeout:5000})
  await restored.getByText('example · After closing',{exact:true}).first().waitFor({state:'attached',timeout:5000})
  for(const name of ['Input','Result'])await restored.getByText(name,{exact:true}).first().waitFor({state:'attached',timeout:5000})
  assert.equal(await restored.getByText('Must roll back').count(),0)
  await restored.screenshot({path:'proof/diagram.png'})
  await restored.evaluate(()=>window.view.dispose())
  assert.equal(await restored.locator('.tl-canvas').count(),0)
})
