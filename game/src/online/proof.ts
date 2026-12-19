import { mountSheet } from './sheet'
import { PROGRAM_ID, WAVE, weekOf } from '@crasho/sdk'
import { icon } from '../ui/icons'
import type { Game } from './match'
import { address, short, escape } from './network'

const txLink = (sig: string, rollup?: string) =>
  '<a href="https://explorer.solana.com/tx/' +
  encodeURIComponent(sig) +
  (rollup
    ? '?cluster=custom&amp;customUrl=' + encodeURIComponent(rollup.split('?')[0])
    : '?cluster=devnet') +
  '" title="' +
  sig +
  '" target="_blank" rel="noopener noreferrer">' +
  short(sig) +
  ' ↗</a>'
export function seal(g: Game, compact = false) {
  if (g.attestation === undefined) return 'Checking TEE…'
  if (!g.attestation) return '<strong class="tee-warning">⚠ TEE or room delegation unverified</strong>'
  return compact ? 'TEE attested' : 'Street sealed in TEE · attested'
}
export function proof(g: Game) {
  const r = g.r,
    url = g.m.erUrl.split('?')[0]
  return (
    '<details id="proof"><summary>' +
    icon('ShieldCheck', 19) +
    ' Proof</summary><div class="net-proof"><b>Solana devnet · Seat ' +
    g.seat +
    '</b>' +
    [
      '<span id="tee-check">' + seal(g) + '</span>',
      'Program ' + address(PROGRAM_ID),
      'Room #' + r.id + ' ' + address(g.key),
      'Home ' + address(g.base.key),
      'Position <span id="coords"></span>',
      'Wave <span id="proof-wave"></span>',
      'Avatar · ER only ' + escape(short(String(g.me.key))),
      'Owner ' + address(g.me.authority),
      'Session ' + address(g.access.session.token),
      'Sponsor tx ' + txLink(g.access.signature),
      'VRF seed <span id="net-seed"></span>',
      'Seat resyncs <span id="net-syncs"></span>',
      'Reseeds <span id="net-reseed"></span> · Ticks <span id="net-ticks"></span>',
      escape(url),
      '<div id="built-magic">Loading room receipts…</div>',
      '<b>MagicBlock rollup transactions</b>',
      '<div id="net-txs"></div>',
    ]
      .map((a) => '<div>' + a + '</div>')
      .join('') +
    '</div></details>'
  )
}
export function updateProof(g: Game, fill: (id: string, html: string) => void) {
  const panel = document.querySelector<HTMLDetailsElement>('#proof')
  const node = document.getElementById('built-magic')
  if (panel && node) {
    const load = () => {
      if (panel.open) mountSheet(node, g.r.id, !!g.over, weekOf(g.r.endsAt))
    }
    panel.ontoggle = load
    load()
  }
  fill(
    'tee-check',
    seal(g) +
      (g.attestation
        ? '<br>Intel TDX quote and fresh challenge verified · ' +
          "<span style='overflow-wrap:anywhere'>" +
          escape(g.attestation) +
          '</span>'
        : ''),
  )
  fill('net-seed', Buffer.from(g.r.seed).toString('hex').slice(0, 8))
  fill('net-reseed', String(g.r.reseeds))
  fill('coords', [g.me.x, g.me.z, g.me.level].join(','))
  fill('proof-wave', WAVE.names[g.r.crashKind])
  fill('net-syncs', String(g.resyncs))
  fill('net-ticks', String(g.r.ticks))
  fill(
    'net-txs',
    g.sigs.map((s) => '<div>' + s.name + ' ' + txLink(s.sig, g.m.erUrl) + '</div>').join('') ||
      'No moves yet',
  )
}
