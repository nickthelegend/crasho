import type { Bookings } from './booking.ts';
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const contact = () => escape(process.env.CRASHO_CONTACT?.trim() || 'Setup required');
const layout = (
  title: string,
  body: string,
) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · CRASHO</title><style>
body{margin:0;background:#1b122b;color:#fff5dc;font:18px/1.55 system-ui}main{max-width:710px;margin:auto;padding:6vw}h1{font-size:clamp(36px,8vw,72px);line-height:1;margin:.4em 0}a,strong{color:#c6fc55}label{display:block;margin:14px 0}input,button,textarea{font:inherit;padding:.6em;border-radius:8px;border:0;max-width:95%}button{background:#c6fc55;font-weight:bold}small{display:block;margin:2em 0}textarea{width:100%}</style>
<main><strong>CRASHO / CREW NIGHTS</strong><h1>${title}</h1>${body}</main></html>`;
export function orderPage() {
  return layout(
    'Two dates. One rivalry.',
    `<h2>$79 proposed pilot · no charge today</h2>
<p>Bring 4–8 regulars for two five-minute PvP rooms a week apart. The CRASHO event operator schedules both dates, checks approved banner artwork and shares a recap with qualifying wallets and same-series returns. Free entry. No cash prizes.</p>
<p>One room per date. If fewer than four are ready, nobody qualifies, or two clients do not confirm placement, choose a replacement date or a refund of that date’s half. <a href="https://crasho.vercel.app/replay/117">Watch rehearsal 117 · four automated guests</a> for an example of the evidence. This is an interest form. No commercial booking or payment is created.</p>
<p>Organizer contact · <strong>${contact()}</strong></p><form><label>Crew name <input required maxlength="60" name="crew"></label>
<label>First date and time in your time zone <input required name="start" type="datetime-local"></label>
<label>Regular players <input required type="number" min="4" max="8" name="players" value="4"></label>
<button>Prepare nonbinding request</button></form>
<p>Copy this request for the operator who invited you. Nothing is sent automatically.</p><textarea readonly rows="6" aria-label="Request"></textarea>
<script>document.querySelector('form').onsubmit=e=>{e.preventDefault();const d=new FormData(e.target),a=new Date(d.get('start')),b=new Date(a);b.setTime(+a+604800000);document.querySelector('textarea').value='Request '+crypto.randomUUID()+' · I am interested in the $79 CRASHO two-date pilot for '+d.get('crew')+' with '+d.get('players')+' regulars. Requested dates '+a.toString()+' and '+b.toString()+'. Nonbinding, subject to operator confirmation and pilot approval.'}</script>`,
  );
}
export function recapPage(
  q: ReturnType<Bookings['recap']>,
  rows?: { seat: number; points: number; deliveries?: number; prize: number; qualified?: boolean }[],
  thefts?: { slot: number; thief: number; victim: number; creature: number; sig: string }[],
) {
  const steals = [...(thefts ?? [])].sort((a, b) => a.slot - b.slot);
  const first =
    steals.find((a) => steals.some((b) => b.slot > a.slot && a.thief === b.victim && a.victim === b.thief)) ??
    steals[0];
  const reply =
    first && steals.find((b) => b.slot > first.slot && first.thief === b.victim && first.victim === b.thief);
  const story = [first, reply]
    .filter(Boolean)
    .map(
      (a) =>
        `<a href="https://explorer.solana.com/tx/${encodeURIComponent(a.sig)}?cluster=custom&amp;customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app">Seat ${a.thief} stole #${a.creature} from seat ${a.victim} ↗</a>`,
    )
    .join(' · Revenge! ');
  const podium = rows
    ?.filter((r) => r.prize > 0)
    .sort((a, b) => b.prize - a.prize)
    .map((r, i) => '#' + (i + 1) + ' Seat ' + r.seat + ' · ' + r.points + ' pts · ' + r.prize + ' WEN')
    .join('<br>');
  const iso = (s: number) => new Date(s * 1000).toISOString().replace(/[-:]/g, '').replace('.000', '');
  const mate = q.mate,
    invite = 'https://crasho.vercel.app/?online=pvp&night=' + mate?.id;
  const other = mate
    ? `<p><a href="${escape(invite)}">Other date · ${new Date(mate.start * 1000).toUTCString()} · ${mate.status} ↗</a> · <a href="https://calendar.google.com/calendar/render?action=TEMPLATE&amp;text=CRASHO&amp;dates=${iso(mate.start)}/${iso(mate.start + 300)}&amp;details=${encodeURIComponent(invite)}">Add to calendar</a></p>`
    : '';
  const c = q.cohort;
  const tx = (label: string, s?: string) =>
    s
      ? `<p><a href="https://explorer.solana.com/tx/${encodeURIComponent(s)}?cluster=devnet">${label} ↗</a></p>`
      : '';
  return layout(
    'Rivalry night',
    `<strong>${q.rehearsal || q.headlessPlacements ? 'Automated rehearsal' : 'Devnet test'} · ${escape(q.sponsoredBy)}</strong>
${other}
${q.settled ? `<section id="card"><h2>Room ${q.room} · Final</h2><p>${story}</p><p>${podium || rows?.map((r) => 'Seat ' + r.seat + ' · ' + r.points + ' pts').join(' | ') || 'Results pending'}</p><small>Ties use deliveries, then ${q.escrow ? 'the opening VRF shuffle' : 'legacy seat order'}. Awards are in devnet WEN.</small></section><button id="copy">Copy scorecard</button>` : ''}
<p>${new Date(q.start * 1000).toUTCString()} · ${q.status}</p>
<p>Series ${q.series ?? 'legacy'}${q.renews ? ' · renewed from ' + escape(q.renews) : ''} · ${q.registered} RSVPs · ${q.checkIns} check-ins</p>
<p>${q.started ? `${q.kpis.joins} human seats · ${q.bots} bots` : q.status.startsWith('refund') ? 'Did not start' : q.status === 'bound' ? 'Room assigned · awaiting signed results' : q.ready + ' ready · ' + q.waitlist + ' waiting'}</p>
<p>${q.placements} signed placement reports (${q.headlessPlacements} headless) · ${q.kpis.qualified} qualifying wallets · ${q.awardsPaid ?? 0} prize credits</p>
<p>${q.kpis.returns} same-series returns · ${q.gameReturns} game-wide returns · ${q.pricePerReturnLamports === null ? 'No price per return yet' : q.pricePerReturnLamports / 1e9 + ' devnet SOL per same-series return'}</p>
<p>Organizer-confirmed participants · ${q.confirmed ?? 'unconfirmed'} · ${q.shares} scorecard copies · ${q.equips} pennants equipped · ${q.equippedReturns} equipped returners</p>
${mate ? `<p>First-night qualifiers · ${c.nightOne.length} · Both nights · ${c.returning.length} · New on night two · ${c.newQualifiers?.length ?? 'pending'} · Return rate · ${c.rate === null ? 'pending' : (100 * c.rate).toFixed(1) + '%'} · Package spend per return · ${c.packagePerReturn === null ? 'unavailable' : c.packagePerReturn / 1e9 + ' devnet SOL'}</p>` : ''}
${q.identicalCohort ? '<p>Same qualifying wallets on both dates. Review repeated results.</p>' : ''}
${q.credit ? '<p>Make-good · ' + q.credit + '</p>' : ''}
${q.review ? '<p>Reciprocal play flagged for review.</p>' : ''}
${tx('Booking payment', q.payment)}${tx('Settlement', q.settlement)}${tx('Escrow release', q.release)}${tx('Refund', q.refund)}
${q.settled ? `<a href="https://crasho.vercel.app/replay/${q.room}">Watch room ${q.room} ↗</a>` : ''}
<small>Devnet test only. Wallets can reset or belong to one person. A signed placement is a client report and cannot prove a human viewed the banner. Shared networks are allowed.</small><a href="/order">Draft a rematch</a>
<p>Organizer contact · ${contact()}</p>
${q.status === 'delivered' && (!mate || mate.status === 'delivered') ? '<button id="renew">Request another two dates · $79 proposal</button><p id="note">Optional, no charge. Send the reference to the organizer to confirm interest.</p>' : ''}
<script>
const post=async data=>{const r=await fetch('/booking',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,id:'${q.id}'})});if(!r.ok)throw Error();return r.json()};
document.querySelector('#renew')?.addEventListener('click',async e=>{const note=document.querySelector('#note');try{const a=await post({action:'interest'});note.textContent='Interest saved · '+a.ref+' · no charge or booking. Send this reference to the organizer.';e.target.disabled=true}catch{note.textContent='Unconfirmed. Retry or contact the organizer.'}});
document.querySelector('#copy')?.addEventListener('click',async e=>{try{await navigator.clipboard.writeText(document.querySelector('#card').innerText+' '+location.href);e.target.textContent='Copied';const token=localStorage.crashoShare||crypto.randomUUID();localStorage.crashoShare=token;post({action:'metric',kind:'share',token}).catch(()=>{})}catch{e.target.textContent='Select the scorecard and copy manually'}});
</script>`,
  );
}
