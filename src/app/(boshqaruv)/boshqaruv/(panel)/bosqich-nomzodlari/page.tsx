import Link from 'next/link'
import { redirect } from 'next/navigation'

import { SearchBox } from '@/components/boshqaruv/inbox/SearchBox'
import { NomzodRoyxati } from '@/components/boshqaruv/Nomzodlar'
import { Top } from '@/components/boshqaruv/Shell'
import { requireUser } from '@/lib/boshqaruv/auth'
import { azoTop, FAOL_TADBIR, NOMZOD_MAX, nomzodlar, nomzodSoni, RUXSAT_KUN, ruxsatOlganlar } from '@/lib/guvohnoma/bosqich-ruxsat'

import '@/components/boshqaruv/tadbir.css'

export const metadata = { title: 'Bosqichga nomzodlar' }

const YOL = '/boshqaruv/bosqich-nomzodlari'
const BOLIM = [
  { v: 'faol', t: 'Faol', d: `A’zo bo‘lgandan keyin bir yil ichida kamida ${FAOL_TADBIR} ta tadbirda davomatdan o‘tganlar.`, yoq: `Hozircha ${FAOL_TADBIR} ta tadbirda davomatdan o‘tgan a’zo yo‘q. Ro‘yxat tadbirlar davomatidan o‘zi to‘ladi.` },
  { v: 'tashabbuskor', t: 'Tashabbuskor', d: '“Faol” a’zolar orasidan loyihasini kabinetiga yozgan yoki tadbir tashkil etganlar. Loyiha amalga oshganini Kengash tekshiradi.', yoq: 'Hozircha loyihasi yoki o‘zi tashkil etgan tadbiri bor “Faol” a’zo yo‘q.' },
  { v: 'peshqadam', t: 'Peshqadam', d: '“Tashabbuskor” bo‘lganiga kamida bir yil to‘lganlar.', yoq: 'Hozircha “Tashabbuskor” bo‘lganiga bir yil to‘lgan a’zo yo‘q.' },
  { v: 'ruxsat', t: 'Ariza ochilgan', d: `Ariza ochilgan, lekin hali topshirmaganlar. Ariza ${RUXSAT_KUN} kundan keyin o‘zi yopiladi.`, yoq: 'Ariza ochilib, topshirilishi kutilayotgan a’zo yo‘q.' },
] as const

/** Bosqich shartini bajarganlarni tizim ko‘rsatadi, Kengash arizani ochadi. Faqat administrator */
export default async function BosqichNomzodlari({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser()
  if (user.role !== 'admin') redirect('/boshqaruv')
  const sp = await searchParams
  const q = typeof sp.q === 'string' ? sp.q.trim() : ''
  const b = BOLIM.find((x) => x.v === sp.bosqich) ?? BOLIM[0]
  const [son, l] = await Promise.all([nomzodSoni(), q ? azoTop(q) : b.v === 'ruxsat' ? ruxsatOlganlar() : nomzodlar(b.v)])
  return (
    <>
      <Top title="Bosqichga nomzodlar" crumbs={[{ t: 'Arizalar' }, { t: 'Bosqichga nomzodlar' }]} />
      <div className="content tb">
        <div className="card tb__k">
          <p>A’zo bosqichga arizani o‘zi boshlay olmaydi. Shart bajarilganini tizim shu yerda ko‘rsatadi, Siz arizani ochasiz, a’zoga Telegram orqali xabar boradi. Topshirilgan ariza “A’zolik bosqichi” bo‘limiga keladi. Yetakchi va koordinatorlarga bosqich berilmaydi.</p>
        </div>
        <div className="toolbar">
          <nav className="seg" aria-label="Bosqich">
            {BOLIM.map((x) => (
              <Link key={x.v} href={`${YOL}?bosqich=${x.v}`} className={!q && x.v === b.v ? 'is-act' : undefined} aria-current={!q && x.v === b.v ? 'page' : undefined}>
                {x.t} <em>{son[x.v]}</em>
              </Link>
            ))}
          </nav>
          <div className="filters">
            <SearchBox q={q} placeholder="Boshqa a’zo: ismi yoki raqami" />
          </div>
        </div>
        <NomzodRoyxati
          key={q || b.v}
          l={l}
          tur={q ? 'qidiruv' : b.v}
          izoh={q ? (q.length < 3 ? 'Kamida 3 ta belgi yozing.' : 'Ro‘yxatda yo‘q a’zoga ham arizani ochish mumkin. Shart bajarilganini o‘zingiz tekshiring.') : b.d}
          yoq={q ? 'Bunday a’zo topilmadi.' : b.yoq}
          chegara={l.length === NOMZOD_MAX}
        />
      </div>
    </>
  )
}
