import {b64Vecs,toRichText} from '@tldraw/tlschema'

export function floorPlan(paper){
  const rows=[paper]
  function line(points,weight=.62,color='white',opacity=1){
    const [x,y]=points[0]
    const samples=[{x:0,y:0}]
    for(let i=1;i<points.length;i++){
      const [u,v]=points[i-1],[a,b]=points[i]
      const n=Math.ceil(Math.hypot(a-u,b-v)/5)
      for(let j=1;j<=n;j++)samples.push({x:u+(a-u)*j/n-x,y:v+(b-v)*j/n-y})
    }
    const path=b64Vecs.encodePoints(samples,2)
    rows.push({type:'draw',x,y,opacity,props:{segments:[{type:'free',dim:2,path}],color,fill:'none',dash:'solid',size:'s',isComplete:true,isClosed:false,isPen:false,scale:weight,scaleX:1,scaleY:1}})
  }
  const rect=(x,y,w,h,t,c)=>line([[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]],t,c)
  function circle(x,y,r,start=0,end=Math.PI*2){
    line(Array.from({length:41},(_,i)=>[x+r*Math.cos(start+(end-start)*i/40),y+r*Math.sin(start+(end-start)*i/40)]))
  }
  function note(label,x,y,scale=.65){
    rows.push({type:'text',x,y,props:{size:'m',font:'mono',color:'white',textAlign:'start',autoSize:true,scale,w:8,richText:toRichText(label)}})
  }
  for(let i=40;i<1580;i+=40)line([[i,20],[i,880]],.35,'white',.12)
  for(let i=40;i<880;i+=40)line([[20,i],[1580,i]],.35,'white',.12)
  rect(20,20,1560,860)
  note('MARÉ   /   DINING ROOM',65,51,1.3)
  note('A–01    /    OPENING NIGHT',1230,65,.78)
  line([[20,123],[1580,123]])
  line([[425,711],[134,711],[134,227],[876,227],[876,711],[518,711]],3)
  line([[425,698],[147,698],[147,240],[863,240],[863,698],[518,698]],1)
  for(const x of [425,518])line([[x,698],[x,711]],2)
  line([[425,698],[425,605]])
  circle(425,698,93,-Math.PI/2,0)
  note('ENTRY',437,732)
  line([[130,185],[880,185]],.45)
  for(const x of [134,876]){
    line([[x,165],[x,218]],.4)
    line([[x-8,193],[x+8,177]],1)
  }
  note('9 200',470,151)
  line([[91,219],[91,721]],.5)
  for(const y of [227,711])line([[75,y],[122,y]])
  note('6 000',32,444,.58)
  rect(174,268,661,63,1.12)
  rect(174,315,661,16)
  for(let x=225;x<815;x+=53)line([[x,268],[x,315]],.4)
  note('BANQUETTE',438,278,.63)
  for(const x of [244,414,584,754]){
    rect(x-47,352,94,66,1)
    circle(x,443,18)
    circle(x,443,15)
    for(const side of [-26,26])circle(x+side,382,12)
  }
  for(const x of [266,701]){
    circle(x,579,56)
    circle(x,579,51)
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2
      circle(x+80*Math.cos(a),579+80*Math.sin(a),20)
      circle(x+33*Math.cos(a),579+33*Math.sin(a),11)
    }
  }
  rect(985,227,526,484,1.1)
  line([[974,712],[1524,712]],2.2)
  rect(997,535,500,174,1.7)
  rect(991,519,512,16,1.2)
  for(let x=1005;x<1498;x+=10)line([[x,537],[x,706]],.42,'white',.74)
  for(const x of [1082,1248,1414]){
    line([[x,227],[x,353]],.9)
    circle(x,415,62,Math.PI,Math.PI*2)
    line([[x-62,415],[x+62,415]],1.3)
    circle(x,415,12,0,Math.PI)
    for(const dx of [-50,0,50])line([[x+dx*.38,441],[x+dx,486]],.55,'yellow')
  }
  note('SECTION  A–A',984,186)
  note('PLAN   /   01',132,742)
  note('BAR ELEVATION   /   02',984,742)
  line([[20,799],[1580,799]])
  note('STUDIO MARÉ',66,824,.92)
  note('CONCEPT STUDY    /    DIMENSIONS IN MM    /    NTS',568,828,.68)
  note('REV   03',1402,828,.72)
  return rows
}
