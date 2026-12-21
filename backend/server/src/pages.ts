import type { Bookings } from './booking.ts';
import { CATALOG } from '../../sdk/src/catalog.ts';

// The public pages wear the game's own card: its fonts, logo, creature art and
// colours, all served by the game's site.
const SITE = 'https://crasho.vercel.app';
const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const contact = () => escape(process.env.CRASHO_CONTACT?.trim() || 'Setup required');
const count = (n: number, one: string, many = one + 's') => n.toLocaleString('en-US') + ' ' + (n === 1 ? one : many);

// Lucide outlines, the icon set the game uses.
const icons = {
  users:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
  bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
  check:
    '<path d="m16 11 2 2 4-4"/><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',
  trophy:
    '<path d="M10 14.66v1.626a2 2 0 0 1-.976 1.696A5 5 0 0 0 7 21.978"/><path d="M14 14.66v1.626a2 2 0 0 0 .976 1.696A5 5 0 0 1 17 21.978"/><path d="M18 9h1.5a1 1 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6 9H4.5a1 1 0 0 1 0-5H6"/>',
  wallet:
    '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  badge:
    '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/>',
  unlock:
    '<circle cx="12" cy="16" r="1"/><rect width="18" height="12" x="3" y="10" rx="2"/><path d="M7 10V7a5 5 0 0 1 9.33-2.5"/>',
  back: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
  date: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/>',
  out: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  more: '<path d="m6 9 6 6 6-6"/>',
  clock: '<path d="M12 6v6h4"/><circle cx="12" cy="12" r="10"/>',
};
const icon = (k: keyof typeof icons) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]}</svg>`;

// The runner each seat wears in the room (game/src/render/runner.ts).
const coats = ['32bfff', 'ff7428', '32dcbb', 'a727ed', '4169df', '29303c', 'ffe32d', 'f51e35'];
const skins = ['ffac73', '9b5529', 'ffc59a', 'e88953'];
const hats = ['ffe32d', 'd22017', '299e7e', '9222ab', 'ffe8c2', '32bfff', 'f51e35', 'ff74b4'];
const runner = (seat: number) => {
  const i = seat & 7;
  return `<svg class="runner" viewBox="0 0 56 52" stroke="#241833" stroke-width="2.4" aria-hidden="true"><path fill="#${coats[i]}" d="M6 52Q7 38 28 38T50 52"/><circle fill="#${skins[i % 4]}" cx="28" cy="25" r="19"/><path fill="#${hats[i]}" d="M8 19Q9 2 28 2T48 19Z"/><path fill="#${hats[i]}" d="M6 17Q28 12 50 17L52 21Q28 18 5 21Z"/><g fill="#fff"><ellipse cx="21" cy="27" rx="5" ry="6"/><ellipse cx="35" cy="27" rx="5" ry="6"/></g><path stroke-width="5" stroke-linecap="round" d="M22 26v3m12-3v3"/><path fill="#fff" d="M21 35q7 3 14 0q-6 11-14 0Z"/></svg>`;
};
const nameOf = (id: number) => CATALOG.creatures.find((c) => c.id === id)?.name ?? 'Creature #' + id;
/** The site names every portrait after its creature: creature-25-taotally-sure-parrot.webp */
export const artOf = (id: number) =>
  '/art/creature-' +
  String(id).padStart(2, '0') +
  '-' +
  nameOf(id)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') +
  '.webp';
const creature = (id: number) =>
  `<img class="toy" src="${SITE}${artOf(id)}" alt="${escape(nameOf(id))}" onerror="this.remove()">`;

const css = `
@font-face{font-family:'Lilita One';font-weight:400;font-display:swap;src:url(${SITE}/assets/lilita-one-latin-400-normal-87r-Z-Re.woff2) format('woff2')}
@font-face{font-family:Nunito;font-weight:900;font-display:swap;src:url(${SITE}/assets/nunito-latin-900-normal-BVB1fGs6.woff2) format('woff2')}
:root{--ink:#241833;--paper:#fff5dc;--soft:#5b4168;--heavy:'Lilita One','Arial Rounded MT Bold',sans-serif;font:900 clamp(16px,min(1.111vw,1.976vh),24px)/1.35 Nunito,sans-serif;color:var(--ink);font-variant-numeric:tabular-nums}
*{box-sizing:border-box}
html{background:#32116b}
body{margin:0;padding:1.3rem 1.5rem}
body::before,body::after{content:'';position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(ellipse at 50% 39%,#fc8e57,#882cd2 48%,#32116b 90%)}
body::after{background:repeating-conic-gradient(at 50% 43%,#ffecad36 0deg 7deg,transparent 8deg 15deg);-webkit-mask-image:radial-gradient(ellipse,#000,transparent 74%);mask-image:radial-gradient(ellipse,#000,transparent 74%)}
h1,h2,h3,p,ul,ol,dl,dd{margin:0;padding:0}ul,ol{list-style:none}
h1,h2,h3{font-family:var(--heavy);font-weight:400;line-height:1.08}
a{color:#6527ab}
svg{width:1.3em;height:1.3em;flex:none}
main{width:min(100%,78rem);margin:auto;background:var(--paper);border:4px solid var(--ink);border-radius:1.9rem;box-shadow:inset 0 4px #fff,0 .5rem var(--ink),0 2rem 5rem #20093988;overflow:clip}
header{display:flex;align-items:center;gap:1.25rem;padding:.45rem 1.5rem .5rem;color:#fff;background:linear-gradient(#a663eb,#6328af);border-bottom:3px solid var(--ink)}
.logo{flex:none;display:block;width:9rem;height:5.1rem}
.logo img{display:block;width:100%;height:100%;object-fit:cover}
h1{font-size:2.7rem;text-shadow:0 .14rem #411777}
header p{font:400 1.45rem/1.15 var(--heavy);color:#e9d9ff;margin-top:.15rem}
.chips{margin-left:auto;display:flex;flex-wrap:wrap;gap:.5rem;justify-content:flex-end}
.chips li{padding:.32rem .85rem;border:2px solid var(--ink);border-radius:2rem;background:var(--paper);color:var(--ink);white-space:nowrap}
.chips .lime,.tag{background:#baff45}
.chips .amber{background:#ffe06b}
.body{display:grid;grid-template-columns:minmax(0,1fr);gap:.95rem;padding:1rem 1.5rem 1.3rem}
h2{font-size:1.45rem}
.final{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.12fr);gap:1.5rem;align-items:stretch}
.podium{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.6rem;align-items:end;text-align:center}
.podium li{display:grid;grid-template-columns:minmax(0,1fr);justify-items:center}
.podium .runner{width:4.9rem;height:4.5rem;margin-bottom:-2px}
.podium b{font:400 1.35rem/1.1 var(--heavy)}
.podium small{font-size:1.02rem;color:var(--soft)}
.block{width:100%;margin-top:.4rem;display:grid;align-content:center;justify-items:center;gap:.35rem;padding:.4rem;border:3px solid var(--ink);border-radius:1rem 1rem .5rem .5rem;font:400 2.5rem/1 var(--heavy);background:linear-gradient(#f6f8ff,#b5c3dc);box-shadow:inset 0 3px #fff,inset 0 -5px #7f8fb088;height:5.7rem}
.first .block{height:7.2rem;font-size:3.3rem;background:linear-gradient(#fff47d,#ffbc16);box-shadow:inset 0 3px #fffbc7,inset 0 -5px #ed8c18}
.third .block{height:4.8rem;font-size:2.1rem;background:linear-gradient(#ffd3a6,#e08c55);box-shadow:inset 0 3px #ffe9d2,inset 0 -5px #a9592f88}
.tag i{font-style:normal}
.tag{display:inline-flex;align-items:center;gap:.3rem;padding:.2rem .7rem;border:2px solid var(--ink);border-radius:2rem;font:900 1.02rem/1.2 Nunito,sans-serif;white-space:nowrap}
.tag.wait{background:#ffe06b}
.note{margin-top:.55rem;color:var(--soft);font-size:.92rem;line-height:1.3;text-align:center;text-wrap:balance}
.story{display:grid;grid-auto-rows:1fr;gap:1.1rem;position:relative}
.steal{display:flex;align-items:center;gap:1rem;padding:.4rem 1.1rem;color:inherit;text-decoration:none;border:3px solid #c594e3;border-radius:1.3rem;background:linear-gradient(#fff6ff,#eed0ff);box-shadow:0 .22rem #9a5fc066,inset 0 2px #fff}
.steal+.steal{background:linear-gradient(#fff3f8,#ffc9e2);border-color:#f08dbd}
.steal .toy{width:6.8rem;height:6.8rem;object-fit:contain;filter:drop-shadow(0 .25rem 0 #22083b3d)}
.steal>span{flex:1;min-width:0;display:grid;gap:.15rem}
.steal small{display:flex;align-items:center;flex-wrap:wrap;gap:.35rem;font-size:1.12rem;color:var(--soft)}
.steal .runner{width:2rem;height:1.9rem}
.steal strong{font:400 1.75rem/1.05 var(--heavy)}
.steal em{font-style:normal;color:#6527ab;display:inline-flex;align-items:center;gap:.2rem;margin-left:auto}
.steal small:last-child{justify-content:space-between}
.revenge{position:absolute;z-index:1;top:50%;left:50%;translate:-50% -50%;rotate:-4deg;padding:.25rem 1.1rem .32rem;border:3px solid var(--ink);border-radius:.9rem;background:linear-gradient(#ff7a68,#f51e35);color:#fff;font:400 1.5rem/1.1 var(--heavy);text-shadow:0 2px #7c1532;box-shadow:0 .2rem var(--ink)}
.panel{display:flex;align-items:center;gap:1.25rem;padding:1rem 1.4rem;border:2px solid #e2b879;border-radius:1.3rem;background:linear-gradient(#fffdf2,#ffe5b2);box-shadow:0 .2rem #c3845166,inset 0 2px #fff}
.panel .toy{width:8rem;height:8rem;object-fit:contain}
.panel strong{display:block;font:400 2rem/1.1 var(--heavy)}
.tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.8rem}
.tiles li,.receipt{display:flex;align-items:center;gap:.8rem;padding:.5rem .9rem;border:2px solid #e2b879;border-radius:1.15rem;background:linear-gradient(#fffdf2,#ffe5b2);box-shadow:0 .2rem #c3845166,inset 0 2px #fff}
.dot{flex:none;display:grid;place-items:center;width:2.9rem;height:2.9rem;border-radius:50%;background:#7bd8ff;color:#382454;font-size:1.3rem;box-shadow:inset 0 4px #fff5,inset 0 -5px #31144233}
.orange{background:#ffb85d}.green{background:#a7ed55}.violet{background:#c59bff}.gold{background:#ffd75c}.pink{background:#ff9ccc}
.tiles b{display:block;font:400 2rem/1 var(--heavy)}
.tiles span{color:var(--soft)}
.receipts{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:.8rem;margin-top:.45rem}
.receipt{color:inherit;text-decoration:none;height:100%}
.receipt:hover,.steal:hover{filter:brightness(1.03)}
.receipt>span{flex:1;min-width:0}
.receipt b{display:block;font:400 1.25rem/1.1 var(--heavy)}
.receipt small{display:block;color:var(--soft);font-size:.95rem}
.receipt code{font:700 .9rem ui-monospace,monospace;color:#6527ab;display:grid;justify-items:end;gap:.15rem}
.actions{display:flex;flex-wrap:wrap;align-items:center;gap:.8rem}
.actions p{flex:1 1 20rem;color:var(--soft)}
.button,button{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;min-height:3.2rem;padding:.4rem 1.4rem;border:3px solid var(--ink);border-radius:1rem;color:var(--ink);background:linear-gradient(#fffef3,#ffebc2);box-shadow:inset 0 3px #ffffffa1,inset 0 -4px #ceac7b78,0 .25rem #211735;font:400 1.25rem/1.1 var(--heavy);text-decoration:none;cursor:pointer}
.button:hover,button:enabled:hover{filter:brightness(1.05)}
button:disabled{opacity:.55;cursor:default}
.lime-b{background:linear-gradient(#d4ff5c,#90ec17);box-shadow:inset 0 3px #edffaf,inset 0 -4px #60b817,0 .25rem #211735}
.gold-b{background:linear-gradient(#fff47d,#ffbc16);box-shadow:inset 0 3px #fffbc7,inset 0 -4px #ed8c18,0 .25rem #211735}
:focus-visible{outline:3px solid #fff987;outline-offset:2px;box-shadow:0 0 0 3px var(--ink),0 0 0 7px var(--ink)}
.warn{padding:.7rem 1rem;border-radius:.9rem;background:#ffe9a3;color:#5c3a00}
details{border:2px solid #e2c795;border-radius:1.15rem;background:#fffaf0}
summary{display:flex;align-items:center;gap:.6rem;min-height:3.1rem;padding:.4rem 1.1rem;cursor:pointer;font:400 1.25rem/1.1 var(--heavy);list-style:none;border-radius:1rem}
summary::-webkit-details-marker{display:none}
summary svg{margin-left:auto;transition:rotate .15s}
details[open] summary svg{rotate:180deg}
details dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 2.2rem;padding:0 1.1rem 1rem}
dl>div{display:flex;justify-content:space-between;gap:1rem;padding:.5rem 0;border-top:1px solid #e3cdac}
dt{color:var(--soft)}dd{text-align:right;overflow-wrap:anywhere}
footer{width:min(100%,78rem);margin:1.6rem auto 0;color:#fff5dc;font-size:.95rem;display:grid;gap:.4rem;text-shadow:0 1px 3px #1b0b38}
footer a{color:#d4ff5c}
.steps{display:grid;gap:.8rem;align-content:start}
.steps .receipt{align-items:flex-start;height:auto}
.steps small{font-size:1.02rem;margin-top:.2rem}
.pair{display:flex;gap:.4rem}.pair .toy{width:4.6rem;height:4.6rem;object-fit:contain}
.form{display:grid;grid-template-columns:minmax(0,1fr);gap:.85rem;align-content:start;padding:1.2rem 1.4rem 1.4rem;border:3px solid #c594e3;border-radius:1.3rem;background:linear-gradient(#fff6ff,#f1d6ff)}
label{display:grid;grid-template-columns:minmax(0,1fr);gap:.3rem}
input,textarea{width:100%;min-width:0;min-height:3.1rem;padding:.55rem .9rem;border:3px solid var(--ink);border-radius:.95rem;background:#fff;color:var(--ink);font:900 1.1rem/1.4 Nunito,sans-serif}
[hidden]{display:none!important}
@media(max-width:1000px){
h1{font-size:2.1rem}header>div{flex:none}
.story{gap:1.9rem}.receipts{grid-template-columns:minmax(0,1fr)}.tiles li{padding:.5rem .6rem;gap:.55rem}.tiles span{font-size:.92rem}
.podium .tag{font-size:.88rem;padding:.18rem .55rem}.podium .tag:not(.wait) i{display:none}
}
@media(max-width:820px){
:root{font-size:16px}
body{padding:.7rem .7rem 1.4rem}
header{flex-wrap:wrap;gap:.3rem .8rem;padding:.6rem 1rem .8rem}
.logo{width:6.4rem;height:3.7rem}
h1{font-size:1.65rem}header p{font-size:1.12rem}
header>div{flex:1;min-width:0}
.chips{margin:0;width:100%;justify-content:flex-start;gap:.4rem;font-size:.86rem}.chips li{padding:.22rem .65rem}
.body{padding:1rem .8rem 1.1rem;gap:1.1rem}
.final{grid-template-columns:minmax(0,1fr);gap:1.2rem}
.podium{gap:.4rem}.podium .runner{width:4.4rem;height:4.1rem}.block{height:5.5rem}.third .block{height:4.8rem}
.steal{padding:.5rem .7rem;gap:.7rem}.steal .toy{width:5.6rem;height:5.6rem}
.steal strong{font-size:1.3rem}.steal small{font-size:1rem}.steal .runner{width:1.6rem;height:1.5rem}
.revenge{font-size:1.2rem}
.tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:.6rem}.tiles li{padding:.55rem .6rem;gap:.55rem}
.dot{width:2.6rem;height:2.6rem;font-size:1.1rem}.tiles b{font-size:1.6rem}.tiles span{font-size:.92rem}
.receipts{grid-template-columns:minmax(0,1fr)}
.actions>*{flex:1 1 100%}
details dl{grid-template-columns:minmax(0,1fr)}
.panel{padding:.9rem;gap:.8rem}.panel .toy{width:5rem;height:5rem}.panel strong{font-size:1.4rem}
}`;

const layout = (title: string, sub: string, chips: [string, string?][], body: string, foot: string, script = '') =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#2a0d42"><title>${title} · CRASHO</title><meta property="og:title" content="${title} · CRASHO"><meta property="og:description" content="${sub}"><meta property="og:image" content="${SITE}/brand/icon-512.png"><link rel="icon" href="${SITE}/brand/favicon-32.png"><style>${css}</style></head><body><main><header><a class="logo" href="${SITE}"><img src="${SITE}/brand/logo.webp" alt="CRASHO"></a><div><h1>${title}</h1><p>${sub}</p></div><ul class="chips">${chips
    .map(([text, tone]) => `<li${tone ? ` class="${tone}"` : ''}>${text}</li>`)
    .join('')}</ul></header><div class="body">${body}</div></main><footer>${foot}</footer>${script && `<script>${script}</script>`}</body></html>`;

const step = (k: keyof typeof icons, tone: string, title: string, text: string) =>
  `<li class="receipt"><i class="dot ${tone}">${icon(k)}</i><span><b>${title}</b><small>${text}</small></span></li>`;

export function orderPage() {
  return layout(
    'Two dates. One rivalry.',
    'Book your crew a rematch',
    [['$79 proposed pilot', 'lime'], ['No charge today'], ['Interest form only', 'amber']],
    `<div class="final"><ul class="steps">
${step('users', '', '4 to 8 regulars', 'Two five-minute PvP rooms, a week apart. One room per date.')}
${step('date', 'violet', 'We run both nights', 'The CRASHO event operator schedules both dates, checks approved banner artwork and shares a recap with qualifying wallets and same-series returns.')}
${step('back', 'orange', 'New date or refund', 'Fewer than four ready, nobody qualifies, or two clients do not confirm placement? Choose a replacement date or a refund of that date’s half.')}
${step('trophy', 'gold', 'Free entry', 'No cash prizes.')}
<li><a class="receipt" href="${SITE}/replay/117"><i class="dot green">${icon('play')}</i><span><b>Watch rehearsal 117</b><small>Four automated guests. An example of the evidence.</small></span>${icon('out')}</a></li>
</ul>
<form class="form"><div class="pair">${creature(1)}${creature(2)}</div><h2>Tell us about your crew</h2>
<label>Crew name <input required maxlength="60" name="crew" autocomplete="off"></label>
<label>First date and time in your time zone <input required name="start" type="datetime-local"></label>
<label>Regular players <input required type="number" min="4" max="8" name="players" value="4"></label>
<button class="lime-b">Prepare nonbinding request</button>
<div id="out" hidden><label>Your request <textarea readonly rows="6" aria-label="Request"></textarea></label></div>
<p>Copy this request for the operator who invited you. Nothing is sent automatically.</p></form></div>`,
    `<p>This is an interest form. No commercial booking or payment is created.</p><p>Organizer contact · ${contact()}</p>`,
    `document.querySelector('form').onsubmit=e=>{e.preventDefault();const d=new FormData(e.target),a=new Date(d.get('start')),b=new Date(a);b.setTime(+a+604800000);const t=document.querySelector('textarea');t.value='Request '+crypto.randomUUID()+' · I am interested in the $79 CRASHO two-date pilot for '+d.get('crew')+' with '+d.get('players')+' regulars. Requested dates '+a.toString()+' and '+b.toString()+'. Nonbinding, subject to operator confirmation and pilot approval.';document.querySelector('#out').hidden=false;t.focus();t.select()}`,
  );
}
export function recapPage(
  q: ReturnType<Bookings['recap']>,
  rows?: {
    seat: number;
    points: number;
    deliveries?: number;
    prize: number;
    qualified?: boolean;
    paid?: boolean;
  }[],
  thefts?: { slot: number; thief: number; victim: number; creature: number; sig: string }[],
) {
  const steals = [...(thefts ?? [])].sort((a, b) => a.slot - b.slot);
  const first =
    steals.find((a) => steals.some((b) => b.slot > a.slot && a.thief === b.victim && a.victim === b.thief)) ??
    steals[0];
  const reply =
    first && steals.find((b) => b.slot > first.slot && first.thief === b.victim && first.victim === b.thief);
  const told = [first, reply].filter(Boolean);
  // Only people are in the result rows. Every other seat was a bot.
  const who = (seat: number) =>
    'Seat ' + seat + (rows?.length && !rows.some((r) => r.seat === seat) ? ' (bot)' : '');
  const story = told
    .map(
      (a) =>
        `<a class="steal" target="_blank" rel="noopener" href="https://explorer.solana.com/tx/${encodeURIComponent(a.sig)}?cluster=custom&amp;customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app">${creature(a.creature)}<span><small>${runner(a.thief)}${who(a.thief)} stole</small><strong>${escape(nameOf(a.creature))}</strong><small><span>from ${who(a.victim)}</span><em>Rollup tx ${icon('out')}</em></small></span></a>`,
    )
    .join('');
  const winners = rows?.filter((r) => r.prize > 0).sort((a, b) => b.prize - a.prize) ?? [];
  const top = (winners.length ? winners : (rows ?? [])).slice(0, 3);
  const podium = [1, 0, 2]
    .filter((i) => top[i])
    .map((i) => {
      const r = top[i];
      const prize = !r.prize
        ? 'No WEN'
        : r.prize + ' WEN' + (r.paid === undefined ? '' : `<i>${r.paid ? 'paid' : 'pending'}</i>`);
      return `<li class="${['first', 'second', 'third'][i]}">${runner(r.seat)}<b>Seat ${r.seat}</b><small>${r.points.toLocaleString('en-US')} pts</small><div class="block">${i + 1}<span class="tag${r.prize && r.paid !== false ? '' : ' wait'}">${prize}</span></div></li>`;
    })
    .join('');
  const prizes = winners.length;
  const paid = rows?.some((r) => r.paid !== undefined)
    ? winners.filter((r) => r.paid).length
    : (q.awardsPaid ?? 0);
  const rehearsal = q.rehearsal || q.headlessPlacements ? 'Automated rehearsal' : 'Devnet test';
  const ties = `Ties use deliveries, then ${q.escrow ? 'the opening VRF shuffle' : 'legacy seat order'}. Awards are in devnet WEN.`;
  const scorecard = [
    `CRASHO rivalry night · Room ${q.room} · Final`,
    ...top.map(
      (r, i) => `#${i + 1} Seat ${r.seat} · ${r.points} pts${r.prize ? ' · ' + r.prize + ' WEN' : ''}`,
    ),
    told
      .map((a) => `${who(a.thief)} stole ${nameOf(a.creature)} from ${who(a.victim)}`)
      .join(' · Revenge! '),
    `${rehearsal} · Awards are in devnet WEN`,
  ].filter(Boolean);
  const seats = q.started
    ? `${count(q.kpis.joins, 'human seat')} · ${count(q.bots ?? 0, 'bot')}`
    : q.status.startsWith('refund')
      ? 'Did not start'
      : q.status === 'bound'
        ? 'Room assigned · awaiting signed results'
        : q.ready + ' ready · ' + q.waitlist + ' waiting';
  const iso = (s: number) => new Date(s * 1000).toISOString().replace(/[-:]/g, '').replace('.000', '');
  const when = (s: number) => new Date(s * 1000).toUTCString();
  const mate = q.mate,
    invite = SITE + '/?online=pvp&night=' + mate?.id;
  const other = mate
    ? `<div class="receipts"><a class="receipt" href="${escape(invite)}"><i class="dot violet">${icon('date')}</i><span><b>Other date · ${mate.status}</b><small>${when(mate.start)}</small></span>${icon('out')}</a><a class="receipt" href="https://calendar.google.com/calendar/render?action=TEMPLATE&amp;text=CRASHO&amp;dates=${iso(mate.start)}/${iso(mate.start + 300)}&amp;details=${encodeURIComponent(invite)}"><i class="dot">${icon('clock')}</i><span><b>Add to calendar</b><small>Five minutes, live</small></span>${icon('out')}</a></div>`
    : '';
  const tile = (k: keyof typeof icons, tone: string, n: number | string, label: string) =>
    `<li><i class="dot ${tone}">${icon(k)}</i><div><b>${n}</b><span>${label}</span></div></li>`;
  const tiles = q.started
    ? tile('users', '', q.kpis.joins, 'Players') +
      tile('bot', 'violet', q.bots ?? 0, 'Bots') +
      tile('check', 'green', q.checkIns, 'Check-ins') +
      tile('trophy', 'gold', prizes ? paid + ' of ' + prizes : paid, 'Prizes paid')
    : tile('users', '', q.registered, 'RSVPs') +
      tile('check', 'green', q.ready, 'Ready') +
      tile('clock', 'orange', q.waitlist, 'Waiting') +
      tile('date', 'violet', q.checkIns, 'Check-ins');
  const tx = (label: string, k: keyof typeof icons, tone: string, text: string, s?: string) =>
    s
      ? `<li><a class="receipt" target="_blank" rel="noopener" href="https://explorer.solana.com/tx/${encodeURIComponent(s)}?cluster=devnet"><i class="dot ${tone}">${icon(k)}</i><span><b>${label}</b><small>${text}</small></span><code>${icon('out')}${escape(s.slice(0, 4) + '…' + s.slice(-4))}</code></a></li>`
      : '';
  const receipts =
    tx(
      'Booking payment',
      'wallet',
      '',
      q.price / 1e9 + ' devnet SOL ' + (q.escrow ? 'to escrow' : 'for this date'),
      q.payment,
    ) +
    tx('Settlement', 'badge', 'green', 'Final scores on Solana', q.settlement) +
    tx('Escrow release', 'unlock', 'gold', 'Paid to the treasury', q.release) +
    tx('Refund', 'back', 'pink', 'Back to the sponsor', q.refund);
  const c = q.cohort;
  const fact = (name: string, value: string | number) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
  const facts =
    fact('Date', when(q.start)) +
    fact('Status', q.status) +
    fact('Series', q.series ?? 'legacy') +
    (q.renews ? fact('Renewed from', escape(q.renews)) : '') +
    fact('RSVPs', q.registered) +
    fact('Check-ins', q.checkIns) +
    fact('Seats', seats) +
    (rows?.length ? fact('Final points', rows.map((r) => `Seat ${r.seat}: ${r.points}`).join(' · ')) : '') +
    fact('Signed placement reports', `${q.placements} (${q.headlessPlacements} headless)`) +
    fact('Qualifying wallets', q.kpis.qualified) +
    fact('Prizes paid', paid) +
    fact('Same-series returns', q.kpis.returns) +
    fact('Game-wide returns', q.gameReturns) +
    fact(
      'Price per same-series return',
      q.pricePerReturnLamports === null ? 'None yet' : q.pricePerReturnLamports / 1e9 + ' devnet SOL',
    ) +
    fact('Organizer-confirmed participants', q.confirmed ?? 'unconfirmed') +
    fact('Scorecard copies', q.shares) +
    fact('Pennants equipped', q.equips) +
    fact('Equipped returners', q.equippedReturns) +
    (mate
      ? fact('First-night qualifiers', c.nightOne.length) +
        fact('Both nights', c.returning.length) +
        fact('New on night two', c.newQualifiers?.length ?? 'pending') +
        fact('Return rate', c.rate === null ? 'pending' : (100 * c.rate).toFixed(1) + '%') +
        fact(
          'Package spend per return',
          c.packagePerReturn === null ? 'unavailable' : c.packagePerReturn / 1e9 + ' devnet SOL',
        )
      : '') +
    (q.credit ? fact('Make-good', q.credit) : '');
  return layout(
    'Rivalry night',
    q.settled ? `Room ${q.room} · Final` : when(q.start),
    [[rehearsal, 'lime'], [escape(q.sponsoredBy)], ['Devnet test only', 'amber']],
    `${
      q.settled
        ? `<section id="card" class="final" aria-label="Scorecard" data-text="${escape(scorecard.join('\n')).replaceAll('\n', '&#10;')}"><div><ol class="podium">${podium}</ol><p class="note">${podium ? ties : 'Results pending. ' + ties}</p></div>${
            story
              ? `<div class="story">${story}${reply ? '<span class="revenge">Revenge!</span>' : ''}</div>`
              : `<div class="panel">${creature(q.banner + 1)}<div><strong>No steals indexed</strong><p>Room ${q.room} has no steal receipts to show.</p></div></div>`
          }</section>`
        : `<section class="panel">${creature(q.banner + 1)}<div><strong>${seats}</strong><p>Status · ${q.status}</p></div></section>`
    }
<ul class="tiles">${tiles}</ul>
${q.identicalCohort ? '<p class="warn">Same qualifying wallets on both dates. Review repeated results.</p>' : ''}${q.review ? '<p class="warn">Reciprocal play flagged for review.</p>' : ''}
${receipts ? `<section><h2>${q.escrow ? 'Escrow receipts' : 'Receipts'}</h2><ol class="receipts">${receipts}</ol></section>` : ''}
${other}
<div class="actions">${q.settled ? `<button id="copy" class="lime-b">${icon('copy')}<span>Copy scorecard</span></button><a class="button gold-b" href="${SITE}/replay/${q.room}">${icon('play')}Watch room ${q.room}</a>` : ''}<a class="button" href="/order">Draft a rematch</a></div>
<details><summary>Details${icon('more')}</summary><dl>${facts}</dl></details>
${q.status === 'delivered' && (!mate || mate.status === 'delivered') ? '<div class="actions"><button id="renew">Request another two dates · $79 proposal</button><p id="note" role="status">Optional, no charge. Send the reference to the organizer to confirm interest.</p></div>' : ''}`,
    `<p>Devnet test only. Wallets can reset or belong to one person. A signed placement is a client report and cannot prove a human viewed the banner. Shared networks are allowed.</p><p>Organizer contact · ${contact()}</p>`,
    `
const post=async data=>{const r=await fetch('/booking',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,id:'${q.id}'})});if(!r.ok)throw Error();return r.json()};
const renew=document.querySelector('#renew'),copy=document.querySelector('#copy');
renew?.addEventListener('click',async()=>{const note=document.querySelector('#note');try{const a=await post({action:'interest'});note.textContent='Interest saved · '+a.ref+' · no charge or booking. Send this reference to the organizer.';renew.disabled=true}catch{note.textContent='Unconfirmed. Retry or contact the organizer.'}});
copy?.addEventListener('click',async()=>{const label=copy.querySelector('span');try{await navigator.clipboard.writeText(document.querySelector('#card').dataset.text+'\\n'+location.href);label.textContent='Copied';const token=localStorage.crashoShare||crypto.randomUUID();localStorage.crashoShare=token;post({action:'metric',kind:'share',token}).catch(()=>{})}catch{label.textContent='Select the scorecard and copy manually'}});
`,
  );
}
