'use client'

import { useSyncExternalStore } from 'react'

import { ALIFBO_EVENT, type AlifboTur, getAlifbo, setAlifbo } from './Alifbo'

const kuzat = (f: () => void) => {
  window.addEventListener(ALIFBO_EVENT, f)
  return () => window.removeEventListener(ALIFBO_EVENT, f)
}
/** Kabinetlar va boshqaruv panelidagi alifbo tugmasi. Tanlov sayt bilan umumiy */
export function AlifboTanlov() {
  const abc = useSyncExternalStore<AlifboTur>(kuzat, getAlifbo, () => 'joriy')
  return (
    <div className="abc-tan" role="group" aria-label="Alifbo" data-alifbo="off">
      <button type="button" aria-pressed={abc === 'joriy'} onClick={() => setAlifbo('joriy')} title="Joriy alifbo: o‘ g‘ sh ch">Joriy</button>
      {/* imlo-ok: yangi alifbo namunasi */}
      <button type="button" aria-pressed={abc === 'yangi'} onClick={() => setAlifbo('yangi')} title="Yangi alifbo: ö ğ ş ç">Yangi</button>{/* imlo-ok */}
    </div>
  )
}
