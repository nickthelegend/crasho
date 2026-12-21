import '../ui/proof.css'
import { arrangeDraws } from '../ui/draws'
import { icon, type Icon } from '../ui/icons'
import { Buffer } from 'buffer'
import idl from '../../../backend/sdk/src/idl/crasho.json'
import { CATALOG, FEEDS, P, PROGRAM_ID, publicRouter } from '@crasho/sdk'
import { cast } from '../game/cast'
import { escape, read } from './network'
import { Connection } from '@solana/web3.js'
import { verifyAwards } from '../replay/awards'
import { awardComplete, boardWeek } from '../ui/weekly'
import { finishRows } from '../ui/finish'
import { baseReceipts, indexed } from '../replay/history'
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
// One row of the in-game sheet: icon, title, one-line value and state. A row
// with a body opens to its receipts; a row without one only reports.
const marks = { good: 'Check', wait: 'Clock3', bad: 'ShieldAlert', link: 'Link2' } as const
export type Mark = [keyof typeof marks, string]
export function item(key: string, glyph: Icon, title: string, value: string, mark?: Mark, body = '') {
  const face =
    '<i class="proofIcon">' +
    icon(glyph, 26) +
    '</i><span><b>' +
    title +
    '</b><small>' +
    value +
    '</small></span>' +
    (mark
      ? '<em class="' + mark[0] + '">' + icon(marks[mark[0]], 16) + '<span>' + mark[1] + '</span></em>'
      : '')
  const open = ' class="proofItem ' + key + '" data-key="' + key + '">'
  return body
    ? '<details' +
        open +
        '<summary>' +
        face +
        icon('ChevronRight', 24) +
        '</summary><div class="proofBody">' +
        body +
        '</div></details>'
    : '<div' + open + face + '</div>'
}
export function drop(id: number, value: string) {
  const c = cast[id]
  return c?.art
    ? '<div class="proofItem drop"><img alt="" src="/art/creature-' +
        String(id).padStart(2, '0') +
        '-' +
        c.art +
        '.webp"><span><b>' +
        escape(c.name) +
        ' <i>#' +
        id +
        '</i></b><small>' +
        value +
        '</small></span><em class="airdrop">' +
        icon('Gift', 16) +
        '<span>Airdrop</span></em></div>'
    : '<p>' + value + '</p>'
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
    '<a class="proofRow' +
    (verified ? ' decoded' : '') +
    '" aria-label="Open ' +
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
    '<span>' +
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
export function sheetHTML(
  id: number,
  links: Link[],
  saved?: Saved,
  router?: string,
  seat?: number,
  replay = false,
) {
  if (saved?.id !== id) saved = undefined
  // Only the first array comes from roomLinks / decoded VRF history. A saved
  // signature cannot upgrade a differently labelled fact on the same transaction.
  const groups = new Map<string, Map<string, string>>()
  let checked = 0
  for (const [list, decoded] of [
    [links, true],
    [saved?.links || [], false],
  ] as const)
    for (const link of list) {
      if (!valid(link)) continue
      const refs = groups.get(link.label) || new Map<string, string>()
      const key = link.kind + link.value
      const read = decoded && link.label !== 'Released street'
      if (!refs.has(key)) {
        refs.set(key, receipt(link, read))
        if (read && link.kind !== 'account') checked++
      }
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
  const highlights = links
    .filter((l) => valid(l))
    .filter(
      ({ label }) =>
        /^(Wave 1 · Crash VRF source|Hydra · Bell|eHydra · scoring Bell|Recovery or unverified Bell|Host recovery Bell)$|settlement$/i.test(
          label,
        ) ||
        (seat === undefined && /^WEN · seat \d+$/.test(label)),
    )
    .map((link) => {
      const { label } = link
      const name = label.startsWith('Wave')
        ? 'Wave 1 source'
        : label === 'Recovery or unverified Bell'
          ? 'Unverified Bell'
          : label === 'Host recovery Bell'
            ? 'Recovery Bell'
            : label.endsWith('Bell')
              ? 'Scoring Bell'
              : label.startsWith('WEN')
                ? 'WEN · #' + (Number(label.split(' ').at(-1)) + 1)
                : 'Settlement'
      return receipt(link, true)
        .replace('<span>' + escape(label) + '</span>', '<span>' + name + '</span>')
        .replace(/<code>[^<]*<\/code>/, '')
    })
    .join('')
  const list =
    (router ? '<div class="weekProof">' + router + '</div>' : '') +
    (rows || (replay ? 'Unavailable' : '<p class="proofNote wait">Unavailable</p>'))
  const feeds =
    groups.has('eHydra · tick sample') ||
    groups.has('Hydra · tick') ||
    groups.has('Hydra · schedule and start')
      ? FEEDS.map((key, i) => {
          const symbol = CATALOG.coins[i].symbol
          return receipt(
            { label: symbol, value: String(key), kind: 'account' },
            false,
            '<img class="markCoin" alt="" src="/art/logos/' + symbol + '.png">',
          )
        }).join('')
      : ''
  const unpaid = pending ? 'Rewards pending · ' + pending : '',
    missing = saved?.errors?.length ? 'Unavailable · ' + saved.errors.length : ''
  if (replay)
    return (
      highlights +
      (unpaid && '<p>' + unpaid + '</p>') +
      (missing && '<p>' + missing + '</p>') +
      '<details class="receiptList"><summary>Receipts · ' +
      groups.size +
      '</summary>' +
      list +
      '</details>' +
      (feeds &&
        '<details class="oracles"><summary>Oracle · ' +
          FEEDS.length +
          '</summary>' +
          feeds +
          '</details>')
    )
  const total = [...groups.values()].reduce((n, refs) => n + refs.size, 0)
  return (
    (highlights && '<div class="proofKeys">' + highlights + '</div>') +
    (unpaid && '<p class="proofNote wait">' + unpaid + '</p>') +
    (missing && '<p class="proofNote wait">' + missing + '</p>') +
    item(
      'receiptList',
      'Layers',
      'Room receipts',
      total ? total + (total === 1 ? ' explorer link' : ' explorer links') : 'None yet',
      checked ? ['good', checked + ' decoded'] : total ? ['link', 'Linked'] : ['wait', 'Pending'],
      list,
    ) +
    (feeds &&
      item('oracles', 'TrendingUp', 'Prices', FEEDS.length + ' oracle feeds', ['link', 'Linked'], feeds))
  )
}

// Share only immutable, room-bound history. A missing or invalid index is
// retried on the next poll, never promoted to a partial rollup scan.
type History = Awaited<ReturnType<typeof indexed>>
const historyByRoom = new Map<number, Promise<History>>()
export function indexedRoom(id: number, saved?: Saved) {
  const existing = historyByRoom.get(id)
  if (existing) return existing
  const request = (async () => {
    const proof = saved ?? (await read('/proof/' + id))
    if (proof?.id !== id || !proof.index) throw Error('Indexing')
    return indexed(id, proof.index)
  })()
  historyByRoom.set(id, request)
  void request.catch(() => historyByRoom.delete(id))
  return request
}
export async function finalizedAwards(id: number, week: number) {
  const proof = await indexedRoom(id)
  if (!proof.result || !proof.owners?.length) throw Error('Incomplete roster')
  return verifyAwards(id, proof.result, week, proof.owners)
}

async function boardReceipt(week: number, solo: boolean) {
  const n = boardWeek(week, solo),
    key = P.week(n)
  const label = (solo ? 'Solo ' : 'Competitive ') + 'Week ' + week
  let source = 'Router',
    response
  try {
    response = await (await publicRouter()).getAccountInfoAndContext(key, 'confirmed')
    if (!response.value) throw Error()
  } catch (e) {
    const code = (e as { code?: number })?.code
    source = 'Direct base · Router ' + (typeof code === 'number' ? code : 'unavailable')
    response = await new Connection(
      'https://rpc.magicblock.app/devnet',
      'finalized',
    ).getAccountInfoAndContext(key)
  }
  const a = response.value
  const disc = idl.accounts.find((a) => a.name === 'Week')!.discriminator
  if (
    !a?.owner.equals(PROGRAM_ID) ||
    a.data.length !== 1088 ||
    !a.data.subarray(0, 8).equals(Buffer.from(disc)) ||
    a.data.readBigUInt64LE(8) !== BigInt(n)
  )
    throw Error('Week pending')
  return (
    receipt({
      kind: 'account',
      value: String(key),
      label: label + ' · ' + a.data.readUInt32LE(a.data.length - 8) + ' rooms',
    }) +
    '<small>' +
    source +
    ' · slot ' +
    response.context.slot +
    '</small>'
  )
}

export function mountSheet(
  node: HTMLElement,
  id: number,
  ended: boolean,
  week?: number,
  history?: Link[],
  seat?: number,
  policy?: number,
) {
  const replay = node.id === 'replay-sheet'
  if (replay) arrangeDraws(node)
  if (node.dataset.phase === String(ended) && node.dataset.policy === String(policy)) return
  node.dataset.phase = String(ended)
  node.dataset.policy = String(policy)
  const active = () =>
    node.isConnected && node.dataset.phase === String(ended) && node.dataset.policy === String(policy)
  let saved: Saved | undefined,
    links = history || [],
    routed = '',
    drops = '',
    scan = ended && !history ? 'Indexing…' : ''
  let data: History | undefined,
    complete = false
  let previousHTML = ''
  const paint = () => {
    if (!active()) return
    const key = (s: Element) =>
      s.parentElement!.dataset.key ?? s.textContent?.split(' · ').slice(0, -1).join(' · ')
    const open = new Set(Array.from(node.querySelectorAll('details[open] > summary'), key))
    const focused = document.activeElement?.matches('summary') && node.contains(document.activeElement)
    const held = focused ? key(document.activeElement!) : undefined
    const html =
      (scan
        ? '<small role="status"' + (data ? '' : ' class="wait"') + '>' + escape(scan) + '</small>'
        : '') +
      drops +
      sheetHTML(id, links, saved, routed, seat, replay)
    if (previousHTML === html) return
    previousHTML = html
    const chosen = node.querySelector<HTMLSelectElement>('.receiptList select')?.value
    node.innerHTML = html
    if (!replay) {
      const list = node.querySelector('.receiptList .proofBody')!
      const groups = Array.from(list.querySelectorAll(':scope > details'))
      if (groups.length) {
        const picker = document.createElement('select')
        picker.setAttribute('aria-label', 'Receipt type')
        for (const group of groups) {
          const text = group.querySelector('summary')!.textContent!
          picker.add(new Option(text, text))
        }
        list.insertBefore(picker, groups[0])
        if (chosen && [...picker.options].some((o) => o.value === chosen)) picker.value = chosen
        const choose = () =>
          groups.forEach((group, i) => {
            group.toggleAttribute('hidden', i !== picker.selectedIndex)
            group.toggleAttribute('open', i === picker.selectedIndex)
          })
        picker.onchange = choose
        choose()
      }
    }
    node.querySelectorAll('details > summary').forEach((s) => {
      if (!s.closest('.receiptList details') && open.has(key(s)))
        s.parentElement!.setAttribute('open', '')
      if (held && key(s) === held) (s as HTMLElement).focus({ preventScroll: true })
    })
  }
  let boardReady = false,
    loadingBoard = false
  const route = async (solo: boolean) => {
    if (boardReady || loadingBoard || week === undefined) return
    loadingBoard = true
    routed = (solo ? 'Solo ' : 'Competitive ') + 'Week ' + week + ' · Pending'
    try {
      routed = await boardReceipt(week, solo)
      boardReady = true
    } catch {
    } finally {
      loadingBoard = false
      paint()
    }
  }
  if (policy) void route(policy === 4)
  const update = async (attempt = 0) => {
    if (!active()) return
    const next = await read('/proof/' + id).catch(() => undefined)
    if (!active()) return
    if (next?.id === id) saved = next
    if (ended && !data && saved?.index) {
      if (!history) {
        scan = 'Checking index'
        paint()
      }
      try {
        data = await indexedRoom(id, saved)
        if (!active()) return
        week ??= data.links.find((l) => l.week !== undefined)?.week
        links = [
          ...data.links,
          ...(data.waveLinks ?? []).flatMap((w) =>
            [
              { label: 'Wave ' + w.wave + ' · VRF request', value: w.request },
              { label: 'Wave ' + w.wave + ' · Crash VRF source', value: w.callback },
              { label: 'Wave ' + w.wave + ' · Siren', value: w.event },
              { label: 'Wave ' + w.wave + ' · Next reseed', value: w.next },
              { label: 'Wave ' + w.wave + ' · Outcome', value: w.clear },
            ].flatMap((x) => (x.value ? [{ label: x.label, value: x.value, kind: 'er' as const }] : [])),
          ),
          ...data.receipts.map((r) => ({
            label: 'Rollup VRF callback',
            kind: 'er' as const,
            value: r.signature,
          })),
          { label: 'Released street', kind: 'tx', value: data.signature },
        ]
        if (!history && data.drops?.length)
          drops = item(
            'drops',
            'Gift',
            'Airdrops',
            data.drops.length + ' this match',
            ['good', 'Decoded'],
            data.drops.map((d) => drop(Number(d.match(/#(\d+)/)?.[1]), escape(d))).join(''),
          )
        scan = history ? '' : 'Indexed receipts'
        if (data.result) {
          const el = document.getElementById('runnerFinish')
          if (replay && el) el.innerHTML = finishRows(data.result, [], data.owners)
        }
        paint()
      } catch {
        scan = 'Index verification pending · Retrying'
      }
    }
    if (replay && data?.result && week !== undefined && !complete) {
      try {
        const rows = await finalizedAwards(id, week)
        if (!active()) return
        complete = rows.every(awardComplete)
        void route(rows[0].solo)
        const el = document.getElementById('runnerFinish')
        if (el) el.innerHTML = finishRows(data.result, rows, data.owners)
        for (const row of rows)
          for (const [name, value] of [
            ['SOAR', row.ranked],
            ['WEN', row.paid],
          ])
            if (value && !links.some((l) => l.value === value))
              links.push({ label: name + ' · seat ' + row.seat, kind: 'tx', value })
        scan = complete ? '' : 'Awards pending · Retrying'
      } catch {
        scan = 'Awards pending · Retrying'
      }
    }
    if (replay && complete && !boardReady && data?.owners?.length) void route(data.owners.length === 1)
    if (policy && !boardReady) void route(policy === 4)
    paint()
    if (
      active() &&
      (!ended ||
        (!data && (!history || saved?.index)) ||
        (replay && data && (!complete || !boardReady)) ||
        (policy && !boardReady) ||
        saved?.results?.some((x) => !x.ranked || (x.prize && !x.paid)))
    )
      setTimeout(() => void update(attempt + 1), !ended || attempt > 35 ? 15000 : data ? 5000 : 2500)
  }
  paint()
  void update()
  if (!ended || (replay && history?.length === 0))
    void baseReceipts(id)
      .then((rows) => {
        if (!data) {
          links = [...links, ...rows]
          paint()
        }
      })
      .catch(() => {})
}
