export function keyId(keys: readonly string[], code: string) {
  const n = keys.indexOf(code)
  return n >= 0 ? n : ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(code)
}
export const touchUI = () => innerWidth < 768 || matchMedia('(pointer: coarse)').matches
