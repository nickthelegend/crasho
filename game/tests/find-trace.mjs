import {readFileSync,writeFileSync} from 'node:fs'
import {coins} from '../src/market/accounts.ts'
import {decode,ratio} from '../src/market/oracle.ts'
const all=readFileSync('/private/tmp/crasho-prices.ndjson','utf8').trim().split('\n').map(JSON.parse)
for(const [idx,coin] of coins.entries()){
 let history=[],found=false
 for(let i=0;i<all.length;i++){
  const q=decode(all[i][idx+2])
  if(q.time<Math.floor(all[i][0]/1000)-3||i&&all[i][0]-all[i-1][0]>1700){history=[];continue}
  if(history.length>=61){
   const ref=history.findIndex((o,j)=>j>=60&&ratio(q,o,-10)<=0)
   if(ref>=0){
    const rows=all.slice(i-history.length+ref-60,i+1).map(row=>[row[0],row[1],row[idx+2]])
    console.log(coin,rows.length,history[ref].price,q.price)
    if(process.argv[2]===coin)writeFileSync('tests/trace.json',JSON.stringify({coin,rows}))
    found=true;break
   }
  }
  history.push(q);if(history.length>180)history.shift()
 }
 if(!found)console.log(coin,'no crossing')
}
