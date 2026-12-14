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
