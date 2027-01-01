/** Yetakchi yoki koordinatorning shaxsiy sahifasi: ariza holati, guvohnoma; yetakchida — koordinatorlar arizalari */
import { tilOqi } from '@/lib/til/til-server'
import Link from 'next/link'

import { PageCrumbs } from '@/components/site/PageCrumbs'
import { getOtts } from '@/lib/cms/biz'
import { tavsiyaKutayotganlar } from '@/lib/guvohnoma/bosqich'
import { darajaNomi, guvohnomaHolati, HOLAT } from '@/lib/guvohnoma/daraja'
import { lavozim, suratliAriza, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { toliqNom } from '@/lib/guvohnoma/kengash-nomi'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { amaldagi, koribChiqilganlar, kutayotganlar } from '@/lib/guvohnoma/rahbar'
import { sessiyaYangi } from '@/lib/guvohnoma/yetakchi-sessiya'
import type { Officer } from '@/payload-types'

import { Amallar } from './Amallar'
import { KoordinatorKarta } from './KoordinatorKarta'
import { Koordinatorlar } from './Koordinatorlar'
import { KoordinatorSayt } from './KoordinatorSayt'
import { SuratQoshish } from './SuratQoshish'
import { ParolQoyish } from './ParolQoyish'
import { Tavsiyalar } from './Tavsiyalar'
import { Chiqish } from './YetakchiKirish'

export async function RahbarSahifa({ locale, token, m }: { locale: string; token: string; m: Officer }) {
  const L = lavozim(m.post)
  const berilgan = m.status === 'qabul' && !!m.certNo
  const holat = berilgan ? guvohnomaHolati(m, bugunSana()) : null
  const asos = `/api/guvohnoma/${token}`
  const ru = (await tilOqi()) === 'ru'
  const manzil = `/${locale}/yetakchi`
  const yetakchiKoradi = YETAKCHI_KORADI.includes(m.post)
  const qadamlar = [
    { t: 'Ariza yuborildi', d: toliqNom(m), tayyor: true },
    ...(yetakchiKoradi ? [{ t: 'Yoshlar yetakchisi tasdiqlaydi', d: 'Arizani oliy ta’lim tashkilotining yoshlar yetakchisi o‘z shaxsiy kabinetida ko‘rib chiqadi.', tayyor: !!m.leaderReview }] : []),
    { t: 'Kengash tasdiqlaydi', d: yetakchiKoradi ? 'Yetakchi tasdiqlagandan so‘ng Kengash guvohnoma beradi.' : 'Kengash ma’lumotlarni tekshiradi va guvohnomani rasmiylashtiradi.', tayyor: false },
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
                    <img src={`${asos}/old.webp${ru ? '?til=ru' : ''}`} width={1712} height={1080} alt="Guvohnomaning old tomoni" />
                    {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
                    <img src={`${asos}/orqa.webp${ru ? '?til=ru' : ''}`} width={1712} height={1080} alt="Guvohnomaning orqa tomoni" />
                  </div>
                  <Amallar ru={ru} asos={asos} raqam={m.certNo ?? ''} rahbar />
                  {holat === 'haqiqiy' && yetakchiKoradi && typeof m.tgChat === 'number' && (
                    <div className="gv-qosh">
                      <SuratQoshish rasmiy token={token} bor={!!m.photo} />
                    </div>
                  )}
                  {amaldagi(m) && (
                    <p>
                      A’zolar, murojaatlar va koordinatorlar kabinetingizda: <a className="kb-havola" href={manzil}>kabinetga kirish</a>
                    </p>
                  )}
                </>
              )}
            </>
          ) : m.status === 'rad' ? (
            <>
              <p className="gv-holat is-bekor">
                <b>Rad etildi</b>
              </p>
              <p>{m.post === 'yetakchi' ? 'Yoshlar yetakchisi guvohnomasi berilmadi. Sababi Telegram botga yuborildi. Yo‘nalish yoki fakultet koordinatori bo‘lsangiz, botda faoliyat turingizni belgilang: arizani qaytadan to‘ldirish shart emas.' : 'Arizangiz rad etildi. Batafsil ma’lumot olish uchun Kengashga murojaat qiling.'}</p>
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
              {suratliAriza(m) && typeof m.tgChat === 'number' && (
                <div className="gv-qosh" id="surat">
                  {!m.photo && <h2 className="h3">Arizaga yangi surat qo‘shish</h2>}
                  <SuratQoshish rasmiy token={token} bor={!!m.photo} tugma="Arizadagi suratni almashtirish" />
                </div>
              )}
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
    </div>
  )
}
