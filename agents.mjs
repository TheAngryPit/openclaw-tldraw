import {randomUUID} from 'node:crypto'
import {coordinate} from './coordinate.mjs'
import {runWorker} from './browser-worker.mjs'
import {appendDiagram} from './diagram.mjs'
import {ToolAuthorizationError} from 'openclaw/plugin-sdk/channel-actions'
import {actions,bridge,guidance,permits} from './bridge.mjs'
import { createShapeId, toRichText } from '@tldraw/tlschema'
import { getIndexAbove } from '@tldraw/utils'

const palette = ['blue','green','orange','violet','red']
const sourceKey = ({agentId,sessionKey,sessionId}) => JSON.stringify([agentId,sessionKey,sessionId])

export function collaboration(api) {
  const views = new Map()
  const background = new Map()
  const children=new Map()
  api.on?.('subagent_spawned',(event,parent)=>{
    if(event.mode!=='run'||!event.runId||!event.childSessionKey||!parent.requesterSessionKey)return
    const matches=[]
    for(const view of views.values()){
      for(const [source,invite] of view.invites){
        if(JSON.parse(source)[1]===parent.requesterSessionKey)matches.push({view,source,invite})
      }
    }
    if(matches.length!==1||matches[0].invite.mode!=='full')return
    const {view,source,invite}=matches[0]
    const end=new AbortController()
    const close=()=>{
      children.delete(event.runId)
      end.abort()
    }
    invite.signal.addEventListener('abort',close,{once:true,signal:end.signal})
    children.set(event.runId,{view,source,invite,close,signal:end.signal,key:event.childSessionKey,agent:event.agentId})
  })
  api.on?.('after_tool_call',(event,parent)=>{
    if(event.toolName!=='sessions_spawn'||event.error)return
    const receipt=event.result?.details
    const child=children.get(receipt?.runId)
    if(child && receipt.status==='accepted' && receipt.childSessionKey===child.key &&
       sourceKey(parent)===child.source)child.confirmed=true
  })
  api.on?.('subagent_ended',event=>{
    for(const [run,child] of children){
      if(child.key===event.targetSessionKey&&(!event.runId||run===event.runId))child.close()
    }
  })
  const executeEditor=bridge(api,views)
  api.registerGatewayMethod('tldraw.mentionable',({params,client,respond})=>{
    const current=views.get(params.view)
    if(!current || current.readOnly || !client?.connId || client.connId!==current.conn)
      return respond(false,undefined,{code:'FORBIDDEN',message:'Board access required.'})
    current.grant.assertCurrent()
    const agents=new Map()
    for(const [source,invite] of current.invites){
      if(!['review','full'].includes(invite.mode))continue
      invite.assertCurrent()
      const [id,key]=JSON.parse(source)
      agents.set(id,agents.has(id)?null:key)
    }
    respond(true,{agents:[...agents].map(([id,key])=>({id,key}))})
  },{scope:'operator.write'})
  function revoke(view, source) {
    const invite = view.invites.get(source)
    if (!invite) return
    view.invites.delete(source)
    invite.close()
  }
  function detach(id) {
    const view = views.get(id)
    if (!view) return
    views.delete(id)
    for (const source of view.invites.keys()) revoke(view, source)
  }
  function authorize(advanced) {
    return ({params,client,sessionAccessAuthority:access,respond})=>{
      const view = views.get(params.view)
      const mode = params.mode ?? 'notes'
      const deny = () => respond(false,undefined,{code:'FORBIDDEN',message:'Check board access, session access and tool policy.'})
      if(!view || view.readOnly || !client?.connId || client.connId!==view.conn || !access || access.sandboxRequired ||
        typeof params.enable!=='boolean' || (advanced ? !['review','full'].includes(mode) : mode!=='notes')) return deny()
      view.grant.assertCurrent()
      access.assertCurrent()
      const source=sourceKey(access.target)
      if(!params.enable) {
        revoke(view,source)
        return respond(true,{enabled:false})
      }
      const grant=access.retain()
      const lifetime=new AbortController()
      const expire=()=>revoke(view,source)
      const invite={
        mode, signal:lifetime.signal,
        assertCurrent(){
          lifetime.signal.throwIfAborted()
          grant.assertCurrent()
        },
        close(){
          grant.signal.removeEventListener('abort',expire)
          lifetime.abort()
          grant.release()
        }
      }
      if(grant.signal.aborted){invite.close();return deny()}
      revoke(view,source)
      view.invites.set(source,invite)
      grant.signal.addEventListener('abort',expire,{once:true})
      respond(true,{enabled:true,agentId:access.target.agentId,mode})
    }
  }
  for(const advanced of [false,true]){
    api.registerGatewayMethod(advanced?'tldraw.delegate':'tldraw.invite',authorize(advanced),{
      scope:'operator.write',
      sessionAccess:{mode:'write',allowOwnSessionScope:!advanced,requiredTool:'whiteboard_draw'}
    })
  }

  api.registerTool(ctx=>{
    const modes=[...views.values(),...background.values()].map(v=>v.invites.get(sourceKey(ctx))?.mode).filter(Boolean)
    const diagramOnly=modes.includes('diagram')&&!modes.some(m=>['full','browser'].includes(m))
    const schema=diagramOnly?{...actions,items:{...actions.items,properties:{...actions.items.properties,op:{type:'string',enum:['geo','arrow']}}}}:actions
    return {
    name:'whiteboard_draw',label:'Draw on invited whiteboard',
    description:(api.pluginConfig?.suggestions==='explicit'?'Use only for requested whiteboards. ':'For editable group brainstorming and diagram requests use this with whiteboard_show in the same turn. ')+(diagramOnly?'Current grant only permits appending geo shapes with unique as aliases and arrow actions with from/to referencing those shapes in one batch. Use default styles, short single-line labels and compact boxes for the inline view. Omit as on arrows.':guidance+' For parallel drawing on a full-access board, use native sessions_spawn in run mode. Give each child shared coordinates and ask it to call whiteboard_draw with actions. Inspect the combined result.'),
    parameters:{type:'object',additionalProperties:false,properties:{actions:schema,
      text:{type:'string',minLength:1,maxLength:320},x:{type:'integer',minimum:-100000,maximum:100000},y:{type:'integer',minimum:-100000,maximum:100000}
    }},
    async execute(_id,{text,x,y,actions:steps},signal){
      if(ctx.sandboxed || !ctx.sessionId || !ctx.agentId || !ctx.sessionKey || !ctx.assertInvocationCurrent)
        throw new ToolAuthorizationError('A live, unsandboxed agent session is required.')
      if(!steps&&(typeof text!=='string'||!text.trim()||text.length>320||[x,y].some(n=>n!==undefined&&(!Number.isInteger(n)||Math.abs(n)>100000))))
        throw Error('Invalid note.')
      const source=sourceKey(ctx)
      const candidates=[...views.values(),...background.values()].filter(v=>v.invites.has(source))
      const child=children.get(ctx.runId)
      if(!candidates.length && child?.confirmed && child.key===ctx.sessionKey && child.agent===ctx.agentId &&
         Array.isArray(steps) && child.view.invites.get(child.source)===child.invite && permits('full',steps)){
        child.sessionId??=ctx.sessionId
        if(child.sessionId!==ctx.sessionId)throw new ToolAuthorizationError('Subagent session changed.')
        const name=ctx.agentId+' · '+ctx.runId.slice(0,8)
        const lifetime=signal?AbortSignal.any([signal,child.signal]):child.signal
        return coordinate(child.view.room,name,steps,()=>executeEditor(child.view,child.source,
          {...ctx,agentId:name},steps,lifetime))
      }
      if(!candidates.length || new Set(candidates.map(v=>v.room)).size!==1)
        throw new ToolAuthorizationError('Link this conversation to exactly one board with active permission.')
      if(steps){
        const eligible=candidates.filter(v=>permits(v.invites.get(source).mode,steps))
        if(Array.isArray(steps)&&steps.some(step=>step?.op==='reference')){
          if(steps.length!==1||eligible.length!==1)throw new ToolAuthorizationError('Point on one open board with Review or Full access. Only link one screen to this conversation.')
          return executeEditor(eligible[0],source,ctx,steps,signal)
        }
        const worker=candidates.find(v=>v.invites.get(source).mode==='browser')
        if(!eligible.length && worker){
          if(!Array.isArray(steps)||!steps.length||steps.length>50||JSON.stringify(steps).length>64000)throw Error('Invalid editor batch.')
          return coordinate(worker.room,ctx.agentId,steps,()=>runWorker(worker,source,ctx,steps,signal))
        }
        const diagram=candidates.find(v=>v.invites.get(source).mode==='diagram')
        if(!eligible.length && diagram && Array.isArray(steps) && steps.every(s=>['geo','arrow'].includes(s?.op)))
          return appendDiagram(diagram,source,ctx,steps,signal)
        if(!eligible.length)throw new ToolAuthorizationError('The board invitation does not allow these actions.')
        return coordinate(eligible[0].room,ctx.agentId,steps,()=>executeEditor(eligible[0],source,ctx,steps,signal))
      }
      const writable=candidates.find(v=>v.invites.get(source).mode!=='review')
      if(!writable)throw new ToolAuthorizationError('Review access does not allow drawing.')
      const {room,grant,invites}=writable
      const name=ctx.agentId
      const color=palette[Array.from(name).reduce((n,c)=>n+c.charCodeAt(0),0)%palette.length]
      const note=room.storage.transaction(tx=>{
        const entries=Array.from(tx.entries(),pair=>pair[1])
        const page=entries.filter(s=>s.typeName==='page').sort((a,b)=>a.index<b.index?-1:1)[0]
        if(!page) throw Error('No board page.')
        const shapes=entries.filter(s=>s.typeName==='shape'&&s.parentId===page.id)
        let slot=0
        while(shapes.some(s=>Math.abs(s.x-(40+slot%4*230))<200 && Math.abs(s.y-(40+Math.floor(slot/4)*230))<200)) slot++
        const record={id:createShapeId(),typeName:'shape',type:'note',parentId:page.id,
          x:x??40+slot%4*230,y:y??40+Math.floor(slot/4)*230,rotation:0,opacity:1,isLocked:false,
          index:getIndexAbove(shapes.map(s=>s.index).sort().at(-1)??'a0'),meta:{agent:name,delegatedBy:writable.participant},
          props:{color,richText:toRichText(name+' · '+text.trim()),size:'m',font:'sans',align:'middle',verticalAlign:'middle',labelColor:'black',growY:0,fontSizeAdjustment:1,url:'',scale:1,textLastEditedBy:null}}
        signal?.throwIfAborted()
        ctx.assertInvocationCurrent()
        grant.assertCurrent()
        invites.get(source).assertCurrent()
        tx.set(record.id,record)
        return record
      }).result
      const job=randomUUID()
      for(const peer of room.getSessions()) if(peer.isConnected){
        room.sendCustomMessage(peer.sessionId,{kind:"activity",job,name,state:"Added note"})
        room.sendCustomMessage(peer.sessionId,{kind:'draw',name,x:note.x,y:note.y,page:note.parentId})
      }
      return {content:[{type:'text',text:'Note added.'}],details:{id:note.id}}
    }
  }},{name:'whiteboard_draw'})
  return {views,detach,background}
}
