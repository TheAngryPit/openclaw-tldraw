import {test} from 'node:test'
import assert from 'node:assert/strict'
import {collaboration} from './agents.mjs'
import plugin from './index.mjs'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

test('Gateway profiles unify login methods within one board only',t=>{
  let start,joinBoard
  plugin.register({
    registerTool(){},registerHttpRoute(){},
    registerService(service){start=service.start;t.after(()=>service.stop())},
    registerGatewayMethod(name,fn){if(name==='tldraw.join')joinBoard=fn}
  })
  start({stateDir:mkdtempSync(join(tmpdir(),'board-identities-'))})
  function person(client,sessionId='conversation'){
    let result
    const signal=new AbortController().signal
    joinBoard({client,params:{profileId:'fake'},sessionAccessAuthority:{
      target:{agentId:'agent',sessionKey:'main',sessionId},assertCurrent(){},retain:()=>({signal,release(){}})
    },respond(ok,data){assert.ok(ok);result=data.person}})
    return result
  }
  const profile={profileId:'private-id',displayName:'Test operator'}
  const first=person({authenticatedUserProfile:profile,authenticatedUserId:'id-one'})
  assert.deepEqual(first,person({authenticatedUserProfile:profile,authenticatedUserId:'id-two'}))
  assert.equal(first.name,profile.displayName)
  assert.ok(!JSON.stringify(first).includes(profile.profileId))
  assert.notEqual(first.id,person({authenticatedUserProfile:profile},'other').id)
  assert.notEqual(first.id,person({authenticatedUserId:profile.profileId}).id)
  const shared=person({usesSharedGatewayAuth:true})
  assert.equal(shared.name,'Shared access '+shared.id.slice(0,4))
  assert.notEqual(shared.id,person({usesSharedGatewayAuth:true}).id)
  const user={authenticatedUserId:'id-one'}
  assert.equal(person(user).id,person(user).id)
  assert.notEqual(person(user).id,person(user,'other').id)
  assert.match(person({authenticatedUserProfile:{displayName:'Owner'}}).name,/^Guest /)
  assert.notEqual(person({}).id,person({}).id)
})

test('delegation enforces method boundaries and revokes an outstanding claim',async()=>{
  const methods=new Map()
  let factory,request
  const {views,detach}=collaboration({
    registerTool(f){factory=f},
    registerGatewayMethod(name,handler,opts){methods.set(name,{handler,opts})}
  })
  const ctx={agentId:'scout',sessionKey:'agent:scout:main',sessionId:'session',assertInvocationCurrent(){}}
  const signal=new AbortController().signal
  const grant={signal,assertCurrent(){},release(){}}
  views.set('view',{conn:'connection',grant,room:{sendCustomMessage(_,message){request=message.request}},invites:new Map()})
  function call(method,params,options={}){
    let ok
    methods.get('tldraw.'+method).handler({client:{connId:'connection'},params:{view:'view',...params},
      sessionAccessAuthority:{target:ctx,assertCurrent(){},retain:()=>grant},
      ...options,respond(success){ok=success}})
    return ok
  }
  const opts=methods.get('tldraw.delegate').opts
  assert.equal(opts.scope,'operator.write')
  assert.deepEqual(opts.sessionAccess,{mode:'write',allowOwnSessionScope:false,requiredTool:'whiteboard_draw'})
  const full={enable:true,mode:'full'}
  assert.equal(call('invite',full),false)
  assert.equal(call('delegate',full,{sessionAccessAuthority:{sandboxRequired:true}}),false)
  assert.equal(call('delegate',full,{client:{connId:'different'}}),false)
  assert.equal(call('delegate',{enable:true,mode:'unknown'}),false)
  for(const action of ['revoke','downgrade','detach']){
    assert.ok(call('delegate',full))
    const result=factory(ctx).execute('job',{actions:[{op:'inspect'}]})
    assert.ok(request)
    if(action==='detach')detach('view')
    else assert.ok(call('invite',{enable:action==='downgrade'}))
    await assert.rejects(result,/revoked/)
    assert.equal(call('claim',{request}),false)
  }
})

test('overlapping edits proceed independently even if one fails',async()=>{
  const {coordinate}=await import('./coordinate.mjs')
  const peers=[]
  const room={getSessions:()=>[{sessionId:'viewer',isConnected:true}],sendCustomMessage:(_,msg)=>peers.push(msg)}
  const pending=Promise.withResolvers()
  const first=coordinate(room,'main',[{op:'move',ids:['a','b']}],()=>pending.promise)
  await coordinate(room,'scout',[{op:'update',id:'b'}],()=>true)
  await coordinate(room,'scout',[{op:'update',id:'c'}],()=>true)
  await coordinate(room,'scout',[{op:'inspect',ids:['b']}],()=>true)
  pending.reject(Error('cancelled'))
  await assert.rejects(first,/cancelled/)
  await coordinate(room,'scout',[{op:'move',id:'b'}],()=>true)
  assert.deepEqual(peers.filter(p=>p.name==='main').map(p=>p.state),['Editing','Stopped'])
})

test('browser edits fail before writing when a collaborator changed the document',async()=>{
  const {commitChanges}=await import('./browser-worker.mjs')
  const tx={getClock:()=>5,set:()=>assert.fail(),delete:()=>assert.fail()}
  const room={storage:{transaction:fn=>fn(tx)}}
  assert.throws(()=>commitChanges(room,{clock:4},{},['shape:x'],()=>{}),/Board changed/)
  assert.throws(()=>commitChanges(room,{clock:5},{},['shape:x'],()=>{throw Error('expired')}),/expired/)
})

test('saved versions cannot be restored across sessions or boards, including after restart',async()=>{
  const {library}=await import('./library.mjs')
  const dir=mkdtempSync(join(tmpdir(),'library-test-'))
  let snapshot={documents:[{id:'one'}]}
  const restored=[]
  const start=()=>library(dir,()=>({loadSnapshot:data=>restored.push(data)}),()=>{})
  const view={scope:'a',board:'main',room:{getCurrentSnapshot:()=>snapshot}}
  const first=start()
  const {versions}=first.change(view,{action:'save',name:'Before'})
  first.close()
  const db=start()
  try{
    snapshot.documents.push({id:'two'})
    const restore={action:'restore',version:versions[0].id,name:'Copy'}
    assert.throws(()=>db.change({...view,scope:'b'},restore),/Unknown version/)
    assert.throws(()=>db.change({...view,board:'other'},restore),/Unknown version/)
    const copy=db.change(view,restore)
    assert.equal(db.find('a',copy.id).name,'Copy')
    assert.ok(!db.find('b',copy.id))
    assert.equal(restored[0].documents.length,1)
    db.change(view,{action:'duplicate',name:'Latest'})
    assert.equal(restored[1].documents.length,2)
    assert.throws(()=>db.change(view,{action:'new',name:'Invalid',template:'constructor'}))
    assert.equal(db.list('b','main').boards.length,1)
  }finally{db.close()}
})

test('page changes and creations reach the editor in either order',async()=>{
  const {coordinate}=await import('./coordinate.mjs')
  const room={}
  for(const [first,second] of [['geo','switchPage'],['page','note']]){
    const pending=Promise.withResolvers()
    const active=coordinate(room,'one',[{op:first}],()=>pending.promise)
    await coordinate(room,'two',[{op:second}],()=>true)
    await coordinate(room,'reader',[{op:'inspect'}],()=>true)
    pending.resolve()
    await active
    await coordinate(room,'two',[{op:second}],()=>true)
  }
})

test('automatic history evicts only old automatic copies and enforces board ownership',async()=>{
  const {library}=await import('./library.mjs')
  const dir=mkdtempSync(join(tmpdir(),'library-test-'))
  let revision=0,copy
  const room={getCurrentSnapshot:()=>({revision})}
  const start=()=>library(dir,()=>({loadSnapshot:data=>{copy=data}}),()=>{})
  const view={scope:'a',board:'main',room}
  let db=start()
  db.change(view,{action:'save',name:'Keep'})
  for(revision=1;revision<=14;revision++)db.checkpoint('a','main',room)
  db.close()
  db=start()
  try{
    const versions=db.list('a','main').versions
    assert.equal(versions.length,13)
    assert.equal(versions[0].name,'Keep')
    const restore={action:'restore',version:versions.at(-1).id,name:'Recovered'}
    for(const override of [{scope:'b'},{board:'other'}])assert.throws(()=>db.change({...view,...override},restore))
    db.change(view,restore)
    assert.equal(copy.revision,3)
    assert.equal(revision,15)
    assert.equal(db.checkpoint('a','main',{getCurrentSnapshot:()=>({text:'x'.repeat(32*1024*1024)})}),false)
    assert.equal(db.list('a','main').versions.length,13)
    const large={getCurrentSnapshot:()=>({text:'x'.repeat(17*1024*1024)})}
    assert.ok(db.checkpoint('a','main',large))
    const previous=db.list('a','main').versions[1].id
    assert.ok(db.checkpoint('a','main',large))
    const remaining=db.list('a','main').versions
    assert.equal(remaining.length,2)
    assert.equal(remaining[0].name,'Keep')
    assert.notEqual(remaining[1].id,previous)
  }finally{db.close()}
})
test('offline media maintenance preserves live and historical assets and verifies recovery',async()=>{
  const {library}=await import('./library.mjs')
  const {maintain}=await import('./maintain-media.mjs')
  const {DatabaseSync}=await import('node:sqlite')
  const dir=mkdtempSync(join(tmpdir(),'library-test-'))
  const scope='a'.repeat(64)
  const db=library(dir)
  const add=()=>db.media(scope,{part:0,data:'AA==',mime:'image/png',final:true},true).id
  const src=id=>'https://tldraw.invalid/media/'+id
  const live=add(),manual=add(),automatic=add(),unused=add()
  db.change({scope,board:'main',room:{getCurrentSnapshot:()=>({src:src(manual)})}},{action:'save',name:'Manual'})
  db.checkpoint(scope,'main',{getCurrentSnapshot:()=>({src:src(automatic)})})
  db.close()
  const board=new DatabaseSync(join(dir,scope+'.sqlite'))
  board.exec('CREATE TABLE documents(state BLOB)')
  board.prepare('INSERT INTO documents VALUES(?)').run(Buffer.from(JSON.stringify({props:{src:src(live)}})))
  board.close()
  assert.deepEqual(maintain(dir),{files:1,bytes:1})
  assert.deepEqual(maintain(dir,'archive'),{files:1,bytes:1})
  const read=id=>{const store=library(dir);try{return store.media(scope,{id,part:0},false).data}finally{store.close()}}
  for(const id of [manual,automatic,live])assert.equal(read(id),'AA==')
  assert.throws(()=>read(unused),/Missing media/)
  assert.equal(maintain(dir,'restore').restoredParts,1)
  assert.equal(read(unused),'AA==')
})
test('navigation rejects changed drawings and different connection keys',async()=>{
  const {navigationHistory}=await import('./navigation.ts')
  const resume=navigationHistory()
  let shape={id:'shape:a',typeName:'shape',x:10}
  let stacks='first'
  const editor={store:{allRecords:()=>[shape]},clearHistory:()=>{stacks=null},
    history:{flushPendingDiff(){},stacks:{get:()=>stacks,set:value=>{stacks=value}}}}
  resume(editor,'original')()
  stacks='fresh'
  resume(editor,'other')
  assert.equal(stacks,'fresh')
  resume(editor,'original')()
  assert.equal(stacks,'first')
  shape={...shape,x:30}
  stacks='new'
  resume(editor,'original')
  assert.equal(stacks,'new')
})
