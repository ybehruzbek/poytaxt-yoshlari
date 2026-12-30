import { redirect } from 'next/navigation'

import { Suhbatlar } from '@/components/boshqaruv/suhbat/Suhbatlar'
import { Top } from '@/components/boshqaruv/Shell'
import { getPayloadClient, requireUser } from '@/lib/boshqaruv/auth'
import { suhbatlar, suhbatSoni } from '@/lib/boshqaruv/suhbat'
import { botYoqilgan } from '@/lib/tgchat/api'

export const metadata = { title: 'Telegram suhbatlari' }

/** Bot orqali yozishmalar: chapda suhbatlar, o‘ngda xabarlar va javob maydoni */
export default async function SuhbatlarRoute({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const id = Number((await searchParams).id)
  const payload = await getPayloadClient()
  // javob kutayotgan bo‘lsa, sahifa shulardan boshlanadi
  const kutayotgan = await suhbatSoni({ tur: 'kut' })
  const tur = kutayotgan ? ('kut' as const) : ('ochiq' as const)
  const [royxat, jami, tayyor] = await Promise.all([
    suhbatlar({ tur }),
    kutayotgan || suhbatSoni({ tur: 'ochiq' }),
    payload.find({ collection: 'tg-replies', sort: 'id', limit: 50, depth: 0, pagination: false, overrideAccess: true }),
  ])
  return (
    <>
      <Top title="Telegram suhbatlari" crumbs={[{ t: 'Kiruvchi xabarlar' }, { t: 'Telegram suhbatlari' }]} />
      <Suhbatlar tur={tur} boshlangich={royxat} jami={jami} tanlangan={Number.isInteger(id) && id > 0 ? id : null} tayyor={tayyor.docs.map((d) => ({ id: d.id, text: d.text }))} ulangan={botYoqilgan()} />
    </>
  )
}
