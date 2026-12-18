import '@fontsource/lilita-one/latin-400.css'
import '@fontsource/nunito/latin-900.css'
import {createView} from './render/view'
import {create} from './game/state'
document.body.style.margin='0'
await document.fonts.ready
const view=createView(),s=create(12,Date.now())
let t=performance.now()
function draw(){view.draw(s,performance.now()/1000,.97,.38,{reduce:false,low:false,shake:true});requestAnimationFrame(draw)}
draw()
