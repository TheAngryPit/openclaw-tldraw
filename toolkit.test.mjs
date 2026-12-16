import test from 'node:test'
import assert from 'node:assert/strict'
import {boardRef,dashboardBoard,workflow,prototypeScreens,workboardDraft} from 'openclaw-tldraw/toolkit'

test('dashboard and chat share a board reference without choosing a session',()=>{
  const id='00000000-0000-0000-0000-000000000001'
  assert.deepEqual(dashboardBoard('Planning',id),{action:'widget_put',name:'Planning',pluginKind:'tldraw:canvas',props:boardRef(id)})
  assert.deepEqual(boardRef(),{boardId:'main'})
  for(const value of [null,'','../main',{boardId:'main',sessionKey:'other'}])assert.throws(()=>boardRef(value))
})

test('workflow preserves independent prerequisites and rejects missing endpoints',()=>{
  const nodes=['Research','Design','Build'].map(text=>({id:text,type:'geo',text,links:[]}))
  const arrow=id=>({type:'arrow',links:[{end:'start',id},{end:'end',id:'Build'}]})
  assert.deepEqual(workflow([...nodes,arrow('Research'),arrow('Design')]).at(-1).after,[1,2])
  assert.throws(()=>workflow([...nodes,arrow('missing')]),/both ends/)
})

test('prototypes exclude unrelated shapes and task labels remain quoted',()=>{
  const frame={type:'frame',id:'a',parent:'page'}
  const child={type:'geo',id:'b',parent:'a',navigate:'a'}
  assert.deepEqual(prototypeScreens([frame,child,{id:'c',parent:'page'}]).screens,[frame,child])
  assert.ok(workboardDraft([{text:'Draft\nPublish',completed:false}]).endsWith('[ ] "Draft\\nPublish"'))
})

test('diagrams compose without mutating the shared starter',async()=>{
  const {diagram,templateNames}=await import('openclaw-tldraw/toolkit')
  for(const name of templateNames){
    const steps=diagram(name)
    steps[0].text='Changed'
    assert.notEqual(diagram(name)[0].text,'Changed')
    for(const edge of steps.filter(s=>s.op==='arrow')){
      for(const id of [edge.from,edge.to])assert.ok(steps.some(s=>s.as===id))
    }
  }
  assert.throws(()=>diagram('__proto__'))
})
