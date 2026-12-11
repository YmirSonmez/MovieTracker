import type { MediaSummary } from '@/types/media'
import { MediaCard } from './MediaCard'
import { EmptyState } from '@/components/ui'
import { SearchX } from 'lucide-react'
import { useProfileStore } from '@/store/profileStore'
import { cn } from '@/utils/cn'

export function MediaGrid({ items }: { items: MediaSummary[] }) {
  const compact = useProfileStore((s) => s.settings.compactLayout)
  if (items.length === 0) {
    return <EmptyState icon={SearchX} title="Sonuç bulunamadı" description="Filtreleri değiştirip tekrar dene." />
  }
  return (
    <div
      className={cn(
        'grid',
        compact
          ? 'grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 xl:grid-cols-8'
          : 'grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6',
      )}
    >
      {items.map((item) => (
        <MediaCard key={item.id} summary={item} />
      ))}
    </div>
  )
}
