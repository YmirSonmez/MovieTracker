import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Bookmark, Check, CheckCheck, EyeOff, Heart, ListPlus, Play, Trash2, X } from 'lucide-react'
import { isLiveDataConfigured, queries, useQuery } from '@/services'
import { getAllSummaries } from '@/data/catalog'
import { toSummary } from '@/utils/media'
import { findSimilarByGenre } from '@/utils/recommend'
import { useDismissedIds, useSeenFilter } from '@/hooks/useSeenFilter'
import { getNextEpisode, getShowCompletion, getSeasonCompletion } from '@/utils/progress'
import { useLibraryStore } from '@/store/libraryStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { useLibraryActions } from '@/hooks/useLibraryActions'
import { Button, ConfirmDialog, ErrorState, ProgressBar } from '@/components/ui'
import { toast } from '@/store/toastStore'
import { episodeProgressId } from '@/utils/id'
import { cn } from '@/utils/cn'
import type { Episode } from '@/types/media'
import { DetailHero } from '@/components/media/DetailHero'
import { EpisodeHeatmap } from '@/components/media/EpisodeHeatmap'
import { MatchBadge } from '@/components/media/MatchBadge'
import { DetailSkeleton } from '@/components/media/DetailSkeleton'
import { CastRail } from '@/components/media/CastRail'
import { MediaRail } from '@/components/media/MediaRail'
import { RatingReviewCard } from '@/components/media/RatingReviewCard'
import { AddToListDialog } from '@/components/media/AddToListDialog'
import { ShareButton } from '@/components/media/ShareButton'
import { TrailerButton } from '@/components/media/TrailerButton'
import { WhereToWatch } from '@/components/media/WhereToWatch'
import { EpisodeRow } from '@/components/media/EpisodeRow'

const TV_STATUS_LABEL: Record<string, string> = {
  returning: 'Devam Ediyor',
  ended: 'Sona Erdi',
  canceled: 'İptal Edildi',
  in_production: 'Yapımda',
  planned: 'Planlanıyor',
  unknown: '',
}

export function ShowDetailPage() {
  const { mediaId = '' } = useParams()
  // Keyed so the season picker and dialogs start fresh when one show page
  // links straight to another.
  return <ShowDetail key={mediaId} mediaId={mediaId} />
}

function ShowDetail({ mediaId }: { mediaId: string }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const continueParam = searchParams.get('continue')

  const { data: detail, error, isLoading, refetch } = useQuery(queries.showDetail(mediaId))
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null)
  const [listDialogOpen, setListDialogOpen] = useState(false)
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false)
  const [markAllOpen, setMarkAllOpen] = useState(false)
  const highlightRef = useRef<HTMLDivElement | null>(null)

  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const entry = useLibraryStore((s) => s.entries[mediaId])
  const dismissed = useDismissedIds()
  const { toggleFavorite, addToWatchlist, removeFromWatchlist, dismiss } = useLibraryActions()

  useEffect(() => {
    if (detail) void useMediaCacheStore.getState().cache([toSummary(detail)])
  }, [detail])

  useEffect(() => {
    if (!detail || selectedSeason !== null) return
    const match = continueParam ? /^s(\d+)e\d+$/.exec(continueParam) : null
    if (match) {
      setSelectedSeason(Number(match[1]))
      return
    }
    const next = getNextEpisode(detail.seasons, episodeProgress)
    setSelectedSeason(next?.seasonNumber ?? detail.seasons[0]?.seasonNumber ?? 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only run once per loaded detail to pick an initial season
  }, [detail])

  useEffect(() => {
    if (!detail) return
    useLibraryStore.getState().syncShowStatusFromProgress(mediaId, detail.seasons)
  }, [detail, mediaId, episodeProgress])

  useEffect(() => {
    if (highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [selectedSeason, continueParam])

  const fallbackPool = useMemo(() => (isLiveDataConfigured() ? [] : getAllSummaries()), [])
  const filterSeen = useSeenFilter()
  const similar = useMemo(() => {
    if (!detail) return []
    return filterSeen(detail.similar.length > 0 ? detail.similar : findSimilarByGenre(toSummary(detail), fallbackPool, 30))
  }, [detail, fallbackPool, filterSeen])
  const recommended = useMemo(() => {
    if (!detail) return []
    if (detail.recommendations.length === 0) return similar
    // Not a second copy of the "similar" rail.
    const shown = new Set(similar.map((s) => s.id))
    const fresh = filterSeen(detail.recommendations).filter((r) => !shown.has(r.id))
    return fresh.length > 0 ? fresh : filterSeen(detail.recommendations)
  }, [detail, similar, filterSeen])

  if (error) return <ErrorState onRetry={refetch} />
  if (isLoading || detail === undefined) return <DetailSkeleton />
  if (detail === null) {
    return <ErrorState title="Dizi bulunamadı" description="Bu dizi kaldırılmış ya da hiç var olmamış olabilir." />
  }

  const overall = getShowCompletion(detail.seasons, episodeProgress)
  const season = detail.seasons.find((s) => s.seasonNumber === selectedSeason) ?? detail.seasons[0]
  const seasonCompletion = season ? getSeasonCompletion(season, episodeProgress) : { watchedCount: 0, totalCount: 0, percent: 0 }
  const isWatchlisted = entry?.status === 'planned'
  const metaLine = [detail.year, detail.network, TV_STATUS_LABEL[detail.status], `${detail.numberOfSeasons} sezon`]
    .filter(Boolean)
    .join(' · ')
  const nextEpisode = getNextEpisode(detail.seasons, episodeProgress)
  const markUpTo = (target: Episode) => {
    const today = new Date()
    const watchedIds = new Set(episodeProgress.filter((p) => p.watched).map((p) => p.id))
    const toMark = detail.seasons
      .flatMap((s) => s.episodes)
      .filter(
        (e) =>
          (e.seasonNumber < target.seasonNumber || (e.seasonNumber === target.seasonNumber && e.episodeNumber <= target.episodeNumber)) &&
          !(e.airDate && new Date(e.airDate) > today) &&
          !watchedIds.has(episodeProgressId(mediaId, e.seasonNumber, e.episodeNumber)),
      )
    void useLibraryStore.getState().markEpisodesWatched(mediaId, toMark)
    toast({ title: `${toMark.length} bölüm izlendi olarak işaretlendi`, description: `${detail.title} · S${target.seasonNumber} E${target.episodeNumber}'e kadar`, variant: 'success' })
  }
  const nextAired = nextEpisode && !(nextEpisode.airDate && new Date(nextEpisode.airDate) > new Date()) ? nextEpisode : null
  const markNext = () => {
    if (!nextAired) return
    const { seasonNumber, episodeNumber } = nextAired
    void useLibraryStore.getState().markEpisodeWatched(mediaId, seasonNumber, episodeNumber, undefined, nextAired.runtime ?? undefined)
    if (selectedSeason !== seasonNumber) setSelectedSeason(seasonNumber)
    toast({
      title: `S${seasonNumber} B${episodeNumber} izlendi`,
      description: nextAired.name ? `${detail.title} · ${nextAired.name}` : detail.title,
      variant: 'success',
      action: { label: 'Geri al', onClick: () => useLibraryStore.getState().markEpisodeUnwatched(mediaId, seasonNumber, episodeNumber) },
    })
  }
  const highlightedEpisodeId = continueParam ? `${mediaId}-${continueParam}` : undefined

  return (
    <div className="flex flex-col gap-8 pb-10">
      <DetailHero
        backdropPath={detail.backdropPath}
        posterPath={detail.posterPath}
        title={detail.title}
        originalTitle={detail.originalTitle}
        metaLine={metaLine}
        genres={detail.genres.map((g) => g.name)}
        voteAverage={detail.voteAverage}
        match={<MatchBadge detail={detail} />}
        actions={
          <>
            {nextAired ? (
              <Button variant="primary" onClick={markNext} title={nextAired.name || undefined}>
                <Play className="h-4 w-4" fill="currentColor" />
                {overall.watchedCount === 0 ? 'İlk bölümü izledim' : `S${nextAired.seasonNumber} B${nextAired.episodeNumber} izledim`}
              </Button>
            ) : overall.totalCount > 0 && overall.watchedCount === overall.totalCount ? (
              <Button variant="secondary" disabled>
                <CheckCheck className="h-4 w-4" /> Hepsi izlendi
              </Button>
            ) : null}
            {overall.watchedCount < overall.totalCount && (
              <Button variant="outline" onClick={() => setMarkAllOpen(true)}>
                <Check className="h-4 w-4" /> Tümünü izledim
              </Button>
            )}
            <Button
              variant={isWatchlisted ? 'secondary' : 'outline'}
              onClick={() => (isWatchlisted ? removeFromWatchlist(toSummary(detail)) : addToWatchlist(toSummary(detail)))}
            >
              <Bookmark className="h-4 w-4" fill={isWatchlisted ? 'currentColor' : 'none'} />
              {isWatchlisted ? 'İzleme Listesinde' : 'İzleme Listesine Ekle'}
            </Button>
            <TrailerButton youtubeKey={detail.trailerKey} title={detail.title} />
            <div className="flex items-center">
              <Button variant="ghost" size="icon" aria-label="Favorile" onClick={() => toggleFavorite(toSummary(detail))}>
                <Heart className="h-4 w-4" fill={entry?.isFavorite ? 'currentColor' : 'none'} />
              </Button>
              <Button variant="ghost" size="icon" aria-label="Listeye ekle" onClick={() => setListDialogOpen(true)}>
                <ListPlus className="h-4 w-4" />
              </Button>
              <ShareButton title={detail.title} />
              {!entry && !dismissed.has(mediaId) && (
                <Button variant="ghost" size="icon" aria-label="İlgilenmiyorum" title="İlgilenmiyorum - bir daha önerme" onClick={() => dismiss(toSummary(detail))}>
                  <EyeOff className="h-4 w-4" />
                </Button>
              )}
            </div>
          </>
        }
        statusBadge={
          overall.totalCount > 0 ? (
            <span className="rounded-full bg-surface-2 px-2.5 py-0.5 font-mono text-xs text-text-muted">
              {overall.watchedCount}/{overall.totalCount} bölüm · %{overall.percent}
            </span>
          ) : undefined
        }
      />

      <p className="max-w-3xl text-text-muted">{detail.overview}</p>

      <WhereToWatch providers={detail.watchProviders} />

      <RatingReviewCard mediaId={mediaId} mediaType="tv" />

      <EpisodeHeatmap
        seasons={detail.seasons}
        onPick={(e) => {
          setSelectedSeason(e.seasonNumber)
          setSearchParams({ continue: `s${e.seasonNumber}e${e.episodeNumber}` }, { replace: true })
        }}
      />

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight text-text sm:text-xl">Bölümler</h2>
        </div>
        {detail.seasons.length > 1 && (
          <div role="tablist" aria-label="Sezonlar" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {detail.seasons.map((s) => {
              const c = getSeasonCompletion(s, episodeProgress)
              const active = s.seasonNumber === season?.seasonNumber
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedSeason(s.seasonNumber)
                    if (continueParam) setSearchParams({}, { replace: true })
                  }}
                  className={cn(
                    'relative flex shrink-0 items-center gap-2 overflow-hidden rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
                    active ? 'border-accent/60 bg-accent/15 text-accent' : 'border-border text-text-muted hover:text-text',
                  )}
                >
                  {s.name}
                  {c.percent >= 100 ? (
                    <Check className="h-3.5 w-3.5 text-success" strokeWidth={3} />
                  ) : c.watchedCount > 0 ? (
                    <span className="font-mono text-[10px] opacity-80">%{c.percent}</span>
                  ) : null}
                  {c.percent > 0 && c.percent < 100 && (
                    <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-accent/30">
                      <span className="block h-full bg-accent" style={{ width: `${c.percent}%` }} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}

        {season && (
          <>
            <div className="flex items-center gap-3">
              <ProgressBar percent={seasonCompletion.percent} className="max-w-xs flex-1" label="Sezon ilerlemesi" />
              <span className="font-mono text-xs text-text-subtle">
                {seasonCompletion.watchedCount}/{seasonCompletion.totalCount} · %{seasonCompletion.percent}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => useLibraryStore.getState().markSeasonWatched(mediaId, season)}
              >
                <Check className="h-3.5 w-3.5" /> Sezonu işaretle
              </Button>
            </div>

            {continueParam && (
              <div className="flex items-center justify-between rounded-md bg-accent/10 px-3 py-2 text-sm text-accent">
                <span>Kaldığın yerden devam ediyorsun.</span>
                <button type="button" onClick={() => setSearchParams({}, { replace: true })} aria-label="Kapat">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="flex flex-col gap-1">
              {season.episodes.map((episode) => (
                <EpisodeRow
                  key={episode.id}
                  episode={episode}
                  highlighted={episode.id === highlightedEpisodeId}
                  isNext={nextEpisode?.id === episode.id}
                  onWatchedUpToHere={() => markUpTo(episode)}
                  rowRef={episode.id === highlightedEpisodeId ? (el) => (highlightRef.current = el) : undefined}
                />
              ))}
            </div>
          </>
        )}
      </section>

      <CastRail cast={detail.cast} crew={detail.crew} />

      <MediaRail title="Benzer Diziler" items={similar} />
      <MediaRail title="Önerilen Diziler" items={recommended} />

      {entry && (
        <button
          type="button"
          onClick={() => setRemoveConfirmOpen(true)}
          className="flex w-fit items-center gap-2 text-sm text-text-subtle hover:text-danger"
        >
          <Trash2 className="h-3.5 w-3.5" /> Kitaplıktan kaldır
        </button>
      )}

      <AddToListDialog open={listDialogOpen} onOpenChange={setListDialogOpen} mediaId={mediaId} mediaTitle={detail.title} />
      <ConfirmDialog
        open={markAllOpen}
        onOpenChange={setMarkAllOpen}
        title="Tüm bölümler izlendi olarak işaretlensin mi?"
        confirmLabel="Hepsini işaretle"
        destructive={false}
        description={`"${detail.title}" dizisinin ${overall.totalCount - overall.watchedCount} izlenmemiş bölümü işaretlenecek.`}
        onConfirm={async () => {
          await useLibraryStore.getState().markAllEpisodesWatched(mediaId, detail.seasons)
          setSearchParams({}, { replace: true })
        }}
      />
      <ConfirmDialog
        open={removeConfirmOpen}
        onOpenChange={setRemoveConfirmOpen}
        title="Kitaplıktan kaldırılsın mı?"
        description={`"${detail.title}" tüm bölüm ilerlemesi, puanı ve notuyla birlikte kitaplığından kaldırılacak.`}
        onConfirm={() => useLibraryStore.getState().removeFromLibrary(mediaId)}
      />
    </div>
  )
}
