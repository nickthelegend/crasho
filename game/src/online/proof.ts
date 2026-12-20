import { exportAttestation } from './attest'
import { mountSheet, receipt } from './sheet'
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
    '</summary><div class="net-proof"><h3>Room proof</h3><div id="tee-check"></div><div id="net-txs"></div><div id="built-magic"></div><details><summary>Accounts · 5</summary>' +
    links.map(([label, key]) => receipt({ kind: 'account', label, value: String(key) })).join('') +
    '</details></div></details>'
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
  const t = g.attestation
  fill(
    'tee-check',
    t
      ? '<details><summary>TEE ✓ · Details</summary><dl>' +
          [
            ['Checked', t.time],
            ['Validator', t.validator],
            ['Room delegation', t.room],
            ['Secret delegation', t.secret],
            ['Measurement · MRTD', t.measurement],
          ]
            .map(([name, value]) => '<dt>' + name + '</dt><dd>' + escape(value) + '</dd>')
            .join('') +
          '</dl>Quote verified · Build approval unknown' +
          (t.evidence ? '<button id="exportQuote">Export attestation</button>' : '') +
          '</details>'
      : t === undefined
        ? 'Checking TEE…'
        : 'TEE unverified',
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
  const actions =
    rows(decisive) + (other ? '<details><summary>Other receipts</summary>' + other + '</details>' : '')
  fill(
    'net-txs',
    g.awardHTML +
      (g.ended
        ? ''
        : g.dropWinners
            .map(
              (d) =>
                '<p>Drop #' +
                d.item +
                ' · ' +
                (d.seat === g.seat ? 'You' : '#' + (d.seat + 1)) +
                ' (seat ' +
                d.seat +
                ')</p>',
            )
            .join('')) +
      (actions ? '<details><summary>Actions</summary>' + actions + '</details>' : ''),
  )
}
