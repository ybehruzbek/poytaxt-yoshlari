import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { KirishKartasi } from '@/components/boshqaruv/KirishKartasi'
import { getUser } from '@/lib/boshqaruv/auth'

export const metadata: Metadata = { title: 'Kirish' }

export default async function KirishPage({ searchParams }: { searchParams: Promise<{ xato?: string }> }) {
  if (await getUser()) redirect('/boshqaruv')
  const { xato } = await searchParams
  return (
    <KirishKartasi>
      {xato === 'sessiya' && (
        <p className="err" role="alert">
          Chiqish vaqtida sessiya serverda yopilmadi. Umumiy kompyuterdan foydalangan bo‘lsangiz, qayta kirib, yana chiqish tugmasini bosing yoki administratorga xabar bering.
        </p>
      )}
    </KirishKartasi>
  )
}
