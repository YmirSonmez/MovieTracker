import { Play } from 'lucide-react'
import type { MediaSummary, Episode } from '@/types/media'
import { Card, ProgressBar } from '@/components/ui'
import { DetailLink } from './DetailLink'

interface ContinueWatchingCardProps {
  summary: MediaSummary
  nextEpisode: Episode
  percent: number
  lastWatchedAt?: string
  /** "14 bölüm · ~2 haftada biter", with a fuller sentence for the tooltip. */
  forecast?: { short: string; full: string } | null
}

function idleLabel(iso?: string): string | null {
  if (!iso) return null
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days < 7) return null
  if (days < 30) return `${Math.floor(days / 7)} haftadır ara verdin`
  if (days < 365) return `${Math.floor(days / 30)} aydır ara verdin`
  return '1 yılı aşkın ara'
}

export function ContinueWatchingCard({ summary, nextEpisode, percent, lastWatchedAt, forecast }: ContinueWatchingCardProps) {
  const idle = idleLabel(lastWatchedAt)
  const continueSearch = `?continue=s${nextEpisode.seasonNumber}e${nextEpisode.episodeNumber}`

  return (
    <Card className="group relative isolate flex gap-4 overflow-hidden p-3 transition-colors hover:border-text-subtle/40">
      {summary.backdropPath && (
        <img
          src={summary.backdropPath}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 -z-10 h-full w-full object-cover opacity-20 blur-sm transition-opacity duration-300 group-hover:opacity-30"
        />
      )}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-surface via-surface/90 to-surface/60" />
      <DetailLink mediaId={summary.id} mediaType="tv" search={continueSearch} className="block w-20 shrink-0 overflow-hidden rounded-sm shadow-lg shadow-black/30 sm:w-24">
        <div className="aspect-2/3 w-full bg-surface-2">
          {summary.posterPath && <img src={summary.posterPath} alt="" className="h-full w-full object-cover" />}
        </div>
      </DetailLink>
      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div className="min-w-0">
          <DetailLink mediaId={summary.id} mediaType="tv" search={continueSearch} className="block truncate font-semibold text-text hover:text-accent">
            {summary.title}
          </DetailLink>
          <p className="mt-0.5 font-mono text-xs text-text-subtle">
            S{nextEpisode.seasonNumber} E{String(nextEpisode.episodeNumber).padStart(2, '0')}
          </p>
          <p className="truncate text-sm text-text-muted">{nextEpisode.name}</p>
          {idle ? (
            <p className="mt-0.5 truncate text-[11px] font-medium text-warning">{idle}</p>
          ) : (
            forecast && (
              <p title={forecast.full} className="mt-0.5 truncate text-[11px] text-text-subtle">
                {forecast.short}
              </p>
            )
          )}
        </div>
        <div className="mt-2 flex items-center gap-3">
          <ProgressBar percent={percent} className="flex-1" label={`${summary.title} ilerlemesi`} />
          <span className="shrink-0 font-mono text-xs text-text-subtle">%{percent}</span>
        </div>
      </div>
      <DetailLink
        mediaId={summary.id}
        mediaType="tv"
        search={continueSearch}
        aria-label={`${summary.title} - devam et`}
        className="flex h-11 w-11 shrink-0 items-center justify-center self-center rounded-full bg-accent text-accent-foreground shadow-lg shadow-accent/25 transition-transform group-hover:scale-105 active:scale-95"
      >
        <Play className="h-4 w-4" fill="currentColor" />
      </DetailLink>
    </Card>
  )
}
