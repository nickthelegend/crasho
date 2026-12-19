export const touchUI = () => innerWidth < 768 || matchMedia('(pointer: coarse)').matches
export function controlsCopy() {
  return (
    '<p>' +
    (touchUI()
      ? 'Left stick to run · Drag to look · Tap ⇈ (double chevron) to jump. Tap the hand to grab, place or tag. Hold it to steal.'
      : 'WASD to run · Drag to look · Space to jump. Press E to grab, place or tag. Hold E to steal.') +
    '</p><p>Bring a brainrot home to earn Wen. Raid on the same floor as the prize. Climb a green candle when lava comes.</p>'
  )
}
