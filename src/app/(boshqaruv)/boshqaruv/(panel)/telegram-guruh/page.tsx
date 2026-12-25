import { redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { XodimGuruhi } from '@/components/boshqaruv/XodimGuruhi'
import { requireUser } from '@/lib/boshqaruv/auth'
import { botYoqilgan } from '@/lib/tgchat/api'
import { xodimHolati } from '@/lib/tgchat/xodim'

export const metadata = { title: 'Telegram guruhi' }

/** Xodimlarning Telegram guruhi: arizalar, murojaatlar va hisobotlar bo‘limlar bo‘yicha boradi. Faqat administrator sozlaydi. */
export default async function TelegramGuruhRoute() {
  const user = await requireUser()
  if (user.role !== 'admin') redirect('/boshqaruv')
  return (
    <>
      <Top title="Telegram guruhi" crumbs={[{ t: 'Tizim' }, { t: 'Telegram guruhi' }]} />
      <div className="content">{botYoqilgan() ? <XodimGuruhi holat={await xodimHolati()} /> : <div className="card empty-state">Telegram bot ulanmagan.</div>}</div>
    </>
  )
}
