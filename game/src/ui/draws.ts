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
  const callbacks = article.querySelectorAll<HTMLAnchorElement>(':scope > details:first-of-type > a')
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
  article.prepend(issues)
}
