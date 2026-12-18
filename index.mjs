import {boardPattern,boardRef} from './toolkit.mjs'
import {createUserId,createTLSchema,commentSchemaRecords} from '@tldraw/tlschema'
import {library} from './library.mjs'
import { collaboration } from './agents.mjs'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { WebSocketServer } from 'ws'
import { TLSocketRoom, SQLiteSyncStorage, NodeSqliteWrapper } from '@tldraw/sync-core'

export default {
  id: 'tldraw',
  name: 'tldraw',
  register(api) {
    api.session?.controls?.registerControlUiDescriptor?.({
      id:'canvas',surface:'widget',label:'Whiteboard',requiredScopes:['operator.read']
    })
    if(typeof api.inlineView==='function')api.session?.controls?.registerControlUiDescriptor?.({
      id:'board',surface:'inline',label:'Whiteboard',version:1,requiredScopes:['operator.read']
    })
    if(typeof api.inlineView==='function')api.registerTool({
      name:'whiteboard_show',label:'Show session whiteboard',
      description:(api.pluginConfig?.suggestions==='explicit'?'Use only when the user requests a whiteboard or /tldraw. ':'For /visualize and natural requests prefer a live tldraw board for collaborative brainstorming, editable diagrams, sketches and prototypes unless the user prefers another format. ')+
        'Show the session board inline in chat. For new drawings also call whiteboard_draw in this turn. Reuse the same boardId, default main. Showing grants no drawing access.',
      parameters:{type:'object',additionalProperties:false,properties:{boardId:{type:'string',pattern:boardPattern}}},
      async execute(_id,{boardId='main'}){
        return api.inlineView('board',boardRef(boardId),{version:1,summary:'Session whiteboard. Open Whiteboard in the conversation to view it.'})
      }
    })
    const {views,detach,background}=collaboration(api)
    const rooms = new Map()
    const tickets = new Map()
    const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024, perMessageDeflate: false })
    let directory,catalog

    function closeRoom(key) {
      const current = rooms.get(key)
      if (!current) return
      rooms.delete(key)
      clearInterval(current.timer)
      current.save?.()
      current.room.close()
      current.storage.pruneTombstones.flush()
      current.db.close()
    }

    function updateParticipants(room){
      const live=new Set(room.getSessions().filter(s=>s.isConnected).map(s=>s.sessionId))
      const members=new Map()
      for(const view of views.values()){
        if(view.room!==room||!live.has(view.socketId)||view.grant.signal.aborted)continue
        const {id,name,color}=view.person
        const key=id+':'+view.readOnly
        const member=members.get(key)??{id,name,color,readOnly:view.readOnly}
        const presenceId=view.avatarPath && room.getSessionSnapshot(view.socketId)?.presenceId
        if(presenceId){
          member.avatarPath=view.avatarPath
          member.presences??=[]
          member.presences.push(presenceId)
        }
        members.set(key,member)
      }
      const message={kind:'participants',members:[...members.values()]}
      for(const id of live)room.sendCustomMessage(id,message)
    }

    function getRoom(key,entry) {
      if (rooms.has(key)) return rooms.get(key).room
      mkdirSync(directory, { recursive: true, mode: 0o700 })
      const db = new DatabaseSync(join(directory, key + '.sqlite'))
      try {
        const storage = new SQLiteSyncStorage({ sql: new NodeSqliteWrapper(db) })
        const room = new TLSocketRoom({
          storage,schema:createTLSchema({records:commentSchemaRecords}),
          onSessionConnected:updateParticipants,
          onSessionRemoved(instance, { numSessionsRemaining }) {
            if (!numSessionsRemaining && !background.has(key) && rooms.get(key)?.room === instance) closeRoom(key)
          },
        })
        const current={room,db,storage}
        if(entry){
          let clock=room.getCurrentDocumentClock()
          current.save=()=>{
            try{
              const next=room.getCurrentDocumentClock()
              if(next===clock)return
              if(!catalog.checkpoint(entry.scope,entry.board,room))
                api.logger?.warn('Automatic board snapshot exceeds the 32 MiB history budget.')
              clock=next
            }catch{api.logger?.warn('Automatic board snapshot failed.')}
          }
          current.timer=setInterval(current.save,5*60*1000).unref()
        }
        rooms.set(key,current)
        return room
      } catch (error) {
        db.close()
        throw error
      }
    }

    api.registerService({
      id: 'tldraw',
      start(ctx) { directory = join(ctx.stateDir, 'tldraw');catalog=library(directory,getRoom,closeRoom) },
      stop() {
        directory = undefined
        for(const lease of background.values()) lease.stop()
        for(const view of views.keys()) detach(view)
        for (const ticket of tickets.values()) ticket.cancel()
        for (const client of sockets.clients) client.terminate()
        for (const key of rooms.keys()) closeRoom(key)
        catalog?.close()
        catalog=undefined
      },
    })

    function manage(write,media=false){
      return ({params,client,sessionAccessAuthority:access,respond})=>{
        const view=views.get(params.view)
        const deny=()=>respond(false,undefined,{code:'FORBIDDEN',message:'Check board access and reopen the library.'})
        if(!catalog||!view||!client?.connId||view.conn!==client.connId||!access||access.sandboxRequired||
           boardKey(access.target)!==view.scope||(write&&view.readOnly))return deny()
        access.assertCurrent()
        view.grant.assertCurrent()
        if(media){
          try{return respond(true,catalog.media(view.scope,params,write))}
          catch{return deny()}
        }
        if(params.action==='list' && params.created!==undefined){
          if(!Array.isArray(params.created)||params.created.length>100||
            params.created.some(id=>typeof id!=='string'||!/^(shape|comment):/.test(id)))return deny()
          if(params.created.some(id=>!view.room.getRecord(id)))return respond(true,{pending:true})
        }
        if(params.action==='list')return respond(true,catalog.list(view.scope,view.board))
        if(!write)return deny()
        let result
        try{result=catalog.change(view,params)}
        catch{return respond(false,undefined,{code:'UNAVAILABLE',message:'Could not save this board. Check its title and version.'})}
        respond(true,result)
      }
    }
    api.registerGatewayMethod('tldraw.media.put',manage(true,true),{scope:'operator.write',sessionAccess:{mode:'write',allowOwnSessionScope:true}})
    api.registerGatewayMethod('tldraw.media.get',manage(false,true),api.pluginConfig?.viewerAccess
      ? {scope:'operator.sessions.read',sessionAccess:{mode:'read'}}
      : {scope:'operator.write',sessionAccess:{mode:'write',allowOwnSessionScope:true}})
    api.registerGatewayMethod('tldraw.library',manage(true),{scope:'operator.write',sessionAccess:{mode:'write',allowOwnSessionScope:true}})
    if(api.pluginConfig?.viewerAccess)api.registerGatewayMethod('tldraw.browse',manage(false),{scope:'operator.sessions.read',sessionAccess:{mode:'read'}})

    api.registerGatewayMethod('tldraw.background', ({params,client,sessionAccessAuthority:access,respond})=>{
      const view=views.get(params.view)
      const deny=()=>respond(false,undefined,{code:'FORBIDDEN',message:'Open your own writable board first.'})
      if(!view || view.readOnly || !client?.connId || client.connId!==view.conn || !access || access.sandboxRequired ||
        boardKey(access.target)!==view.scope || typeof params.enable!=='boolean')return deny()
      access.assertCurrent()
      view.grant.assertCurrent()
      const {key,room,conn,participant}=view
      const mode=params.mode??'notes'
      if(!['notes','diagram','browser'].includes(mode))return deny()
      const previous=background.get(key)
      if(previous && previous.conn!==conn)return deny()
      previous?.stop()
      if(!params.enable)return respond(true,{until:0})
      const grant=access.retain()
      const duration=15*60*1000
      const until=Date.now()+duration
      const source=JSON.stringify([access.target.agentId,access.target.sessionKey,access.target.sessionId])
      const timer=setTimeout(stop,duration).unref()
      function stop(){
        clearTimeout(timer)
        grant.signal.removeEventListener('abort',stop)
        background.delete(key)
        grant.release()
        if(!room.getSessions().length && rooms.get(key)?.room===room)closeRoom(key)
      }
      background.set(key,{room,conn,participant,grant,until,mode,stop,invites:new Map([[source,{mode,assertCurrent(){
        if(Date.now()>=until || background.get(key)?.grant!==grant)throw Error('Background permission expired.')
        grant.assertCurrent()
      }}]])})
      if(grant.signal.aborted){stop();return deny()}
      grant.signal.addEventListener('abort',stop,{once:true})
      respond(true,{until})
    },{scope:'operator.write',sessionAccess:{mode:'write',requiredTool:'whiteboard_draw'}})

    api.registerGatewayMethod('tldraw.notify',async ({params,client,respond})=>{
      const view=views.get(params.view)
      const deny=()=>respond(false,undefined,{code:'FORBIDDEN',message:'Check board access.'})
      if(!view||view.readOnly||!client?.connId||client.connId!==view.conn||
        typeof params.id!=='string'||!/^comment:[a-zA-Z0-9_-]+$/.test(params.id))return deny()
      view.grant.assertCurrent()
      if(!view.profileId||!api.runtime?.gateway?.notifyPage)return respond(true,{local:true})
      const comment=view.room.getRecord(params.id)
      if(!comment)return respond(true,{pending:true})
      if(comment.typeName!=='comment'||comment.authorId!==createUserId(view.participant)||
        !hasTag(comment.body,params.recipient))return deny()
      const peer=[...views.values()].find(v=>v.room===view.room&&v.profileId&&createUserId(v.participant)===params.recipient)
      if(!peer||peer.profileId===view.profileId)return respond(true,{local:true})
      peer.grant.assertCurrent()
      const idempotencyKey=createHash('sha256').update(JSON.stringify([view.key,comment.id,peer.profileId])).digest('hex')
      try{
        await api.runtime.gateway.notifyPage({sessionKey:view.sessionKey,profileId:peer.profileId,idempotencyKey,
          page:{id:'workspace',params:{board:view.sessionKey,boardId:view.board,comment:comment.id}}})
        respond(true,{sent:true})
      }catch{respond(true,{failed:true})}
    },{scope:'operator.write'})
    function hasTag(node,id){
      if(!node||typeof node!=='object')return false
      return node.type==='mention'?node.attrs?.id===id:Array.isArray(node.content)&&node.content.some(child=>hasTag(child,id))
    }
    function boardKey({agentId,sessionKey,sessionId}){
      return createHash('sha256').update(JSON.stringify([agentId,sessionKey,sessionId])).digest('hex')
    }
    const joinBoard=readOnly=> ({ params,sessionAccessAuthority: access, respond, client }) => {
      if (!directory || !access || access.sandboxRequired) {
        return respond(false, undefined, { code: 'UNAVAILABLE', message: 'Whiteboard unavailable for this session.' })
      }
      access.assertCurrent()
      const {agentId}=access.target
      const scope=boardKey(access.target)
      const board=params?.boardId??'main'
      const info=catalog.find(scope,board)
      if(!info)return respond(false,undefined,{code:'FORBIDDEN',message:'Board not available in this session.'})
      const key=catalog.key(scope,board)
      const grant = access.retain()
      const ticket = randomBytes(32).toString('hex')
      const cancel = () => {
        if (tickets.delete(ticket)) grant.release()
        clearTimeout(timer)
        grant.signal.removeEventListener('abort', cancel)
      }
      const timer = setTimeout(cancel, 15000).unref()
      const view=randomUUID()
      const profile=client?.authenticatedUserProfile
      const identity=profile?.profileId ? ['profile',profile.profileId]
        : client?.authenticatedUserId ? ['user',client.authenticatedUserId]
        : client?.usesSharedGatewayAuth ? ['shared',view] : ['connection',view]
      const id=createHash("sha256").update(JSON.stringify([key,identity])).digest("hex").slice(0,20)
      const person={id,name:(profile?.profileId && profile.displayName) || (identity[0]==="shared" ? "Shared access "+id.slice(0,4) : (identity[0]==="connection" ? "Guest " : "Member ")+id.slice(0,4)),color:"#"+id.slice(0,6)}
      const avatarPath=profile?.profileId && profile.hasAvatar
        ? '/api/users/'+encodeURIComponent(profile.profileId)+'/avatar?v='+encodeURIComponent(profile.avatarRevision)
        : undefined
      tickets.set(ticket, { avatarPath,scope,board,key, readOnly, grant, cancel, view, profileId:profile?.profileId, sessionKey:access.target.sessionKey,person,participant:id, conn:client?.connId })
      grant.signal.addEventListener('abort', cancel, { once: true })
      const lease=background.get(key)
      const until=!readOnly && lease && lease.conn===client?.connId ? lease.until : 0
      const resumeKey=client?.connId ? createHash('sha256').update(JSON.stringify([key,client.connId,readOnly])).digest('hex') : undefined
      respond(true, { resumeKey,title:info.name,readOnly,until,backgroundMode:until?lease.mode:undefined,ticket, agentId, view, person, licenseKey: api.pluginConfig?.licenseKey })
    }
    if(api.pluginConfig?.viewerAccess) {
      api.registerGatewayMethod('tldraw.watch',joinBoard(true),{scope:'operator.sessions.read',sessionAccess:{mode:'read'}})
    }
    api.registerGatewayMethod('tldraw.join',joinBoard(false), { scope: 'operator.write', sessionAccess: { mode: 'write', allowOwnSessionScope: true } })

    api.registerHttpRoute({
      path: '/plugins/tldraw/sync', match: 'exact', auth: 'plugin',
      handler(_req, res) { res.writeHead(426).end() },
      handleUpgrade(req, socket, head) {
        const deny = () => socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
        const origin = req.headers.origin
        if (!origin || !['https://', 'http://'].some(s => origin === s + req.headers.host)) {
          deny()
          return true
        }
        const ticket = new URL(req.url, 'http://localhost').searchParams.get('ticket')
        const entry = tickets.get(ticket)
        if (!entry) {
          deny()
          return true
        }
        tickets.delete(ticket)
        entry.cancel()
        const { grant, key, view, conn } = entry
        const revoke = () => socket.destroy()
        grant.signal.addEventListener('abort', revoke, { once: true })
        socket.once('close', () => {
          const leaving=views.get(view)
          detach(view)
          if(leaving && rooms.get(key)?.room===leaving.room)updateParticipants(leaving.room)
          if(leaving && !leaving.readOnly && !Array.from(views.values()).some(v=>v.key===key && !v.readOnly))
            rooms.get(key)?.save?.()
          grant.signal.removeEventListener('abort', revoke)
          grant.release()
        })
        try {
          grant.assertCurrent()
          sockets.handleUpgrade(req, socket, head, client => {
            client.on('error', () => client.terminate())
            const room=getRoom(key,{scope:entry.scope,board:entry.board})
            const socketId=randomUUID()
            views.set(view,{scope:entry.scope,board:entry.board,key,readOnly:entry.readOnly,room,grant,conn,socketId,avatarPath:entry.avatarPath,person:entry.person,profileId:entry.profileId,sessionKey:entry.sessionKey,participant:entry.participant,invites:new Map()})
            room.handleSocketConnect({ sessionId: socketId, socket: client, isReadonly:entry.readOnly, objectAccess:entry.readOnly?'read':'write' })
          })
        } catch { revoke() }
        return true
      },
    })
  },
}
