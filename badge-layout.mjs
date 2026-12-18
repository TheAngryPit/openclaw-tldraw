export function placeBadges(points, obstacles, viewport) {
  const placed=[]
  const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y))
  const padded=obstacles.map(b=>({x:b.x-4,y:b.y-4,w:b.w+8,h:b.h+8}))
  const occupied=[...padded,...points.map(p=>({x:p.x-3,y:p.y-3,w:6,h:6}))]
  for(const p of points){
    const w=p.w,h=28,g=8
    if(w<=0||w>viewport.w||viewport.h<h){placed.push(null);continue}
    const candidates=[{x:p.x+g,y:p.y-h-g},{x:p.x-w-g,y:p.y-h-g},{x:p.x+g,y:p.y+g},{x:p.x-w-g,y:p.y+g}]
    let best,score=Infinity
    function consider(c){
      const box={x:Math.max(0,Math.min(viewport.w-w,c.x)),y:Math.max(0,Math.min(viewport.h-h,c.y)),w,h}
      const dx=Math.max(box.x-p.x,0,p.x-box.x-box.w),dy=Math.max(box.y-p.y,0,p.y-box.y-box.h)
      if(occupied.some(b=>overlap(box,b))||placed.some(b=>b&&overlap(box,b)))return
      const cost=Math.hypot(dx,dy)
      if(cost<score){score=cost;best=box}
    }
    for(const c of candidates)consider(c)
    if(!best){
      const step=32, limit=Math.min(8,Math.ceil(Math.max(viewport.w,viewport.h)/step))
      for(let ring=1;ring<=limit;ring++){
        for(let i=-ring;i<=ring;i++){
          consider({x:p.x+i*step,y:p.y-ring*step})
          consider({x:p.x+i*step,y:p.y+ring*step})
          if(Math.abs(i)<ring){
            consider({x:p.x-ring*step,y:p.y+i*step})
            consider({x:p.x+ring*step,y:p.y+i*step})
          }
        }
        if(best)break
      }
    }
    if(!best){
      consider({x:p.x-w/2,y:g})
      consider({x:p.x-w/2,y:viewport.h-h-g})
      consider({x:g,y:p.y-h/2})
      consider({x:viewport.w-w-g,y:p.y-h/2})
    }
    placed.push(best??null)
  }
  return placed
}
