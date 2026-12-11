import { create } from 'zustand'
import type { MediaSummary } from '@/types/media'

interface RatePromptState {
  pending: MediaSummary | null
  ask: (summary: MediaSummary) => void
  dismiss: () => void
}

/** The "how was it?" card shown right after a title is first marked watched. */
export const useRatePromptStore = create<RatePromptState>((set) => ({
  pending: null,
  ask: (summary) => set({ pending: summary }),
  dismiss: () => set({ pending: null }),
}))
