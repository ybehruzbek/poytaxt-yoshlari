import Link from 'next/link'

import { kabinetChiqish } from '@/app/(frontend)/actions/kabinet'
import { MalumotTuzatish } from '@/components/guvohnoma/MalumotTuzatish'
import { SuratQoshish } from '@/components/guvohnoma/SuratQoshish'
import { bandNomi, jinsNomi } from '@/lib/shaxs'
import { DARAJALAR, guvohnomaHolati, HOLAT } from '@/lib/guvohnoma/daraja'
import { lavozim, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { ottlarRoyxati } from '@/lib/guvohnoma/ottlar'
import { malumotOl } from '@/lib/guvohnoma/tahrir-matn'
import { korinishOqi, yutuqIzohi } from '@/lib/kabinet/yutuq-turi'
import { pubHavola } from '@/lib/kabinet/ochiq'
import type { ArizaQator, KabinetMalumot, Rang } from '@/lib/kabinet/malumot'
import { telefonKorinish } from '@/lib/telefon'

import { Chiq } from './Chiq'
import { Belgi, type Bolim, BOLIMLAR, YUKLA } from './bolimlar'
import { QrSahifa } from './QrSahifa'
import { Sozlamalar } from './Sozlamalar'
import { Yutuqlar } from './Yutuqlar'

type P = { locale: string; b: Bolim; m: KabinetMalumot; yangi: boolean }
const son = (n: number) => String(n).replace('.', ',')
const Nishon = ({ t, c }: { t: string; c: Rang | 'yashil' }) => <span className={`kbn-n is-${c}`}>{t}</span>
const belgi = (v: Bolim) => BOLIMLAR.find((x) => x.v === v)!.d

function Qator({ d, t, s, o }: { d: string; t: string; s: string; o?: React.ReactNode }) {
  return (
    <li>
      <span className="kbn-ic">
        <Belgi d={d} />
      </span>
      <div>
        <b>{t}</b>
        {s && <small>{s}</small>}
      </div>
      {o}
    </li>
  )
}
const ArizaQ = ({ a }: { a: ArizaQator }) => <Qator d={belgi('arizalarim')} t={a.t} s={[nuqtali(a.sana), a.izoh].filter(Boolean).join('. ')} o={<Nishon t={a.holat} c={a.c} />} />

function Umumiy({ L, m }: { L: (h: string) => string; m: KabinetMalumot }) {
  const tasdiq = m.yutuqlar.filter((y) => y.status === 'qabul').length // ko‘nikma, til va tajriba ham
  const faolga = m.keyingi?.v === 'faol'
  const songgi = [
    ...m.soatlar.map((s) => ({ k: `s${s.id}`, sana: s.date, el: <Qator d={belgi('faoliyatim')} t={s.title} s={[nuqtali(s.date), s.task].filter(Boolean).join(', ')} o={<strong>{son(s.hours)} soat</strong>} /> })),
    ...m.arizalar.map((a) => ({ k: a.k, sana: a.sana, el: <ArizaQ a={a} /> })),
  ]
    .sort((a, b) => b.sana.localeCompare(a.sana))
    .slice(0, 5)
  const sonlar = (
    [
      [m.soatlar.length, 'Qatnashgan tadbirlar', 'faoliyatim'],
      [son(m.jami), 'Volontyorlik soati', 'faoliyatim'],
      [tasdiq, 'Tasdiqlangan ma’lumotlar', 'yutuqlarim'],
      [m.ochiq, 'Ko‘rib chiqilayotgan ariza', 'arizalarim'],
    ] as const
  ).filter(([n]) => n !== 0 && n !== '0')
  return (
    <>
      <section className="kbn-k kbn-shaxs">
        {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
        {m.suratId ? <img src={`/api/kabinet/surat?v=${m.suratId}`} width={112} height={149} alt="Suratingiz" /> : <span className="kbn-bosh" aria-hidden="true">{[...m.ism][0]}</span>}
        <div>
          <h2>{m.ism}</h2>
          {m.joy && <p>{m.joy}</p>}
          <div className="kbn-nlar">
            {m.unvon.map((u) => (
              <Nishon key={u.t} {...u} />
            ))}
          </div>
        </div>
        <div className="kbn-tug">
          <a className="btn btn-primary" href="/api/kabinet/portfolio" download>
            <Belgi d={YUKLA} />
            Portfolio (PDF)
          </a>
          <Link className="kbn-kich" href={L('/kabinet/qr-sahifam')}>
            QR sahifam{m.chat.pubOn ? ': ochiq' : ''}
          </Link>
          {m.amal.rahbar?.post === 'yetakchi' && (
            <a className="kbn-kich" href={L('/yetakchi')}>
              Yetakchi kabineti
            </a>
          )}
        </div>
      </section>
      {/* yangi a’zoda hammasi nol: bo‘sh sonlar o‘rniga pastdagi keyingi qadamlar birinchi ko‘rinadi */}
      {sonlar.length > 0 && <div className="kbn-sonlar">
        {sonlar.map(([n, t, h]) => (
          <Link key={t} href={L(`/kabinet/${h}`)} className="kbn-son">
            <b>{n}</b>
            <span>{t}</span>
          </Link>
        ))}
      </div>}
      {(m.amal.azo || !m.azoKutmoqda || (!m.amal.vol && !m.volKutmoqda)) && (
        <div className="kbn-ikki">
          {m.amal.azo && (
            <section className="kbn-k">
              <h3>{m.keyingi ? `Keyingi bosqich: ${m.keyingi.t}` : 'Eng yuqori bosqichdasiz'}</h3>
              {m.keyingi && <p>{m.keyingi.d}</p>}
              {faolga && (
                <>
                  <div className="kbn-bar" role="progressbar" aria-label="Bir yildagi tadbirlar" aria-valuemin={0} aria-valuemax={5} aria-valuenow={Math.min(5, m.yillikTadbir)}>
                    <i style={{ width: `${Math.min(100, m.yillikTadbir * 20)}%` }} />
                  </div>
                  <p>{m.yillikTadbir >= 5 ? 'Talab bajarildi, bosqichga ariza berishingiz mumkin.' : `Oxirgi bir yilda ${m.yillikTadbir} ta tadbir tasdiqlangan, yana ${5 - m.yillikTadbir} ta kerak.`}</p>
                </>
              )}
              <ol className="kbn-yol">
                {DARAJALAR.map((d) => (
                  <li key={d.v} className={m.amal.azo?.level === d.v ? 'on' : undefined}>
                    {d.t}
                  </li>
                ))}
              </ol>
              {m.keyingi && m.amal.azo.certToken && (
                <a className="kbn-kich" href={L(`/guvohnoma/${m.amal.azo.certToken}#bosqich`)}>
                  Bosqichga ariza berish
                </a>
              )}
            </section>
          )}
          {!m.amal.vol && m.vol && guvohnomaHolati(m.vol, bugunSana()) === 'muddati' && (
            <section className="kbn-k">
              <h3>Volontyor guvohnomangizning muddati tugagan</h3>
              <p>Uzaytirish uchun Telegram botimizga yozing. Raqamingiz va tasdiqlangan soatlaringiz saqlanadi.</p>
            </section>
          )}
          {!m.amal.vol && !m.volKutmoqda && !(m.vol && guvohnomaHolati(m.vol, bugunSana()) === 'muddati') && (
            <section className="kbn-k">
              <h3>Volontyor bo‘ling</h3>
              <p>Tadbirlarda qatnashib, tasdiqlangan soat to‘playsiz. Soatlar shu kabinetda va portfolioda ko‘rinadi.</p>
              <Link className="kbn-kich" href={L('/faoliyat/volontyorlik#ariza')}>
                Volontyorlikka ariza
              </Link>
            </section>
          )}
          {!m.amal.azo && !m.azoKutmoqda && (
            <section className="kbn-k">
              <h3>A’zo bo‘ling</h3>
              <p>Yoshlar ittifoqi a’zosi bo‘lib, elektron a’zolik guvohnomasini olasiz.</p>
              <Link className="kbn-kich" href={L('/boglanish/azo-bolish')}>
                A’zolik arizasi
              </Link>
            </section>
          )}
        </div>
      )}
      {m.tadbirlar.length > 0 && (
        <section className="kbn-k">
          <h3>Yaqin tadbirlar</h3>
          <ul className="kbn-l">
            {m.tadbirlar.map((t) => (
              <Qator key={t.key} d="M4 7h16v13H4zM4 11h16M8 4v4M16 4v4" t={t.title} s={[nuqtali(t.date), t.place].filter(Boolean).join(', ')} />
            ))}
          </ul>
          <Link className="kbn-kich" href={L('/faoliyat/tadbirlar')}>
            Barcha tadbirlar
          </Link>
        </section>
      )}
      <section className="kbn-k">
        <h3>So‘nggi faoliyat</h3>
        {songgi.length ? <ul className="kbn-l">{songgi.map((x) => <div key={x.k}>{x.el}</div>)}</ul> : <p>Hozircha faoliyat yo‘q.</p>}
      </section>
    </>
  )
}

async function Malumotlarim({ m, yangi }: { m: KabinetMalumot; yangi: boolean }) {
  const a = m.azo
  const s = m.amal.azo ?? m.amal.vol ?? m.azo ?? m.vol
  const q: [string, string][] = [
    ['Familiya, ism, otasining ismi', m.ism],
    ['Tug‘ilgan sanasi', nuqtali(s?.birthDate)],
    ['Jinsi', jinsNomi(s?.gender)],
    [bandNomi(s?.band) === 'Ishlaydi' ? 'Ish joyi' : 'O‘qish yoki ish joyi', m.joy],
    ['Hududi', s?.region ?? ''],
    ['Elektron pochtasi', a?.email ?? ''],
    ['Telefon raqami (Telegram)', telefonKorinish(m.chat.phone)],
    ['Telegram', m.chat.username ? `@${m.chat.username}` : (m.chat.name ?? '')],
  ]
  const haqiqiy = a?.certToken && guvohnomaHolati(a, bugunSana()) === 'haqiqiy'
  // yetakchi suratini yoshlar yetakchisi kabinetida almashtiradi
  const k = m.rahbar && YETAKCHI_KORADI.includes(m.rahbar.post) && m.rahbar.certToken && guvohnomaHolati(m.rahbar, bugunSana()) === 'haqiqiy' ? m.rahbar : null
  return (
    <section className="kbn-k">
      <dl className="kbn-dl">
        {q.filter(([, v]) => v).map(([t, v]) => (
          <div key={t}>
            <dt>{t}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {haqiqiy ? (
        <div className="gv-qosh">
          <MalumotTuzatish token={a.certToken!} m={{ ...malumotOl(a), email: '' }} ottlar={await ottlarRoyxati()} kabinet={yangi} />
          <SuratQoshish token={a.certToken!} bor={!!a.photo} kabinet={yangi} />
        </div>
      ) : (
        <p className="az-izoh">Ma’lumotda xato bo‘lsa, botga yozing, Kengash uni to‘g‘rilaydi.</p>
      )}
      {k && (
        <div className="gv-qosh">
          <SuratQoshish token={k.certToken!} bor={!!k.photo} kabinet={yangi} tugma={haqiqiy ? 'Koordinator guvohnomasidagi suratni almashtirish' : undefined} />
        </div>
      )}
    </section>
  )
}

function Guvohnomalarim({ L, m }: { L: (h: string) => string; m: KabinetMalumot }) {
  const l = [
    m.azo && { t: 'A’zolik guvohnomasi', x: m.azo },
    m.vol && { t: 'Volontyor guvohnomasi', x: m.vol },
    m.rahbar && { t: lavozim(m.rahbar.post).bosh, x: m.rahbar },
  ].filter((x) => !!x)
  if (!l.length)
    return (
      <section className="kbn-k">
        <p>Sizda hali guvohnoma yo‘q. Arizangiz tasdiqlangach, guvohnoma shu yerda ko‘rinadi.</p>
      </section>
    )
  return (
    <div className="kbn-ikki">
      {l.map(({ t, x }) => {
        const h = guvohnomaHolati(x, bugunSana())
        const asos = `/api/guvohnoma/${x.certToken}`
        return (
          <section key={x.certNo} className="kbn-k kbn-guv">
            {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
            {h !== 'bekor' && <img src={`${asos}/old.webp?v=${encodeURIComponent(x.updatedAt)}`} width={1712} height={1080} alt={t} loading="lazy" />}
            <h3>{t}</h3>
            <p>
              <span className="gv-nb">{x.certNo}</span> <Nishon t={HOLAT[h].t} c={h === 'haqiqiy' ? 'yashil' : 'qizil'} />
            </p>
            {h !== 'bekor' && (
              <>
                <small>Amal qilish muddati: {nuqtali(x.certValidUntil)}</small>
                <div className="kbn-nlar">
                  <a className="kbn-kich" href={`${asos}/guvohnoma.pdf?yuklash`} download>
                    Karta PDF
                  </a>
                  <a className="kbn-kich" href={`${asos}/guvohnoma-a4.pdf?yuklash`} download>
                    A4 PDF
                  </a>
                  <a className="kbn-kich" href={`${asos}/stori.jpg?yuklash`} download>
                    Stories
                  </a>
                  <a className="kbn-kich" href={L(`/guvohnoma/${x.certToken}`)}>
                    Batafsil
                  </a>
                </div>
              </>
            )}
          </section>
        )
      })}
    </div>
  )
}

function Faoliyatim({ m }: { m: KabinetMalumot }) {
  return (
    <section className="kbn-k">
      <h3>
        Tasdiqlangan soatlar: {son(m.jami)}, tadbirlar: {m.soatlar.length}
      </h3>
      {m.soatlar.length ? (
        <ul className="kbn-l">
          {m.soatlar.map((s) => (
            <Qator key={s.id} d={belgi('faoliyatim')} t={s.title} s={[nuqtali(s.date), s.task].filter(Boolean).join(', ')} o={<strong>{son(s.hours)} soat</strong>} />
          ))}
        </ul>
      ) : (
        <p>Qatnashgan tadbirlaringiz Kengash tasdiqlagandan keyin shu yerda ko‘rinadi.</p>
      )}
    </section>
  )
}

const PASTKI: [Bolim, string][] = [['', 'Umumiy'], ['guvohnomalarim', 'Guvohnoma'], ['faoliyatim', 'Faoliyat'], ['yutuqlarim', 'Yutuqlar']]
const BOSHQA: Bolim[] = ['malumotlarim', 'qr-sahifam', 'arizalarim', 'sozlamalar']

/** Kabinet: chapda bo‘limlar (telefonda pastki qator), o‘ngda tanlangan bo‘lim */
export function Kabinet({ locale, b, m, yangi }: P) {
  const L = (h: string) => `/${locale}${h}`
  return (
    <div className="kbn-gr">
      <nav className="kbn-nav" aria-label="Kabinet bo‘limlari">
        {BOLIMLAR.map((x) => (
          <Link key={x.v} href={L(`/kabinet${x.v ? `/${x.v}` : ''}`)} aria-current={x.v === b ? 'page' : undefined} scroll={false}>
            <Belgi d={x.d} />
            {x.t}
          </Link>
        ))}
        <Chiq amal={kabinetChiqish.bind(null, false)} />
      </nav>
      <nav className="kbn-past" aria-label="Kabinet bo‘limlari">
        {PASTKI.map(([v, t]) => (
          <Link key={v} href={L(`/kabinet${v ? `/${v}` : ''}`)} aria-current={v === b ? 'page' : undefined}>
            <Belgi d={belgi(v)} s={22} />
            {t}
          </Link>
        ))}
        {/* key: bo‘lim almashganda ochiq ro‘yxat yopiladi */}
        <details key={b} className={BOSHQA.includes(b) ? 'on' : undefined}>
          <summary>
            <Belgi d={belgi('sozlamalar')} s={22} />
            Boshqa
          </summary>
          <div>
            {BOSHQA.map((v) => (
              <Link key={v} href={L(`/kabinet/${v}`)} aria-current={v === b ? 'page' : undefined}>
                <Belgi d={belgi(v)} />
                {BOLIMLAR.find((x) => x.v === v)!.t}
              </Link>
            ))}
            <Chiq amal={kabinetChiqish.bind(null, false)} />
          </div>
        </details>
      </nav>
      <div className="kbn-m">
        {b === '' && <Umumiy L={L} m={m} />}
        {b === 'malumotlarim' && <Malumotlarim m={m} yangi={yangi} />}
        {b === 'guvohnomalarim' && <Guvohnomalarim L={L} m={m} />}
        {b === 'faoliyatim' && <Faoliyatim m={m} />}
        {b === 'yutuqlarim' && <Yutuqlar l={m.yutuqlar.map((y) => ({ id: y.id, status: y.status, kind: y.kind, title: y.title, izoh: [yutuqIzohi(y), y.text].filter(Boolean).join('. '), fayl: !!y.file, link: y.link ?? '', qaror: y.decidedAt ? nuqtali(y.decidedAt.slice(0, 10)) : '', sabab: y.status === 'rad' ? (y.reason ?? '') : '' }))} yil={Number(bugunSana().slice(0, 4))} oy={bugunSana().slice(0, 7)} />}
        {b === 'qr-sahifam' && <QrSahifa on={!!m.chat.pubOn} kor={korinishOqi(m.chat.pubKor)} url={m.chat.pubToken ? pubHavola(m.chat.pubToken) : ''} mumkin={!!(m.amal.azo || m.amal.vol || m.amal.rahbar)} />}
        {b === 'arizalarim' && (
          <section className="kbn-k">
            {m.arizalar.length ? (
              <ul className="kbn-l">
                {m.arizalar.map((a) => (
                  <ArizaQ key={a.k} a={a} />
                ))}
              </ul>
            ) : (
              <p>Hozircha ariza yo‘q.</p>
            )}
          </section>
        )}
        {b === 'sozlamalar' && <Sozlamalar bor={!!m.chat.kabinetHash} yangi={yangi} login={m.azo?.certNo ?? m.vol?.certNo ?? m.rahbar?.certNo ?? ''} telegram={m.chat.username ? `@${m.chat.username}` : (m.chat.name ?? 'Telegram')} />}
      </div>
    </div>
  )
}
