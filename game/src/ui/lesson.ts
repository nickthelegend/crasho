import { art } from './format'
import { touchUI } from './guide'
import { store } from '../save'

// Side-on cutaways use the same pad colours and creature art as the arena.
export function lessonCard(step: number) {
  const key = store.prefs.keys[5].replace('Key', '')
  const keys = [0, 2, 1, 3].map((i) => store.prefs.keys[i].replace('Key', '')).join('')
  const labels = [
    (touchUI() ? 'Drag the stick' : 'Move with ' + keys) + ' · Grab the toy',
    'Cross the blue stripe · Place',
    'Hold ' + (touchUI() ? 'the hand' : key) + ' to steal',
    'Climb the green ramp · Stay until clear',
  ]
  const toy = '<image href="' + art(step === 2 ? 12 : 1) + '" x="147" y="4" width="92" height="92"/>'
  const pad =
    '<ellipse cx="193" cy="97" rx="53" ry="16" fill="#34193f"/><ellipse cx="193" cy="91" rx="51" ry="15" fill="#baff49"/><ellipse cx="193" cy="91" rx="42" ry="12" fill="#ffbb28"/>'
  const scenes = [
    '<circle cx="55" cy="71" r="42" fill="#29143e99"/><circle cx="70" cy="62" r="19" fill="#fff5d9" stroke="#351d44" stroke-width="3"/>' +
      pad +
      toy,
    '<path d="M15 85H250L236 108H3Z" fill="#39baff"/><path d="M41 88V19H221V88" stroke="#b37b2c" fill="none" stroke-width="8"/>' +
      pad +
      toy,
    '<circle cx="59" cy="65" r="39" fill="#33183c"/><circle cx="59" cy="65" r="35" stroke="#fc4086" stroke-width="8" fill="none" stroke-dasharray="168 250"/><image href="' +
      art(12) +
      '" x="33" y="39" width="52" height="52"/>' +
      pad +
      toy,
    '<path d="M5 78H135V117H5Z" fill="#eb2748"/><path d="M32 116L161 37H247V117Z" fill="#1b9749"/><path d="M32 116L161 37H247" stroke="#a4f43f" stroke-width="10" fill="none"/><path d="M74 96L106 76M115 71L147 51" stroke="white" stroke-width="5"/><circle cx="205" cy="25" r="19" fill="#baff45"/><path d="M195 25l8 8 13-17" stroke="#30153e" stroke-width="6" fill="none"/>',
  ]
  return (
    '<svg aria-hidden="true" style="width:min(265px,80%);height:144px" viewBox="0 0 260 125">' +
    scenes[step] +
    '</svg><h3>' +
    labels[step] +
    '</h3>'
  )
}
