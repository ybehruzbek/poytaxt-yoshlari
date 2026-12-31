'use server'

import { isMavzu } from '@/lib/mavzu'
import { saralashOqi, SUHBAT_BIRDAN, type Saralash, suhbatlar, suhbatSoni, suhbatXodimi, type SuhbatQator } from '@/lib/boshqaruv/suhbat'

/** Ro‘yxatning davomi va jami son: oxirgi 60 tasi har 4 soniyada API orqali yangilanadi, eskilari shu yerdan olinadi */
export async function yanaSuhbat(turIn: Saralash, mavzuIn: string, qIn: string, sahifaIn: number): Promise<{ jami: number; qatorlar: SuhbatQator[] }> {
  if (!(await suhbatXodimi())) return { jami: 0, qatorlar: [] }
  const o = { tur: saralashOqi(turIn), mavzu: isMavzu(mavzuIn) ? mavzuIn : null, q: typeof qIn === 'string' ? qIn : '' }
  const sahifa = Math.min(16, Math.max(1, Math.floor(Number(sahifaIn)) || 1))
  const [jami, qatorlar] = await Promise.all([suhbatSoni(o), sahifa > 1 ? suhbatlar({ ...o, son: sahifa * SUHBAT_BIRDAN }) : []])
  return { jami, qatorlar: qatorlar.slice(SUHBAT_BIRDAN) }
}
