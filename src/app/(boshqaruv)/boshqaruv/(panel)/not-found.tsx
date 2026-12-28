import Link from 'next/link'

import { Icon } from '@/components/boshqaruv/Icon'
import { Top } from '@/components/boshqaruv/Shell'

export const metadata = { title: 'Sahifa topilmadi' }

/** O‘chirilgan yozuvga eski havola yoki noto‘g‘ri manzil: menyu joyida qoladi */
export default function Topilmadi() {
  return (
    <>
      <Top title="Sahifa topilmadi" crumbs={[{ t: 'Boshqaruv paneli', href: '/boshqaruv' }, { t: 'Sahifa topilmadi' }]} />
      <div className="content">
        <div className="card empty-state">
          <Icon name="alert" size={32} />
          <b>Bunday sahifa yoki yozuv yo‘q</b>
          <span>Yozuv o‘chirilgan yoki havola noto‘g‘ri bo‘lishi mumkin. Kerakli bo‘limni menyudan tanlang.</span>
          <Link className="btn btn-primary" href="/boshqaruv">
            Boshqaruv paneliga qaytish
          </Link>
        </div>
      </div>
    </>
  )
}
