import {create} from '../../game/src/game/state.ts'
import {tick} from '../../game/src/game/tick.ts'
for (const auto of [false,true])for(const seed of [11,73,100]) {
const s=create(seed,1797672000);s.auto=auto;s.started=true
for(let j=1;j<=18000;j++){tick(s);s.notices.length=0;if([3600,18000].includes(j))console.log(JSON.stringify({auto,seed,seconds:j/60,rows:s.ps.map(p=>[p.score,p.deliveries,p.up.reduce((sum,n)=>sum+n,0)])}))}
}
