import { humanDuration, MONTH_NAMES, type WrappedData } from '@/utils/wrapped'

const W = 1080
const H = 1920
const ACCENT = '#f0a93a'
const BLUE = '#3987e5'

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    // Remote posters must come with CORS headers, or the canvas would be
    // tainted and refuse to export; a poster that can't is simply left out.
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.width, h / img.height)
  const sw = w / scale
  const sh = h / scale
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h)
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let out = text
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1)
  return `${out.trimEnd()}…`
}

/** A 1080×1920 story-sized image of the year, drawn straight onto a canvas
 * (no screenshot library): posters on top, the numbers and persona below. */
export async function renderShareCard(data: WrappedData, displayName: string): Promise<Blob> {
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  // Background: near-black with a warm and a cool glow.
  ctx.fillStyle = '#0b0b0d'
  ctx.fillRect(0, 0, W, H)
  const warm = ctx.createRadialGradient(180, 120, 0, 180, 120, 900)
  warm.addColorStop(0, 'rgba(240,169,58,0.38)')
  warm.addColorStop(1, 'rgba(240,169,58,0)')
  ctx.fillStyle = warm
  ctx.fillRect(0, 0, W, H)
  const cool = ctx.createRadialGradient(980, 1700, 0, 980, 1700, 900)
  cool.addColorStop(0, 'rgba(57,135,229,0.28)')
  cool.addColorStop(1, 'rgba(57,135,229,0)')
  ctx.fillStyle = cool
  ctx.fillRect(0, 0, W, H)

  // Poster fan: up to five, the middle one largest.
  const picks = data.topRated.length >= 3 ? data.topRated.map((r) => r.summary) : data.posters
  const images = (await Promise.all(picks.slice(0, 5).map((s) => (s.posterPath ? loadImage(s.posterPath) : null)))).filter(
    (i): i is HTMLImageElement => Boolean(i),
  )
  // Outermost first, so the middle poster ends up on top.
  const order = [3, 4, 1, 2, 0].filter((i) => i < images.length)
  const slots = [
    { x: 540, rot: 0, scale: 1 },
    { x: 330, rot: -0.12, scale: 0.84 },
    { x: 750, rot: 0.12, scale: 0.84 },
    { x: 150, rot: -0.22, scale: 0.7 },
    { x: 930, rot: 0.22, scale: 0.7 },
  ]
  for (const i of order) {
    const slot = slots[i]
    const w = 300 * slot.scale
    const h = 450 * slot.scale
    ctx.save()
    ctx.translate(slot.x, 470 + (1 - slot.scale) * 160)
    ctx.rotate(slot.rot)
    ctx.shadowColor = 'rgba(0,0,0,0.6)'
    ctx.shadowBlur = 40
    ctx.shadowOffsetY = 20
    roundRect(ctx, -w / 2, -h / 2, w, h, 22)
    ctx.fillStyle = '#16161a'
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.clip()
    drawCover(ctx, images[i], -w / 2, -h / 2, w, h)
    ctx.restore()
  }

  const left = 90
  const width = W - left * 2
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = ACCENT
  ctx.font = '700 34px Manrope, sans-serif'
  ctx.letterSpacing = '6px'
  ctx.fillText(fitText(ctx, `${displayName.toLocaleUpperCase('tr-TR')} · ${data.year} ÖZETİ`, width), left, 860)
  ctx.letterSpacing = '0px'

  ctx.fillStyle = '#f5f5f7'
  ctx.font = '800 150px Manrope, sans-serif'
  ctx.fillText(`${Math.round(data.minutes / 60)} saat`, left - 6, 1010)
  ctx.fillStyle = '#a8a8b3'
  ctx.font = '500 40px Manrope, sans-serif'
  ctx.fillText(`ekran başında · ${humanDuration(data.minutes)}`, left, 1070)

  // Three stat tiles.
  const tiles = [
    { value: data.movies, label: 'film' },
    { value: data.episodes, label: 'bölüm' },
    { value: data.activeDays, label: 'aktif gün' },
  ]
  const gap = 24
  const tileW = (width - gap * 2) / 3
  tiles.forEach((t, i) => {
    const x = left + i * (tileW + gap)
    roundRect(ctx, x, 1130, tileW, 170, 28)
    ctx.fillStyle = 'rgba(255,255,255,0.06)'
    ctx.fill()
    ctx.fillStyle = '#f5f5f7'
    ctx.font = '700 72px "JetBrains Mono", monospace'
    ctx.fillText(String(t.value), x + 32, 1225)
    ctx.fillStyle = '#a8a8b3'
    ctx.font = '500 32px Manrope, sans-serif'
    ctx.fillText(t.label, x + 34, 1274)
  })

  // Facts.
  const facts: [string, string][] = []
  if (data.topGenres[0]) facts.push(['Favori tür', data.topGenres[0].name])
  if (data.binged) facts.push(['Bir solukta', `${data.binged.summary.title} · ${data.binged.count} bölüm`])
  if (data.topRated[0]) facts.push(['Yılın filmi', data.topRated[0].summary.title])
  if (data.busiestMonth !== null) facts.push(['En yoğun ay', MONTH_NAMES[data.busiestMonth]])
  let y = 1400
  for (const [label, value] of facts.slice(0, 3)) {
    ctx.fillStyle = '#6f6f7a'
    ctx.font = '600 30px Manrope, sans-serif'
    ctx.fillText(label, left, y)
    ctx.fillStyle = '#f5f5f7'
    ctx.font = '700 40px Manrope, sans-serif'
    ctx.fillText(fitText(ctx, value, width), left, y + 50)
    y += 110
  }

  // Persona pill at the bottom.
  const pillY = 1800
  ctx.font = '800 44px Manrope, sans-serif'
  const label = `${data.persona.emoji}  ${data.persona.title}`
  const pillW = Math.min(width, ctx.measureText(label).width + 80)
  const grad = ctx.createLinearGradient(left, 0, left + pillW, 0)
  grad.addColorStop(0, ACCENT)
  grad.addColorStop(1, BLUE)
  roundRect(ctx, left, pillY - 62, pillW, 92, 46)
  ctx.fillStyle = grad
  ctx.fill()
  ctx.fillStyle = '#0b0b0d'
  ctx.fillText(label, left + 40, pillY)

  ctx.fillStyle = '#6f6f7a'
  ctx.font = '600 28px Manrope, sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText('Movie Tracker', W - left, 1880)
  ctx.textAlign = 'left'

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'))
}
