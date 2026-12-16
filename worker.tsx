import {createRoot} from 'react-dom/client'
import {Tldraw,createTLStore,createTLSchema,commentSchemaRecords, getSnapshot, loadSnapshot,type Editor,type TLStoreSnapshot} from 'tldraw'
import {getAssetUrlsByImport} from './assets'
import {apply} from './editor'
import 'tldraw/tldraw.css'

const ready=new Promise<Editor>(resolve=>{
  createRoot(document.querySelector('main')!).render(
    <Tldraw store={createTLStore({schema:createTLSchema({records:commentSchemaRecords})})} hideUi assetUrls={getAssetUrlsByImport()} onMount={editor=>{resolve(editor)}}/>
  )
})
Object.assign(window,{
  async perform({records,name,steps,participant}:{records:TLStoreSnapshot['store'],name:string,steps:Parameters<typeof apply>[2],participant:string}){
    const editor=await ready
    loadSnapshot(editor.store,{store:records,schema:editor.store.schema.serialize()})
    editor.setCurrentPage(editor.getPages()[0].id)
    editor.zoomToFit()
    const before=getSnapshot(editor.store).document.store
    const result=await apply(editor,name,steps,participant)
    const after=getSnapshot(editor.store).document.store
    const changes=Object.fromEntries(Object.entries(after).filter(([id,value])=>JSON.stringify(before[id as keyof typeof before])!==JSON.stringify(value)))
    return {result,changes,removed:Object.keys(before).filter(id=>!Object.hasOwn(after,id))}
  }
})
