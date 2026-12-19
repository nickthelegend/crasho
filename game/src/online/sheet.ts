import { Buffer } from 'buffer'
import idl from '../../../backend/sdk/src/idl/crasho.json'
import { CATALOG, FEEDS, P, PROGRAM_ID, publicRouter } from '@crasho/sdk'
import { address, escape, read, short } from './network'
import { baseReceipts, rollupHistory } from '../replay/history'
import type { Link } from '../replay/receipts'

const tee = encodeURIComponent('https://devnet-tee.magicblock.app')
type Saved = {
  id: number
  week?: number
  links: Link[]
  attestation?: string
  errors?: string[]
  results?: { seat: number; prize: number; paid?: boolean; ranked?: boolean }[]
}
function receipt(l: Link) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,90}$/.test(l.value)) return ''
  if (l.kind === 'account') return address(l.value)
  const url =
    'https://explorer.solana.com/tx/' +
    l.value +
    (l.kind === 'er' ? '?cluster=custom&amp;customUrl=' + tee : '?cluster=devnet')
  return '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + short(l.value) + ' ↗</a>'
}
export function sheetHTML(id: number, links: Link[], saved?: Saved, router?: string) {
  const groups = new Map<string, Set<string>>()
  if (saved?.id !== id) saved = undefined
  const all = [...links, ...(saved?.links || [])]
  for (const link of all) {
    const a = receipt(link)
    if (!a) continue
    const group = groups.get(link.label) || new Set<string>()
    group.add(a)
    groups.set(link.label, group)
  }
  const feeds = groups.has('Hydra · schedule and start') || groups.has('Hydra · tick')
  const pending = saved?.results?.filter((x) => !x.ranked || (x.prize && !x.paid)) || []
  return (
    '<b>Built on MagicBlock · Room ' +
    id +
    '</b>' +
    '<div>' +
    escape(saved?.attestation || 'No archived TEE attestation for this room') +
    '</div>' +
    [...groups]
      .map(([label, refs]) => '<div>' + escape(label) + ' · ' + [...refs].join(' · ') + '</div>')
      .join('') +
    (router ? '<div>Magic Router · ' + router + '</div>' : '') +
    (feeds
      ? '<details><summary>Pricing Oracle · ' +
        FEEDS.length +
        ' devnet feeds</summary>' +
        FEEDS.map(
          (key, i) =>
            '<a target="_blank" rel="noopener" href="https://explorer.solana.com/address/' +
            key +
            '?cluster=custom&amp;customUrl=' +
            tee +
            '">' +
            escape(CATALOG.coins[i].symbol) +
            ' ↗</a>',
        ).join(' · ') +
        '</details>'
      : '') +
    (pending.length ? '<div>SOAR or WEN pending · ' + pending.length + ' seats</div>' : '') +
    (saved?.errors || []).map((s) => '<div role="alert">' + escape(s) + '</div>').join('') +
    (!saved ? '<div>Server receipts unavailable. Only chain history is shown.</div>' : '') +
    '<small>Private receipts may require TEE access. Explorer links omit credentials.</small>'
  )
}

export function mountSheet(
  node: HTMLElement,
  id: number,
  ended: boolean,
  week?: number,
  history?: Link[],
) {
  if (node.dataset.phase === String(ended)) return
  node.dataset.phase = String(ended)
  const active = () => node.isConnected && node.dataset.phase === String(ended)
  let saved: Saved | undefined,
    routed = '',
    links = history || []
  const paint = () => {
    if (!active()) return
    const open = node.querySelector('details')?.open
    node.innerHTML = sheetHTML(id, links, saved, routed)
    if (open) node.querySelector('details')?.setAttribute('open', '')
  }
  const update = async (attempt = 0) => {
    if (!active()) return
    const next = await read('/proof/' + id).catch(() => undefined)
    if (next?.id === id) saved = next
    if (saved?.id === id && saved.week !== undefined && week === undefined) {
      week = saved.week
      route(week)
    }
    paint()
    if (
      active() &&
      attempt < 36 &&
      ((!saved && attempt < 2) ||
        (saved &&
          (!ended || !saved.results || saved.results.some((x) => !x.ranked || (x.prize && !x.paid)))))
    )
      setTimeout(() => void update(attempt + 1), ended ? 5000 : 15000)
  }
  void update()
  const refreshBase = async (attempt = 0) => {
    if (!active()) return
    const rows = await baseReceipts(id).catch(() => [])
    const settled = rows.find((r) => r.label.endsWith('settlement'))
    if (week === undefined && settled?.week !== undefined) {
      week = settled.week
      route(week)
    }
    links = [...links, ...rows]
    paint()
    if (active() && ended && !settled && attempt < 3)
      setTimeout(() => void refreshBase(attempt + 1), 15000)
  }
  void refreshBase()
  if (week !== undefined) route(week)
  function route(week: number) {
    const key = P.week(week)
    void publicRouter()
      .then((c) => c.getAccountInfo(key))
      .then((a) => {
        const disc = idl.accounts.find((a) => a.name === 'Week')!.discriminator
        if (
          a?.owner.equals(PROGRAM_ID) &&
          a.data.length === 1088 &&
          a.data.subarray(0, 8).equals(Buffer.from(disc)) &&
          a.data.readBigUInt64LE(8) === BigInt(week)
        ) {
          routed = address(
            key,
            'Week ' + week + ' · ' + a.data.readUInt32LE(a.data.length - 8) + ' rooms',
          )
          paint()
        }
      })
      .catch(() => {})
  }
  if (ended && !history) {
    const room = P.room(id)
    void rollupHistory(room, P.secret(room), () => {}, false)
      .then(({ links: rows, receipts }) => {
        links = [
          ...links,
          ...rows,
          ...receipts.map((r) => ({
            label: 'Rollup VRF callback',
            kind: 'er' as const,
            value: r.signature,
          })),
        ]
        paint()
      })
      .catch(() => {})
  }
}
