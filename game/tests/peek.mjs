import {launch} from './browser.mjs'
const b=await launch()
const p=await b.newPage({viewport:{width:+process.argv[2]||1300,height:+process.argv[3]||800}})
p.on('console',m=>{if(m.type()!=='debug')console.log(m.type(),m.text().slice(0,240))});p.on('pageerror',console.error)
await p.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'})
await p.waitForTimeout(1600)
if(process.argv[4]){await p.locator('[data-go=play]').click();await p.waitForTimeout(1350)}
console.log((await p.locator('body').innerText()).slice(0,320))
await p.screenshot({path:'/private/tmp/crasho-game.png',timeout:20000})
await b.close()
