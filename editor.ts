import {sourceUrl} from './source-url.mjs'
import {getLiveComments,getLiveCommentThreads,putCommentRecords,richTextToPlaintext} from '@tldraw/commenting'
import {atom,createComment,isEqual} from 'tldraw'

import {b64Vecs,createShapeId,PageRecordType,toRichText,renderPlaintextFromRichText,type Editor,type TLShapeId,type TLPageId,type TLShapePartial,type TLShape,Vec} from 'tldraw'
import type {ControlUiHost} from 'openclaw/plugin-sdk/control-ui'

export function mentions(node:unknown,id:string):boolean{
  if(!node || typeof node!=='object')return false
  const part=node as {type?:string,attrs?:{id?:string},content?:unknown[]}
  return part.type==='mention' ? part.attrs?.id===id : !!part.content?.some(child=>mentions(child,id))
}

type Action={url?:string,op:string,id?:string,ids?:string[],as?:string,text?:string,from?:string,to?:string,x?:number,y?:number,w?:number,h?:number,color?:string,fill?:string,size?:string,geo?:string,axis?:string,degrees?:number,gap?:number,offset?:number,scope?:string,points?:{x:number,y:number}[]}
function requireValue(value:unknown,message='Invalid action'): asserts value {
  if(!value)throw Error(message)
}
export function describe(editor:Editor,s:TLShape,maxText=2000){
  const box=editor.getShapePageBounds(s)
  return {id:s.id,type:s.type,parent:s.parentId,x:box?.x,y:box?.y,w:box?.w,h:box?.h,rotation:s.rotation,
    locked:editor.isShapeOrAncestorLocked(s),text:('richText'in s.props?renderPlaintextFromRichText(editor,s.props.richText):'name'in s.props?s.props.name:'').slice(0,maxText),
    links:editor.getBindingsFromShape(s.id,'arrow').map(b=>({end:b.props.terminal,id:b.toId})),
    url:s.type==='geo'&&s.props.url?s.props.url:undefined,
    geometry:'geo'in s.props?s.props.geo:undefined,color:'color'in s.props?s.props.color:undefined,
    navigate:s.meta.prototypeTarget,thread:s.meta.thread,selected:editor.getSelectedShapeIds().includes(s.id)}
}

const targets=new WeakMap<Editor,ReturnType<typeof atom<TLShapeId|undefined>>>()
function target(editor:Editor){
  let state=targets.get(editor)
  if(!state){
    state=atom<TLShapeId|undefined>('pointed shape',undefined)
    targets.set(editor,state)
  }
  return state
}
export function pointedShape(editor:Editor){
  return target(editor).get()
}
export function pointAt(editor:Editor,id?:TLShapeId){
  target(editor).set(id)
}

export async function apply(editor:Editor,name:string,steps:Action[],delegatedBy:string){
  const refs=new Map<string,TLShapeId>()
  const items:unknown[]=[]
  let cursor, png
  const page=()=>editor.getCurrentPageId()
  const resolve=(ref?:string)=>{
    const id=refs.get(ref??'')??ref as TLShapeId
    requireValue(id&&editor.getCurrentPageShapeIds().has(id),'Unknown shape on this page')
    return id
  }
  if(steps.some(a=>a.op==='reference')){
    requireValue(steps.length===1,'Request the pointed object separately')
    const id=pointedShape(editor)
    const shape=id&&editor.getShape(id)
    requireValue(shape&&editor.getCurrentPageShapeIds().has(shape.id)&&editor.getOnlySelectedShapeId()===id,
      'No pointed object. Ask the speaker to use Point and tap a shape on the linked screen.')
    return {items:[{page:page(),shape:describe(editor,shape)}]}
  }
  if(steps.some(a=>a.op==='snapshot')){
    requireValue(steps.length===1,'Request snapshot separately')
    const bounds=editor.getViewportPageBounds()
    const ids=editor.getCurrentPageShapes().filter(s=>editor.getShapePageBounds(s)?.collides(bounds)).map(s=>s.id)
    requireValue(ids.length,'Empty viewport')
    const context=steps[0].scope==='viewport'
      ? {bounds,page:page(),total:ids.length,shapes:ids.slice(0,50).map(id=>describe(editor,editor.getShape(id)!))}
      : {bounds}
    requireValue(JSON.stringify(context).length<120000,'Request a smaller viewport or a plain snapshot')
    const {blob}=await editor.toImage(ids,{format:'png',bounds,background:true,scale:Math.min(1,1024/Math.max(bounds.w,bounds.h)),pixelRatio:1})
    requireValue(blob.size<840000,'Zoom in for a smaller snapshot')
    png=await new Promise<string>((ok,fail)=>{
      const reader=new FileReader()
      reader.onload=()=>ok(String(reader.result).split(',')[1])
      reader.onerror=()=>fail(Error('Snapshot failed'))
      reader.readAsDataURL(blob)
    })
    return {items:[context],png}
  }
  requireValue(!editor.getEditingShapeId()&&!editor.inputs.getIsDragging(),'Wait for the current edit to finish')
  const mark=editor.markHistoryStoppingPoint('Agent '+name)
  let failure: {cause:unknown}|undefined
  const applySteps=()=>{
      for(const a of steps){
        requireValue(a.url===undefined||a.op==='geo'||a.op==='update','Attach references to geo shapes')
        const {op,x=0,y=0,w=180,h=90,text='',axis='horizontal'}=a
        requireValue([x,y,w,h,a.degrees??0,a.gap??0].every(v=>Number.isFinite(v)&&Math.abs(v)<=100000)&&typeof text==='string'&&text.length<=2000)
        if(op==='threads'||op==='respond'){
          const authorId='agent:'+name
          const threads=getLiveCommentThreads(editor).filter(t=>t.pageId===page())
          if(op==='threads'){
            const start=Math.max(0,Math.floor(a.offset??0))
            const ids=new Set(threads.map(t=>t.id))
            const comments=getLiveComments(editor).filter(c=>ids.has(c.threadId)&&(!a.id||a.id===c.threadId))
            items.push({total:comments.length,comments:comments.slice(start,start+50).map(c=>({
              id:c.id,threadId:c.threadId,author:c.authorId,mentioned:mentions(c.body,authorId),
              text:richTextToPlaintext(c.body).slice(0,2000)
            }))})
          }else{
            const thread=threads.find(t=>t.id===a.id)
            requireValue(thread&&!thread.resolved&&text.trim(),'Expected an open thread on this page and reply text')
            const comment=createComment({threadId:thread.id,pageId:thread.pageId,authorId,body:toRichText(text)})
            putCommentRecords(editor,[{...comment,meta:{displayName:name+' (agent)'}}])
            items.push({id:comment.id,threadId:thread.id})
          }
          continue
        }
        if(op==='inspect'){
          const viewport=editor.getViewportPageBounds()
          let all=editor.getCurrentPageShapes()
          const selected=editor.getSelectedShapeIds()
          if(a.scope==="selection")all=all.filter(s=>selected.includes(s.id))
          if(a.scope==="viewport")all=all.filter(s=>editor.getShapePageBounds(s)?.collides(viewport))
          if(text)all=all.filter(s=>describe(editor,s).text.toLowerCase().includes(text.toLowerCase()))
          if(a.geo)all=all.filter(s=>s.type===a.geo||("geo" in s.props&&s.props.geo===a.geo))
          const start=Math.max(0,Math.floor(a.offset??0))
          const shapes=a.ids?.length?a.ids.map(id=>editor.getShape(resolve(id))!):all.slice(start,start+50)
          items.push({page:page(),viewport,selected,pages:editor.getPages().map(p=>({id:p.id,name:p.name})),total:all.length,shapes:shapes.map(s=>describe(editor,s))})
          continue
        }
        if(op==='point'){cursor={x,y,page:page()};items.push(cursor);continue}
        if(op==='page'||op==='renamePage'||op==='switchPage'){
          const id=op==='page'?PageRecordType.createId():(a.id??page()) as TLPageId
          if(op==='page')editor.createPage({id,name:text||'New page'})
          requireValue(editor.getPage(id),'Unknown page')
          if(op==='renamePage')editor.renamePage(id,text)
          else editor.setCurrentPage(id)
          items.push({page:id});continue
        }
        if(op==="pan"){editor.centerOnPoint({x,y});items.push({op,x,y});continue}
        if(op==="fit"){editor.zoomToFit();items.push({op});continue}
        const ids=(a.ids??(a.id?[a.id]:[])).map(resolve)
        for(const target of editor.getShapeAndDescendantIds(ids))requireValue(!editor.isShapeOrAncestorLocked(target),'Locked shape')
        const style={...(a.color&&{color:a.color}),...(a.fill&&{fill:a.fill}),...(a.size&&{size:a.size})}
        let id=ids[0]
        if(['geo','text','note','frame','arrow','draw','highlight','comment'].includes(op)){
          const target=id
          id=createShapeId()
          let props:Record<string,unknown>={...style,richText:toRichText(text)}
          let start={x,y}
          let end
          if(op==='geo'){requireValue(w>0&&h>0);Object.assign(props,{url:sourceUrl(a.url===undefined?'':a.url),geo:a.geo??'rectangle',w,h})}
          if(op==='frame'){requireValue(w>0&&h>0);props={name:text,w,h}}
          if(op==='arrow'){
            const from=resolve(a.from),to=resolve(a.to)
            requireValue(from!==to)
            start=editor.getShapePageBounds(from)!.center
            end=editor.getShapePageBounds(to)!.center
            props.end={x:end.x-start.x,y:end.y-start.y}
          }
          if(op==='draw'||op==='highlight'){
            requireValue(a.points&&a.points.length>=2&&a.points.length<=500)
            const points=a.points.map(p=>{
              requireValue([p.x,p.y].every(n=>Number.isFinite(n)&&Math.abs(n)<30000))
              return new Vec(p.x,p.y,0.5)
            })
            props={...style,isComplete:true,segments:[{type:'free',dim:2,path:b64Vecs.encodePoints(points,2)}]}
          }
          if(op==='comment'){
            requireValue(target&&text)
            const box=editor.getShapePageBounds(target)!
            start={x:box.maxX+24,y:box.y}
            props={color:'yellow',richText:toRichText(name+': '+text)}
          }
          editor.createShape({id,type:op==='comment'?'note':op,x:start.x,y:start.y,parentId:page(),props,
            meta:op==='comment'?{thread:target,agent:name,delegatedBy}:{agent:name,delegatedBy}} as TLShapePartial)
          requireValue(editor.getShape(id),'Shape creation failed')
          if(op==='arrow')for(const terminal of ['start','end'] as const){
            editor.createBinding({type:'arrow',fromId:id,toId:resolve(terminal==='start'?a.from:a.to),
              props:{terminal,normalizedAnchor:{x:0.5,y:0.5},isExact:false,isPrecise:false}})
          }
        }else{
          requireValue(id,'Specify id or ids')
          const shape=editor.getShape(id)!
          switch(op){
            case 'navigate':{
              requireValue(shape.type==='geo','Use a geo button')
              const target=a.to===undefined?null:resolve(a.to)
              requireValue(!target||editor.getShape(target)?.type==='frame','Choose a frame on this page')
              editor.updateShape({id,type:'geo',meta:{prototypeTarget:target}})
              break
            }
            case 'update':{
              const props:Record<string,unknown>={...style}
              if(a.url!==undefined){requireValue(shape.type==='geo','Attach references to geo shapes');props.url=sourceUrl(a.url)}
              if(a.text!==undefined){
                requireValue('richText'in shape.props||shape.type==='frame')
                if(shape.type==='frame')props.name=text
                else props.richText=toRichText(text)
              }
              if(a.geo){requireValue(shape.type==='geo');props.geo=a.geo}
              editor.updateShape({id,type:shape.type,props} as TLShapePartial)
              break
            }
            case 'reply':case 'resolve':{
              requireValue(shape.type==='note'&&shape.meta.thread,'Expected a comment note')
              const body=renderPlaintextFromRichText(editor,shape.props.richText)
              editor.updateShape({id,type:'note',props:op==='resolve'?{color:'green'}:{richText:toRichText(body+'\n'+name+': '+text)}})
              break
            }
            case 'move':editor.updateShapes(ids.map(i=>{const s=editor.getShape(i)!;return {id:i,type:s.type,x:s.x+x,y:s.y+y}}));break
            case 'resize':{const b=editor.getShapePageBounds(id)!;requireValue(w>0&&h>0&&b.w&&b.h);editor.resizeShape(id,{x:w/b.w,y:h/b.h});break}
            case 'rotate':editor.rotateShapesBy(ids,(a.degrees??0)*Math.PI/180);break
            case 'duplicate':editor.duplicateShapes(ids,{x:a.x??24,y:a.y??24});id=editor.getSelectedShapeIds()[0];break
            case 'delete':editor.deleteShapes(ids);items.push({deleted:ids});continue
            case 'group':requireValue(ids.length>1);id=createShapeId();editor.groupShapes(ids,{groupId:id,select:false});break
            case 'ungroup':requireValue(shape.type==='group');editor.ungroupShapes(ids,{select:false});items.push({ungrouped:ids});continue
            case 'align':requireValue(['left','right','bottom','top','center','center-horizontal','center-vertical'].includes(axis));editor.alignShapes(ids,axis as 'left');break
            case 'pack':editor.packShapes(ids,a.gap);break
            case 'stack':case 'flip':case 'distribute':
              requireValue(axis==='horizontal'||axis==='vertical')
              if(op==='stack')editor.stackShapes(ids,axis,a.gap)
              if(op==='flip')editor.flipShapes(ids,axis)
              if(op==='distribute')editor.distributeShapes(ids,axis)
              break
            case 'front':editor.bringToFront(ids);break
            case 'back':editor.sendToBack(ids);break
            case 'reparent':{const parent=resolve(a.to);requireValue(editor.getShape(parent)?.type==='frame'&&!editor.isShapeOrAncestorLocked(parent)&&!editor.getShapeAndDescendantIds(ids).has(parent));editor.reparentShapes(ids,parent);break}
            case 'select':editor.select(...ids);break
            case 'zoom':editor.zoomToBounds(editor.getShapePageBounds(id)!);break
            default:throw Error('Unsupported operation')
          }
        }
        if(a.as)refs.set(a.as,id)
        const box=editor.getShapePageBounds(id)!
        const last=(op==='draw'||op==='highlight')?a.points?.at(-1):undefined
        cursor=last?{x:x+last.x,y:y+last.y,page:page()}:{x:box.maxX,y:box.y,page:page()}
        items.push({op,id,as:a.as})
      }
      requireValue(JSON.stringify(items).length<120000,'Request fewer shapes')
  }
  editor.run(()=>{
    try{applySteps()}
    catch(cause){
      editor.bailToMark(mark)
      failure={cause}
    }
  })
  if(failure) throw failure.cause
  return {items,cursor}
}

export async function execute(host:ControlUiHost,editor:Editor,view:string,request:string){
  const params={view,request}
  const job=await host.request<{actions:Action[],name:string,delegatedBy:string}>('tldraw.claim',params)
  if(editor.isDisposed)return
  let result
  try{result=await apply(editor,job.name,job.actions,job.delegatedBy)}
  catch(e){result={error:e instanceof Error?e.message.slice(0,150):'Edit failed'}}
  await host.request('tldraw.finish',{...params,result})
}

export function preservePeerEdits(editor:Editor){
  const store=editor.store
  const replay=editor as Editor & {isReplayingHistory?:()=>boolean}
  const original=store.applyDiff
  const apply:typeof original=function(diff,options){
    if(!options?.ignoreEphemeralKeys || !replay.isReplayingHistory?.())
      return original.call(store,diff,options)
    const updated={...diff.updated}
    for(const [from,to] of Object.values(diff.updated)){
      if(from.typeName!=='shape'||to.typeName!=='shape'||from.parentId!==to.parentId)continue
      const live=store.get(to.id)
      if(!live||live.parentId!==to.parentId||live.type!==to.type||from.type!==to.type)continue
      const x=live.x===from.x?to.x:live.x
      const y=live.y===from.y?to.y:live.y
      const rotation=live.rotation===from.rotation?to.rotation:live.rotation
      const opacity=live.opacity===from.opacity?to.opacity:live.opacity
      let props=isEqual(from.props,to.props)?live.props:to.props
      if('richText' in from.props && 'richText' in live.props && 'richText' in props &&
          !isEqual(live.props.richText,from.props.richText)){
        props={...props,richText:live.props.richText}
      }
      if(from.type==='geo' && live.type==='geo' && live.props.url!==from.props.url){
        props={...props,url:live.props.url}
      }
      if(from.type==='frame' && live.type==='frame' && live.props.name!==from.props.name){
        props={...props,name:live.props.name}
      }
      updated[to.id]=[from,{...to,x,y,rotation,opacity,props} as typeof to]
    }
    return original.call(store,{...diff,updated},options)
  }
  store.applyDiff=apply
  return ()=>{if(store.applyDiff===apply)store.applyDiff=original}
}
