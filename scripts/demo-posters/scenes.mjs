// One illustrated scene per demo title, in a 100×150 poster space.
// `focus` is the y the 16:9 backdrop crop centres on; `light` posters use a
// dark title (`ink`) and skip the bottom shade.

/** Deterministic pseudo-random numbers, so re-running draws the same art. */
function rng(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32)
}
const range = (n) => Array.from({ length: n }, (_, i) => i)
const lg = (id, stops, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`
const rg = (id, stops, cx = 0.5, cy = 0.5, r = 0.5) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`
const blur = (id, d) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${d}"/></filter>`

function stars(seed, n, { y0 = 0, y1 = 150, color = '#fff', max = 0.45 } = {}) {
  const r = rng(seed)
  return range(n)
    .map(() => `<circle cx="${(r() * 100).toFixed(2)}" cy="${(y0 + r() * (y1 - y0)).toFixed(2)}" r="${(0.08 + r() * max * 0.5).toFixed(2)}" fill="${color}" opacity="${(0.3 + r() * 0.7).toFixed(2)}"/>`)
    .join('')
}

function skyline(seed, { y, color, minH = 6, maxH = 26, windows = null, x0 = -5, x1 = 105 }) {
  const r = rng(seed)
  let x = x0
  let out = ''
  while (x < x1) {
    const w = 3 + r() * 7
    const h = minH + r() * (maxH - minH)
    out += `<rect x="${x.toFixed(2)}" y="${(y - h).toFixed(2)}" width="${(w + 0.2).toFixed(2)}" height="${(h + 60).toFixed(2)}" fill="${color}"/>`
    if (windows) {
      for (let wy = y - h + 2; wy < y - 1; wy += 2.2)
        for (let wx = x + 0.8; wx < x + w - 0.8; wx += 1.6) if (r() < 0.18) out += `<rect x="${wx.toFixed(2)}" y="${wy.toFixed(2)}" width="0.6" height="0.8" fill="${windows}" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`
    }
    x += w
  }
  return out
}

/** A simple standing human silhouette, feet at (x, y), `h` tall. */
function figure(x, y, h, color, { armsUp = false } = {}) {
  const s = h / 10
  const arms = armsUp
    ? `<path d="M${x - 0.9 * s} ${y - 6.6 * s} L${x - 3.6 * s} ${y - 10.4 * s} M${x + 0.9 * s} ${y - 6.6 * s} L${x + 3.6 * s} ${y - 10.4 * s}" stroke="${color}" stroke-width="${0.9 * s}" stroke-linecap="round"/>`
    : `<path d="M${x - 1.2 * s} ${y - 6.8 * s} L${x - 1.9 * s} ${y - 3.6 * s} M${x + 1.2 * s} ${y - 6.8 * s} L${x + 1.9 * s} ${y - 3.6 * s}" stroke="${color}" stroke-width="${0.8 * s}" stroke-linecap="round"/>`
  return `<g>
    <circle cx="${x}" cy="${y - 8.6 * s}" r="${1.1 * s}" fill="${color}"/>
    <path d="M${x - 1.3 * s} ${y - 7.3 * s} Q${x} ${y - 7.8 * s} ${x + 1.3 * s} ${y - 7.3 * s} L${x + 1.1 * s} ${y - 3.4 * s} L${x - 1.1 * s} ${y - 3.4 * s} Z" fill="${color}"/>
    <path d="M${x - 0.6 * s} ${y - 3.6 * s} L${x - 0.8 * s} ${y} M${x + 0.6 * s} ${y - 3.6 * s} L${x + 0.8 * s} ${y}" stroke="${color}" stroke-width="${0.8 * s}" stroke-linecap="round"/>
    ${arms}
  </g>`
}

export const SCENES = {
  inception: {
    kicker: '2010 · BİLİM KURGU',
    lines: ['INCEPTION'],
    focus: 66,
    base: '#0c121b',
    art: `
      <defs>
        ${lg('sky', [[0, '#2a3e55'], [0.55, '#142131'], [1, '#080b10']])}
        ${lg('metal', [[0, '#f3dca0'], [0.5, '#b98a3e'], [1, '#5b3f17']], 1, 0)}
        ${rg('glow', [[0, '#f0c36b', 0.45], [1, '#f0c36b', 0]])}
      </defs>
      <rect width="100" height="150" fill="url(#sky)"/>
      <g transform="rotate(180 50 40)" opacity="0.55">${skyline(11, { y: 40, color: '#0b131d', minH: 4, maxH: 30, windows: '#e9c27a' })}</g>
      ${range(5).map((i) => `<rect x="${50 - 34 + i * 5}" y="${66 - 34 + i * 5}" width="${68 - i * 10}" height="${68 - i * 10}" fill="none" stroke="#d9b46a" stroke-width="0.25" opacity="${0.55 - i * 0.07}" transform="rotate(${i * 9 - 6} 50 66)"/>`).join('')}
      <circle cx="50" cy="78" r="22" fill="url(#glow)"/>
      <rect x="0" y="93" width="100" height="57" fill="#07090d"/>
      <rect x="0" y="92.6" width="100" height="0.5" fill="#d9b46a" opacity="0.5"/>
      <ellipse cx="50" cy="93" rx="9" ry="1.2" fill="#000" opacity="0.7"/>
      <g transform="rotate(-8 50 92)">
        <rect x="49.3" y="70" width="1.4" height="6" rx="0.4" fill="#e7cc8c"/>
        <ellipse cx="50" cy="77" rx="7.5" ry="2" fill="#d6ad62"/>
        <path d="M42.5 77 Q50 80 57.5 77 L50.4 92 L49.6 92 Z" fill="url(#metal)"/>
        <path d="M42.5 77 Q50 79.4 57.5 77" fill="none" stroke="#fff3cf" stroke-width="0.3" opacity="0.8"/>
      </g>
      <path d="M38 73 A14 5 0 0 0 62 73" fill="none" stroke="#f3dca0" stroke-width="0.25" opacity="0.5"/>
      <path d="M36 77 A15 6 0 0 0 64 77" fill="none" stroke="#f3dca0" stroke-width="0.2" opacity="0.3"/>`,
  },

  parasite: {
    kicker: '2019 · DRAM · GERİLİM',
    lines: ['PARASITE'],
    focus: 62,
    base: '#121416',
    art: `
      <defs>
        ${lg('sky', [[0, '#e4e5d6'], [1, '#c9cfb6']])}
        ${lg('dark', [[0, '#2a2d2f'], [1, '#0b0c0d']])}
      </defs>
      <rect width="100" height="150" fill="url(#dark)"/>
      <rect width="100" height="46" fill="url(#sky)"/>
      <rect y="40" width="100" height="10" fill="#6d8a4c"/>
      <rect y="40" width="100" height="1.2" fill="#88a562"/>
      <rect x="8" y="14" width="40" height="26" fill="#f4f1e6"/>
      <rect x="8" y="14" width="40" height="2" fill="#3a3d3f"/>
      ${range(4).map((i) => `<rect x="${11 + i * 9.4}" y="19" width="7.6" height="17" fill="#9db0b8" opacity="0.75"/>`).join('')}
      <circle cx="80" cy="22" r="6" fill="#f6f4ea" opacity="0.8"/>
      <path d="${(() => {
        let d = 'M100 50'
        let x = 100
        let y = 50
        while (y < 150) {
          x -= 7
          d += ` L${x} ${y} L${x} ${y + 6.5}`
          y += 6.5
        }
        return d + ` L${x - 20} 150 L100 150 Z`
      })()}" fill="#1d2022"/>
      ${range(15).map((i) => `<rect x="${100 - (i + 1) * 7}" y="${50 + i * 6.5}" width="7" height="0.6" fill="#e4e5d6" opacity="${0.5 - i * 0.03}"/>`).join('')}
      <path d="M66 69.5 Q63 66 65 63.5 Q67.5 61 70.5 62.5 Q73.5 61.5 74.6 64.5 Q76 68 72.6 69.5 Z" fill="#9a9a92"/>
      <path d="M67 65 Q69 64 70.5 65.5 M71.5 63.5 Q73 64.5 72.6 66.5" stroke="#5f605b" stroke-width="0.35" fill="none"/>
      <rect x="20" y="58" width="60" height="3.2" fill="#0b0c0d" opacity="0.9"/>`,
  },

  'the-dark-knight': {
    kicker: '2008 · AKSİYON · SUÇ',
    lines: ['THE DARK KNIGHT'],
    focus: 56,
    base: '#04060b',
    art: `
      <defs>
        ${lg('sky', [[0, '#04060b'], [0.6, '#0f1a2b'], [1, '#2b1a10']])}
        ${rg('fire', [[0, '#ff8a2a', 0.9], [0.5, '#c2410c', 0.45], [1, '#c2410c', 0]], 0.5, 0.5, 0.5)}
        ${lg('silver', [[0, '#f5f7fa'], [0.5, '#a7b0bb'], [1, '#5d6670']], 1, 1)}
        ${lg('burnt', [[0, '#3a2a1e'], [1, '#0e0906']], 1, 1)}
        ${blur('soft', 2.4)}
        <clipPath id="right"><rect x="50" y="0" width="60" height="150"/></clipPath>
      </defs>
      <rect width="100" height="150" fill="url(#sky)"/>
      <ellipse cx="68" cy="102" rx="36" ry="22" fill="url(#fire)"/>
      <path d="M62 100 C55 80 75 70 66 50 C60 38 70 30 64 18" stroke="#1e2733" stroke-width="10" fill="none" opacity="0.6" filter="url(#soft)"/>
      ${skyline(4, { y: 112, color: '#030407', minH: 8, maxH: 38, windows: '#f6b26b' })}
      <g transform="rotate(-14 50 54)">
        <circle cx="50" cy="54" r="19" fill="url(#silver)"/>
        <circle cx="50" cy="54" r="19" fill="url(#burnt)" clip-path="url(#right)"/>
        <circle cx="50" cy="54" r="16.5" fill="none" stroke="#fff" stroke-width="0.4" opacity="0.5"/>
        <circle cx="50" cy="54" r="19" fill="none" stroke="#2b3138" stroke-width="0.6"/>
        <path d="M53 41 L56 47 L54 52 L59 57 L56 63 L60 69" stroke="#ff8a2a" stroke-width="0.4" fill="none" opacity="0.8"/>
        <path d="M50 35 L50 73" stroke="#000" stroke-width="0.3" opacity="0.4"/>
      </g>`,
  },

  interstellar: {
    kicker: '2014 · BİLİM KURGU',
    lines: ['INTERSTELLAR'],
    focus: 60,
    base: '#000',
    art: `
      <defs>
        ${lg('ring', [[0, '#ffb547', 0.1], [0.3, '#ffe2a8'], [0.5, '#ffffff'], [0.7, '#ffe2a8'], [1, '#ffb547', 0.1]], 1, 0)}
        ${rg('halo', [[0.55, '#ffd38a', 0], [0.68, '#ffd38a', 0.85], [0.8, '#ff9d3a', 0.25], [1, '#ff9d3a', 0]])}
        ${lg('sea', [[0, '#9fc4d6'], [1, '#2c4a5a']])}
        ${blur('b1', 1.2)}
        ${blur('b2', 0.4)}
      </defs>
      <rect width="100" height="150" fill="#010103"/>
      ${stars(7, 160, { y1: 110 })}
      <circle cx="50" cy="56" r="30" fill="url(#halo)" filter="url(#b2)"/>
      <ellipse cx="50" cy="56" rx="40" ry="6" fill="none" stroke="url(#ring)" stroke-width="3.2" filter="url(#b1)"/>
      <circle cx="50" cy="56" r="13" fill="#000"/>
      <path d="M10 56 A40 6 0 0 0 90 56" fill="none" stroke="url(#ring)" stroke-width="2.2" filter="url(#b2)"/>
      <path d="M0 118 C18 108 30 104 50 112 C68 119 82 106 100 110 L100 150 L0 150 Z" fill="url(#sea)" opacity="0.9"/>
      <path d="M0 124 C20 118 40 126 60 120 C75 116 88 120 100 118 L100 150 L0 150 Z" fill="#1b2f3a"/>
      ${figure(30, 117, 4.2, '#e8eef2')}`,
  },

  'grand-budapest-hotel': {
    kicker: '2014 · KOMEDİ',
    lines: ['THE GRAND', 'BUDAPEST HOTEL'],
    focus: 64,
    light: true,
    paper: '#f5e8e4',
    ink: '#5a1730',
    base: '#f3c6cc',
    art: `
      <defs>
        ${lg('sky', [[0, '#f8d9d4'], [1, '#e7a9bb']])}
        ${lg('wall', [[0, '#f08fab'], [1, '#d96a8e']])}
      </defs>
      <rect width="100" height="150" fill="url(#sky)"/>
      <path d="M-5 80 L20 44 L34 60 L50 36 L70 62 L84 48 L105 76 L105 150 L-5 150 Z" fill="#c9a3c9"/>
      <path d="M20 44 L26 52 L22 51 L18 54 Z M50 36 L57 46 L52 45 L46 48 Z M84 48 L89 55 L85 54 L81 57 Z" fill="#fff"/>
      <path d="M-5 96 L25 70 L50 84 L78 66 L105 90 L105 150 L-5 150 Z" fill="#a98bbd"/>
      <path d="M-5 104 L105 104 L105 150 L-5 150 Z" fill="#f5e8e4"/>
      <g>
        <rect x="22" y="64" width="56" height="40" fill="url(#wall)"/>
        <rect x="10" y="74" width="14" height="30" fill="#e7809f"/>
        <rect x="76" y="74" width="14" height="30" fill="#e7809f"/>
        <path d="M22 64 L50 50 L78 64 Z" fill="#c4507a"/>
        <rect x="44" y="52" width="12" height="5" fill="#f9e3a5"/>
        <path d="M10 74 L17 69 L24 74 Z M76 74 L83 69 L90 74 Z" fill="#c4507a"/>
        ${range(4).map((r) => range(7).map((c) => `<rect x="${25.2 + c * 7.4}" y="${67.5 + r * 8}" width="3.6" height="5" rx="1.6" fill="#7e2b4c" opacity="0.85"/>`).join('')).join('')}
        ${range(3).map((r) => range(2).map((c) => `<rect x="${12.6 + c * 5.4 + (c ? 0 : 0)}" y="${77 + r * 8}" width="2.6" height="4.4" fill="#7e2b4c" opacity="0.8"/><rect x="${78.6 + c * 5.4}" y="${77 + r * 8}" width="2.6" height="4.4" fill="#7e2b4c" opacity="0.8"/>`).join('')).join('')}
        <rect x="45" y="94" width="10" height="10" fill="#5a1730"/>
        <rect x="40" y="92" width="20" height="2" fill="#f9e3a5"/>
      </g>
      <path d="M90 104 L104 86" stroke="#5a1730" stroke-width="0.5"/>
      <rect x="95" y="91" width="4" height="3" fill="#f2b84b" transform="rotate(-50 97 92)"/>
      ${stars(3, 60, { y1: 104, color: '#ffffff', max: 0.7 })}`,
  },

  whiplash: {
    kicker: '2014 · DRAM · MÜZİK',
    lines: ['WHIPLASH'],
    focus: 82,
    base: '#050403',
    ink: '#f5c26b',
    art: `
      <defs>
        ${lg('beam', [[0, '#fff3d6', 0.55], [1, '#fff3d6', 0]])}
        ${rg('cym', [[0, '#fff1b8'], [0.35, '#e7b24f'], [0.8, '#9a6619'], [1, '#5a3a0c']])}
        ${lg('drum', [[0, '#7a1612'], [0.5, '#c8322a'], [1, '#4c0c09']], 1, 0)}
        ${blur('b', 0.6)}
      </defs>
      <rect width="100" height="150" fill="#060504"/>
      <path d="M40 -5 L60 -5 L92 130 L8 130 Z" fill="url(#beam)" opacity="0.5"/>
      <line x1="62" y1="66" x2="70" y2="125" stroke="#6b6b6b" stroke-width="0.7"/>
      <ellipse cx="60" cy="64" rx="27" ry="5.5" fill="url(#cym)" transform="rotate(-10 60 64)"/>
      ${range(5).map((i) => `<ellipse cx="60" cy="64" rx="${5 + i * 4.5}" ry="${1 + i * 0.9}" fill="none" stroke="#fff4c8" stroke-width="0.15" opacity="0.5" transform="rotate(-10 60 64)"/>`).join('')}
      <ellipse cx="60" cy="64" rx="2" ry="0.6" fill="#3a2508" transform="rotate(-10 60 64)"/>
      <rect x="22" y="96" width="40" height="18" fill="url(#drum)"/>
      <ellipse cx="42" cy="96" rx="20" ry="4.4" fill="#e9e2d0"/>
      <ellipse cx="42" cy="96" rx="20" ry="4.4" fill="none" stroke="#bfbfbf" stroke-width="0.8"/>
      <ellipse cx="42" cy="114" rx="20" ry="4.4" fill="#4c0c09"/>
      ${range(6).map((i) => `<line x1="${25 + i * 6.8}" y1="98" x2="${25 + i * 6.8}" y2="116" stroke="#d9d9d9" stroke-width="0.4"/>`).join('')}
      <line x1="18" y1="70" x2="46" y2="93" stroke="#e8c48a" stroke-width="1.2" stroke-linecap="round"/>
      <line x1="70" y1="78" x2="40" y2="93.5" stroke="#e8c48a" stroke-width="1.2" stroke-linecap="round"/>
      ${[[46, 89, 0.9], [50, 86, 0.6], [38, 88, 0.5], [53, 90, 0.45]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f5c26b" opacity="0.9"/>`).join('')}
      <circle cx="47.5" cy="96.5" r="1.2" fill="#9b1c16" opacity="0.8" filter="url(#b)"/>`,
  },

  'la-la-land': {
    kicker: '2016 · MÜZİKAL · ROMANTİK',
    lines: ['LA LA LAND'],
    focus: 86,
    base: '#1d1440',
    ink: '#fbe7b5',
    art: `
      <defs>
        ${lg('sky', [[0, '#1c1546'], [0.45, '#43307f'], [0.72, '#9b62b8'], [0.9, '#f0a7b4']])}
        ${rg('lamp', [[0, '#fff2bf'], [0.3, '#ffd977', 0.6], [1, '#ffd977', 0]])}
      </defs>
      <rect width="100" height="150" fill="url(#sky)"/>
      ${stars(21, 110, { y1: 80, max: 0.6 })}
      <circle cx="78" cy="22" r="5" fill="#fff6dc"/>
      <path d="M0 104 C20 96 34 100 52 94 C70 88 84 96 100 92 L100 150 L0 150 Z" fill="#241a4a"/>
      ${(() => {
        const r = rng(9)
        return range(70).map(() => `<circle cx="${(r() * 100).toFixed(1)}" cy="${(100 + r() * 14).toFixed(1)}" r="${(0.15 + r() * 0.25).toFixed(2)}" fill="${r() < 0.5 ? '#ffd977' : '#9fd4ff'}" opacity="0.85"/>`).join('')
      })()}
      <path d="M0 116 L100 112 L100 150 L0 150 Z" fill="#120c2b"/>
      <circle cx="24" cy="70" r="14" fill="url(#lamp)"/>
      <rect x="23.4" y="70" width="1.2" height="45" fill="#0c0820"/>
      <path d="M21 70 L27 70 L26 66 L22 66 Z" fill="#0c0820"/>
      <circle cx="24" cy="69" r="1.3" fill="#fff6cf"/>
      <rect x="19" y="113.5" width="10" height="1.6" fill="#0c0820"/>
      <g transform="translate(46 115)">
        <circle cx="0" cy="-9.2" r="1.1" fill="#0c0820"/>
        <path d="M-1.2 -8 L1.4 -8 L1 -4 L-1 -4 Z M-0.6 -4 L-1.4 0 M0.6 -4 L1.2 0 M1.2 -7.6 L4.2 -9.6" stroke="#0c0820" stroke-width="0.8" fill="#0c0820" stroke-linecap="round"/>
        <circle cx="6" cy="-10.4" r="1.1" fill="#f1c94b"/>
        <path d="M5 -9.2 L7 -9.2 L10 -2.4 L3 -2.4 Z" fill="#f1c94b"/>
        <path d="M5.6 -2.4 L5.2 0 M7 -2.4 L8.2 0 M4.8 -8.8 L3.6 -9.6" stroke="#f1c94b" stroke-width="0.7" stroke-linecap="round"/>
      </g>`,
  },

  'mad-max-fury-road': {
    kicker: '2015 · AKSİYON · MACERA',
    lines: ['MAD MAX', 'FURY ROAD'],
    focus: 82,
    base: '#2a120a',
    art: `
      <defs>
        ${lg('sky', [[0, '#f6b04a'], [0.6, '#e2642e'], [1, '#8c2a17']])}
        ${lg('sand', [[0, '#d9853b'], [1, '#6e2c12']])}
        ${blur('dust', 2.2)}
      </defs>
      <rect width="100" height="150" fill="url(#sky)"/>
      <circle cx="44" cy="70" r="27" fill="#ffe1a0" opacity="0.92"/>
      <g filter="url(#dust)" opacity="0.85">
        <ellipse cx="80" cy="76" rx="30" ry="22" fill="#a7472a"/>
        <ellipse cx="92" cy="58" rx="22" ry="18" fill="#7a3220"/>
        <ellipse cx="70" cy="92" rx="34" ry="10" fill="#c45a2c"/>
      </g>
      <path d="M-5 98 C20 92 40 96 60 93 C78 90 92 95 105 93 L105 150 L-5 150 Z" fill="url(#sand)"/>
      <path d="M-5 112 C25 106 50 114 105 106 L105 150 L-5 150 Z" fill="#5a2410" opacity="0.8"/>
      <g filter="url(#dust)"><ellipse cx="60" cy="96" rx="20" ry="3" fill="#e9a35c" opacity="0.8"/></g>
      <g transform="translate(22 92)" fill="#1a0b06">
        <rect x="0" y="-5" width="16" height="4.2"/>
        <rect x="16" y="-7" width="6" height="6.2"/>
        <rect x="18" y="-6.2" width="3" height="2" fill="#2e6f78"/>
        <rect x="-10" y="-4" width="10" height="3"/>
        ${[-8, -2, 4, 11, 19].map((x) => `<circle cx="${x}" cy="0" r="1.6"/>`).join('')}
        <rect x="20" y="-10" width="0.6" height="3"/>
      </g>`,
  },

  'get-out': {
    kicker: '2017 · KORKU · GİZEM',
    lines: ['GET OUT'],
    focus: 50,
    base: '#000',
    art: `
      <defs>
        ${rg('tea', [[0, '#3b1f10'], [1, '#8a5a34']])}
        ${lg('void', [[0, '#000'], [1, '#060606']])}
      </defs>
      <rect width="100" height="150" fill="url(#void)"/>
      ${range(9).map((i) => `<circle cx="50" cy="46" r="${26 + i * 7}" fill="none" stroke="#fff" stroke-width="0.12" opacity="${0.22 - i * 0.022}"/>`).join('')}
      <ellipse cx="50" cy="46" rx="25" ry="25" fill="#e9e6df"/>
      <ellipse cx="50" cy="46" rx="21" ry="21" fill="#f8f7f3"/>
      <circle cx="50" cy="46" r="15" fill="#f1efe9"/>
      <circle cx="50" cy="46" r="12.5" fill="url(#tea)"/>
      <path d="${(() => {
        let d = ''
        for (let t = 0; t < 26; t += 0.2) {
          const r = 0.5 + t * 0.44
          const x = 50 + Math.cos(t) * r
          const y = 46 + Math.sin(t) * r
          d += (d ? ' L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2)
        }
        return d
      })()}" fill="none" stroke="#d9b48a" stroke-width="0.35" opacity="0.85"/>
      <path d="M60 41 L82 26" stroke="#c9c9c9" stroke-width="1.4" stroke-linecap="round"/>
      <ellipse cx="57.5" cy="42.8" rx="2.4" ry="1.4" fill="#d8d8d8" transform="rotate(-34 57.5 42.8)"/>
      <path d="M74 46 Q82 46 80 54 Q78 58 73 56" fill="none" stroke="#e9e6df" stroke-width="2"/>
      <g transform="rotate(160 50 104)">${figure(50, 108, 7, '#f4f4f4', { armsUp: true })}</g>
      <circle cx="80" cy="132" r="0.9" fill="#d61f26"/>`,
  },

  'knives-out': {
    kicker: '2019 · GİZEM · KOMEDİ',
    lines: ['KNIVES OUT'],
    focus: 66,
    base: '#1a0e09',
    art: `
      <defs>
        ${lg('bg', [[0, '#3d2116'], [1, '#110906']])}
        ${lg('blade', [[0, '#f4f4f4'], [0.5, '#b9bec4'], [1, '#6b7079']], 1, 0)}
        ${rg('warm', [[0, '#ffb35c', 0.5], [1, '#ffb35c', 0]])}
      </defs>
      <rect width="100" height="150" fill="url(#bg)"/>
      <circle cx="50" cy="64" r="30" fill="url(#warm)"/>
      ${range(28)
        .map((i) => {
          const a = (i / 28) * 360
          return `<g transform="rotate(${a} 50 64)"><path d="M50 ${64 - 15} L48.9 ${64 - 26} L51.1 ${64 - 26} Z" fill="url(#blade)"/><rect x="48.7" y="${64 - 34}" width="2.6" height="8" rx="0.8" fill="${i % 3 === 0 ? '#5a2f1c' : '#2b1a12'}"/><rect x="48.2" y="${64 - 26.3}" width="3.6" height="0.8" fill="#c9a46a"/></g>`
        })
        .join('')}
      <path d="M41 69 L41 61 L45 57 L50 53 L55 57 L59 61 L59 69 Z" fill="#120a07"/>
      <path d="M44 58 L44 54 L45.6 54 L45.6 56.4 Z" fill="#120a07"/>
      ${[[44, 62], [47.4, 62], [52.6, 62], [56, 62], [49.2, 57.5]].map(([x, y]) => `<rect x="${x - 0.6}" y="${y}" width="1.2" height="1.6" fill="#ffc46b"/>`).join('')}
      ${(() => {
        const r = rng(5)
        return range(26).map(() => `<path d="M0 0 Q1 -1.2 2 0 Q1 1.2 0 0 Z" fill="${['#c2571f', '#e0892f', '#8f2f14'][Math.floor(r() * 3)]}" transform="translate(${(r() * 100).toFixed(1)} ${(r() * 140).toFixed(1)}) rotate(${(r() * 360).toFixed(0)}) scale(${(0.8 + r()).toFixed(2)})" opacity="0.85"/>`).join('')
      })()}`,
  },

  'spider-verse': {
    kicker: '2018 · ANİMASYON · AKSİYON',
    lines: ['SPIDER-MAN', 'INTO THE SPIDER-VERSE'],
    focus: 64,
    base: '#14051e',
    art: `
      <defs>
        ${lg('bg', [[0, '#25062f'], [1, '#08020d']])}
        <pattern id="dots" width="2.4" height="2.4" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r="0.55" fill="#ff2e88"/></pattern>
        <pattern id="dots2" width="2" height="2" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.4" fill="#22e3ff"/></pattern>
      </defs>
      <rect width="100" height="150" fill="url(#bg)"/>
      <circle cx="74" cy="36" r="24" fill="url(#dots)" opacity="0.55"/>
      <circle cx="22" cy="96" r="20" fill="url(#dots2)" opacity="0.4"/>
      <g transform="rotate(-16 50 110)">
        <g transform="translate(-1.2 0)" opacity="0.7">${skyline(31, { y: 130, color: '#22e3ff', minH: 14, maxH: 60, x0: -20, x1: 120 })}</g>
        <g transform="translate(1.2 0)" opacity="0.7">${skyline(31, { y: 130, color: '#ff2e88', minH: 14, maxH: 60, x0: -20, x1: 120 })}</g>
        ${skyline(31, { y: 130, color: '#0d0414', minH: 14, maxH: 60, windows: '#ffe14d', x0: -20, x1: 120 })}
      </g>
      ${range(14).map((i) => `<line x1="50" y1="-4" x2="${-10 + i * 9.5}" y2="40" stroke="#fff" stroke-width="0.12" opacity="0.5"/>`).join('')}
      <line x1="50" y1="-4" x2="50" y2="52" stroke="#fff" stroke-width="0.25" opacity="0.8"/>
      <g transform="rotate(180 50 60)">
        <g transform="translate(-0.8 0)" opacity="0.8">${figure(50, 66, 11, '#22e3ff', { armsUp: true })}</g>
        <g transform="translate(0.8 0)" opacity="0.8">${figure(50, 66, 11, '#ff2e88', { armsUp: true })}</g>
        ${figure(50, 66, 11, '#0d0414', { armsUp: true })}
      </g>
      <path d="M12 30 Q18 24 22 30 Q26 36 20 38 Q14 40 12 30 Z" fill="#ffe14d" opacity="0.9"/>
      <circle cx="26" cy="26" r="1.2" fill="#ffe14d"/><circle cx="9" cy="40" r="0.8" fill="#ffe14d"/>`,
  },

  'shawshank-redemption': {
    kicker: '1994 · DRAM',
    lines: ['THE SHAWSHANK', 'REDEMPTION'],
    focus: 76,
    base: '#0b1117',
    art: `
      <defs>
        ${lg('sky', [[0, '#5a7385'], [0.45, '#22303c'], [1, '#0a0f14']])}
        ${lg('shaft', [[0, '#e9f2f7', 0.55], [1, '#e9f2f7', 0]])}
        ${lg('water', [[0, '#3c5566'], [1, '#0a0f14']])}
      </defs>
      <rect width="100" height="150" fill="url(#sky)"/>
      <path d="M38 -5 L62 -5 L72 100 L28 100 Z" fill="url(#shaft)" opacity="0.6"/>
      ${(() => {
        const r = rng(13)
        return range(190).map(() => {
          const x = r() * 110 - 5
          const y = r() * 150
          return `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x - 1.4).toFixed(1)}" y2="${(y + 6 + r() * 4).toFixed(1)}" stroke="#cfe0ea" stroke-width="0.14" opacity="${(0.2 + r() * 0.45).toFixed(2)}"/>`
        }).join('')
      })()}
      <rect x="0" y="86" width="100" height="10" fill="#151d24"/>
      ${range(12).map((i) => `<rect x="${i * 8.6}" y="83" width="5" height="3" fill="#151d24"/>`).join('')}
      <rect x="0" y="96" width="100" height="54" fill="url(#water)"/>
      ${figure(50, 102, 20, '#05080b', { armsUp: true })}
      <g transform="scale(1 -0.45) translate(0 -330)" opacity="0.3">${figure(50, 102, 20, '#cfe0ea', { armsUp: true })}</g>
      ${range(4).map((i) => `<ellipse cx="50" cy="103" rx="${6 + i * 5}" ry="${0.8 + i * 0.5}" fill="none" stroke="#cfe0ea" stroke-width="0.18" opacity="${0.45 - i * 0.1}"/>`).join('')}`,
  },

  'pulp-fiction': {
    kicker: '1994 · SUÇ',
    lines: ['PULP FICTION'],
    focus: 72,
    base: '#120404',
    ink: '#ffd84a',
    art: `
      <defs>
        ${lg('bg', [[0, '#b8231b'], [0.6, '#5a0d0a'], [1, '#120404']])}
        ${rg('gold', [[0, '#fff6c2'], [0.25, '#ffd84a', 0.9], [1, '#ffb300', 0]])}
        <clipPath id="floor"><rect x="0" y="92" width="100" height="58"/></clipPath>
      </defs>
      <rect width="100" height="150" fill="url(#bg)"/>
      ${range(16).map((i) => `<path d="M50 70 L${-40 + i * 12} -10 L${-34 + i * 12} -10 Z" fill="#ffd84a" opacity="0.08"/>`).join('')}
      <g clip-path="url(#floor)">
        <rect x="0" y="92" width="100" height="58" fill="#111"/>
        ${range(10).map((row) => range(22).map((col) => ((row + col) % 2 ? '' : (() => {
          const y0 = 92 + Math.pow(row / 10, 1.6) * 58
          const y1 = 92 + Math.pow((row + 1) / 10, 1.6) * 58
          const sx = (y) => 1 + ((y - 92) / 58) * 2.4
          const x = (c, y) => 50 + (c - 11) * 4.6 * sx(y)
          return `<path d="M${x(col, y0)} ${y0} L${x(col + 1, y0)} ${y0} L${x(col + 1, y1)} ${y1} L${x(col, y1)} ${y1} Z" fill="#cfc6ab"/>`
        })())).join('')).join('')}
      </g>
      <circle cx="50" cy="78" r="28" fill="url(#gold)"/>
      <path d="M33 80 L67 80 L64 102 L36 102 Z" fill="#1b1209"/>
      <rect x="33" y="78" width="34" height="3" fill="#2a1d10"/>
      <path d="M33 79 L38 60 L72 60 L67 79 Z" fill="#2a1d10"/>
      <path d="M35.5 78 L39.4 62 L70 62 L66 78 Z" fill="#fff1a6" opacity="0.9"/>
      <rect x="46" y="101" width="8" height="2.4" rx="1" fill="#c9a46a"/>
      <rect x="42" y="80.6" width="2" height="1.4" fill="#c9a46a"/><rect x="56" y="80.6" width="2" height="1.4" fill="#c9a46a"/>`,
  },

  'everything-everywhere': {
    kicker: '2022 · BİLİM KURGU · AKSİYON',
    lines: ['EVERYTHING', 'EVERYWHERE', 'ALL AT ONCE'],
    focus: 58,
    base: '#0c0716',
    art: `
      <defs>
        ${rg('bagel', [[0, '#3a3a3a'], [0.7, '#111'], [1, '#000']], 0.4, 0.35, 0.7)}
        ${lg('sheen', [[0, '#fff', 0.35], [1, '#fff', 0]], 1, 1)}
      </defs>
      <rect width="100" height="150" fill="#0c0716"/>
      ${['#ff4d6d', '#ff9f1c', '#ffd60a', '#3ddc97', '#2ec4ff', '#7b5cff', '#ff5ce1'].map((c, i) => `<circle cx="50" cy="56" r="${48 - i * 4.4}" fill="none" stroke="${c}" stroke-width="2.4" opacity="0.85"/>`).join('')}
      ${stars(17, 120, { max: 0.6 })}
      <circle cx="50" cy="56" r="21" fill="url(#bagel)"/>
      <circle cx="50" cy="56" r="6.5" fill="#ffd60a"/>
      <circle cx="50" cy="56" r="4.5" fill="#ff5ce1"/>
      <circle cx="50" cy="56" r="2.5" fill="#2ec4ff"/>
      <path d="M33 46 A21 21 0 0 1 58 36" fill="none" stroke="url(#sheen)" stroke-width="2.2" stroke-linecap="round"/>
      ${(() => {
        const r = rng(3)
        return range(40).map(() => {
          const a = r() * Math.PI * 2
          const d = 9 + r() * 10
          return `<ellipse cx="${(50 + Math.cos(a) * d).toFixed(2)}" cy="${(56 + Math.sin(a) * d).toFixed(2)}" rx="0.7" ry="0.3" fill="#e9e1d0" opacity="0.7" transform="rotate(${(r() * 180).toFixed(0)} ${(50 + Math.cos(a) * d).toFixed(2)} ${(56 + Math.sin(a) * d).toFixed(2)})"/>`
        }).join('')
      })()}
      <circle cx="61" cy="44" r="7" fill="#fff" stroke="#111" stroke-width="0.4"/>
      <circle cx="63" cy="46.5" r="3.6" fill="#111"/>
      <circle cx="61.8" cy="45" r="0.9" fill="#fff"/>`,
  },

  dune: {
    kicker: '2021 · BİLİM KURGU · MACERA',
    lines: ['DUNE'],
    focus: 84,
    base: '#3b1a0b',
    art: `
      <defs>
        ${lg('sky', [[0, '#f6d29a'], [0.6, '#e49a58'], [1, '#b5562a']])}
        ${blur('haze', 1.6)}
      </defs>
      <rect width="100" height="150" fill="url(#sky)"/>
      <circle cx="72" cy="30" r="11" fill="#fbe9cf" opacity="0.85"/>
      <circle cx="56" cy="22" r="4" fill="#fbe9cf" opacity="0.7"/>
      <path d="M-5 92 C15 80 35 86 55 78 C72 72 88 80 105 76 L105 150 L-5 150 Z" fill="#d98a4c"/>
      <path d="M-5 104 C20 92 42 102 60 96 C78 90 92 98 105 94 L105 150 L-5 150 Z" fill="#c06f35"/>
      <path d="M-5 120 C25 108 55 122 105 108 L105 150 L-5 150 Z" fill="#8f4a20"/>
      <ellipse cx="70" cy="104" rx="18" ry="7" fill="#3b1a0b"/>
      <ellipse cx="70" cy="104" rx="18" ry="7" fill="none" stroke="#b5743f" stroke-width="1.2"/>
      ${range(26).map((i) => {
        const a = (i / 26) * Math.PI * 2
        return `<line x1="${(70 + Math.cos(a) * 17).toFixed(2)}" y1="${(104 + Math.sin(a) * 6.5).toFixed(2)}" x2="${(70 + Math.cos(a) * 13).toFixed(2)}" y2="${(104 + Math.sin(a) * 4.8).toFixed(2)}" stroke="#f0d2a8" stroke-width="0.45"/>`
      }).join('')}
      <ellipse cx="70" cy="96" rx="26" ry="4" fill="#e9b47a" opacity="0.5" filter="url(#haze)"/>
      ${figure(24, 88.6, 5.4, '#2a1206')}`,
  },

  oppenheimer: {
    kicker: '2023 · DRAM · TARİH',
    lines: ['OPPENHEIMER'],
    focus: 60,
    base: '#020101',
    art: `
      <defs>
        ${rg('blast', [[0, '#ffffff'], [0.12, '#fff3c4'], [0.3, '#ffb347'], [0.55, '#d9480f', 0.85], [0.8, '#6b1a07', 0.4], [1, '#000', 0]])}
        ${blur('b', 0.5)}
      </defs>
      <rect width="100" height="150" fill="#030202"/>
      <circle cx="50" cy="60" r="40" fill="url(#blast)"/>
      ${[0, 60, 120].map((a) => `<ellipse cx="50" cy="60" rx="34" ry="9" fill="none" stroke="#ffd9a0" stroke-width="0.25" opacity="0.55" transform="rotate(${a} 50 60)"/>`).join('')}
      ${(() => {
        const r = rng(41)
        return range(140).map(() => {
          const a = r() * Math.PI * 2
          const d = 14 + r() * 34
          return `<circle cx="${(50 + Math.cos(a) * d).toFixed(2)}" cy="${(60 + Math.sin(a) * d).toFixed(2)}" r="${(0.1 + r() * 0.35).toFixed(2)}" fill="#ffcf80" opacity="${(0.3 + r() * 0.7).toFixed(2)}"/>`
        }).join('')
      })()}
      <path d="M0 120 L100 120 L100 150 L0 150 Z" fill="#050303"/>
      <g fill="#050303">
        <path d="M46.6 120 L47.4 104 L52.6 104 L53.4 120 Z"/>
        <path d="M46.4 106 Q50 102 53.6 106 L53 98 L47 98 Z"/>
        <circle cx="50" cy="96.4" r="2.1"/>
        <ellipse cx="50" cy="94.6" rx="4" ry="0.8"/>
        <path d="M47.8 94.6 L48.2 92.4 L51.8 92.4 L52.2 94.6 Z"/>
      </g>`,
  },

  coco: {
    kicker: '2017 · ANİMASYON · MÜZİK',
    lines: ['COCO'],
    focus: 70,
    base: '#1e0c33',
    ink: '#ffcf6b',
    art: `
      <defs>
        ${lg('sky', [[0, '#1b0b33'], [0.7, '#4a1f63'], [1, '#7b2f6a']])}
        ${rg('glow', [[0, '#ff9a1f', 0.55], [1, '#ff9a1f', 0]])}
      </defs>
      <rect width="100" height="150" fill="url(#sky)"/>
      ${stars(29, 70, { y1: 70 })}
      ${['#ff4d8d', '#ffb703', '#3ddc97', '#4cc9f0', '#c77dff', '#ff7b00'].map((c, i) => `<path d="M${i * 17 - 2} 10 L${i * 17 + 15} 10 L${i * 17 + 13} 22 L${i * 17 + 6.5} 19 L${i * 17} 22 Z" fill="${c}" opacity="0.9"/><circle cx="${i * 17 + 6.5}" cy="14" r="1.4" fill="#1b0b33"/><circle cx="${i * 17 + 3}" cy="16.5" r="0.7" fill="#1b0b33"/><circle cx="${i * 17 + 10}" cy="16.5" r="0.7" fill="#1b0b33"/>`).join('')}
      <path d="M-5 9.6 Q50 13 105 9.6" stroke="#f2e6ff" stroke-width="0.3" fill="none"/>
      <ellipse cx="50" cy="78" rx="50" ry="30" fill="url(#glow)"/>
      <path d="M-5 100 Q50 30 105 100" fill="none" stroke="#ff9a1f" stroke-width="5" opacity="0.85"/>
      ${(() => {
        const r = rng(8)
        return range(160).map(() => {
          const t = r()
          const x = -5 + t * 110
          const y = 100 - 4 * 70 * t * (1 - t) * 0.98 + (r() - 0.5) * 6
          return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(0.3 + r() * 0.7).toFixed(2)}" fill="${r() < 0.6 ? '#ffb703' : '#ff7b00'}" opacity="${(0.5 + r() * 0.5).toFixed(2)}"/>`
        }).join('')
      })()}
      ${(() => {
        const r = rng(14)
        let out = ''
        for (let row = 0; row < 5; row++)
          for (let x = -4; x < 104; x += 5 + r() * 3) {
            const y = 104 + row * 7 - r() * 4
            out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(4 + r() * 3).toFixed(1)}" height="${(5 + r() * 3).toFixed(1)}" fill="${['#ff4d8d', '#4cc9f0', '#ffb703', '#c77dff', '#3ddc97'][Math.floor(r() * 5)]}" opacity="${(0.45 + row * 0.1).toFixed(2)}"/><rect x="${(x + 1.2).toFixed(1)}" y="${(y + 1.5).toFixed(1)}" width="1.1" height="1.4" fill="#ffe8a3"/>`
          }
        return out
      })()}
      <g transform="translate(20 58) rotate(-18)">
        <path d="M0 0 C-6 0 -7 7 -3 9 C-7 11 -6 19 0 19 C6 19 7 11 3 9 C7 7 6 0 0 0 Z" fill="#f6efe3"/>
        <circle cx="0" cy="11.5" r="2" fill="#2a1240"/>
        <rect x="-0.9" y="-16" width="1.8" height="17" fill="#f6efe3"/>
        <rect x="-1.6" y="-19" width="3.2" height="4" rx="0.6" fill="#f6efe3"/>
        <circle cx="0" cy="11.5" r="3.4" fill="none" stroke="#ffb703" stroke-width="0.5"/>
      </g>`,
  },

  'gone-girl': {
    kicker: '2014 · GERİLİM · GİZEM',
    lines: ['GONE GIRL'],
    focus: 60,
    light: true,
    paper: '#dfe4e7',
    ink: '#1f2a33',
    base: '#cfd6da',
    art: `
      <defs>
        ${lg('bg', [[0, '#e4e8ea'], [1, '#93a1aa']])}
        ${lg('photo', [[0, '#b9c3c9'], [1, '#7d8b95']])}
      </defs>
      <rect width="100" height="150" fill="url(#bg)"/>
      ${range(5).map((i) => `<ellipse cx="50" cy="118" rx="${12 + i * 10}" ry="${2 + i * 1.6}" fill="none" stroke="#5a6a75" stroke-width="0.2" opacity="${0.5 - i * 0.08}"/>`).join('')}
      <g transform="rotate(-6 50 60)">
        <path d="M22 24 L78 24 L78 34 L72 38 L76 46 L70 52 L75 60 L69 68 L74 76 L70 84 L76 92 L22 92 Z" fill="#f7f5f0"/>
        <path d="M26 28 L74 28 L74 34 L68.6 38 L72.4 46 L66.6 52 L71.4 60 L65.6 68 L70.4 76 L66.6 84 L71.4 88 L26 88 Z" fill="url(#photo)"/>
        <circle cx="46" cy="52" r="10" fill="#5d6b75"/>
        <path d="M26 88 C28 72 36 66 46 66 C56 66 64 72 66 88 Z" fill="#5d6b75"/>
        <path d="M37 50 C36 38 56 36 56 50 C60 58 58 70 62 76 L54 70 L38 70 L32 76 C35 68 33 58 37 50 Z" fill="#4a565f" opacity="0.8"/>
        <rect x="26" y="49" width="40" height="4" fill="#f7f5f0" opacity="0.95"/>
        <path d="M30 97 L74 97" stroke="#1f2a33" stroke-width="0.5"/>
      </g>
      <path d="M71 40 C72 52 69 62 71 74 C72 80 70 86 71 92" stroke="#9b1c1c" stroke-width="0.7" fill="none" opacity="0.85"/>
      <circle cx="71" cy="94" r="0.9" fill="#9b1c1c"/>`,
  },

  'breaking-bad': {
    kicker: '2008 · DİZİ · SUÇ · DRAM',
    lines: ['BREAKING BAD'],
    focus: 94,
    base: '#2a2a10',
    art: `
      <defs>
        ${lg('sky', [[0, '#d9cf7a'], [0.55, '#e7d9a1'], [1, '#c9b07a']])}
        ${lg('crystal', [[0, '#c9f3ff'], [0.5, '#4fc3f7'], [1, '#0d5c8a']], 1, 1)}
        ${blur('steam', 1.6)}
      </defs>
      <rect width="100" height="150" fill="url(#sky)"/>
      <path d="M-5 86 L8 86 L10 78 L22 78 L24 86 L60 86 L62 74 L80 74 L83 86 L105 86 L105 150 L-5 150 Z" fill="#9c7a4c"/>
      <rect x="-5" y="86" width="110" height="64" fill="#c49a5e"/>
      <path d="M-5 96 L105 92 L105 150 L-5 150 Z" fill="#a87d45"/>
      ${(() => {
        const r = rng(2)
        return range(18).map(() => `<path d="M${(r() * 100).toFixed(1)} ${(92 + r() * 30).toFixed(1)} l1.2 -3 l1.2 3 Z" fill="#5f6b2e" opacity="0.6"/>`).join('')
      })()}
      <g transform="translate(58 92)">
        <rect x="0" y="-8" width="18" height="7.4" rx="1" fill="#efe9da"/>
        <rect x="0" y="-5.2" width="18" height="1.2" fill="#8a6a3a"/>
        <rect x="18" y="-6" width="4" height="5.4" rx="0.8" fill="#e6dfcc"/>
        <rect x="19.2" y="-5.2" width="2.2" height="2" fill="#5e7f8f"/>
        <rect x="3" y="-7" width="3" height="2" fill="#5e7f8f"/><rect x="9" y="-7" width="3" height="2" fill="#5e7f8f"/>
        <circle cx="4" cy="-0.4" r="1.5" fill="#2a2a2a"/><circle cx="17" cy="-0.4" r="1.5" fill="#2a2a2a"/>
        <ellipse cx="8" cy="-14" rx="5" ry="4" fill="#fff" opacity="0.6" filter="url(#steam)"/>
        <ellipse cx="11" cy="-22" rx="6" ry="5" fill="#fff" opacity="0.4" filter="url(#steam)"/>
      </g>
      <g transform="translate(26 120)">
        <path d="M0 0 L6 -26 L12 -4 Z" fill="url(#crystal)"/>
        <path d="M6 -26 L12 -4 L8 -2 Z" fill="#0d5c8a" opacity="0.6"/>
        <path d="M-10 2 L-6 -16 L2 0 Z" fill="url(#crystal)"/>
        <path d="M10 2 L18 -14 L22 4 Z" fill="url(#crystal)"/>
        <path d="M18 -14 L22 4 L19 4 Z" fill="#0d5c8a" opacity="0.6"/>
        <path d="M-2 4 L4 -8 L9 6 Z" fill="#9be7ff"/>
        <path d="M4 -24 L5 -20 L7 -24" stroke="#fff" stroke-width="0.3" fill="none"/>
      </g>`,
  },

  'the-office': {
    kicker: '2005 · DİZİ · KOMEDİ',
    lines: ['THE OFFICE'],
    focus: 68,
    light: true,
    paper: '#efe8d6',
    ink: '#1d2b44',
    base: '#e8e2d0',
    art: `
      <defs>
        ${lg('wall', [[0, '#f0ebdc'], [1, '#d9d1bb']])}
        ${lg('jello', [[0, '#ffe36b', 0.85], [1, '#f2b705', 0.9]])}
        ${lg('desk', [[0, '#9a7650'], [1, '#6b4e31']])}
      </defs>
      <rect width="100" height="150" fill="url(#wall)"/>
      ${range(3).map((i) => `<rect x="${8 + i * 30}" y="6" width="24" height="5" rx="0.6" fill="#fffef6" stroke="#c9c2ad" stroke-width="0.3"/>`).join('')}
      <rect x="62" y="30" width="26" height="40" fill="#c4d3df" stroke="#8a95a0" stroke-width="0.8"/>
      <path d="M75 30 L75 70 M62 50 L88 50" stroke="#8a95a0" stroke-width="0.6"/>
      <rect x="10" y="34" width="18" height="22" fill="#fff" stroke="#c9c2ad" stroke-width="0.3"/>
      ${range(5).map((i) => `<rect x="12.5" y="${38 + i * 3.4}" width="${13 - (i % 2) * 4}" height="0.8" fill="#9aa4b0"/>`).join('')}
      <rect x="-5" y="92" width="110" height="60" fill="url(#desk)"/>
      <rect x="-5" y="92" width="110" height="1.2" fill="#b8936a"/>
      <ellipse cx="48" cy="96" rx="24" ry="3" fill="#000" opacity="0.18"/>
      <rect x="26" y="62" width="44" height="33" rx="4" fill="url(#jello)"/>
      <g transform="translate(33 74) rotate(-4)" opacity="0.92">
        <rect x="0" y="5" width="30" height="5" rx="1.5" fill="#b3141b"/>
        <path d="M2 5 L2 1.5 Q2 0 4 0 L27 0 Q30 0 30 2.4 L30 5 Z" fill="#d32027"/>
        <rect x="4" y="1" width="20" height="1" fill="#ff6b6b" opacity="0.7"/>
      </g>
      <rect x="29" y="65" width="6" height="26" rx="3" fill="#fff" opacity="0.35"/>
      <rect x="26" y="62" width="44" height="33" rx="4" fill="none" stroke="#e0a400" stroke-width="0.4"/>
      <g transform="translate(78 80)">
        <rect x="0" y="0" width="10" height="13" rx="1.2" fill="#fdfdfb"/>
        <path d="M10 3 Q15 3 15 7 Q15 11 10 10" fill="none" stroke="#fdfdfb" stroke-width="1.6"/>
        <rect x="2" y="4" width="6" height="4" fill="#1d2b44" opacity="0.8"/>
      </g>`,
  },

  'stranger-things': {
    kicker: '2016 · DİZİ · BİLİM KURGU · KORKU',
    lines: ['STRANGER THINGS'],
    focus: 46,
    base: '#07091a',
    art: `
      <defs>
        ${lg('top', [[0, '#05071a'], [1, '#1c2248']])}
        ${lg('bottom', [[0, '#4a0a12'], [1, '#0d0204']])}
        ${blur('g', 1)}
      </defs>
      <rect width="100" height="72" fill="url(#top)"/>
      <rect y="72" width="100" height="78" fill="url(#bottom)"/>
      ${stars(77, 60, { y1: 50 })}
      ${(() => {
        const r = rng(19)
        let trees = ''
        for (let x = -4; x < 104; x += 4 + r() * 4) {
          const h = 18 + r() * 22
          trees += `<path d="M${x.toFixed(1)} 72 L${(x + 3.5).toFixed(1)} ${(72 - h).toFixed(1)} L${(x + 7).toFixed(1)} 72 Z"/>`
        }
        return `<g fill="#03040c">${trees}</g><g fill="#1a0306" transform="translate(0 144) scale(1 -1)" opacity="0.95">${trees}</g>`
      })()}
      <rect y="71.6" width="100" height="0.8" fill="#ff3b3b" opacity="0.7" filter="url(#g)"/>
      ${(() => {
        const r = rng(23)
        return range(60).map(() => `<circle cx="${(r() * 100).toFixed(1)}" cy="${(76 + r() * 70).toFixed(1)}" r="${(0.15 + r() * 0.35).toFixed(2)}" fill="#ffb3b3" opacity="${(0.3 + r() * 0.5).toFixed(2)}"/>`).join('')
      })()}
      <path d="M-5 14 Q25 26 50 18 Q75 10 105 22" stroke="#111" stroke-width="0.4" fill="none"/>
      ${range(11).map((i) => {
        const t = i / 10
        const x = -5 + t * 110
        const y = t < 0.5 ? 14 + (18 - 14) * t * 2 + Math.sin(t * Math.PI * 2) * 5 : 18 + (22 - 18) * (t - 0.5) * 2 - Math.sin((t - 0.5) * Math.PI * 2) * 5
        const c = ['#ff3b3b', '#ffd23f', '#3bceac', '#4d7cff', '#ff7bd5'][i % 5]
        return `<circle cx="${x.toFixed(1)}" cy="${(y + 2).toFixed(1)}" r="2.6" fill="${c}" opacity="0.35" filter="url(#g)"/><ellipse cx="${x.toFixed(1)}" cy="${(y + 2).toFixed(1)}" rx="0.9" ry="1.3" fill="${c}"/>`
      }).join('')}
      ${figure(50, 72, 6, '#03040c')}`,
  },

  dark: {
    kicker: '2017 · DİZİ · GİZEM',
    lines: ['DARK'],
    focus: 64,
    base: '#050b0c',
    art: `
      <defs>
        ${lg('bg', [[0, '#16292c'], [1, '#040808']])}
        ${rg('cave', [[0, '#9fd3c7', 0.6], [0.4, '#2b4b49', 0.6], [1, '#000', 0]])}
      </defs>
      <rect width="100" height="150" fill="url(#bg)"/>
      ${(() => {
        const r = rng(61)
        return range(46).map(() => {
          const x = r() * 104 - 2
          const w = 0.6 + r() * 2.4
          return `<rect x="${x.toFixed(1)}" y="0" width="${w.toFixed(2)}" height="150" fill="#020505" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`
        }).join('')
      })()}
      <ellipse cx="50" cy="74" rx="20" ry="24" fill="url(#cave)"/>
      <path d="M32 98 C32 70 38 54 50 52 C62 54 68 70 68 98 Z" fill="#000"/>
      <path d="M44 98 C44 82 46 74 50 72 C54 74 56 82 56 98 Z" fill="#1c3532" opacity="0.8"/>
      ${range(6).map((i) => `<circle cx="50" cy="74" r="${12 + i * 7}" fill="none" stroke="#9fd3c7" stroke-width="0.15" stroke-dasharray="${1 + i} ${2 + i}" opacity="${0.5 - i * 0.07}"/>`).join('')}
      <g transform="translate(50 32)" stroke="#9fd3c7" stroke-width="0.4" fill="none" opacity="0.8">
        <path d="M-4 -5 L4 -5 L0 0 L4 5 L-4 5 L0 0 Z"/>
        <path d="M-2.4 3.6 L2.4 3.6 L0 1.2 Z" fill="#9fd3c7"/>
      </g>
      ${(() => {
        const r = rng(62)
        return range(80).map(() => {
          const x = r() * 100
          const y = r() * 150
          return `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + 4).toFixed(1)}" stroke="#9fd3c7" stroke-width="0.1" opacity="0.4"/>`
        }).join('')
      })()}
      <rect y="98" width="100" height="52" fill="#030606"/>`,
  },

  'money-heist': {
    kicker: '2017 · DİZİ · SUÇ · GERİLİM',
    lines: ['MONEY HEIST'],
    focus: 62,
    base: '#160303',
    art: `
      <defs>
        ${lg('bg', [[0, '#a3161a'], [0.6, '#4a0709'], [1, '#100202']])}
        ${rg('steel', [[0, '#e6e9ee'], [0.6, '#9aa3ad'], [1, '#4b535c']], 0.35, 0.3, 0.8)}
      </defs>
      <rect width="100" height="150" fill="url(#bg)"/>
      <circle cx="50" cy="62" r="30" fill="#2b0607"/>
      <circle cx="50" cy="62" r="27" fill="url(#steel)"/>
      <circle cx="50" cy="62" r="22" fill="none" stroke="#6b737c" stroke-width="0.6"/>
      ${range(16).map((i) => {
        const a = (i / 16) * Math.PI * 2
        return `<circle cx="${(50 + Math.cos(a) * 24.5).toFixed(2)}" cy="${(62 + Math.sin(a) * 24.5).toFixed(2)}" r="0.8" fill="#5b636c"/>`
      }).join('')}
      <circle cx="50" cy="62" r="4" fill="#5b636c"/>
      ${range(3).map((i) => `<rect x="48.8" y="44" width="2.4" height="36" rx="1.2" fill="#c7ccd2" stroke="#5b636c" stroke-width="0.3" transform="rotate(${i * 60 + 15} 50 62)"/>`).join('')}
      <circle cx="50" cy="62" r="2.4" fill="#e6e9ee"/>
      ${(() => {
        const r = rng(71)
        return range(34).map(() => {
          const x = r() * 100
          const y = r() * 140
          return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(r() * 360).toFixed(0)}) scale(${(0.7 + r() * 0.6).toFixed(2)})"><rect x="-4" y="-2" width="8" height="4" fill="#d9c79a"/><rect x="-3.4" y="-1.4" width="6.8" height="2.8" fill="none" stroke="#7a6a3f" stroke-width="0.2"/><circle cx="0" cy="0" r="0.9" fill="#7a6a3f"/></g>`
        }).join('')
      })()}`,
  },

  'brooklyn-nine-nine': {
    kicker: '2013 · DİZİ · KOMEDİ · SUÇ',
    lines: ['BROOKLYN', 'NINE-NINE'],
    focus: 70,
    light: true,
    paper: '#f6c33a',
    ink: '#12204a',
    base: '#f6c33a',
    art: `
      <defs>
        ${lg('sky', [[0, '#ffd84a'], [1, '#f29e2e']])}
      </defs>
      <rect width="100" height="150" fill="url(#sky)"/>
      <text x="50" y="78" text-anchor="middle" font-family="M" font-weight="800" font-size="62" fill="#fff" opacity="0.22" letter-spacing="-3">99</text>
      <circle cx="78" cy="26" r="9" fill="#fff4c2" opacity="0.8"/>
      ${skyline(88, { y: 96, color: '#e08a2a', minH: 4, maxH: 18 })}
      <g fill="#12204a">
        <rect x="-5" y="94" width="110" height="3"/>
        ${[22, 78].map((x) => `<path d="M${x - 4} 120 L${x - 4} 58 L${x - 2} 54 L${x + 2} 54 L${x + 4} 58 L${x + 4} 120 Z"/><path d="M${x - 2.4} 72 Q${x} 66 ${x + 2.4} 72 L${x + 2.4} 78 L${x - 2.4} 78 Z" fill="#f6c33a"/><path d="M${x - 2.4} 62 Q${x} 58 ${x + 2.4} 62 L${x + 2.4} 66 L${x - 2.4} 66 Z" fill="#f6c33a"/>`).join('')}
      </g>
      <path d="M-5 92 Q8 80 18 58 M26 58 Q50 92 74 58 M82 58 Q92 80 105 92" stroke="#12204a" stroke-width="0.7" fill="none"/>
      ${range(16).map((i) => {
        const x = 26 + i * 3
        const t = (x - 26) / 48
        const y = 58 + Math.sin(t * Math.PI) * 30
        return `<line x1="${x}" y1="${y.toFixed(1)}" x2="${x}" y2="94" stroke="#12204a" stroke-width="0.2"/>`
      }).join('')}
      <rect x="-5" y="97" width="110" height="60" fill="#2f5d8c"/>
      ${range(8).map((i) => `<path d="M${i * 14 - 4} ${104 + (i % 3) * 6} q3 -1.2 6 0" stroke="#bcd9f2" stroke-width="0.4" fill="none"/>`).join('')}
      <g transform="translate(66 112)">
        <rect x="0" y="-3" width="14" height="4" rx="1" fill="#fff"/>
        <rect x="3" y="-6" width="7" height="3" rx="0.8" fill="#fff"/>
        <rect x="4" y="-7.4" width="2.4" height="1.4" fill="#e63946"/><rect x="6.6" y="-7.4" width="2.4" height="1.4" fill="#3a86ff"/>
        <circle cx="3" cy="1.2" r="1.2" fill="#12204a"/><circle cx="11" cy="1.2" r="1.2" fill="#12204a"/>
      </g>`,
  },
}
