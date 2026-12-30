import { redirect } from 'next/navigation'

import { Suhbatlar } from '@/components/boshqaruv/suhbat/Suhbatlar'
import { Top } from '@/components/boshqaruv/Shell'
import { getPayloadClient, requireUser } from '@/lib/boshqaruv/auth'
import { suhbatlar, suhbatSoni, suhbatSonlari } from '@/lib/boshqaruv/suhbat'
import { botYoqilgan } from '@/lib/tgchat/api'

export const metadata = { title: 'Telegram suhbatlari' }

/** Bot orqali yozishmalar: chapda suhbatlar, o‘ngda xabarlar va javob maydoni */
export default async function SuhbatlarRoute({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const id = Number((await searchParams).id)
  const payload = await getPayloadClient()
  // sahifa o‘qilmaganlardan, ular bo‘lmasa javob kutayotganlardan boshlanadi
  const son = await suhbatSonlari()
  const tur = son.yangi ? ('yangi' as const) : son.kut ? ('kut' as const) : ('ochiq' as const)
  const [royxat, jami, tayyor] = await Promise.all([
    suhbatlar({ tur }),
    tur === 'ochiq' ? suhbatSoni({ tur }) : son[tur],
    payload.find({ collection: 'tg-replies', sort: 'id', limit: 50, depth: 0, pagination: false, overrideAccess: true }),
  ])
  return (
    <>
      <Top title="Telegram suhbatlari" crumbs={[{ t: 'Ish navbati' }, { t: 'Telegram suhbatlari' }]} />
      <Suhbatlar tur={tur} son={son} boshlangich={royxat} jami={jami} tanlangan={Number.isInteger(id) && id > 0 ? id : null} tayyor={tayyor.docs.map((d) => ({ id: d.id, text: d.text }))} ulangan={botYoqilgan()} />
    </>
  )
}
