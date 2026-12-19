export function restMessage(seconds = Math.ceil((86400000 - (Date.now() % 86400000)) / 1000)) {
  const minutes = Math.ceil(seconds / 60)
  return (
    'Devnet rooms rest until 00:00 UTC (in ' +
    Math.floor(minutes / 60) +
    ' h ' +
    (minutes % 60) +
    ' m) · Practice is open'
  )
}

// Only the host log needs the failing phase and attempt number.
export function quotaError(message: string, seconds?: number) {
  return /sponsorship limit|devnet rooms rest/i.test(message) ? restMessage(seconds) : undefined
}
