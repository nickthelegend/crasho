import * as T from 'three'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {C,PI,bake,box,canvasMap,cyl,put,ring,shape,stamp} from './kit'
import {runner} from './runner'
import {toy} from './toys'
import {town} from './town'
import {cast,dist,home,lot,names,pad,point,rate,side,zone,ranking,amt,type Point,type State,type Item} from '../game/state'
import {front,clamp} from '../game/physics'
import {mood} from '../market/oracle'
import {short,time,art,clock} from '../ui/format'
export type Options={low:boolean,reduce:boolean,shake:boolean}
function crash(){
 const g=new T.Group()
 box(g,0xcf1023,0,.483,-.5,28,.968,1)
 for(let i=0;i<28;i++){
  const x=i-13.5,y=.85+.13*Math.cos(i*17)
  box(g,[0xff2537,0xff551f,0xff1826][i%3],x,y/2,.014,.98,y,.035,.016)
  box(g,0xffb234,x,y,.026,.93,.048,.03)
  box(g,0x9d0b25,x,y+.04,.01,.104,.32,.01)
  for(const z of [.054,.021]){
   const j=(z>.04?.35:.69)+.141*Math.sin(i*.9)
   box(g,0xa00822,x,j,z,.079,.588,.013)
   box(g,0xfc1643,x,j,z+.01,.579,.366,.018)
   box(g,0xff7e26,x-.242,j,z+.023,.055,.31,.003)
  }
 }
 return bake(g)
}
function disc(){
 const g=new T.Group()
 cyl(g,0x3c3256,0,.044,0,.789,.088)
 cyl(g,0x786886,0,.1,0,.752,.059)
 ring(g,0xc6ff4e,0,.141,0,.699,.056,22).rotation.x=PI/2
 return bake(g)
}
function pool(world:T.Scene,m:T.Mesh,n:number){
 const mesh=put(world,new T.InstancedMesh(m.geometry,m.material,n));mesh.frustumCulled=false;mesh.count=0
 const tmp=new T.Object3D()
 return {mesh,add(x:number,y:number,z:number,a=0,w=1,h=w,d=w,rx=0,rz=0,color?:number){
  if(mesh.count>=n)return
  tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,a,rz,'YXZ');tmp.updateMatrix()
  if(color!==undefined)mesh.setColorAt(mesh.count,new T.Color(color))
  mesh.setMatrixAt(mesh.count++,tmp.matrix)
 }}
}
export function createView(){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
 const canvas=renderer.domElement;document.querySelector('#world')!.append(canvas)
 const world=new T.Scene(),cam=new T.PerspectiveCamera(58,1,.08,340)
 world.background=new T.Color(0x96ddff);world.fog=new T.Fog(0xa6e1ff,38,155)
 renderer.outputColorSpace=T.SRGBColorSpace
 const sun=put(world,new T.DirectionalLight(0xffe1b0,2.4),-4,6,3)
 world.add(new T.HemisphereLight(0xc1e7ff,0xffca9f,1.64))
 const pm=new T.PMREMGenerator(renderer),env=new RoomEnvironment()
 world.environment=pm.fromScene(env,.04).texture;world.environmentIntensity=.62;pm.dispose();env.dispose()
 const updateTown=town(world)
 const players=names.map((_,i)=>{const m=runner(i);world.add(m.root);return m})
 const toys=cast.slice(1).map((_,j)=>pool(world,toy(j+1),112)),special=[pool(world,toy(5,true),4),pool(world,toy(6,true),4)]
 const props=pool(world,disc(),160)
 const coin=pool(world,new T.Mesh(new T.CylinderGeometry(.16,.16,.058,12),new T.MeshStandardMaterial({color:C.gold,roughness:.24,metalness:.43})),470)
 const halo=pool(world,new T.Mesh(new T.TorusGeometry(.59,.034,5,24),new T.MeshBasicMaterial()),200)
 const {ctx,map}=canvasMap(64,64),grad=ctx.createRadialGradient(32,32,0,32,32,31)
 grad.addColorStop(0,'#2a102ab0');grad.addColorStop(.56,'#2a102a87');grad.addColorStop(1,'#2a102a00');ctx.fillStyle=grad;ctx.fillRect(0,0,64,64)
 const shadow=pool(world,new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})),190)
 const spark=pool(world,new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial()),500)
 const wave=put(world,crash())
 const pools=[...toys,...special,props,coin,halo,shadow,spark]
 const fx:{x:number,y:number,z:number,v:number,w:number,c:number,end:number,dur:number}[]=[]
 let shakeEnd=0,shakeSize=0,focus=new T.Vector3(),first=true,aspect='',lastLabels='',lastTime=0
 const labels=document.getElementById('labels')!,proj=new T.Vector3(),eye=new T.Vector3()
 let html='',labelRects:number[][]=[]
 function label(pt:Point,y:number,text:string,cls:string,action='',wide=110){
  proj.set(pt.x,y,-pt.d).project(cam)
  if(Math.abs(proj.x)>1||Math.abs(proj.y)>1||proj.z>1||proj.z<0)return
  const x=Math.round((proj.x+1)*innerWidth/2),h=Math.round((1-proj.y)*innerHeight/2)
  if(x<wide*.3||x>innerWidth-wide*.3||h<45||h>innerHeight-48)return
  if(labelRects.some(([a,b,w])=>Math.abs(x-a)<(wide+w)/2&&Math.abs(h-b)<39))return
  labelRects.push([x,h,wide])
  html+='<div class="float '+cls+'" style="left:'+x+'px;top:'+h+'px" '+(action?'data-go="'+action+'"':'')+'>'+text+'</div>'
 }
 function burst(pt:Point,y:number,n:number,c:number,clock:number){
  for(let j=0;j<n;j++)fx.push({x:pt.x,y,z:-pt.d,v:Math.random()*6.28,w:1+Math.random()*2,c:c||[C.red,C.lime,C.sky,C.yellow,C.violet][j%5],end:clock+(c?.6:1.8),dur:c?.6:1.8})
 }
 function draw(s:State,t:number,yaw:number,pitch:number,opt:Options,title=false){
  const p=s.ps[0],phone=innerWidth<768
  const size=innerWidth+'-'+innerHeight+'-'+opt.low
  if(aspect!==size){
   renderer.setPixelRatio(opt.low?Math.min(1,devicePixelRatio):Math.min(1.5,devicePixelRatio))
   renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;aspect=size
  }
  for(const a of pools)a.mesh.count=0
  const dt=Math.min(.1,t-lastTime);lastTime=t
  const dx=Math.sin(yaw),dz=-Math.cos(yaw),boom=(phone?7.4:6.4)+p.bag.length*.35
  eye.set(p.x+dx*.6,p.y+1.25+p.bag.length*.15,-p.d+dz*.6)
  if(title){
   const d=opt.reduce?14:12+(t*5)%157
   cam.position.set(5*Math.sin(t*.34),8+Math.sin(t*.54),-d+14)
   cam.lookAt(0,2,-d-6);cam.fov=53;first=true
  }else{
   if(first||opt.reduce||focus.distanceTo(eye)>6)focus.copy(eye)
   else focus.lerp(eye,1-Math.pow(.5,dt/.075))
   first=false
   cam.position.copy(focus).add(new T.Vector3(-dx*Math.cos(pitch),Math.sin(pitch),-dz*Math.cos(pitch)).multiplyScalar(boom))
   if(lot(p)>=0)cam.position.x=clamp(cam.position.x,-30.39,30.39)
   if(p.d>0&&Math.abs(cam.position.x)>13.9)cam.position.x=clamp(cam.position.x,-13.9,13.9)
   if(p.d>=0&&Math.abs(cam.position.x)>4&&Math.abs(p.x)<4)cam.position.y+=Math.min(3,(Math.abs(cam.position.x)-4)*.8)
   if(p.d>=0&&p.d<240&&cam.position.z< -239.6)cam.position.z=-239.6
   if(!opt.reduce&&opt.shake&&t<shakeEnd)cam.position.x+=Math.sin(t*107)*shakeSize
   cam.lookAt(focus);cam.fov=phone?65:58
  }
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
  updateTown(s,cam)
  const centre=title?point(cam.position.x,-cam.position.z):p
  const range=opt.low?32:56
  html='';labelRects=[]
  function toyAt(a:Item,x:number,y:number,d:number,yaw:number,w:number,body?:number){
   const k=a.k,mod=opt.reduce?0:1,phase=t*3.49+a.uid*1.81
   const moodNow=mood(s.feed[cast[k].coin]),pump=moodNow>1,dump=moodNow<1
   const bounce=mod*(.024*Math.sin(phase)+(pump?.2:0)*Math.abs(Math.sin(phase*1.4)))
   const tilt=mod*(k===2?.147:k===7?.111:.051)*Math.sin(phase*.72)
   const h=w*(1+mod*.029*Math.sin(phase)-(dump?.12:0))
   if(body===undefined)shadow.add(x,y+.013,-d,0,w*1.34,1.12*w,1,-PI/2)
   const turn=k===13?-.38:k===6?-.38:k===11?.18*Math.sin(t):0
   const pose=pump&&(k===3||k===15)?t*3:turn
   const model=a.edition?special[k-5]:toys[k-1]
   model.add(x,y+Math.max(0,bounce)+(k===7?.078*Math.abs(Math.sin(phase*1.7))*mod:0),-d,yaw+pose,w,h,w,0,tilt)
   if(a.from>=0){
    for(let j=0;j<2;j++)halo.add(x,y+.23+j*.23,-d,t,.93,.93,1,PI/2,.13*j,0xff29af)
    for(let j=0;j<5;j++)spark.add(x-.12*j*Math.sin(yaw),y+.3+.11*Math.sin(j+t*12),-d-j*.12*Math.cos(yaw),0,.055,.064,.055,0,0,0xff29af)
   }
   if(pump||dump)for(let j=0;j<(pump?5:3);j++)spark.add(x+.54*Math.cos(j*3+t),y+(pump?.32+((t+j*.21)%1):1.41-(t+j*.28)%1),-d+.5*Math.sin(j*3+t),0,.047,pump?.072:.115,.047,0,0,pump?C.green:C.sky)
  }
  const nearDrops=[...s.stock,...s.loose].sort((a,b)=>dist(a,centre)-dist(b,centre))
  if(!title){
   label(point(0,-18),2.2,'Pawn Shop','shop','pawn',96)
   label(point(0,-32),1.8,'Standings','shop','scores',102)
   if(p.d>218)label(point(0,237),3,gateOpenText(s),'shop','',110)
  }
  for(const b of s.ps){
   const i=b.i,distB=dist(b,centre),m=players[i],h=home(i)
   m.root.visible=distB<range&&b.stun<=s.t
   if(m.root.visible){
    const moving=Math.min(1,Math.hypot(b.vx,b.vd)/5)
    m.root.position.set(b.x,b.y+.03,-b.d);m.root.rotation.y=PI-b.yaw
    m.pose(t*(moving?12:3)+i,moving,!!b.vy)
    shadow.add(b.x,b.ground?b.y+.061:.042,-b.d,0,1.29,.94,1,-PI/2)
    if(!i)halo.add(b.x,b.y+.075,-b.d,0,.97,.97,1,PI/2,0,0xffffff)
    b.bag.forEach((a,j)=>toyAt(a,b.x,b.y+1.9+.78*j,-m.root.position.z,Math.PI-b.yaw+PI,.58,i))
    if(i&&distB<20)label(b,2.06+b.bag.length*.74,b.chatEnd>s.t?b.chat:names[i]+' · '+b.score,'bot','',108)
   }
   if(dist(h,centre)>range)continue
   const own=i===0
   label(h,3.43,(s.crown===i?'♛ ':'')+(i?names[i]:'Your base')+'<small>'+clock(s,b)+'</small>',own?'mine':'base','base:'+i,122)
   if(own)label(h,.93,short(amt(b.pile))+' Wen','cash','collect',85)
   for(let j=0;j<Math.min(14,Math.floor(amt(b.pile)/50));j++)coin.add(h.x,.094+.063*j,-h.d,0,1.6,1,1.6)
   const car=b.items.find(a=>a.k===13&&a.slot>=0)
   for(let j=0;j<4+b.up[2];j++){
    const pt=pad(i,j)
    halo.add(pt.x,.161,-pt.d,0,1.42,1.42,1,PI/2,0,C.lime)
   }
   for(const a of b.items){
    if(a.slot<0)continue
    const q=pad(i,a.slot),look=a.k===1&&car?pad(i,car.slot):null
    if(dist(q,centre)>range)continue
    toyAt(a,q.x,.176,q.d,look?Math.atan2(look.x-q.x,q.d-look.d):-side(i)*PI/2,1)
    if(dist(p,q)<13)label(q,1.823,short(rate(s,b,a))+' Wen/s'+(s.t<a.safe?' ◆':''),'cash',own?'item:'+a.uid:'base:'+i,87)
    const k=(t+a.uid*.215)%1/.65
    if(k<1&&dist(q,centre)<24)coin.add(q.x+(h.x-q.x)*k,1.42*(1-k)+Math.sin(k*PI)*1.55+.322,-q.d+(q.d-h.d)*k,t*5,1,1,1,PI/2)
   }
  }
  for(const o of nearDrops){
   const a=o.item,l=dist(o,centre)
   if(l>range)continue
   const loose=o.owner>=0,y=loose?Math.max(0,Math.sin(Math.min(1,(s.t-o.start)/36)*PI)*4):.157
   if(!loose)props.add(o.x,.014,-o.d)
   toyAt(a,o.x,y,o.d,Math.atan2(centre.x-o.x,o.d-centre.d),1)
   if(l<10&&!title)label(o,y+1.55,cast[a.k].name+'<small>'+cast[a.k].base+' Wen/s</small>',loose?'bad':'drop','pin:'+a.k,114)
  }
  const f=front(s),end=Math.min(264,f+2.5*s.wave.speed)
  wave.visible=s.wave.active&&f<=264&&end>=0
  if(wave.visible){
   wave.position.z=-Math.max(f,0);wave.scale.set(1,s.wave.h,Math.max(.01,end-Math.max(f,0)))
   for(let j=0;j<64;j++)spark.add(j%28-13.5,s.wave.h+Math.sin(t*5+j)*.33,-Math.max(0,f)-.23,0,.113,.164,.113,0,0,j%2?C.orange:C.gold)
  }
  for(const c of s.coins)coin.add(c.x,.45+Math.max(0,(c.life-159)*.3),-c.d,t*4,1.6,1.6,1.6,PI/2,0,C.green)
  for(let i=fx.length-1;i>=0;i--){
   const a=fx[i],k=1-(a.end-t)/a.dur
   if(k>=1){fx.splice(i,1);continue}
   const l=a.w*k
   spark.add(a.x+l*Math.sin(a.v),a.y+Math.sin(k*PI)*a.w,a.z+l*Math.cos(a.v),t*4,.067,.115,.036,k*9,0,a.c)
  }
  if(title)html=''
  if(html!==lastLabels){labels.innerHTML=html;lastLabels=html}
  for(const a of pools){
   a.mesh.visible=!!a.mesh.count
   if(a.mesh.count){a.mesh.instanceMatrix.needsUpdate=true;if(a.mesh.instanceColor)a.mesh.instanceColor.needsUpdate=true}
  }
  renderer.render(world,cam)
 }
 return {draw,burst,canvas,renderer,shake(t:number,v:number){shakeEnd=t+.23;shakeSize=v}}
}
function gateOpenText(s:State){const p=s.ps[0];return s.gate>s.t?'Open · '+time(s.gate-s.t):p.plate?'Plate · '+Math.round(p.plate/36*100)+'%':'Stand on gold'}
