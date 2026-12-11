import { ExternalLink, MonitorPlay } from 'lucide-react'
import type { WatchProvider, WatchProviders } from '@/types/media'

function ProviderGroup({ label, providers }: { label: string; providers: WatchProvider[] }) {
  if (providers.length === 0) return null
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-text-subtle">{label}</span>
      <div className="flex flex-wrap gap-2">
        {providers.slice(0, 8).map((p) => (
          <span key={p.id} className="flex items-center gap-2 rounded-full border border-border bg-surface-2/60 py-1 pl-1 pr-3 text-xs font-medium text-text" title={p.name}>
            {p.logoPath ? (
              <img src={p.logoPath} alt="" loading="lazy" className="h-6 w-6 rounded-full object-cover" />
            ) : (
              <span className="h-6 w-6 rounded-full bg-surface" />
            )}
            {p.name}
          </span>
        ))}
      </div>
    </div>
  )
}

/** "Nerede izlenir?" - streaming / rent / buy options in Turkey. Renders
 * nothing when TMDB has no data for the title. */
export function WhereToWatch({ providers }: { providers?: WatchProviders }) {
  if (!providers || providers.stream.length + providers.rent.length + providers.buy.length === 0) return null
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-text">
          <MonitorPlay className="h-5 w-5 text-accent" /> Nerede izlenir?
        </h2>
        {providers.link && (
          <a
            href={providers.link}
            target="_blank"
            rel="noreferrer noopener"
            className="flex items-center gap-1 text-xs font-medium text-text-muted transition-colors hover:text-accent"
          >
            JustWatch <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
      <ProviderGroup label="Abonelikle" providers={providers.stream} />
      <ProviderGroup label="Kirala" providers={providers.rent} />
      <ProviderGroup label="Satın al" providers={providers.buy} />
    </section>
  )
}
