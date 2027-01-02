/** Yoshlar yetakchisi va koordinatorlar guvohnomasi: chapda tasdiqlash tartibi, o‘ngda ariza, pastda namunalar */
import Image from 'next/image'
import type { ReactNode } from 'react'

import { LAVOZIMLAR } from '@/lib/guvohnoma/lavozim'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'

import { ArizaTuri } from './ArizaTuri'
import { Darvoza } from './Darvoza'
import { RahbarForm } from './RahbarForm'

const TARTIB = [
  { t: 'Ariza yuborish', d: 'Faoliyat turi, oliy ta’lim tashkiloti va saylangan sana ko‘rsatiladi, 3×4 surat yuklanadi. Koordinatorlar ta’lim yo‘nalishi va kursini ham kiritadi.' },
  { t: 'Yoshlar yetakchisining tasdig‘i', d: 'Fakultet va yo‘nalish koordinatorining arizasini avval oliy ta’lim tashkilotining yoshlar yetakchisi ko‘rib chiqadi.' },
  { t: 'Kengash qarori', d: 'Kengash ma’lumotlarni tekshiradi va guvohnomani rasmiylashtiradi.' },
  { t: 'Guvohnomani olish', d: 'Tayyor guvohnoma shaxsiy sahifada ochiladi, uni yuklab olish va chop etish mumkin. Haqiqiyligi QR kod orqali tekshiriladi.' },
  { t: 'Boshlang‘ich tashkilot sahifasi', d: 'Fakultet va yo‘nalish koordinatorlari guvohnoma berilgach, oliy ta’lim tashkilotining yoshlar kengashi sahifasida ko‘rsatiladi.' },
]

export async function RahbarPage({ L, crumbs }: { L: (h: string) => string; crumbs: ReactNode }) {
  const ottlar = await kengashOttlari()
  return (
    <div className="az">
      <header className="pg-head">
        <div className="wrap">
          {crumbs}
          <h1 className="h2 pg-title">Yetakchi va koordinatorlar guvohnomasi</h1>
          <ArizaTuri L={L} joriy="rahbar" />
        </div>
      </header>
      <section className="sec az-sec">
        <div className="wrap az-grid is-ikki">
          <div className="az-a">
            <h2 className="h2">Guvohnoma berish tartibi</h2>
            <ol className="az-steps">
              {TARTIB.map((s, i) => (
                <li key={s.t}>
                  <span className="az-step-n">{i + 1}</span>
                  <div>
                    <h3>{s.t}</h3>
                    <p>{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="az-f">
            <Darvoza azoHref={L('/boglanish/azo-bolish')}>
              <RahbarForm ottlar={ottlar} ustavHref={L('/hujjatlar/normativ/ustav')} guvohnomaHref={L('/guvohnoma')} />
            </Darvoza>
          </div>
        </div>
      </section>
      <section className="sec az-sec">
        <div className="wrap">
          <h2 className="h2">Guvohnoma turlari</h2>
          <ul className="az-bosq">
            {LAVOZIMLAR.map((l) => (
              <li key={l.v}>
                <Image data-ru-src={`/img/guvohnoma/ru/${l.v}.webp`} src={`/img/guvohnoma/${l.v}.webp`} alt={`${l.t} guvohnomasi namunasi`} width={1000} height={631} sizes="(max-width: 760px) 92vw, 560px" />
                <h3>{l.t}</h3>
                <p>{l.d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
