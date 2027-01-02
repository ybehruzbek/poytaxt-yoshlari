import Link from 'next/link'

/** Tuzilmaning yo‘li: ro‘yxat sahifasida bosqichlar soni bilan, ariza sahifasida esa qaysi bosqichdaligi ko‘rinadi */
export const YOL = [
  { k: 'taklif', t: 'Taklif qilingan', d: 'Rahbar savolnomani to‘ldiradi' },
  { k: 'yetakchida', t: 'Yetakchi tekshiruvida', d: 'Tuzilma borligini tasdiqlaydi' },
  { k: '', t: 'Guvohnoma kutmoqda', d: 'Sizning qaroringiz kerak' },
  { k: 'reyestr', t: 'Guvohnoma berilgan', d: 'Saytda ko‘rinadi' },
] as const

export const TuzilmaYoli = ({ son, ochiq }: { son: number[]; ochiq: string | null }) => (
  <ol className="tz-yol">
    {YOL.map((x, i) => (
      <li key={x.k}>
        <Link href={`/boshqaruv/tuzilmalar${x.k ? `?bolim=${x.k}` : ''}`} className={x.k === '' && son[i] ? 'is-navbat' : undefined} aria-current={ochiq === x.k ? 'page' : undefined}>
          <span>{`${i + 1}-bosqich`}</span>
          <b>{son[i]}</b>
          <strong>{x.t}</strong>
          <small>{x.d}</small>
        </Link>
      </li>
    ))}
  </ol>
)

export type QadamHolati = 'bajarildi' | 'hozir' | 'kutadi'
export const ArizaYoli = ({ l }: { l: { t: string; d: string; h: QadamHolati }[] }) => (
  <ol className="tz-qadamlar">
    {l.map((x, i) => (
      <li key={x.t} className={`is-${x.h}`} aria-current={x.h === 'hozir' ? 'step' : undefined}>
        <i aria-hidden="true">{x.h === 'bajarildi' ? '✓' : i + 1}</i>
        <div><b>{x.t}</b><span>{x.d}</span></div>
      </li>
    ))}
  </ol>
)
