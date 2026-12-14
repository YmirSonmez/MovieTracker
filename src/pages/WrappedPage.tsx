import { useCallback, useMemo } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { useLibraryStore } from '@/store/libraryStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { useProfileStore } from '@/store/profileStore'
import { computeWrapped } from '@/utils/wrapped'
import { WrappedStory } from '@/components/wrapped/WrappedStory'
import { Button } from '@/components/ui'
import { ROUTES } from '@/utils/routes'

/** #/ozet/2026 - the year-end story for one year. */
export function WrappedPage() {
  const { year: param } = useParams()
  const year = Number(param) || new Date().getFullYear()
  const watchRecords = useLibraryStore((s) => s.watchRecords)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const ratings = useRatingsStore((s) => s.ratings)
  const mediaCache = useMediaCacheStore((s) => s.items)
  const displayName = useProfileStore((s) => s.profile.displayName)
  const navigate = useNavigate()
  const location = useLocation()

  // Computed once per visit: a sync landing mid-story shouldn't reshuffle it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const data = useMemo(() => computeWrapped({ year, watchRecords, episodeProgress, ratings, mediaCache }), [year])

  const close = useCallback(() => {
    // Back to wherever the story was opened from; home if it was a direct link.
    if (location.key !== 'default') navigate(-1)
    else navigate(ROUTES.home, { replace: true })
  }, [location.key, navigate])

  if (!data) {
    return (
      <div className="flex flex-col items-center gap-4 px-4 py-20 text-center">
        <Sparkles className="h-7 w-7 text-accent" />
        <h1 className="text-2xl font-extrabold tracking-tight text-text">{year} için henüz bir hikâye yok</h1>
        <p className="max-w-sm text-text-muted">Bu yıl izlediğin bir film ya da bölüm olunca özetin burada hazır olacak.</p>
        <Button asChild>
          <Link to={ROUTES.discover}>Keşfetmeye başla</Link>
        </Button>
      </div>
    )
  }

  return <WrappedStory data={data} displayName={displayName || 'Sinefil'} onClose={close} />
}
