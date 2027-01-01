import Link from 'next/link'

const TURLAR = [
  { k: 'azo', href: '/boglanish/azo-bolish', t: 'A’zolik guvohnomasi', d: '14–30 yoshdagi barcha yoshlar hamda saylangan yetakchi va koordinatorlar uchun.' },
  { k: 'rahbar', href: '/boglanish/yetakchi-guvohnomasi', t: 'Yetakchi va koordinatorlar guvohnomasi', d: 'Faqat oliy ta’lim tashkilotida saylangan yoshlar yetakchilari va koordinatorlar uchun. Yosh chegarasi yo‘q.' },
] as const

/** Sahifa boshida: qaysi guvohnoma kimga berilishi. Odam o‘ziga tegishli arizani shu yerdan tanlaydi. */
export function ArizaTuri({ L, joriy }: { L: (h: string) => string; joriy: 'azo' | 'rahbar' }) {
  return (
    <nav className="az-tur" aria-label="Guvohnoma turi">
      {TURLAR.map((x) => (
        <Link key={x.k} href={L(x.href)} aria-current={x.k === joriy ? 'page' : undefined}>
          <b>{x.t}</b>
          <span>{x.d}</span>
        </Link>
      ))}
    </nav>
  )
}
