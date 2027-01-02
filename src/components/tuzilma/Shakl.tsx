'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { tuzilmaSaqla } from '@/app/(frontend)/actions/tuzilma'
import { type Ish, ISHLAR_MAX, TARKIB_MAX, UCHRASHISH, VAZIFA, YONALISH, YORDAM } from '@/lib/tuzilma/tur'

import { OyTanlash, type TuzilmaQiymat, useForma, yillar } from './forma'
import { LogoTanlash } from './LogoTanlash'

type F = ReturnType<typeof useForma>
/** Bitta ish: nima, qachon, necha kishi va dalil havolasi. Baho shundan hisoblanadi (lib/tuzilma/faollik.ts) */
function IshQatori({ i, v, yil, M, p }: { i: number; v?: Ish; yil: number; M: F['M']; p: F['p'] }) {
  const kerak = !i
  return (
    <fieldset className="tz-ish">
      <legend>{i ? `${i + 1}-ish (ixtiyoriy)` : 'Oxirgi qilgan eng muhim ishi'}</legend>
      {M({ n: `work${i}`, t: 'Nima ish qilindi', kerak, children: <input {...p(`work${i}`)} maxLength={200} defaultValue={v?.t} placeholder="Universitetlararo debat turniri" /> })}
      <div className="az-row">
        {M({ n: `oy${i}`, t: 'Qachon', kerak, children: (
          <OyTanlash n={`oy${i}`} v={v?.oy} yil={yil} p={p} />
        ) })}
        {M({ n: `soni${i}`, t: 'Necha kishi qatnashdi', kerak, children: <input {...p(`soni${i}`)} type="number" inputMode="numeric" min={1} max={100000} defaultValue={v?.soni || undefined} /> })}
      </div>
      {M({ n: `link${i}`, t: 'Dalil havolasi (ixtiyoriy)', izoh: 'Shu ish haqidagi post yoki xabar.', children: <input {...p(`link${i}`)} maxLength={300} defaultValue={v?.link} placeholder="t.me/ochiqfikr/25" /> })}
    </fieldset>
  )
}

/** Ro‘yxatdan o‘tgan tuzilma sahifasini to‘ldirish: arizada so‘ralmagan hamma narsa shu yerda (qisqa ariza — Savolnoma.tsx) */
export function TuzilmaShakli({ q, yil }: { q: TuzilmaQiymat; yil: number }) {
  const router = useRouter()
  const { xato, M, p, forma, Yakun } = useForma(tuzilmaSaqla, router.refresh)
  const [ishSoni, setIshSoni] = useState(Math.max(1, q.works.length))
  const [tarkibSoni, setTarkibSoni] = useState(Math.max(1, q.team.length))
  return (
    <form {...forma}>
      <input type="hidden" name="id" value={q.id} />
      <fieldset className="tz-qism">
        <legend>Faoliyati</legend>
        {M({ n: 'direction2', t: 'Ikkinchi yo‘nalishi (ixtiyoriy)', children: <select {...p('direction2')} defaultValue={q.direction2}><option value="">Tanlanmagan</option>{YONALISH.filter((x) => x.v !== 'boshqa' && x.v !== q.direction).map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
        {M({ n: 'goal', t: 'Maqsadi va nima bilan shug‘ullanadi', kerak: true, izoh: '2–4 ta gap. Tuzilmaning sahifasida chiqadi.', children: <textarea {...p('goal')} rows={4} maxLength={800} defaultValue={q.goal} /> })}
        <div className="az-row">
          {M({ n: 'size', t: 'Hozir faol a’zolari soni', kerak: true, izoh: 'Ro‘yxatdagi emas, oxirgi oyda qatnashganlar.', children: <input {...p('size')} type="number" inputMode="numeric" min={1} max={20000} defaultValue={q.size || undefined} /> })}
          {M({ n: 'often', t: 'Qanchalik tez-tez yig‘iladi', kerak: true, children: <select {...p('often')} defaultValue={q.often ?? ''}><option value="" disabled>Tanlang</option>{UCHRASHISH.map((x) => <option key={x}>{x}</option>)}</select> })}
        </div>
        {Array.from({ length: ishSoni }, (_, i) => <IshQatori key={i} i={i} v={q.works[i]} yil={yil} M={M} p={p} />)}
        {ishSoni < ISHLAR_MAX && <button type="button" className="yk-t is-oq is-kich" onClick={() => setIshSoni(ishSoni + 1)}>Yana bir ish qo‘shish</button>}
        {M({ n: 'results', t: 'Yutuqlari (ixtiyoriy)', izoh: 'Har birini yangi qatordan yozing, masalan: “Shahar debat ligasi, 2-o‘rin, 2026-yil”.', children: <textarea {...p('results')} rows={3} maxLength={800} defaultValue={q.results} /> })}
        {M({ n: 'history', t: 'Qanday boshlangan (ixtiyoriy)', izoh: 'Tuzilma qachon, nima sababdan tashkil topgani va bosib o‘tgan yo‘li.', children: <textarea {...p('history')} rows={4} maxLength={1500} defaultValue={q.history} /> })}
        {M({ n: 'founder', t: 'Kim asos solgan (ixtiyoriy)', children: <input {...p('founder')} maxLength={160} defaultValue={q.founder} /> })}
        <div className="az-row">
          {M({ n: 'telegram', t: 'Telegram (ixtiyoriy)', children: <input {...p('telegram')} maxLength={80} defaultValue={q.telegram} placeholder="@nomi" /> })}
          {M({ n: 'instagram', t: 'Instagram (ixtiyoriy)', children: <input {...p('instagram')} maxLength={80} defaultValue={q.instagram} placeholder="@nomi" /> })}
        </div>
        <LogoTanlash hozir={q.logo ? `/api/tuzilma/logo/${q.id}` : undefined} xato={xato.logo} />
      </fieldset>
      <fieldset className="tz-qism">
        <legend>Qo‘shilmoqchi bo‘lganlar uchun</legend>
        <div className="az-row">
          {M({ n: 'meet', t: 'Mashg‘ulot kuni va vaqti (ixtiyoriy)', children: <input {...p('meet')} maxLength={120} defaultValue={q.meet} placeholder="Juma, 16:00" /> })}
          {M({ n: 'meetPlace', t: 'Mashg‘ulot joyi (ixtiyoriy)', children: <input {...p('meetPlace')} maxLength={160} defaultValue={q.meetPlace} placeholder="Bosh bino, 214-xona" /> })}
        </div>
        {M({ n: 'join', t: 'Qanday qo‘shilish mumkin (ixtiyoriy)', children: <textarea {...p('join')} rows={2} maxLength={500} defaultValue={q.join} placeholder="Telegram guruhimizga yozing va birinchi mashg‘ulotga keling." /> })}
        {M({ n: 'gives', t: 'Qatnashganlar nimaga ega bo‘ladi (ixtiyoriy)', izoh: 'Har birini yangi qatordan yozing, masalan: “Notiqlik ko‘nikmasi”.', children: <textarea {...p('gives')} rows={3} maxLength={600} defaultValue={q.gives} /> })}
      </fieldset>
      <fieldset className="tz-qism">
        <legend>Boshqaruv tarkibi</legend>
        <p>Siz bilan birga tuzilmani yuritadigan kishilar: o‘rinbosar, koordinatorlar, kotib va boshqalar. Kamida bir kishini yozing. Telefonini faqat yoshlar yetakchisi va Kengash ko‘radi.</p>
        {Array.from({ length: tarkibSoni }, (_, i) => {
          const v = q.team[i]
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
      <fieldset className="tz-qism">
        <legend>Rahbari va Kengash yordami</legend>
        {M({ n: 'headSince', t: 'Qaysi yildan beri rahbarsiz (ixtiyoriy)', children: <select {...p('headSince')} defaultValue={q.headSince || ''}><option value="">Tanlanmagan</option>{yillar(2000, yil).map((x) => <option key={x}>{x}</option>)}</select> })}
        <fieldset className="tz-kop">
          <legend>Kengashdan qanday yordam kerak (ixtiyoriy)</legend>
          <div>{YORDAM.map((x) => <label key={x}><input type="checkbox" name="needs" value={x} defaultChecked={q.needs.includes(x)} /><span>{x}</span></label>)}</div>
        </fieldset>
      </fieldset>
      {M({ n: 'headAbout', t: 'Rahbar o‘zi haqida (ixtiyoriy)', izoh: 'Qayerda o‘qiysiz, nima bilan shug‘ullanasiz, tuzilmaga qanday kelgansiz.', children: <textarea {...p('headAbout')} rows={3} maxLength={600} defaultValue={q.headAbout} /> })}
      <label className="az-check"><input type="checkbox" name="headPublic" defaultChecked={q.headPublic} /><span>Rahbar sifatida ismim, suratim va o‘zim haqimdagi ma’lumot tuzilma sahifasida ko‘rinsin (ixtiyoriy).</span></label>
      {Yakun('Saqlash')}
    </form>
  )
}
