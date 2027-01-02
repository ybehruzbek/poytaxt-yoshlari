import { redirect } from 'next/navigation'

import { RahbarRoyxati } from '@/components/boshqaruv/azolar/RahbarRoyxati'
import { requireUser } from '@/lib/boshqaruv/auth'

export const metadata = { title: 'Yoshlar yetakchilari' }

export default async function Yetakchilar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const sp = await searchParams
  if (sp.guruh === 'yetakchisiz') redirect('/boshqaruv/tashkilotlar?tur=yetakchisiz')
  // eski havolalar: koordinatorlar endi alohida ro‘yxatda
  if (typeof sp.lavozim === 'string' && sp.lavozim !== 'yetakchi') redirect(`/boshqaruv/koordinatorlar?tur=${encodeURIComponent(sp.lavozim)}`)
  return <RahbarRoyxati kim="yetakchilar" xom={sp} user={user} />
}
