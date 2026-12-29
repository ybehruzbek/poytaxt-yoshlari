/** Yetakchi yoki koordinatorning shaxsiy sahifasi: ariza holati, guvohnoma; yetakchida — koordinatorlar arizalari */
import { PageCrumbs } from '@/components/site/PageCrumbs'
import { tavsiyaKutayotganlar } from '@/lib/guvohnoma/bosqich'
import { darajaNomi, guvohnomaHolati, HOLAT } from '@/lib/guvohnoma/daraja'
import { lavozim, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { amaldagi, kutayotganlar } from '@/lib/guvohnoma/rahbar'
import type { Officer } from '@/payload-types'

import { Amallar } from './Amallar'
import { Koordinatorlar } from './Koordinatorlar'
import { KoordinatorSayt } from './KoordinatorSayt'
import { Tavsiyalar } from './Tavsiyalar'

export async function RahbarSahifa({ locale, token, m }: { locale: string; token: string; m: Officer }) {
  const L = lavozim(m.post)
  const berilgan = m.status === 'qabul' && !!m.certNo
  const holat = berilgan ? guvohnomaHolati(m, bugunSana()) : null
  const asos = `/api/guvohnoma/${token}`
  const yetakchi = amaldagi(m)
  const [arizalar, tavsiyalar] = yetakchi ? await Promise.all([kutayotganlar(m.place), tavsiyaKutayotganlar(m.place)]) : [[], []]
  const yetakchiKoradi = YETAKCHI_KORADI.includes(m.post) && (m.status === 'tavsiya' || !!m.leaderReview)
  const qadamlar = [
    { t: 'Ariza yuborildi', d: `${L.t}, ${m.place}${m.unit ? `, ${m.unit}` : ''}`, tayyor: true },
    ...(yetakchiKoradi ? [{ t: 'Yoshlar yetakchisi ko‘rib chiqadi', d: 'Arizani oliy ta’lim tashkilotining yoshlar yetakchisi ko‘rib chiqadi.', tayyor: m.status !== 'tavsiya' }] : []),
    { t: 'Kengash tasdiqlaydi', d: 'Kengash ma’lumotlarni tekshiradi va guvohnomani rasmiylashtiradi.', tayyor: false },
  ]
  const joriy = qadamlar.findIndex((q) => !q.tayyor)
  return (
    <div className="gv">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/boglanish/azo-bolish" extra={[{ label: 'Yetakchi va koordinatorlar', href: '/boglanish/yetakchi-guvohnomasi' }, { label: 'Guvohnoma' }]} />
          <h1 className="h2 pg-title">{L.bosh}</h1>
        </div>
      </header>
      <section className="sec gv-sec">
        <div className="wrap">
          {holat ? (
            <>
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
                  <Amallar asos={asos} raqam={m.certNo ?? ''} rahbar />
                </>
              )}
            </>
          ) : m.status === 'rad' ? (
            <>
              <p className="gv-holat is-bekor">
                <b>Rad etildi</b>
              </p>
              <p>Arizangiz rad etildi. Batafsil ma’lumot olish uchun Kengashga murojaat qiling.</p>
            </>
          ) : (
            <>
              <p className="gv-holat">
                <b>Ko‘rib chiqilmoqda</b>
              </p>
              <ol className="gv-yol">
                {qadamlar.map((q, i) => (
                  <li key={q.t} className={q.tayyor ? 'is-otgan' : i === joriy ? 'is-joriy' : undefined} aria-current={i === joriy ? 'step' : undefined}>
                    <b>{q.t}</b>
                    <p>{q.d}</p>
                  </li>
                ))}
              </ol>
              <p className="gv-izoh">Guvohnoma tasdiqlangach, shu sahifada ochiladi. Havola shaxsiy: uni saqlab qo‘ying va begonalarga bermang.</p>
            </>
          )}
        </div>
      </section>
      {YETAKCHI_KORADI.includes(m.post) && m.status !== 'rad' && holat !== 'bekor' && holat !== 'muddati' && (
        <section className="sec gv-sec" id="sayt">
          <div className="wrap">
            <h2 className="h2">Boshlang‘ich tashkilot sahifasi</h2>
            <KoordinatorSayt token={token} yoqilgan={!!m.publish} yonalish={m.post !== 'fakultet' && !m.direction} fakultet={m.post !== 'yonalish' && !m.faculty} talim={!m.major} kurs={!m.course} />
          </div>
        </section>
      )}
      {yetakchi && (
        <section className="sec gv-sec" id="bosqichlar">
          <div className="wrap">
            <h2 className="h2">A’zolik bosqichiga arizalar</h2>
            <Tavsiyalar token={token} arizalar={tavsiyalar.map((a) => ({ id: a.id, name: a.name, bosqich: darajaNomi(a.level), text: a.text, files: a.files }))} />
          </div>
        </section>
      )}
      {yetakchi && (
        <section className="sec gv-sec" id="koordinatorlar">
          <div className="wrap">
            <h2 className="h2">Koordinatorlar arizalari</h2>
            <Koordinatorlar token={token} arizalar={arizalar.map((a) => ({ id: a.id, name: a.name, lavozim: `${lavozim(a.post).t}, ${a.unit}` }))} />
          </div>
        </section>
      )}
    </div>
  )
}
