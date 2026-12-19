import { logo } from '../ui/format'
import { mountSheet } from './sheet'
import { PROGRAM_ID, weekOf } from '@crasho/sdk'
import { icon } from '../ui/icons'
import type { Game } from './match'
import { address, escape } from './network'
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
    '</summary><div class="net-proof"><h3>Built on MagicBlock</h3><div id="tee-check"></div>' +
    links.map(([name, key]) => '<div>' + logo('SOL') + address(key, name) + '</div>').join('') +
    '<div id="built-magic"></div><div id="net-txs"></div></div></details>'
  )
}
export function updateProof(g: Game, fill: (id: string, html: string) => void) {
  const panel = document.querySelector<HTMLDetailsElement>('#proof'),
    node = document.getElementById('built-magic')
  if (!panel || !node) return
  const load = () => {
    if (panel.open) mountSheet(node, g.r.id, !!g.over, weekOf(g.r.endsAt))
  }
  panel.ontoggle = load
  load()
  fill(
    'tee-check',
    icon(g.attestation ? 'ShieldCheck' : g.attestation === undefined ? 'Clock3' : 'ShieldAlert') +
      ' TEE ' +
      (g.attestation ? '✓' : g.attestation === undefined ? '…' : 'Unverified'),
  )
  if (!panel.open) return
  const url = encodeURIComponent(g.m.erUrl.split('?')[0])
  fill(
    'net-txs',
    [{ sig: g.access.signature, name: 'Sponsor' }, ...g.sigs]
      .map((s, i) =>
        !s.sig
          ? ''
          : '<a title="' +
            escape(s.name.split(' ').slice(0, 3).join(' ')) +
            '" target="_blank" rel="noopener" href="https://explorer.solana.com/tx/' +
            encodeURIComponent(s.sig) +
            '?cluster=' +
            (i ? 'custom&amp;customUrl=' + url : 'devnet') +
            '">' +
            icon('Check') +
            icon('ArrowUpRight') +
            '</a>',
      )
      .join(''),
  )
}
