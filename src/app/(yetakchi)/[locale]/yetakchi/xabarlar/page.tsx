import type { Metadata } from 'next'

import { XabarlarSahifa } from '@/components/yetakchi/Xabarlar'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'

export const metadata: Metadata = { title: 'Xabarlar' }

export default async function Xabarlar(props: { params: Promise<{ locale: string }>; searchParams: Promise<{ azo?: string }> }) {
  const [{ locale }, { azo }, y] = await Promise.all([props.params, props.searchParams, sessiyaYetakchisi()])
  return y && <XabarlarSahifa y={y} asos={`/${locale}/yetakchi`} azo={Number(azo) || undefined} />
}
