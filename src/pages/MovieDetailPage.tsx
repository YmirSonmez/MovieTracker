import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Bookmark, Check, EyeOff, Heart, ListPlus, RotateCcw, Trash2 } from 'lucide-react'
import { isLiveDataConfigured, queries, useQuery } from '@/services'
import { getAllSummaries } from '@/data/catalog'
import { toSummary } from '@/utils/media'
import { findSimilarByGenre } from '@/utils/recommend'
import { useDismissedIds, useSeenFilter } from '@/hooks/useSeenFilter'
import { useLibraryStore } from '@/store/libraryStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { useLibraryActions } from '@/hooks/useLibraryActions'
import { Button, ConfirmDialog, ErrorState } from '@/components/ui'
import { DetailHero } from '@/components/media/DetailHero'
import { MatchBadge } from '@/components/media/MatchBadge'
import { DetailSkeleton } from '@/components/media/DetailSkeleton'
import { CastRail } from '@/components/media/CastRail'
import { MediaRail } from '@/components/media/MediaRail'
import { RatingReviewCard } from '@/components/media/RatingReviewCard'
import { AddToListDialog } from '@/components/media/AddToListDialog'
import { ShareButton } from '@/components/media/ShareButton'
import { TrailerButton } from '@/components/media/TrailerButton'
import { WhereToWatch } from '@/components/media/WhereToWatch'
import { WatchHistoryCard } from '@/components/media/WatchHistoryCard'

export function MovieDetailPage() {
  const { mediaId = '' } = useParams()
  // Keyed so every per-title bit of state starts fresh when one movie page
  // links straight to another.
  return <MovieDetail key={mediaId} mediaId={mediaId} />
}

function MovieDetail({ mediaId }: { mediaId: string }) {
  const { data: detail, error, isLoading, refetch } = useQuery(queries.movieDetail(mediaId))
  const [listDialogOpen, setListDialogOpen] = useState(false)
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false)

  const entry = useLibraryStore((s) => s.entries[mediaId])
  const dismissed = useDismissedIds()
  const watchedAt = useLibraryStore((s) => s.watchRecords.find((r) => r.mediaId === mediaId)?.watchedAt)
  const { toggleFavorite, addToWatchlist, removeFromWatchlist, markWatched, markUnwatched, dismiss } = useLibraryActions()

  useEffect(() => {
    if (detail) void useMediaCacheStore.getState().cache([toSummary(detail)])
  }, [detail])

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
    return <ErrorState title="Film bulunamadı" description="Bu film kaldırılmış ya da hiç var olmamış olabilir." />
  }

  const isWatched = entry?.status === 'completed'
  const isWatchlisted = entry?.status === 'planned'
  const runtimeLabel = detail.runtime ? `${Math.floor(detail.runtime / 60)}s ${detail.runtime % 60}dk` : null
  const metaLine = [detail.year, runtimeLabel, detail.director?.name].filter(Boolean).join(' · ')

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
            <Button
              variant={isWatched ? 'secondary' : 'primary'}
              onClick={() => (isWatched ? markUnwatched(toSummary(detail)) : markWatched(toSummary(detail)))}
            >
              <Check className="h-4 w-4" />
              {isWatched ? 'İzledim' : 'İzledim olarak işaretle'}
            </Button>
            {isWatched && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Tekrar izledim"
                onClick={() => useLibraryStore.getState().rewatch(mediaId, 'movie', undefined, detail.runtime ?? undefined)}
              >
                <RotateCcw className="h-4 w-4" />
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
          isWatched && watchedAt ? (
            <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-medium text-success">
              {new Date(watchedAt).toLocaleDateString('tr-TR')} tarihinde izlendi
            </span>
          ) : undefined
        }
      />

      <p className="max-w-3xl text-text-muted">{detail.overview}</p>

      <WhereToWatch providers={detail.watchProviders} />

      <RatingReviewCard mediaId={mediaId} mediaType="movie" />

      <WatchHistoryCard summary={toSummary(detail)} />

      <CastRail cast={detail.cast} crew={detail.director ? [detail.director, ...detail.crew] : detail.crew} />

      {detail.productionCountries.length > 0 && (
        <p className="text-sm text-text-subtle">Yapım: {detail.productionCountries.join(', ')}</p>
      )}

      <MediaRail title="Benzer Filmler" items={similar} />
      <MediaRail title="Önerilen Filmler" items={recommended} />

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
        open={removeConfirmOpen}
        onOpenChange={setRemoveConfirmOpen}
        title="Kitaplıktan kaldırılsın mı?"
        description={`"${detail.title}" izleme geçmişi, puanı ve notuyla birlikte kitaplığından kaldırılacak.`}
        onConfirm={() => useLibraryStore.getState().removeFromLibrary(mediaId)}
      />
    </div>
  )
}
