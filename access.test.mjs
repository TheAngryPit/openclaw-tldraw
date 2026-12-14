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
  assert.equal(person({usesSharedGatewayAuth:true}).name,'Shared owner')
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

test('overlapping edits fail while unrelated records and inspectors remain available',async()=>{
  const {coordinate}=await import('./coordinate.mjs')
  const peers=[]
  const room={getSessions:()=>[{sessionId:'viewer',isConnected:true}],sendCustomMessage:(_,msg)=>peers.push(msg)}
  const pending=Promise.withResolvers()
  const first=coordinate(room,'main',[{op:'move',ids:['a','b']}],()=>pending.promise)
  await assert.rejects(coordinate(room,'scout',[{op:'update',id:'b'}],()=>assert.fail()),/Another agent/)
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
