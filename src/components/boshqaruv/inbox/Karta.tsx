import { Icon } from '../Icon'

/** Berilgan guvohnomaning o‘zi: ikki tomoni va yuklab olinadigan fayllar. `v` o‘zgarsa, rasm qayta olinadi. */
export function Karta({ tur, id, v, bekor }: { tur: 'azo' | 'rahbar'; id: number; v: string; bekor: boolean }) {
  const h = (fayl: string, q = `?v=${encodeURIComponent(v)}`) => `/api/xodim/guvohnoma/${tur}/${id}/${fayl}${q}`
  return (
    <>
      <div className={bekor ? 'ix__karta is-bekor' : 'ix__karta'}>
        {[
          ['old.webp', 'Guvohnomaning old tomoni'],
          ['orqa.webp', 'Guvohnomaning orqa tomoni'],
        ].map(([f, t]) => (
          <a key={f} href={h(f)} target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi */}
            <img src={h(f)} alt={t} width={856} height={540} loading="lazy" />
          </a>
        ))}
      </div>
      <div className="ix__guv-amal">
        {[
          ['guvohnoma.pdf', 'Karta uchun PDF'],
          ['guvohnoma-a4.pdf', 'A4 varaq uchun PDF'],
          ['stori.jpg', 'Stories rasmi'],
        ].map(([f, t]) => (
          <a key={f} className="btn btn-ghost btn-sm" href={h(f, '?yuklash')} download>
            <Icon name="arrowdown" size={16} />
            {t}
          </a>
        ))}
      </div>
    </>
  )
}
