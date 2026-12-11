import type { LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui'

interface StatCardProps {
  label: string
  value: string | number
  icon: LucideIcon
}

export function StatCard({ label, value, icon: Icon }: StatCardProps) {
  return (
    <Card className="@container relative flex flex-col gap-3 overflow-hidden p-4">
      <span aria-hidden="true" className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-accent/10 blur-2xl" />
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/12 text-accent">
        <Icon className="h-4 w-4" />
      </span>
      <div className="flex flex-col gap-0.5">
        <span className="whitespace-nowrap font-mono text-lg font-semibold tracking-tight text-text @[11rem]:text-2xl">{value}</span>
        <span className="text-xs font-medium text-text-subtle">{label}</span>
      </div>
    </Card>
  )
}
