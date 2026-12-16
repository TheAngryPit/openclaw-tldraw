import {DatabaseSync} from 'node:sqlite'
import {join} from 'node:path'
import {readdirSync,existsSync} from 'node:fs'

export function maintain(directory,mode='preview'){
  if(!['preview','archive','restore'].includes(mode))throw Error('Use preview, archive or restore')
  const archive=join(directory,'unused.sqlite')
  if(mode==='restore'&&!existsSync(archive))throw Error('Missing recovery archive')
  const db=new DatabaseSync(join(directory,'library.sqlite'),{readOnly:mode==='preview'})
  const boards=[]
  try{
    if(mode!=='preview'){
      db.prepare('ATTACH DATABASE ? AS recovery').run(archive)
      db.exec('CREATE TABLE IF NOT EXISTS recovery.saved AS SELECT * FROM main.media WHERE 0')
      db.exec('CREATE UNIQUE INDEX IF NOT EXISTS recovery.by_id ON saved(scope,id,part)')
    }
    db.exec(mode==='preview'?'BEGIN':'BEGIN IMMEDIATE')
    if(mode==='restore'){
      const {changes}=db.prepare('INSERT OR IGNORE INTO main.media SELECT * FROM recovery.saved').run()
      db.exec('COMMIT')
      return {restoredParts:changes}
    }
    const used=new Set()
    function scan(value){
      if(typeof value==='string'){
        const id=value.match(/^https:\/\/tldraw\.invalid\/media\/([a-f0-9-]{36})$/i)
        if(id)used.add(id[1])
      }else if(value&&typeof value==='object')Object.values(value).forEach(scan)
    }
    for(const table of ['versions','checkpoints']){
      for(const row of db.prepare('SELECT snapshot FROM '+table).iterate())scan(JSON.parse(row.snapshot))
    }
    for(const file of readdirSync(directory).filter(name=>/^[a-f0-9]{64}\.sqlite$/.test(name))){
      const board=new DatabaseSync(join(directory,file),{readOnly:mode==='preview'})
      boards.push(board)
      board.exec(mode==='preview'?'BEGIN':'BEGIN IMMEDIATE')
      for(const row of board.prepare('SELECT state FROM documents').iterate())scan(JSON.parse(Buffer.from(row.state).toString()))
    }
    const unused=db.prepare('SELECT id,scope,sum(length(data)) bytes FROM media GROUP BY scope,id HAVING max(final)=1').all().filter(row=>!used.has(row.id))
    if(mode==='archive'){
      for(const {scope,id} of unused){
        db.prepare('INSERT OR IGNORE INTO recovery.saved SELECT * FROM main.media WHERE scope=? AND id=?').run(scope,id)
        if(db.prepare('SELECT * FROM main.media WHERE scope=? AND id=? EXCEPT SELECT * FROM recovery.saved').get(scope,id))throw Error('Archive mismatch')
        db.prepare('DELETE FROM main.media WHERE scope=? AND id=?').run(scope,id)
      }
    }
    db.exec('COMMIT')
    return {files:unused.length,bytes:unused.reduce((n,r)=>n+r.bytes,0)}
  }finally{
    for(const board of boards)board.close()
    db.close()
  }
}
if(import.meta.main)console.log(maintain(process.argv[2],process.argv[3]))
