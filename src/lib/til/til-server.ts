import 'server-only'

import { cookies } from 'next/headers'

import { isTil, type Til, TIL_COOKIE } from './til'

/** Brauzer ham o‘qiydi: sahifa chizilishidan oldin til ma’lum bo‘lishi kerak */
export const tilYoz = async (til: Til): Promise<void> => void (await cookies()).set(TIL_COOKIE, til, { path: '/', maxAge: 31_536_000, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' })
export async function tilOqi(): Promise<Til> {
  const v = (await cookies()).get(TIL_COOKIE)?.value
  return isTil(v) ? v : 'uz'
}
