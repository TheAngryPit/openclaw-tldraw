import {tideBoard} from './tide.mjs'
import {floorPlan} from './plan.mjs'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createShapeId,createTLSchema,toRichText} from '@tldraw/tlschema'
import {getIndexAbove} from '@tldraw/utils'
import images from './images.json' with {type:'json'}
import wave from './wave.json' with {type:'json'}
import collection from './collection.json' with {type:'json'}
import shade from './shade.json' with {type:'json'}
import lamp from './lamp.json' with {type:'json'}
import label from './label.json' with {type:'json'}
import checkout from './checkout.json' with {type:'json'}
import boat from './boat.json' with {type:'json'}
import mark from './mark.json' with {type:'json'}
import math from './math.json' with {type:'json'}

const {types}=createTLSchema()
function photo(image,x,y,w,h=w*images[image].h/images[image].w){
  return {type:'image',image,x,y,props:{...label.find(item=>item.image).props,w,h,altText:'Maré · '+image}}
}
function text(value,x,y,scale=1,font='sans',color='black'){
  return {type:'text',x,y,props:{color,size:'m',w:8,font,textAlign:'start',autoSize:true,scale,richText:toRichText(value)}}
}
function tile(x,y,w,h,color){
  return {type:'geo',x,y,props:{...lamp.find(item=>item.component).props,w,h,color,fill:'fill',dash:'solid',size:'s',richText:toRichText('')}}
}
function chips(x,y,colors){
  return colors.map((color,i)=>tile(x+i*76,y,64,43,color))
}
function ink(x,y){
  return wave.slice(3,6).map(row=>({...row,x:x+(row.x-940)*.8,y:y+(row.y-268)*.8,props:{...row.props,scaleX:.8,scaleY:.8,color:'red'}}))
}
function study(rows,x,y,k,originX,originY,color){
  return rows.map(row=>({...row,x:x+(row.x-originX)*k,y:y+(row.y-originY)*k,
    props:{...row.props,scaleX:k,scaleY:k,scale:Math.max(.5,k),color:color??row.props.color}}))
}
function crest(x,y,k){
  return ['red','blue','blue'].map((color,j)=>{
    const coords=j===0?[[0,0],[56,-23],[112,-64],[159,-71],[201,-51],[251,-48],[301,-74]]
      :[[0,0],[77,-35],[134,-40],[207,-27],[260,-34],[301,-54]]
    const points=Object.fromEntries(coords.map(([u,v],i)=>{
      const index='a'+i
      return [index,{id:index,index,x:u*k,y:v*k}]
    }))
    return {type:'line',x,y:y+j*24*k,props:{points,color,spline:'cubic',size:j?'l':'xl',dash:'solid',scale:k*1.65}}
  })
}
const identity=[
  text('Maré',0,0,2.4,'serif'),text('Identity   /   From tide to table',442,31,1.14),
  text('01    Pencil trials',0,138,.92,'mono'),
  ...study(wave.slice(0,12),2,195,.44,120,165),
  text('02    Curve study',0,465,.92,'mono'),
  ...crest(36,664,1.38),
  text('03    Measure & fit',566,138,.92,'mono'),
  ...study(collection.filter((row,i)=>i%3===1&&i<19),605,212,1.18,948,194),
  ...crest(630,549,.58),text('Maré',647,587,1.82,'serif'),
  text('04    Stock & ink',895,138,.92,'mono'),
  ...chips(895,214,['red','blue','grey','orange']),
  photo('labelset',895,289,410,205),photo('glass',895,517,410,233)
]
const studio=[
  text('Maré',0,0,2.7,'serif'),text('Opening night   /   Material studies',350,36,1.05),
  photo('apron',0,113,257,413),photo('pattern',274,113,370,192),photo('cloth',274,320,370,47),
  photo('light',661,113,226,413),photo('sketch',904,113,363,236),photo('box',904,366,363,160),
  photo('glass',0,543,395,223),photo('waves',412,543,526,223),photo('labelset',955,543,312,157),
  ...chips(959,722,['red','orange','blue','grey']),...ink(325,435),text('One line across the collection',282,490,.76,'draw')
]
const fabric=[
  text('Cut from the same cloth',0,0,2,'serif'),text('01    /    Front of house',943,29,.92),
  ...study(collection.filter((_,i)=>i%3===0),22,103,.72,106,180),
  ...study(collection.filter((_,i)=>i%3===0),357,103,.72,106,180,'blue'),
  ...crest(422,320,.31),photo('apron',698,100,381,619),photo('thread',1097,100,143,619),
  photo('cloth',0,473,680,85),...chips(0,599,['blue','light-blue','grey','orange']),
  text('Indigo denim. Brass hardware.',0,660,.94,'draw'),...ink(396,649)
]
const brew=[
  text('A wave of our own',0,0,2.3,'serif'),text('02    /    Bottle & pack',1010,38,.96),
  ...study(wave.slice(0,12),0,126,.69,120,165),photo('labelset',788,115,486,244),
  photo('glass',0,466,488,280),photo('net',507,466,262,213),
  photo('box',788,465,486,184),photo('cap',788,666,486,85),
  text('Fold study   /   06',513,699,.93,'mono'),...ink(814,417),...chips(1123,383,['red','blue'])
]
const menu=[
  text('Maré',0,0,4.6,'serif'),text('OPENING NIGHT',329,38,.7,'mono'),
  ...[['Tomatoes','Basil, sourdough and olive oil','€9'],['Sea bass','Charred lemon, fennel and herb oil','€24'],['Olive oil cake','Orange zest and sea salt','€8']].flatMap(([name,detail,price],i)=>
    [text(name,0,190+116*i,1.35,'serif'),text(price,406,190+116*i,1.2,'serif'),text(detail,0,240+116*i,.78)]),
  photo('plate',517,0,636),text('Sea bass',517,390,2,'serif'),text('DINNER FOR ONE',520,465,.8,'mono'),
  text('€24',1063,410,1.55,'serif'),tile(520,536,628,70,'blue'),text('Pay now',778,551,1,'sans','white')
]
const worksheet=[
  text('Number practice',0,0,1.9,'serif'),
  text('01    Add the two groups.',0,107,1.12),
  ...[0,1,2,3,4].map(i=>({...tile(18+66*i+(i>=2?82:0),176,49,49,i<2?'orange':'blue'),props:{...tile(0,0,49,49,i<2?'orange':'blue').props,geo:'ellipse'}})),
  text('+',160,167,1.65),text('=',450,167,1.65),
  text('02    Mark half of the spaces.',0,285,1.12),
  ...Array.from({length:6},(_,i)=>({...tile(14+81*i,364,81,72,'black'),props:{...tile(0,0,81,72,'black').props,fill:'none'}})),
  text('03    Three more guests arrive.',0,501,1.12),
  text('5   +   3   =',16,575,2.1,'draw'),
  text('MARÉ     /     MATHS                                      01',0,734,.68,'mono')
]
const build={text,photo,tile}
const templates={identity,worksheet,tide:tideBoard(false,build),production:tideBoard(true,build),plan:floorPlan(photo("blue",0,0,1600,900)),studio,fabric,brew,wave,collection,shade,lamp,label,menu,checkout,boat,mark,math}

function asset(key){
  const {file,w,h}=images[key]
  const bytes=readFileSync(typeof __dirname==='string'?join(__dirname,'examples/mare/images',file):new URL('./images/'+file,import.meta.url))
  const mimeType=file.endsWith('.png')?'image/png':'image/jpeg'
  return types.asset.validate({id:'asset:'+randomUUID(),typeName:'asset',type:'image',meta:{},props:{
    name:file,w,h,mimeType,isAnimated:false,fileSize:bytes.length,src:'data:'+mimeType+';base64,'+bytes.toString('base64')
  }})
}

export function seedExample(room,id,authorize){
  const key=id.slice(5)
  if(!id.startsWith('mare-')||!Object.hasOwn(templates,key))throw Error('Unknown example')
  const rows=templates[key]
  const ids=rows.map(()=>createShapeId())
  room.storage.transaction(tx=>{
    const page=Array.from(tx.entries(),entry=>entry[1]).find(r=>r.typeName==='page')
    let index='a0'
    const records=[]
    for(const [i,row] of rows.entries()){
      const {x,y,type,props,parent,target,component,image}=structuredClone(row)
      if(image){
        const record=asset(image)
        records.push(record)
        props.assetId=record.id
      }
      index=getIndexAbove(index)
      records.push(types.shape.validate({id:ids[i],typeName:'shape',x,y,type,rotation:0,opacity:row.opacity??1,isLocked:image==="blue",
        parentId:parent===undefined?page.id:ids[parent],index,props,
        meta:{mareExample:id,...(component?{ocComponent:component}:{}),...(target!==undefined?{prototypeTarget:ids[target]}:{})}}))
    }
    authorize()
    for(const record of records)tx.set(record.id,record)
  })
}
