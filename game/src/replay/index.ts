import '@fontsource/lilita-one/latin-400.css'
import '@fontsource/nunito/latin-900.css'
import './replay.css'
import { mountSheet } from '../online/sheet'
import { oracle } from './oracle'
import { verifyAwards } from './awards'
import { history } from './history'

export async function replay(id: number) {
  document.title = 'Room ' + id + ' · CRASHO replay'
  document.body.innerHTML =
    '<main><header><a href="/"><img width="146" src="/brand/logo.webp" alt="CRASHO"></a><b>Solana devnet</b></header><h1>Room ' +
    id +
    ' · Street replay</h1><p id="status" role="status">Loading…</p><article></article></main>'
  const status = document.querySelector('#status')!
  const progress = (text: string) => {
    status.textContent = text
  }
  try {
    if (!Number.isSafeInteger(id)) throw Error('Invalid room number.')

    const {
      checks,
      count,
      outputs,
      crashes,
      version,
      waves,
      drops,
      signature,
      receipts,
      links,
      result,
      owners,
      waveLinks,
    } = await history(id, progress)

    if (version >= 4) {
      const manifest = document.createElement('a')
      manifest.href =
        (import.meta.env.VITE_CRASHO_SERVER || 'http://localhost:8787').replace(/\/$/, '') + '/release/' + id
      manifest.textContent = 'Room release manifest ↗'
      status.after(manifest)
    }
    const diffs = checks.filter((x) => x.ok === false).length
    const missing = checks.filter((x) => x.ok === undefined).length
    progress(
      checks.length -
        missing -
        diffs +
        ' matches · ' +
        diffs +
        ' differences' +
        (missing ? ' · ' + missing + ' unrecorded' : ''),
    )
    status.className = diffs ? 'bad' : 'good'
    const rows = checks.map(
      (c) =>
        '<div class="row"><span>' +
        c.label +
        '</span><code>' +
        c.expected +
        (c.ok === false ? '<br>Recorded ' + c.actual : '') +
        '</code><b class="' +
        (c.ok === undefined ? '' : c.ok ? 'good' : 'bad') +
        '">' +
        (c.ok === undefined ? 'Unrecorded' : c.ok ? '✓ Matches' : '✕ Diff') +
        '</b></div>',
    )
    const evidence = (sig: string | undefined, label: string) =>
      sig
        ? '<a target="_blank" rel="noopener" href="https://explorer.solana.com/tx/' +
          encodeURIComponent(sig) +
          '?cluster=custom&amp;customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app">' +
          label +
          ' ↗</a>'
        : ''
    document.querySelector('article')!.innerHTML =
      '<p>' +
      count +
      ' refreshes · ' +
      crashes +
      ' sirens · ' +
      outputs.length +
      ' VRF callbacks</p>' +
      (result
        ? '<p>Scoring Bell · seat ' +
          result.winner +
          ' won · ' +
          result.points.join(' / ') +
          ' points' +
          (result.deliveries
            ? ' · deliveries ' + result.deliveries.join(' / ')
            : ' · legacy tie evidence unavailable') +
          '</p>'
        : '<p>Result unavailable</p>') +
      '<div id="awards"></div>' +
      '<p>Rules v' +
      version +
      '</p>' +
      (version < 3
        ? '<p class="note">Legacy archive · wave speed, starter pads and contested drops unrecorded</p>'
        : (version === 4
            ? '<p>Checked SOL closes and gaps · recomputed volatility and rolls</p>'
            : '<p>Recorded oracle samples · recomputed rolls</p>') +
          waves
            .map((w, i) => {
              const a = waveLinks[i]
              return (
                '<p>Wave ' +
                (i + 1) +
                ' · ' +
                w +
                '<br>Draw block ' +
                a.draw +
                ' · ' +
                [
                  evidence(a.request, 'Request'),
                  evidence(a.callback, 'Source callback'),
                  evidence(a.event, 'Siren'),
                  evidence(a.next, 'Next reseed'),
                  evidence(a.clear, 'Outcome'),
                ]
                  .filter(Boolean)
                  .join(' · ') +
                (a.outcomes ? '<br>' + a.outcomes.map((x, i) => i + ' ' + x).join(' · ') : '') +
                '</p>'
              )
            })
            .join('') +
          drops.map((w) => '<p>' + w + '</p>').join('')) +
      '<a href="https://explorer.solana.com/tx/' +
      encodeURIComponent(signature) +
      '?cluster=devnet" target="_blank" rel="noopener">Solana receipt ↗</a>' +
      '<details><summary>Copy signatures</summary><p>Explorer may ask to switch to a custom RPC. Check devnet-tee.magicblock.app before continuing.</p>' +
      [...new Set([...links.map((l) => l.value), ...receipts.map((r) => r.signature)])]
        .map((s) => '<code style="overflow-wrap:anywhere;user-select:all">' + s + '</code><br>')
        .join('') +
      '</details>' +
      '<details><summary>Details</summary>' +
      '<p class="good">VRF signer <code>' +
      oracle +
      '</code> ✓</p>' +
      receipts
        .map(
          ({ signature }, i) =>
            '<a target="_blank" rel="noopener" href="https://explorer.solana.com/tx/' +
            encodeURIComponent(signature) +
            '?cluster=custom&amp;customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app">' +
            (i ? 'Reseed ' + i : 'Opening') +
            ' ↗</a>',
        )
        .join(' · ') +
      '<details><summary>VRF outputs</summary>' +
      outputs.map((x, i) => '<code>' + (i || 'Opening') + ' · ' + x + '</code>').join('') +
      '</details>' +
      rows.slice(-2).reverse().join('') +
      '</details>' +
      '<details><summary>Built on MagicBlock</summary><div id="replay-sheet">Loading…</div></details>' +
      '<details><summary>Draws</summary>' +
      rows.slice(0, -2).join('') +
      '</details>'
    const week = links.find((l) => l.week !== undefined)?.week
    const target = document.getElementById('awards')!
    if (result && week !== undefined) {
      target.textContent = 'Checking finalized awards…'
      void verifyAwards(id, result, week, owners)
        .then((rows) => {
          target.textContent = rows
            .map(
              (x) =>
                'Seat ' +
                x.seat +
                ' · ' +
                (x.solo
                  ? 'Solo +' + x.delta
                  : x.ranked
                    ? 'SOAR +' + x.delta
                    : 'SOAR pending or unavailable') +
                ' · ' +
                (!x.units
                  ? 'No prize'
                  : x.paid
                    ? '+' + x.units + ' devnet WEN confirmed'
                    : 'WEN pending or unavailable'),
            )
            .join(' | ')
        })
        .catch(() => {
          target.textContent = 'Award verification unavailable'
        })
    }
    mountSheet(document.getElementById('replay-sheet')!, id, true, undefined, [
      ...waveLinks.map((w) => ({
        label: 'Wave ' + w.wave + ' · Crash VRF source',
        kind: 'er' as const,
        value: w.callback,
      })),
      ...links,
      ...receipts.map((r) => ({
        label: 'Rollup VRF callback',
        kind: 'er' as const,
        value: r.signature,
      })),
      { label: 'Released street', kind: 'tx', value: signature },
    ])
  } catch (e) {
    status.className = 'bad'
    progress(
      e instanceof Error && /Unsupported|pending/.test(e.message) ? e.message : 'Verification unavailable',
    )
    document.querySelector('article')!.innerHTML =
      '<a href="">Retry replay</a><details><summary>Built on MagicBlock</summary><div id="replay-sheet"></div></details>'
    // A missing draw archive should not hide confirmed base or payout receipts.
    if (Number.isSafeInteger(id) && id >= 0)
      mountSheet(document.getElementById('replay-sheet')!, id, true, undefined, [])
  }
}
