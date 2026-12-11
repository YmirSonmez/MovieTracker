import { create } from 'zustand'
import { storage } from '@/services/storage/repository'
import { persist } from './persist'
import { DEFAULT_SETTINGS } from '@/types/user'
import type { UserProfile, UserSettings } from '@/types/user'

const DEFAULT_PROFILE: Omit<UserProfile, 'joinedAt'> = {
  displayName: 'Film Sever',
  avatarEmoji: '🎬',
  favoriteGenreIds: [],
  favoriteMediaIds: [],
}

interface ProfileState {
  hydrated: boolean
  profile: UserProfile
  settings: UserSettings

  hydrate: () => Promise<void>
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  hydrated: false,
  profile: { ...DEFAULT_PROFILE, joinedAt: new Date().toISOString() },
  settings: DEFAULT_SETTINGS,

  async hydrate() {
    const [storedProfile, storedSettings] = await Promise.all([storage.getProfile(), storage.getSettings()])
    const profile = storedProfile ?? { ...DEFAULT_PROFILE, joinedAt: new Date().toISOString() }
    // Merged over the defaults so settings saved (or synced, or imported)
    // before a newer option existed still get that option's default.
    const settings = { ...DEFAULT_SETTINGS, ...storedSettings }
    // Written as "initial" defaults: they must never outrank the real
    // profile/settings arriving from another device on first sync.
    if (!storedProfile) await storage.putProfile(profile, { initial: true })
    if (!storedSettings) await storage.putSettings(settings, { initial: true })
    set({ profile, settings, hydrated: true })
  },

  async updateProfile(patch) {
    const updated = { ...get().profile, ...patch }
    set({ profile: updated })
    await persist(storage.putProfile(updated), () => get().hydrate())
  },

  async updateSettings(patch) {
    const updated = { ...get().settings, ...patch }
    set({ settings: updated })
    await persist(storage.putSettings(updated), () => get().hydrate())
  },
}))
