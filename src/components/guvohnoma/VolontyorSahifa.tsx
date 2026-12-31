import { tilOqi } from '@/lib/til/til-server'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import type { Locale } from '@/i18n/config'
import { guvohnomaHolati, HOLAT } from '@/lib/guvohnoma/daraja'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { jamiSoat, volDarajaNomi } from '@/lib/guvohnoma/volontyor-daraja'
import type { Volunteer } from '@/payload-types'

import { Amallar } from './Amallar'
import { SuratQoshish } from './SuratQoshish'
import { VolontyorToldirish } from './VolontyorToldirish'

/** Volontyorning shaxsiy sahifasi: guvohnoma, daftarcha (tasdiqlangan soatlar) yoki yetishmayotgan ma’lumotni to‘ldirish */
export async function VolontyorSahifa({ locale, token, m }: { locale: Locale; token: string; m: Volunteer }) {
  const holat = m.certNo ? guvohnomaHolati(m, bugunSana()) : null
  const asos = `/api/guvohnoma/${token}`
  const ru = (await tilOqi()) === 'ru'
  const soatlar = [...(m.hours ?? [])].sort((a, b) => b.date.localeCompare(a.date))
  return (
    <div className="gv">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/faoliyat/volontyorlik" extra={[{ label: 'Guvohnoma' }]} />
          <h1 className="h2 pg-title">Volontyor guvohnomasi</h1>
        </div>
      </header>
      <section className="sec gv-sec">
        <div className="wrap">
          {!holat ? (
            m.status === 'qabul' ? (
              <VolontyorToldirish token={token} jins={m.gender ?? null} />
            ) : (
              <p>{m.status === 'rad' ? 'Volontyorlikka arizangiz rad etilgan.' : 'Volontyorlikka arizangiz ko‘rib chiqilmoqda. Natija Telegramingizga keladi.'}</p>
            )
          ) : (
            <>
              <p className={`gv-holat is-${holat}`}>
                <b>{HOLAT[holat].t}</b>
                <span>
                  {volDarajaNomi(m.level)}, guvohnoma raqami: <span className="gv-nb">{m.certNo}</span>
                </span>
              </p>
              {holat === 'bekor' ? (
                <p>Guvohnomangiz bekor qilingan. Batafsil ma’lumot olish uchun Kengashga murojaat qiling.</p>
              ) : (
                <>
                  <div className="gv-karta">
                    {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
                    <img src={`${asos}/old.webp${ru ? '?til=ru' : ''}`} width={1712} height={1080} alt="Guvohnomaning old tomoni" />
                    {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
                    <img src={`${asos}/orqa.webp${ru ? '?til=ru' : ''}`} width={1712} height={1080} alt="Guvohnomaning orqa tomoni" />
                  </div>
                  <Amallar ru={ru} asos={asos} raqam={m.certNo ?? ''} />
                  {holat === 'haqiqiy' && (
                    <div className="gv-qosh">
                      <SuratQoshish token={token} bor={!!m.photo} />
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </section>
      {holat && holat !== 'bekor' && (
        <section className="sec gv-sec" id="daftarcha">
          <div className="wrap">
            <h2 className="h2">Volontyor daftarchasi</h2>
            <p className="gv-soat-jami">
              Tasdiqlangan soatlar: <b>{jamiSoat(soatlar)}</b>
            </p>
            {soatlar.length ? (
              <ul className="gv-soat">
                {soatlar.map((x) => (
                  <li key={x.id}>
                    <span>
                      <b>{x.title}</b>
                      <small>{[nuqtali(x.date), x.task].filter(Boolean).join(', ')}</small>
                    </span>
                    <strong>{x.hours} soat</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Qatnashgan tadbirlaringiz va soatlaringiz Kengash tasdiqlagandan keyin shu yerda ko‘rinadi.</p>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
