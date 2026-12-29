import type { Metadata } from 'next'

import { Bosh } from '@/components/yetakchi/Qism'
import { SuhbatOyna } from '@/components/yetakchi/Xabarlar'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'

export const metadata: Metadata = { title: 'Murojaat' }

export default async function Murojaat(props: { params: Promise<{ locale: string; id: string }> }) {
  const [{ locale, id }, y] = await Promise.all([props.params, sessiyaYetakchisi()])
  if (!y) return null
  return (
    <>
      <Bosh t="Murojaat" />
      <SuhbatOyna y={y} id={Number(id) || -1} asos={`/${locale}/yetakchi`} />
    </>
  )
}
