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
    if (panel.open) mountSheet(node, g.r.id, !!g.over, weekOf(g.r.endsAt), undefined, g.seat)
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
          '</dl>Quote verified · Build approval unknown</details>'
      : t === undefined
        ? 'Checking TEE…'
        : 'TEE unverified',
  )
  if (!panel.open && !g.ended && !g.grabReceipt) return
  const actions = [{ sig: g.access.signature, name: 'Sponsor' }, ...g.sigs]
    .map((s, i) => receipt({ kind: i ? 'er' : 'tx', label: s.name, value: s.sig }))
    .join('')
  fill(
    'net-txs',
    (g.grabReceipt ? receipt({ kind: 'er', label: 'your grab', value: g.grabReceipt }) : '') +
      (actions ? '<details><summary>Actions</summary>' + actions + '</details>' : ''),
  )
}
