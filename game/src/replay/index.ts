import '@fontsource/lilita-one/latin-400.css'
import '@fontsource/nunito/latin-900.css'
import './replay.css'
import { mountSheet } from '../online/sheet'
import { oracle } from './oracle'
import { currentBuild, history } from './history'

export async function replay(id: number) {
  document.title = 'Room ' + id + ' · CRASHO replay'
  document.body.innerHTML =
    '<main><header><a href="/"><img width="146" src="/brand/logo.webp" alt="CRASHO"></a><b>Solana devnet</b></header><h1>Room ' +
    id +
    ' · Street replay</h1><p id="status" role="status">Reading the released RoomSecret…</p><article></article></main>'
  const status = document.querySelector('#status')!
  const progress = (text: string) => {
    status.textContent = text
  }
  try {
    if (!Number.isSafeInteger(id)) throw Error('Invalid room number.')
    const build = currentBuild().catch(() => null)
    const { checks, count, outputs, crashes, legacy, signature, receipts, links } = await history(
      id,
      progress,
    )
    const deployed = await build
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
      '<p>The browser starts with 32 zero bytes, mixes each rollup VRF output with SHA-256 and redraws the street in order. Each pair shows the creature ID and socket. Insider locations use X and Z.</p>' +
      (legacy
        ? '<p class="note">Legacy room. The TEE recorded listings and reveals. Hidden draws without a recorded result show only the prediction.</p>'
        : '') +
      '<a href="https://explorer.solana.com/tx/' +
      encodeURIComponent(signature) +
      '?cluster=devnet" target="_blank" rel="noopener">View the Solana receipt ↗</a>' +
      (deployed
        ? '<p>Current devnet program · upgrade slot ' +
          deployed.slot +
          '<code>' +
          deployed.hash +
          '</code>This hash can change after a room closes.</p>'
        : '<p>Current program hash unavailable.</p>') +
      '<p class="good">VRF outputs signed by <code>' +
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
      '<details><summary>VRF outputs in order</summary>' +
      outputs.map((x, i) => '<code>' + (i || 'Opening') + ' · ' + x + '</code>').join('') +
      '</details>' +
      rows.slice(-2).reverse().join('') +
      '<details open><summary>Built on MagicBlock</summary><div id="replay-sheet">Reading receipts…</div></details>' +
      '<h2>Draw by draw</h2>' +
      rows.slice(0, -2).join('')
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
    progress(e instanceof Error ? e.message : 'Could not verify the room.')
    document.querySelector('article')!.innerHTML =
      '<a href="">Retry replay</a><div id="replay-sheet"></div>'
    // A missing draw archive should not hide confirmed base or payout receipts.
    if (Number.isSafeInteger(id) && id >= 0)
      mountSheet(document.getElementById('replay-sheet')!, id, true, undefined, [])
  }
}
