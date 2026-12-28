import 'server-only'

import sharp from 'sharp'

/**
 * Rasm ishlash xotira talab qiladi, serverda esa butun sayt uchun 512 MB: guvohnomalar birma-bir chiziladi,
 * sharp ortiqcha oqim ochmaydi va natijalarni xotirada saqlamaydi.
 */
sharp.cache(false)
sharp.concurrency(1)

let band = false
const navbat: (() => void)[] = []
const suratlar: (() => void)[] = []

/** Rasm chizish navbati to‘lganmi */
export const navbatTola = (chegara = 60) => navbat.length >= chegara
/** Suratini kutayotgan arizachilar ko‘pmi: har bir surat (8 MB gacha) xotirada turadi. Fondagi guvohnomalar hisobga kirmaydi */
export const suratNavbatiTola = () => suratlar.length >= 10

/** `ariza` — odam ekranda kutib turibdi: uning surati fondagi guvohnomalardan oldin ishlanadi */
export async function navbatda<T>(f: () => Promise<T>, ariza = false): Promise<T> {
  if (band) await new Promise<void>((r) => (ariza ? suratlar : navbat).push(r))
  band = true
  try {
    return await f()
  } finally {
    const keyingi = suratlar.shift() ?? navbat.shift()
    if (keyingi) keyingi()
    else band = false
  }
}
