import type { Bookings } from './booking.ts';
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
<p>One room per date. If fewer than four are ready, nobody qualifies, or two clients do not confirm placement, choose a replacement date or a refund of that date’s half. <a href="https://crasho.vercel.app/replay/114">See a real Solo replay</a> for an example of the evidence. This is an interest form. No commercial booking or payment is created.</p>
<form><label>Crew name <input required maxlength="60" name="crew"></label>
<label>First date and time in your time zone <input required name="start" type="datetime-local"></label>
<label>Regular players <input required type="number" min="4" max="8" name="players" value="4"></label>
<button>Prepare nonbinding request</button></form>
<p>Copy this request for the operator who invited you. Nothing is sent automatically.</p><textarea readonly rows="6" aria-label="Request"></textarea>
<script>document.querySelector('form').onsubmit=e=>{e.preventDefault();const d=new FormData(e.target),a=new Date(d.get('start')),b=new Date(a);b.setDate(a.getDate()+7);document.querySelector('textarea').value='I am interested in the $79 CRASHO two-date pilot for '+d.get('crew')+' with '+d.get('players')+' regulars. Requested dates '+a.toString()+' and '+b.toString()+'. Nonbinding, subject to operator confirmation and pilot approval.'}</script>`,
  );
}
export function recapPage(q: ReturnType<Bookings['recap']>) {
  const tx = (label: string, s?: string) =>
    s
      ? `<p><a href="https://explorer.solana.com/tx/${encodeURIComponent(s)}?cluster=devnet">${label} ↗</a></p>`
      : '';
  return layout(
    'Rivalry night',
    `<p>${new Date(q.start * 1000).toUTCString()} · ${q.status}</p>
<p>Series ${q.series ?? 'legacy'} · ${q.registered} RSVPs · ${q.checkIns} check-ins</p>
<p>${q.started ? `${q.kpis.joins} human seats · ${q.bots} bots` : q.status.startsWith('refund') ? 'Did not start' : q.status === 'bound' ? 'Room assigned · awaiting signed results' : q.ready + ' ready · ' + q.waitlist + ' waiting'}</p>
<p>${q.placements} signed placement reports (${q.headlessPlacements} headless) · ${q.kpis.qualified} qualifying wallets · ${q.awardsPaid ?? 0} prize credits</p>
<p>${q.kpis.returns} same-series returns · ${q.gameReturns} game-wide returns · ${q.pricePerReturnLamports === null ? 'No price per return yet' : q.pricePerReturnLamports / 1e9 + ' devnet SOL per same-series return'}</p>
${q.credit ? '<p>Make-good · ' + q.credit + '</p>' : ''}
${q.review ? '<p>Reciprocal play flagged for review.</p>' : ''}
${tx('Booking payment', q.payment)}${tx('Settlement', q.settlement)}${tx('Refund', q.refund)}
${q.settled ? `<a href="https://crasho.vercel.app/replay/${q.room}">Watch room ${q.room} ↗</a>` : ''}
<small>Devnet test only. Wallets can reset or belong to one person. A signed placement is a client report and cannot prove a human viewed the banner. Shared networks are allowed.</small><a href="/order">Plan a rematch</a>`,
  );
}
