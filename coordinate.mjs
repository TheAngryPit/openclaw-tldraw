import {randomUUID} from 'node:crypto'

const active=new WeakMap()
const read=new Set(['inspect','snapshot','point','fit','zoom','pan','select'])

export async function coordinate(room,name,steps,run){
  const locks=active.get(room)??new Set()
  active.set(room,locks)
  const writes=steps.filter(step=>!read.has(step.op))
  const ids=new Set(writes.flatMap(step=>[step.id,...(step.ids??[]),step.from,step.to].filter(Boolean)))
  if(writes.some(step=>['page','renamePage','switchPage'].includes(step.op)))ids.add('*')
  if((writes.length&&locks.has('*'))||(ids.has('*')&&locks.size)||[...ids].some(id=>locks.has(id)))
    throw Error('Another agent is editing this selection. Inspect it again before retrying.')
  for(const id of ids)locks.add(id)
  const job=randomUUID()
  const send=state=>{
    for(const peer of room.getSessions?.()??[]){
      if(peer.isConnected)room.sendCustomMessage(peer.sessionId,{kind:'activity',job,name,state})
    }
  }
  try{
    send(writes.length?'Editing':'Reading')
    const result=await run()
    send(writes.length?'Edited':'Read')
    return result
  }catch(error){
    send('Stopped')
    throw error
  }finally{
    for(const id of ids)locks.delete(id)
  }
}
