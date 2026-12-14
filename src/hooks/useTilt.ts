import { useMemo, type PointerEvent } from 'react'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Pointer handlers for a `.tilt` element: it leans up to `max` degrees
 * toward a mouse pointer and its `.tilt-glare` follows. Writes CSS
 * variables straight onto the element, so moving the mouse never
 * re-renders React. Touch and reduced-motion users get a still card.
 */
export function useTilt(max = 7, onEnter?: (el: HTMLElement) => void) {
  return useMemo(
    () => ({
      onPointerEnter(e: PointerEvent<HTMLElement>) {
        if (e.pointerType === 'mouse') onEnter?.(e.currentTarget)
      },
      onPointerMove(e: PointerEvent<HTMLElement>) {
        if (e.pointerType !== 'mouse' || reducedMotion()) return
        const el = e.currentTarget
        const r = el.getBoundingClientRect()
        const px = (e.clientX - r.left) / r.width
        const py = (e.clientY - r.top) / r.height
        el.style.setProperty('--ry', `${((px - 0.5) * 2 * max).toFixed(2)}deg`)
        el.style.setProperty('--rx', `${(-(py - 0.5) * 2 * max).toFixed(2)}deg`)
        el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`)
        el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`)
        el.dataset.active = ''
      },
      onPointerLeave(e: PointerEvent<HTMLElement>) {
        const el = e.currentTarget
        el.style.setProperty('--rx', '0deg')
        el.style.setProperty('--ry', '0deg')
        delete el.dataset.active
      },
    }),
    [max, onEnter],
  )
}
