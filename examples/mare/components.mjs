const finishes=['Clay','Brass','Ink']
const frag=`
precision highp float;
uniform vec3 paint;
uniform float metal;
float cylinder(vec3 p,float r,float h){return max(length(p.xz)-r,abs(p.y)-h);}
vec2 scene(vec3 p){
 float shade=max(length((p-vec3(0.,.32,0.))*vec3(1.,1.30,1.))-.71,.32-p.y);
 float rim=max(abs(length(p.xz)-.694)-.014,abs(p.y-.302)-.018);
 float post=cylinder(p-vec3(0.,-.23,0.),.041,.56);
 float foot=cylinder(p-vec3(0.,-.77,0.),.43,.04);
 return vec2(min(min(shade,rim),min(post,foot)),0.);
}
float dst(vec3 p){return scene(p).x;}
vec3 normal(vec3 p){vec2 e=vec2(.001,0.);return normalize(vec3(dst(p+e.xyy)-dst(p-e.xyy),dst(p+e.yxy)-dst(p-e.yxy),dst(p+e.yyx)-dst(p-e.yyx)));}
void main(){
 vec2 uv=gl_FragCoord.xy/vec2(640.,320.)*2.-1.;
 vec3 ro=vec3(0.,-.52,4.2),rd=normalize(vec3(uv.x*2.,uv.y+.53,-4.05));
 vec3 amber=vec3(1.,.51,.19);
 vec3 col=vec3(.091,.077,.081)+vec3(.18,.079,.031)*exp(-length(uv*vec2(2.,2.)));
 float floorT=(-.81-ro.y)/rd.y;
 if(floorT>0.){
 vec3 p=ro+floorT*rd;
 float d=length(p.xz);
 col=vec3(.1,.085,.076)+amber*.74*exp(-1.22*d)*smoothstep(.42,.52,d);
 }
 float t=.1;
 for(int i=0;i<80;i++){vec3 p=ro+t*rd;float d=dst(p);if(d<.0005){
 vec3 n=normal(p);float broad=max(0.,dot(n,normalize(vec3(-.84,.93,.58))));
 vec3 r=reflect(rd,n);
 float edge=pow(1.-max(0.,dot(-rd,n)),3.);
 col=paint*(.25+.81*broad)+vec3(.98,.86,.71)*pow(max(0.,dot(r,normalize(vec3(-.73,.86,.25)))),26.)*(.25+metal*.55);
 col+=vec3(.65,.66,.8)*edge*.42;
 col+=amber*.54*pow(max(0.,dot(r,normalize(vec3(.84,.24,-.57)))),8.);
 if(p.y<.319&&p.y>.274&&length(p.xz)<.681)col=vec3(1.,.91,.54);
 if(p.y<.30)col+=amber*max(0.,.50+p.y*.47)*.76;
 if(p.y<-.79)col*=.64;
 break;}
 t+=d*.72;if(t>8.)break;}
 gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(.83)),1.);
}`
function paint(c,state){
 const gl=c.getContext('webgl',{preserveDrawingBuffer:true})
 if(!gl)return false
 const p=gl.createProgram()
 for(const [type,src] of [[gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'],[gl.FRAGMENT_SHADER,frag]]){
 const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh)
 if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
 gl.attachShader(p,sh);gl.deleteShader(sh)
 }
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
 gl.useProgram(p)
 gl.uniform3fv(gl.getUniformLocation(p,'paint'),[[.85,.092,.032],[.92,.56,.14],[.04,.115,.28]][state])
 gl.uniform1f(gl.getUniformLocation(p,'metal'),state===1?1:0)
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const a=gl.getAttribLocation(p,'a');gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(a)
 gl.drawArrays(gl.TRIANGLES,0,3)
 gl.deleteBuffer(b);gl.deleteProgram(p)
 return true
}
const lamp={id:'tldraw/mare-lamp',label:'Lamp studio',version:1,initial:0,
 validate:n=>Number.isInteger(n)&&n>=0&&n<3,
 describe:n=>'Maré lamp · '+finishes[n],
 render(el,{state,readOnly,update}){
 el.style.cssText='height:100%;display:flex;align-items:center;justify-content:center;flex-direction:column;background:#181517;color:#fff4dc;overflow:hidden'
 const c=document.createElement('canvas');c.width=640;c.height=320;c.style.cssText='width:100%;height:calc(100% - 28px);object-fit:contain;display:block'
 el.append(c)
 if(!paint(c,state)){el.textContent='Maré lamp · '+finishes[state]+' · WebGL unavailable';return}
 const row=document.createElement('div');row.style.cssText='display:flex;gap:8px;align-items:center;height:28px'
 el.append(row)
 for(const [i,name] of finishes.entries()){
 const b=document.createElement('button');b.textContent=name;b.disabled=readOnly;b.setAttribute('aria-pressed',String(i===state))
 b.style.cssText='pointer-events:auto;font:500 11px system-ui;border:none;border-radius:4px;padding:3px 9px;cursor:pointer;'+(i===state?'color:#211615;background:#ffddac':'color:#fff3e4;background:#363233')
 b.onpointerdown=e=>e.stopPropagation();b.onclick=()=>update(()=>i);row.append(b)
 }
 return ()=>c.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext()
 }}
const review={
      id:'tldraw/mare-status',label:'Review card',version:1,initial:false,
      validate:value=>typeof value==='boolean',
      describe:approved=>approved?'Design approved':'Review pending',
      render(container,{state,readOnly,update}){
        container.style.cssText='height:100%;display:grid;place-content:center;gap:12px;text-align:center;font:600 16px system-ui'
        const title=document.createElement('span')
        title.textContent=state?'Design approved':'Review pending'
        container.append(title)
        if(readOnly)return
        const button=document.createElement('button')
        button.style.cssText='pointer-events:auto;background:var(--accent,#3455cf);color:var(--accent-foreground,white);border:none;border-radius:8px;padding:8px 16px;cursor:pointer'
        button.textContent=state?'Reopen review':'Approve design'
        button.onpointerdown=e=>e.stopPropagation()
        button.onclick=()=>update(current=>!current)
        container.append(button)
      }
    }
export const mareComponents=new Map([[lamp.id,lamp],[review.id,review]])
