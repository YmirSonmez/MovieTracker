import { create } from 'zustand'

/** The page-wide glow color, set by whatever the screen is "about" (a
 * detail page's title, the spotlight's current pick). Null = the default
 * warm accent glow. */
export const useAmbientStore = create<{ color: string | null }>(() => ({ color: null }))
