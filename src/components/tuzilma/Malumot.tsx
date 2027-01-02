import type { ReactNode } from 'react'

import { joyi, turi, yonalish } from '@/lib/tuzilma/tur'
import type { StudentOrg } from '@/payload-types'

/** Arizada yozilgan hamma ma’lumot: yetakchi, xodim va rahbar bir xil ko‘radi */
export function TuzilmaMalumoti({ o, telefon, qoshimcha = [] }: { o: StudentOrg; telefon?: string; qoshimcha?: [string, ReactNode][] }) {
  const q: [string, ReactNode, boolean?][] = [
    ['Faoliyat joyi', joyi(o)],
    ['Turi va yo‘nalishi', `${turi(o.kind).t}, ${yonalish(o.direction).t[0].toLowerCase()}${yonalish(o.direction).t.slice(1)}`],
    ['Maqsadi', o.goal, true],
    ['Muhim ishlari', o.works, true],
    ['Tashkil topgan yili', o.founded],
    ['Faol a’zolari soni (arizada)', o.size],
    ['Uchrashuvlari', o.meeting, true],
    ['Telegram', o.telegram && `@${o.telegram}`, true],
    ['Instagram', o.instagram && `@${o.instagram}`, true],
    ['Rahbari', `${o.headName}, ${o.headRole}, ${o.headSince}-yildan`, true],
    ['Telefon raqami', telefon],
    ['O‘rinbosari', [o.deputy, o.deputyPhone].filter(Boolean).join(', '), true],
    ['Kengashdan kerakli yordam', o.help, true],
    ...qoshimcha,
  ]
  return (
    <dl className="tz-dl">
      {q.filter(([, v]) => v).map(([t, v, asl]) => (
        <div key={t}><dt>{t}</dt><dd style={{ whiteSpace: 'pre-line' }} {...(asl ? { 'data-asl': '' } : {})}>{v}</dd></div>
      ))}
    </dl>
  )
}
