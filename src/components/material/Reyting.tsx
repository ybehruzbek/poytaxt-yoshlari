import { KORSATKICH, type Natija, type Qismlar } from '@/lib/material/reyting'
import { son } from '@/lib/tgchat/xodim-matn'

export const vergul = (n: number) => String(n).replace('.', ',')

/** Ballning tarkibi: har bir ko‘rsatkichdan nechta ball olingani */
export function Tarkib({ q }: { q: Qismlar }) {
  return (
    <ul className="ry-t">
      {KORSATKICH.map((k) => (
        <li key={k.k}>
          <span><b>{k.t}</b><small>{k.d}</small></span>
          <i aria-hidden="true"><u style={{ width: `${q[k.k] * 100}%` }} /></i>
          <em>{vergul(Math.round(q[k.k] * k.vazn * 10) / 10)} / {k.vazn}</em>
        </li>
      ))}
    </ul>
  )
}

export function Jadval({ l, men, belgi }: { l: Natija[]; men?: string; belgi?: (n: Natija) => React.ReactNode }) {
  return (
    <div className="ry-o">
      <table className="ry-j">
        <thead><tr><th>O‘rin</th><th>Tashkilot</th><th>Yuborilgan</th><th>E’lon qilingan</th><th>Qaytarilgan</th><th>Rad etilgan</th><th>Sifat</th><th>Ko‘rish</th><th>Ball</th></tr></thead>
        <tbody>
          {l.map((n) => (
            <tr key={n.place} className={n.place === men ? 'is-men' : undefined}>
              <td>{n.orin ?? '–'}</td>
              <td>{belgi ? belgi(n) : <b>{n.place}</b>}</td>
              <td data-t="Yuborilgan">{n.yuborilgan}</td>
              <td data-t="E’lon qilingan">{n.elon}</td>
              <td data-t="Qaytarilgan">{n.qaytarilgan}</td>
              <td data-t="Rad etilgan">{n.rad}</td>
              <td data-t="Sifat">{n.sifat === null ? '–' : vergul(n.sifat)}</td>
              <td data-t="Ko‘rish">{son(n.korish)}</td>
              <td data-t="Ball">{n.ball === null ? <small>{n.yuborilgan ? 'Ma’lumot yetarli emas' : 'Material yo‘q'}</small> : <b className="ry-b">{vergul(n.ball)}</b>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
