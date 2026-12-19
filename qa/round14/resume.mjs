export default async function({p,sleep,snap,record,origin}){
 await p.goto(origin+'?practice');await p.waitForSelector('#guide')
 await p.setViewportSize({width:390,height:844})
 await p.keyboard.press('t')
 await p.waitForFunction(()=>document.querySelector('#pClock')?.innerText.includes('LIVE'),null,{timeout:65000})
 await sleep(6000)
 await snap('midwave',390)
 await p.reload()
 await p.waitForSelector('#guide');await sleep(1000)
 await snap('resumed',390)
 record('resumed',await p.evaluate(()=>({clock:document.querySelector('#pClock').innerText,lessonVisible:!!document.querySelector('#skipLesson').offsetWidth})))
}
