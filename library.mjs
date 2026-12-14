import {randomUUID,createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {drawBatch} from './diagram.mjs'

const templates={
  flow:[
    {op:'geo',as:'a',text:'Question',x:60,y:70,color:'blue'},
    {op:'geo',as:'b',text:'Decision',x:60,y:265,geo:'diamond',h:150,color:'violet'},
    {op:'geo',as:'c',text:'Next step',x:60,y:520,color:'green'},
    {op:'arrow',from:'a',to:'b'},{op:'arrow',from:'b',to:'c'}
  ],
  retro:['Keep','Change','Try'].map((text,i)=>({op:'geo',x:30+i*220,y:55,text,fill:'semi',color:['green','orange','blue'][i]}))
}

export function library(directory,getRoom,closeRoom){
  mkdirSync(directory,{recursive:true,mode:0o700})
  const db=new DatabaseSync(join(directory,'library.sqlite'))
  db.exec(`CREATE TABLE IF NOT EXISTS boards (scope TEXT, id TEXT, name TEXT, created INTEGER, PRIMARY KEY(scope,id));
    CREATE TABLE IF NOT EXISTS versions (scope TEXT, board TEXT, id TEXT PRIMARY KEY, name TEXT, created INTEGER, snapshot TEXT);
    CREATE INDEX IF NOT EXISTS history ON versions(scope,board,created)`)
  const find=(scope,id)=>id==='main'?{id,name:'Main'}:typeof id==='string'&&db.prepare('SELECT id,name FROM boards WHERE scope=? AND id=?').get(scope,id)
  const key=(scope,id)=>id==='main'?scope:createHash('sha256').update(scope+':'+id).digest('hex')
  function list(scope,id){
    return {boards:[find(scope,'main'),...db.prepare('SELECT id,name FROM boards WHERE scope=? ORDER BY created DESC').all(scope)],
      versions:db.prepare('SELECT id,name,created FROM versions WHERE scope=? AND board=? ORDER BY created DESC').all(scope,id)}
  }
  function change(view,params){
    const {scope,board,room}=view
    const name=typeof params.name==='string'?params.name.trim():''
    if(!name||name.length>80||/[\x00-\x1f]/.test(name))throw Error('Invalid title')
    const id=randomUUID()
    if(params.action==='save'){
      const data=JSON.stringify(room.getCurrentSnapshot())
      db.prepare('INSERT INTO versions VALUES(?,?,?,?,?,?)').run(scope,board,id,name,Date.now(),data)
      return list(scope,board)
    }
    let snapshot
    if(params.action==='restore'){
      const saved=db.prepare('SELECT snapshot FROM versions WHERE scope=? AND board=? AND id=?').get(scope,board,params.version)
      if(!saved)throw Error('Unknown version')
      snapshot=JSON.parse(saved.snapshot)
    }else if(params.action==='duplicate')snapshot=room.getCurrentSnapshot()
    else if(params.action!=='new'||!['blank','flow','retro'].includes(params.template))throw Error('Invalid template')
    const dest=key(scope,id)
    if(snapshot||params.template!=='blank'){
      const next=getRoom(dest)
      try{
        if(snapshot)next.loadSnapshot(snapshot)
        else drawBatch(next,templates[params.template],{template:params.template},()=>view.grant.assertCurrent())
      }finally{closeRoom(dest)}
    }
    db.prepare('INSERT INTO boards VALUES(?,?,?,?)').run(scope,id,name,Date.now())
    return {id}
  }
  return {find,key,list,change,close:()=>db.close()}
}
