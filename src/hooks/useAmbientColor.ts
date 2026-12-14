import { useEffect, useState } from 'react'
import { ambientColorOf } from '@/utils/ambientColor'
import { useAmbientStore } from '@/store/ambientStore'

/** The ambient color of one image (null until known, or if it has none). */
export function useAmbientColor(url: string | null | undefined): string | null {
  const [state, setState] = useState<{ url: string | null | undefined; color: string | null }>({ url, color: null })
  useEffect(() => {
    let cancelled = false
    void ambientColorOf(url).then((color) => {
      if (!cancelled) setState({ url, color })
    })
    return () => {
      cancelled = true
    }
  }, [url])
  return state.url === url ? state.color : null
}

/** Tints the whole page's glow with this image's color while mounted. */
export function usePageAmbient(url: string | null | undefined): string | null {
  const color = useAmbientColor(url)
  useEffect(() => {
    if (color) useAmbientStore.setState({ color })
  }, [color])
  useEffect(() => () => useAmbientStore.setState({ color: null }), [])
  return color
}
