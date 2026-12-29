/** Yetakchi yoki koordinatorning shaxsiy sahifasi: ariza holati, guvohnoma; yetakchida — koordinatorlar arizalari */
import Link from 'next/link'

import { PageCrumbs } from '@/components/site/PageCrumbs'
import { getOtts } from '@/lib/cms/biz'
import { tavsiyaKutayotganlar } from '@/lib/guvohnoma/bosqich'
import { darajaNomi, guvohnomaHolati, HOLAT } from '@/lib/guvohnoma/daraja'
import { lavozim, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { toliqNom } from '@/lib/guvohnoma/kengash-nomi'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { amaldagi, koribChiqilganlar, kutayotganlar } from '@/lib/guvohnoma/rahbar'
import { sessiyaYangi } from '@/lib/guvohnoma/yetakchi-sessiya'
import type { Officer } from '@/payload-types'

import { Amallar } from './Amallar'
import { KoordinatorKarta } from './KoordinatorKarta'
import { Koordinatorlar } from './Koordinatorlar'
import { ParolQoyish } from './ParolQoyish'
import { Tavsiyalar } from './Tavsiyalar'
import { Chiqish } from './YetakchiKirish'

const BOLIMLAR = ['koordinatorlar', 'bosqichlar', 'parol'] as const

export async function RahbarSahifa({ locale, token, m, bolim, kabinet }: { locale: string; token: string; m: Officer; bolim?: string | string[]; kabinet?: boolean }) {
  const L = lavozim(m.post)
  const berilgan = m.status === 'qabul' && !!m.certNo
  const holat = berilgan ? guvohnomaHolati(m, bugunSana()) : null
  const asos = `/api/guvohnoma/${token}`
  // arizalar faqat login bilan kirilgan kabinetda ochiladi; guvohnoma havolasi (token) faqat guvohnomani ko‘rsatadi
  const yetakchi = !!kabinet && amaldagi(m)
  const [arizalar, tavsiyalar, korilgan] = yetakchi ? await Promise.all([kutayotganlar(m.place), tavsiyaKutayotganlar(m.place), koribChiqilganlar(m.place)]) : [[], [], []]
  const joy = yetakchi ? (BOLIMLAR.find((b) => b === bolim) ?? 'guvohnoma') : 'guvohnoma'
  const slug = yetakchi ? (await getOtts('uz')).find((o) => o.otm === m.place)?.leader?.slug : undefined
  const manzil = `/${locale}/yetakchi`
  const yetakchiKoradi = YETAKCHI_KORADI.includes(m.post) && (m.status === 'tavsiya' || !!m.leaderReview)
  const qadamlar = [
    { t: 'Ariza yuborildi', d: toliqNom(m), tayyor: true },
    ...(yetakchiKoradi ? [{ t: 'Yoshlar yetakchisi ko‘rib chiqadi', d: 'Arizani oliy ta’lim tashkilotining yoshlar yetakchisi ko‘rib chiqadi.', tayyor: m.status !== 'tavsiya' }] : []),
    { t: 'Kengash tasdiqlaydi', d: 'Kengash ma’lumotlarni tekshiradi va guvohnomani rasmiylashtiradi.', tayyor: false },
  ]
  const joriy = qadamlar.findIndex((q) => !q.tayyor)
  return (
    <div className="gv">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/boglanish/azo-bolish" extra={[{ label: 'Yetakchi va koordinatorlar', href: '/boglanish/yetakchi-guvohnomasi' }, { label: yetakchi ? 'Yoshlar yetakchisi kabineti' : 'Guvohnoma' }]} />
          <h1 className="h2 pg-title">{yetakchi ? 'Yoshlar yetakchisi kabineti' : L.bosh}</h1>
          {yetakchi && (
            <div className="kb-bosh-q">
              <div>
                <b>{m.name}</b>
                <span>{m.place}</span>
              </div>
              <ul>
                {(
                  [
                    ['Javob kutmoqda', arizalar.length],
                    ['Kengash ko‘rib chiqmoqda', korilgan.filter((a) => a.kengashda).length],
                    ['Guvohnoma berilgan', korilgan.filter((a) => a.yaxshi).length],
                  ] as const
                ).map(([t, n]) => (
                  <li key={t}>
                    <b>{n}</b>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {yetakchi && (
            <nav className="chips gv-bolim" aria-label="Sahifa bo‘limlari">
              {(
                [
                  ['koordinatorlar', 'Koordinatorlar arizalari', arizalar.length],
                  ['bosqichlar', 'A’zolik bosqichi arizalari', tavsiyalar.length],
                  ['guvohnoma', 'Guvohnoma', null],
                  ['parol', 'Parol', null],
                ] as const
              ).map(([k, t, n]) => (
                <Link key={k} href={`${manzil}?bolim=${k}`} aria-current={joy === k ? 'page' : undefined} prefetch={false} scroll={false}>
                  {t}
                  {n !== null && <span>{n}</span>}
                </Link>
              ))}
              {slug && <Link href={`/${locale}/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/${slug}/yoshlar-kengashi`} prefetch={false}>Yoshlar kengashi sahifasi</Link>}
              <Chiqish />
            </nav>
          )}
        </div>
      </header>
      {yetakchi && (joy === 'parol' || !m.kabinetOzi) && (
        <section className="sec gv-sec">
          <div className="wrap">
            <ParolQoyish login={m.certNo ?? ''} birinchi={!m.kabinetOzi} joriyKerak={!(await sessiyaYangi())} />
          </div>
        </section>
      )}
      {joy === 'guvohnoma' && (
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
                  {!kabinet && amaldagi(m) && (
                    <p>
                      Koordinatorlar arizalari kabinetda ko‘rib chiqiladi: <a className="kb-havola" href={manzil}>kabinetga kirish</a>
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
      )}
      {joy === 'bosqichlar' && (
        <section className="sec gv-sec" id="bosqichlar">
          <div className="wrap">
            <h2 className="h2">A’zolik bosqichiga arizalar</h2>
            <Tavsiyalar arizalar={tavsiyalar.map((a) => ({ id: a.id, name: a.name, bosqich: darajaNomi(a.level), text: a.text, files: a.files }))} />
          </div>
        </section>
      )}
      {joy === 'koordinatorlar' && (
        <section className="sec gv-sec" id="koordinatorlar">
          <div className="wrap">
            <h2 className="h2">Koordinatorlar arizalari</h2>
            <Koordinatorlar arizalar={arizalar} />
            {korilgan.length > 0 && (
              <>
                <h2 className="h2 gv-korilgan-h">Ko‘rib chiqilgan arizalar</h2>
                <div className="kb-l is-ixcham">
                  {korilgan.map((a) => (
                    <KoordinatorKarta key={a.id} a={a}>
                      <em className={a.yaxshi ? 'kb-holat is-yaxshi' : 'kb-holat'}>{a.holat}</em>
                    </KoordinatorKarta>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
