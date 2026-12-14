// Draws the offline demo catalog's poster and backdrop art (public/posters).
//
// Every image is an original, symbolic illustration (no logos, no actor
// likenesses) built from SVG shapes, then rasterised with Playwright:
//
//   node scripts/demo-posters/generate.mjs            # all titles
//   node scripts/demo-posters/generate.mjs dune coco  # just these
//
// Playwright isn't a project dependency: run it where `require('playwright')`
// resolves (e.g. `npx -p playwright node ...`).
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { SCENES } from './scenes.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const font = (file) => readFileSync(path.join(root, 'node_modules/@fontsource/manrope/files', file)).toString('base64')
const FONT_CSS = `
@font-face { font-family: M; font-weight: 800; src: url(data:font/woff2;base64,${font('manrope-latin-800-normal.woff2')}) format('woff2'); }
@font-face { font-family: M; font-weight: 800; src: url(data:font/woff2;base64,${font('manrope-latin-ext-800-normal.woff2')}) format('woff2'); unicode-range: U+0100-024F; }
@font-face { font-family: M; font-weight: 500; src: url(data:font/woff2;base64,${font('manrope-latin-500-normal.woff2')}) format('woff2'); }
`

/** Film grain + a soft vignette, shared by every image. */
function finish(id, x, y, w, h, vignette = 0.55) {
  return `
  <defs>
    <filter id="${id}-grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="2" stitchTiles="stitch" />
      <feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.55 0" />
    </filter>
    <radialGradient id="${id}-vig" cx="50%" cy="45%" r="75%">
      <stop offset="60%" stop-color="#000" stop-opacity="0" />
      <stop offset="100%" stop-color="#000" stop-opacity="${vignette}" />
    </radialGradient>
  </defs>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}-vig)" />
  <rect x="${x}" y="${y}" width="${w}" height="${h}" filter="url(#${id}-grain)" opacity="0.18" style="mix-blend-mode: overlay" />`
}

function posterSvg(slug, scene) {
  const ink = scene.ink ?? '#f5f1e8'
  const shade = scene.light
    ? `<defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${scene.paper}" stop-opacity="0"/><stop offset="0.45" stop-color="${scene.paper}" stop-opacity="0.92"/><stop offset="1" stop-color="${scene.paper}"/></linearGradient></defs>
       <rect x="0" y="108" width="100" height="42" fill="url(#fade)" />`
    : `<defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.9"/></linearGradient></defs>
       <rect x="0" y="105" width="100" height="45" fill="url(#fade)" />`
  const lines = scene.lines
  const lineGap = 10.5
  const baseY = 141 - (lines.length - 1) * lineGap
  const title = lines
    .map((l, i) => `<text class="fit" x="50" y="${baseY + i * lineGap}" text-anchor="middle" font-family="M" font-weight="800" font-size="11" letter-spacing="0.6" fill="${ink}">${l}</text>`)
    .join('')
  const year = `<text x="50" y="${baseY - 11}" text-anchor="middle" font-family="M" font-weight="500" font-size="3" letter-spacing="1.4" fill="${ink}" opacity="0.72">${scene.kicker}</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 150" width="500" height="750">
    <rect width="100" height="150" fill="${scene.base ?? '#000'}" />
    ${scene.art}
    ${shade}
    ${finish(slug, 0, 0, 100, 150, scene.light ? 0.18 : 0.55)}
    ${title}${year}
  </svg>`
}

function backdropSvg(slug, scene) {
  const h = 56.25
  const y = Math.min(150 - h, Math.max(0, scene.focus - h / 2))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${y} 100 ${h}" width="1280" height="720" preserveAspectRatio="xMidYMid slice">
    <rect y="-20" width="100" height="190" fill="${scene.base ?? '#000'}" />
    ${scene.art}
    ${finish(`${slug}-b`, 0, y, 100, h)}
  </svg>`
}

async function render(page, svg, out, w, h) {
  await page.setViewportSize({ width: w, height: h })
  await page.setContent(`<!doctype html><style>${FONT_CSS} html,body{margin:0;background:#000} svg{display:block}</style>${svg}`)
  await page.evaluate(async () => {
    await document.fonts.ready
    // Shrink each title line until it fits the poster's width.
    for (const t of document.querySelectorAll('text.fit')) {
      let size = Number(t.getAttribute('font-size'))
      while (t.getComputedTextLength() > 84 && size > 3) {
        size -= 0.25
        t.setAttribute('font-size', String(size))
      }
    }
  })
  await page.screenshot({ path: out, type: 'jpeg', quality: 88 })
}

const only = process.argv.slice(2)
const browser = await chromium.launch()
const page = await browser.newPage()
for (const [slug, scene] of Object.entries(SCENES)) {
  if (only.length && !only.includes(slug)) continue
  await render(page, posterSvg(slug, scene), path.join(root, 'public/posters', `${slug}-poster.jpg`), 500, 750)
  await render(page, backdropSvg(slug, scene), path.join(root, 'public/posters', `${slug}-backdrop.jpg`), 1280, 720)
  console.log('drew', slug)
}
await browser.close()
