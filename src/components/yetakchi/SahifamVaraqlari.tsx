import Link from 'next/link'

/** “Saytdagi sahifam”: ma’lumot va suratlar bitta bo‘limning ikki varag‘i */
export function SahifamVaraqlari({ asos, joriy }: { asos: string; joriy: 'malumot' | 'surat' }) {
  return (
    <nav className="yk-qismlar" aria-label="Saytdagi sahifam">
      <Link href={`${asos}/malumotlarim`} aria-current={joriy === 'malumot' ? 'page' : undefined}>Ma’lumotlar</Link>
      <Link href={`${asos}/sahifa`} aria-current={joriy === 'surat' ? 'page' : undefined}>Koordinatorlar surati</Link>
    </nav>
  )
}
