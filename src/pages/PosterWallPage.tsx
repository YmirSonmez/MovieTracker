import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Heart, LayoutGrid, Loader2, Star } from 'lucide-react'
import { useLibraryStore } from '@/store/libraryStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { useProfileStore } from '@/store/profileStore'
import { toast } from '@/store/toastStore'
import { groupByMonth, wallTiles, wallYears, type WallInput } from '@/utils/posterWall'
import { MONTH_NAMES } from '@/utils/wrapped'
import { ROUTES } from '@/utils/routes'
import { cn } from '@/utils/cn'
import { Button, EmptyState } from '@/components/ui'
import { DetailLink } from '@/components/media/DetailLink'
import type { MediaType } from '@/types/media'

type Kind = 'all' | MediaType

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors',
        active ? 'bg-text text-bg' : 'text-text-muted hover:bg-surface-2 hover:text-text',
      )}
    >
      {children}
    </button>
  )
}

/**
 * "Kapak Duvarı": everything you've watched as one wall of posters, month
 * by month - the library as a picture rather than a list. Exports as a
 * feed-sized image to share.
 */
export function PosterWallPage() {
  const entries = useLibraryStore((s) => s.entries)
  const watchRecords = useLibraryStore((s) => s.watchRecords)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const ratings = useRatingsStore((s) => s.ratings)
  const cache = useMediaCacheStore((s) => s.items)
  const displayName = useProfileStore((s) => s.profile.displayName)

  const input = useMemo<WallInput>(() => ({ entries, watchRecords, episodeProgress, ratings, cache }), [entries, watchRecords, episodeProgress, ratings, cache])
  const years = useMemo(() => wallYears(input), [input])
  const [year, setYear] = useState<number | null>(() => new Date().getFullYear())
  const effectiveYear = year !== null && !years.includes(year) ? (years[0] ?? null) : year
  const [kind, setKind] = useState<Kind>('all')
  const [exporting, setExporting] = useState(false)

  const tiles = useMemo(
    () => wallTiles(input, effectiveYear).filter((t) => kind === 'all' || t.summary.mediaType === kind),
    [input, effectiveYear, kind],
  )
  const months = useMemo(() => groupByMonth(tiles), [tiles])
  const movieCount = tiles.filter((t) => t.summary.mediaType === 'movie').length
  const showCount = tiles.length - movieCount

  const counts = [movieCount > 0 && `${movieCount} film`, showCount > 0 && `${showCount} dizi`].filter(Boolean).join(' · ')

  async function exportImage() {
    setExporting(true)
    try {
      const { renderWallImage } = await import('@/components/wall/wallImage')
      const heading = `${displayName || 'Kapak duvarım'} · ${effectiveYear ?? 'tüm zamanlar'}`
      const blob = await renderWallImage(tiles, heading, counts)
      const name = `kapak-duvari-${effectiveYear ?? 'tumu'}.png`
      const file = new File([blob], name, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: 'Kapak duvarım' })
          return
        } catch (error) {
          if ((error as Error).name === 'AbortError') return
        }
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast({ title: 'Kapak duvarın indirildi', variant: 'success' })
    } catch {
      toast({ title: 'Görsel oluşturulamadı', description: 'Afişler bu tarayıcıda dışa aktarılamadı.', variant: 'danger' })
    } finally {
      setExporting(false)
    }
  }

  let index = 0

  return (
    <div className="flex flex-col gap-6 py-4 sm:py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-text sm:text-3xl">Kapak Duvarı</h1>
          <p className="mt-1 text-sm text-text-subtle">{tiles.length > 0 ? `${counts} - ay ay, izlediğin sırayla.` : 'İzlediğin her şey, ay ay.'}</p>
        </div>
        {tiles.length > 0 && (
          <Button variant="outline" size="sm" onClick={exportImage} disabled={exporting}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Görsel olarak paylaş
          </Button>
        )}
      </header>

      {years.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
            {years.map((y) => (
              <Chip key={y} active={effectiveYear === y} onClick={() => setYear(y)}>
                {y}
              </Chip>
            ))}
            <Chip active={effectiveYear === null} onClick={() => setYear(null)}>
              Tümü
            </Chip>
          </div>
          <span aria-hidden="true" className="hidden h-4 w-px bg-border sm:block" />
          <div className="flex gap-1">
            {(['all', 'movie', 'tv'] as Kind[]).map((k) => (
              <Chip key={k} active={kind === k} onClick={() => setKind(k)}>
                {k === 'all' ? 'Hepsi' : k === 'movie' ? 'Filmler' : 'Diziler'}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {tiles.length === 0 ? (
        <EmptyState
          icon={LayoutGrid}
          title="Duvar henüz boş"
          description="İzlediklerini işaretledikçe afişleri burada birikecek."
          action={
            <Button asChild>
              <Link to={ROUTES.swipe}>Hızlı Tara ile doldur</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-1.5 sm:grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] sm:gap-2">
          {months.map((m) => [
            // Each month opens with a quiet label tile, so the wall stays
            // one continuous mosaic instead of a list of short rows.
            <div
              key={m.key}
              role="heading"
              aria-level={2}
              className="wall-tile flex aspect-2/3 flex-col justify-between rounded-sm bg-gradient-to-b from-surface/50 to-transparent p-2 sm:p-2.5"
              style={{ animationDelay: `${Math.min(index++, 40) * 18}ms` }}
            >
              <span className="font-mono text-[10px] text-text-subtle">{effectiveYear === null ? m.year : ''}</span>
              <span>
                <span className="block text-sm font-extrabold leading-tight tracking-tight text-text sm:text-base">{MONTH_NAMES[m.month]}</span>
                <span className="text-[10px] text-text-subtle">{m.tiles.length} yapım</span>
              </span>
            </div>,
            ...m.tiles.map((t) => {
              const delay = Math.min(index++, 40) * 18
              return (
                <DetailLink
                  key={t.summary.id}
                  mediaId={t.summary.id}
                  mediaType={t.summary.mediaType}
                  title={`${t.summary.title}${t.rating ? ` · ★ ${t.rating}` : ''}`}
                  className="wall-tile group relative block aspect-2/3 overflow-hidden rounded-sm bg-surface-2 ring-1 ring-white/5 transition-transform duration-300 hover:z-10 hover:scale-[1.06] hover:shadow-2xl hover:shadow-black/60 focus-visible:z-10 focus-visible:scale-[1.06]"
                  style={{ animationDelay: `${delay}ms` }}
                >
                  <img
                    src={t.summary.posterPath!.replace('/t/p/w500/', '/t/p/w342/')}
                    alt={t.summary.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  {(t.favorite || (t.rating ?? 0) >= 5) && (
                    <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-black/55 text-accent backdrop-blur-sm">
                      {t.favorite ? <Heart className="h-2.5 w-2.5" fill="currentColor" /> : <Star className="h-2.5 w-2.5" fill="currentColor" />}
                    </span>
                  )}
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-full bg-gradient-to-t from-black/90 to-transparent p-1.5 pt-5 text-[10px] font-semibold leading-tight text-white opacity-0 transition-[transform,opacity] duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                    {t.summary.title}
                  </span>
                </DetailLink>
              )
            }),
          ])}
        </div>
      )}
    </div>
  )
}
