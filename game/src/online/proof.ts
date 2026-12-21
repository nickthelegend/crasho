import { exportAttestation } from './attest'
import { drop, item, mountSheet, receipt } from './sheet'
import { PROGRAM_ID, weekOf } from '@crasho/sdk'
import { icon } from '../ui/icons'
import type { Game } from './match'
import { escape } from './network'
export function proof(g: Game) {
  const links = [
    ['Program', PROGRAM_ID],
    ['Room', g.key],
    ['Home', g.base.key],
    ['Owner', g.me.authority],
    ['Session', g.access.session.token],
  ] as const
  return (
    '<details id="proof"><summary aria-label="Proof">' +
    icon('ShieldCheck', 20) +
    '</summary><section class="net-proof" role="dialog" aria-modal="true" aria-label="Room proof"><header><h3>Room proof</h3><b>#' +
    g.r.id +
    ' · Devnet</b><button type="button" id="proofClose" class="icon" aria-label="Close" title="Close">' +
    icon('X', 24) +
    '</button></header><div class="proofScroll"><div id="tee-check"></div><div id="net-txs"></div><div id="built-magic"></div>' +
    item(
      'accounts',
      'UserRound',
      'Accounts',
      links.length + ' on Solana',
      ['link', 'Linked'],
      links.map(([label, key]) => receipt({ kind: 'account', label, value: String(key) })).join(''),
    ) +
    '</div></section></details>'
  )
}
// The award card is written by the results screen. Give it the same row, and
// never call it verified while any part of it is still pending.
function rewards(html: string) {
  const [, message, rest] =
    html.match(/^<details><summary>Rewards<\/summary>(.*?)(<p>.*)<\/details>$/s) ?? []
  if (!message) return html
  const settled = message.includes('✓') && !/pending/i.test(message)
  return item(
    'rewards',
    'Trophy',
    'Rewards',
    message,
    /pending/i.test(message) ? ['wait', 'Pending'] : settled ? ['good', 'Verified'] : undefined,
    rest,
  )
}
export function updateProof(g: Game, fill: (id: string, html: string) => void) {
  const panel = document.querySelector<HTMLDetailsElement>('#proof'),
    node = document.getElementById('built-magic')
  if (!panel || !node) return
  const load = () => {
    if (panel.open)
      mountSheet(node, g.r.id, !!g.over || g.ended, weekOf(g.r.endsAt), undefined, g.seat, g.awardPolicy)
  }
  panel.ontoggle = load
  load()
  document.getElementById('proofClose')!.onclick = () => (panel.open = false)
  panel.onkeydown = (e) => {
    if (e.key === 'Escape') panel.open = false
  }
  // A new receipt must not close the row someone is reading.
  const refill = (id: string, html: string) => {
    const box = document.getElementById(id)!
    if (box.dataset.html === html) return
    const keys = () => Array.from(box.querySelectorAll<HTMLDetailsElement>('details'))
    const open = keys().flatMap((d) => (d.open ? [d.dataset.key] : []))
    const held = box.contains(document.activeElement)
      ? document.activeElement!.closest('details')?.dataset.key
      : undefined
    fill(id, html)
    for (const d of keys()) {
      if (open.includes(d.dataset.key)) d.open = true
      if (held && d.dataset.key === held) d.querySelector('summary')!.focus({ preventScroll: true })
    }
  }
  const t = g.attestation
  refill(
    'tee-check',
    t
      ? item(
          'tee',
          'ShieldCheck',
          'Private rollup',
          'TEE quote verified',
          ['good', 'Verified'],
          '<p class="proofNote good">Quote verified</p><p class="proofNote wait">Build approval unknown</p><dl>' +
            [
              ['Checked', t.time],
              ['Validator', t.validator],
              ['Room delegation', t.room],
              ['Secret delegation', t.secret],
              ['Measurement · MRTD', t.measurement],
            ]
              .map(([name, value]) => '<div><dt>' + name + '</dt><dd>' + escape(value) + '</dd></div>')
              .join('') +
            '</dl>' +
            (t.evidence
              ? '<button id="exportQuote" class="lime">' +
                icon('Download', 20) +
                'Export attestation</button>'
              : ''),
        )
      : t === undefined
        ? item('tee', 'ShieldCheck', 'Private rollup', 'Reading the TEE quote', ['wait', 'Checking'])
        : item('tee', 'ShieldAlert', 'Private rollup', 'TEE quote not verified', ['bad', 'Unverified']),
  )
  const download = document.getElementById('exportQuote')
  if (download && t) download.onclick = () => exportAttestation(t)
  if (!panel.open && !g.ended && !g.grabReceipt && !g.dropWinners.length) return
  const decisive = g.sigs.filter((s) => ['Place', 'Grab', 'Steal'].includes(s.name))
  if (g.grabReceipt && !decisive.some((s) => s.sig === g.grabReceipt))
    decisive.push({ name: 'Grab', sig: g.grabReceipt })
  const recent = g.sigs.filter((s) => !decisive.includes(s))
  const rows = (list: typeof g.sigs) =>
    list.map((s) => receipt({ kind: 'er', label: s.name, value: s.sig })).join('')
  const other = rows(recent) + receipt({ kind: 'tx', label: 'Sponsor', value: g.access.signature })
  const moves = decisive.length + recent.length
  refill(
    'net-txs',
    rewards(g.awardHTML) +
      (g.ended
        ? ''
        : g.dropWinners
            .map((d) =>
              drop(
                d.item,
                (d.seat === g.seat ? 'You' : escape(g.names[d.seat])) + ' got it · seat ' + d.seat,
              ),
            )
            .join('')) +
      item(
        'moves',
        'Hand',
        'Your moves',
        moves ? moves + ' signed on the rollup' : g.ended ? 'None recorded here' : 'None yet',
        moves ? ['link', 'Linked'] : undefined,
        rows(decisive) +
          (other
            ? '<details class="proofMore" data-key="other"' +
              (decisive.length ? '' : ' open') +
              '><summary>Other receipts</summary>' +
              other +
              '</details>'
            : ''),
      ),
  )
}
