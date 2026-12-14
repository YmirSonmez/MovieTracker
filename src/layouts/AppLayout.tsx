import { Suspense, useCallback, useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { TopBar } from '@/components/nav/TopBar'
import { Sidebar } from '@/components/nav/Sidebar'
import { BottomNav } from '@/components/nav/BottomNav'
import { BootSplash } from '@/components/nav/BootSplash'
import { Toaster } from '@/components/ui'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { BackToTop } from '@/components/nav/BackToTop'
import { AmbientGlow } from '@/components/ambient/AmbientGlow'
import { RatePrompt } from '@/components/rating/RatePrompt'
import { bootStores } from '@/store/init'
import { useProfileStore } from '@/store/profileStore'
import { useSyncStore } from '@/store/syncStore'
import { toast } from '@/store/toastStore'
import { applyTheme, watchSystemTheme } from '@/utils/theme'
import { useGlobalShortcuts } from '@/hooks/useGlobalShortcuts'
import { useScrollMemory } from '@/hooks/useScrollMemory'
import { lazyPage, preloadPages } from '@/utils/lazyPage'
import { openPicker, usePickerStore } from '@/store/pickerStore'
import { getAccessToken, getAccount, isGoogleConfigured } from '@/services/auth/google'
import { hasSyncedBefore, reconnectGoogle, startSync, syncNow } from '@/services/sync/engine'
import { warmQueryCache } from '@/services'
import { ROUTES } from '@/utils/routes'

/** A first-time device waits this long at most for its data before showing
 * the app anyway (sync carries on in the background). */
const FIRST_SYNC_WAIT_MS = 20_000

// Overlays load on first use (and in the idle preload queue), keeping them
// out of the boot bundle.
const CommandPalette = lazyPage(() => import('@/components/CommandPalette').then((m) => m.CommandPalette))
const ShortcutsDialog = lazyPage(() => import('@/components/nav/ShortcutsDialog').then((m) => m.ShortcutsDialog))
const WhatToWatchDialog = lazyPage(() => import('@/components/picker/WhatToWatchDialog').then((m) => m.WhatToWatchDialog))

export function AppLayout() {
  const [ready, setReady] = useState(false)
  const [fetchingAccount, setFetchingAccount] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const pickerOpen = usePickerStore((s) => s.open)
  // Once mounted, an overlay stays mounted so its close animation can play.
  const [paletteUsed, setPaletteUsed] = useState(false)
  const [pickerUsed, setPickerUsed] = useState(false)
  if (paletteOpen && !paletteUsed) setPaletteUsed(true)
  if (pickerOpen && !pickerUsed) setPickerUsed(true)
  const theme = useProfileStore((s) => s.settings.theme)
  const { pathname, search } = useLocation()
  // The only gate: is this device linked to an account at all? An expired
  // token never locks anyone out - local data stays usable and sync
  // catches up once the session is renewed.
  const signedOut = isGoogleConfigured() && !getAccount()

  useEffect(() => {
    if (signedOut) return
    let cancelled = false
    let stopSync: (() => void) | undefined
    warmQueryCache()
    void (async () => {
      await bootStores()
      if (cancelled) return
      const firstTime = isGoogleConfigured() && Boolean(getAccessToken()) && navigator.onLine && !(await hasSyncedBefore())
      if (cancelled) return
      setFetchingAccount(firstTime)
      setReady(true)
      stopSync = startSync()
      preloadPages()
      if (firstTime) {
        await Promise.race([syncNow(), new Promise((resolve) => setTimeout(resolve, FIRST_SYNC_WAIT_MS))])
        if (!cancelled) setFetchingAccount(false)
      }
    })()
    return () => {
      cancelled = true
      stopSync?.()
    }
  }, [signedOut])

  // Re-applied whenever the setting changes - including when it arrives
  // from another device.
  useEffect(() => {
    if (!ready) return
    applyTheme(theme)
    return watchSystemTheme(() => useProfileStore.getState().settings.theme)
  }, [ready, theme])

  // A renewal the user started themselves (the "Yeniden bağlan" button)
  // that didn't work - say why, with the way out right on the toast. The
  // failure stays in the store so the sync panel can explain it too, until
  // a sync succeeds. Silent renewals fail quietly: the sync chip says it.
  useEffect(() => {
    const failure = useSyncStore.getState().authFailure
    if (!failure || failure.silent || signedOut) return
    toast({
      title: 'Google oturumu yenilenemedi',
      description: failure.message,
      variant: 'danger',
      action: { label: failure.reason === 'mismatch' ? 'Doğru hesabı seç' : 'Tekrar dene', onClick: reconnectGoogle },
    })
  }, [signedOut])

  const [helpOpen, setHelpOpen] = useState(false)
  const navigate = useNavigate()
  // Home-screen shortcut: #/?pick=1 opens "Ne izlesem?" once the app is up.
  useEffect(() => {
    if (!ready || !new URLSearchParams(search).has('pick')) return
    openPicker()
    navigate(ROUTES.home, { replace: true })
  }, [ready, search, navigate])
  const openPalette = useCallback(() => setPaletteOpen(true), [])
  const openHelp = useCallback(() => setHelpOpen(true), [])
  useGlobalShortcuts(openPalette, openHelp)
  useScrollMemory(ready && !fetchingAccount)

  if (signedOut) return <Navigate to={ROUTES.login} replace />
  if (!ready) return <BootSplash />
  if (fetchingAccount) return <BootSplash message="Verilerin Google Drive’dan getiriliyor…" />

  return (
    <div className="min-h-dvh text-text">
      <AmbientGlow />
      <TopBar onOpenSearch={() => setPaletteOpen(true)} />
      <div className="mx-auto flex max-w-[1400px] gap-6 px-4 pb-24 pt-4 sm:px-6 lg:pb-10">
        <div className="sticky top-20 hidden h-[calc(100dvh-6rem)] shrink-0 self-start lg:block">
          <Sidebar />
        </div>
        <main className="min-w-0 flex-1 pb-6">
          <ErrorBoundary key={pathname}>
            <div key={pathname} className="page-enter">
              <Outlet />
            </div>
          </ErrorBoundary>
        </main>
      </div>
      <BottomNav />
      <Suspense fallback={null}>
        {paletteUsed && <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />}
        {pickerUsed && <WhatToWatchDialog />}
        {helpOpen && <ShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} />}
      </Suspense>
      <BackToTop />
      <RatePrompt />
      <Toaster />
    </div>
  )
}
