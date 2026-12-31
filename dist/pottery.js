/* A fluted surface of revolution. The viewer and OBJ share a single geometry. */
(function(root){
'use strict'
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v))
const tau=Math.PI*2
function geometry(form,quick=false){
 const [shape,shoulder,opening,frequency,spin]=form
 const n=quick?144:320, steps=quick?30:64
 const height=1.68+1.93*shape
 const belly=.27+.36*shoulder,neck=.19+.56*opening,base=.38+.21*shoulder
 const ribs=12+Math.round(30*frequency),groove=1.26/ribs
 const rings=[[base,0,0,.62]]
 const bez=(p,q,r,s,t)=>((1-t)**3*p+3*t*(1-t)**2*q+3*t*t*(1-t)*r+t*t*t*s)
 function curve(a,b,c,d,num){
  for(let j=1;j<=num;j++){
   let t=j/num,r=bez(a[0],b[0],c[0],d[0],t),y=bez(a[1],b[1],c[1],d[1],t)
   rings.push([r,y,clamp(y*14)*clamp((1-y)*9),.76+.24*clamp(y*6)])
  }
 }
 const p=[base,0],q=[1,belly],r=[neck,.922]
 curve(p,[base+.09,0],[1,.54*belly],q,steps)
 curve(q,[1,belly+(.925-belly)*.55],[neck,.70+.16*shoulder],r,steps)
 curve(r,[neck,.956],[neck+.012,.98],[neck+.012,.991],10)
 const outer=rings.length, lip=neck+.012,wall=.055
 for(let j=1;j<=8;j++)rings.push([lip+wall*.5*(Math.cos(j*Math.PI/8)-1),.991+.009*Math.sin(j*Math.PI/8),0,.99-.03*j])
 for(let j=outer-2;j>=0;j--){
  const [radius,y,f]=rings[j]
  if(y<=.038)break
  rings.push([radius-wall,y,f*clamp((y-.04)*25),.09+.66*Math.exp(-9*(1-y))])
 }
 rings.push([base-.028,.036,0,.1])
 const count=rings.length*n
 const pos=new Float32Array(count*3),norm=new Float32Array(count*3),shade=new Float32Array(count)
 const idx=(i,j)=>i*n+(j+n)%n
 for(let i=0;i<rings.length;i++){
  const [rad,y,f,ao]=rings[i]
  for(let j=0;j<n;j++){
   const k=i*n+j,theta=tau*j/n,phase=(theta-spin*1.35*(y-.15))*ribs
   const c=Math.cos(phase),R=rad*(1+groove*f*(c-.22*Math.cos(phase*2)))
   pos[k*3]=R*Math.sin(theta);pos[k*3+1]=y*height;pos[k*3+2]=R*Math.cos(theta)
   shade[k]=ao*(1-f*.30*((1-c)*.5)**3)
  }
 }
 // Finite differences across neighbouring rings and the seam.
 for(let i=0;i<rings.length;i++)for(let j=0;j<n;j++){
  const k=idx(i,j)*3,l=idx(i,j-1)*3,r=idx(i,j+1)*3
  const b=idx(Math.max(0,i-1),j)*3,t=idx(Math.min(rings.length-1,i+1),j)*3
  const ax=pos[r]-pos[l],ay=pos[r+1]-pos[l+1],az=pos[r+2]-pos[l+2]
  const bx=pos[t]-pos[b],by=pos[t+1]-pos[b+1],bz=pos[t+2]-pos[b+2]
  const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
  const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz||1)
  norm[k]=nx*inv;norm[k+1]=ny*inv;norm[k+2]=nz*inv
 }
 return {n,count,pos,norm,shade,height,base}
}
function obj(form){
 const {n,count,pos,height}=geometry(form)
 let lines=['# Clayform | Y up, nominal height 180 mm','o Clayform']
 const scale=180/height
 for(let i=0;i<count*3;i+=3)lines.push('v '+(scale*pos[i]).toFixed(4)+' '+(scale*pos[i+1]).toFixed(4)+' '+(scale*pos[i+2]).toFixed(4))
 lines.push('v 0 0 0','v 0 6.48 0')
 for(let k=0;k<count-n;k++){
  const a=k+1,b=k%n===n-1?a+1-n:a+1
  lines.push('f '+a+' '+b+' '+(a+n),'f '+b+' '+(b+n)+' '+(a+n))
 }
 for(let j=0;j<n;j++){
  let a=j+1,b=(j+1)%n+1
  lines.push('f '+(count+1)+' '+b+' '+a,'f '+(count+2)+' '+(a+count-n)+' '+(b+count-n))
 }
 return lines.join('\n')+'\n'
}
function raster(ctx,mesh,baseRGB,yaw,pitch){
 const {n,count,pos,norm,shade,height,base}=mesh
 const w=ctx.canvas.width,h=ctx.canvas.height,length=w*h
 const pix=ctx.createImageData(w,h),data=pix.data,depth=new Float32Array(length).fill(-1000)
 const sx=new Float32Array(count),sy=new Float32Array(count),sz=new Float32Array(count)
 const light=new Float32Array(count),shine=new Float32Array(count)
 const cos=Math.cos(yaw),sin=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
 const zoom=Math.min(.422*w,.91*h/(height*cp+sp*1.45)),floor=h*.953-base*sp*zoom
 for(let k=0;k<count;k++){
  const i=k*3,x=pos[i]*cos+pos[i+2]*sin,z=pos[i+2]*cos-pos[i]*sin,y=pos[i+1]
  sx[k]=w*.5+x*zoom;sy[k]=floor-(y*cp-z*sp)*zoom;sz[k]=z*cp+y*sp
  const nx=norm[i]*cos+norm[i+2]*sin, ny=norm[i+1],nz=norm[i+2]*cos-norm[i]*sin
  const d=-nx*.63+ny*.70+nz*.34
  const diffuse=(Math.sqrt(d*d+.05)+d)*.5, bounce=clamp(nx*.9-ny*.3)*.10
  light[k]=(.48+diffuse*.68+bounce+ny*.065-nx*.105+clamp(nz)*.075)*shade[k]
  const dot=clamp(-nx*.434+ny*.548+nz*.715),rim=clamp(.83*nx+.48*ny-.3*nz)
  shine[k]=shade[k]*(25*dot**9+12*dot**38+40*rim**5+clamp(-nx*.75+ny*.6-nz*.6)**7*36)
 }
 const [red,green,blue]=baseRGB
 function tri(a,b,c){
  const x0=sx[a],y0=sy[a],dx1=sx[b]-x0,dy1=sy[b]-y0,dx2=sx[c]-x0,dy2=sy[c]-y0
  const det=dx1*dy2-dx2*dy1
  if(det>=-1e-8)return
  const xmin=Math.max(0,Math.ceil(Math.min(x0,sx[b],sx[c]))),xmax=Math.min(w-1,Math.floor(Math.max(x0,sx[b],sx[c])))
  const ymin=Math.max(0,Math.ceil(Math.min(y0,sy[b],sy[c]))),ymax=Math.min(h-1,Math.floor(Math.max(y0,sy[b],sy[c])))
  for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
   const u=((x-x0)*dy2-(y-y0)*dx2)/det
   if(u<-.00001||u>1.00001)continue
   const v=((y-y0)*dx1-(x-x0)*dy1)/det,t=1-u-v
   if(v<-.00001||t<-.00001)continue
   const k=y*w+x,z=sz[a]*t+sz[b]*u+sz[c]*v
   if(z<=depth[k])continue
   depth[k]=z
   let hash=Math.imul(k+7,374761393);hash=Math.imul(hash^(hash>>>13),1274126177)
   const noise=((hash>>>12)/1048576-.5),m=light[a]*t+light[b]*u+light[c]*v
   const spec=shine[a]*t+shine[b]*u+shine[c]*v+noise*17+(noise<-.478?-24:0)
   data[k*4]=red*m+spec;data[k*4+1]=green*m+spec;data[k*4+2]=blue*m+spec;data[k*4+3]=255
  }
 }
 for(let a=0;a<count-n;a++){
  const b=(a+1)%n?a+1:a+1-n
  tri(a,b,a+n);tri(b,b+n,a+n)
 }
 for(let j=1;j<n-1;j++)tri(count-n,count-n+j,count-n+j+1)
 const temp=document.createElement('canvas')
 temp.width=w;temp.height=h;temp.getContext('2d').putImageData(pix,0,0)
 function shadow(x,y,rx,ry,alpha){
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry)
  let grad=ctx.createRadialGradient(0,0,0,0,0,1)
  grad.addColorStop(0,'rgba(39,31,25,'+alpha+')');grad.addColorStop(.52,'rgba(44,34,21,'+(alpha*.48)+')');grad.addColorStop(1,'rgba(35,25,22,0)')
  ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 ctx.clearRect(0,0,w,h)
 shadow(w*.5+.52*zoom,floor-zoom*.07,1.56*zoom,.26*zoom,.19)
 shadow(w*.5+.05*zoom,floor,1.03*zoom,.198*zoom,.36)
 shadow(w*.5,floor+.003*zoom,base*1.34*zoom,(base*sp+.04)*zoom,.79)
 ctx.drawImage(temp,0,0)
}
function mount(canvas,form){
 let yaw=.04,pitch=.178,start=null,frame=0,turned=false
 const ctx=canvas.getContext('2d')
 let fine,coarse,visible=true
 function draw(fast=false){
  if(!visible)return
  const box=canvas.getBoundingClientRect()
  if(!box.width||!box.height)return
  fast=fast||box.width<110;const dpr=fast?.92:Math.min(2.4,Math.max(1.7,devicePixelRatio))
  const width=Math.min(fast?400:1050,Math.round(box.width*dpr)),height=Math.round(width*box.height/box.width)
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  const geom=fast?(coarse??=geometry(form,true)):(fine??=geometry(form))
  raster(ctx,geom,Clay.colors[form[5]][1],yaw,pitch)
 }
 function update(fast=false){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>draw(fast))}
 function change(value,fast=false){form=value;fine=coarse=null;update(fast)}
 canvas.onpointerdown=e=>{
  if(e.button!==0)return
  start=[e.clientX,e.clientY,yaw,pitch];turned=false;canvas.setPointerCapture(e.pointerId)
 }
 canvas.onpointermove=e=>{
  if(!start)return
  const dx=e.clientX-start[0],dy=e.clientY-start[1]
  if(Math.abs(dx)+Math.abs(dy)>4)turned=true
  if(turned){yaw=start[2]+dx*.012;pitch=clamp(start[3]-dy*.003,.05,.52);update(true)}
 }
 canvas.onlostpointercapture=()=>{start=null;update()}
 canvas.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();yaw+=e.key==='ArrowLeft'?-.13:.13;update()}
 }
 const obs=new ResizeObserver(()=>update());obs.observe(canvas)
 return {change,moved(){return turned},release(){visible=false;cancelAnimationFrame(frame);obs.disconnect();fine=coarse=null}}
}
// One snapshot per applied version, with the same renderer as the main view.
function thumbnail(canvas,form){
  canvas.width=108
  canvas.height=120
  raster(canvas.getContext('2d'),geometry(form,true),Clay.colors[form[5]][1],.04,.178)
}
const api={geometry,obj,mount,thumbnail}
if(typeof module!=='undefined')module.exports=api
else root.Pottery=api
})(globalThis)
