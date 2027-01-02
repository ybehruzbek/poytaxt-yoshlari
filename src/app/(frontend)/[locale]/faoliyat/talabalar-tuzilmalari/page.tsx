import type { Metadata } from 'next'
import Link from 'next/link'

import { PageCrumbs } from '@/components/site/PageCrumbs'
import { Reyestr } from '@/components/tuzilma/Reyestr'
import type { Locale } from '@/i18n/config'
import { joyi } from '@/lib/tuzilma/tur'
import { reyestr } from '@/lib/tuzilma/baza'

import '@/components/tuzilma/tuzilma.css'

export const dynamic = 'force-dynamic'
// menyuga qo‘shilguncha qidiruv tizimlariga ko‘rsatilmaydi
export const metadata: Metadata = { title: 'Talabalar tuzilmalari', description: 'Toshkent shahridagi talabalar klublari, to‘garaklari, uyushmalari va kengashlari reyestri.', robots: { index: false, follow: false } }

export default async function TuzilmalarRoute(props: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ joy?: string | string[] }> }) {
  const { locale } = await props.params
  const { joy } = await props.searchParams
  const l = await reyestr()
  const asos = `/${locale}/faoliyat/talabalar-tuzilmalari`
  return (
    <>
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/faoliyat/talabalar-tuzilmalari" extra={[{ label: 'Faoliyat' }, { label: 'Talabalar tuzilmalari' }]} />
          <h1 className="h2 pg-title">Talabalar tuzilmalari</h1>
        </div>
      </header>
      <section className="sec" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="tz-son">
            <div><b>{l.length}</b>Tuzilmalar</div>
            <div><b>{new Set(l.map((x) => x.place).filter(Boolean)).size}</b>Oliy ta’lim tashkilotlari</div>
            <div><b>{l.reduce((s, x) => s + x.size, 0).toLocaleString('ru-RU')}</b>Faol a’zolar</div>
          </div>
          <Reyestr asos={asos} boshJoy={typeof joy === 'string' && l.some((x) => joyi(x) === joy) ? joy : ''} l={l.map((x) => ({ id: x.id, no: x.certNo, nom: x.toliq, joy: joyi(x), kind: x.kind, direction: x.direction, logo: x.logo, azo: x.size }))} />
          <div className="tz-ikki" style={{ marginTop: 32 }}>
            <div className="tz-quti">
              <h2>Ariza qanday ko‘riladi</h2>
              <ol className="tz-yol" style={{ paddingLeft: 0 }}>
                <li><b>Ariza</b><span>Tuzilma rahbari shaxsiy kabinetida shaklni to‘ldiradi.</span></li>
                <li><b>Yetakchi xulosasi</b><span>Oliy ta’lim tashkilotining yoshlar yetakchisi tuzilma haqiqatan ishlayotganini tekshiradi.</span></li>
                <li><b>Kengash qarori</b><span>Tuzilma reyestrga kiritiladi va raqam oladi.</span></li>
                <li><b>Guvohnoma</b><span>Ro‘yxatdan o‘tgani haqidagi guvohnoma Telegram orqali yuboriladi.</span></li>
              </ol>
            </div>
            <div className="tz-quti">
              <h2>Tuzilmangizni ro‘yxatdan o‘tkazing</h2>
              <p>Klub, to‘garak, uyushma, assotsiatsiya, talabalar kengashi yoki volontyorlik guruhi rahbari ariza beradi. Buning uchun amaldagi Ittifoq guvohnomasi kerak.</p>
              <div className="tz-tugma"><Link className="btn btn-primary" href={`/${locale}/kabinet/tuzilmam/ariza`}>Ariza berish</Link></div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
