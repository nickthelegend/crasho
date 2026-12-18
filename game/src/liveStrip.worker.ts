// Keep public lobby polling independent of the WebGL render loop. An unavailable
// matchmaker is a normal state for someone opening the game to play Practice.
async function read(url: string) {
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(9000) })
  if (!res.ok) throw Error('Offline')
  return res.json()
}
self.onmessage = async ({ data: server }) => {
  try {
    const [rooms, week] = await Promise.all([
      read(server + '/rooms'),
      read(server + '/week').catch(() => null),
    ])
    const live = rooms.live.filter((room: { status: string }) => room.status === 'live')
    const people = new Set(live.flatMap((room: { players: string[] }) => room.players)).size
    self.postMessage({ people, rooms: live.length, coinWen: week?.coinWen })
  } catch {
    self.postMessage(null)
  }
}
export {}
