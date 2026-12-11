export interface ProfileNote {
  id: string
  text: string
  createdAt: string
  updatedAt: string
}

export interface UserProfile {
  displayName: string
  avatarEmoji: string
  joinedAt: string
  favoriteGenreIds: number[]
  favoriteMediaIds: string[]
  /** Free-form personal notes. Optional: profiles saved before notes existed lack it. */
  notes?: ProfileNote[]
  /** Titles marked "not interested": kept out of Discover and recommendations. */
  dismissedIds?: string[]
  /** Movies-per-year goals, keyed by year ("2026": 50). */
  yearlyGoals?: Record<string, number>
}

export type ThemePreference = 'dark' | 'light' | 'system'

export interface UserSettings {
  theme: ThemePreference
  compactLayout: boolean
  autoMarkNextEpisode: boolean
  confirmBeforeMarkingWatched: boolean
  /** Keep titles already watched (or being watched / dropped) out of
   * Discover, catalog lists, recommendations and "similar" rails. Optional:
   * settings saved before it existed read it from DEFAULT_SETTINGS. */
  hideWatchedInDiscover?: boolean
  /** Also keep watchlist titles out of those places. */
  hideWatchlistInDiscover?: boolean
  /** Ask for a star rating right after a title is first marked watched. */
  askRatingAfterWatch?: boolean
}

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'dark',
  compactLayout: false,
  autoMarkNextEpisode: false,
  confirmBeforeMarkingWatched: false,
  hideWatchedInDiscover: true,
  hideWatchlistInDiscover: false,
  askRatingAfterWatch: true,
}

/**
 * A visitor's own TMDB key, entered in Settings. Kept separate from
 * UserSettings because it travels with backups (per the user's explicit
 * choice) and callers that only need app preferences shouldn't need to
 * touch anything key-shaped.
 */
export interface ApiConfig {
  tmdbApiKey?: string
}

export const DEFAULT_API_CONFIG: ApiConfig = {}
