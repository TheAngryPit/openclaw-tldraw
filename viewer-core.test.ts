import {cp,readFile} from "node:fs/promises";
import {join} from "node:path";
import {connect} from 'node:tls';
import {X509Certificate} from 'node:crypto';
import {once} from "node:events";
import {WebSocket} from "ws";
import {expect,it} from "vitest";
import {TEST_TLS_CERT_PEM} from "../../test/helpers/tls-fixture.js";
import {withInvitedGuestGateway} from "./guest-session-access.test-support.js";

it("removes the real tldraw sync socket on invitation and role loss",async ({signal})=>{
 await withInvitedGuestGateway(signal,async ({sender,invited,carol,gateway})=>{
  await gateway.server.startupSettled;
  const registry=(await import('../plugins/runtime.js')).getActivePluginRegistry();
  expect(registry?.plugins.find(p=>p.id==='tldraw')?.status).toBe('loaded')
  const {key:sessionKey}=await sender.request<{key:string}>("sessions.create",{agentId:"main",label:"Drawing",visibility:"shared"},{signal});
  const member={agentId:"main",sessionKey,identityId:carol.id};
  const watch=()=>invited.request<{ticket:string,readOnly:boolean,view:string}>("tldraw.watch",{sessionKey},{signal});
  await expect(watch()).rejects.toThrow();
  for(const reason of ["invite","role"]){
   await sender.request("session.members.add",member,{signal});
   const result=await watch();
   expect(result.readOnly).toBe(true);
   await expect(invited.request("tldraw.join",{sessionKey},{signal})).rejects.toThrow();
   const host="127.0.0.1:"+gateway.port;
   const transport=connect({host:'127.0.0.1',port:gateway.port,rejectUnauthorized:false});
   await once(transport,'secureConnect',{signal});
   if(transport.getPeerCertificate().fingerprint256!==new X509Certificate(TEST_TLS_CERT_PEM).fingerprint256){
     transport.destroy();
     throw Error('Unexpected fixture certificate');
   }
   const socket=new WebSocket("wss://"+host+"/plugins/tldraw/sync?ticket="+result.ticket,{origin:"https://"+host,createConnection:()=>transport});
   try {
    await once(socket,"open",{signal});
    expect(socket.readyState).toBe(WebSocket.OPEN);
    const reply=once(socket,'message',{signal})
    socket.send(await readFile(join(process.env.TLDRAW_PACKAGE!,'../proof/connect.json'),'utf8'))
    const [data]=await reply
    const initial=JSON.parse(data.toString())
    expect(initial).toMatchObject({type:'connect',isReadonly:true,connectRequestId:'guest'})
    expect(Object.keys(initial.diff).length).toBeGreaterThan(0)
    const query={sessionKey,view:result.view,action:'list'}
    const catalog=await invited.request<{boards:{id:string}[]}>('tldraw.browse',query,{signal})
    expect(catalog.boards[0].id).toBe('main')
    for(const route of ['tldraw.browse','tldraw.library']){
      await expect(invited.request(route,{...query,action:'new',name:'Forbidden',template:'blank'},{signal})).rejects.toThrow()
    }
    const closed=once(socket,"close",{signal});
    if(reason==="invite")await sender.request("session.members.remove",member,{signal});
    else{
     const {hash}=await sender.request<{hash:string}>("config.get",{},{signal});
     await sender.request("config.patch",{baseHash:hash,raw:JSON.stringify({gateway:{roles:{definitions:{invited:{sessions:{others:"none",maxInvitedAccess:null}}}}}})},{signal});
    }
    await closed;
    await expect(watch()).rejects.toThrow();
   }finally{socket.terminate()}
  }
 },{
  invitedScopes:["operator.sessions.read"],maxInvitedAccess:"read",
  setupPlugins:async(state)=>{
   await cp(process.env.TLDRAW_INSTALLED!,state.statePath("tldraw"),{recursive:true});
   return {slots:{memory:"none"},allow:["tldraw"],entries:{tldraw:{enabled:true,config:{viewerAccess:true}}},load:{paths:[state.statePath("tldraw")]}};
  }
 });
});
