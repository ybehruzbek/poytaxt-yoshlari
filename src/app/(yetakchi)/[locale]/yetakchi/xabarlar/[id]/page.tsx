import type { Metadata } from 'next'

import { XabarlarSahifa } from '@/components/yetakchi/Xabarlar'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'

export const metadata: Metadata = { title: 'Xabarlar' }

export default async function XabarOyna(props: { params: Promise<{ locale: string; id: string }> }) {
  const [{ locale, id }, y] = await Promise.all([props.params, sessiyaYetakchisi()])
  return y && <XabarlarSahifa y={y} asos={`/${locale}/yetakchi`} id={Number(id) || -1} />
}
