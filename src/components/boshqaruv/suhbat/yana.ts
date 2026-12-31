'use server'

import { isMavzu } from '@/lib/mavzu'
import { saralashOqi, SUHBAT_BIRDAN, type Saralash, suhbatlar, suhbatSoni, suhbatXodimi, type SuhbatQator } from '@/lib/boshqaruv/suhbat'

/** Ro‘yxatning davomi va jami son. `bor` — oynada turgan suhbatlar soni; navbat shu orada qisqargan bo‘lishi mumkin, shuning uchun ozroq orqadan olinadi */
export async function yanaSuhbat(turIn: Saralash, mavzuIn: string, qIn: string, borIn: number): Promise<{ jami: number; qatorlar: SuhbatQator[] }> {
  if (!(await suhbatXodimi())) return { jami: 0, qatorlar: [] }
  const o = { tur: saralashOqi(turIn), mavzu: isMavzu(mavzuIn) ? mavzuIn : null, q: typeof qIn === 'string' ? qIn : '' }
  const bor = Math.min(100_000, Math.max(0, Math.floor(Number(borIn)) || 0))
  const [jami, qatorlar] = await Promise.all([suhbatSoni(o), bor ? suhbatlar({ ...o, son: SUHBAT_BIRDAN + 30, otkaz: Math.max(0, bor - 30) }) : []])
  return { jami, qatorlar }
}
