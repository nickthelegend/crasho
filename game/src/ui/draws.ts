import { arrangeFinish } from './finish'
export function arrangeDraws(node: HTMLElement) {
  const article = node.closest('article'),
    status = document.querySelector('#status')
  if (!article || !status || article.dataset.arranged) return
  article.dataset.arranged = 'yes'
  const title = document.querySelector('main h1')
  if (title) title.textContent = title.textContent?.replace('Street replay', 'Draw verification') || ''
  status.textContent =
    status.textContent?.replace(/\b1 matches/, '1 match').replace(/\b1 differences/, '1 difference') ||
    ''
  const counts = article.querySelector(':scope > p')
  if (counts)
    counts.textContent =
      counts.textContent
        ?.replace(/\b1 refreshes/, '1 refresh')
        .replace(/\b1 sirens/, '1 siren')
        .replace(/\b1 VRF callbacks/, '1 VRF callback') || ''
  const draws = article.querySelector<HTMLDetailsElement>(':scope > details:last-child')
  const callbacks = [...article.querySelectorAll<HTMLAnchorElement>(':scope > details > a')].filter(
    (a) => /^(Opening|Reseed )/.test(a.textContent || ''),
  )
  if (draws && callbacks.length) {
    const group = document.createElement('details')
    group.className = 'drawGroup'
    const summary = document.createElement('summary')
    summary.textContent = 'VRF callbacks · ' + callbacks.length
    group.append(summary)
    callbacks.forEach((link) => {
      const item = link.cloneNode(true) as HTMLAnchorElement
      item.textContent = 'View ' + link.textContent + ' · Rollup'
      group.append(item)
    })
    draws.append(group)
  }
  const groups = new Map<string, HTMLDetailsElement>()
  const issues = document.createDocumentFragment()
  article.querySelectorAll<HTMLElement>('.row').forEach((row, i) => {
    const name = row.querySelector('span')?.textContent || ''
    const group = name.match(/^(Refresh|Mega) \d+/)?.[0]
    if (group) {
      let block = groups.get(group)
      if (!block) {
        block = document.createElement('details')
        block.className = 'drawGroup'
        const summary = document.createElement('summary')
        summary.textContent = group
        block.append(summary)
        row.before(block)
        groups.set(group, block)
      }
      block.append(row)
    }
    if (row.querySelector('b.good')) return
    status.className = 'bad'
    row.id = 'draw-' + i
    const code = row.querySelector('code')!
    const issue = document.createElement('div')
    issue.className = 'exception'
    const jump = document.createElement('a')
    jump.href = '#' + row.id
    jump.textContent = name + ' ↓'
    jump.onclick = () => {
      for (let el = row.parentElement; el; el = el.parentElement)
        if (el instanceof HTMLDetailsElement) el.open = true
      row.scrollIntoView({ block: 'center' })
    }
    issue.append(jump)
    for (const value of [
      'Expected ' + code.firstChild?.textContent,
      code.querySelector('br') ? code.lastChild!.textContent : 'Recorded · Missing',
    ]) {
      const text = document.createElement('code')
      text.textContent = value
      issue.append(text)
    }
    issues.append(issue)
  })
  for (const block of groups.values())
    block.firstElementChild!.append(
      ' · ' + (block.childElementCount - 1) + (block.childElementCount === 2 ? ' draw' : ' draws'),
    )
  const receipt = article.querySelector(':scope > a')
  const manifest = document.querySelector('main > a[href*="/release/"]')
  if (manifest) article.prepend(manifest)
  if (receipt) article.prepend(receipt)
  const summaries = article.querySelectorAll(':scope > details > summary')
  for (const s of summaries) {
    if (s.textContent === 'Details') s.textContent = 'VRF receipts'
    if (s.textContent === 'Draws') s.textContent = 'Draw checks'
    if (s.textContent === 'Built on MagicBlock') s.textContent = 'MagicBlock'
  }
  // Keep the original verifier output intact inside each disclosure. These
  // timestamps belong to the sampled closes, not a reconstructed room clock.
  let first: number | undefined
  for (const line of article.querySelectorAll(':scope > p')) {
    const raw = (line.firstChild?.textContent || '').replace(/^Wave \d+ · /, '')
    const match = raw.match(
      /^SOL (.+?)(?: → | · (?:context|Mega override) · )(.+?) · ([\d.]+ m\/s) · .* @ (\d+)$/,
    )
    if (!match) continue
    const end = Number(match[4])
    first ??= end
    const seconds = end - first
    const details = document.createElement('details')
    details.className = 'siren'
    const summary = document.createElement('summary')
    const time = document.createElement('time')
    time.textContent =
      end && seconds >= 0
        ? '+' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
        : '—'
    time.title = 'Since first sample'
    const move = document.createElement('span')
    move.textContent = 'SOL ' + match[1].split(' in ')[0]
    const wave = document.createElement('b')
    const speed = document.createElement('small')
    speed.textContent = match[3]
    wave.append(match[2], speed)
    summary.append(time, move, wave)
    line.replaceWith(details)
    details.append(summary, line)
  }
  const rules = Array.from(article.querySelectorAll(':scope > p')).find((p) =>
    p.textContent?.startsWith('Rules v'),
  )
  const explanation = rules?.nextElementSibling
  if (rules && explanation?.matches('p:not(.note)') && explanation.textContent?.includes('recomputed')) {
    const details = document.createElement('details')
    const summary = document.createElement('summary')
    summary.textContent = rules.textContent
    rules.replaceWith(details)
    details.append(summary, explanation)
  }
  const result = Array.from(article.querySelectorAll(':scope > p')).find((p) =>
    p.textContent?.startsWith('Scoring Bell'),
  )
  const awards = article.querySelector('#awards')
  if (result && awards) {
    const settlement = document.createElement('details')
    const summary = document.createElement('summary')
    summary.textContent = 'Final scores and rewards'
    const refresh = awards.nextElementSibling
    settlement.append(summary, result, awards)
    if (refresh?.matches('button') && refresh.textContent === 'Refresh awards')
      settlement.append(refresh)
    arrangeFinish(result, awards)
    const copy = article.querySelector(':scope > details:not(.siren)')
    if (copy) copy.before(settlement)
    else article.append(settlement)
  }
  // Same words, laid out as tiles: the count is the first word of each part.
  if (counts) {
    const parts = (counts.textContent || '').split(' · ')
    if (parts.every((part) => /^\d+ /.test(part))) {
      counts.className = 'drawStats'
      counts.replaceChildren(
        ...parts.map((part) => {
          const tile = document.createElement('span')
          const n = document.createElement('b')
          n.textContent = part.split(' ')[0]
          tile.append(n, part.slice(n.textContent.length))
          return tile
        }),
      )
      article.prepend(counts)
    }
  }
  const action = Array.from(article.querySelectorAll(':scope > p')).find((p) =>
    p.textContent?.startsWith('Magic Action'),
  )
  const took = action?.textContent?.match(/settlement · (\d+ s) from scoring/)?.[1]
  if (action && took) {
    const details = document.createElement('details')
    const summary = document.createElement('summary')
    summary.textContent = 'Magic Action settlement · ' + took
    action.replaceWith(details)
    details.append(summary, action)
  }
  for (const wave of article.querySelectorAll<HTMLElement>(':scope > .siren')) {
    const speed = wave.querySelector('summary b')?.firstChild?.textContent || ''
    wave.dataset.speed = speed.trim().toLowerCase()
  }
  const finish = article.querySelector('#runnerFinish')?.closest('details')
  if (finish) {
    article.querySelector(':scope > details')?.before(finish)
    finish.open = innerWidth > 700
  }
  article.prepend(issues)
}
