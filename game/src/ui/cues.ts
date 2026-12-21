import { cast, type Notice } from '../game/state'
const AWARD = 64
export const scores = {
  crash: ['CRASH!', [55, 50, 41], '#ff5354'],
  legend: ['LEGENDARY!', [72, 76, 79, 84, 88], '#ffdf42'],
  tag: ['BONK!', [76, 68, 71, 76, 83], '#69ffbb'],
  heist: ['HEIST BANKED!', [60, 67, 63, 70, 75], '#9dff47'],
  escape: ['CRASH SURVIVED!', [62, 69, 74, 78], '#56ffce'],
  bust: ['LIQUIDATED!', [65, 61, 54, 42], '#ff7378'],
  swap: ['MOONSWAP!', [64, 68, 72, 76, 80, 88], '#ffdc65'],
  drop: ['AIRDROP!', [76, 72, 79, 84], '#f5acff'],
  incoming: ['THE TOLYSCAR IS DROPPING!', [67, 72, 76, 79], '#ffd23a'],
  award: ['THE TOLYSCAR!', [72, 76, 79, 84, 88, 91], '#ffd23a'],
} as const
export function moment({ k, kind, msg }: Notice) {
  if (kind === 'crash') return scores.crash
  if (kind === 'incoming' && k === AWARD) return scores.incoming
  if (kind === 'gift' && k === AWARD && msg.includes('Airdrop')) return scores.award
  if (kind === 'grab' && cast[k]?.tier >= 3)
    return [cast[k].name.toUpperCase() + '!', scores.legend[1], scores.legend[2]] as const
  if (kind === 'return' && msg.startsWith('Tagged!')) return scores.tag
  if (kind === 'win' && msg.includes('Yoink')) return scores.heist
  if (kind === 'clear' && msg.startsWith('Safe')) return scores.escape
  if (kind === 'liquid') return scores.bust
  if (kind === 'gift' && msg.includes('Moonswap')) return scores.swap
  if (kind === 'gift' && msg.includes('Airdrop')) return scores.drop
}
