import type {Editor} from 'tldraw'

type History={flushPendingDiff():void,stacks:{get():unknown,set(value:unknown):void}}
type Saved={records:Map<string,unknown>,stacks:unknown}

export function navigationHistory(){
  const entries=new Map<string,Saved>()
  return (editor:Editor,key:string)=>{
    const history=(editor as unknown as {history?:History}).history
    if(!history?.flushPendingDiff||!history.stacks?.get||!history.stacks.set)return
    const records=()=>new Map(editor.store.allRecords().filter(r=>['shape','binding','page','asset','comment','comment-thread'].includes(r.typeName)).map(r=>[r.id,r] as const))
    const saved=entries.get(key)
    entries.delete(key)
    if(saved){
      const current=records()
      if(current.size===saved.records.size && [...current].every(([id,r])=>JSON.stringify(r)===JSON.stringify(saved.records.get(id)))){
        editor.clearHistory()
        history.stacks.set(saved.stacks)
      }
    }
    return ()=>{
      if(editor.isDisposed)return
      history.flushPendingDiff()
      entries.set(key,{records:records(),stacks:history.stacks.get()})
      if(entries.size>8)entries.delete(entries.keys().next().value!)
    }
  }
}
