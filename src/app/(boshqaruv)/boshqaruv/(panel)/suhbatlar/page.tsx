import { redirect } from 'next/navigation'

import { Suhbatlar } from '@/components/boshqaruv/suhbat/Suhbatlar'
import { Top } from '@/components/boshqaruv/Shell'
import { getPayloadClient, requireUser } from '@/lib/boshqaruv/auth'
import { isId } from '@/lib/boshqaruv/guard'
import { murojaatSuhbati, suhbatlar, suhbatSoni, suhbatSonlari } from '@/lib/boshqaruv/suhbat'
import { botYoqilgan } from '@/lib/tgchat/api'

export const metadata = { title: 'Murojaat va suhbatlar' }

/** Saytdan kelgan murojaatlar va bot orqali yozishmalar bitta navbatda. `?murojaat=17` — shu murojaat o‘z suhbati ichida ochiladi */
export default async function SuhbatlarRoute({ searchParams }: { searchParams: Promise<{ id?: string; murojaat?: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const sp = await searchParams
  const mur = isId(Number(sp.murojaat)) ? Number(sp.murojaat) : null
  const raqam = Number(sp.id)
  const id = mur ? await murojaatSuhbati(mur) : Number.isInteger(raqam) && isId(Math.abs(raqam)) ? raqam : null
  const payload = await getPayloadClient()
  // sahifa javob kutayotganlardan boshlanadi, ular bo‘lmasa hammasi ko‘rinadi
  const kut = (await suhbatSonlari({ tur: 'kut' })).kut
  const tur = kut ? ('kut' as const) : ('ochiq' as const)
  const [royxat, jami, son, tayyor] = await Promise.all([
    suhbatlar({ tur }),
    kut || suhbatSoni({ tur }),
    suhbatSonlari({ tur }),
    payload.find({ collection: 'tg-replies', sort: 'id', limit: 50, depth: 0, pagination: false, overrideAccess: true }),
  ])
  return (
    <>
      <Top title="Murojaat va suhbatlar" crumbs={[{ t: 'Ish navbati' }, { t: 'Murojaat va suhbatlar' }]} />
      <Suhbatlar tur={tur} son={son} boshlangich={royxat} jami={jami} tanlangan={id} murojaat={mur} tayyor={tayyor.docs.map((d) => ({ id: d.id, text: d.text }))} ulangan={botYoqilgan()} isAdmin={user.role === 'admin'} />
    </>
  )
}
