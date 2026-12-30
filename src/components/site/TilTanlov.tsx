'use client'

import { useSyncExternalStore } from 'react'

import { tilTanla } from '@/app/(frontend)/actions/til'
import { type Til, TIL_EVENT } from '@/lib/til/til'

import { joriyTil, tilQoy } from './Alifbo'

const kuzat = (f: () => void) => {
  window.addEventListener(TIL_EVENT, f)
  return () => window.removeEventListener(TIL_EVENT, f)
}
/** Kabinet va ariza shakllaridagi til tugmasi: bot ham shu tilga o‘tadi */
export function TilTanlov() {
  const til = useSyncExternalStore<Til>(kuzat, joriyTil, () => 'uz')
  const tanla = (v: Til) => {
    if (v === til) return
    tilQoy(v)
    void tilTanla(v).catch(() => null)
  }
  return (
    <div className="abc-tan til-tan" role="group" aria-label="Til / Язык" data-alifbo="off">
      <button type="button" lang="uz" aria-pressed={til === 'uz'} onClick={() => tanla('uz')}>O‘zbekcha</button>
      <button type="button" lang="ru" aria-pressed={til === 'ru'} onClick={() => tanla('ru')}>Русский</button>
    </div>
  )
}
