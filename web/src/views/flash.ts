import { useEffect } from 'react'
import { useUi } from '../ui/state'

const FLASH_CLASS = { kcard: 'kflash', row: 'flash' }

/** Once an issue that was just created shows on the page, flash it and bring it into view. */
export function useFlash() {
  const key = useUi((s) => s.flash)
  useEffect(() => {
    if (!key) return
    const el = document.querySelector(`.row[data-key="${key}"], .kcard[data-key="${key}"]`)
    if (!el) return
    el.classList.add(el.classList.contains('kcard') ? FLASH_CLASS.kcard : FLASH_CLASS.row)
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    useUi.getState().setFlash(null)
  }, [key])
}
