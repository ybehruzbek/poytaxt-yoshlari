'use client'

import { useRouter } from 'next/navigation'
import { type ReactNode, useState, useTransition } from 'react'

import { tuzilmaAriza, tuzilmaSaqla } from '@/app/(frontend)/actions/tuzilma'
import { NET_ERR, safeCall } from '@/lib/net'
import { type Azo, type Ish, ISHLAR_MAX, OYLAR, QAMROV, type Qamrov, TARKIB_MAX, TUZILMA_TURI, UCHRASHISH, UNVON, VAZIFA, YONALISH, YORDAM } from '@/lib/tuzilma/tur'

import { LogoTanlash } from './LogoTanlash'

export type TuzilmaQiymat = { id: number; name: string; kind: string; direction: string; direction2: string; scope: string; place: string; founded: number; size: number; often: string; goal: string; founder: string; history: string; headAbout: string; works: Ish[]; results: string; telegram: string; instagram: string; logo: boolean; headName: string; headPhone: string; headRole: string; headSince: number; headPublic: boolean; team: Azo[]; meet: string; meetPlace: string; join: string; gives: string; needs: string[] }

type Maydon = (x: { n: string; t: string; izoh?: string; kerak?: boolean; children: ReactNode }) => ReactNode
/** Bitta ish: nima, qachon, necha kishi va dalil havolasi. Baho shundan hisoblanadi (lib/tuzilma/faollik.ts) */
function IshQatori({ i, v, yillar, M, p }: { i: number; v?: Ish; yillar: number[]; M: Maydon; p: (n: string) => object }) {
  const [oy, setOy] = useState(v?.oy.slice(5) ?? '')
  const [y, setY] = useState(v?.oy.slice(0, 4) || String(yillar[0]))
  const kerak = !i
  return (
    <fieldset className="tz-ish">
      <legend>{i ? `${i + 1}-ish (ixtiyoriy)` : 'Oxirgi qilgan eng muhim ishi'}</legend>
      {M({ n: `work${i}`, t: 'Nima ish qilindi', kerak, children: <input {...p(`work${i}`)} maxLength={200} defaultValue={v?.t} placeholder="Universitetlararo debat turniri" /> })}
      <div className="az-row">
        {M({ n: `oy${i}`, t: 'Qachon', kerak, children: (
          <span className="tz-oy">
            <select {...p('')} aria-label="Oy" value={oy} onChange={(e) => setOy(e.target.value)}><option value="">Oy</option>{OYLAR.map((x, k) => <option key={x} value={String(k + 1).padStart(2, '0')}>{x}</option>)}</select>
            <select name="" aria-label="Yil" value={y} onChange={(e) => setY(e.target.value)}>{yillar.map((x) => <option key={x}>{x}</option>)}</select>
            <input type="hidden" name={`oy${i}`} value={oy ? `${y}-${oy}` : ''} />
          </span>
        ) })}
        {M({ n: `soni${i}`, t: 'Necha kishi qatnashdi', kerak, children: <input {...p(`soni${i}`)} type="number" inputMode="numeric" min={1} max={100000} defaultValue={v?.soni || undefined} /> })}
      </div>
      {M({ n: `link${i}`, t: 'Dalil havolasi (ixtiyoriy)', izoh: 'Shu ish haqidagi post yoki xabar.', children: <input {...p(`link${i}`)} maxLength={300} defaultValue={v?.link} placeholder="t.me/ochiqfikr/25" /> })}
    </fieldset>
  )
}

/** Tuzilma shakli: yangi ariza, tuzatish yoki (`faqatFaoliyat`) ro‘yxatdan o‘tgan tuzilma sahifasini yangilash */
export function TuzilmaShakli({ q, taklif, ottlar = [], yil, rahbar, joy = '', orqaga, faqatFaoliyat }: { q?: TuzilmaQiymat; /** taklif raqami: shakl tayyor ma’lumot bilan ochilgan, lekin bu hali yangi ariza */ taklif?: number; ottlar?: string[]; yil: number; /** a’zoning guvohnomadagi ismi; bo‘sh bo‘lsa, ismi va telefoni so‘raladi */ rahbar: string; /** rahbarning o‘z tashkiloti */ joy?: string; orqaga: string; faqatFaoliyat?: boolean }) {
  const router = useRouter()
  const [xato, setXato] = useState<Record<string, string>>({})
  const [xabar, setXabar] = useState<{ ok: boolean; message: string } | null>(null)
  const [scope, setScope] = useState<Qamrov>((q?.scope as Qamrov) ?? 'ott')
  const [ishSoni, setIshSoni] = useState(Math.max(1, q?.works.length ?? 0))
  const [tarkibSoni, setTarkibSoni] = useState(Math.max(1, q?.team.length ?? 0))
  const [pending, start] = useTransition()
  const M = ({ n, t, izoh, kerak, children }: { n: string; t: string; izoh?: string; kerak?: boolean; children: ReactNode }) => (
    <label className="az-field">
      <span>{t}{kerak && <i aria-hidden="true"> *</i>}</span>
      {children}
      {izoh && <small className="az-izoh">{izoh}</small>}
      {xato[n] && <em className="az-err" role="alert">{xato[n]}</em>}
    </label>
  )
  const p = (n: string) => ({ name: n, 'aria-invalid': !!xato[n] || undefined })
  /** Bir nechtasini tanlash mumkin bo‘lgan qator */
  const Kop = (n: string, t: string, l: readonly { v: string; t: string }[], bor: string[] = [], kerak = false) => (
    <fieldset className="tz-kop">
      <legend>{t}{kerak && <i aria-hidden="true"> *</i>}</legend>
      <div>{l.map((x, i) => <label key={x.v}><input type="checkbox" name={n} value={x.v} defaultChecked={bor.includes(x.v)} aria-invalid={(!i && !!xato[n]) || undefined} /><span>{x.t}</span></label>)}</div>
      {xato[n] && <em className="az-err" role="alert">{xato[n]}</em>}
    </fieldset>
  )
  const satr = (l: readonly string[]) => l.map((v) => ({ v, t: v }))
  const yillar = (dan: number) => Array.from({ length: yil - dan + 1 }, (_, i) => yil - i)
  return (
    <form
      method="post"
      className="az-form is-uzun tz-form"
      noValidate
      onChange={(e) => {
        // to‘ldirilgan maydon ostidagi xato darhol yo‘qoladi
        const n = (e.target as unknown as HTMLInputElement).name
        if (n && xato[n]) setXato(({ [n]: _, ...q }) => q)
        else if (!n && Object.keys(xato).some((k) => k.startsWith('oy'))) setXato((x) => Object.fromEntries(Object.entries(x).filter(([k]) => !k.startsWith('oy'))))
      }}
      onSubmit={(e) => {
        e.preventDefault()
        const f = e.currentTarget
        const fd = new FormData(f)
        start(async () => {
          const r = await safeCall(() => (faqatFaoliyat ? tuzilmaSaqla(fd) : tuzilmaAriza(fd)), { ok: false, message: NET_ERR, errors: {} } as Awaited<ReturnType<typeof tuzilmaAriza>>, fd)
          setXato(r.errors ?? {})
          setXabar(r)
          if (!r.ok) return void setTimeout(() => f.querySelector<HTMLElement>('[aria-invalid=true]')?.focus(), 50)
          if (faqatFaoliyat) return router.refresh()
          router.push(orqaga)
          router.refresh()
        })
      }}
    >
      {!!q?.id && <input type="hidden" name="id" value={q.id} />}
      {!!taklif && <input type="hidden" name="taklif" value={taklif} />}
      {!faqatFaoliyat && (
        <fieldset className="tz-qism">
          <legend>Tuzilma haqida</legend>
          {M({ n: 'name', t: 'To‘liq nomi', kerak: true, izoh: 'Guvohnomada shu nom yoziladi, masalan: “Ochiq fikr” debat klubi', children: <input {...p('name')} maxLength={120} defaultValue={q?.name} /> })}
          <div className="az-row">
            {M({ n: 'kind', t: 'Turi', kerak: true, children: <select {...p('kind')} defaultValue={q?.kind ?? ''}><option value="" disabled>Tanlang</option>{TUZILMA_TURI.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
            {M({ n: 'direction', t: 'Asosiy yo‘nalishi', kerak: true, children: <select {...p('direction')} defaultValue={q?.direction ?? ''}><option value="" disabled>Tanlang</option>{YONALISH.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
          </div>
          {M({ n: 'direction2', t: 'Ikkinchi yo‘nalishi (ixtiyoriy)', children: <select {...p('direction2')} defaultValue={q?.direction2 ?? ''}><option value="">Tanlanmagan</option>{YONALISH.filter((x) => x.v !== 'boshqa').map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
          {M({ n: 'scope', t: 'Qayerda faoliyat yuritadi', kerak: true, children: <select {...p('scope')} value={scope} onChange={(e) => setScope(e.target.value as Qamrov)}>{QAMROV.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
          {scope === 'ott' && M({ n: 'place', t: 'Oliy ta’lim tashkiloti', kerak: true, children: <select {...p('place')} defaultValue={q?.place || (ottlar.includes(joy) ? joy : '')}><option value="" disabled>Ro‘yxatdan tanlang</option>{ottlar.map((x) => <option key={x}>{x}</option>)}</select> })}
          {M({ n: 'founded', t: 'Tashkil topgan yili', kerak: true, children: <select {...p('founded')} defaultValue={q?.founded || ''}><option value="" disabled>Tanlang</option>{yillar(1990).map((x) => <option key={x}>{x}</option>)}</select> })}
        </fieldset>
      )}
      <fieldset className="tz-qism">
        <legend>Faoliyati</legend>
        {M({ n: 'goal', t: 'Maqsadi va nima bilan shug‘ullanadi', kerak: true, izoh: '2–4 ta gap. Tuzilmaning sahifasida chiqadi.', children: <textarea {...p('goal')} rows={4} maxLength={800} defaultValue={q?.goal} /> })}
        <div className="az-row">
          {M({ n: 'size', t: 'Hozir faol a’zolari soni', kerak: true, izoh: 'Ro‘yxatdagi emas, oxirgi oyda qatnashganlar.', children: <input {...p('size')} type="number" inputMode="numeric" min={1} max={20000} defaultValue={q?.size || undefined} /> })}
          {M({ n: 'often', t: 'Qanchalik tez-tez yig‘iladi', kerak: true, children: <select {...p('often')} defaultValue={q?.often ?? ''}><option value="" disabled>Tanlang</option>{UCHRASHISH.map((x) => <option key={x}>{x}</option>)}</select> })}
        </div>
        {Array.from({ length: ishSoni }, (_, i) => <IshQatori key={i} i={i} v={q?.works[i]} yillar={yillar(Math.max(1990, yil - 9))} M={M} p={p} />)}
        {ishSoni < ISHLAR_MAX && <button type="button" className="yk-t is-oq is-kich" onClick={() => setIshSoni(ishSoni + 1)}>Yana bir ish qo‘shish</button>}
        {M({ n: 'results', t: 'Yutuqlari (ixtiyoriy)', izoh: 'Har birini yangi qatordan yozing, masalan: “Shahar debat ligasi, 2-o‘rin, 2026-yil”.', children: <textarea {...p('results')} rows={3} maxLength={800} defaultValue={q?.results} /> })}
        {M({ n: 'history', t: 'Qanday boshlangan (ixtiyoriy)', izoh: 'Tuzilma qachon, nima sababdan tashkil topgani va bosib o‘tgan yo‘li.', children: <textarea {...p('history')} rows={4} maxLength={1500} defaultValue={q?.history} /> })}
        {M({ n: 'founder', t: 'Kim asos solgan (ixtiyoriy)', children: <input {...p('founder')} maxLength={160} defaultValue={q?.founder} /> })}
        <div className="az-row">
          {M({ n: 'telegram', t: 'Telegram (ixtiyoriy)', children: <input {...p('telegram')} maxLength={80} defaultValue={q?.telegram} placeholder="@nomi" /> })}
          {M({ n: 'instagram', t: 'Instagram (ixtiyoriy)', children: <input {...p('instagram')} maxLength={80} defaultValue={q?.instagram} placeholder="@nomi" /> })}
        </div>
        <LogoTanlash hozir={q?.logo ? `/api/tuzilma/logo/${q.id}` : undefined} xato={xato.logo} />
      </fieldset>
      <fieldset className="tz-qism">
        <legend>Qo‘shilmoqchi bo‘lganlar uchun</legend>
        <div className="az-row">
          {M({ n: 'meet', t: 'Mashg‘ulot kuni va vaqti (ixtiyoriy)', children: <input {...p('meet')} maxLength={120} defaultValue={q?.meet} placeholder="Juma, 16:00" /> })}
          {M({ n: 'meetPlace', t: 'Mashg‘ulot joyi (ixtiyoriy)', children: <input {...p('meetPlace')} maxLength={160} defaultValue={q?.meetPlace} placeholder="Bosh bino, 214-xona" /> })}
        </div>
        {M({ n: 'join', t: 'Qanday qo‘shilish mumkin (ixtiyoriy)', children: <textarea {...p('join')} rows={2} maxLength={500} defaultValue={q?.join} placeholder="Telegram guruhimizga yozing va birinchi mashg‘ulotga keling." /> })}
        {M({ n: 'gives', t: 'Qatnashganlar nimaga ega bo‘ladi (ixtiyoriy)', izoh: 'Har birini yangi qatordan yozing, masalan: “Notiqlik ko‘nikmasi”.', children: <textarea {...p('gives')} rows={3} maxLength={600} defaultValue={q?.gives} /> })}
      </fieldset>
      {!faqatFaoliyat && (
        <fieldset className="tz-qism">
          <legend>Rahbari</legend>
          {rahbar ? (
            <p><b data-asl="">{rahbar}</b><br />Ism, telefon va surat shaxsiy kabinetingizdan olinadi.</p>
          ) : (
            <div className="az-row">
              {M({ n: 'headName', t: 'Familiyangiz, ismingiz, otangizning ismi', kerak: true, children: <input {...p('headName')} maxLength={120} autoComplete="name" defaultValue={q?.headName} /> })}
              {M({ n: 'headPhone', t: 'Telefon raqamingiz', kerak: true, izoh: 'Saytda ko‘rinmaydi.', children: <input {...p('headPhone')} type="tel" autoComplete="tel" maxLength={24} defaultValue={q?.headPhone} placeholder="+998 90 123 45 67" /> })}
            </div>
          )}
          <div className="az-row">
            {M({ n: 'headRole', t: 'Tuzilmada qanday atalasiz', kerak: true, izoh: 'Rahbar, prezident, rais: o‘zingizda qanday bo‘lsa, shunday yozing.', children: <input {...p('headRole')} maxLength={80} list="tz-unvon" defaultValue={q?.headRole ?? ''} /> })}
            {M({ n: 'headSince', t: 'Qaysi yildan beri', kerak: true, children: <select {...p('headSince')} defaultValue={q?.headSince || ''}><option value="" disabled>Yilni tanlang</option>{yillar(2000).map((x) => <option key={x}>{x}</option>)}</select> })}
          </div>
          <datalist id="tz-unvon">{UNVON.map((x) => <option key={x} value={x} />)}</datalist>
          {Kop('needs', 'Kengashdan qanday yordam kerak (ixtiyoriy)', satr(YORDAM), q?.needs)}
        </fieldset>
      )}
      <fieldset className="tz-qism">
        <legend>Boshqaruv tarkibi</legend>
        <p>Siz bilan birga tuzilmani yuritadigan kishilar: o‘rinbosar, koordinatorlar, kotib va boshqalar. Kamida bir kishini yozing. Telefonini faqat yoshlar yetakchisi va Kengash ko‘radi.</p>
        {Array.from({ length: tarkibSoni }, (_, i) => {
          const v = q?.team[i]
          return (
            <fieldset key={i} className="tz-ish">
              <legend>{`${i + 1}-kishi`}</legend>
              {M({ n: `an${i}`, t: 'Familiyasi va ismi', kerak: !i, children: <input {...p(`an${i}`)} maxLength={120} defaultValue={v?.n} /> })}
              <div className="az-row">
                {M({ n: `av${i}`, t: 'Vazifasi', kerak: !i, children: <input {...p(`av${i}`)} maxLength={80} list="tz-vazifa" defaultValue={v?.v} placeholder="O‘rinbosar" /> })}
                {M({ n: `at${i}`, t: i ? 'Telefoni (ixtiyoriy)' : 'Telefoni', kerak: !i, children: <input {...p(`at${i}`)} type="tel" maxLength={24} defaultValue={v?.t} placeholder="+998 90 123 45 67" /> })}
              </div>
              <label className="az-check"><input type="checkbox" name={`ao${i}`} defaultChecked={v?.och} /><span>Ismi va vazifasi saytda ko‘rinsin, o‘zi bunga rozi.</span></label>
            </fieldset>
          )
        })}
        <datalist id="tz-vazifa">{VAZIFA.map((x) => <option key={x} value={x} />)}</datalist>
        {tarkibSoni < TARKIB_MAX && <button type="button" className="yk-t is-oq is-kich" onClick={() => setTarkibSoni(tarkibSoni + 1)}>Yana bir kishi qo‘shish</button>}
      </fieldset>
      {M({ n: 'headAbout', t: 'Rahbar o‘zi haqida (ixtiyoriy)', izoh: 'Qayerda o‘qiysiz, nima bilan shug‘ullanasiz, tuzilmaga qanday kelgansiz.', children: <textarea {...p('headAbout')} rows={3} maxLength={600} defaultValue={q?.headAbout} /> })}
      <label className="az-check"><input type="checkbox" name="headPublic" defaultChecked={q?.headPublic} /><span>Rahbar sifatida ismim, suratim va o‘zim haqimdagi ma’lumot tuzilma sahifasida ko‘rinsin (ixtiyoriy).</span></label>
      {!faqatFaoliyat && (
        <>
          <label className="az-check"><input type="checkbox" name="togri" aria-invalid={!!xato.togri || undefined} /><span>Men shu tuzilmaning rahbariman va ma’lumotlar to‘g‘ri.</span></label>
          {xato.togri && <em className="az-err" role="alert">{xato.togri}</em>}
          <label className="az-check"><input type="checkbox" name="consent" aria-invalid={!!xato.consent || undefined} /><span>Shaxsiy ma’lumotlarim ro‘yxatdan o‘tkazish uchun ishlatilishiga roziman.</span></label>
          {xato.consent && <em className="az-err" role="alert">{xato.consent}</em>}
        </>
      )}
      {xabar && <p className={xabar.ok ? 'az-korinish' : 'az-msg'} role={xabar.ok ? 'status' : 'alert'}>{xabar.message}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Yuborilmoqda…' : faqatFaoliyat ? 'Saqlash' : q?.id ? 'Qayta yuborish' : 'Arizani yuborish'}</button>
    </form>
  )
}
