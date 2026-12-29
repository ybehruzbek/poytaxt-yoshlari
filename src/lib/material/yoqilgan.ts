import 'server-only'

import { cache } from 'react'

import { db } from '@/lib/tgchat/yozish'

/** Materiallar va reyting bo‘limi yoqilganmi. Matbuot xizmati tayyor bo‘lmaguncha o‘chiq turadi: yetakchi kabineti usiz ham ishlaydi */
export const materialYoqilgan = cache(async (): Promise<boolean> => {
  const g = await (await db()).findGlobal({ slug: 'yetakchi-sozlama', depth: 0, overrideAccess: true })
  return g.materiallar === true
})
export const OCHIQ = 'Materiallar bo‘limi hali ochilmagan.'
