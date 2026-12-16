import {sourceUrl} from './source-url.mjs'
import {createShapeId,createBindingId,createTLSchema,toRichText} from '@tldraw/tlschema'
import {getIndexAbove} from '@tldraw/utils'

const {types}=createTLSchema()
function check(condition){
  if(!condition)throw Error('Use 1–50 new geo shapes and arrows between earlier unique aliases in this batch.')
}

export function appendDiagram(view,source,ctx,steps,signal){
  check(Array.isArray(steps)&&steps.length>0&&steps.length<=50)
  const {room,participant,grant}=view
  const items=drawBatch(room,steps,{agent:ctx.agentId,delegatedBy:participant},()=>{
    signal?.throwIfAborted()
    ctx.assertInvocationCurrent()
    grant.assertCurrent()
    view.invites.get(source).assertCurrent()
  })
  return {content:[{type:'text',text:JSON.stringify(items)}],details:{items}}
}

export function drawBatch(room,steps,meta,authorize){
  return room.storage.transaction(tx=>{
    const all=Array.from(tx.entries(),entry=>entry[1])
    const page=all.filter(r=>r.typeName==='page').sort((a,b)=>a.index<b.index?-1:1)[0]
    if(!page)throw Error('No board page.')
    let index=all.filter(r=>r.typeName==='shape'&&r.parentId===page.id).map(r=>r.index).sort().at(-1)??'a0'
    const records=[],aliases=new Map()
    const result=steps.map(({op,as,from,to,url, x=0,y=0,w=180,h=90,geo='rectangle',color='black',fill='none',text=''})=>{
      check(url===undefined||op==='geo')
      check(typeof text==='string'&&text.length<=2000)
      check(as===undefined||(typeof as==='string'&&as.length>0&&as.length<=160&&!aliases.has(as)))
      const id=createShapeId()
      const style={color,fill,dash:'draw',size:'m',labelColor:'black',font:'draw',scale:1,richText:toRichText(text)}
      let props
      if(op==='geo'){
        check([x,y,w,h].every(n=>Number.isFinite(n)&&Math.abs(n)<=100000)&&w>0&&h>0)
        props={...style,w,h,geo,growY:0,url:sourceUrl(url===undefined?'':url),flipX:false,flipY:false,align:'middle',verticalAlign:'middle'}
        if(as)aliases.set(as,{id,x:x+w/2,y:y+h/2})
      }else{
        check(op==='arrow'&&as===undefined&&from!==to&&aliases.has(from)&&aliases.has(to))
        const a=aliases.get(from),b=aliases.get(to)
        x=a.x
        y=a.y
        check(x!==b.x||y!==b.y)
        props={...style,kind:'arc',elbowMidPoint:0.5,bend:0,start:{x:0,y:0},end:{x:b.x-x,y:b.y-y},
          arrowheadStart:'none',arrowheadEnd:'arrow',labelPosition:0.5}
        for(const [terminal,target] of [['start',a],['end',b]]){
          records.push(types.binding.validate({id:createBindingId(),typeName:'binding',type:'arrow',fromId:id,toId:target.id,
            meta:{},props:{terminal,normalizedAnchor:{x:0.5,y:0.5},isPrecise:false,isExact:false,snap:'none'}}))
        }
      }
      index=getIndexAbove(index)
      records.push(types.shape.validate({id,typeName:'shape',type:op,parentId:page.id,index,x,y,rotation:0,
        isLocked:false,opacity:1,props,meta}))
      return {op,id,as}
    })
    authorize()
    for(const record of records)tx.set(record.id,record)
    return result
  }).result
}
