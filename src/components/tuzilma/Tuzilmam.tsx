import Link from 'next/link'

import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { azolarim, azoligim, idsi, rahbarligim, shaxsOl, tuzilmaOl } from '@/lib/tuzilma/baza'
import { joyi, toliqNomi, TUZILMA_HOLATI } from '@/lib/tuzilma/tur'
import type { StudentOrg, TgChat } from '@/payload-types'

import { Azolar, AzoBolish, Chiqish } from './Amallar'
import { TuzilmaBelgisi } from './Belgi'
import { TuzilmaMalumoti } from './Malumot'
import { TuzilmaShakli, type TuzilmaQiymat } from './Shakl'
import './tuzilma.css'

type L = (h: string) => string
const NISHON = { sariq: 'sariq', yashil: 'yashil', qizil: 'qizil', feruza: '', kul: '' } as const
const Holat = ({ s }: { s: StudentOrg['status'] }) => <span className={`yk-n ${NISHON[TUZILMA_HOLATI[s].c]}`}>{TUZILMA_HOLATI[s].t}</span>
const sana = (s?: string | null) => (s ? nuqtali(bugunSana(new Date(s))) : '')
const qiymat = (o: StudentOrg): TuzilmaQiymat => ({ id: o.id, name: o.name, kind: o.kind, direction: o.direction, scope: o.scope, place: o.place ?? '', goal: o.goal, works: o.works.split('\n'), founded: o.founded, size: o.size, meeting: o.meeting ?? '', open: o.open !== false, telegram: o.telegram ?? '', instagram: o.instagram ?? '', help: o.help ?? '', headRole: o.headRole, headSince: o.headSince, headPublic: !!o.headPublic, deputy: o.deputy ?? '', deputyPhone: o.deputyPhone ?? '', logo: !!o.logo })

const AzoBol = ({ L }: { L: L }) => (
  <section className="yk-k">
    <h2>Avval Ittifoq a’zosi bo‘ling</h2>
    <p>Tuzilmani ro‘yxatdan o‘tkazish yoki unga a’zo bo‘lish uchun amaldagi Ittifoq guvohnomasi kerak: ism va surat undan olinadi.</p>
    <div className="tz-tugma"><Link className="yk-t" href={L('/boglanish/azo-bolish')}>A’zolik arizasi</Link></div>
  </section>
)

/** Shaxsiy kabinetdagi “Tuzilmam”: rahbarlik va a’zoliklar, ariza shakli, bitta tuzilma boshqaruvi */
export async function Tuzilmam({ L, chat, ich }: { L: L; chat: TgChat; ich: string }) {
  const s = await shaxsOl(chat.id)
  const yil = Number(bugunSana().slice(0, 4))
  const id = Number(ich.slice(1))
  if (ich === 'ariza') return s ? <section className="yk-k"><TuzilmaShakli ottlar={await kengashOttlari()} yil={yil} rahbar={s.name} joy={s.place} orqaga={L('/kabinet/tuzilmam')} /></section> : <AzoBol L={L} />
  if (ich.startsWith('a')) {
    const o = await tuzilmaOl(id)
    if (!o || o.status !== 'qabul') return <section className="yk-k"><p>Bu tuzilma topilmadi.</p></section>
    if (!s) return <AzoBol L={L} />
    return (
      <section className="yk-k">
        <div className="tz-bosh"><TuzilmaBelgisi id={o.id} logo={!!o.logo} direction={o.direction} v={o.updatedAt} k={72} /><div><h2 data-asl="">{toliqNomi(o)}</h2><p>{joyi(o)}</p></div></div>
        <p>Arizangiz tuzilma rahbariga boradi. U ismingiz va tashkilotingizni ko‘radi. Qabul qilinganingizdan keyin a’zolik guvohnomasi beriladi.</p>
        {o.open ? <AzoBolish id={o.id} /> : <p>Tuzilma hozircha yangi a’zo qabul qilmayapti.</p>}
      </section>
    )
  }
  if (ich) {
    const o = await tuzilmaOl(id)
    if (!o || idsi(o.head) !== chat.id) return <section className="yk-k"><p>Bu tuzilma topilmadi.</p></section>
    if (!s) return <AzoBol L={L} />
    return <Boshqaruv L={L} o={o} rahbar={s.name} yil={yil} />
  }
  const [r, a] = await Promise.all([rahbarligim(chat.id), azoligim(chat.id)])
  const oddiy = a.filter((m) => m.role !== 'rahbar')
  return (
    <>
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
                  <div><Holat s={x.status} />{x.yangi > 0 && <span className="yk-n sariq">{`Yangi ariza: ${x.yangi}`}</span>}</div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {oddiy.length > 0 && (
        <section className="yk-k">
          <h2>A’zo bo‘lgan tuzilmalarim</h2>
          <ul className="tz-azolar">
            {oddiy.map((m) => {
              const o = m.org as StudentOrg
              return (
                <li key={m.id}>
                  <div>
                    <b data-asl="">{toliqNomi(o)}</b>
                    <small>{m.status === 'yangi' ? 'Arizangiz rahbar javobini kutmoqda' : m.status === 'rad' ? `Ariza qabul qilinmadi. Sababi: ${m.reason ?? ''}` : `${m.certNo}, ${sana(m.certIssuedAt)} dan`}</small>
                  </div>
                  {m.status === 'qabul' && <div className="yk-amal"><a className="yk-t is-kich" href={`/api/tuzilma/${m.certToken}/guvohnoma.webp`} target="_blank">Guvohnoma</a><a className="yk-t is-oq is-kich" href={`/api/tuzilma/${m.certToken}/guvohnoma.pdf`} download>PDF</a></div>}
                  {m.status === 'qabul' && <div className="tz-sabab"><Chiqish id={m.id} /></div>}
                </li>
              )
            })}
          </ul>
        </section>
      )}
      <section className="yk-k">
        <h2>{r.length ? 'Yana bir tuzilmani ro‘yxatdan o‘tkazish' : 'Tuzilmangizni ro‘yxatdan o‘tkazing'}</h2>
        <p>Klub, to‘garak, uyushma, talabalar kengashi yoki volontyorlik guruhi rahbari bo‘lsangiz, ariza bering. Tuzilma reyestrga kiritiladi, unga, Sizga va a’zolaringizga guvohnoma beriladi.</p>
        <div className="tz-tugma">
          <Link className="yk-t" href={L('/kabinet/tuzilmam/ariza')}>Ariza berish</Link>
          <Link className="yk-t is-oq" href={L('/faoliyat/talabalar-tuzilmalari')}>Tuzilmalar reyestri</Link>
        </div>
      </section>
    </>
  )
}

async function Boshqaruv({ L, o, rahbar, yil }: { L: L; o: StudentOrg; rahbar: string; yil: number }) {
  const bosh = <div className="tz-bosh"><TuzilmaBelgisi id={o.id} logo={!!o.logo} direction={o.direction} v={o.updatedAt} k={72} /><div><h2 data-asl="">{toliqNomi(o)}</h2><p>{joyi(o)}</p><Holat s={o.status} /></div></div>
  if (o.status === 'tuzatish')
    return (
      <>
        <section className="yk-k">{bosh}<p className="tz-ogoh"><b>Nimani tuzatish kerak: </b><span data-asl="">{o.reason}</span></p></section>
        <section className="yk-k"><TuzilmaShakli q={qiymat(o)} ottlar={await kengashOttlari()} yil={yil} rahbar={rahbar} orqaga={L('/kabinet/tuzilmam')} /></section>
      </>
    )
  if (o.status !== 'qabul')
    return (
      <section className="yk-k">
        {bosh}
        {o.reason && <p className="tz-ogoh"><b>Sababi: </b><span data-asl="">{o.reason}</span></p>}
        {o.status === 'yetakchida' && <p>Arizani hozir oliy ta’lim tashkilotingizning yoshlar yetakchisi ko‘rib chiqmoqda. Keyin u Kengashga o‘tadi.</p>}
        {o.status === 'kengashda' && <p>Arizani hozir Kengash ko‘rib chiqmoqda. Natija Telegramga keladi.</p>}
        <TuzilmaMalumoti o={o} />
      </section>
    )
  const l = await azolarim(o.id)
  const ism = (m: (typeof l)[number]) => [m.lastName, m.firstName, m.patronymic].filter(Boolean).join(' ')
  const men = l.find((m) => m.role === 'rahbar' && m.status === 'qabul')
  const azolar = l.filter((m) => m.status === 'qabul')
  const yangi = l.filter((m) => m.status === 'yangi')
  return (
    <>
      <section className="yk-k">
        {bosh}
        <div className="tz-son" style={{ margin: '18px 0 0' }}>
          <div><b>{azolar.length}</b>A’zolar</div>
          <div><b>{yangi.length}</b>Yangi arizalar</div>
          <div><b>{o.founded}</b>Tashkil topgan yili</div>
        </div>
        <div className="tz-tugma">
          <Link className="yk-t is-oq" href={L(`/faoliyat/talabalar-tuzilmalari/${o.certNo!.toLowerCase()}`)}>Saytdagi sahifasi</Link>
        </div>
      </section>
      <Azolar yangi={yangi.map((m) => ({ id: m.id, ism: ism(m), izoh: m.place ?? '' }))} azolar={[...azolar].sort((a, b) => Number(b.role === 'rahbar') - Number(a.role === 'rahbar')).map((m) => ({ id: m.id, ism: ism(m), izoh: `${m.certNo}, ${sana(m.certIssuedAt)} dan`, rahbar: m.role === 'rahbar' }))} />
      <section className="yk-k">
        <h2>Guvohnomalar</h2>
        <div className="tz-ikki">
          {[{ t: 'Tuzilma guvohnomasi', k: o.certToken, v: o.updatedAt, no: o.certNo, d: '' }, ...(men ? [{ t: 'Rahbar guvohnomasi', k: men.certToken, v: men.updatedAt, no: men.certNo, d: men.certValidUntil ? nuqtali(men.certValidUntil) : '' }] : [])].map((g) => (
            <div key={g.t}>
              {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
              <img className="tz-guv" src={`/api/tuzilma/${g.k}/guvohnoma.webp?v=${encodeURIComponent(g.v)}`} alt={g.t} loading="lazy" />
              <p><b>{g.t}</b><br />{g.no}{g.d && <><br />{`Amal qilish muddati: ${g.d}`}</>}</p>
              <a className="yk-t is-oq is-kich" href={`/api/tuzilma/${g.k}/guvohnoma.pdf`} download>PDF yuklab olish</a>
            </div>
          ))}
        </div>
      </section>
      <section className="yk-k">
        <h2>Tuzilma sahifasidagi ma’lumot</h2>
        <p>Nomi, turi, yo‘nalishi va tashkiloti guvohnomada yozilgan, ularni o‘zgartirish uchun Kengashga yozing.</p>
        <TuzilmaShakli q={qiymat(o)} yil={yil} rahbar={rahbar} orqaga="" faqatFaoliyat />
      </section>
    </>
  )
}
