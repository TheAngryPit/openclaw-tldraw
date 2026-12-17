import test from 'node:test'
import assert from 'node:assert/strict'
import {TLSocketRoom} from '@tldraw/sync-core'
import {examples} from './catalog.mjs'
import {seedExample} from './seed.mjs'

function read(id,authorize=()=>{}){
  const room=new TLSocketRoom({})
  try{
    seedExample(room,id,authorize)
    return room.getCurrentSnapshot().documents.map(d=>d.state)
  }finally{room.close()}
}

test('every Maré example opens with local assets and editable content',()=>{
  assert.equal(new Set(examples.map(e=>e.id)).size,examples.length)
  for(const {id} of examples){
    const records=read(id)
    const byId=new Map(records.map(record=>[record.id,record]))
    const shapes=records.filter(r=>r.typeName==='shape')
    assert.ok(shapes.some(s=>s.type!=='image'&&!s.isLocked),id)
    for(const shape of shapes){
      assert.ok(byId.has(shape.parentId),id)
      if(shape.type==='image')assert.match(byId.get(shape.props.assetId).props.src,/^data:image\/(png|jpeg);base64,/)
    }
  }
})

test('the pencil study, vector curves and reference photos stay separate',()=>{
  const shapes=read('mare-identity').filter(r=>r.typeName==='shape')
    .sort((a,b)=>a.index<b.index?-1:a.index>b.index?1:0)
  for(const type of ['draw','line','image'])assert.ok(shapes.some(s=>s.type===type&&!s.isLocked))
  assert.ok(shapes.findIndex(s=>s.type==='draw')<shapes.findIndex(s=>s.type==='line'))
  assert.ok(shapes.findIndex(s=>s.type==='line')<shapes.findIndex(s=>s.type==='image'))
})

test('checkout links use the frames of the current copy',()=>{
  const first=new Set(read('mare-checkout').map(r=>r.id))
  const records=read('mare-checkout')
  const links=records.filter(r=>r.meta?.prototypeTarget)
  assert.equal(links.length,2)
  for(const link of links){
    assert.ok(!first.has(link.meta.prototypeTarget))
    assert.ok(records.some(r=>r.id===link.meta.prototypeTarget&&r.type==='frame'))
    assert.notEqual(link.meta.prototypeTarget,link.parentId)
  }
})

test('a revoked grant aborts the example before storing shapes or assets',()=>{
  const room=new TLSocketRoom({})
  try{
    const before=room.getCurrentSnapshot().documents
    assert.throws(()=>seedExample(room,'mare-identity',()=>{throw Error('expired')}),/expired/)
    assert.deepEqual(room.getCurrentSnapshot().documents,before)
  }finally{room.close()}
})
