import '../ui/proof.css'
import { arrangeDraws } from '../ui/draws'
import { icon } from '../ui/icons'
import { Buffer } from 'buffer'
import idl from '../../../backend/sdk/src/idl/crasho.json'
import { CATALOG, FEEDS, P, PROGRAM_ID, publicRouter } from '@crasho/sdk'
import { escape, read } from './network'
import { baseReceipts, indexed, rollupHistory } from '../replay/history'
import type { Link } from '../replay/receipts'

const tee = encodeURIComponent('https://devnet-tee.magicblock.app')
type Saved = {
  id: number
  week?: number
  index?: Parameters<typeof indexed>[1]
  links: Link[]
  attestation?: string
  errors?: string[]
  results?: { seat: number; prize: number; paid?: boolean; ranked?: boolean }[]
}
const valid = (l: Link) => /^[1-9A-HJ-NP-Za-km-z]{32,90}$/.test(l.value)
export function receipt(l: Link, decoded = false, logo = '') {
  if (!valid(l)) return ''
  const layer = l.kind === 'er' || logo ? 'Rollup' : 'Solana'
  const path = l.kind === 'account' ? 'address' : 'tx'
  const url =
    'https://explorer.solana.com/' +
    path +
    '/' +
    l.value +
    (layer === 'Rollup' ? '?cluster=custom&amp;customUrl=' + tee : '?cluster=devnet')
  const name = escape(l.label)
  const verified = decoded && l.kind !== 'account'
  return (
    '<a class="proofRow" aria-label="Open ' +
    name +
    ' · ' +
    layer +
    ' · ' +
    l.value +
    ' · ' +
    (verified ? 'Decoded' : 'Link') +
    '" target="_blank" rel="noopener noreferrer" href="' +
    url +
    '">' +
    (logo || icon(verified ? 'Check' : 'Link2', 18)) +
    '<span>View ' +
    name +
    '</span><small>' +
    layer +
    '</small><code>' +
    l.value.slice(0, 4) +
    '…' +
    l.value.slice(-3) +
    '</code>' +
    icon('ArrowUpRight', 16) +
    '</a>'
  )
}
export function sheetHTML(id: number, links: Link[], saved?: Saved, router?: string, seat?: number) {
  if (saved?.id !== id) saved = undefined
  // Only the first array comes from roomLinks / decoded VRF history. A saved
  // signature cannot upgrade a differently labelled fact on the same transaction.
  const groups = new Map<string, Map<string, string>>()
  for (const [list, decoded] of [
    [links, true],
    [saved?.links || [], false],
  ] as const)
    for (const link of list) {
      if (!valid(link)) continue
      const refs = groups.get(link.label) || new Map<string, string>()
      const key = link.kind + link.value
      if (!refs.has(key)) refs.set(key, receipt(link, decoded && link.label !== 'Released street'))
      groups.set(link.label, refs)
    }
  const pending = saved?.results?.filter((x) => !x.ranked || (x.prize && !x.paid)).length
  const rows = [...groups]
    .map(
      ([label, refs]) =>
        '<details><summary>' +
        escape(label) +
        ' · ' +
        refs.size +
        '</summary>' +
        [...refs.values()].join('') +
        '</details>',
    )
    .join('')
  const prize =
    seat === undefined
      ? /prize|withdrawal/i
      : new RegExp('^WEN · seat ' + seat + ' · [0-9]+ withdrawal$')
  const highlights = [/Crash VRF|Rollup VRF callback/i, /settlement$/i, prize]
    .map((re, i) => {
      const item = [...groups].find(([label]) => re.test(label))
      if (!item) return ''
      const label = [
        item[0].includes('request')
          ? 'Crash request'
          : item[0].startsWith('Wave ')
            ? item[0].split(' · ')[0] + ' source'
            : 'VRF callback',
        'Settlement',
        'Prize',
      ][i]
      return [...item[1].values()]
        .at(-1)!
        .replace('View ' + escape(item[0]) + '</span>', label + '</span>')
        .replace(/<code>[^<]*<\/code>/, '')
    })
    .join('')
  return (
    highlights +
    (pending ? '<p>Pending · ' + pending + '</p>' : '') +
    (saved?.errors?.length ? '<p>Unavailable · ' + saved.errors.length + '</p>' : '') +
    '<details><summary>Receipts · ' +
    groups.size +
    '</summary>' +
    (router ? '<div class="weekProof">' + router + '</div>' : '') +
    (rows || 'Unavailable') +
    '</details>' +
    (groups.has('Hydra · tick') || groups.has('Hydra · schedule and start')
      ? '<details class="oracles"><summary>Oracle · ' +
        FEEDS.length +
        '</summary>' +
        FEEDS.map((key, i) => {
          const symbol = CATALOG.coins[i].symbol
          return receipt(
            { label: symbol, value: String(key), kind: 'account' },
            false,
            '<img class="markCoin" alt="" src="/art/logos/' + symbol + '.png">',
          )
        }).join('') +
        '</details>'
      : '')
  )
}

export function mountSheet(
  node: HTMLElement,
  id: number,
  ended: boolean,
  week?: number,
  history?: Link[],
  seat?: number,
) {
  if (node.id === 'replay-sheet') arrangeDraws(node)
  if (node.dataset.phase === String(ended)) return
  node.dataset.phase = String(ended)
  const active = () => node.isConnected && node.dataset.phase === String(ended)
  let scan = '',
    verifying = false
  let saved: Saved | undefined,
    routed = '',
    links = history || []
  let drops = ''
  const paint = () => {
    if (!active()) return
    const open = new Set(
      Array.from(node.querySelectorAll('details[open] > summary'), (s) =>
        s.textContent?.split(' · ').slice(0, -1).join(' · '),
      ),
    )
    node.innerHTML =
      (scan ? '<small role="status">' + escape(scan) + '</small>' : '') +
      drops +
      sheetHTML(id, links, saved, routed, seat)
    node.querySelectorAll('details > summary').forEach((s) => {
      if (open.has(s.textContent?.split(' · ').slice(0, -1).join(' · ')))
        s.parentElement!.setAttribute('open', '')
    })
  }
  const update = async (attempt = 0) => {
    if (!active()) return
    const next = await read('/proof/' + id).catch(() => undefined)
    if (!active()) return
    if (next?.id === id) saved = next
    if (ended && !history && !verifying) {
      if (saved?.index || attempt >= 2) void verify()
      else scan = 'Index pending'
    }
    if (saved?.id === id && saved.week !== undefined && week === undefined) {
      week = saved.week
      route(week)
    }
    paint()
    if (
      active() &&
      attempt < 36 &&
      ((ended && !history && !verifying && attempt < 2) ||
        (!saved && attempt < 2) ||
        (saved &&
          (!ended || !saved.results || saved.results.some((x) => !x.ranked || (x.prize && !x.paid)))))
    )
      setTimeout(
        () => void update(attempt + 1),
        ended ? (!verifying && attempt < 2 ? 1800 : 5000) : 15000,
      )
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
  if (!ended || history) void refreshBase()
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
          routed = receipt({
            kind: 'account',
            value: String(key),
            label: 'Week ' + week + ' · ' + a.data.readUInt32LE(a.data.length - 8),
          })
          paint()
        }
      })
      .catch(() => {})
  }
  async function verify() {
    verifying = true
    const progress = (s: string) => {
      scan = s
      paint()
    }
    const append = (data: { links: Link[]; receipts: { signature: string }[] }) => {
      links = [
        ...links,
        ...data.links,
        ...data.receipts.map((r) => ({
          label: 'Rollup VRF callback',
          kind: 'er' as const,
          value: r.signature,
        })),
      ]
    }
    if (saved?.index) {
      progress('Checking index')
      try {
        const data = await indexed(id, saved.index)
        links.push(
          ...(data.waveLinks ?? []).flatMap((w) =>
            [
              { label: 'Wave ' + w.wave + ' · VRF request', value: w.request },
              { label: 'Wave ' + w.wave + ' · Crash VRF source', value: w.callback },
              { label: 'Wave ' + w.wave + ' · Siren', value: w.event },
              { label: 'Wave ' + w.wave + ' · Next reseed', value: w.next },
            ].flatMap((x) => (x.value ? [{ label: x.label, kind: 'er' as const, value: x.value }] : [])),
          ),
        )
        append(data)
        drops = (data.drops ?? []).map((d) => '<p>' + escape(d) + '</p>').join('')
        progress('Indexed receipts')
        return
      } catch {
        if (!active()) return
      }
    }
    progress('Reading history')
    void refreshBase()
    const room = P.room(id)
    try {
      append(await rollupHistory(room, P.secret(room), progress, false))
      progress('')
    } catch {
      progress('History unavailable')
    }
  }
}
