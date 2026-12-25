import 'server-only'

import { OTTLAR } from '@/config/ottlar'
import { getOtts } from '@/lib/cms/biz'

/** Hududlar bo‘yicha hamma OTTlar; Toshkent shahriga boshqaruv panelidagilar ham qo‘shiladi */
export async function ottlarRoyxati() {
  const cms = (await getOtts()).map((o) => o.otm)
  const tartib = (l: string[]) => [...new Set(l)].sort((a, b) => a.localeCompare(b, 'uz'))
  return OTTLAR.map((h, i) => ({ hudud: h.hudud, ott: tartib(i === 0 ? [...cms, ...h.ott] : h.ott) }))
}
