import { drawCover, loadImage, roundRect } from '@/components/wrapped/shareCard'
import type { WallTile } from '@/utils/posterWall'

const W = 1080
const H = 1350
const ACCENT = '#f0a93a'

/** The grid that fits `n` posters best in the poster area (2:3 tiles). */
function layout(n: number, areaW: number, areaH: number, gap: number) {
  let best = { cols: 1, rows: 1, w: 0, h: 0 }
  for (let cols = 2; cols <= 12; cols++) {
    const rows = Math.ceil(n / cols)
    const w = Math.min((areaW - gap * (cols - 1)) / cols, ((areaH - gap * (rows - 1)) / rows) * (2 / 3))
    if (w > best.w) best = { cols, rows, w, h: w * 1.5 }
  }
  return best
}

/**
 * A 1080×1350 (4:5, feed-sized) image of the wall: as many posters as fit
 * nicely - favorites and the best-rated first - under a name and a count.
 * Posters that can't be loaded with CORS become quiet blank tiles.
 */
export async function renderWallImage(tiles: WallTile[], heading: string, subline: string): Promise<Blob> {
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#0b0b0d'
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W * 0.15, 0, 0, W * 0.15, 0, 900)
  glow.addColorStop(0, 'rgba(240,169,58,0.28)')
  glow.addColorStop(1, 'rgba(240,169,58,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = '#f5f2ec'
  ctx.font = '800 64px Manrope, sans-serif'
  ctx.textBaseline = 'top'
  ctx.fillText(heading, 64, 64)
  ctx.fillStyle = 'rgba(245,242,236,0.55)'
  ctx.font = '500 30px Manrope, sans-serif'
  ctx.fillText(subline, 64, 144)

  const picks = [...tiles]
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || (b.rating ?? 0) - (a.rating ?? 0) || b.at.localeCompare(a.at))
    .slice(0, 60)
    // Back into watch order, so the image still reads as a timeline.
    .sort((a, b) => a.at.localeCompare(b.at))

  const top = 214
  const bottom = 96
  const gap = 10
  const area = { x: 64, y: top, w: W - 128, h: H - top - bottom }
  const grid = layout(picks.length, area.w, area.h, gap)
  const usedW = grid.cols * grid.w + (grid.cols - 1) * gap
  const offsetX = area.x + (area.w - usedW) / 2

  const images = await Promise.all(picks.map((t) => loadImage(t.summary.posterPath!.replace('/t/p/w500/', '/t/p/w342/'))))
  picks.forEach((t, i) => {
    const x = offsetX + (i % grid.cols) * (grid.w + gap)
    const y = area.y + Math.floor(i / grid.cols) * (grid.h + gap)
    ctx.save()
    roundRect(ctx, x, y, grid.w, grid.h, Math.max(4, grid.w * 0.05))
    ctx.clip()
    const img = images[i]
    if (img) drawCover(ctx, img, x, y, grid.w, grid.h)
    else {
      ctx.fillStyle = '#1b1b20'
      ctx.fillRect(x, y, grid.w, grid.h)
    }
    ctx.restore()
    if (t.favorite || (t.rating ?? 0) >= 5) {
      const r = Math.max(6, grid.w * 0.07)
      ctx.beginPath()
      ctx.arc(x + grid.w - r * 1.6, y + r * 1.6, r, 0, Math.PI * 2)
      ctx.fillStyle = ACCENT
      ctx.fill()
    }
  })

  ctx.fillStyle = 'rgba(245,242,236,0.4)'
  ctx.font = '600 24px Manrope, sans-serif'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('Movie Tracker', 64, H - 48)
  ctx.textAlign = 'right'
  ctx.fillStyle = ACCENT
  ctx.fillText('● favori', W - 64, H - 48)

  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas'))), 'image/png')
    } catch (error) {
      reject(error)
    }
  })
}
