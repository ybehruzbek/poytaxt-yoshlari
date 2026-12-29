import type { Farq } from '@/lib/yetakchi/malumot'
import type { OrgLog } from '@/payload-types'

const vaqt = (s: string) => new Date(s).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const TOMON = { tashkilot: 'Tashkilot', matbuot: 'Matbuot xizmati', tizim: 'Tizim' }
const qisqa = (s: string) => (s.length > 160 ? `${s.slice(0, 160)}…` : s)

/** Materialning butun yo‘li: kim, qachon, nima qildi va nimani o‘zgartirdi */
export function Tarix({ l }: { l: OrgLog[] }) {
  return (
    <ol className="mt-tarix">
      {l.map((x) => (
        <li key={x.id} className={`is-${x.side}`}>
          <b>{x.act}</b>
          <span>{x.by ? `${x.by}, ${TOMON[x.side].toLowerCase()}` : TOMON[x.side]}, {vaqt(x.createdAt)}</span>
          {x.note && <p>{x.note}</p>}
          {Array.isArray(x.data) && x.data.length > 0 && (
            <details>
              <summary>O‘zgarishlar: {x.data.length}</summary>
              <dl>{(x.data as Farq[]).map((f) => <div key={f.k}><dt>{f.t}</dt><dd>{f.eski && <s>{qisqa(f.eski)}</s>} {qisqa(f.yangi)}</dd></div>)}</dl>
            </details>
          )}
        </li>
      ))}
    </ol>
  )
}
