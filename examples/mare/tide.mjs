import {b64Vecs} from '@tldraw/tlschema'
import uv from './uv.json' with {type:'json'}

export function tideBoard(film,{text,photo,tile}){
  const out=[]
  function path(points,color='black',scale=.8,rough=false){
    const [x,y]=points[0]
    const samples=[{x:0,y:0}]
    for(let i=1;i<points.length;i++){
      const [u,v]=points[i-1],[a,b]=points[i]
      const n=Math.ceil(Math.hypot(a-u,b-v)/5)
      for(let j=1;j<=n;j++)samples.push({x:u+(a-u)*j/n-x,y:v+(b-v)*j/n-y})
    }
    const path=b64Vecs.encodePoints(samples,2)
    out.push({type:'draw',x,y,props:{segments:[{type:'free',dim:2,path}],color,fill:'none',dash:rough?'draw':'solid',size:'s',isComplete:true,isClosed:false,isPen:false,scale,scaleX:1,scaleY:1}})
  }
  const rect=(x,y,w,h,c,t)=>path([[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]],c,t)
  const ring=(x,y,r,c,t)=>path(Array.from({length:39},(_,i)=>[x+r*Math.cos(i*Math.PI/19),y+r*Math.sin(i*Math.PI/19)]),c,t)
  const type=(label,x,y,size=.85,font='mono',color='black')=>out.push(text(label,x,y,size,font,color))
  const pic=(id,x,y,w,h)=>out.push(photo(id,x,y,w,h))
  function sketch(x,y,k,tilt,variant){
    const pen=(points,c='black',t=1)=>path(points.map(([a,b],i)=>[x+k*(a+b*tilt+Math.sin(i*42)*1.4),y+k*(b-a*tilt*.3+Math.cos(i*17))]),c,t,true)
    pen([[-4,3],[74,0],[149,1],[153,6],[150,122],[149,226],[142,231],[0,228],[-3,222],[1,73],[2,-6]])
    pen([[1,229],[8,238],[156,239],[162,234],[162,9],[149,0]])
    pen([[10,13],[140,13],[140,112],[11,111],[10,10]])
    pen(Array.from({length:31},(_,i)=>[16+3.9*i,65+Math.cos(i*3)*Math.sin(i*.25)*26]),'red',1.45)
    for(let i=0;i<6;i++)pen([[15,133+6*i],[60,132+6*i]],'grey',.62)
    for(const a of variant===1?[94,127]:[108]){
      const r=variant===1?15:30
      pen(Array.from({length:30},(_,i)=>[a+Math.cos(i*.23)*r,162+Math.sin(i*.23)*r]),'black',1.4)
    }
    pen([[95,207],[135,207]],'red',1.7)
    for(let i=0;i<6;i++)pen([[150,170+i*9],[162,162+i*9]],'grey',.62)
  }
  const title=(str,x,y)=>type(str,x,y,1.02,'sans')
  type('TIDE   /   01',0,0,2.4,'sans')
  type(film?'LAUNCH FILM    /    A pocketful of sound':'FIELD RECORDER    /    A pocketful of sound',545,33,1.1)
  path([[0,109],[2010,109]],'grey')
  if(film){
    title('01    Storyboard',0,150)
    for(let i=0;i<3;i++){
      const x=i*440
      rect(x,205,410,262,'grey')
      sketch(x+[176,128,95][i],230,[.8,.91,.72][i],[-.32,.08,.56][i],0)
      path([[x+25,393],[x+90,341],[x+68,346],[x+90,341],[x+84,365]],'red',1.3)
      type(['01    Rise from silence','02    Push into the dial','03    Roll to profile'][i],x,485)
    }
    title('02    Previs    /    Chroma renders',0,574)
    for(let i=0;i<3;i++)pic('key0'+(i+1),i*440,631,410)
    title('03    Surface studies',1370,150)
    pic('dial',1370,205,389,269)
    pic('mesh',1779,205,231,173)
    type('Perforated shell',1779,402,.79)
    title('04    UV layouts    /    Base meshes',1370,574)
    for(const [i,obj] of uv.entries()){
      const x=1370+i*217
      rect(x,631,205,205,'grey',.6)
      const unique=new Set()
      for(const face of obj)for(let j=0;j<face.length;j++){
        const edge=[face[j],face[(j+1)%face.length]]
        const key=edge.map(pt=>pt.join(',')).sort().join('/')
        if(unique.has(key))continue
        unique.add(key)
        path(edge.map(([u,v])=>[x+7+191*u,638+191*(1-v)]),'blue',.57)
      }
      type(['Rear','Front','Dial'][i],x,858,.78)
    }
    type('05    Hero frame',0,951,1.08,'sans')
    pic('tide',0,1008,388)
    pic('dial',410,1008,646)
    pic('mesh',1076,1008,570)
    type('Hard cut on click.',1670,1010,1.14,'draw','red')
    type('Room tone stays.',1670,1057,1.14,'draw')
    return out
  }
  title('01    Feel',0,152)
  pic('mesh',0,213,322,245)
  pic('dial',339,213,335,245)
  pic('cloth',0,475,674,81)
  type('Warm shell. Cold dial. One red dot.',0,582,1.1,'draw')
  title('02    One hand, eyes closed',750,152)
  sketch(780,231,1.24,-.12,1)
  sketch(1030,222,1.26,.09,0)
  type('One dial.',1042,560,1.06,'draw','red')
  path([[1107,546],[1160,484],[1162,499],[1160,484],[1141,487]],'red',1)
  title('03    Front + side',0,717)
  rect(46,851,236,360)
  rect(64,869,200,167)
  ring(216,1125,45)
  ring(216,1125,39,'red')
  for(let i=0;i<8;i++)path([[70,1065+i*8],[141,1065+i*8]],'grey')
  for(let i=0;i<3;i++)ring(81+29*i,1160,10)
  rect(371,851,72,360)
  rect(443,1079,22,92,'red')
  path([[402,851],[402,1211]])
  for(const x of [46,282,371,443])path([[x,799],[x,837]],'blue')
  path([[35,821],[294,821]],'blue',.55)
  path([[357,821],[456,821]],'blue',.55)
  type('76 mm',126,787,.74)
  type('23',391,787,.74)
  path([[474,1124],[551,1124],[573,1095]],'red')
  type('Ø 29',537,1061,.8)
  type('116 mm',100,1234,.78)
  title('04    Record   /   Listen',695,717)
  for(const i of [0,1]){
    const x=695+i*344
    rect(x,825,320,380)
    type(i?'02   PLAY':'01   REC',x+20,854,.83,'mono',i?'blue':'red')
    type('00:18.4',x+18,908,1.66,'sans')
    for(let j=0;j<41;j++){
      const h=5+Math.abs(Math.sin(j*.68)*Math.cos(.27*j)*50)
      path([[x+22+6.8*j,1035-h],[x+22+6.8*j,1035+h]],j<23?'black':'grey',1.25)
    }
    path([[x+174,968],[x+174,1102]],'red',1.3)
    type(i?'Take 07    /    Room':'48K    /    STEREO',x+22,1148,.75)
  }
  title('05    Prototype',1414,152)
  pic('tide',1414,213,596)
  pic('dial',1414,923,378,268)
  pic('mesh',1812,923,198,150)
  out.push(tile(1812,1092,88,99,'red'),tile(1920,1092,90,99,'grey'))
  type('01   /   Bead-blasted aluminium',1414,1235,.92)
  return out
}
