import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { Amallar } from '@/components/guvohnoma/Amallar'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import type { Locale } from '@/i18n/config'
import { getAzolik } from '@/lib/cms/sahifalar'
import { DARAJALAR, guvohnomaHolati, HOLAT } from '@/lib/guvohnoma/daraja'
import { tokenBoyicha } from '@/lib/guvohnoma/hujjat'
import { bugunSana } from '@/lib/guvohnoma/muddat'

import '../../../guvohnoma.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: { absolute: 'A’zolik guvohnomasi' },
  robots: { index: false, follow: false },
  // sahifadan chiqilganda shaxsiy havola boshqa saytlarga uzatilmaydi
  referrer: 'no-referrer',
}

/** A’zoning shaxsiy sahifasi: guvohnoma, yuklab olish va a’zolik bosqichi. Manzildagi kalitni faqat a’zo biladi. */
export default async function GuvohnomaRoute(props: { params: Promise<{ locale: Locale; token: string }> }) {
  const { locale, token } = await props.params
  const m = await tokenBoyicha(token)
  if (!m) notFound()
  const holat = guvohnomaHolati(m, bugunSana())
  const asos = `/api/guvohnoma/${token}`
  const bosqich = Math.max(0, DARAJALAR.findIndex((d) => d.v === m.level))
  const { AFTER } = await getAzolik(locale)
  return (
    <div className="gv">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/boglanish/azo-bolish" extra={[{ label: 'Guvohnoma' }]} />
          <h1 className="h2 pg-title">A’zolik guvohnomasi</h1>
        </div>
      </header>
      <section className="sec gv-sec">
        <div className="wrap">
          <p className={`gv-holat is-${holat}`}>
            <b>{HOLAT[holat].t}</b>
            <span>
              Guvohnoma raqami: <span className="gv-nb">{m.certNo}</span>
            </span>
          </p>
          {holat === 'bekor' ? (
            <p>Guvohnomangiz bekor qilingan. Batafsil ma’lumot olish uchun Kengashga murojaat qiling.</p>
          ) : (
            <>
              <div className="gv-karta">
                {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
                <img src={`${asos}/old.webp`} width={1712} height={1080} alt="Guvohnomaning old tomoni" />
                {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
                <img src={`${asos}/orqa.webp`} width={1712} height={1080} alt="Guvohnomaning orqa tomoni" />
              </div>
              <Amallar asos={asos} raqam={m.certNo ?? ''} />
            </>
          )}
        </div>
      </section>
      {holat !== 'bekor' && (
        <section className="sec gv-sec">
          <div className="wrap gv-ikki">
            <div>
              <h2 className="h2">A’zolik bosqichingiz</h2>
              <ol className="gv-yol">
                {DARAJALAR.map((d, i) => (
                  <li key={d.v} className={i < bosqich ? 'is-otgan' : i === bosqich ? 'is-joriy' : undefined} aria-current={i === bosqich ? 'step' : undefined}>
                    <b>{d.t}</b>
                    <p>{d.d}</p>
                  </li>
                ))}
              </ol>
            </div>
            {holat === 'kutilmoqda' && AFTER.length > 0 && (
              <div>
                <h2 className="h2">Keyingi bosqichlar</h2>
                <ol className="gv-keyin">
                  {AFTER.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
