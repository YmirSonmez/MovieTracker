import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, Home, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui'

const RELOAD_FLAG = 'mt:chunk-reload'

/** A page's code file is gone - the app was updated since this tab
 * loaded, and the old hashed chunk no longer exists on the server. */
function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError/i.test(message)
}

interface Props {
  children: ReactNode
}

interface State {
  error: unknown
}

/**
 * Keeps one broken page from blanking the whole app: the navigation stays,
 * the page area explains and offers a way out. Keyed by route in the
 * layout, so moving to another page starts fresh. A stale code chunk
 * (right after an update) reloads the app once instead of showing an error.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: unknown): State {
    return { error }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    // At most one automatic reload a minute, so a chunk that's truly
    // missing can never cause a reload loop.
    const last = Number(sessionStorage.getItem(RELOAD_FLAG) ?? 0)
    if (isStaleChunkError(error) && Date.now() - last > 60_000) {
      sessionStorage.setItem(RELOAD_FLAG, String(Date.now()))
      window.location.reload()
      return
    }
    console.error('Sayfa hatası:', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex flex-col items-center gap-4 rounded-lg border border-border bg-surface px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-danger/10 text-danger">
          <AlertTriangle className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-text">Bu sayfa açılırken bir sorun çıktı</h2>
          <p className="mx-auto max-w-sm text-sm text-text-muted">Kitaplığın ve ayarların güvende. Sayfayı yenilemek genellikle sorunu çözer.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => window.location.reload()}>
            <RefreshCw className="h-4 w-4" /> Yenile
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              window.location.hash = '#/'
              this.setState({ error: null })
            }}
          >
            <Home className="h-4 w-4" /> Ana sayfa
          </Button>
        </div>
      </div>
    )
  }
}
