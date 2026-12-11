import { create } from 'zustand'

/** Open state of the "Ne izlesem?" picker, which lives once in the layout
 * and can be opened from anywhere (Home, Watchlist, a shortcut). */
export const usePickerStore = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}))

export function openPicker(): void {
  usePickerStore.getState().setOpen(true)
}
