import Image from 'next/image'

/** 3×4 surat talablari: bitta to‘g‘ri va uchta noto‘g‘ri namuna. Suratlardagi odamlar mavjud emas (sun’iy yaratilgan): hech kimning surati “noto‘g‘ri” deb ko‘rsatilmaydi */
const NAMUNA = [
  ['togri', 'Yuz to‘g‘ridan, fon oq'],
  ['kichik', 'Yuz juda kichik'],
  ['kozoynak', 'Qora ko‘zoynak'],
  ['fon', 'Fonda ortiqcha narsalar'],
] as const

export function SuratNamuna() {
  return (
    <ul className="az-namuna" aria-label="Surat namunalari">
      {NAMUNA.map(([k, t]) => (
        <li key={k} className={k === 'togri' ? 'is-ok' : undefined}>
          <Image src={`/img/surat-namuna/${k}.webp`} alt="" width={480} height={640} sizes="(max-width: 700px) 44vw, 150px" />
          <b>{k === 'togri' ? 'To‘g‘ri' : 'Noto‘g‘ri'}</b>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}
