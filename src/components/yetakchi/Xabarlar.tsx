import Link from 'next/link'

import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { darajaNomi } from '@/lib/guvohnoma/daraja'
import { azoTop } from '@/lib/yetakchi/azolar'
import { suhbatBelgisi } from '@/lib/yetakchi/belgi'
import { mavzuNomi, oqildi, suhbatlar, suhbatTop, xabarlar } from '@/lib/yetakchi/suhbat'
import type { LeaderThread, Officer } from '@/payload-types'

import { Bosh, Rasm, soat, vaqt } from './Qism'
import { Suhbat, SuhbatAmal, type XabarK } from './Suhbat'

const HOLAT: Record<LeaderThread['status'], [string, string]> = { yangi: ['Javob kutmoqda', 'qizil'], jarayonda: ['Ko‘rib chiqilmoqda', 'sariq'], kengashda: ['Kengashga uzatilgan', ''], yopildi: ['Hal qilindi', 'yashil'] }
export const MUROJAAT_HOLATI = HOLAT

const kunNomi = (s: string) => {
  const k = new Date(s).toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' })
  return k === bugunSana() ? 'Bugun' : nuqtali(k)
}
const korinish = (l: Awaited<ReturnType<typeof xabarlar>>): XabarK[] => l.map((x) => ({ id: x.id, dir: x.dir, text: x.text ?? '', soat: soat(x.createdAt), kun: kunNomi(x.createdAt), fayl: x.fileKind ? x.fileName || ({ rasm: 'Rasm', ovoz: 'Ovozli xabar', video: 'Video', fayl: 'Fayl' }[x.fileKind]) : '', tur: x.fileKind ?? '', xato: !!x.failed }))

/** Bitta suhbat yoki murojaat: yozishma va amallar */
export async function SuhbatOyna({ y, id, asos }: { y: Officer; id: number; asos: string }) {
  const t = await suhbatTop(y, id)
  if (!t) return <p className="yk-k">Suhbat topilmadi.</p>
  if (t.unread) await oqildi(t.id)
  // belgi xabarlardan oldin olinadi: shu lahzada kelgan xabar keyingi so‘rovda baribir bilinadi
  const belgi = await suhbatBelgisi(y, t.id)
  const a = t.member && typeof t.member === 'object' ? t.member : null
  const murojaat = t.kind === 'murojaat'
  return (
    <section className="yk-k yk-oyna">
      <header>
        <Link className="yk-orqa" href={`${asos}/${murojaat ? 'murojaatlar' : 'xabarlar'}`} aria-label="Ro‘yxatga qaytish">←</Link>
        <Rasm src={a?.photo ? `/api/yetakchi/azo/${a.id}` : ''} ism={t.name} k={46} />
        <div>
          <b>{t.name}</b>
          <span>{murojaat ? `${mavzuNomi(t.topic)}, ${vaqt(t.createdAt)}` : a ? `Bosqichi: ${darajaNomi(a.level)}, ${a.certNo}` : 'Koordinator'}</span>
        </div>
        {murojaat && <span className={`yk-n ${HOLAT[t.status][1]}`}>{HOLAT[t.status][0]}</span>}
      </header>
      <SuhbatAmal id={t.id} murojaat={murojaat} holat={t.status} />
      <Suhbat belgi={belgi} suhbat={t.id} asos={asos} l={korinish(await xabarlar(t.id))} yopiq={t.status === 'kengashda' ? 'Kengashga uzatilgan: javobni Kengash beradi.' : undefined} />
    </section>
  )
}

/** Chapda suhbatlar, o‘ngda ochilgani. `azo` — a’zolar ro‘yxatidan “Yozish” bosilgan */
export async function XabarlarSahifa({ y, asos, id, azo }: { y: Officer; asos: string; id?: number; azo?: number }) {
  const [l, a] = await Promise.all([suhbatlar(y, 'xabar'), azo ? azoTop(y.place, azo) : null])
  const bor = a ? l.find((x) => x.azo === a.id) : undefined
  const ochiq = id ?? bor?.id
  return (
    <>
      <Bosh t="Xabarlar" izoh="A’zoga Telegram bot orqali boradi, javobi shu yerda va Telegramingizda ko‘rinadi" />
      <div className={`yk-suhbat${ochiq || a ? ' is-ochiq' : ''}`}>
        <nav className="yk-k yk-royxat" aria-label="Suhbatlar">
          {l.map((x) => (
            <Link key={x.id} href={`${asos}/xabarlar/${x.id}`} aria-current={x.id === ochiq ? 'page' : undefined} prefetch={false}>
              <Rasm src={x.surat ? `/api/yetakchi/azo/${x.azo}` : ''} ism={x.ism} k={44} />
              <span><b>{x.ism}</b><small>{x.men ? 'Siz: ' : ''}{x.oxirgi}</small></span>
              <span><time>{vaqt(x.vaqt)}</time>{x.yangi > 0 && x.id !== ochiq && <em>{x.yangi}</em>}</span>
            </Link>
          ))}
          {!l.length && <p>Hali yozishma yo‘q. “A’zolar” bo‘limida a’zoni tanlab, “Yozish” tugmasini bosing.</p>}
        </nav>
        {ochiq ? (
          <SuhbatOyna y={y} id={ochiq} asos={asos} />
        ) : a ? (
          <section className="yk-k yk-oyna">
            <header>
              <Link className="yk-orqa" href={`${asos}/azolar`} aria-label="A’zolarga qaytish">←</Link>
              <Rasm src={a.photo ? `/api/yetakchi/azo/${a.id}` : ''} ism={a.name} k={46} />
              <div><b>{a.name}</b><span>Yangi yozishma</span></div>
            </header>
            <Suhbat azo={a.id} asos={asos} l={[]} />
          </section>
        ) : (
          <section className="yk-k yk-oyna is-bosh"><p>Suhbatni tanlang.</p></section>
        )}
      </div>
    </>
  )
}
