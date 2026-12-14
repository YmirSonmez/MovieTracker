import { useAmbientStore } from '@/store/ambientStore'

/** A fixed, non-interactive wash of light behind every page, in the color of
 * whatever the page is about. The color itself is a registered custom
 * property (see globals.css), so it cross-fades instead of jumping. */
export function AmbientGlow() {
  const color = useAmbientStore((s) => s.color)
  return <div aria-hidden="true" className="ambient-glow" data-on={color ? '' : undefined} style={color ? { ['--amb' as string]: color } : undefined} />
}
