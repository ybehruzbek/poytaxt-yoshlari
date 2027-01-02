import Link from 'next/link'

import { More } from '@/components/site/MoreBtn'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import { son } from '@/components/tuzilma/Kartalar'
import { Reyestr } from '@/components/tuzilma/Reyestr'
import type { Locale } from '@/i18n/config'
import { sahifaMeta } from '@/lib/seo'
import { kartaQatori, reyestr } from '@/lib/tuzilma/baza'

import '@/components/tuzilma/tuzilma-sayt.css'

export const dynamic = 'force-dynamic'
export const metadata = sahifaMeta('/faoliyat/talabalar-tuzilmalari')

const QADAMLAR = [
  ['Ariza', 'Rahbar shaxsiy kabinetida shaklni to‘ldiradi: faoliyati, boshqaruv tarkibi va qilgan ishlari.'],
  ['Yetakchi tasdig‘i', 'Oliy ta’lim tashkilotining yoshlar yetakchisi tuzilma haqiqatan borligini va ma’lumotlari haqqoniyligini tasdiqlaydi.'],
  ['Kengash qarori', 'Tuzilma reyestrga kiritiladi va raqam oladi.'],
  ['Guvohnoma', 'Ro‘yxatdan o‘tgani haqidagi guvohnoma Telegram orqali yuboriladi.'],
] as const

export default async function TuzilmalarRoute(props: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ joy?: string | string[]; toifa?: string | string[] }> }) {
  const { locale } = await props.params
  const { joy, toifa } = await props.searchParams
  const xom = await reyestr()
  // yangiligi va logotipi bori oldinda, qolganlari nomi bo‘yicha
  const l = [...xom].sort((a, b) => Number(!!b.surat) - Number(!!a.surat) || Number(b.logo) - Number(a.logo)).map(kartaQatori)
  const asos = `/${locale}/faoliyat/talabalar-tuzilmalari`
  const ariza = `/${locale}/kabinet/tuzilmam/ariza`
  return (
    <div className="ts">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/faoliyat/talabalar-tuzilmalari" />
          <div className="ts-ust">
            <h1 className="h2 pg-title">Talabalar tuzilmalari</h1>
            <Link className="more-btn" href={ariza}><More>Tuzilmani ro‘yxatdan o‘tkazish</More></Link>
          </div>
          {l.length > 0 && (
            <ul className="ts-son is-ixcham">
              <li><b>{l.length}</b><span>tuzilma</span></li>
              <li><b>{new Set(xom.map((x) => x.place).filter(Boolean)).size}</b><span>oliy ta’lim tashkiloti</span></li>
              <li><b>{son(xom.reduce((s, x) => s + x.size, 0))}</b><span>faol a’zo</span></li>
            </ul>
          )}
        </div>
      </header>
      <section className="sec">
        <div className="wrap"><Reyestr asos={asos} boshToifa={typeof toifa === 'string' && l.some((x) => x.toifa === toifa) ? toifa : ''} boshJoy={typeof joy === 'string' && l.some((x) => x.joy === joy) ? joy : ''} l={l} /></div>
      </section>
      <section className="sec">
        <div className="wrap">
          <div className="ts-chaqiriq">
            <div>
              <h2 className="h2">Tuzilmangizni ro‘yxatdan o‘tkazing</h2>
              <p>Klub, to‘garak, uyushma yoki volontyorlik guruhi rahbari ariza beradi, Ittifoq a’zosi bo‘lish shart emas. Ro‘yxatdan o‘tgan tuzilma rasmiy guvohnoma, saytda o‘z sahifasi va Kengash bilan to‘g‘ridan-to‘g‘ri aloqaga ega bo‘ladi.</p>
              <Link className="more-btn" href={ariza}><More>Ariza berish</More></Link>
            </div>
            <ol>{QADAMLAR.map(([t, d], i) => <li key={t}><em>{i + 1}</em><b>{t}</b><span>{d}</span></li>)}</ol>
          </div>
        </div>
      </section>
    </div>
  )
}
