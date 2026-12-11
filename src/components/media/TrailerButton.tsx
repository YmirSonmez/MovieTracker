import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Play, X } from 'lucide-react'
import { Button } from '@/components/ui'
import { Z_INDEX } from '@/utils/constants'

/** "Fragman": the trailer in a large overlay, played from YouTube's
 * privacy-enhanced domain only once opened. */
export function TrailerButton({ youtubeKey, title }: { youtubeKey?: string; title: string }) {
  const [open, setOpen] = useState(false)
  if (!youtubeKey) return null
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button variant="outline">
          <Play className="h-4 w-4" fill="currentColor" /> Fragman
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 bg-black/85 backdrop-blur-sm data-[state=open]:animate-[fade-in_150ms_ease-out]"
          style={{ zIndex: Z_INDEX.modalOverlay }}
        />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 w-[min(94vw,64rem)] -translate-x-1/2 -translate-y-1/2 data-[state=open]:animate-[scale-in_150ms_ease-out]"
          style={{ zIndex: Z_INDEX.modal }}
        >
          <Dialog.Title className="sr-only">{title} - fragman</Dialog.Title>
          <div className="aspect-video w-full overflow-hidden rounded-lg bg-black shadow-2xl">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${youtubeKey}?autoplay=1&rel=0`}
              title={`${title} fragmanı`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="h-full w-full"
            />
          </div>
          <Dialog.Close asChild>
            <button
              type="button"
              aria-label="Kapat"
              className="absolute -top-12 right-0 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
