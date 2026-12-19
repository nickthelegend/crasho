export default async function({p,sleep,go,snap,record,origin}){
 const pair=async name=>{for(const width of [1440,390,1440]){await p.setViewportSize({width,height:width===390?844:900}); await sleep(480);await snap(name,width);if(width===390)break}await p.setViewportSize({width:1440,height:900})}
 p.on('websocket',ws=>ws.on('framereceived',({payload})=>{try{const d=JSON.parse(payload);if(['match','over','error'].includes(d.type))record(d.type,d.roomId,d.room,d.points,d.winner,d.settledBy,d.message?.slice(0,130))}catch{}}))
 await p.goto(origin+'?online=bots');await p.waitForSelector('[data-go=guest]');await go('guest');await sleep(2500);await pair('queue')
 const t=Date.now()
 while(!(await p.locator('#net-play').count())){
 const text=await p.locator('#net-lobby').innerText().catch(()=>'')
 record('lobby',text.slice(0,260))
 if(text.includes('Retry')&&text.includes('another wallet')||Date.now()-t>115000){await pair('connection');return}
 await sleep(3200)
 }
 await sleep(3500);await pair('hud')
 for (const [k,n] of [['u','base'],['m','prices'],['Tab','points'],['Escape','options']]){await p.keyboard.press(k);await sleep(480);await pair(n);await p.keyboard.press('Escape');await sleep(250)}
 await p.setViewportSize({width:390,height:844})
 let last='',alert=false,keys=new Set(),count=0
 while(Date.now()-t<440000){
 const v=await p.evaluate(()=>{const el=id=>document.getElementById(id),str=id=>el(id)?.textContent||'';return {result:str('net-results'),tip:str('net-tip'),action:str('net-action'),disabled:el('net-action')?.disabled,alarm:str('net-alarm'),pos:str('coords'),toast:str('toast'),a:parseFloat(el('net-tip')?.querySelector('i')?.style.transform?.slice(7)||'0')}})
 if(v.result){await sleep(1100);await pair('provisional');await p.waitForFunction(()=>document.getElementById('settlement')?.textContent?.includes('Settled'),null,{timeout:60000}).catch(()=>{});await pair('results');record('final',await p.locator('#net-results').innerText());return}
 if(!alert&&v.alarm.includes('WAVE')){alert=true;await pair('wave');await p.setViewportSize({width:390,height:844})}
 if(last!==v.toast||count++%18===0){record('play',v);last=v.toast}
 const next=new Set()
 if(!v.disabled&&/Grab|Place|Yoink|Catch|Tag/.test(v.action)){next.add('e')}
 else if(!/Sign|Hold/.test(v.action)&&!/Wen is ticking|Safe/.test(v.tip)&&/ m/.test(v.tip)){
 const x=Math.sin(v.a),z=Math.cos(v.a);if(Math.abs(x)>.42)next.add(x>0?'d':'a');if(Math.abs(z)>.42)next.add(z>0?'w':'s')
 }
 for(const k of keys)if(!next.has(k))await p.keyboard.up(k)
 for(const k of next)if(!keys.has(k))await p.keyboard.down(k)
 keys=next;await sleep(305)
 }
}
