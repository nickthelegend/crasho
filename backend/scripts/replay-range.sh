#!/usr/bin/env bash
# Read-only archive regression. Optional arguments select individual rooms.
set -eu
cd "$(dirname "$0")/../../game"
export CRASHO_SERVER="${CRASHO_SERVER:-https://crasho.201-18-198-162.sslip.io}"
node --import tsx --input-type=module - "$@" <<'JS'
import assert from 'node:assert/strict';
import {indexed, fullHistory, baseReceipts} from './src/replay/history.ts';
import {verifyAwards} from './src/replay/awards.ts';
import historical from '../backend/server/src/historical.json' with {type:'json'};
const ids=process.argv.length>2?process.argv.slice(2).map(Number):Array.from({length:29},(_,i)=>91+i);
for(const id of ids) try {
  assert(Number.isSafeInteger(id) && id>=0);
  if(id>=96 && id<=106){
    const links=await baseReceipts(id);
    assert(links.some(l=>l.label==='Solana close receipt') && !links.some(l=>/settlement/i.test(l.label)));
    console.log(JSON.stringify({id,status:'closed without settlement'}));
    continue;
  }
  const index=historical[id]??(await fetch(process.env.CRASHO_SERVER+'/proof/'+id,{signal:AbortSignal.timeout(10000)})
    .then(r=>r.json()).catch(()=>({}))).index;
  const a=index && process.env.FULL_HISTORY!=='1'?await indexed(id,index):await fullHistory(id);
  const week=a.links.find(l=>l.week!==undefined)?.week;
  const diffs=a.checks.filter(c=>!c.ok).length;
  assert.equal(diffs,0);
  assert(a.result && a.owners.length);
  let awards;
  if(a.version>=3){
    assert(week!==undefined,'Missing Week');
    awards=(await verifyAwards(id,a.result,week,a.owners)).map(({seat,units,paid,ranked})=>({seat,units,paid,ranked}));
  }
  console.log(JSON.stringify({id,version:a.version,owners:a.owners.length,checks:a.checks.length,differences:diffs,
    winner:a.result.winner,awards}));
} catch(e) {
  console.error(id,e.message);
  process.exitCode=1;
}
JS
