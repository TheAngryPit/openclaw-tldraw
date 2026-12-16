import type {TLAssetStore} from 'tldraw'
import type {ControlUiHost} from 'openclaw/plugin-sdk/control-ui'

const chunk=192*1024
const prefix='https://tldraw.invalid/media/'
export function mediaStore(host:ControlUiHost,sessionKey:string,current:()=>string){
  const urls=new Map<string,Promise<string>>()
  const store:TLAssetStore={
    async upload(_,file,signal){
      if(!file.size||file.size>256*chunk)throw Error('Choose a file up to 48 MiB.')
      let id:string|undefined
      for(let offset=0;offset<file.size;offset+=chunk){
        signal?.throwIfAborted()
        const bytes=new Uint8Array(await file.slice(offset,offset+chunk).arrayBuffer())
        let raw=''
        for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
        const reply:{id:string}=await host.request('tldraw.media.put',{view:current(),sessionKey,id,part:offset/chunk,
          mime:file.type,final:offset+chunk>=file.size,data:btoa(raw)})
        id=reply.id
      }
      return {src:prefix+id}
    },
    resolve(asset){
      const src=asset.props.src
      if(!src?.startsWith(prefix))return src
      const id=src.slice(prefix.length)
      async function load(){
        const parts:Uint8Array<ArrayBuffer>[]=[]
        for(let part=0;part<256;part++){
          const result=await host.request<{data:string,mime:string,final:number}>('tldraw.media.get',{view:current(),sessionKey,id,part})
          parts.push(Uint8Array.from(atob(result.data),c=>c.charCodeAt(0)))
          if(result.final)return URL.createObjectURL(new Blob(parts,{type:result.mime}))
        }
        throw Error('Incomplete media')
      }
      if(!urls.has(id))urls.set(id,load().catch(error=>{urls.delete(id);throw error}))
      return urls.get(id)!
    }
  }
  return {store,dispose(){
    for(const url of urls.values())void url.then(value=>URL.revokeObjectURL(value),()=>{})
    urls.clear()
  }}
}
