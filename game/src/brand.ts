// Trace the black valleys on the 1536 × 1024 master. Keeping the letters on
// the same canvas means the join points stay registered at any viewport size.
const seams = [
  [
    [0, 0],
    [0, 1024],
  ],
  [
    [317, 0],
    [317, 308],
    [340, 372],
    [328, 523],
    [337, 613],
    [322, 694],
    [322, 1024],
  ],
  [
    [564, 0],
    [564, 327],
    [573, 407],
    [537, 591],
    [550, 619],
    [534, 694],
    [534, 1024],
  ],
  [
    [752, 0],
    [752, 313],
    [739, 373],
    [783, 615],
    [803, 693],
    [803, 1024],
  ],
  [
    [949, 0],
    [949, 306],
    [953, 485],
    [974, 542],
    [946, 676],
    [946, 1024],
  ],
  [
    [1210, 0],
    [1210, 330],
    [1180, 446],
    [1175, 532],
    [1190, 628],
    [1206, 686],
    [1206, 1024],
  ],
  [
    [1536, 0],
    [1536, 1024],
  ],
]
// The wordmark shares one outline. Complete the left arc of the O in flight.
const rim = `<svg class="o-rim" viewBox="0 0 1536 1024">
  <path d="M1270 296 C1104 345 1100 632 1250 724 L1325 609 L1325 340 Z" fill="black" />
  <path d="M1265 308 C1119 355 1111 620 1246 711" fill="none" stroke="#fff8e7" stroke-width="10" />
</svg>`
function letter(i: number) {
  // A two-pixel overlap prevents daylight between antialiased black edges.
  const contour = [...seams[i], ...seams[i + 1].map(([x, y]) => [x + 2, y]).reverse()]
    .map(([x, y]) => x / 15.36 + '% ' + y / 10.24 + '%')
    .join(',')
  const origin = (seams[i][0][0] + seams[i + 1][0][0]) / 30.72
  return `<div class="glyph ${i < 4 ? 'rise' : 'slam'}" style="transform-origin:${origin}% 72%;animation-delay:${[0, 95, 190, 285, 440, 555][i]}ms">
    ${i === 5 ? rim : ''}
    <img src="./brand/wordmark.webp" alt="" style="clip-path:polygon(${contour})">
  </div>`
}

export function brand() {
  return `<div class="landing">
    <div class="lockup">
      <div class="entrance" aria-hidden="true">
        <div class="peek-window"><img class="peek" src="./brand/logo.webp" alt=""></div>
        <div class="type-line">${Array.from('CRASHO', (_, i) => letter(i)).join('')}</div>
        <div class="splash">${[71, 47, 86, 33, 59, 96]
          .map(
            (angle, i) =>
              `<i style="--angle:${angle}deg;--arc:${[4, 5, 3, 4, 6, 5][i]};animation-delay:${795 + i * 13}ms"></i>`,
          )
          .join('')}</div>
      </div>
      <div class="grip">
        <img class="master" src="./brand/logo.webp" alt="CRASHO" draggable="false">
        <svg class="lids" aria-hidden="true" viewBox="0 0 1536 1024">
          <defs><radialGradient id="lid" cy=".38" r=".65">
            <stop stop-color="#ffb47f"/><stop offset=".67" stop-color="#ef9162"/><stop offset="1" stop-color="#ad5134"/>
          </radialGradient></defs>
          <g fill="url(#lid)">
            <path d="M883 284Q921 276 964 283C966 329 884 334 883 284Z"/>
            <path d="M1004 283Q1044 276 1083 284C1083 333 1004 330 1004 283Z"/>
          </g>
          <path d="M884 286C889 330 957 328 963 286 M1005 286C1011 328 1077 330 1082 286" fill="none" stroke="#612918" stroke-width="5" stroke-linecap="round"/>
        </svg>
        <div class="buzz" aria-hidden="true">
          <img src="./brand/logo.webp" alt="">
          <svg viewBox="0 0 1536 1024" fill="none" stroke-linecap="round">
            <path d="M717 300q-10 21-3 40 M689 287q-17 31-7 64" stroke="#231633" stroke-width="20"/>
            <path d="M717 300q-10 21-3 40 M689 287q-17 31-7 64" stroke="#ffef95" stroke-width="10"/>
          </svg>
        </div>
      </div>
    </div>
    <span class="margin-call">MARGIN CALL!</span>
  </div>`
}
