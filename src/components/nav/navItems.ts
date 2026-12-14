import { BarChart3, Bookmark, Calendar, Clapperboard, Compass, Home, Layers, LayoutGrid, ListVideo, Tv, Library as LibraryIcon } from 'lucide-react'
import { ROUTES } from '@/utils/routes'

export interface NavItem {
  label: string
  path: string
  icon: typeof Home
  comingSoon?: boolean
}

export const PRIMARY_NAV: NavItem[] = [
  { label: 'Ana Sayfa', path: ROUTES.home, icon: Home },
  { label: 'Keşfet', path: ROUTES.discover, icon: Compass },
  { label: 'Hızlı Tara', path: ROUTES.swipe, icon: Layers },
  { label: 'Filmler', path: ROUTES.movies, icon: Clapperboard },
  { label: 'Diziler', path: ROUTES.tvShows, icon: Tv },
  { label: 'Kitaplığım', path: ROUTES.library, icon: LibraryIcon },
  { label: 'İzleme Listesi', path: ROUTES.watchlist, icon: Bookmark },
  { label: 'Takvim', path: ROUTES.calendar, icon: Calendar },
  { label: 'İstatistikler', path: ROUTES.statistics, icon: BarChart3 },
  { label: 'Kapak Duvarı', path: ROUTES.wall, icon: LayoutGrid },
  { label: 'Listelerim', path: ROUTES.lists, icon: ListVideo },
]
