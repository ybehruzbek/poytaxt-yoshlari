import type { Metadata } from 'next'

import { ParolQoyish } from '@/components/guvohnoma/ParolQoyish'
import { Chiqish } from '@/components/guvohnoma/YetakchiKirish'
import { Amallar } from '@/components/guvohnoma/Amallar'
import { Bosh } from '@/components/yetakchi/Qism'
import { amaldagi } from '@/lib/guvohnoma/rahbar'
import { nuqtali } from '@/lib/guvohnoma/muddat'
import { sessiyaYangi, sessiyaEgasi } from '@/lib/guvohnoma/yetakchi-sessiya'

import '@/app/(frontend)/guvohnoma.css'

export const metadata: Metadata = { title: 'Sozlamalar' }

export default async function Sozlamalar() {
  const y = await sessiyaEgasi()
  if (!y) return null
  const chat = y.tgChat && typeof y.tgChat === 'object' ? y.tgChat : null
  const asos = `/api/guvohnoma/${y.certToken}`
  return (
    <>
      <Bosh t="Sozlamalar" />
      {amaldagi(y) && <section className="yk-k"><ParolQoyish login={y.certNo ?? ''} birinchi={!y.kabinetOzi} joriyKerak={!(await sessiyaYangi())} /></section>}
      <section className="yk-k">
        <h2>Guvohnoma</h2>
        <p>Raqami: <b>{y.certNo}</b>. Amal qilish muddati: {nuqtali(y.certValidUntil)}</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
        <img className="yk-guv" src={`${asos}/old.webp?v=${encodeURIComponent(y.updatedAt)}`} width={1712} height={1080} alt="Guvohnomaning old tomoni" />
        <Amallar asos={asos} raqam={y.certNo ?? ''} rahbar kabinet />
      </section>
      <section className="yk-k">
        <h2>Telegram</h2>
        <p>{chat ? `Bog‘langan hisob: ${chat.username ? `@${chat.username}` : (chat.name ?? 'Telegram')}. A’zolarning xabar va murojaatlari shu hisobga ham keladi.` : 'Telegram hisobi bog‘lanmagan: a’zolar bilan yozisha olmaysiz. Kengashga murojaat qiling.'}</p>
      </section>
      <section className="yk-k yk-chiq">
        <h2>Kabinetdan chiqish</h2>
        <p>Hamma qurilmalardagi ochiq kabinetingiz yopiladi.</p>
        <Chiqish />
      </section>
    </>
  )
}
