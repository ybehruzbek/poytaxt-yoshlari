'use client'

import { buYil } from '@/lib/guvohnoma/muddat'
import { SanaUch } from '@/components/site/SanaUch'
import { useRouter } from 'next/navigation'
import { type FormEvent, type ReactNode, useState, useTransition } from 'react'

import { arizaJoyiSaqla, azoSaqla, koordinatorChiqar, koordinatorSaqla, ottSora, ozimSaqla, sahifaSaqla, sahifaSora } from '@/app/(yetakchi)/amallar'
import { muallifQil } from '@/app/(yetakchi)/material-amallar'
import { SuratTanla } from '@/components/surat/SuratTanla'
import { FAKULTET_MAX } from '@/lib/guvohnoma/lavozim'
import { NET_ERR, safeCall } from '@/lib/net'
import { JINS } from '@/lib/shaxs'
import type { SaytMalumot } from '@/lib/yetakchi/malumot'

type X = { ok: boolean; message: string; k?: string }
function useAmal() {
  const router = useRouter()
  const [x, setX] = useState<X | null>(null)
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<X>, keyin?: () => void, fd?: FormData) =>
    start(async () => {
      const r = await safeCall(f, { ok: false, message: NET_ERR } as X, fd)
      setX(r)
      if (!r.ok) return
      keyin?.()
      router.refresh()
    })
  return { x, pending, bajar, xabar: x && <p className={x.ok ? 'yk-ok' : 'yk-xato'} role={x.ok ? 'status' : 'alert'}>{x.message}</p> }
}
const yubor = (f: (fd: FormData) => void) => (e: FormEvent<HTMLFormElement>) => (e.preventDefault(), f(new FormData(e.currentTarget)))

const M = ({ t, children, keng, izoh }: { t: string; children: ReactNode; keng?: boolean; izoh?: string }) => (
  <label className={keng ? 'is-keng' : undefined}>
    <span>{t}</span>
    {children}
    {izoh && <small>{izoh}</small>}
  </label>
)

/** Saytdagi sahifa ma’lumoti: saqlansa, darhol yangilanadi */
export function SahifaForma({ m }: { m: SaytMalumot }) {
  const { x, pending, bajar, xabar } = useAmal()
  const [yutuq, setYutuq] = useState(() => (m.achievements.length ? m.achievements : ['']))
  const xk = (k: string) => (x && !x.ok && x.k === k ? true : undefined)
  const bitta = (k: Exclude<keyof SaytMalumot, 'achievements' | 'about'>, t: string, o: { max?: number; ph?: string; type?: string; izoh?: string } = {}) => (
    <M t={t} izoh={o.izoh}>
      <input name={k} defaultValue={m[k]} maxLength={o.max ?? 160} placeholder={o.ph} type={o.type ?? 'text'} aria-invalid={xk(k)} />
    </M>
  )
  return (
    <form className="yk-f yk-ikki" method="post" onSubmit={yubor((fd) => bajar(() => sahifaSaqla({ ...Object.fromEntries(fd), achievements: yutuq })))}>
      {bitta('role', 'O‘qish yoki ish joyi', { ph: '2-kurs magistranti' })}
      {bitta('spec', 'Mutaxassisligi')}
      {bitta('phone', 'Telefon', { max: 32, type: 'tel', ph: '+998 90 123 45 67', izoh: 'Saytda hammaga ko‘rinadi. Shaxsiy raqamingizni yozmasangiz ham bo‘ladi.' })}
      {bitta('email', 'Elektron pochta', { type: 'email' })}
      {bitta('telegram', 'Telegram', { ph: '@nomingiz', max: 200 })}
      {bitta('instagram', 'Instagram', { ph: '@nomingiz', max: 200 })}
      {bitta('facebook', 'Facebook', { max: 200 })}
      {bitta('reception', 'Qabul kunlari', { max: 120, ph: 'Seshanba, 14:00–16:00' })}
      <M t="Faoliyatingiz haqida" keng>
        <textarea name="about" rows={5} maxLength={1500} defaultValue={m.about} aria-invalid={xk('about')} />
      </M>
      <fieldset className="is-keng">
        <legend>Yutuqlaringiz</legend>
        {yutuq.map((v, i) => (
          <div key={i} className="yk-qator">
            <input value={v} maxLength={200} aria-label={`${i + 1}-yutuq`} onChange={(e) => setYutuq(yutuq.map((w, j) => (j === i ? e.target.value : w)))} />
            <button type="button" className="yk-t is-oq is-kich" onClick={() => setYutuq(yutuq.filter((_, j) => j !== i))}>Olib tashlash</button>
          </div>
        ))}
        {yutuq.length < 12 && <button type="button" className="yk-hav" onClick={() => setYutuq([...yutuq, ''])}>Yutuq qo‘shish</button>}
      </fieldset>
      <div className="is-keng yk-oxir">
        <button type="submit" className="yk-t" disabled={pending}>{pending ? 'Saqlanmoqda…' : 'Saqlash'}</button>
        {xabar}
      </div>
    </form>
  )
}

export function BiriktirishSorovi({ kutmoqda }: { kutmoqda: boolean }) {
  const { pending, bajar, xabar } = useAmal()
  if (kutmoqda) return <p className="yk-kut">So‘rovingiz Kengashda ko‘rib chiqilmoqda.</p>
  return (
    <div className="yk-oxir">
      <button type="button" className="yk-t" disabled={pending} onClick={() => bajar(sahifaSora)}>Sahifani menga biriktirish</button>
      {xabar}
    </div>
  )
}

const Ism = ({ f, i, o }: { f: string; i: string; o: string }) => (
  <>
    <M t="Familiyasi"><input name="familiya" defaultValue={f} placeholder="Masalan: Aliyev" maxLength={50} required /></M>
    <M t="Ismi"><input name="ism" defaultValue={i} placeholder="Masalan: Vali" maxLength={50} required /></M>
    <M t="Otasining ismi"><input name="ota" defaultValue={o} placeholder="Masalan: Anvar o‘g‘li" maxLength={60} /></M>
  </>
)

type Kurslar = { t: string; l: string[] }[]
const Kurs = ({ joriy, kurslar }: { joriy: string; kurslar: Kurslar }) => (
  <M t="Kursi">
    <select name="kurs" defaultValue={joriy}>
      <option value="">Ko‘rsatilmagan</option>
      {joriy && !kurslar.some((g) => g.l.includes(joriy)) && <option>{joriy}</option>}
      {kurslar.map((g) => <optgroup key={g.t} label={g.t}>{g.l.map((x) => <option key={x}>{x}</option>)}</optgroup>)}
    </select>
  </M>
)
const Jins = ({ joriy }: { joriy: string }) => (
  <M t="Jinsi">
    <select name="jins" defaultValue={joriy}>
      {!joriy && <option value="">Ko‘rsatilmagan</option>}
      {JINS.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}
    </select>
  </M>
)
const Surat = () => (
  <div className="is-keng yk-surat-m">
    <span>Guvohnomadagi surat</span>
    <SuratTanla name="surat" tugma="yk-t is-oq is-kich" />
    <small>O‘zgartirmasangiz, hozirgisi qoladi. Oq fonda, yuzi aniq ko‘ringan surat.</small>
  </div>
)
const Oxir = ({ pending, xabar, t = 'Saqlash' }: { pending: boolean; xabar: ReactNode; t?: string }) => (
  <div className="is-keng yk-oxir">
    <button type="submit" className="yk-t" disabled={pending}>{pending ? 'Bajarilmoqda…' : t}</button>
    {xabar}
  </div>
)

/** Yetakchining guvohnomasidagi o‘z ma’lumoti: darhol yangilanadi */
export function OzimForma({ m, kurslar }: { m: { f: string; i: string; o: string; jins: string; kurs: string; talim: string; sana: string }; kurslar: Kurslar }) {
  const { pending, bajar, xabar } = useAmal()
  return (
    <form className="yk-f yk-ikki" method="post" onSubmit={yubor((fd) => bajar(() => ozimSaqla(fd), undefined, fd))}>
      <Ism f={m.f} i={m.i} o={m.o} />
      <Jins joriy={m.jins} />
      <Kurs joriy={m.kurs} kurslar={kurslar} />
      <M t="Ta’lim yo‘nalishi"><input name="talim" defaultValue={m.talim} maxLength={100} /></M>
      <M t="Saylangan sana" izoh="Avvalgi muddatlarda ham yetakchi bo‘lgan bo‘lsangiz, birinchi marta saylangan sanangizni ko‘rsating."><SanaUch name="saylangan" qiymat={m.sana} required yillar={[2017, buYil()]} /></M>
      <Surat />
      <Oxir pending={pending} xabar={xabar} />
    </form>
  )
}

/** Boshqa OTTga o‘tish: Kengash tasdig‘i bilan */
export function OttForma({ ott, ottlar }: { ott: string; ottlar: string[] }) {
  const { pending, bajar, xabar } = useAmal()
  return (
    <form className="yk-f yk-ikki" method="post" onSubmit={yubor((fd) => bajar(() => ottSora(fd)))}>
      <M t="Oliy ta’lim tashkiloti">
        <select name="ott" defaultValue={ott}>{[...new Set([ott, ...ottlar])].map((x) => <option key={x}>{x}</option>)}</select>
      </M>
      <M t="Izoh (ixtiyoriy)" keng><textarea name="izoh" rows={2} maxLength={500} placeholder="Nima sababdan o‘zgarganini yozing" /></M>
      <Oxir pending={pending} xabar={xabar} t="Tasdiqqa yuborish" />
    </form>
  )
}

export type AzoT = { id: number; korilgan: string; f: string; i: string; o: string; jins: string; tugilgan: string; fuqarolik: string }
/** A’zoning guvohnomasidagi ma’lumot: raqami, bosqichi va o‘qish joyi o‘zgarmaydi */
export function AzoForma({ m, fuqaroliklar }: { m: AzoT; fuqaroliklar: readonly { v: string; t: string }[] }) {
  const { pending, bajar, xabar } = useAmal()
  return (
    <form className="yk-f yk-ikki" method="post" onSubmit={yubor((fd) => bajar(() => azoSaqla(m.id, m.korilgan, fd), undefined, fd))}>
      <Ism f={m.f} i={m.i} o={m.o} />
      <Jins joriy={m.jins} />
      <M t="Tug‘ilgan sanasi"><SanaUch name="tugilgan" qiymat={m.tugilgan} required yillar={[buYil() - 60, buYil() - 13]} /></M>
      <M t="Fuqaroligi">
        <select name="fuqarolik" defaultValue={m.fuqarolik} required>
          {!m.fuqarolik && <option value="">Tanlang</option>}
          {fuqaroliklar.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}
        </select>
      </M>
      <Surat />
      <p className="is-keng yk-izoh">Saqlansa, darhol kuchga kiradi: a’zoga nima o‘zgargani va yangilangan guvohnomasi botda yuboriladi. Raqami o‘zgarmaydi.</p>
      <Oxir pending={pending} xabar={xabar} />
    </form>
  )
}

export type KoordinatorT = { id: number; ott: string; jins: string; saylangan: string; ism: string; familiya: string; ismi: string; otasi: string; tur: string; post: string; nom: string; yonalish: string; fakultet: string; kurs: string; talim: string; raqam: string; sana: string; surat: boolean; saytda: boolean; yoziladi: boolean; muallif: boolean; kutmoqda: string }
/** Fakultetni ro‘yxatdan tanlash (boshqa fakultetga biriktirish) yoki nomini tuzatib yozish */
function Fakultet({ joriy, l }: { joriy: string; l: string[] }) {
  const [yoz, setYoz] = useState(!joriy && !l.length)
  return (
    <div className="is-keng">
      <M t="Fakulteti">
        {yoz ? (
          <input name="fakultet" defaultValue={joriy} maxLength={FAKULTET_MAX} required />
        ) : (
          <select name="fakultet" defaultValue={joriy} required>{!joriy && <option value="">Tanlang</option>}{[...new Set([joriy, ...l])].filter(Boolean).map((x) => <option key={x}>{x}</option>)}</select>
        )}
      </M>
      {yoz && l.length > 0 && <label className="yk-belgi"><input type="checkbox" name="fakultetAniq" /> Bu ro‘yxatda yo‘q, boshqa fakultet</label>}
      <button type="button" className="yk-hav" onClick={() => setYoz(!yoz)}>{yoz ? 'Ro‘yxatdan tanlash' : 'Yangi fakultet nomini yozish'}</button>
    </div>
  )
}

/** Yo‘nalishni ro‘yxatdan tanlash yoki OTT ixtisosligidan kelib chiqib yangisini yozish */
function Yonalish({ joriy, l }: { joriy: string; l: readonly string[] }) {
  const [yoz, setYoz] = useState(false)
  return (
    <div className="is-keng">
      <M t="Yo‘nalishi" izoh={yoz ? '“Yo‘nalishi” va “koordinatori” so‘zlarisiz yozing.' : undefined}>
        {yoz ? (
          <input name="yonalish" defaultValue={joriy} maxLength={FAKULTET_MAX} required />
        ) : (
          <select name="yonalish" defaultValue={joriy} required>{!joriy && <option value="">Tanlang</option>}{[...new Set([joriy, ...l])].filter(Boolean).map((x) => <option key={x}>{x}</option>)}</select>
        )}
      </M>
      <button type="button" className="yk-hav" onClick={() => setYoz(!yoz)}>{yoz ? 'Ro‘yxatdan tanlash' : 'Nomini tuzatish yoki yangisini yozish'}</button>
    </div>
  )
}

export type JoyT = { post: string; ott: string; yonalish: string; fakultet: string }
export type JoyRoyxat = { yonalishlar: readonly string[]; fakultetlar: string[] }
/** Darajasi (universitet yoki fakultet), yo‘nalishi va fakulteti: tanlangan turga kerakli maydonlargina chiqadi */
function Joy({ j, yonalishlar, fakultetlar }: { j: JoyT } & JoyRoyxat) {
  const [post, setPost] = useState(j.post)
  return (
    <>
      <div className="is-keng">
        <M t="Darajasi va faoliyat turi" izoh={post === 'yonalish' ? 'Butun oliy ta’lim tashkiloti bo‘yicha shu yo‘nalishga mas’ul, yoshlar kengashi a’zosi.' : post === 'fakultet' ? 'Bitta fakultetdagi barcha ishlarga mas’ul.' : 'Faqat bitta fakultetda shu yo‘nalishga mas’ul.'}>
          <select name="tur" value={post} onChange={(e) => setPost(e.target.value)}>
            <option value="yonalish">{`${j.ott} darajasi: yo‘nalish koordinatori`}</option>
            <option value="fakultet">Fakultet darajasi: bosh koordinator</option>
            <option value="fakyonalish">Fakultet darajasi: yo‘nalish koordinatori</option>
          </select>
        </M>
      </div>
      {post !== 'fakultet' && <Yonalish joriy={j.yonalish} l={yonalishlar} />}
      {post !== 'yonalish' && <Fakultet joriy={j.fakultet} l={fakultetlar} />}
    </>
  )
}

/** Guvohnoma berilmagan ariza: darajasini aniqlashtirish. Tasdiqlashdan oldin ham, Kengashga o‘tgandan keyin ham ochiq */
export function ArizaJoyi({ id, j, l, ochildi }: { id: number; j: JoyT; l: JoyRoyxat; ochildi?: (x: boolean) => void }) {
  const { pending, bajar, xabar } = useAmal()
  const [o, ochiq] = useState(false)
  const setO = (x: boolean) => (ochiq(x), ochildi?.(x))
  return (
    <div className="yk-joy">
      {!o && <button type="button" className="yk-t is-oq is-kich" onClick={() => setO(true)}>Darajasini o‘zgartirish</button>}
      {o && (
        <form className="yk-f yk-ikki" method="post" onSubmit={yubor((fd) => bajar(() => arizaJoyiSaqla(id, fd), () => setO(false)))}>
          <Joy j={j} {...l} />
          <div className="is-keng yk-oxir">
            <button type="submit" className="yk-t is-kich" disabled={pending}>{pending ? 'Saqlanmoqda…' : 'Saqlash'}</button>
            <button type="button" className="yk-t is-oq is-kich" onClick={() => setO(false)}>Bekor qilish</button>
          </div>
        </form>
      )}
      {xabar}
    </div>
  )
}

/** Koordinator kartasi: tahrirlash va tarkibdan chiqarish so‘rovi */
export function KoordinatorTahrir({ k, yonalishlar, fakultetlar, kurslar }: { k: KoordinatorT; yonalishlar: readonly string[]; fakultetlar: string[]; kurslar: { t: string; l: string[] }[] }) {
  const { pending, bajar, xabar } = useAmal()
  const [o, setO] = useState<'' | 'tahrir' | 'chiqar'>('')
  const [sabab, setSabab] = useState('')
  return (
    <article className="yk-k yk-koord">
      <div className="yk-koord-b">
        <span className="yk-foto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {k.surat && <img src={`/api/yetakchi/koordinator/${k.id}`} alt="" loading="lazy" />}
        </span>
        <div>
          <small><span>{k.nom}</span>{k.post !== 'yonalish' && k.fakultet && <>, <span>{k.fakultet}</span></>}</small>
          <h3>{k.ism}</h3>
          <p>{[k.kurs, k.talim].filter(Boolean).join(', ') || k.tur}</p>
          <p>{`${k.post === 'yonalish' ? k.ott : 'Fakultet'} darajasi`}</p>
          <p>Guvohnoma: {k.raqam}</p>
          {!k.saytda && <p>Saytda ko‘rsatishga rozilik bermagan</p>}
          {k.muallif && <span className="yk-n yashil">Material tayyorlaydi</span>}
          {k.kutmoqda && <span className="yk-n sariq">{k.kutmoqda}</span>}
        </div>
      </div>
      {!o && (
        <div className="yk-tugmalar">
          <button type="button" className="yk-t is-kich" onClick={() => setO('tahrir')}>Tahrirlash</button>
          {k.yoziladi && <button type="button" className="yk-t is-oq is-kich" disabled={pending} onClick={() => bajar(() => muallifQil(k.id, !k.muallif))}>{k.muallif ? 'Mualliflikdan olish' : 'Muallif qilish'}</button>}
          {!k.kutmoqda && <button type="button" className="yk-t is-oq is-kich" onClick={() => setO('chiqar')}>Tarkibdan chiqarish</button>}
        </div>
      )}
      {o === 'tahrir' && (
        <form className="yk-f yk-ikki" method="post" onSubmit={yubor((fd) => bajar(() => koordinatorSaqla(k.id, fd), () => setO(''), fd))}>
          <Kurs joriy={k.kurs} kurslar={kurslar} />
          <M t="Ta’lim yo‘nalishi"><input name="talim" defaultValue={k.talim} maxLength={100} /></M>
          <Ism f={k.familiya} i={k.ismi} o={k.otasi} />
          <Joy j={{ post: k.post, ott: k.ott, yonalish: k.yonalish, fakultet: k.fakultet }} yonalishlar={yonalishlar} fakultetlar={fakultetlar} />
          <Jins joriy={k.jins} />
          <M t="Saylangan sana" izoh="Amal qilish muddati shu sanadan qayta hisoblanadi."><SanaUch name="saylangan" qiymat={k.saylangan} required yillar={[2017, buYil()]} /></M>
          <Surat />
          <p className="is-keng yk-izoh">Ism va familiyada faqat imlo xatosi tuzatiladi. Saqlansa, darhol kuchga kiradi. Guvohnomadagi ma’lumot o‘zgarsa, shu raqam (<span style={{ whiteSpace: 'nowrap' }}>{k.raqam}</span>) bilan yangi guvohnoma shakllanadi va koordinatorning Telegramiga o‘zi boradi. Faoliyat turi o‘zgarsa, guvohnoma raqami ham yangilanadi.</p>
          <div className="is-keng yk-oxir">
            <button type="submit" className="yk-t" disabled={pending}>{pending ? 'Saqlanmoqda…' : 'Saqlash'}</button>
            <button type="button" className="yk-t is-oq" onClick={() => setO('')}>Bekor qilish</button>
          </div>
        </form>
      )}
      {o === 'chiqar' && (
        <div className="yk-f">
          <label htmlFor={`s${k.id}`}>Sababi</label>
          <textarea id={`s${k.id}`} rows={2} maxLength={500} value={sabab} onChange={(e) => setSabab(e.target.value)} />
          <small>Kengash tasdiqlagach, guvohnomasi bekor qilinadi va o‘ziga xabar boradi.</small>
          <div className="yk-oxir">
            <button type="button" className="yk-t is-kich" disabled={pending} onClick={() => bajar(() => koordinatorChiqar(k.id, sabab), () => setO(''))}>So‘rov yuborish</button>
            <button type="button" className="yk-t is-oq is-kich" onClick={() => setO('')}>Bekor qilish</button>
          </div>
        </div>
      )}
      {xabar}
    </article>
  )
}

export function Nusxa({ matn, t }: { matn: string; t: string }) {
  const [ok, setOk] = useState(false)
  return <button type="button" className="yk-t" onClick={() => navigator.clipboard.writeText(matn).then(() => setOk(true), () => setOk(false))}>{ok ? 'Havola nusxalandi' : t}</button>
}
