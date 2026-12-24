/**
 * “Aʼzo böliş” sahifasi (Ustavning IV bobi): çapda aʼzolik şartlari va arizani körib çiqiş tartibi,
 * öngda onlayn ariza şakli. Ariza Kengaşga yuboriladi (admin: “Aʼzolik arizalari”), arizachiga esa a’zolik
 * guvohnomasi darhol beriladi (/guvohnoma/{kalit}). Pastda — a’zolik bosqichlari.
 */
import type { ReactNode } from 'react'

import { getOtts } from '@/lib/cms/biz'
import { getAzolik } from '@/lib/cms/sahifalar'

import { OnlineForm } from './Client'
import { Bosqichlar, Conditions, Steps } from './Parts'

type P = { L: (h: string) => string; crumbs: ReactNode }

/** Faqat nomlar (yetakçilarning aloqa maʼlumotlari mijozga yuborilmaydi), alifbo tartibida */
const ottNames = async () => [...new Set((await getOtts()).map((o) => o.otm))].sort((a, b) => a.localeCompare(b, 'uz'))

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
            <OnlineForm otts={await ottNames()} ustavHref={L('/hujjatlar/normativ/ustav')} guvohnomaHref={L('/guvohnoma')} />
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
    </div>
  )
}
