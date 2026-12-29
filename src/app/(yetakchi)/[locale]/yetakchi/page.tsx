import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Bosh, Rasm, vaqt } from '@/components/yetakchi/Qism'
import { amaldagi, kutayotganlar } from '@/lib/guvohnoma/rahbar'
import { tavsiyaKutayotganlar } from '@/lib/guvohnoma/bosqich'
import { darajaNomi } from '@/lib/guvohnoma/daraja'
import { sessiyaEgasi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { azolar, azoStat } from '@/lib/yetakchi/azolar'
import { ijrolar } from '@/lib/yetakchi/ijro'
import { koordinatorlarim } from '@/lib/yetakchi/sorov'
import { sonlar, suhbatlar } from '@/lib/yetakchi/suhbat'

type Ish = { k: string; ism: string; src: string; t: string; href: string; b: string }
const Royxat = ({ l }: { l: Ish[] }) => (
  <ul className="yk-l">
    {l.slice(0, 6).map((x) => (
      <li key={x.k}>
        <Rasm src={x.src} ism={x.ism} />
        <div><b>{x.ism}</b><span>{x.t}</span></div>
        <Link className="yk-t is-kich" href={x.href}>{x.b}</Link>
      </li>
    ))}
  </ul>
)

export default async function Umumiy(props: { params: Promise<{ locale: string }> }) {
  const [{ locale }, y] = await Promise.all([props.params, sessiyaEgasi()])
  if (!y) return null
  if (!amaldagi(y)) redirect(`/${locale}/yetakchi/materiallar`)
  const A = `/${locale}/yetakchi`
  const [st, n, xl, ml, kl, bl, yangi, ko, ij] = await Promise.all([azoStat(y.place), sonlar(y), suhbatlar(y, 'xabar'), suhbatlar(y, 'murojaat'), kutayotganlar(y.place), tavsiyaKutayotganlar(y.place), azolar(y.place), koordinatorlarim(y), ijrolar(y)])
  const ish: Ish[] = [
    ...xl.filter((x) => x.yangi).map((x) => ({ k: `x${x.id}`, ism: x.ism, src: x.surat ? `/api/yetakchi/azo/${x.azo}` : '', t: `Xabar: ${x.oxirgi}`, href: `${A}/xabarlar/${x.id}`, b: 'Javob berish' })),
    ...ml.filter((x) => x.holat === 'yangi' || (x.yangi && x.holat === 'jarayonda')).map((x) => ({ k: `m${x.id}`, ism: x.ism, src: x.surat ? `/api/yetakchi/azo/${x.azo}` : '', t: `${x.mavzu}: ${x.oxirgi}`, href: `${A}/murojaatlar/${x.id}`, b: 'Ochish' })),
  ]
  // koordinatorlik va bosqich arizalari a’zolar yozishmasidan alohida
  const arizalar: Ish[] = [
    ...ij.filter((x) => x.holat === 'yetakchida' || x.yangi).map((x) => ({ k: `i${x.id}`, ism: x.ism, src: '', t: `Kengashdan murojaat, № ${x.id}. ${x.kech ? 'Muddati o‘tgan' : `Muddati: ${x.muddat}`}`, href: `${A}/murojaatlar/kengash/${x.id}`, b: 'Ochish' })),
    ...kl.map((x) => ({ k: `k${x.id}`, ism: x.name, src: x.surat ? `/api/kabinet/koordinator/${x.id}` : '', t: `${x.asosiy} koordinatori bo‘lish uchun ariza`, href: `${A}/koordinatorlar`, b: 'Ko‘rib chiqish' })),
    ...bl.map((x) => ({ k: `b${x.id}`, ism: x.name, src: '', t: `“${darajaNomi(x.level)}” bosqichi uchun ariza`, href: `${A}/bosqichlar`, b: 'Ko‘rib chiqish' })),
  ]
  if (n.material) ish.unshift({ k: 'mt', ism: 'Materiallar', src: '', t: `E’tiboringizni kutayotgan material: ${n.material}`, href: `${A}/materiallar?holat=ish`, b: 'Ochish' })
  const eng = Math.max(1, ...st.osish.map((o) => o.n))
  return (
    <>
      <Bosh t={`Assalomu alaykum, ${y.firstName}!`} izoh={y.place}>
        <Link className="yk-t" href={`${A}/elon`}>E’lon yuborish</Link>
      </Bosh>
      <ul className="yk-son">
        {([['guvohnomali a’zo', st.jami, '/azolar'], ['shu oyda qo‘shildi', st.shuOy, '/azolar'], ['o‘qilmagan suhbat', n.xabar, '/xabarlar'], ['koordinator', ko.length, '/koordinatorlar']] as const).map(([t, s, h]) => (
          <li key={t}><Link href={A + h}><b>{s}</b><span>{t}</span></Link></li>
        ))}
      </ul>
      {arizalar.length > 0 && (
        <section className="yk-k">
          <h2>Ko‘rib chiqiladigan murojaat va arizalar</h2>
          <Royxat l={arizalar} />
        </section>
      )}
      <div className="yk-2">
        <section className="yk-k">
          <h2>A’zolar xabari va murojaatlari</h2>
          {ish.length ? <Royxat l={ish} /> : <p>Hammasi ko‘rib chiqilgan. Yangi xabar kelsa, shu yerda va Telegramingizda ko‘rinadi.</p>}
        </section>
        <section className="yk-k">
          <h2>A’zolar o‘sishi</h2>
          <div className="yk-ustun" role="img" aria-label={`Oxirgi 6 oy: ${st.osish.map((o) => `${o.t} ${o.n}`).join(', ')}`}>
            {st.osish.map((o) => (
              <div key={o.t}><b>{o.n}</b><i style={{ height: `${Math.round((o.n / eng) * 130)}px` }} /><span>{o.t}</span></div>
            ))}
          </div>
        </section>
      </div>
      <section className="yk-k">
        <h2>Yangi a’zolar</h2>
        {yangi.l.length ? (
          <ul className="yk-yangi">
            {yangi.l.slice(0, 6).map((a) => (
              <li key={a.id}><Rasm src={a.surat ? `/api/yetakchi/azo/${a.id}` : ''} ism={a.ism} /><div><b>{a.ism}</b><span>{a.sana}</span></div></li>
            ))}
          </ul>
        ) : (
          <p>Hali guvohnomali a’zo yo‘q. Talabalarga yoshkent.uz saytidagi “A’zo bo‘lish” bo‘limini tavsiya qiling.</p>
        )}
      </section>
      {xl[0] && <p className="yk-izoh">Oxirgi yozishma: {xl[0].ism}, {vaqt(xl[0].vaqt)}</p>}
    </>
  )
}
