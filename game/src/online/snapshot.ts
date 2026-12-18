import { P, PROGRAM_ID, decodeRoom, decodeAvatar, decodeHome, type CrashoClient } from '@crasho/sdk'
import { PublicKey } from '@solana/web3.js'
import type { Access, Match } from './network'

// Read all 17 accounts at one confirmed bank. Derive addresses locally before
// decoding or trusting a seat supplied by matchmaking (including /rooms).
export async function snapshot(client: CrashoClient, owner: Access['session']['owner'], m: Match) {
  const room = P.room(m.roomId)
  if (
    String(room) !== m.room ||
    m.seat < 0 ||
    m.seat >= m.players.length ||
    m.players.length > 8 ||
    m.players[m.seat] !== String(owner) ||
    String(P.avatar(room, m.seat)) !== m.avatar ||
    String(P.home(owner)) !== m.home
  )
    throw Error('Matchmaker returned the wrong room or seat.')
  const avatars = P.avatars(room)
  const homes = avatars.map((_, i) =>
    i < m.players.length ? P.home(new PublicKey(m.players[i])) : P.botHome(room, i),
  )
  const rows = await client.er.getMultipleAccountsInfo([room, ...avatars, ...homes], 'confirmed')
  if (rows.some((row) => !row?.owner.equals(PROGRAM_ID)))
    throw Error('Room delegation is not ready on the rollup.')
  const r = decodeRoom(client.program, room, rows[0]!.data)
  const av = avatars.map((key, i) => decodeAvatar(client.program, key, rows[i + 1]!.data))
  const bases = homes.map((key, i) => decodeHome(client.program, key, rows[i + 9]!.data))
  if (
    r.id !== m.roomId ||
    r.mode !== m.mode ||
    r.humans !== m.players.length ||
    m.players.some((p, i) => String(r.players[i]) !== p) ||
    av.some((a, i) => a.seat !== i || !a.room.equals(room)) ||
    !av[m.seat].authority.equals(owner) ||
    !bases[m.seat].owner.equals(owner) ||
    homes.some((key, i) => !key.equals(r.homes[i]))
  )
    throw Error('Room, seat or Home address mismatch.')
  if (r.status === 'live' && !bases[m.seat].inRoom.equals(room))
    throw Error('Home delegation is not ready.')
  return { r, av, homes: bases }
}
