import { Modal } from '@/components/ui'

const GROUPS: { title: string; items: [string[], string][] }[] = [
  {
    title: 'Genel',
    items: [
      [['Ctrl', 'K'], 'Komut paleti / arama'],
      [['/'], 'Hızlı arama'],
      [['N'], 'Ne izlesem?'],
      [['?'], 'Bu yardım'],
    ],
  },
  {
    title: 'Gezinme',
    items: [
      [['H'], 'Ana sayfa'],
      [['D'], 'Keşfet'],
      [['L'], 'Kitaplık'],
      [['W'], 'İzleme listesi'],
      [['T'], 'Takvim'],
      [['S'], 'İstatistikler'],
      [['P'], 'Profil'],
    ],
  },
]

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Klavye kısayolları">
      <div className="grid gap-6 sm:grid-cols-2">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-subtle">{g.title}</p>
            <ul className="flex flex-col gap-1.5">
              {g.items.map(([keys, label]) => (
                <li key={label} className="flex items-center justify-between gap-3 text-sm text-text-muted">
                  <span>{label}</span>
                  <span className="flex gap-1">
                    {keys.map((k) => (
                      <kbd key={k} className="min-w-6 rounded-sm border border-border bg-surface-2 px-1.5 py-0.5 text-center font-mono text-xs text-text">
                        {k}
                      </kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Modal>
  )
}
