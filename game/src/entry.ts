import { Buffer } from 'buffer'
Object.assign(globalThis, { Buffer })
const mode = new URLSearchParams(location.search).get('online')
if (mode === 'bots' || mode === 'pvp')
  import('./online')
    .then(({ start }) => start(mode))
    .catch(() => {
      document.body.textContent = 'Unable to load the online game. Reload to retry.'
    })
else void import('./main')
