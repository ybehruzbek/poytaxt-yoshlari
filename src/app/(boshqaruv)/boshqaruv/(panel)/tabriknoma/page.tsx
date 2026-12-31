import Link from 'next/link'
import { redirect } from 'next/navigation'

import { BayramFonlari, BayramShakli } from '@/components/boshqaruv/BayramMuharrir'
import { Top } from '@/components/boshqaruv/Shell'
import { Tabriknoma } from '@/components/boshqaruv/Tabriknoma'
import { requireUser } from '@/lib/boshqaruv/auth'
import { sanaVaqt } from '@/lib/boshqaruv/vaqt'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { type Bayram, GURUHLAR, HOLAT, isGuruh, isHolat, ochiqmi } from '@/lib/tabrik/bayramlar'
import { hammaBayram } from '@/lib/tabrik/baza'
import { boshlangan, kuzatuv, sinalgan, tabrikRoyxati, tasdiqlangan } from '@/lib/tabrik/yubor'
import { botYoqilgan } from '@/lib/tgchat/api'

export const metadata = { title: 'Tabriknomalar' }

const YOL = '/boshqaruv/tabriknoma'
type Q = { bayram?: string; bolim?: string; guruh?: string; holat?: string; q?: string; bet?: string }
const BOLIM = [['', 'Kuzatuv va yuborish'], ['royxat', 'Kimga yetgan'], ['tahrir', 'Otkritka va matn']] as const
const havola = (o: Q) => `${YOL}?${new URLSearchParams(Object.entries(o).filter(([k, v]) => v || (k === 'bolim' && v === '')) as [string, string][])}`

/** Kimga yetgani: guruh, holat va ism bo‘yicha */
async function Royxat({ b, q }: { b: Bayram; q: Q }) {
  const [guruh, holat] = [isGuruh(q.guruh) ? q.guruh : undefined, isHolat(q.holat) ? q.holat : undefined]
  const r = await tabrikRoyxati(b, { guruh, holat, q: q.q, bet: Number(q.bet) || 1 })
  const asos = { bayram: b.v, bolim: 'royxat', guruh, holat, q: q.q }
  return (
    <section className="card xg__k">
      <form className="tbk__q" action={YOL}>
        <input type="hidden" name="bayram" value={b.v} />
        <input type="hidden" name="bolim" value="royxat" />
        <input className="inp" name="q" defaultValue={q.q} maxLength={80} placeholder="Ism yoki guvohnoma raqami" aria-label="Qidirish" />
        <select className="inp" name="guruh" defaultValue={guruh ?? ''} aria-label="Guruh"><option value="">Hamma guruhlar</option>{GURUHLAR.map((g) => <option key={g.v} value={g.v}>{g.t}</option>)}</select>
        <select className="inp" name="holat" defaultValue={holat ?? ''} aria-label="Holat"><option value="">Hamma holatlar</option>{Object.entries(HOLAT).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        <button className="btn btn-primary btn-sm">Ko‘rsatish</button>
      </form>
      <p>Topildi: {r.jami}</p>
      <ul className="tbk__l">
        {r.l.map((x) => (
          <li key={x.chat}>
            <span><b>{x.ism}</b><small>{x.raqam}</small></span>
            <span>{GURUHLAR.find((g) => g.v === x.guruh)!.t}</span>
            <span>{HOLAT[x.holat]}{(x.vaqt || (x.holat === 'xato' && x.sabab)) && <small>{x.vaqt ? sanaVaqt(x.vaqt) : x.sabab}</small>}</span>
            <Link className="btn btn-ghost btn-sm" href={`/boshqaruv/suhbatlar?id=${x.chat}`}>Suhbat</Link>
          </li>
        ))}
      </ul>
      {r.betlar > 1 && (
        <nav className="xg__amal" aria-label="Sahifalar">
          {r.bet > 1 && <Link className="btn btn-ghost btn-sm" href={havola({ ...asos, bet: String(r.bet - 1) })}>Oldingi</Link>}
          <span>{r.bet} / {r.betlar}</span>
          {r.bet < r.betlar && <Link className="btn btn-ghost btn-sm" href={havola({ ...asos, bet: String(r.bet + 1) })}>Keyingi</Link>}
        </nav>
      )}
    </section>
  )
}

/** Yangi bayram qaysi bosqichda: har biri o‘z joyiga olib boradi */
async function Bosqichlar({ b }: { b: Bayram }) {
  const rasm = GURUHLAR.filter((g) => b.fon?.[g.v]).length
  const [korilgan, yoqilgan] = await Promise.all([sinalgan(b), tasdiqlangan(b).then(async (x) => x || boshlangan(b))])
  const l = [
    ['Nomi va kunlari', `${nuqtali(b.dan)} dan ${nuqtali(b.gacha)} gacha`, true, 'tahrir'],
    ['Otkritka', rasm === 3 ? 'Uchta rasm yuklangan' : `${rasm} / 3 rasm yuklangan`, rasm === 3, 'tahrir'],
    ['O‘zingizda ko‘rish', korilgan ? 'Namuna yuborilgan' : 'Namunani Telegramda ko‘ring', korilgan, ''],
    ['Yuborish', yoqilgan ? 'Yoqilgan' : 'Vaqtini belgilang', yoqilgan, ''],
  ] as const
  return (
    <ol className="tbk__bq">
      {l.map(([t, d, ok, bolim], i) => <li key={t} className={ok ? 'is-bajarildi' : undefined}><Link href={havola({ bayram: b.v, bolim })}><i aria-hidden="true">{ok ? '✓' : i + 1}</i><span><b>{t}</b><small>{d}</small></span></Link></li>)}
    </ol>
  )
}

/** Bayram tabriknomalari: bayram qo‘shish, rasm va ism joyi, yuborish yoki reja, kimga yetgani. Faqat administrator. */
export default async function TabriknomaRoute({ searchParams }: { searchParams: Promise<Q> }) {
  const user = await requireUser()
  if (user.role !== 'admin') redirect('/boshqaruv')
  const q = await searchParams
  const bugun = bugunSana()
  const l = await hammaBayram()
  const yangi = q.bayram === 'yangi'
  // birinchi ochiladigani: hozir yuborish ochiq bo‘lgani, bo‘lmasa eng yaqin keladigani, u ham bo‘lmasa oxirgisi
  const b = l.find((x) => x.v === q.bayram) ?? l.find((x) => ochiqmi(x, bugun)) ?? l.filter((x) => x.dan > bugun).at(-1) ?? l[0]
  const bolim = !b.id && q.bolim === 'tahrir' ? '' : b.id && q.bolim === undefined && !GURUHLAR.some((g) => b.fon?.[g.v]) ? 'tahrir' : (BOLIM.find(([v]) => v === q.bolim)?.[0] ?? '')
  return (
    <>
      <Top title={yangi ? 'Yangi bayram' : b.t} crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Tabriknomalar', href: YOL }]} />
      <div className="content">
        <nav className="tbk__n" aria-label="Bayramlar">
          {l.map((x) => (
            <Link key={x.v} href={havola({ bayram: x.v })} className={`btn btn-sm ${!yangi && x.v === b.v ? 'btn-primary' : 'btn-ghost'}`} aria-current={!yangi && x.v === b.v ? 'page' : undefined}>{x.t}</Link>
          ))}
          <Link href={havola({ bayram: 'yangi' })} className={`btn btn-sm ${yangi ? 'btn-primary' : 'btn-ghost'}`} aria-current={yangi ? 'page' : undefined}>+ Yangi bayram</Link>
        </nav>
        {yangi ? (
          <BayramShakli bugun={bugun} />
        ) : (
          <>
            {b.id && b.gacha >= bugun && <Bosqichlar b={b} />}
            <nav className="seg tbk__s2" aria-label="Bo‘limlar">
              {BOLIM.filter(([v]) => v !== 'tahrir' || b.id).map(([v, t]) => <Link key={v} href={`${YOL}?bayram=${b.v}&bolim=${v}`} className={bolim === v ? 'is-act' : undefined} aria-current={bolim === v ? 'page' : undefined}>{t}</Link>)}
            </nav>
            {bolim === 'royxat' ? (
              <Royxat b={b} q={q} />
            ) : bolim === 'tahrir' ? (
              <div className="xg tbk">
                <BayramFonlari key={`f${b.v}`} bayram={b.v} l={await Promise.all(GURUHLAR.map(async ({ v }) => ({ v, fon: b.fon?.[v] ?? '', joy: b.joy[v], qulf: await boshlangan(b, v) })))} />
                <BayramShakli key={b.v} v={b.v} bugun={bugun} x={{ t: b.t, dan: b.dan, gacha: b.gacha, izoh: b.izoh, kimga: b.kimga ?? 'hamma' }} />
              </div>
            ) : botYoqilgan() ? (
              <>
                {b.fon && GURUHLAR.some((g) => !b.fon![g.v]) && <p className="tbk__n">Hamma rasm yuklanmagan. <Link href={havola({ bayram: b.v, bolim: 'tahrir' })}>Rasm yuklash va ism joyini belgilash</Link></p>}
                <Tabriknoma key={b.v} bayram={b.v} ochiq={ochiqmi(b, bugun)} tugagan={b.gacha < bugun} dan={b.dan > bugun ? b.dan : bugun} gacha={nuqtali(b.gacha)} muddat={`${nuqtali(b.dan)} dan ${nuqtali(b.gacha)} gacha`} boshi={await kuzatuv(b)} telegram={!!user.tgId} surat={new URLSearchParams(b.id ? { f: JSON.stringify([b.fon, b.joy]) } : {}).toString()} />
              </>
            ) : (
              <div className="card empty-state">Telegram bot ulanmagan.</div>
            )}
          </>
        )}
      </div>
    </>
  )
}
