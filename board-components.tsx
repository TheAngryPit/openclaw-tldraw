import {mareComponents} from './examples/mare/components.mjs'
import {useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {GeoShapeUtil,HTMLContainer,atom,toRichText,useValue,type Editor,type TLGeoShape,type JsonObject} from 'tldraw'
import type {ComponentDefinition} from './canvas.mjs'

type Definition=ComponentDefinition<unknown>
const catalog=atom('board components',new Map<string,Definition>())

function encode(def:Definition,state:unknown){
  if(!def.validate(state))throw Error('Invalid board component state')
  const data=JSON.parse(JSON.stringify(state))
  if(!def.validate(data))throw Error('Invalid serialized component state')
  return {
    meta:{ocComponent:{id:def.id,version:def.version,data}} as JsonObject,
    props:{richText:toRichText(def.describe(data))}
  }
}

export function registerComponent(def:Definition){
  if(!/^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*$/.test(def.id)||!Number.isSafeInteger(def.version)||def.version<1)
    throw Error('Expected plugin/component and a positive version')
  if(mareComponents.has(def.id)||catalog.get().has(def.id))throw Error('Duplicate board component')
  encode(def,def.initial)
  catalog.set(new Map(catalog.get()).set(def.id,def))
  return ()=>{
    if(catalog.get().get(def.id)!==def)return
    const next=new Map(catalog.get())
    next.delete(def.id)
    catalog.set(next)
  }
}

export function ComponentButtons({editor,close}:{editor:Editor,close:()=>void}){
  const entries=useValue('component list',()=>Array.from(catalog.get().values()),[])
  if(!entries.length)return null
  return <fieldset><legend>Add to this board</legend><div>{entries.map(def=>
    <button key={def.id} onClick={()=>{
      if(editor.getIsReadonly()||catalog.get().get(def.id)!==def)return
      const {x,y}=editor.getViewportPageBounds().center
      const {props,meta}=encode(def,def.initial)
      editor.markHistoryStoppingPoint('add component')
      editor.createShape({type:'geo',x:x-120,y:y-60,props:{...props,w:240,h:120},meta})
      close()
    }}>{def.label}</button>)}</div></fieldset>
}

function resolve(shape:TLGeoShape){
  const record=shape.meta.ocComponent
  if(!record||typeof record!=='object'||Array.isArray(record)||typeof record.id!=='string')return
  const def=mareComponents.get(record.id)??catalog.get().get(record.id)
  if(!def||typeof record.version!=='number'||!Number.isSafeInteger(record.version)||record.version<1||record.version>def.version)return
  try{
    if(record.version!==def.version&&!def.migrate)return
    const copy=structuredClone(record.data)
    const state=record.version===def.version?copy:def.migrate?.(copy,record.version)
    if(def.validate(state))return {def,state}
  }catch{
    return
  }
}

function ComponentLayer({shape,editor,children}:{shape:TLGeoShape,editor:Editor,children:ReactNode}){
  const ref=useRef<HTMLDivElement>(null)
  const entry=useValue('component',()=>resolve(shape),[shape])
  const [failed,setFailed]=useState<typeof entry>()
  const readOnly=useValue('component access',()=>editor.getIsReadonly()||editor.isShapeOrAncestorLocked(shape.id),[editor,shape.id])
  useLayoutEffect(()=>{
    const el=ref.current
    if(!entry||!el||failed===entry)return
    const {def,state}=entry
    let active=true
    let dispose:void|(()=>void)
    try{
      dispose=def.render(el,{state:structuredClone(state),readOnly,update(change){
        if(!active||readOnly||editor.getIsReadonly()||editor.isShapeOrAncestorLocked(shape.id))return
        const live=editor.getShape(shape.id)
        if(!live||live.type!=='geo')return
        const current=resolve(live as TLGeoShape)
        if(current?.def!==def)return
        const patch=encode(def,change(structuredClone(current.state)))
        editor.markHistoryStoppingPoint('change component')
        editor.updateShape({id:shape.id,type:'geo',...patch})
      }})
    }catch{
      active=false
      setFailed(entry)
      return
    }
    return ()=>{active=false;dispose?.();el.replaceChildren()}
  },[entry,editor,readOnly,shape.id,failed])
  if(!entry||failed===entry)return children
  return <HTMLContainer style={{width:shape.props.w,height:shape.props.h,overflow:'hidden',background:'var(--panel,Canvas)',color:'var(--text,CanvasText)',border:'1px solid currentColor',borderRadius:8}}>
    <div ref={ref} style={{height:'100%'}}/>
  </HTMLContainer>
}

export class ComponentGeo extends GeoShapeUtil {
  override component(shape:TLGeoShape){
    const base=super.component(shape)
    return shape.meta.ocComponent?<ComponentLayer shape={shape} editor={this.editor}>{base}</ComponentLayer>:base
  }
  override canEdit(shape:TLGeoShape){return !shape.meta.ocComponent&&super.canEdit(shape)}
}
export const boardShapes=[ComponentGeo]
