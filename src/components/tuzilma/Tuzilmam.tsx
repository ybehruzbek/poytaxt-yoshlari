import Link from 'next/link'

import { Yozishma } from '@/components/kabinet/Yozishma'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { kengashXabarlari } from '@/lib/kabinet/suhbat'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { hammaYangiligi, idsi, rahbarligim, shaxsOl, type Taklif, takliflarim, tuzilmaOl, yetakchisizMatni } from '@/lib/tuzilma/baza'
import { ishlar, joyi, tarkib, toliqNomi, TUZILMA_HOLATI } from '@/lib/tuzilma/tur'
import type { StudentOrg, TgChat } from '@/payload-types'

import { TuzilmaBelgisi } from './Belgi'
import { TuzilmaMalumoti } from './Malumot'
import { TaklifJavobi } from './TaklifJavobi'
import type { TuzilmaQiymat } from './forma'
import { Savolnoma } from './Savolnoma'
import { YangilikKartasi } from './YangilikKartasi'
import { YangilikOchirish, YangilikShakli } from './Yangiliklar'
import './tuzilma.css'

type L = (h: string) => string
const NISHON = { sariq: 'sariq', yashil: 'yashil', qizil: 'qizil', feruza: '', kul: '' } as const
const Holat = ({ s }: { s: StudentOrg['status'] }) => <span className={`yk-n ${NISHON[TUZILMA_HOLATI[s].c]}`}>{TUZILMA_HOLATI[s].t}</span>
const matnlar = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : [])
const qiymat = (o: StudentOrg): TuzilmaQiymat => ({ id: o.id, name: o.name, kind: o.kind, direction: o.direction, direction2: o.direction2 ?? '', scope: o.scope, place: o.place ?? '', founded: o.founded, size: o.size, often: o.often ?? '', goal: o.goal, founder: o.founder ?? '', history: o.history ?? '', headAbout: o.headAbout ?? '', works: ishlar(o.works), results: o.results ?? '', telegram: o.telegram ?? '', instagram: o.instagram ?? '', logo: !!o.logo, headName: o.headName, headPhone: o.headPhone ?? '', headRole: o.headRole, headSince: o.headSince ?? 0, headPublic: !!o.headPublic, team: tarkib(o.team), meet: o.meet ?? '', meetPlace: o.meetPlace ?? '', join: o.join ?? '', gives: o.gives ?? '', needs: matnlar(o.needs), official: o.official ?? '', total: o.total ?? 0, girls: o.girls ?? 0, plan: o.plan ?? '', problem: o.problem ?? '', headStudy: o.headStudy ?? '' })

const BOSH: TuzilmaQiymat = { id: 0, name: '', kind: '', direction: '', direction2: '', scope: 'ott', place: '', founded: 0, size: 0, often: '', goal: '', founder: '', history: '', headAbout: '', works: [], results: '', telegram: '', instagram: '', logo: false, headName: '', headPhone: '', headRole: '', headSince: 0, headPublic: false, team: [], meet: '', meetPlace: '', join: '', gives: '', needs: [], official: '', total: 0, girls: 0, plan: '', problem: '', headStudy: '' }
const taklifQiymati = (t: Taklif): TuzilmaQiymat => ({ ...BOSH, name: t.name, kind: t.kind, direction: t.direction, place: t.place, founded: t.founded, size: t.size, headName: t.person, headRole: t.role })

/** A’zolik tuzilma uchun shart emas: faqat taklif */
const AzolikTaklifi = ({ L }: { L: L }) => (
  <section className="yk-k">
    <h2>Ittifoqqa a’zo bo‘lishni ham taklif qilamiz</h2>
    <p>Bu ixtiyoriy: tuzilmani ro‘yxatdan o‘tkazish uchun a’zolik shart emas. A’zo bo‘lsangiz, shaxsiy guvohnoma olasiz va Ittifoq tadbirlarida qatnashasiz.</p>
    <div className="tz-tugma"><Link className="yk-t is-oq" href={L('/boglanish/azo-bolish')}>A’zo bo‘lish</Link></div>
  </section>
)

/** Shaxsiy kabinetdagi “Tuzilmam”: ariza shakli, arizalar holati va ro‘yxatdan o‘tgan tuzilma rahbarining kabineti */
export async function Tuzilmam({ L, chat, ich }: { L: L; chat: TgChat; ich: string }) {
  const s = await shaxsOl(chat.id)
  const yil = Number(bugunSana().slice(0, 4))
  const takliflar = ich === '' || ich.startsWith('ariza-') ? await takliflarim(chat.chatId) : []
  if (ich.startsWith('ariza-')) {
    const t = takliflar.find((x) => String(x.id) === ich.slice(6))
    if (!t) return <section className="yk-k"><p>Bu ariza allaqachon yuborilgan yoki topilmadi.</p></section>
    return (
      <section className="yk-k">
        <Savolnoma kalit={String(chat.id)} taklif={t.id} q={{ ...taklifQiymati(t), headPhone: chat.phone ?? '' }} ottlar={await kengashOttlari()} yil={yil} rahbar={s?.name ?? ''} joy={s?.place} orqaga={L('/kabinet/tuzilmam')} />
      </section>
    )
  }
  if (ich === 'ariza') return <section className="yk-k"><Savolnoma kalit={String(chat.id)} q={{ ...BOSH, headName: '', headPhone: chat.phone ?? '' }} ottlar={await kengashOttlari()} yil={yil} rahbar={s?.name ?? ''} joy={s?.place} orqaga={L('/kabinet/tuzilmam')} /></section>
  if (ich) {
    const [id, b = ''] = ich.slice(1).split('-')
    const o = await tuzilmaOl(Number(id))
    if (!o || idsi(o.head) !== chat.id) return <section className="yk-k"><p>Bu tuzilma topilmadi.</p></section>
    return <Boshqaruv L={L} o={o} rahbar={s?.name ?? ''} yil={yil} b={b} chat={chat.id} />
  }
  const r = await rahbarligim(chat.id)
  return (
    <>
      {takliflar.map((t) => (
        <section className="yk-k" key={t.id}>
          <h2 data-asl="">{t.name}</h2>
          {t.place && <p>{t.place}</p>}
          <p>Siz bu tuzilma haqida avval ma’lumot bergansiz. Shakl tayyor: tekshirib, yetishmaganini to‘ldiring va yuboring.</p>
          <TaklifJavobi id={t.id} href={L(`/kabinet/tuzilmam/ariza-${t.id}`)} />
        </section>
      ))}
      {r.length > 0 && (
        <section className="yk-k">
          <h2>Rahbarlik qilayotgan tuzilmalarim</h2>
          <ul className="tz-royxat">
            {r.map((x) => (
              <li key={x.id}>
                <Link className="tz-karta" href={L(`/kabinet/tuzilmam/t${x.id}`)}>
                  <TuzilmaBelgisi id={x.id} logo={x.logo} direction={x.direction} />
                  <b data-asl="">{x.toliq}</b>
                  <small>{joyi(x)}</small>
                  <div><Holat s={x.status} /></div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="yk-k">
        <h2>{r.length ? 'Yana bir tuzilmani ro‘yxatdan o‘tkazish' : 'Tuzilmangizni ro‘yxatdan o‘tkazing'}</h2>
        <p>Klub, to‘garak, uyushma, talabalar kengashi yoki volontyorlik guruhi rahbari bo‘lsangiz, ariza bering. Tuzilma reyestrga kiritiladi va ro‘yxatdan o‘tgani haqida guvohnoma oladi.</p>
        <div className="tz-tugma">
          <Link className="yk-t" href={L('/kabinet/tuzilmam/ariza')}>Ariza berish</Link>
          <Link className="yk-t is-oq" href={L('/faoliyat/talabalar-tuzilmalari')}>Tuzilmalar reyestri</Link>
        </div>
      </section>
      {!s && <AzolikTaklifi L={L} />}
    </>
  )
}

const VARAQ = [['', 'Umumiy'], ['yangilik', 'Yangiliklar'], ['kengash', 'Kengash bilan aloqa'], ['malumot', 'Sahifani to‘ldirish']] as const

/** Tuzilma rahbarining kabineti: guvohnomasi, Kengash bilan aloqa va faoliyati haqidagi ma’lumot */
async function Boshqaruv({ L, o, rahbar, yil, b, chat }: { L: L; o: StudentOrg; rahbar: string; yil: number; b: string; chat: number }) {
  const bosh = <div className="tz-bosh"><TuzilmaBelgisi id={o.id} logo={!!o.logo} direction={o.direction} v={o.updatedAt} k={72} /><div><h2 data-asl="">{toliqNomi(o)}</h2><p>{joyi(o)}</p><Holat s={o.status} /></div></div>
  if (o.status === 'tuzatish')
    return (
      <>
        <section className="yk-k">{bosh}<p className="tz-ogoh"><b>Nimani tuzatish kerak: </b><span data-asl="">{o.reason}</span></p></section>
        <section className="yk-k"><Savolnoma q={qiymat(o)} ottlar={await kengashOttlari()} yil={yil} rahbar={rahbar} orqaga={L('/kabinet/tuzilmam')} /></section>
      </>
    )
  if (o.status !== 'qabul')
    return (
      <section className="yk-k">
        {bosh}
        {o.reason && <p className="tz-ogoh"><b>Sababi: </b><span data-asl="">{o.reason}</span></p>}
        {o.status === 'yetakchida' && (o.place && !(await amaldagiYetakchi(o.place)) ? <p style={{ whiteSpace: 'pre-line' }}>{yetakchisizMatni(o.place)}</p> : <p>Arizani hozir oliy ta’lim tashkilotingizning yoshlar yetakchisi ko‘rib chiqmoqda. Keyin u Kengashga o‘tadi.</p>)}
        {o.status === 'kengashda' && <p>Arizani hozir Kengash ko‘rib chiqmoqda. Natija Telegramga keladi.</p>}
        <TuzilmaMalumoti o={o} />
      </section>
    )
  const joy = L(`/kabinet/tuzilmam/t${o.id}`)
  const yangiliklar = b === 'yangilik' ? await hammaYangiligi(o.id) : []
  return (
    <>
      <nav className="tz-varaq" aria-label="Tuzilma bo‘limlari">
        {VARAQ.map(([k, t]) => <Link key={k} href={k ? `${joy}-${k}` : joy} aria-current={b === k ? 'page' : undefined}>{t}</Link>)}
      </nav>
      {b === '' && (
        <>
          <section className="yk-k">
            {bosh}
            <div className="tz-tugma">
              <Link className="yk-t" href={`${joy}-yangilik`}>Yangilik yozish</Link>
              <Link className="yk-t is-oq" href={`${joy}-malumot`}>Sahifani to‘ldirish</Link>
              <Link className="yk-t is-oq" href={`${joy}-kengash`}>Kengashga yozish</Link>
              <Link className="yk-t is-oq" href={L(`/faoliyat/talabalar-tuzilmalari/${o.certNo!.toLowerCase()}`)}>Saytdagi sahifasi</Link>
            </div>
          </section>
          <section className="yk-k">
            <h2>Tuzilma guvohnomasi</h2>
            {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
            <img className="tz-guv" src={`/api/tuzilma/${o.certToken}/guvohnoma.webp?v=${encodeURIComponent(o.updatedAt)}`} alt="Tuzilma guvohnomasi" />
            <p>{o.certNo}</p>
            <a className="yk-t is-oq is-kich" href={`/api/tuzilma/${o.certToken}/guvohnoma.pdf`} download>PDF yuklab olish</a>
          </section>
        </>
      )}
      {b === 'yangilik' && (
        <>
          <section className="yk-k">
            <h2>Yangilik yozish</h2>
            <p>Tadbir, yutuq yoki yangi loyihangiz haqida yozing. Yoshlar yetakchisi yoki Kengash tasdiqlagach, u saytdagi sahifangizda chiqadi.</p>
            <YangilikShakli id={o.id} bugun={bugunSana()} />
          </section>
          {yangiliklar.length > 0 && (
            <section className="yk-k">
              <h2>{`Yangiliklarim: ${yangiliklar.length}`}</h2>
              <div className="tz-yanglar">
                {yangiliklar.map((x) => (
                  <YangilikKartasi key={x.id} x={x} ust={<span className={`yk-n ${x.status === 'qabul' ? 'yashil' : x.status === 'rad' ? 'qizil' : 'sariq'}`}>{x.status === 'qabul' ? 'Saytda' : x.status === 'rad' ? 'Chiqarilmadi' : 'Tasdiq kutmoqda'}</span>}>
                    {x.status === 'rad' && <p className="tz-ogoh"><b>Sababi: </b><span data-asl="">{x.reason}</span></p>}
                    <YangilikOchirish id={x.id} />
                  </YangilikKartasi>
                ))}
              </div>
            </section>
          )}
        </>
      )}
      {b === 'kengash' && (
        <>
          <section className="yk-k">
            <h2>Rasmiy murojaat</h2>
            <p>Ariza, taklif yoki shikoyat bo‘lsa, rasmiy murojaat yuboring: u raqam oladi va javobi nazoratda turadi. Oddiy savolni quyidagi suhbatda yozing.</p>
            <div className="tz-tugma"><Link className="yk-t is-oq" href={L('/kabinet/xabarlar/murojaat')}>Murojaat yuborish</Link></div>
          </section>
          <Yozishma kimga="kengash" l={await kengashXabarlari(chat)} bosh="Savol yoki taklifingizni yozing. Kengash xodimlari javob beradi, javobi botga ham keladi." />
        </>
      )}
      {b === 'malumot' && (
        <section className="yk-k">
          <h2>Sahifani to‘ldirish</h2>
          <p>Bu ma’lumot tuzilmangizning saytdagi sahifasida chiqadi. Logotip, yutuqlar va tarix qo‘shilsa, sahifa to‘liq bo‘ladi. Nomi, turi, yo‘nalishi va tashkiloti guvohnomada yozilgan, ularni o‘zgartirish uchun Kengashga yozing.</p>
          <Savolnoma q={qiymat(o)} yil={yil} rahbar={rahbar || o.headName} yangilash />
        </section>
      )}
    </>
  )
}
