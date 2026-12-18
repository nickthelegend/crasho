import {action,canCycle,lock} from './economy'
import {atHome,cardCost,cast,dist,empty,free,home,incoming,locked,needed,pad,pinned,point,price,printed,ranking,shop,wen,zone,type Player,type Point,type State} from './state'
import {closest,context,eligible,eta,loaded,refuge,route,speed} from './physics'
import {mood} from '../market/oracle'
const margins=[2,-1.5,5,.2,.5,2,1.25,.75],delays=[0,48,12,24,36,12,36,24]
const quips=['','My stop loss is a pair of shoes.',"I'm just watching.",'Added to the family office.','I was doing that.','Keys? I swallowed them.','Generational dust.','Great weather for withdrawals.']
function manage(s:State,p:Player){
 const i=p.i;if(!i)return
 if(canCycle(s,p)){action(s,p,'cycle');return}
 const items=p.items.filter(a=>a.slot>=0).sort((a,b)=>printed(b)-printed(a))
 const first=items[0],low=items.at(-1)
 if(first){
  if(i===3||i===6&&cast[first.k].tier>=2)action(s,p,'insure',first.uid)
  if(i===1)action(s,p,'send',first.uid,10)
  if(i===7&&low&&mood(s.feed[cast[low.k].coin])>1)action(s,p,'send',low.uid,5)
  if(i===4)action(s,p,'send',low!.uid,ranking(s).find(b=>b!==p)!.lastLev)
  if((i===2||i===5)&&!locked(s,p)&&p.ready>s.t)action(s,p,'store',first.uid)
 }
 for(const a of p.items.filter(a=>a.slot<0&&(a.slot===-1||locked(s,p))).sort((a,b)=>printed(b)-printed(a))){
  if(free(s,p)>=0)action(s,p,'move',a.uid)
  else if(low&&printed(a)>printed(low)&&low.slot>=0)action(s,p,'move',a.uid,low.uid)
 }
 if(p.r===10||p.bank<wen(cardCost[p.r]*.7)){
  for(let j=0;j<5;j++){
   const n=[0,2,1,3,4][p.build++%5]
   if(i===5&&p.bank<wen(price(p,n)+500))continue
   if(action(s,p,'upgrade',n))break
  }
 }
 if(i!==3&&s.t>=p.shopAt&&p.items.length>=4){p.shopTrip=true;p.shopAt=s.t+3600}
}
function shopBot(s:State,p:Player){
 const list=p.items.filter(a=>a.slot!==-2&&!pinned(p,a)).sort((a,b)=>printed(b)-printed(a))
 for(let z=2;z>=0;z--){
  const triple=list.filter(a=>cast[a.k].tier===z).slice(0,3)
  if([1,4,5].includes(p.i)&&(p.i!==5||z===2)&&triple.length===3&&action(s,p,'swap',0,0,triple.map(a=>a.uid)))return
 }
 if(list.length&&[2,4,6,7].includes(p.i))action(s,p,'sell',(p.i===7?list[0]:list.at(-1)!).uid)
}
export function ai(s:State,p:Player){
 const i=p.i,h=home(i),b=incoming(s,p),out=loaded(p),t=s.t
 const input=empty()
 const go=(goal:Point,label:string)=>{
  p.target=goal;p.route=label
  const a=route(s,p,goal),l=dist(p,a)
  if(l>.18){input.x=(a.x-p.x)/Math.max(l,.6);input.d=(a.d-p.d)/Math.max(l,.6)}
  return input
 }
 if(t<i*21||p.stun>t)return input
 if(i&&p.ready<=t&&!locked(s,p)&&p.bank>=wen(500)){
  if(i===5||i===2&&s.ps.some(v=>v!==p&&dist(v,h)<6)||i===6&&t%18000>=17880||i===3&&p.items.length>=4||i===1&&s.stock.some(o=>o.d>=240)||i===4&&ranking(s)[0].manual>t+60)lock(s,p)
 }
 if(p.hold){input.e=true;return input}
 const time=eta(s,p),unsafe=p.d>=0&&time>=-2.75&&time<(dist(p,refuge(p))+7)/speed(p)+margins[i]+.7
 if(unsafe&&p.result!=='washed'){
  if(p.d<10&&time>p.d/speed(p)+.4)return go(h,'Dry ground')
  return go(refuge(p),'Shelter')
 }
 if(out)return go(h,'Get home')
 if(b&&(!b.hold||t-b.hold.start>=delays[i])){
  if(i&&b.hold&&lock(s,p))return input
  const goal=b.hold?b:home(b.i),k=b.hold?0:Math.min(.85,dist(p,b)/Math.max(1,dist(b,goal))*speed(b)/speed(p))
  return go(point(b.x+(goal.x-b.x)*k,b.d+(goal.d-b.d)*k),'Intercept '+b.i)
 }
 if(p.bag.length&&atHome(p)){input.press=true;p.wasHome=false;p.wait=t+30;return input}
 if(!atHome(p))p.wasHome=false
 else if(!p.wasHome){
  p.wasHome=true;manage(s,p)
  if(i&&s.banter<=t){s.banter=t+480;p.chat=quips[i];p.chatEnd=t+120}
 }
 if(p.wait>t)return input
 if(i===7&&t>=s.wave.launch-300&&s.wave.launch+1200>t&&p.raidAt<=t&&p.d<0){p.raidAt=s.wave.launch+2580;p.raid=-2}
 if(i!==7&&i&&t>=p.raidAt&&p.d<0){p.raidAt=t+([0,75,600,120,60,100,300,75][i]*60);if(i!==2)p.raid=-2}
 if(p.raid===-2&&!p.bag.length){
  p.raid=-1;let best=0
  for(const v of s.ps)for(const a of v.items){
   if(!eligible(s,p,v,a)||dist(v,pad(v.i,a.slot))<2.5||i===1&&cast[a.k].tier<3||i===3&&p.seen.includes(a.k)||i===4&&ranking(s)[0].lastRaid<t-3600||i===5&&printed(a)<=Math.min(...p.items.map(printed)))continue
   const weight=(p.revenge[v.i]>t?10000:needed(p).includes(a.k)?10:1)*(v.i===s.crown?1.25:1)*printed(a)/(dist(p,home(v.i))+dist(home(v.i),h)/.75+10)
   if(weight>best){best=weight;p.raid=a.uid}
  }
  if(i===7&&p.raid>0)lock(s,p)
 }
 if(p.raid>0){
  const v=s.ps.find(v=>v.items.some(a=>a.uid===p.raid)),a=v?.items.find(a=>a.uid===p.raid)
  if(a&&v&&eligible(s,p,v,a)&&dist(v,pad(v.i,a.slot))>=2.5){
   if(context(s,p).verb==='Yoink'){input.e=input.press=true;p.lastRaid=t;return input}
   return go(pad(v.i,a.slot),'Yoink')
  }
  p.raid=-1
 }
 if(p.bag.length>p.up[1])return go(h,'Place all')
 if(p.shopTrip){if(dist(p,shop)<2){p.shopTrip=false;shopBot(s,p)}else return go(shop,'Pawn Shop')}
 if(i===2&&t>=s.wave.launch-480&&eta(s,h)>-2.75||i===6&&t%18000>=17280||i===7&&t>=s.wave.launch-1020&&t<s.wave.launch-300)return go(h,'Guard')
 const runaway=closest(p,s.loose.filter(o=>o.d>=0),i===1?300:12)
 const rain=closest(p,s.coins.filter(o=>o.life<=159),3)
 if(rain)return go(rain,'Green Candle Rain')
 const wanted=needed(p).filter(k=>!p.items.some(a=>a.k===k))
 const leader=i===4?ranking(s).find(a=>a!==p)!:p
 let top=-Infinity,goal=runaway
 if(!goal)for(const o of s.stock){
  const z=zone(o),k=o.item.k,d=dist(p,o)
  if(p.bag.length&&d>speed(p)*4||i===2&&z>0||i===3&&z>2||i===5&&z>3||i===7&&z>3)continue
  let w=-d
  if(i===0)w=printed(o.item)/(d+dist(o,h)+1)*100+(wanted.includes(k)?10000:0)
  if(i===1)w=o.d
  if(i===3||i===6)w+=p.seen.includes(k)?0:500
  if(i===4)w+=z===(zone(leader)<0?1:zone(leader))?500:0
  if(i===5)w+=z*350+(k===12?150:0)
  if(i===7)w+=mood(s.feed[cast[k].coin])<1?800:z===2?500:0
  if(w>top){top=w;goal=o}
 }
 if(!goal||p.d<0&&eta(s,p)<3+margins[i]&&eta(s,p)>-2.75)return go(h,'Home')
 if(dist(p,goal)<1.65&&p.ground){input.press=true;return input}
 return go(goal,cast[goal.item.k].name)
}
