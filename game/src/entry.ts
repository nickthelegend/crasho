import { Buffer } from 'buffer'
Object.assign(globalThis, { Buffer })
const mode = new URLSearchParams(location.search).get('online')
if (mode === 'bots' || mode === 'pvp')
  import('./online')
    .then(({ start }) => {
      document.querySelector('#loading')?.remove()
      start(mode)
    })
    .catch(() => {
      document.body.textContent = 'Unable to load the online game. Reload to retry.'
    })
else if (/(?:practice|replay)/.test(location.search)) void import('./main')
else
  void import('./opening')
    .then(({ openTitle }) => openTitle())
    .catch(() => {
      document.body.innerHTML = '<p>Could not load Degen Street. Enable WebGL and reload.</p>'
    })
