'use client'

import { useRouter } from 'next/navigation'

import { tuzilmaAriza } from '@/app/(frontend)/actions/tuzilma'
import { TUZILMA_TURI, UCHRASHISH, UNVON, VAZIFA, YONALISH } from '@/lib/tuzilma/tur'

import { OyTanlash, type TuzilmaQiymat, useForma, yillar } from './forma'

// savolnoma sodda bo‘lishi uchun eng ko‘p uchraydiganlari; rahbar avval boshqasini yozgan bo‘lsa, u ham ro‘yxatda qoladi
const TUR = ['klub', 'togarak', 'kengash', 'volontyor', 'sport', 'ijodiy', 'loyiha', 'ilmiy', 'uyushma', 'media', 'startap', 'boshqa']
const SOHA_EMAS = ['xayriya', 'ai', 'robot', 'inklyuziya', 'turizm', 'foto']

/** Ro‘yxatdan o‘tish arizasi: faqat eng kerakli savollar. Logotip, tarix, yutuq va boshqalar ro‘yxatdan o‘tgach to‘ldiriladi (Shakl.tsx) */
export function Savolnoma({ q, taklif, ottlar, yil, rahbar, joy = '', orqaga }: { q: TuzilmaQiymat; /** taklif raqami: shakl tayyor ma’lumot bilan ochilgan, lekin bu hali yangi ariza */ taklif?: number; ottlar: string[]; yil: number; /** a’zoning guvohnomadagi ismi; bo‘sh bo‘lsa, ismi va telefoni so‘raladi */ rahbar: string; /** rahbarning o‘z tashkiloti */ joy?: string; orqaga: string }) {
  const router = useRouter()
  const { xato, M, p, forma, Yakun } = useForma(tuzilmaAriza, () => {
    router.push(orqaga)
    router.refresh()
  })
  const [ish, mas] = [q.works[0], q.team[0]]
  return (
    <form {...forma}>
      {!!q.id && <input type="hidden" name="id" value={q.id} />}
      {!!taklif && <input type="hidden" name="taklif" value={taklif} />}
      <fieldset className="tz-qism">
        <legend>1. Tuzilma</legend>
        {M({ n: 'name', t: 'Tuzilma nomi', kerak: true, izoh: 'Guvohnomada shunday yoziladi. Masalan: “Ochiq fikr” debat klubi', children: <input {...p('name')} maxLength={120} defaultValue={q.name} /> })}
        <div className="az-row">
          {M({ n: 'kind', t: 'Turi', kerak: true, children: <select {...p('kind')} defaultValue={q.kind}><option value="" disabled>Tanlang</option>{TUZILMA_TURI.filter((x) => TUR.includes(x.v) || x.v === q.kind).map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
          {M({ n: 'direction', t: 'Sohasi', kerak: true, children: <select {...p('direction')} defaultValue={q.direction}><option value="" disabled>Tanlang</option>{YONALISH.filter((x) => !SOHA_EMAS.includes(x.v) || x.v === q.direction).map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
        </div>
        {M({ n: 'place', t: 'Qaysi oliy ta’lim tashkilotida', kerak: true, children: (
          <select {...p('place')} defaultValue={q.scope !== 'ott' ? q.scope : q.place || (ottlar.includes(joy) ? joy : '')}>
            <option value="" disabled>Ro‘yxatdan tanlang</option>
            <option value="shahar">Shahar miqyosida</option>
            <option value="otlararo">Bir nechta oliy ta’lim tashkilotida</option>
            {ottlar.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        ) })}
        {M({ n: 'founded', t: 'Qaysi yilda ochilgan', kerak: true, children: <select {...p('founded')} defaultValue={q.founded || ''}><option value="" disabled>Yilni tanlang</option>{yillar(1990, yil).map((x) => <option key={x}>{x}</option>)}</select> })}
      </fieldset>
      <fieldset className="tz-qism">
        <legend>2. Faoliyati</legend>
        {M({ n: 'goal', t: 'Nima ish qilasiz', kerak: true, izoh: '1–3 ta gap yetarli.', children: <textarea {...p('goal')} rows={3} maxLength={800} defaultValue={q.goal} /> })}
        <div className="az-row">
          {M({ n: 'size', t: 'Necha kishi faol qatnashadi', kerak: true, children: <input {...p('size')} type="number" inputMode="numeric" min={1} max={20000} defaultValue={q.size || undefined} /> })}
          {M({ n: 'often', t: 'Qanchalik tez-tez yig‘ilasiz', kerak: true, children: <select {...p('often')} defaultValue={q.often}><option value="" disabled>Tanlang</option>{UCHRASHISH.map((x) => <option key={x}>{x}</option>)}</select> })}
        </div>
        {M({ n: 'work0', t: 'Oxirgi o‘tkazgan tadbiringiz', kerak: true, children: <input {...p('work0')} maxLength={200} defaultValue={ish?.t} placeholder="Universitetlararo debat turniri" /> })}
        <div className="az-row">
          {M({ n: 'oy0', t: 'Qachon bo‘lgan', kerak: true, children: <OyTanlash n="oy0" v={ish?.oy} yil={yil} p={p} /> })}
          {M({ n: 'soni0', t: 'Necha kishi qatnashgan', kerak: true, children: <input {...p('soni0')} type="number" inputMode="numeric" min={1} max={100000} defaultValue={ish?.soni || undefined} /> })}
        </div>
        {M({ n: 'link0', t: 'Shu tadbir haqidagi post havolasi (bo‘lsa)', children: <input {...p('link0')} maxLength={300} defaultValue={ish?.link} placeholder="t.me/ochiqfikr/25" /> })}
      </fieldset>
      <fieldset className="tz-qism">
        <legend>3. Mas’ullar</legend>
        <p>{rahbar ? <><b data-asl="">{rahbar}</b>. Telefoningiz kabinetingizdan olinadi. </> : null}Telefon raqamlarini faqat yoshlar yetakchisi va Kengash ko‘radi.</p>
        {!rahbar && (
          <div className="az-row">
            {M({ n: 'headName', t: 'Familiyangiz, ismingiz, otangizning ismi', kerak: true, children: <input {...p('headName')} maxLength={120} autoComplete="name" defaultValue={q.headName} /> })}
            {M({ n: 'headPhone', t: 'Telefon raqamingiz', kerak: true, children: <input {...p('headPhone')} type="tel" autoComplete="tel" maxLength={24} defaultValue={q.headPhone} placeholder="+998 90 123 45 67" /> })}
          </div>
        )}
        {M({ n: 'headRole', t: 'Tuzilmada kimsiz', kerak: true, children: <input {...p('headRole')} maxLength={80} list="tz-unvon" defaultValue={q.headRole} placeholder="Prezident, rais, rahbar" /> })}
        <datalist id="tz-unvon">{UNVON.map((x) => <option key={x} value={x} />)}</datalist>
        <fieldset className="tz-ish">
          <legend>Yordamchingiz</legend>
          {M({ n: 'an0', t: 'Familiyasi va ismi', kerak: true, children: <input {...p('an0')} maxLength={120} defaultValue={mas?.n} /> })}
          <div className="az-row">
            {M({ n: 'av0', t: 'Vazifasi', kerak: true, children: <input {...p('av0')} maxLength={80} list="tz-vazifa" defaultValue={mas?.v ?? 'O‘rinbosar'} /> })}
            {M({ n: 'at0', t: 'Telefoni', kerak: true, children: <input {...p('at0')} type="tel" maxLength={24} defaultValue={mas?.t} placeholder="+998 90 123 45 67" /> })}
          </div>
          <datalist id="tz-vazifa">{VAZIFA.map((x) => <option key={x} value={x} />)}</datalist>
        </fieldset>
      </fieldset>
      <label className="az-check"><input type="checkbox" name="togri" aria-invalid={!!xato.togri || undefined} /><span>Men shu tuzilma rahbariman. Ma’lumotlar to‘g‘ri, ulardan ro‘yxatdan o‘tkazish uchun foydalanishga roziman.</span></label>
      {xato.togri && <em className="az-err" role="alert">{xato.togri}</em>}
      {Yakun(q.id ? 'Qayta yuborish' : 'Arizani yuborish')}
    </form>
  )
}
