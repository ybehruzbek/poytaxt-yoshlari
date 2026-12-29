import type { Metadata } from 'next'

import { Tavsiyalar } from '@/components/guvohnoma/Tavsiyalar'
import { Bosh } from '@/components/yetakchi/Qism'
import { tavsiyaKutayotganlar } from '@/lib/guvohnoma/bosqich'
import { darajaNomi } from '@/lib/guvohnoma/daraja'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'

import '@/app/(frontend)/guvohnoma.css'

export const metadata: Metadata = { title: 'Bosqich arizalari' }

export default async function Bosqichlar() {
  const y = await sessiyaYetakchisi()
  if (!y) return null
  const l = await tavsiyaKutayotganlar(y.place)
  return (
    <>
      <Bosh t="Bosqich arizalari" izoh="Faol, Tashabbuskor va Peshqadam bosqichlariga tavsiya" />
      <section className="yk-k"><Tavsiyalar arizalar={l.map((a) => ({ id: a.id, name: a.name, bosqich: darajaNomi(a.level), text: a.text, files: a.files }))} /></section>
    </>
  )
}
