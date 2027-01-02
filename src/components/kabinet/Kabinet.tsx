import Link from 'next/link'
import type { ReactNode } from 'react'

import { KoordinatorTuzatish } from '@/components/guvohnoma/KoordinatorTuzatish'
import { MalumotTuzatish } from '@/components/guvohnoma/MalumotTuzatish'
import { SuratQoshish } from '@/components/guvohnoma/SuratQoshish'
import { bandNomi, jinsNomi } from '@/lib/shaxs'
import { FAOL_TADBIR } from '@/lib/guvohnoma/bosqich-ruxsat'
import { BOSQICH_YOPIQ, DARAJALAR, darajaNomi, guvohnomaHolati, HOLAT } from '@/lib/guvohnoma/daraja'
import { toliqNom } from '@/lib/guvohnoma/kengash-nomi'
import { ochiqSorovim } from '@/lib/yetakchi/oz-sorov'
import { tayyorFakultetlar } from '@/lib/yetakchi/fakultet'
import { lavozim, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { ottlarRoyxati } from '@/lib/guvohnoma/ottlar'
import { malumotOl } from '@/lib/guvohnoma/tahrir-matn'
import { korinishOqi, yutuqIzohi } from '@/lib/kabinet/yutuq-turi'
import { pubHavola } from '@/lib/kabinet/ochiq'
import type { ArizaQator, KabinetMalumot, Rang } from '@/lib/kabinet/malumot'
import { telefonKorinish } from '@/lib/telefon'

import { Belgi as IlBelgi } from '@/components/ilova/Belgi'
import { Qator as IlQator } from '@/components/ilova/Qismlar'
import { yetakchiJufti, yetakchiKartasi } from '@/lib/kabinet/suhbat'

import { AlifboTanlov } from '@/components/site/AlifboTanlov'
import { TilTanlov } from '@/components/site/TilTanlov'
import { Obro, Tadbirlarim } from '@/components/tadbir/Royxat'
import { Tadbir } from '@/components/tadbir/Tadbir'
import { VAZIFA } from '@/lib/tadbir/ball'
import { tadbirOl } from '@/lib/tadbir/baza'
import { tadbirlarim, tadbirSahifa } from '@/lib/tadbir/korish'
import { ismRu, ismTaklif } from '@/lib/guvohnoma/ism-ru'

import { anketaAzosi } from '@/lib/anketa/azo'

import { AnketaBolimi } from './AnketaBolimi'
import { Belgi, type Bolim, BOLIMLAR, YUKLA } from './bolimlar'
import { IsmRu } from './IsmRu'
import { Menyu } from './Menyu'
import { Yon } from '@/components/yetakchi/Yon'
import { amaldagi } from '@/lib/guvohnoma/rahbar'
import { sessiyaEgasi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { materialYoqilgan } from '@/lib/material/yoqilgan'
import { sonlar } from '@/lib/yetakchi/suhbat'
import { rahbarligim, type Taklif, takliflarim, type TuzilmaQator } from '@/lib/tuzilma/baza'
import { TUZILMA_HOLATI } from '@/lib/tuzilma/tur'
import { tugHolati } from '@/lib/kabinet/tugilgan'
import { tugJoyMatni } from '@/lib/tug-joy'
import { Tuzilmam } from '@/components/tuzilma/Tuzilmam'
import { QrSahifa } from './QrSahifa'
import { Sozlamalar } from './Sozlamalar'
import { TugilganShakli } from './TugilganShakli'
import { Xabarlar, Yuz } from './Xabarlar'
import { Yutuqlar } from './Yutuqlar'

type P = { locale: string; b: Bolim; m: KabinetMalumot; yangi: boolean; /** “Xabarlar” ichida ochilgan suhbat */ ich: string }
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

/** Bosh bo‘lim: saytda ham, Telegram ichida ham shu bitta sahifa */
async function Umumiy({ L, m, anketa, tuzilmalar, takliflar }: { takliflar: Taklif[]; L: (h: string) => string; m: KabinetMalumot; tuzilmalar: TuzilmaQator[]; /** anketani to‘ldirish yoki yangilash kerak */ anketa: boolean }) {
  const { azo, vol } = m.amal
  const rahbar = m.amal.rahbar
  const guv = azo ?? rahbar ?? vol
  const koord = rahbar && YETAKCHI_KORADI.includes(rahbar.post) ? rahbar : null
  const b = m.bosqich
  const sanoq = Math.min(FAOL_TADBIR, b?.tadbir ?? 0)
  const qoldi = FAOL_TADBIR - sanoq
  const faolga = m.keyingi?.v === 'faol'
  const { oldinda } = await tadbirlarim(m.chat.id)
  const tadbir = oldinda.find((t) => t.holat !== 'bormaydi')
  const j = await yetakchiJufti(m.chat.id)
  const y = 'y' in j ? await yetakchiKartasi(j.y) : null
  const volMuddati = !!m.vol && guvohnomaHolati(m.vol, bugunSana()) === 'muddati'
  const egasi = azo ?? vol ?? m.azo ?? m.vol
  const tug = await tugHolati(m.chat.id)
  const rasmiy: [string, string][] = [
    ['Tug‘ilgan sanasi', nuqtali(tug?.tug.birthDate || egasi?.birthDate)],
    ['Tug‘ilgan joyi', tugJoyMatni(tug?.tug)],
    [egasi?.band === 'ishlaydi' ? 'Ish joyi' : egasi?.band ? 'O‘qish joyi' : 'O‘qish yoki ish joyi', m.joy],
    ['Koordinatorlik yo‘nalishi', koord ? koord.unit || koord.direction || koord.faculty || '' : ''],
    ['Yashash hududi', egasi?.region ?? ''],
    ['Telefon raqami', telefonKorinish(m.chat.phone)],
    ['Guvohnoma raqami', guv?.certNo ?? ''],
    [azo ? 'A’zo bo‘lgan sanasi' : 'Berilgan sanasi', guv?.certIssuedAt ? nuqtali(bugunSana(new Date(guv.certIssuedAt))) : ''],
  ]
  // hozir qilinadigan ishlar: faqat shu odamga tegishlisi chiqadi
  const ishlar = [
    ...takliflar.map((x) => <IlQator key={`tk${x.id}`} b="koordinator" t={x.name} izoh="Shakl tayyor: tekshirib, yuboring" href={L('/kabinet/tuzilmam')} />),
    ...tuzilmalar.map((x) => <IlQator key={`tz${x.id}`} b="koordinator" t={x.toliq} izoh={x.status === 'qabul' ? 'Guvohnoma, ma’lumotlar va Kengash bilan aloqa' : TUZILMA_HOLATI[x.status].t} href={L(`/kabinet/tuzilmam/t${x.id}`)} />),
    tug && (tug.sanaKerak || tug.joyKerak || tug.azolikKerak) && <IlQator key="tug" b="ariza" t={tug.sanaKerak ? 'Tug‘ilgan sana va joyingizni kiriting' : tug.joyKerak ? 'Tug‘ilgan joyingizni kiriting' : 'A’zolik guvohnomangizni oling'} izoh={tug.azolikKerak ? 'Shundan keyin a’zolik guvohnomasi beriladi' : 'Bir daqiqa vaqt oladi'} href={L('/kabinet/malumotlarim#tugilgan')} />,
    anketa && <IlQator key="n" b="ariza" t="Anketani to‘ldiring" izoh="Bosqich guvohnomasi shundan keyin beriladi" href={L('/kabinet/anketa')} />,
    rahbar?.post === 'yetakchi' && <IlQator key="y" b="yetakchi" t="Yetakchi kabineti" izoh="A’zolar, koordinatorlar va murojaatlar" href={L('/yetakchi')} />,
    !azo && !m.azoKutmoqda && !tug?.azolikKerak && <IlQator key="a" b="karta" t="A’zolik arizasini to‘ldiring" izoh="Tasdiqlangach, elektron guvohnoma olasiz" href={L('/boglanish/azo-bolish')} />,
    m.ochiq > 0 && <IlQator key="k" b="ariza" t={m.ochiq === 1 ? 'Arizangiz ko‘rib chiqilmoqda' : `${m.ochiq} ta arizangiz ko‘rib chiqilmoqda`} izoh="Natija shu yerda va botda ko‘rinadi" href={L('/kabinet/arizalarim')} />,
    guv && !guv.photo && <IlQator key="s" b="odam" t="Suratingizni qo‘shing" izoh="Guvohnomangizda surat o‘rni bo‘sh turibdi" href={L('/kabinet/malumotlarim')} />,
tadbir && <IlQator key="t" b="taqvim" t={tadbir.title} izoh={`${tadbir.kun}, soat ${tadbir.soat}. ${tadbir.joy}`} qiymat={tadbir.holat === 'boradi' ? 'Borasiz' : 'Javob bering'} href={L(`/kabinet/tadbirlar/t${tadbir.id}`)} />,
  ].filter(Boolean)
  const rol = [azo && (azo.level === 'azo' || !azo.level ? 'Ittifoq a’zosi' : `Ittifoq a’zosi, “${darajaNomi(azo.level)}” bosqichi`), koord && 'Koordinator', rahbar?.post === 'yetakchi' && 'Yoshlar yetakchisi', vol && 'Volontyor'].filter(Boolean).join('. ')
  return (
    <div className="il-b kbn-bosh-s">
      <section className="prof">
        {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
        <Link className="prof__yuz" href={L('/kabinet/malumotlarim')} aria-label="Suratim">{m.suratId ? <img src={`/api/kabinet/surat?v=${m.suratId}`} alt="" /> : [...m.ism][0]}</Link>
        <div>
          <h1>{m.ism}</h1>
          <p>{rol || 'Yoshlar ittifoqi'}</p>
          {m.joy && <p>{m.joy}</p>}
        </div>
      </section>
      {guv && (
        <Link className="gpap" href={L('/kabinet/guvohnomalarim')}>
          <span className="gpap__t">{azo ? 'A’zolik guvohnomasi' : koord ? 'Koordinator guvohnomasi' : rahbar ? 'Yetakchi guvohnomasi' : 'Volontyor guvohnomasi'}</span>
          <span className="gpap__i">
            <span>
              <b>{guv.certNo}</b>
              <small>{nuqtali(guv.certValidUntil)} gacha amal qiladi</small>
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
            <img src={`/api/guvohnoma/${guv.certToken}/old.webp?v=${encodeURIComponent(guv.updatedAt)}`} data-ru-src={`/api/guvohnoma/${guv.certToken}/old.webp?til=ru&v=${encodeURIComponent(guv.updatedAt)}`} width={1712} height={1080} alt="" />
          </span>
        </Link>
      )}
      {azo && m.keyingi && b && !b.rahbar && (
        <section className="il-k kbn-bosqich">
          <h2>{b.ruxsat ? `“${m.keyingi.t}” bosqichiga ariza ochildi` : faolga && qoldi ? `“${m.keyingi.t}” bosqichigacha ${qoldi} ta tadbir` : `Keyingi bosqich: ${m.keyingi.t}`}</h2>
          {faolga && !b.ruxsat && (
            <div className="yulduzlar" role="img" aria-label={`${FAOL_TADBIR} ta tadbirdan ${sanoq} tasi tasdiqlangan`}>
              {Array.from({ length: FAOL_TADBIR }, (_, i) => (
                <svg key={i} viewBox="0 0 100 100" width="32" height="32" className={i < sanoq ? 'on' : undefined} aria-hidden="true">
                  <path d="M50 1l14.500 13.900L84.700 15.300 85.100 35.500 99 50 85.100 64.500 84.700 84.700 64.500 85.100 50 99 35.500 85.100 15.300 84.700 14.900 64.500 1 50 14.900 35.500 15.300 15.300 35.500 14.900z" />
                </svg>
              ))}
            </div>
          )}
          <p className="il-izoh">{m.keyingi.d}</p>
          {b.ruxsat ? (
            <>
              <p className="il-izoh">Ariza {nuqtali(b.gacha)} gacha ochiq turadi.</p>
              <a className="btn btn-primary" href={L(`/guvohnoma/${azo.certToken}#bosqich`)}>Ariza topshirish</a>
            </>
          ) : (
            <p className="il-izoh">{BOSQICH_YOPIQ}</p>
          )}
        </section>
      )}
      {ishlar.length > 0 && (
        <section className="il-guruh is-keng">
          <h2>Siz uchun</h2>
          <ul className="il-l">{ishlar}</ul>
        </section>
      )}
      <nav className="kpap is-keng" aria-label="Asosiy bo‘limlar">
        <Link href={L('/kabinet/xabarlar')}><span><IlBelgi n="suhbat" />Xabarlar</span></Link>
        <Link href={L('/kabinet/tadbirlar')}><span><IlBelgi n="taqvim" />Tadbirlar{oldinda.length > 0 && <b>{oldinda.length}</b>}</span></Link>
        <Link href={L('/kabinet/yutuqlarim')}><span><IlBelgi n="yetakchi" />Yutuqlarim{m.yutuqlar.length > 0 && <b>{m.yutuqlar.length}</b>}</span></Link>
        <Link href={L('/kabinet/xabarlar/murojaat')}><span><IlBelgi n="xat" />Murojaat</span></Link>
      </nav>
      <ul className="il-l">
        {y && <IlQator t={y.ism} izoh="Yoshlar yetakchingiz" qiymat="Yozish" href={L('/kabinet/xabarlar/yetakchi')} rasm={<Yuz {...y} />} />}
        {koord && azo && <IlQator b="koordinator" t={koord.unit || koord.direction || koord.faculty || 'Koordinatorlik'} izoh={`Koordinator, ${koord.certNo}. Vakolat ${nuqtali(koord.certValidUntil)} gacha`} href={L('/kabinet/guvohnomalarim')} />}
        {guv && <IlQator b="qr" t="QR sahifam" izoh="Yutuqlaringizni havola bilan ko‘rsatasiz" href={L('/kabinet/qr-sahifam')} />}
        {!vol && !m.volKutmoqda && <IlQator b="volontyor" t={volMuddati ? 'Volontyor guvohnomamni uzaytiraman' : 'Volontyor bo‘laman'} href={L(volMuddati ? '/kabinet/xabarlar/kengash' : '/faoliyat/volontyorlik')} />}
      </ul>
      <section className="il-k il-men">
        <h2>Ma’lumotlarim</h2>
        <dl>
          {rasmiy.filter(([, v]) => v).map(([t, v]) => (
            <div key={t}>
              <dt>{t}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <Link className="kbn-kich" href={L('/kabinet/malumotlarim')}>Ma’lumotlarimni ko‘rish va tuzatish</Link>
      </section>
    </div>
  )
}

async function TadbirKor({ id, m }: { id: number; m: KabinetMalumot }) {
  const t = await tadbirSahifa(await tadbirOl(id), m.chat)
  return t ? <Tadbir t={t} /> : <section className="kbn-k"><p>Bu tadbir topilmadi yoki u boshqa yoshlar uchun.</p></section>
}

async function Malumotlarim({ L, m, yangi }: { L: (h: string) => string; m: KabinetMalumot; yangi: boolean }) {
  const tug = await tugHolati(m.chat.id)
  const a = m.azo
  const s = m.amal.azo ?? m.amal.vol ?? m.azo ?? m.vol
  const q: [string, string][] = [
    ['Familiya, ism, otasining ismi', m.ism],
    ['Tug‘ilgan sanasi', nuqtali(tug?.tug.birthDate || s?.birthDate)],
    ['Tug‘ilgan joyi', tugJoyMatni(tug?.tug)],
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
  const sorov = k ? await ochiqSorovim(k.id) : null
  const v = m.vol?.certToken && guvohnomaHolati(m.vol, bugunSana()) === 'haqiqiy' ? m.vol : null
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
      {tug && (
        <div className="gv-qosh" id="tugilgan">
          <TugilganShakli sanaKerak={tug.sanaKerak} joyKerak={tug.joyKerak} azolikKerak={tug.azolikKerak} ogoh={tug.ogoh} hudud={tug.tug.birthRegion} tuman={tug.tug.birthDistrict} ustavHref={L('/hujjatlar/normativ/ustav')} />
        </div>
      )}
      {haqiqiy ? (
        <div className="gv-qosh" id="surat">
          <MalumotTuzatish token={a.certToken!} m={{ ...malumotOl(a), email: '' }} ottlar={await ottlarRoyxati()} kabinet={yangi} />
          <SuratQoshish token={a.certToken!} bor={!!a.photo} kabinet={yangi} />
        </div>
      ) : (
        <p className="az-izoh">Ma’lumotda xato bo‘lsa, botga yozing, Kengash uni to‘g‘rilaydi.</p>
      )}
      {v && (
        <div className="gv-qosh">
          {!v.photo && <h3>Volontyor guvohnomasiga surat qo‘shish</h3>}
          <SuratQoshish token={v.certToken!} bor={!!v.photo} kabinet={yangi} tugma="Volontyor guvohnomasidagi suratni almashtirish" />
        </div>
      )}
      {m.amal.rahbar?.post === 'yetakchi' && !m.amal.rahbar.photo && m.amal.rahbar.certToken && (
        <div className="gv-qosh">
          <h3>Yetakchi guvohnomasiga surat qo‘shish</h3>
          <SuratQoshish rasmiy token={m.amal.rahbar.certToken} bor={false} kabinet={yangi} />
        </div>
      )}
      {k && (
        <div className="gv-qosh" id="koordinator">
          <h3>{`Koordinator guvohnomasi: ${toliqNom(k)}`}</h3>
          <KoordinatorTuzatish
            m={{ id: k.id, post: k.post, lastName: k.lastName, firstName: k.firstName, patronymic: k.patronymic ?? '', direction: k.direction ?? '', faculty: k.faculty ?? '', course: k.course ?? '', major: k.major ?? '' }}
            fakultetlar={k.post === 'yonalish' ? [] : await tayyorFakultetlar(k.place)}
            kutmoqda={sorov ? `To‘g‘rilash so‘rovingiz ${sorov.status === 'yetakchida' ? 'yoshlar yetakchingizda' : 'Kengashda'} ko‘rib chiqilmoqda: ${((Array.isArray(sorov.data) ? sorov.data : []) as { t: string; yangi: string }[]).map((x) => `${x.t.toLowerCase()} “${x.yangi}”`).join(', ')}.` : ''}
          />
          {!k.photo && <h3>Koordinator guvohnomasiga surat qo‘shish</h3>}
          <SuratQoshish rasmiy token={k.certToken!} bor={!!k.photo} kabinet={yangi} tugma={haqiqiy ? 'Koordinator guvohnomasidagi suratni almashtirish' : undefined} />
        </div>
      )}
      {m.suratliArizalar.map((x) => (
        <div className="gv-qosh" key={x.id}>
          <h3>Arizangizga yangi surat qo‘shish: {toliqNom(x)}</h3>
          <SuratQoshish rasmiy token={x.certToken!} bor={false} kabinet={yangi} />
        </div>
      ))}
    </section>
  )
}

function Guvohnomalarim({ L, m }: { L: (h: string) => string; m: KabinetMalumot }) {
  const l = [
    m.azo && { t: 'A’zolik guvohnomasi', x: m.azo },
    m.vol && { t: 'Volontyor guvohnomasi', x: m.vol },
    m.rahbar && { t: lavozim(m.rahbar.post).bosh, x: m.rahbar },
  ].filter((x) => !!x)
  const egasi = m.amal.azo ?? m.amal.rahbar ?? m.amal.vol
  const kirill = egasi && ismRu(egasi, m.chat.ismRu)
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
            {h !== 'bekor' && <img src={`${asos}/old.webp?v=${encodeURIComponent(x.updatedAt)}`} data-ru-src={`${asos}/old.webp?til=ru&v=${encodeURIComponent(x.updatedAt)}`} width={1712} height={1080} alt={t} loading="lazy" />}
            <h3>{t}</h3>
            <p>
              <span className="gv-nb">{x.certNo}</span> <Nishon t={HOLAT[h].t} c={h === 'haqiqiy' ? 'yashil' : 'qizil'} />
            </p>
            {h !== 'bekor' && (
              <>
                <small>Amal qilish muddati: {nuqtali(x.certValidUntil)}</small>
                {!x.photo && h === 'haqiqiy' && !('post' in x && x.post === 'yetakchi') && (
                  <div className="kbn-nlar">
                    <Link className="kbn-kich" href={L('/kabinet/malumotlarim#surat')}>
                      Suratni qo‘shish
                    </Link>
                  </div>
                )}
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
                <small>Ruscha-inglizcha ko‘rinishi</small>
                <div className="kbn-nlar">
                  {[['old.webp', 'Ko‘rish'], ['guvohnoma.pdf', 'Karta PDF'], ['guvohnoma-a4.pdf', 'A4 PDF'], ['stori.jpg', 'Stories']].map(([f, nom], i) => (
                    <a key={f} className="kbn-kich" href={`${asos}/${f}?til=ru${i ? '&yuklash' : `&v=${encodeURIComponent(m.chat.updatedAt)}`}`} {...(i ? { download: true } : { target: '_blank' })}>
                      {nom}
                    </a>
                  ))}
                </div>
              </>
            )}
          </section>
        )
      })}
      {egasi && <IsmRu ism={kirill ?? ismTaklif(egasi)} bor={!!kirill} />}
    </div>
  )
}

function Faoliyatim({ m }: { m: KabinetMalumot }) {
  return (
    <section className="kbn-k">
      <h3>
        Tasdiqlangan soatlar: {son(m.jami)}, tadbirlar: {m.soatlar.length + m.davomat.length}
      </h3>
      {m.soatlar.length || m.davomat.length ? (
        <ul className="kbn-l">
          {m.davomat.map((s) => (
            <Qator key={`d${s.id}`} d={belgi('tadbirlar')} t={s.title} s={nuqtali(s.sana)} o={<strong>{VAZIFA[s.vazifa].t}</strong>} />
          ))}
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

/** Kabinet karkasi yetakchinikidek: chapda ingichka ko‘k menyu (telefonda pastki qator), o‘ngda tanlangan bo‘lim */
export async function Kabinet({ locale, b, m, yangi, ich, nomi, children }: P & { nomi: string; children?: ReactNode }) {
  const L = (h: string) => `/${locale}${h}`
  // anketa bo‘limi faqat to‘ldirishi kerak bo‘lgan yoki to‘ldirgan a’zoda ko‘rinadi
  const anketa = await anketaAzosi(m.chat.id)
  const guv = m.amal.azo ?? m.amal.rahbar ?? m.amal.vol
  // yetakchida menyu bitta: o‘z profilida ham tashkilot bo‘limlari yonida turadi
  const y = m.amal.rahbar?.post === 'yetakchi' ? await sessiyaEgasi() : null
  const yetakchi = y && amaldagi(y) ? y : null
  const tuzilmalar = (await rahbarligim(m.chat.id)).filter((x) => x.status !== 'rad')
  const takliflar = await takliflarim(m.chat.chatId)
  return (
    <div className="yk-gr">
      {yetakchi ? <Yon asos={L('/yetakchi')} n={await sonlar(yetakchi)} muallif={false} material={await materialYoqilgan()} /> : <Menyu asos={L('/kabinet')} b={b} anketa={!!anketa} tuzilma={tuzilmalar.length + takliflar.length > 0 || !!m.chat.tuzilma} />}
      <main className="yk-oq">
        <div className="yk-bar">
          <Link href={L('')} className="yk-bar__logo" aria-label="Saytga o‘tish">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/img/logo-uz.webp" width={322} height={180} alt="" />
          </Link>
          <AlifboTanlov />
          <TilTanlov qisqa />
          <Link href={L('/kabinet/malumotlarim')} className="yk-men" prefetch={false} aria-label={m.ism}>
            <span>
              <b>{m.ism}</b>
              <small>{guv?.certNo ?? m.joy}</small>
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
            <span className="yk-rasm">{m.suratId ? <img src={`/api/kabinet/surat?v=${m.suratId}`} alt="" /> : [...m.ism][0]}</span>
          </Link>
        </div>
        <div className="yk-m kbn">
          {children}
          {b !== '' && (
            <header className="yk-bosh">
              <div className="kbn-sarl">
                {ich && (
                  <Link href={L(`/kabinet/${b}`)} className="yk-orqa" aria-label="Orqaga">
                    ←
                  </Link>
                )}
                <h1>{nomi}</h1>
              </div>
            </header>
          )}
        {b === '' && <Umumiy L={L} m={m} tuzilmalar={tuzilmalar} takliflar={takliflar} anketa={!!anketa && (!anketa.a?.toliqAt || anketa.kutmoqda || !!anketa.a.sorovAt)} />}
        {b === 'anketa' && <AnketaBolimi L={L} x={anketa} m={m} />}
        {b === 'tadbirlar' && (ich ? <TadbirKor id={Number(ich.slice(1))} m={m} /> : <Tadbirlarim L={L} chat={m.chat} />)}
        {b === 'xabarlar' && <Xabarlar L={L} m={m} ich={ich} />}
        {b === 'malumotlarim' && <Malumotlarim L={L} m={m} yangi={yangi} />}
        {b === 'guvohnomalarim' && <Guvohnomalarim L={L} m={m} />}
        {b === 'faoliyatim' && <><Obro chat={m.chat.id} /><Faoliyatim m={m} /></>}
        {b === 'yutuqlarim' && <Yutuqlar guvohnomali={!!(m.amal.azo || m.amal.vol || m.amal.rahbar)} l={m.yutuqlar.map((y) => ({ id: y.id, status: y.status, kind: y.kind, title: y.title, izoh: [yutuqIzohi(y), y.text].filter(Boolean).join('. '), fayl: !!y.file, link: y.link ?? '', qaror: y.decidedAt ? nuqtali(bugunSana(new Date(y.decidedAt))) : '', sabab: y.status === 'rad' ? (y.reason ?? '') : '' }))} yil={Number(bugunSana().slice(0, 4))} oy={bugunSana().slice(0, 7)} />}
        {b === 'tuzilmam' && <Tuzilmam L={L} chat={m.chat} ich={ich} />}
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
      </main>
    </div>
  )
}
