'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { tuzilmaAriza, tuzilmaSaqla } from '@/app/(frontend)/actions/tuzilma'
import { ISHLAR_MAX, RASMIY, TARKIB_MAX, TUZILMA_TURI, UCHRASHISH, UNVON, VAZIFA, YONALISH, YORDAM } from '@/lib/tuzilma/tur'

import { SanaField } from '@/components/azolik/Client'
import { TugJoyMaydoni } from '@/components/azolik/TugJoyMaydoni'

import { OyTanlash, type TuzilmaQiymat, useQadamlar, yillar } from './forma'
import { LogoTanlash } from './LogoTanlash'

const QADAM = ['Tuzilma', 'Faoliyati', 'Tadbirlari', 'Mas’ullar', 'Aloqa va yordam'] as const
const HAFTA = 7 * 86_400_000
// ism, telefon va ochiq aytilmaydigan javoblar qurilmada saqlanmaydi: umumiy kompyuterda boshqa odam ko‘rib qolmasin
const SHAXSIY = /^(head\w*|birth\w*|problem|a[nvto]\d|taklif|id|togri)$/

type P = { q: TuzilmaQiymat; /** taklif raqami: shakl tayyor ma’lumot bilan ochilgan, lekin bu hali yangi ariza */ taklif?: number; ottlar?: string[]; yil: number; /** a’zoning guvohnomadagi ismi; bo‘sh bo‘lsa, ismi va telefoni so‘raladi */ rahbar: string; /** rahbarning o‘z tashkiloti */ joy?: string; orqaga?: string; /** ro‘yxatdan o‘tgan tuzilma ma’lumotini yangilash: guvohnomada yozilgan savollar chiqmaydi */ yangilash?: boolean; /** yozilgani shu kalit bilan qurilmada saqlanadi: boshqa odam kirsa ko‘rmaydi */ kalit?: string }

/** Yozib bo‘linmagan javoblar qurilmada bir hafta turadi, yuborilganda yoki kabinetdan chiqilganda o‘chadi */
const oqi = (k: string): Record<string, string[]> | null => {
  try {
    const x = JSON.parse(localStorage.getItem(k) ?? 'null') as { v: number; m: Record<string, string[]> } | null
    if (x && Date.now() - x.v < HAFTA) return x.m
    localStorage.removeItem(k)
    return null
  } catch {
    return null
  }
}
function qosh(q: TuzilmaQiymat, m: Record<string, string[]>): TuzilmaQiymat {
  const s = (n: string, e = '') => m[n]?.[0] ?? e
  const r = { ...q } as Record<string, unknown>
  for (const [k, v] of Object.entries(q)) if (k in m && typeof v !== 'object' && typeof v !== 'boolean' && k !== 'id') r[k] = typeof v === 'number' ? Number(s(k)) || 0 : s(k)
  const nechta = (b: string) => Object.keys(m).filter((k) => new RegExp(`^${b}\\d$`).test(k)).length
  return {
    ...(r as TuzilmaQiymat),
    scope: ['shahar', 'otlararo'].includes(s('place')) ? s('place') : 'ott',
    needs: m.needs ?? [],
    works: Array.from({ length: nechta('work') }, (_, i) => ({ t: s(`work${i}`), oy: s(`oy${i}`), soni: Number(s(`soni${i}`)) || 0, link: s(`link${i}`) })),
  }
}

/** Tuzilma savolnomasi: 5 qadam, har birida bitta mavzu. Ariza ham, ro‘yxatdan o‘tgandan keyingi yangilash ham shu */
export function Savolnoma(x: P) {
  const [k, setK] = useState<{ n: number; q: TuzilmaQiymat }>({ n: 0, q: x.q })
  const kalit = x.kalit && !x.q.id ? `tuzilma-${x.kalit}-${x.taklif ?? 0}` : ''
  useEffect(() => {
    if (!kalit) return
    const m = oqi(kalit)
    const t = m && setTimeout(() => setK({ n: 1, q: qosh(x.q, m) }), 0)
    return () => void (t && clearTimeout(t))
    // faqat ochilganda bir marta o‘qiladi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kalit])
  return <Shakl key={k.n} {...x} q={k.q} saqlovchi={kalit} davomi={k.n > 0} />
}

function Shakl({ q, taklif, ottlar = [], yil, rahbar, joy = '', orqaga = '', yangilash, saqlovchi, davomi }: P & { saqlovchi: string; davomi: boolean }) {
  const router = useRouter()
  const tugadi = () => {
    if (yangilash) return router.refresh()
    try {
      if (saqlovchi) localStorage.removeItem(saqlovchi)
    } catch {}
    router.push(orqaga)
    router.refresh()
  }
  const yozib = (f: HTMLFormElement) => {
    if (!saqlovchi) return
    const m: Record<string, string[]> = {}
    for (const [n, v] of new FormData(f)) if (typeof v === 'string' && n && !SHAXSIY.test(n)) (m[n] ??= []).push(v)
    try {
      localStorage.setItem(saqlovchi, JSON.stringify({ v: Date.now(), m }))
    } catch {}
  }
  const { xato, M, p, forma, Pastki, qadam, ot } = useQadamlar(QADAM.length, yangilash ? tuzilmaSaqla : tuzilmaAriza, tugadi, yozib)
  const [ishSoni, setIshSoni] = useState(Math.max(1, q.works.length))
  const [tarkibSoni, setTarkibSoni] = useState(Math.max(1, q.team.length))
  const bolim = (k: number) => ({ className: 'tz-qism', 'data-qadam': k, hidden: qadam !== k, 'aria-label': QADAM[k] })
  return (
    <form {...forma}>
      {!!q.id && <input type="hidden" name="id" value={q.id} />}
      {!!taklif && <input type="hidden" name="taklif" value={taklif} />}
      <div className="tz-yul">
        <ol aria-label="Savolnoma qadamlari">
          {QADAM.map((t, i) => (
            <li key={t} aria-current={i === qadam ? 'step' : undefined} data-otdi={i < qadam || undefined}>
              {i < qadam || yangilash ? <button type="button" onClick={() => ot(i)} aria-label={t}>{i + 1}</button> : <span>{i + 1}</span>}
            </li>
          ))}
        </ol>
        <h2><span>{`${qadam + 1}-qadam.`}</span> <span>{QADAM[qadam]}</span></h2>
        {taklif && !qadam && !davomi ? <p className="tz-ogoh">Shakl Siz avval yozgan ma’lumot bilan ochildi. Nomining imlosi tuzatilgan. Hammasini tekshiring va bo‘sh joylarini to‘ldiring.</p> : null}
        <p>{davomi && !qadam ? 'Avval yozganlaringiz saqlanib turibdi, davom ettiring. ' : ''}Yulduzcha qo‘yilgan savollar majburiy.</p>
      </div>

      <fieldset {...bolim(0)}>
        {!yangilash && (
          <>
            {M({ n: 'name', t: 'Tuzilma nomi', kerak: true, izoh: 'Guvohnomada shunday yoziladi. Masalan: “Ochiq fikr” debat klubi', children: <input {...p('name', true)} maxLength={120} defaultValue={q.name} /> })}
            <div className="az-row">
              {M({ n: 'kind', t: 'Turi', kerak: true, children: <select {...p('kind', true)} defaultValue={q.kind}><option value="" disabled>Tanlang</option>{TUZILMA_TURI.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
              {M({ n: 'direction', t: 'Asosiy sohasi', kerak: true, children: <select {...p('direction', true)} defaultValue={q.direction}><option value="" disabled>Tanlang</option>{YONALISH.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
            </div>
            {M({ n: 'place', t: 'Qaysi oliy ta’lim tashkilotida', kerak: true, children: (
              <select {...p('place', true)} defaultValue={q.scope !== 'ott' ? q.scope : q.place || (ottlar.includes(joy) ? joy : '')}>
                <option value="" disabled>Ro‘yxatdan tanlang</option>
                <option value="shahar">Shahar miqyosida</option>
                <option value="otlararo">Bir nechta oliy ta’lim tashkilotida</option>
                {ottlar.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            ) })}
            {M({ n: 'founded', t: 'Qaysi yilda ochilgan', kerak: true, children: <select {...p('founded', true)} defaultValue={q.founded || ''}><option value="" disabled>Yilni tanlang</option>{yillar(1990, yil).map((x) => <option key={x}>{x}</option>)}</select> })}
          </>
        )}
        {M({ n: 'direction2', t: 'Yana qaysi sohada ishlaydi', children: <select {...p('direction2')} defaultValue={q.direction2}><option value="">Tanlanmagan</option>{YONALISH.filter((x) => x.v !== 'boshqa').map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
        {M({ n: 'official', t: 'Universitet tuzilmani rasman tan olganmi', kerak: true, children: <select {...p('official', true)} defaultValue={q.official}><option value="" disabled>Tanlang</option>{RASMIY.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
        {M({ n: 'founder', t: 'Kim ochgan', children: <input {...p('founder')} maxLength={160} defaultValue={q.founder} /> })}
        {M({ n: 'history', t: 'Qanday boshlangan', izoh: 'Nega ochilgani va hozirgacha qanday rivojlangani, 2–4 ta gap.', children: <textarea {...p('history')} rows={3} maxLength={1500} defaultValue={q.history} /> })}
      </fieldset>

      <fieldset {...bolim(1)}>
        {M({ n: 'goal', t: 'Tuzilma nima ish qiladi', kerak: true, izoh: 'O‘zingiz haqingizda emas, tuzilma haqida 2–4 ta gap: saytda shu matn chiqadi. Masalan: “Har hafta debat o‘tkazamiz, yangi a’zolarni notiqlikka o‘rgatamiz”.', children: <textarea {...p('goal', true)} rows={4} maxLength={800} defaultValue={q.goal} /> })}
        <div className="tz-uch">
          {M({ n: 'total', t: 'Jami a’zolar', kerak: true, children: <input {...p('total', true)} type="number" inputMode="numeric" min={1} max={20000} defaultValue={q.total || undefined} /> })}
          {M({ n: 'size', t: 'Shundan faoli', kerak: true, children: <input {...p('size', true)} type="number" inputMode="numeric" min={1} max={20000} defaultValue={q.size || undefined} /> })}
          {M({ n: 'girls', t: 'Shundan qizlar', children: <input {...p('girls')} type="number" inputMode="numeric" min={0} max={20000} defaultValue={q.girls || undefined} /> })}
        </div>
        {M({ n: 'often', t: 'Qanchalik tez-tez yig‘ilasiz', kerak: true, children: <select {...p('often', true)} defaultValue={q.often}><option value="" disabled>Tanlang</option>{UCHRASHISH.map((x) => <option key={x}>{x}</option>)}</select> })}
        <div className="az-row">
          {M({ n: 'meet', t: 'Qaysi kuni va soat nechada', children: <input {...p('meet')} maxLength={120} defaultValue={q.meet} placeholder="Juma, 16:00" /> })}
          {M({ n: 'meetPlace', t: 'Qayerda', children: <input {...p('meetPlace')} maxLength={160} defaultValue={q.meetPlace} placeholder="Bosh bino, 214-xona" /> })}
        </div>
        {M({ n: 'gives', t: 'Qatnashgan talaba nimaga ega bo‘ladi', izoh: 'Har birini yangi qatordan yozing, masalan: “Notiqlik ko‘nikmasi”.', children: <textarea {...p('gives')} rows={3} maxLength={600} defaultValue={q.gives} /> })}
        {M({ n: 'join', t: 'Yangi talaba qanday qo‘shiladi', children: <textarea {...p('join')} rows={2} maxLength={500} defaultValue={q.join} placeholder="Telegram guruhimizga yozing va birinchi mashg‘ulotga keling." /> })}
      </fieldset>

      <fieldset {...bolim(2)}>
        {Array.from({ length: ishSoni }, (_, i) => {
          const v = q.works[i]
          const k = !i
          return (
            <fieldset key={i} className="tz-ish">
              <legend>{i ? `${i + 1}-tadbir` : 'Oxirgi o‘tkazgan tadbiringiz'}</legend>
              {M({ n: `work${i}`, t: 'Nomi', kerak: k, children: <input {...p(`work${i}`, k)} maxLength={200} defaultValue={v?.t} placeholder="Universitetlararo debat turniri" /> })}
              <div className="az-row">
                {M({ n: `oy${i}`, t: 'Qachon bo‘lgan', kerak: k, children: <OyTanlash n={`oy${i}`} v={v?.oy} yil={yil} p={p} kerak={k} /> })}
                {M({ n: `soni${i}`, t: 'Necha kishi qatnashgan', kerak: k, children: <input {...p(`soni${i}`, k)} type="number" inputMode="numeric" min={1} max={100000} defaultValue={v?.soni || undefined} /> })}
              </div>
              {M({ n: `link${i}`, t: 'Shu haqdagi post havolasi', children: <input {...p(`link${i}`)} maxLength={300} defaultValue={v?.link} placeholder="t.me/ochiqfikr/25" /> })}
            </fieldset>
          )
        })}
        {ishSoni < ISHLAR_MAX && <button type="button" className="yk-t is-oq is-kich" onClick={() => setIshSoni(ishSoni + 1)}>Yana bir tadbir qo‘shish</button>}
        {M({ n: 'results', t: 'Yutuqlaringiz', izoh: 'Har birini yangi qatordan yozing, masalan: “Shahar debat ligasi, 2-o‘rin, 2026-yil”.', children: <textarea {...p('results')} rows={3} maxLength={800} defaultValue={q.results} /> })}
        {M({ n: 'plan', t: 'Yaqin oylarda nima qilmoqchisiz', children: <textarea {...p('plan')} rows={2} maxLength={500} defaultValue={q.plan} placeholder="Mart oyida universitetlararo turnir o‘tkazamiz." /> })}
      </fieldset>

      <fieldset {...bolim(3)}>
        <p>{rahbar ? <><b data-asl="">{rahbar}</b>. </> : null}Telefon raqamlarini faqat yoshlar yetakchisi va Kengash ko‘radi.</p>
        {!rahbar && !yangilash && (
          <div className="az-row">
            {M({ n: 'headName', t: 'Familiyangiz, ismingiz, otangizning ismi', kerak: true, children: <input {...p('headName', true)} maxLength={120} autoComplete="name" defaultValue={q.headName} /> })}
            {M({ n: 'headPhone', t: 'Telefon raqamingiz', kerak: true, children: <input {...p('headPhone', true)} type="tel" autoComplete="tel" maxLength={24} defaultValue={q.headPhone} placeholder="+998 90 123 45 67" /> })}
          </div>
        )}
        {!rahbar && !yangilash && <><SanaField err={xato.birthDate} /><TugJoyMaydoni err={xato.birthRegion} /></>}
        <div className="az-row">
          {!yangilash && M({ n: 'headRole', t: 'Tuzilmada kimsiz', kerak: true, children: <input {...p('headRole', true)} maxLength={80} list="tz-unvon" defaultValue={q.headRole} placeholder="Prezident, rais, rahbar" /> })}
          {M({ n: 'headSince', t: 'Qaysi yildan beri rahbarsiz', kerak: true, children: <select {...p('headSince', true)} defaultValue={q.headSince || ''}><option value="" disabled>Yilni tanlang</option>{yillar(2000, yil).map((x) => <option key={x}>{x}</option>)}</select> })}
        </div>
        <datalist id="tz-unvon">{UNVON.map((x) => <option key={x} value={x} />)}</datalist>
        {M({ n: 'headStudy', t: 'Qayerda o‘qiysiz yoki ishlaysiz', kerak: true, children: <input {...p('headStudy', true)} maxLength={160} defaultValue={q.headStudy} placeholder="Huquqshunoslik fakulteti, 3-kurs" /> })}
        {M({ n: 'headAbout', t: 'O‘zingiz haqingizda qisqacha', izoh: 'Tuzilmaga qanday kelgansiz, nimalarga erishgansiz.', children: <textarea {...p('headAbout')} rows={2} maxLength={600} defaultValue={q.headAbout} /> })}
        <label className="az-check"><input type="checkbox" name="headPublic" defaultChecked={q.headPublic} /><span>Ismim, suratim va o‘zim haqimdagi ma’lumot tuzilma sahifasida ko‘rinsin.</span></label>
        <h3>Siz bilan birga ishlaydiganlar</h3>
        <p>O‘rinbosar, koordinatorlar, kotib va boshqalar. Kamida bir kishini yozing.</p>
        {Array.from({ length: tarkibSoni }, (_, i) => {
          const v = q.team[i]
          const k = !i
          return (
            <fieldset key={i} className="tz-ish">
              <legend>{`${i + 1}-kishi`}</legend>
              {M({ n: `an${i}`, t: 'Familiyasi va ismi', kerak: k, children: <input {...p(`an${i}`, k)} maxLength={120} defaultValue={v?.n} /> })}
              <div className="az-row">
                {M({ n: `av${i}`, t: 'Vazifasi', kerak: k, children: <input {...p(`av${i}`, k)} maxLength={80} list="tz-vazifa" defaultValue={v?.v} placeholder="O‘rinbosar" /> })}
                {M({ n: `at${i}`, t: 'Telefoni', kerak: k, children: <input {...p(`at${i}`, k)} type="tel" maxLength={24} defaultValue={v?.t} placeholder="+998 90 123 45 67" /> })}
              </div>
              <label className="az-check"><input type="checkbox" name={`ao${i}`} defaultChecked={v?.och} /><span>Ismi va vazifasi saytda ko‘rinsin, o‘zi bunga rozi.</span></label>
            </fieldset>
          )
        })}
        <datalist id="tz-vazifa">{VAZIFA.map((x) => <option key={x} value={x} />)}</datalist>
        {tarkibSoni < TARKIB_MAX && <button type="button" className="yk-t is-oq is-kich" onClick={() => setTarkibSoni(tarkibSoni + 1)}>Yana bir kishi qo‘shish</button>}
      </fieldset>

      <fieldset {...bolim(4)}>
        <div className="az-row">
          {M({ n: 'telegram', t: 'Telegram sahifangiz', children: <input {...p('telegram')} maxLength={80} defaultValue={q.telegram} placeholder="@nomi" /> })}
          {M({ n: 'instagram', t: 'Instagram sahifangiz', children: <input {...p('instagram')} maxLength={80} defaultValue={q.instagram} placeholder="@nomi" /> })}
        </div>
        <LogoTanlash hozir={q.logo ? `/api/tuzilma/logo/${q.id}` : undefined} xato={xato.logo} />
        <fieldset className="tz-kop">
          <legend>Kengashdan qanday yordam kerak</legend>
          <div>{YORDAM.map((x) => <label key={x}><input type="checkbox" name="needs" value={x} defaultChecked={q.needs.includes(x)} /><span>{x}</span></label>)}</div>
        </fieldset>
        {M({ n: 'problem', t: 'Hozir eng ko‘p nimaga qiynalasiz', izoh: 'Javobingizni faqat yoshlar yetakchisi va Kengash ko‘radi.', children: <textarea {...p('problem')} rows={3} maxLength={600} defaultValue={q.problem} /> })}
        {!yangilash && (
          <>
            <label className="az-check"><input type="checkbox" {...p('togri', true)} /><span>Men shu tuzilma rahbariman. Ma’lumotlar to‘g‘ri, ulardan ro‘yxatdan o‘tkazish uchun foydalanishga roziman.</span></label>
            {xato.togri && <em className="az-err" role="alert">{xato.togri}</em>}
          </>
        )}
      </fieldset>
      {Pastki(yangilash ? 'Saqlash' : q.id ? 'Qayta yuborish' : 'Arizani yuborish')}
    </form>
  )
}
