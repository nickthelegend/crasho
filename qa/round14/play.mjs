import {launch} from '../../game/tests/browser.mjs'
import {createServer} from 'node:http'
import {createReadStream,statSync,writeFileSync,mkdirSync} from 'node:fs'
import {extname,join,resolve} from 'node:path'
const set=process.argv[2],run=process.argv[3]||'screens',out='../qa/round14/'+set+'/',root=resolve(set==='before'?'../qa/round14/base-dist':'dist')
mkdirSync(out,{recursive:true})
const server=createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),path=join(root,decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname))
 if(!path.startsWith(root+'/')||!statSync(path,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type', {'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.json':'application/json'}[extname(path)]||'application/octet-stream')
 createReadStream(path).pipe(res)
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const origin='http://127.0.0.1:'+server.address().port+'/'
let b;const log=process.env.PANELS?JSON.parse((await import('node:fs')).readFileSync(out+run+'.json')):[],start=Date.now()
const record=(...a)=>{const line=[Math.round((Date.now()-start)/100)/10,...a];log.push(line);console.log(...line);writeFileSync(out+run+'.json',JSON.stringify(log,null,1))}
try{
for(const width of run==='screens'?(process.env.WIDTH?[Number(process.env.WIDTH)]:[390,1440]):[1440]){
 b=await launch()
 let p=await b.newPage({viewport:{width,height:width===390?844:900},hasTouch:width===390})
 p.setDefaultTimeout(9000)
 p.on('pageerror',e=>record('pageerror',e.message.slice(0,150)))
 p.on('console',m=>{if(m.type()==='error')record('console',m.text().replace(/token=[^ &]+/g,'redacted').slice(0,125))})
 const observe=()=>{p.on('pageerror',e=>record('pageerror',e.message.slice(0,150)));p.on('console',m=>{if(m.type()==='error')record('console',m.text().replace(/token=[^ &]+/g,'redacted').slice(0,125))})}
 const sleep=n=>p.waitForTimeout(n),go=async k=>{await p.locator('[data-go="'+k+'"]:visible').first().click({timeout:2300});await sleep(260)},snap=async(name,w=width)=>{
 await p.screenshot({path:out+w+'-'+name+'.jpg',quality:85,timeout:20000})
 record(w,name,await p.evaluate(()=>[document.documentElement.scrollWidth,document.body.innerText.slice(0,100),[...document.querySelectorAll('button,input[type=range]')].filter(x=>x.offsetWidth&&(x.offsetWidth<44||x.offsetHeight<44)).map(x=>x.dataset.go||x.id).slice(0,10)]))}
 if(run!=='screens'){await (await import('./'+run+'.mjs')).default({p,sleep,go,snap,record,origin});break}
 if(!process.env.PANELS){await p.goto(origin);await p.waitForSelector('#opening');await sleep(2700);await snap('title')
 for(const k of ['settings','leaders','wallet']){try{await go(k); if(k==='leaders')await sleep(1800);await snap(k); if(k==='leaders'&&await p.locator('[data-go=weekly]').count()){await go('weekly');await snap('weekly')} await go('close')}catch{await p.keyboard.press('Escape')}}
 await p.context().setOffline(true);await go('leaders');await sleep(700);await snap('offline');await p.context().setOffline(false)}
 await b.close(); b=await launch();p=await b.newPage({viewport:{width,height:width===390?844:900},hasTouch:width===390});observe();await p.goto(origin+'?practice');await p.waitForSelector('#hud');await sleep(900);await snap('practice')
 record('top',width,await p.evaluate(()=>Math.max(...['#pBank','#guide','#skipLesson','#pClock'].map(k=>document.querySelector(k)?.getBoundingClientRect().bottom||0))/innerHeight))
 if(set==='after'){await go('skipLesson');await snap('skip')}
 const key=k=>p.keyboard.press(k)
 for(const [k,n] of [['Escape','menu'],['u','home'],['c','book'],['Tab','rank'],['m','market'],['r','cycle']]){
 await key(k);await sleep(350);await snap(n)
 for (const sub of n==='menu'?['help','settings','bind']:n==='home'?['upgrade']:n==='rank'?['wars']:[]){
 try{if(n==='menu'&&sub!=='help'&&!(await p.locator('[data-go="'+sub+'"]:visible').count())){await key('Escape');await sleep(180);await key('Escape');await sleep(280)}
 await go(sub);await snap('in-'+sub)}catch{}}
 await key('Escape');await sleep(250)
 }
 await b.close();b=await launch();p=await b.newPage({viewport:{width,height:width===390?844:900},hasTouch:width===390});observe();await p.goto(origin+'?online=bots');await sleep(1400);await snap('wallet-lobby')
 await b.close();b=null
}
}finally{await b?.close();server.closeAllConnections();server.close()}
