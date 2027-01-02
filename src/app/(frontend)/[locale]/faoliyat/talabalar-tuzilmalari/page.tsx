import type { Metadata } from 'next'
import Link from 'next/link'

import { More } from '@/components/site/MoreBtn'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import { Reyestr } from '@/components/tuzilma/Reyestr'
import type { Locale } from '@/i18n/config'
import { kartaQatori, reyestr } from '@/lib/tuzilma/baza'

import '@/components/tuzilma/tuzilma-sayt.css'

export const dynamic = 'force-dynamic'
// menyuga qo‘shilguncha qidiruv tizimlariga ko‘rsatilmaydi
export const metadata: Metadata = { title: 'Talabalar tuzilmalari', description: 'Toshkent shahridagi talabalar klublari, to‘garaklari, uyushmalari va kengashlari reyestri.', robots: { index: false, follow: false } }

const QADAMLAR = [
  ['Ariza', 'Rahbar shaxsiy kabinetida shaklni to‘ldiradi: faoliyati, boshqaruv tarkibi va qilgan ishlari.'],
  ['Yetakchi tasdig‘i', 'Oliy ta’lim tashkilotining yoshlar yetakchisi tuzilma haqiqatan borligini va ma’lumotlari haqqoniyligini tasdiqlaydi.'],
  ['Kengash qarori', 'Tuzilma reyestrga kiritiladi va raqam oladi.'],
  ['Guvohnoma', 'Ro‘yxatdan o‘tgani haqidagi guvohnoma Telegram orqali yuboriladi.'],
] as const
const IMKON = [
  ['Rasmiy guvohnoma', 'Reyestr raqami va QR kodi bor: haqiqiyligini istalgan kishi saytda tekshira oladi.'],
  ['Saytda o‘z sahifasi', 'Logotipi, boshqaruv tarkibi, yangiliklari va yutuqlari bir joyda ko‘rinadi.'],
  ['Kengash bilan aloqa', 'Rahbar savol va takliflarini kabinetidan to‘g‘ridan-to‘g‘ri Kengashga yozadi.'],
] as const

export default async function TuzilmalarRoute(props: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ joy?: string | string[]; toifa?: string | string[] }> }) {
  const { locale } = await props.params
  const { joy, toifa } = await props.searchParams
  const xom = await reyestr()
  // yaqinda yangilik chiqargani oldinda turadi, qolganlari nomi bo‘yicha
  const l = [...xom].sort((a, b) => Number(!!b.surat) - Number(!!a.surat)).map(kartaQatori)
  const asos = `/${locale}/faoliyat/talabalar-tuzilmalari`
  const ariza = `/${locale}/kabinet/tuzilmam/ariza`
  return (
    <div className="ts">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/faoliyat/talabalar-tuzilmalari" extra={[{ label: 'Faoliyat' }, { label: 'Talabalar tuzilmalari' }]} />
          <div className="ts-ust">
            <h1 className="h2 pg-title">Talabalar tuzilmalari</h1>
            <Link className="more-btn" href={ariza}><More>Tuzilmani ro‘yxatdan o‘tkazish</More></Link>
          </div>
          {l.length > 0 && (
            <ul className="ts-son">
              <li><b>{l.length}</b><span>ro‘yxatdan o‘tgan tuzilma</span></li>
              <li><b>{new Set(xom.map((x) => x.place).filter(Boolean)).size}</b><span>oliy ta’lim tashkiloti</span></li>
              <li><b>{new Set(l.map((x) => x.toifa)).size}</b><span>toifa</span></li>
              <li><b>{xom.reduce((s, x) => s + x.size, 0).toLocaleString('ru-RU')}</b><span>faol a’zo</span></li>
            </ul>
          )}
        </div>
      </header>
      <section className="sec">
        <div className="wrap"><Reyestr asos={asos} boshToifa={typeof toifa === 'string' && l.some((x) => x.toifa === toifa) ? toifa : ''} boshJoy={typeof joy === 'string' && l.some((x) => x.joy === joy) ? joy : ''} l={l} /></div>
      </section>
      <section className="sec">
        <div className="wrap">
          <h2 className="h2 ts-h">Ro‘yxatdan o‘tish tartibi</h2>
          <ol className="ts-qadam">{QADAMLAR.map(([t, d], i) => <li key={t}><span>{i + 1}</span><h3>{t}</h3><p>{d}</p></li>)}</ol>
        </div>
      </section>
      <section className="sec">
        <div className="wrap">
          <div className="ts-chaqiriq">
            <div>
              <h2 className="h2">Ro‘yxatdan o‘tish tuzilmaga nima beradi</h2>
              <p>Klub, to‘garak, uyushma, talabalar kengashi yoki volontyorlik guruhi rahbari ariza beradi. Ittifoq a’zosi bo‘lish shart emas.</p>
              <Link className="more-btn" href={ariza}><More>Ariza berish</More></Link>
            </div>
            <ul>{IMKON.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ul>
          </div>
        </div>
      </section>
    </div>
  )
}
