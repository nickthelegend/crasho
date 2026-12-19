import '@fontsource/lilita-one/latin-400.css'
import '@fontsource/nunito/latin-900.css'
import './replay.css'
import { mountSheet } from '../online/sheet'
import { oracle } from './oracle'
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

    const { checks, count, outputs, crashes, version, waves, drops, signature, receipts, links } =
      await history(id, progress)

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
    document.querySelector('article')!.innerHTML =
      '<p>' +
      count +
      ' refreshes · ' +
      crashes +
      ' sirens · ' +
      outputs.length +
      ' VRF callbacks</p>' +
      '<p>Rules v' +
      version +
      '</p>' +
      (version < 3
        ? '<p class="note">Legacy archive · wave speed, starter pads and contested drops unrecorded</p>'
        : '<p>Recorded oracle samples · recomputed rolls</p>' +
          [...waves, ...drops].map((w) => '<p>' + w + '</p>').join('')) +
      '<a href="https://explorer.solana.com/tx/' +
      encodeURIComponent(signature) +
      '?cluster=devnet" target="_blank" rel="noopener">Solana receipt ↗</a>' +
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
    mountSheet(document.getElementById('replay-sheet')!, id, true, undefined, [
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
