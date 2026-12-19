export default async function({p,sleep,snap,record,origin}){
 const capture=(name)=>snap(name,390)
 await p.setViewportSize({width:390,height:844})
 await p.goto(origin+'?practice')
 await p.waitForSelector('#guide');await sleep(450)
 await capture('start');await p.keyboard.press('t')
 const start=Date.now()
 let next=0,last=''
 while(Date.now()-start<123000){
 const t=Date.now()-start
 const text=await p.evaluate(()=>['guide','pClock','hand','pAlert','toast','pBank'].map(id=>document.getElementById(id)?.innerText))
 if(Math.floor(t/1000)>=next || last!==text[0]?.split('\n')[0]){
 const id=String(Math.round(t/100)).padStart(4,'0')
 record('frame',id,text)
 await capture('frame-'+id)
 last=text[0]?.split('\n')[0];next=Math.floor(t/1000)+(t<40000?2:5)
 }
 await sleep(210)
 }
 await capture('finish')
 record('save',await p.evaluate(()=>{const s=JSON.parse(JSON.parse(localStorage.getItem('crasho.v1')).body).s;return {ticks:s.t,deliveries:s.ps[0].deliveries,steals:s.ps[0].steals,saved:s.ps[0].season[3]}}))
}
