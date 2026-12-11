import { Link } from 'react-router-dom'
import { CheckCircle2, Database, Download, XCircle } from 'lucide-react'
import { useProfileStore } from '@/store/profileStore'
import { toast } from '@/store/toastStore'
import { useApiConfigStore } from '@/store/apiConfigStore'
import { applyTheme } from '@/utils/theme'
import { isLiveDataConfigured } from '@/services'
import { useInstallPrompt } from '@/hooks/useInstallPrompt'
import { ROUTES } from '@/utils/routes'
import { Badge, Button, Select, Switch } from '@/components/ui'
import { SettingsRow, SettingsSection } from '@/components/settings/SettingsRow'
import { TmdbKeyField } from '@/components/settings/TmdbKeyField'
import { AccountSection } from '@/components/settings/AccountSection'
import type { ThemePreference } from '@/types/user'

export function SettingsPage() {
  const settings = useProfileStore((s) => s.settings)
  const updateSettings = useProfileStore((s) => s.updateSettings)
  const updateProfile = useProfileStore((s) => s.updateProfile)
  const dismissedCount = useProfileStore((s) => s.profile.dismissedIds?.length ?? 0)
  // Subscribing to the personal key directly makes this component re-render
  // when it changes, so the badge below (driven by isLiveDataConfigured())
  // reflects the latest value instead of the one captured at first render.
  useApiConfigStore((s) => s.config.tmdbApiKey)
  const liveData = isLiveDataConfigured()
  const { canInstall, promptInstall } = useInstallPrompt()

  return (
    <div className="flex max-w-2xl flex-col gap-8 py-6">
      <h1 className="text-2xl font-bold text-text">Ayarlar</h1>

      <AccountSection />

      {canInstall && (
        <SettingsSection title="Uygulama">
          <SettingsRow
            title="Movie Tracker'ı yükle"
            description="Cihazına yükleyip bir uygulama gibi tam ekran kullan"
            control={
              <Button size="sm" onClick={promptInstall}>
                <Download className="h-3.5 w-3.5" /> Yükle
              </Button>
            }
          />
        </SettingsSection>
      )}

      <SettingsSection title="Görünüm">
        <SettingsRow
          title="Tema"
          description="Karanlık, aydınlık veya sistem tercihine göre"
          control={
            <Select
              size="sm"
              value={settings.theme}
              onValueChange={(v) => {
                updateSettings({ theme: v as ThemePreference })
                applyTheme(v as ThemePreference)
              }}
              options={[
                { value: 'dark', label: 'Karanlık' },
                { value: 'light', label: 'Aydınlık' },
                { value: 'system', label: 'Sistem' },
              ]}
            />
          }
        />
        <SettingsRow
          title="Kompakt düzen"
          description="Izgaralarda daha küçük kartlarla bir bakışta daha fazla içerik göster"
          control={<Switch checked={settings.compactLayout} onCheckedChange={(v) => updateSettings({ compactLayout: v })} />}
        />
      </SettingsSection>

      <SettingsSection title="Keşif ve Öneriler">
        <SettingsRow
          title="İzlediklerimi gizle"
          description="İzlediğin, izlemekte olduğun ya da bıraktığın yapımlar Keşfet, listeler, öneriler ve benzer yapımlarda gösterilmez"
          control={
            <Switch
              checked={settings.hideWatchedInDiscover ?? true}
              onCheckedChange={(v) => updateSettings({ hideWatchedInDiscover: v })}
              label="İzlediklerimi gizle"
            />
          }
        />
        <SettingsRow
          title="İzleme listemdekileri de gizle"
          description="Zaten listene eklediklerin de keşif ekranlarında yer kaplamasın"
          control={
            <Switch
              checked={settings.hideWatchlistInDiscover ?? false}
              onCheckedChange={(v) => updateSettings({ hideWatchlistInDiscover: v })}
              label="İzleme listemdekileri de gizle"
              disabled={!(settings.hideWatchedInDiscover ?? true)}
            />
          }
        />
        <SettingsRow
          title="İlgilenmediklerim"
          description={
            dismissedCount > 0
              ? `${dismissedCount} yapımı "ilgilenmiyorum" olarak işaretledin; bunlar hiçbir yerde önerilmez`
              : 'Kartlardaki göz simgesiyle işaretlediğin yapımlar burada sayılır'
          }
          control={
            <Button
              size="sm"
              variant="outline"
              disabled={dismissedCount === 0}
              onClick={() => {
                const previous = useProfileStore.getState().profile.dismissedIds ?? []
                void updateProfile({ dismissedIds: [] })
                toast({
                  title: 'Gizlenenler geri getirildi',
                  action: { label: 'Geri al', onClick: () => void useProfileStore.getState().updateProfile({ dismissedIds: previous }) },
                })
              }}
            >
              Sıfırla
            </Button>
          }
        />
      </SettingsSection>

      <SettingsSection title="İzleme ve Takip">
        <SettingsRow
          title="Sonraki bölümü otomatik işaretle"
          description="Bir bölümü izlendi yaptığında bir öncekini de işaretle"
          control={<Switch checked={settings.autoMarkNextEpisode} onCheckedChange={(v) => updateSettings({ autoMarkNextEpisode: v })} />}
        />
        <SettingsRow
          title="İzlendi işaretlemeden önce sor"
          description="Yanlışlıkla işaretlemeyi önler"
          control={<Switch checked={settings.confirmBeforeMarkingWatched} onCheckedChange={(v) => updateSettings({ confirmBeforeMarkingWatched: v })} />}
        />
        <SettingsRow
          title="İzledikten sonra puan sor"
          description="Bir yapımı izlendi işaretleyince hızlıca yıldız vermeni ister"
          control={<Switch checked={settings.askRatingAfterWatch ?? true} onCheckedChange={(v) => updateSettings({ askRatingAfterWatch: v })} />}
        />
      </SettingsSection>

      <SettingsSection title="Veri">
        <SettingsRow
          title="Film/dizi verisi"
          description={liveData ? 'TMDB API anahtarı yapılandırılmış, canlı veri kullanılıyor.' : 'API anahtarı yok, dahili örnek katalog kullanılıyor.'}
          control={
            <Badge variant={liveData ? 'success' : 'neutral'}>
              {liveData ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
              {liveData ? 'TMDB bağlı' : 'Çevrimdışı katalog'}
            </Badge>
          }
        />
        <TmdbKeyField />
        <SettingsRow
          title="Dışa/içe aktarma"
          description="Kitaplığını JSON/CSV olarak indir, bir dosyadan geri yükle ya da tüm verini sil"
          control={
            <Button size="sm" variant="outline" asChild>
              <Link to={ROUTES.dataManagement}>
                <Database className="h-3.5 w-3.5" /> Veri Yönetimi
              </Link>
            </Button>
          }
        />
      </SettingsSection>
    </div>
  )
}
