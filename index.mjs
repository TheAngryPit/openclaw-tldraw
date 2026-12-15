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
    const {views,detach,background}=collaboration(api)
    const rooms = new Map()
    const tickets = new Map()
    const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024, perMessageDeflate: false })
    let directory,catalog

    function closeRoom(key) {
      const current = rooms.get(key)
      if (!current) return
      rooms.delete(key)
      current.room.close()
      current.db.close()
    }

    function getRoom(key) {
      if (rooms.has(key)) return rooms.get(key).room
      mkdirSync(directory, { recursive: true, mode: 0o700 })
      const db = new DatabaseSync(join(directory, key + '.sqlite'))
      try {
        const storage = new SQLiteSyncStorage({ sql: new NodeSqliteWrapper(db) })
        const room = new TLSocketRoom({
          storage,
          onSessionRemoved(instance, { numSessionsRemaining }) {
            if (!numSessionsRemaining && !background.has(key) && rooms.get(key)?.room === instance) closeRoom(key)
          },
        })
        rooms.set(key, { room, db })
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
        catalog?.close()
        catalog=undefined
        for(const lease of background.values()) lease.stop()
        for(const view of views.keys()) detach(view)
        for (const ticket of tickets.values()) ticket.cancel()
        for (const client of sockets.clients) client.terminate()
        for (const key of rooms.keys()) closeRoom(key)
      },
    })

    function manage(write){
      return ({params,client,sessionAccessAuthority:access,respond})=>{
        const view=views.get(params.view)
        const deny=()=>respond(false,undefined,{code:'FORBIDDEN',message:'Check board access and reopen the library.'})
        if(!catalog||!view||!client?.connId||view.conn!==client.connId||!access||access.sandboxRequired||
           boardKey(access.target)!==view.scope||(write&&view.readOnly))return deny()
        access.assertCurrent()
        view.grant.assertCurrent()
        if(params.action==='list')return respond(true,catalog.list(view.scope,view.board))
        if(!write)return deny()
        let result
        try{result=catalog.change(view,params)}
        catch{return respond(false,undefined,{code:'UNAVAILABLE',message:'Could not save this board. Check its title and version.'})}
        respond(true,result)
      }
    }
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
      const person={id,name:profile?.displayName || (identity[0]==="shared" ? "Shared owner" : (identity[0]==="connection" ? "Guest " : "Member ")+id.slice(0,4)),color:"#"+id.slice(0,6)}
      tickets.set(ticket, { scope,board,key, readOnly, grant, cancel, view, participant:id, conn:client?.connId })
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
          detach(view)
          grant.signal.removeEventListener('abort', revoke)
          grant.release()
        })
        try {
          grant.assertCurrent()
          sockets.handleUpgrade(req, socket, head, client => {
            client.on('error', () => client.terminate())
            const room=getRoom(key)
            const socketId=randomUUID()
            views.set(view,{scope:entry.scope,board:entry.board,key,readOnly:entry.readOnly,room,grant,conn,socketId,participant:entry.participant,invites:new Map()})
            room.handleSocketConnect({ sessionId: socketId, socket: client, isReadonly:entry.readOnly, objectAccess:entry.readOnly?'read':'write' })
          })
        } catch { revoke() }
        return true
      },
    })
  },
}
