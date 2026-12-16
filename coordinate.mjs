import {randomUUID} from 'node:crypto'

const read=new Set(['threads','inspect','snapshot','point','fit','zoom','pan','select'])

export async function coordinate(room,name,steps,run){
  const writing=steps.some(step=>!read.has(step.op))
  const job=randomUUID()
  const send=state=>{
    for(const peer of room.getSessions?.()??[]){
      if(peer.isConnected)room.sendCustomMessage(peer.sessionId,{kind:'activity',job,name,state})
    }
  }
  try{
    send(writing?'Editing':'Reading')
    const result=await run()
    send(writing?'Edited':'Read')
    return result
  }catch(error){
    send('Stopped')
    throw error
  }
}
