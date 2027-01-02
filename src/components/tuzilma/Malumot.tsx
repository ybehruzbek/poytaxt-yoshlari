import type { ReactNode } from 'react'

import { nuqtali } from '@/lib/guvohnoma/muddat'
import { tugJoyMatni } from '@/lib/tug-joy'
import { telefonKorinish } from '@/lib/telefon'
import { ishlar, joyi, oyNomi, rasmiyNomi, tarkib, turi, yonalish } from '@/lib/tuzilma/tur'
import type { StudentOrg } from '@/payload-types'

/** Ishlar: sanasi, qatnashganlari va dalili bilan */
export const IshlarRoyxati = ({ x }: { x: unknown }) => (
  <span className="tz-ishlar">
    {ishlar(x).map((v) => (
      <span key={v.t + v.oy}>
        <span data-asl="">{v.t}</span>
        <small><span>{oyNomi(v.oy)}</span>, <span>{`${v.soni} kishi`}</span>{v.link && <>, <a href={v.link} target="_blank" rel="noopener noreferrer nofollow">havola</a></>}</small>
      </span>
    ))}
  </span>
)
const royxat = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : [])
/** Arizada yozilgan hamma ma’lumot, mavzusi bo‘yicha bloklarda: yetakchi va xodim bir xil ko‘radi. Yozilmagani ham aytiladi, aks holda ma’lumot yo‘qolgandek tuyuladi */
export function TuzilmaMalumoti({ o, telefon, qoshimcha = [] }: { o: StudentOrg; telefon?: string; qoshimcha?: [string, ReactNode][] }) {
  const needs = royxat(o.needs)
  const yon = yonalish(o.direction).t
  type Q = [string, ReactNode, boolean?]
  const bloklar: { t: string; l: Q[] }[] = [
    { t: 'Tuzilma haqida', l: [
      ['Faoliyat joyi', joyi(o)],
      ['Turi va yo‘nalishi', `${turi(o.kind).t}, ${yon[0].toLowerCase()}${yon.slice(1)}${o.direction2 ? `, ${yonalish(o.direction2).t.toLowerCase()}` : ''}`],
      ['Tashkil topgan yili', o.founded],
      ['Universitet tan olganmi', rasmiyNomi(o.official)],
      ['Asos solgan', o.founder, true],
      ['Maqsadi', o.goal, true],
      ['Tarixi', o.history, true],
    ] },
    { t: 'Ishlari va rejalari', l: [
      ['Qilgan ishlari', ishlar(o.works).length > 0 && <IshlarRoyxati key="i" x={o.works} />],
      ['Yutuqlari', o.results, true],
      ['Yaqin rejalari', o.plan, true],
    ] },
    { t: 'A’zolari va mashg‘ulotlari', l: [
      ['Jami a’zolari', o.total],
      ['Faol a’zolari', o.size],
      ['Qizlar', o.girls],
      ['Qanchalik tez-tez yig‘iladi', o.often],
      ['Mashg‘ulot vaqti', o.meet, true],
      ['Mashg‘ulot joyi', o.meetPlace, true],
      ['Qanday qo‘shiladi', o.join, true],
      ['Qatnashganlar nimaga ega bo‘ladi', o.gives, true],
    ] },
    { t: 'Rahbari va boshqaruv tarkibi', l: [
      ['Rahbari', `${o.headName}, ${o.headRole}${o.headSince ? `, ${o.headSince}-yildan` : ''}`, true],
      ['Telefon raqami', telefon || telefonKorinish(o.headPhone)],
      ['Tug‘ilgan sanasi', nuqtali(o.headBirthDate)],
      ['Tug‘ilgan joyi', tugJoyMatni({ birthRegion: o.headBirthRegion, birthDistrict: o.headBirthDistrict })],
      ['O‘qish yoki ish joyi', o.headStudy, true],
      ...(o.headPhone ? ([['Shaxsi', telefon ? 'Ismini o‘zi yozgan, telefoni Telegram orqali tasdiqlangan' : 'Ismi va telefonini o‘zi yozgan, tasdiqlanmagan']] as Q[]) : []),
      ['O‘zi haqida', o.headAbout, true],
      ['Boshqaruv tarkibi', tarkib(o.team).length > 0 && <span key="b" className="tz-ishlar">{tarkib(o.team).map((x) => <span key={x.n + x.v}><span data-asl="">{x.n}</span><small><span data-asl="">{x.v}</span>{x.t && <>, <a href={`tel:${x.t}`}>{telefonKorinish(x.t)}</a></>}</small></span>)}</span>],
    ] },
    { t: 'Ijtimoiy tarmoqlari', l: [
      ['Telegram', o.telegram && <a href={`https://t.me/${o.telegram}`} target="_blank" rel="noopener noreferrer nofollow" data-asl="">{`@${o.telegram}`}</a>],
      ['Instagram', o.instagram && <a href={`https://instagram.com/${o.instagram}`} target="_blank" rel="noopener noreferrer nofollow" data-asl="">{`@${o.instagram}`}</a>],
    ] },
    ...(qoshimcha.some(([, v]) => v) ? [{ t: 'Tekshiruv', l: qoshimcha.filter(([, v]) => v) as Q[] }] : []),
  ]
  const bosh = (v: ReactNode) => v === null || v === undefined || v === '' || v === false
  return (
    <div className="tz-bloklar">
      <section className="tz-yordam">
        <h3>Kengashdan kerakli yordam</h3>
        {needs.length ? <ul>{needs.map((x) => <li key={x}>{x}</li>)}</ul> : <p>Yordam turi belgilanmagan.</p>}
        <p><b>Nimaga qiynaladi:</b> {o.problem ? <span data-asl="">{o.problem}</span> : 'yozilmagan'}</p>
      </section>
      {bloklar.map((b) => {
        const yoq = b.l.filter(([, v]) => bosh(v)).map(([t]) => t)
        return (
          <section key={b.t}>
            <h3>{b.t}</h3>
            <dl className="tz-dl">{b.l.filter(([, v]) => !bosh(v)).map(([t, v, asl]) => <div key={t}><dt>{t}</dt><dd {...(asl ? { 'data-asl': '' } : {})}>{v}</dd></div>)}</dl>
            {yoq.length > 0 && <p className="tz-yoq">{`Yozilmagan: ${yoq.map((x) => x[0].toLowerCase() + x.slice(1)).join(', ')}.`}</p>}
          </section>
        )
      })}
    </div>
  )
}
