/* eslint-disable @next/next/no-img-element -- rasmlar Payload'dan tayyor ölçamda keladi */
import Link from 'next/link'
import type { CSSProperties } from 'react'

import { getBosh } from '@/lib/cms/sahifalar'
import { More } from '@/components/site/MoreBtn'
import { getYaqinTadbirlar } from '@/lib/cms/tadbirlar'
import { iso } from '@/lib/cms/util'
import { nusxalar } from '@/lib/news'

import type { Locale } from '@/i18n/config'

const MON_FULL = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const WD = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba']

/** ISO → Toshkent vaqtidagi qismlar */
function parts(t: string) {
  const d = new Date(new Date(t).getTime() + 5 * 3600 * 1000)
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return {
    day: String(d.getUTCDate()).padStart(2, '0'),
    mon: MON_FULL[d.getUTCMonth()].toUpperCase(), // oy nomi to'liq: NOYABR
    wd: WD[d.getUTCDay()],
    full: `${d.getUTCDate()}-${MON_FULL[d.getUTCMonth()]}`,
    time: `${hh}:${mm}`,
  }
}
/** Toshkent kunlari farqi: shu kungi tadbir — 0 (“Bugun”), soatiga qaramaydi */
const daysLeft = (kun: string) => Math.max(0, Math.round((Date.parse(kun) - Date.parse(iso(new Date()))) / 86400000))
const Org = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6" />
  </svg>
)
const Clock = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
)

const leftLabel = (n: number) => (n === 0 ? 'Bugun' : n === 1 ? 'Ertaga' : `${n} kun qoldi`)


/**
 * Yaqin tadbirlar — "chipta" ko'rinishi: tepada rasm va qolgan kunlar, o'yilgan chiziq,
 * pastda sana, vaqt, joyi va “Batafsil”. Ro‘yxat taqvim va kabinet bilan bir manbadan: lib/cms/tadbirlar.ts.
 */
export async function Events({ locale }: { locale: Locale }) {
  const href = `/${locale}/faoliyat/tadbirlar`
  const items = (await getYaqinTadbirlar(locale)).slice(0, 4).map((e) => ({ ...e, p: parts(e.start ?? `${e.date}T00:00:00+05:00`), left: daysLeft(e.date) }))
  // kelgusi tadbir bölmasa — bölim körsatilmaydi (namuna maʼlumot qöyilmaydi)
  if (!items.length) return null
  const { heads } = await getBosh(locale)

  return (
    <section className="sec ev-sec" id="tadbirlar" aria-labelledby="ev-title">
      <div className="wrap">
        <div className="sec-head">
          <h2 className="h2" id="ev-title">{heads.events || 'Yaqin tadbirlar'}</h2>
          <Link href={href} className="btn btn-ghost">Barcha tadbirlar
            <span className="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></span>
          </Link>
        </div>

        {/* Kalendar qator: çapda sana, örtada sarlavha, öngda rasm va “Batafsil” */}
        <ol className="ev-rows">
          {items.map((e) => (
            <li key={e.key}>
              <Link href={e.href} {...(e.tashqi ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                <span className="ev-row-d">
                  <b>{e.p.day}</b>
                  <small>{e.p.mon}</small>
                </span>
                <span className="ev-row-t">
                  <strong>{e.title}</strong>
                  <span className="ev-row-m">
                    <span><Clock /> {e.p.wd}{e.start ? `, ${e.p.time}` : ''}</span>
                    {e.place && <span><Org /> {e.place}</span>}
                  </span>
                </span>
                {/* rasmi yo‘q tadbirda ustun bo‘sh qoladi: yorliq va tugma joyidan siljimaydi */}
                {e.img ? <img sizes="(max-width: 600px) 90vw, 200px" srcSet={nusxalar(e.img, e.eni)} src={e.img} alt="" loading="lazy" decoding="async" style={{ '--r': e.nisbat } as CSSProperties} /> : <span className="ev-row-bosh" />}
                <span className="ev-row-l">{leftLabel(e.left)}</span>
                <span className="more-btn"><More /></span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
