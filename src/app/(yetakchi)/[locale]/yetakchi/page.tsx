import Link from 'next/link'
import { redirect } from 'next/navigation'

import { AzoOsishi, TarkibSonlari } from '@/components/yetakchi/Dinamika'
import { Bosh, Rasm, vaqt } from '@/components/yetakchi/Qism'
import { amaldagi, kutayotganlar } from '@/lib/guvohnoma/rahbar'
import { tavsiyaKutayotganlar } from '@/lib/guvohnoma/bosqich'
import { darajaNomi } from '@/lib/guvohnoma/daraja'
import { nuqtali } from '@/lib/guvohnoma/muddat'
import { azolikBormi } from '@/lib/kabinet/malumot'
import { sessiyaEgasi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { foizMatn } from '@/lib/boshqaruv/qamrov'
import { kengashim } from '@/lib/hisobot'
import { son, tarkib } from '@/lib/hisobot-turi'
import { azolar, azoStat, qamrovim } from '@/lib/yetakchi/azolar'
import { elonlar } from '@/lib/yetakchi/elon'
import { ijrolar } from '@/lib/yetakchi/ijro'
import { sahifam } from '@/lib/yetakchi/malumot'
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
  const [s, yuborilgan, kengash, qm] = await Promise.all([sahifam(y), elonlar(y), kengashim(y.place), qamrovim(y.place)])
  const chat = y.tgChat && typeof y.tgChat === 'object' ? y.tgChat.id : y.tgChat
  const azo = !chat || (await azolikBormi(chat))
  // yangi yetakchiga yo‘l: hammasi bajarilgach, blok o‘zi yo‘qoladi
  const qadamlar = [
    { t: 'O‘z parolingizni qo‘ying', d: 'Bot yuborgan vaqtinchalik parol o‘rniga', bor: !!y.kabinetOzi, h: '/sozlamalar' },
    { t: 'Saytdagi sahifangizni to‘ldiring', d: 'Faoliyatingiz va aloqa ma’lumotlari', bor: !!s?.ozimniki && !!s.m.about, h: '/malumotlarim' },
    { t: 'Koordinatorlarni yig‘ing', d: 'Taklif havolasini yuboring, arizalarini ko‘rib chiqing', bor: ko.length > 0, h: '/koordinatorlar' },
    { t: 'A’zolarga birinchi e’lonni yuboring', d: 'E’lon ularning Telegramiga boradi', bor: yuborilgan.length > 0, h: '/elon' },
  ]
  const qolgan = qadamlar.filter((x) => !x.bor).length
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
  return (
    <>
      <Bosh t={`Assalomu alaykum, ${y.firstName}!`} izoh={y.place}>
        <Link className="yk-t" href={`${A}/elon`}>E’lon yuborish</Link>
      </Bosh>
      <section className="yk-k yk-id">
        <Link href={`/${locale}/kabinet/guvohnomalarim`} aria-label={`ID kartam, ${y.certNo}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
          <img src={`/api/guvohnoma/${y.certToken}/old.webp?v=${encodeURIComponent(y.updatedAt)}`} data-ru-src={`/api/guvohnoma/${y.certToken}/old.webp?til=ru&v=${encodeURIComponent(y.updatedAt)}`} width={1712} height={1080} alt="" />
        </Link>
        <div>
          <h2>Mening profilim</h2>
          <p><b>{y.certNo}</b> <span>{`Amal qilish muddati: ${nuqtali(y.certValidUntil)}`}</span></p>
          <nav aria-label="Mening profilim">
            {([['guvohnomalarim', 'ID kartam'], ['malumotlarim', 'Ma’lumotlarim'], ['tadbirlar', 'Tadbirlar'], ['yutuqlarim', 'Yutuqlarim'], ['xabarlar', 'Kengash bilan suhbat']] as const).map(([h, t]) => (
              <Link key={h} className="yk-t is-oq is-kich" href={`/${locale}/kabinet/${h}`}>{t}</Link>
            ))}
            {!azo && <Link className="yk-t is-oq is-kich" href={`/${locale}/boglanish/azo-bolish`}>A’zolik arizasi</Link>}
          </nav>
        </div>
      </section>
      <h2 className="yk-bolim">Tashkilotim</h2>
      <ul className="yk-son">
        {([['guvohnomali a’zo', st.jami, '/azolar'], ['shu oyda qo‘shildi', st.shuOy, '/azolar'], ['o‘qilmagan suhbat', n.xabar, '/xabarlar'], ['koordinator', ko.length, '/koordinatorlar']] as const).map(([t, s, h], i) => (
          <li key={t}><Link href={A + h}><b>{son(s)}</b><span>{t}</span>{!i && qm && <small>{`${son(qm.talaba)} talabaning ${foizMatn(qm.foiz)}`}</small>}</Link></li>
        ))}
      </ul>
      {qolgan > 0 && (
        <section className="yk-k">
          <h2>Birinchi qadamlar: {qadamlar.length - qolgan} / {qadamlar.length}</h2>
          <ol className="yk-qadam">
            {qadamlar.map((x, i) => (
              <li key={x.h} className={x.bor ? 'is-bor' : undefined}>
                <i aria-hidden="true">{x.bor ? '✓' : i + 1}</i>
                <div><b>{x.t}</b>{!x.bor && <span>{x.d}</span>}</div>
                {x.bor ? <span className="yk-yashirin">Bajarilgan</span> : <Link className="yk-t is-oq is-kich" href={A + x.h}>Boshlash</Link>}
              </li>
            ))}
          </ol>
        </section>
      )}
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
          <AzoOsishi l={st.kunlar} />
        </section>
      </div>
      <section className="yk-k">
        <div className="yk-sarlavha">
          <h2>Yoshlar kengashi tarkibi</h2>
          <Link className="yk-t is-oq is-kich" href={`${A}/statistika`}>Batafsil</Link>
        </div>
        <TarkibSonlari t={tarkib(kengash)} />
      </section>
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
