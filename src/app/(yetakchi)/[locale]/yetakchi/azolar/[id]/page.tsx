import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Bosh, Rasm } from '@/components/yetakchi/Qism'
import { AzoForma } from '@/components/yetakchi/Tahrir'
import { darajaNomi, FUQAROLIK } from '@/lib/guvohnoma/daraja'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { azoTop } from '@/lib/yetakchi/azolar'

export const metadata: Metadata = { title: 'A’zo ma’lumotini tahrirlash' }

/** Bitta a’zo: faqat shu yetakchining tashkilotidagi amaldagi guvohnoma egasi. Telefon va pochta ko‘rsatilmaydi */
export default async function AzoTahrir(props: { params: Promise<{ locale: string; id: string }> }) {
  const [{ locale, id }, y] = await Promise.all([props.params, sessiyaYetakchisi()])
  if (!y) return null
  const m = await azoTop(y.place, Number(id))
  if (!m) notFound()
  return (
    <>
      <Bosh t={m.name} izoh={`Guvohnoma: ${m.certNo}. Bosqichi: ${darajaNomi(m.level)}`}>
        <Link className="yk-t is-oq" href={`/${locale}/yetakchi/azolar`}>A’zolar ro‘yxati</Link>
      </Bosh>
      <section className="yk-k">
        <p className="yk-azo-bosh"><Rasm src={m.photo ? `/api/yetakchi/azo/${m.id}` : ''} ism={m.name} /> Guvohnomadagi ma’lumotlar</p>
        <AzoForma key={m.updatedAt} m={{ id: m.id, korilgan: m.updatedAt, f: m.lastName ?? '', i: m.firstName ?? '', o: m.patronymic ?? '', jins: m.gender ?? '', tugilgan: m.birthDate ?? '', fuqarolik: m.citizenship ?? '' }} fuqaroliklar={FUQAROLIK} />
      </section>
      <p className="yk-izoh">O‘qish joyi noto‘g‘ri bo‘lsa, a’zo to‘g‘risini o‘z kabinetidan Kengash tasdig‘iga yuboradi. Bosqichi “Bosqich arizalari” orqali o‘zgaradi.</p>
    </>
  )
}
