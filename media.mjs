import {randomUUID} from 'node:crypto'

export function mediaStore(db){
  db.exec(`CREATE TABLE IF NOT EXISTS media (
    scope TEXT, id TEXT, part INTEGER, data BLOB, mime TEXT, final INTEGER, created INTEGER,
    PRIMARY KEY(scope,id,part))`)
  const types=new Set(['image/png','image/jpeg','image/webp','image/gif','image/avif','video/mp4','video/webm','video/quicktime'])
  return function media(scope,p,write){
    const {part,data,mime,final}=p
    if(!Number.isInteger(part)||part<0||part>=256)throw Error('Invalid part')
    if(!write){
      const row=db.prepare('SELECT data,mime,final FROM media WHERE scope=? AND id=? AND part=?').get(scope,p.id,part)
      if(!row)throw Error('Missing media')
      return {...row,data:Buffer.from(row.data).toString('base64')}
    }
    if(typeof data!=='string'||data.length>262144||!types.has(mime)||typeof final!=='boolean'||(!final&&part===255))throw Error('Invalid upload')
    const bytes=Buffer.from(data,'base64')
    if(!bytes.length||bytes.toString('base64')!==data)throw Error('Invalid bytes')
    const id=part===0?randomUUID():p.id
    if(part&&!db.prepare('SELECT 1 FROM media WHERE scope=? AND id=? AND part=? AND mime=? AND final=0').get(scope,id,part-1,mime))
      throw Error('Invalid sequence')
    if(!part)db.prepare(`DELETE FROM media WHERE scope=? AND id IN (
      SELECT id FROM media WHERE scope=? GROUP BY id HAVING max(final)=0 AND max(created)<?)`).run(scope,scope,Date.now()-86400000)
    db.prepare('INSERT INTO media VALUES(?,?,?,?,?,?,?)').run(scope,id,part,bytes,mime,+final,Date.now())
    return {id}
  }
}
