import { notFound, redirect } from 'next/navigation'

import { Ekran } from '@/components/boshqaruv/TadbirPanel'
import { requireUser } from '@/lib/boshqaruv/auth'
import { ekran } from '@/lib/boshqaruv/tadbir'

export const metadata = { title: 'Davomat ekrani' }

export default async function EkranSahifa({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const id = Number((await params).id)
  const x = await ekran(id)
  if (!x) notFound()
  return <Ekran id={id} bosh={x} />
}
