import {mediaStore} from './media.mjs'
import {randomUUID,createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {drawBatch} from './diagram.mjs'
import {examples} from './examples/mare/catalog.mjs'
import {seedExample} from './examples/mare/seed.mjs'

import {diagram,templateNames} from './toolkit.mjs'

export function library(directory,getRoom,closeRoom){
  mkdirSync(directory,{recursive:true,mode:0o700})
  const db=new DatabaseSync(join(directory,'library.sqlite'))
  db.exec(`CREATE TABLE IF NOT EXISTS boards (scope TEXT, id TEXT, name TEXT, created INTEGER, PRIMARY KEY(scope,id));
    CREATE TABLE IF NOT EXISTS versions (scope TEXT, board TEXT, id TEXT PRIMARY KEY, name TEXT, created INTEGER, snapshot TEXT);
    CREATE TABLE IF NOT EXISTS checkpoints (scope TEXT, board TEXT, id TEXT PRIMARY KEY, created INTEGER, snapshot TEXT, bytes INTEGER);
    CREATE INDEX IF NOT EXISTS auto_history ON checkpoints(scope,board,created);
    CREATE INDEX IF NOT EXISTS history ON versions(scope,board,created)`)
  const find=(scope,id)=>id==='main'?{id,name:'Main'}:typeof id==='string'&&db.prepare('SELECT id,name FROM boards WHERE scope=? AND id=?').get(scope,id)
  const key=(scope,id)=>id==='main'?scope:createHash('sha256').update(scope+':'+id).digest('hex')
  function checkpoint(scope,board,room){
    const data=JSON.stringify(room.getCurrentSnapshot())
    const bytes=Buffer.byteLength(data)
    const budget=32*1024*1024
    if(bytes>budget)return false
    db.exec('BEGIN IMMEDIATE')
    try{
      db.prepare('INSERT INTO checkpoints VALUES(?,?,?,?,?,?)').run(scope,board,randomUUID(),Date.now(),data,bytes)
      db.prepare(`DELETE FROM checkpoints WHERE id IN (
        SELECT id FROM (
          SELECT id,row_number() OVER recent AS position,sum(bytes) OVER recent AS used
          FROM checkpoints WHERE scope=? AND board=? WINDOW recent AS (ORDER BY created DESC,rowid DESC)
        ) WHERE position>12 OR used>?
      )`).run(scope,board,budget)
      db.exec('COMMIT')
      return true
    }catch(error){db.exec('ROLLBACK');throw error}
  }
  function list(scope,id){
    return {boards:[find(scope,'main'),...db.prepare('SELECT id,name FROM boards WHERE scope=? ORDER BY created DESC').all(scope)],
      versions:[
        ...db.prepare('SELECT id,name,created FROM versions WHERE scope=? AND board=? ORDER BY created DESC').all(scope,id),
        ...db.prepare('SELECT id,created FROM checkpoints WHERE scope=? AND board=? ORDER BY created DESC,rowid DESC').all(scope,id)
          .map(row=>({...row,automatic:true,name:'Automatic snapshot'}))
      ]}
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
        ?? db.prepare('SELECT snapshot FROM checkpoints WHERE scope=? AND board=? AND id=?').get(scope,board,params.version)
      if(!saved)throw Error('Unknown version')
      snapshot=JSON.parse(saved.snapshot)
    }else if(params.action==='duplicate')snapshot=room.getCurrentSnapshot()
    else if(params.action!=='new'||!(params.template==='blank'||(typeof params.template==='string'&&(templateNames.includes(params.template)||examples.some(example=>example.id===params.template)))))throw Error('Invalid template')
    const dest=key(scope,id)
    if(snapshot||params.template!=='blank'){
      const next=getRoom(dest)
      try{
        if(snapshot)next.loadSnapshot(snapshot)
        else if(examples.some(example=>example.id===params.template))seedExample(next,params.template,()=>view.grant.assertCurrent())
        else drawBatch(next,diagram(params.template),{template:params.template},()=>view.grant.assertCurrent())
      }finally{closeRoom(dest)}
    }
    db.prepare('INSERT INTO boards VALUES(?,?,?,?)').run(scope,id,name,Date.now())
    return {id}
  }
  return {media:mediaStore(db),checkpoint,find,key,list,change,close:()=>db.close()}
}
