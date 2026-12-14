import {Library} from './library'
import {HostedBoard} from './hosted'
import {execute} from './editor'
import {agentColor,Controls,type Drafts,type Cursor} from './controls'
import {atom,createUserId,UserRecordType,type Editor,type TLUser} from 'tldraw'
import { useState, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import { Tldraw, inlineBase64AssetStore } from 'tldraw'
import { useSync } from '@tldraw/sync'
import { getAssetUrlsByImport } from './assets'
import type { ControlUiPlugin, ControlUiHost } from 'openclaw/plugin-sdk/control-ui'
import 'tldraw/tldraw.css'
import './panel.css'

const assets = getAssetUrlsByImport()

type Props = {initialBoard?:string,host: ControlUiHost, sessionKey:string, central?:boolean,drafts:Drafts}
function Board(props:Props) {
  const [boardId,choose]=useState(props.initialBoard||'main')
  const modeKey='oc-tldraw:hosted:'+props.sessionKey
  const [hosted,changeMode]=useState(()=>{
    try {return props.central && sessionStorage.getItem(modeKey)==='1'} catch {return false}
  })
  function setHosted(value:boolean){
    changeMode(value)
    try {if(value) sessionStorage.setItem(modeKey,'1'); else sessionStorage.removeItem(modeKey)} catch {}
  }
  const [failed,setFailed]=useState(false)
  if(hosted)return <HostedBoard back={()=>setHosted(false)}/>
  if (failed) return <div role="alert">Check your access to this conversation and whether the Gateway supports viewers. <button onClick={()=>setFailed(false)}>Try again</button></div>
  return <ConnectedBoard key={boardId} boardId={boardId} choose={choose} {...props} onFailure={setFailed} openHosted={()=>setHosted(true)}/>
}
function ConnectedBoard({boardId,choose,host,sessionKey,central,drafts,openHosted,onFailure}:Props & {choose:(id:string)=>void,boardId:string,openHosted:()=>void,onFailure:(failed:boolean)=>void}) {
  const [title,setTitle]=useState('Main')
  const [users]=useState(()=>({currentUser:atom<TLUser|null>("participant",null)}))
  const [readOnly,setReadOnly]=useState(false)
  const [backgroundMode,setBackgroundMode]=useState<string>()
  const [until,setUntil]=useState(0)
  const [view,setView]=useState("")
  const [editor,setEditor]=useState<Editor>()
  type Activity={name:string,job:string,state:string}
  const [activity,setActivity]=useState<Activity[]>([])
  const [cursors,setCursors]=useState<Cursor[]>([])
  const [agent,setAgent]=useState<string>()
  const [licenseKey, setLicenseKey] = useState<string>()

  const uri = useCallback(async () => {
    try {
      const request=(method:string)=>host.request<{title:string,readOnly:boolean,backgroundMode?:string,until:number,ticket:string,view:string,person:{id:string,name:string,color:string},agentId:string,licenseKey?:string}>(method,{sessionKey,boardId})
      const result=await request('tldraw.join').catch(()=>request('tldraw.watch'))
      setTitle(result.title??'Main')
      setReadOnly(result.readOnly)
      setUntil(result.until)
      setBackgroundMode(result.backgroundMode)
      setLicenseKey(result.licenseKey)
      setAgent(result.agentId)
      setView(result.view)
      users.currentUser.set(UserRecordType.create({...result.person,id:createUserId(result.person.id)}))
      const url = new URL(location.origin)
      url.pathname = host.basePath.replace(/\/$/, '') + '/plugins/tldraw/sync'
      url.searchParams.set('ticket', result.ticket)
      return url.href
    } catch (error) {
      onFailure(true)
      throw error
    }
  }, [sessionKey, host, onFailure,boardId])
  const store = useSync({ uri, users, onCustomMessageReceived(event){
    if(event.kind==='activity'){
      setActivity(prev=>[...prev.filter(item=>item.name!==event.name),event].slice(-6))
      setTimeout(()=>setActivity(prev=>prev.filter(item=>item!==event)),['Reading','Editing'].includes(event.state)?30000:6000)
      return
    }
    if(event.kind==='edit'&&editor){
      void execute(host,editor,view,event.request).catch(()=>onFailure(true))
      return
    }
    if(event.kind!=="draw")return
    setCursors(prev=>[...prev.filter(c=>c.name!==event.name),event])
    setTimeout(()=>setCursors(prev=>prev.filter(c=>c!==event)),4500)
  }, assets: inlineBase64AssetStore })
  if (store.status === 'error') return <div role="alert">Cannot join this board. Check your session access and reopen the panel.</div>
  const online = store.status === 'synced-remote' && store.connectionStatus === 'online'
  return <section className="oc-board">
    <header><strong title={title}>{readOnly?'View only':boardId==='main'?'Local board':title}</strong>
      <span role="status" data-live={online}>{online ? 'Gateway live' : store.status === 'loading' ? 'Joining…' : 'Reconnecting…'}</span>
      {online && <Library key={view} {...{host,sessionKey,view,boardId,readOnly,choose}}/>}
      {editor && online && <button onClick={()=>editor.zoomToFit()}>Fit board</button>}
      {central && <button onClick={openHosted}>tldraw.com</button>}
      {host.dock && agent && <button onClick={()=>{
        if(central) return host.sessions.open({sessionKey,agentId:agent})
        host.dock?.openSession({sessionKey,agentId:agent,label:"Conversation",context:{page:"Whiteboard"}})
        host.navigation.openPage({id:"workspace",params:{board:sessionKey,boardId}})
      }}>{central?"Back to chat":"Board + chat"}</button>}
      <button onClick={e => document.fullscreenElement ? document.exitFullscreen() : e.currentTarget.parentElement?.parentElement?.requestFullscreen()}>Fullscreen</button>
    </header>
    {editor && online && !readOnly && <div className="oc-tools"><Controls key={view} {...{boardId,title,backgroundMode,until,editor,host,sessionKey,view,drafts,cursors,agent}}/></div>}
    <div className="oc-canvas">
      <div className="oc-presence" role="status">{activity.map(item=>
        <span key={item.job}><b style={{background:agentColor(item.name)}}>{item.name.slice(0,2).toUpperCase()}</b>
          {item.name} <small>{item.state}</small></span>)}</div>
      <Tldraw onMount={setEditor} store={store} assetUrls={assets} licenseKey={licenseKey} /></div>
  </section>
}

export default {
  id: 'tldraw',
  activate(host) {
    const drafts:Drafts=new Map()
    const page = host.ui.registerPage({
      id:"workspace",label:"Whiteboard",
      mount(container,context){
        const root=createRoot(container)
        function update(next: typeof context){
          const key=next.props.board
          const initialBoard=next.props.boardId
          root.render(key ? <Board drafts={drafts} initialBoard={initialBoard} key={JSON.stringify([key,initialBoard])} host={host} sessionKey={key} central/> : <p>Open a board from a conversation.</p>)
        }
        update(context)
        return {update,dispose:()=>root.unmount()}
      },
    })
    const panel = host.ui.registerPanel({
      id: 'board', label: 'Whiteboard', icon: 'pencil',
      mount(container, context) {
        const root = createRoot(container)
        function update(next: typeof context) {
          const key = next.props.sessionKey
          root.render(key ? <Board drafts={drafts} key={key} host={host} sessionKey={key}/> : <p>Select a session first.</p>)
        }
        update(context)
        return { update, dispose: () => root.unmount() }
      },
    })
    const action = host.ui.registerAction({
      id: 'open', label: 'Whiteboard', placement: 'composer', icon: 'pencil',
      attach:({sessionKey,composer,signal})=>{
        if(!composer)return
        drafts.set(sessionKey,composer)
        signal.addEventListener("abort",()=>{if(drafts.get(sessionKey)===composer)drafts.delete(sessionKey)},{once:true})
      },
      run: ({sessionKey,agentId}) => host.ui.openPanel('board', {sessionKey,agentId}),
    })
    return () => { action(); panel(); page() }
  },
} satisfies ControlUiPlugin
