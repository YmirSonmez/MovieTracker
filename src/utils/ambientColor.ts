/**
 * Pulls one tasteful, saturated "ambient" color out of a poster or backdrop:
 * the dominant hue among its colorful pixels, re-lit to a fixed lightness so
 * it always reads as a glow on the dark theme (never mud, never neon).
 *
 * Images are sampled at TMDB's tiniest size; a cross-origin image without
 * CORS headers taints the canvas, and that simply means no color (null).
 */
const cache = new Map<string, Promise<string | null>>()

/** A small rendition (w300 exists for posters and backdrops alike) -
 * plenty for a 24×24 sample. */
function sampleUrl(url: string): string {
  return url.replace(/\/t\/p\/(w\d+|original)\//, '/t/p/w300/')
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}

function extract(img: HTMLImageElement): string | null {
  const size = 24
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(img, 0, 0, size, size)
  let data: Uint8ClampedArray
  try {
    data = ctx.getImageData(0, 0, size, size).data
  } catch {
    return null // tainted: no CORS
  }
  // 18 hue buckets, each pixel weighted by how colorful it is.
  const bins = Array.from({ length: 18 }, () => ({ w: 0, x: 0, y: 0, s: 0 }))
  for (let i = 0; i < data.length; i += 4) {
    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2])
    if (l < 0.1 || l > 0.92 || s < 0.18) continue
    const w = s * (1 - Math.abs(l - 0.5))
    const bin = bins[Math.floor(h / 20) % 18]
    bin.w += w
    // Hue is circular: average it as a vector.
    bin.x += Math.cos((h * Math.PI) / 180) * w
    bin.y += Math.sin((h * Math.PI) / 180) * w
    bin.s += s * w
  }
  const best = bins.reduce((a, b) => (b.w > a.w ? b : a))
  if (best.w < 0.6) return null // a gray image has no ambient color
  const hue = ((Math.atan2(best.y, best.x) * 180) / Math.PI + 360) % 360
  const sat = Math.min(0.82, Math.max(0.45, best.s / best.w))
  return `hsl(${Math.round(hue)} ${Math.round(sat * 100)}% 58%)`
}

export function ambientColorOf(url: string | null | undefined): Promise<string | null> {
  if (!url) return Promise.resolve(null)
  const key = sampleUrl(url)
  let pending = cache.get(key)
  if (!pending) {
    pending = new Promise((resolve) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.decoding = 'async'
      img.onload = () => resolve(extract(img))
      img.onerror = () => resolve(null)
      img.src = key
    })
    cache.set(key, pending)
  }
  return pending
}
