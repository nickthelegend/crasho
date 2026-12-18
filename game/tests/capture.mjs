import {addresses} from '../src/market/accounts.ts'
import {appendFileSync} from 'node:fs'
const endpoint='https://devnet-tee.magicblock.app'
async function capture(){
 try{
 const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'getMultipleAccounts',params:[Object.values(addresses),{encoding:'base64'}]}),signal:AbortSignal.timeout(900)})
 const {result}=await r.json();const now=Date.now()
 appendFileSync('/private/tmp/crasho-prices.ndjson',JSON.stringify([now,result.context.slot,...result.value.map(v=>v?.data[0])])+'\n')
 }catch{}
}
setInterval(capture,1000);setTimeout(()=>process.exit(),1200000)
