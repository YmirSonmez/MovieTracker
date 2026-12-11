import { Share2 } from 'lucide-react'
import { Button } from '@/components/ui'
import { toast } from '@/store/toastStore'

/** Shares a title's page through the system share sheet where there is
 * one (phones), otherwise copies its link. */
export function ShareButton({ title }: { title: string }) {
  async function share() {
    const url = window.location.href
    if (navigator.share) {
      try {
        await navigator.share({ title, text: `${title} - Movie Tracker`, url })
      } catch {
        // Dismissed - nothing to do.
      }
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      toast({ title: 'Bağlantı kopyalandı', description: title, variant: 'success' })
    } catch {
      toast({ title: 'Bağlantı kopyalanamadı', variant: 'danger' })
    }
  }
  return (
    <Button variant="ghost" size="icon" aria-label="Paylaş" title="Paylaş" onClick={() => void share()}>
      <Share2 className="h-4 w-4" />
    </Button>
  )
}
