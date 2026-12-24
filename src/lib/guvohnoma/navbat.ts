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

export const navbatTola = () => navbat.length > 60

export async function navbatda<T>(f: () => Promise<T>): Promise<T> {
  if (band) await new Promise<void>((r) => navbat.push(r))
  band = true
  try {
    return await f()
  } finally {
    const keyingi = navbat.shift()
    if (keyingi) keyingi()
    else band = false
  }
}
