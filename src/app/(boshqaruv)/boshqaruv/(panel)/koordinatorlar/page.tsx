import { redirect } from 'next/navigation'

import { RahbarRoyxati } from '@/components/boshqaruv/azolar/RahbarRoyxati'
import { requireUser } from '@/lib/boshqaruv/auth'

export const metadata = { title: 'Koordinatorlar' }

export default async function Koordinatorlar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  return <RahbarRoyxati kim="koordinatorlar" xom={await searchParams} user={user} />
}
