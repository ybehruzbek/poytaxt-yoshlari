/**
 * “Aʼzo böliş” sahifasi (Ustavning IV bobi): çapda aʼzolik şartlari va arizani körib çiqiş tartibi,
 * öngda onlayn ariza şakli. Ariza Kengaşga yuboriladi (admin: “Aʼzolik arizalari”), arizachiga esa a’zolik
 * guvohnomasi darhol beriladi (/guvohnoma/{kalit}). Pastda — a’zolik bosqichlari.
 */
import Link from 'next/link'
import type { ReactNode } from 'react'

import { OTTLAR } from '@/config/ottlar'
import { getOtts } from '@/lib/cms/biz'
import { getAzolik } from '@/lib/cms/sahifalar'

import { OnlineForm } from './Client'
import { Bosqichlar, Conditions, Steps } from './Parts'

type P = { L: (h: string) => string; crumbs: ReactNode }

/** Butun respublika OTTlari hududlar bo‘yicha; Toshkent shahriga admin paneldagi OTTlar ham qo‘shiladi.
 * Faqat nomlar olinadi (yetakchilarning aloqa ma’lumotlari mijozga yuborilmaydi). */
const ottNames = async () => {
  const cms = (await getOtts()).map((o) => o.otm)
  const tartib = (l: string[]) => [...new Set(l)].sort((a, b) => a.localeCompare(b, 'uz'))
  return OTTLAR.map((h, i) => ({ hudud: h.hudud, ott: tartib(i === 0 ? [...cms, ...h.ott] : h.ott) }))
}

export async function AzolikPage({ L, crumbs }: P) {
  const A = await getAzolik(L('').split('/')[1] || 'uz')
  return (
    <div className="az">
      <header className="pg-head">
        <div className="wrap">
          {crumbs}
          <h1 className="h2 pg-title">A’zo bo‘lish</h1>
        </div>
      </header>
      <section className="sec az-sec">
        {/* kompyuterda: çapda şartlar va tartib, öngda şakl; tor ekranda: şartlar → şakl → tartib */}
        <div className="wrap az-grid">
          <div className="az-a">
            <h2 className="h2">Kim a’zo bo‘lishi mumkin</h2>
            <Conditions L={L} CONDITIONS={A.CONDITIONS} />
          </div>
          <div className="az-f">
            <OnlineForm ottlar={await ottNames()} ustavHref={L('/hujjatlar/normativ/ustav')} guvohnomaHref={L('/guvohnoma')} />
          </div>
          <div className="az-b">
            <h2 className="h2">Arizani ko‘rib chiqish tartibi</h2>
            <Steps L={L} STEPS={A.STEPS} />
          </div>
        </div>
      </section>
      <section className="sec az-sec">
        <div className="wrap">
          <h2 className="h2">A’zolik bosqichlari</h2>
          <Bosqichlar />
        </div>
      </section>
      <section className="sec az-sec">
        <div className="wrap az-rahbar">
          <div>
            <h2 className="h2">Yetakchi va koordinatorlar</h2>
            <p>Yoshlar yetakchilari, fakultet, yo‘nalish va hududiy koordinatorlarga alohida guvohnoma beriladi. Ariza Kengash tomonidan tasdiqlanadi.</p>
          </div>
          <Link href={L('/boglanish/yetakchi-guvohnomasi')} className="btn btn-primary">
            Guvohnoma olish
            <span className="ic">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </span>
          </Link>
        </div>
      </section>
    </div>
  )
}
