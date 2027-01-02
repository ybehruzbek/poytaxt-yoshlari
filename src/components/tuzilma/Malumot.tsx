import type { ReactNode } from 'react'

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
const qator = (x: unknown) => { const l = royxat(x); return l.length ? l.map((v) => <span key={v} style={{ display: 'block' }}>{v}</span>) : null }
/** Arizada yozilgan hamma ma’lumot: yetakchi, xodim va rahbar bir xil ko‘radi */
export function TuzilmaMalumoti({ o, telefon, qoshimcha = [] }: { o: StudentOrg; telefon?: string; qoshimcha?: [string, ReactNode][] }) {
  const q: [string, ReactNode, boolean?][] = [
    ['Faoliyat joyi', joyi(o)],
    ['Turi va yo‘nalishi', `${turi(o.kind).t}, ${yonalish(o.direction).t[0].toLowerCase()}${yonalish(o.direction).t.slice(1)}`],
    ['Ikkinchi yo‘nalishi', o.direction2 && yonalish(o.direction2).t],
    ['Maqsadi', o.goal, true],
    ['Tarixi', o.history, true],
    ['Asos solgan', o.founder, true],
    ['Rahbarning o‘qish yoki ish joyi', o.headStudy, true],
    ['Rahbar o‘zi haqida', o.headAbout, true],
    ['Qilgan ishlari', ishlar(o.works).length > 0 && <IshlarRoyxati key="i" x={o.works} />],
    ['Yutuqlari', o.results, true],
    ['Qanchalik tez-tez yig‘iladi', o.often],
    ['Tashkil topgan yili', o.founded],
    ['Universitet tan olganmi', rasmiyNomi(o.official)],
    ['A’zolari', [o.total && `jami ${o.total}`, `faoli ${o.size}`, o.girls !== null && o.girls !== undefined && `qizlar ${o.girls}`].filter(Boolean).join(', ')],
    ['Yaqin rejalari', o.plan, true],
    ['Telegram', o.telegram && `@${o.telegram}`, true],
    ['Instagram', o.instagram && `@${o.instagram}`, true],
    ['Rahbari', `${o.headName}, ${o.headRole}${o.headSince ? `, ${o.headSince}-yildan` : ''}`, true],
    ['Telefon raqami', telefon || telefonKorinish(o.headPhone)],
    ['Rahbarning shaxsi', o.headPhone && (telefon ? 'Ismini o‘zi yozgan, telefoni Telegram orqali tasdiqlangan' : 'Ismi va telefonini o‘zi yozgan, tasdiqlanmagan')],
    ['Boshqaruv tarkibi', tarkib(o.team).length > 0 && <span key="b" className="tz-ishlar">{tarkib(o.team).map((x) => <span key={x.n + x.v}><span data-asl="">{x.n}</span><small><span data-asl="">{x.v}</span>{x.t && <>, <a href={`tel:${x.t}`}>{telefonKorinish(x.t)}</a></>}</small></span>)}</span>],
    ['Mashg‘ulot vaqti', o.meet, true],
    ['Mashg‘ulot joyi', o.meetPlace, true],
    ['Qanday qo‘shiladi', o.join, true],
    ['Qatnashganlar nimaga ega bo‘ladi', o.gives, true],
    ['Kengashdan kerakli yordam', qator(o.needs)],
    ['Nimaga qiynaladi', o.problem, true],
    ...qoshimcha,
  ]
  return (
    <dl className="tz-dl">
      {q.filter(([, v]) => v && !(Array.isArray(v) && !v.length)).map(([t, v, asl]) => (
        <div key={t} className={typeof v === 'string' && v.length > 160 ? 'is-keng' : undefined}><dt>{t}</dt><dd style={{ whiteSpace: 'pre-line' }} {...(asl ? { 'data-asl': '' } : {})}>{v}</dd></div>
      ))}
    </dl>
  )
}
