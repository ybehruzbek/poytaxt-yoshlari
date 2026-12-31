'use client'

import { SanaVaqt } from '../form/Pickers'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { murojaatgaJavob, murojaatniJavobsizYop, murojaatniOl, murojaatniYonaltir, natijaniQabulQil, natijaniQaytar, yetakchigaIzoh } from '@/lib/boshqaruv/ijro-actions'
import type { IjroBlokM } from '@/lib/boshqaruv/ijro'
import { IJRO, QADAM, TOMON } from '@/lib/yetakchi/ijro-matn'

import { xato } from '../amal'

type Oyna = '' | 'javob' | 'javobsiz' | 'yonaltir' | 'izoh' | 'ol' | 'qayta' | 'qabul'
const vaqt = (s: string) => new Date(s).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Murojaatni OTT yetakchisiga yo‘naltirish, ijro tarixi va natija bo‘yicha qaror */
/** `suhbatda` — yon ustunda: javob suhbatning o‘zida yoziladi, qadamlar esa lentada ko‘rinadi */
export function IjroBlok({ id, i, say, yopildi, suhbatda }: { suhbatda?: boolean; id: number; i: IjroBlokM; say: (t: string, bad?: boolean) => void; yopildi: (xabar: string) => void }) {
  const router = useRouter()
  const [oyna, setOyna] = useState<Oyna>('')
  const [place, setPlace] = useState(i.taklif)
  const [muddat, setMuddat] = useState(i.sukutMuddat)
  const [matn, setMatn] = useState('')
  const [fayl, setFayl] = useState(false)
  const [rozi, setRozi] = useState(false)
  const [ochiqQolsin, setOchiqQolsin] = useState(false)
  const [pending, start] = useTransition()
  const och = (o: Oyna, m = '') => (setOyna(o), setMatn(m), setMuddat(i.sukutMuddat), setRozi(false))
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>, yopadi = false) =>
    start(async () => {
      const r = await f().catch(xato)
      if (r.ok && yopadi) return yopildi(r.message)
      say(r.message, !r.ok)
      if (r.ok) setOyna('')
      router.refresh()
    })
  const oxirgi = [...i.qadamlar].reverse().find((x) => x.tur === 'natija')
  const sana = (
    <div className="ij__m">
      Ijro muddati
      <SanaVaqt value={muddat} onChange={setMuddat} />
    </div>
  )
  const maydon = (l: string, ph: string, rows = 3) => (
    <label className="ij__m">
      {l}
      <textarea className="inp" rows={rows} maxLength={3000} placeholder={ph} value={matn} onChange={(e) => setMatn(e.target.value)} />
    </label>
  )
  const tugmalar = (t: string, f: () => Promise<{ ok: boolean; message: string }>, yopiq = false, yopadi = false) => (
    <div className="ij__t">
      <button type="button" className="btn btn-primary btn-sm" disabled={pending || yopiq} onClick={() => bajar(f, yopadi)}>{pending ? 'Bajarilmoqda…' : t}</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOyna('')}>Bekor qilish</button>
    </div>
  )
  return (
    <div className="ix__block ij">
      <h3>{i.holat ? 'Yetakchi ijrosi' : 'Javob va ijro'}</h3>
      {i.holat ? (
        <p>
          <span className={`pill t-${i.kech ? 'pink' : IJRO[i.holat].tone}`}>{i.kech ? 'Muddati o‘tgan' : IJRO[i.holat].t}</span> {i.place}
          {i.holat === 'yetakchida' && `, muddati: ${i.muddat.split('-').reverse().join('.')}`}
          {i.natija && i.holat !== 'yetakchida' && `. ${i.natija}`}
        </p>
      ) : (
        !i.yopiq && !suhbatda && <p>Javobni shu yerda yozing. Masala oliy ta’lim tashkilotiga tegishli bo‘lsa, murojaatni yoshlar yetakchisiga yo‘naltiring.</p>
      )}

      {!oyna && (
        <div className="ij__t">
          {!suhbatda && (!i.holat || i.holat === 'qabul') && !i.yopiq && <button type="button" className="btn btn-primary btn-sm" onClick={() => och('javob')}>Javob berish</button>}
          {(!i.holat || i.holat === 'qabul') && !i.yopiq && <button type="button" className="btn btn-ghost btn-sm" onClick={() => och('yonaltir')}>Yetakchiga yo‘naltirish</button>}
          {suhbatda && (!i.holat || i.holat === 'qabul') && !i.yopiq && <button type="button" className="btn btn-ghost btn-sm" onClick={() => och('javobsiz')}>Javobsiz yopish</button>}
          {i.holat === 'natija' && <button type="button" className="btn btn-primary btn-sm" onClick={() => och('qabul', oxirgi ? oxirgi.matn.split('\n').slice(1).join('\n') : '')}>Natijani qabul qilish</button>}
          {i.holat === 'natija' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => och('qayta')}>Qayta ishlashga qaytarish</button>}
          {(i.holat === 'yetakchida' || i.holat === 'natija') && <button type="button" className="btn btn-ghost btn-sm" onClick={() => och('izoh')}>Yetakchiga izoh</button>}
          {(i.holat === 'yetakchida' || i.holat === 'natija') && <button type="button" className="btn btn-ghost btn-sm" onClick={() => och('ol')}>Kengashga qaytarib olish</button>}
        </div>
      )}

      {oyna === 'javob' && (
        <div className="ij__o">
          {i.tayyor.length > 0 && (
            <label className="ij__m">
              Tayyor javob
              <select className="inp" value="" onChange={(e) => setMatn(matn.trim() ? `${matn.trimEnd()}\n${e.target.value}` : e.target.value)}>
                <option value="">Tanlang</option>
                {i.tayyor.map((x) => <option key={x} value={x}>{x.replace(/\s+/g, ' ').slice(0, 90)}</option>)}
              </select>
            </label>
          )}
          {maydon('Murojaatchiga javob', 'Ko‘rib chiqish natijasini yozing', 6)}
          <label className="ij__c"><input type="checkbox" checked={!ochiqQolsin} onChange={(e) => setOchiqQolsin(!e.target.checked)} /> Javobdan keyin murojaat yopilsin</label>
          <small>{i.telegram ? 'Javob murojaatchining Telegramiga boradi.' : 'Murojaatchining Telegrami yo‘q: javob saqlanadi, uni telefon yoki pochta orqali o‘zingiz yetkazasiz.'}</small>
          {tugmalar(i.telegram ? 'Javobni yuborish' : 'Javobni saqlash', () => murojaatgaJavob(id, matn, !ochiqQolsin), matn.trim().length < 10, !ochiqQolsin)}
          <button type="button" className="ix__del" onClick={() => och('javobsiz')}>Javobsiz yopish</button>
        </div>
      )}
      {oyna === 'javobsiz' && <div className="ij__o">{maydon('Javobsiz yopish sababi (faqat xodimlar ko‘radi)', 'Masalan: takroriy murojaat yoki mazmuni yo‘q', 2)}{tugmalar('Javobsiz yopish', () => murojaatniJavobsizYop(id, matn), matn.trim().length < 5, true)}</div>}
      {oyna === 'yonaltir' && (
        <div className="ij__o">
          <label className="ij__m">
            Oliy ta’lim tashkiloti
            <select className="inp" value={place} onChange={(e) => setPlace(e.target.value)}>
              <option value="">Tanlang</option>
              {i.ottlar.map((x) => <option key={x.ott} value={x.ott}>{x.ott}: {x.yetakchi}</option>)}
            </select>
            <small>{i.ottlar.length ? `${i.taklif ? 'Murojaatchi shu tashkilot a’zosi, u oldindan tanlandi. ' : ''}Ro‘yxatda guvohnomasi amaldagi yetakchisi bor tashkilotlar turadi.` : 'Hozircha guvohnomasi amaldagi yetakchi yo‘q.'}</small>
          </label>
          {sana}
          {maydon('Yetakchiga izoh (ixtiyoriy)', 'Nimaga e’tibor berish kerakligini yozing')}
          {i.fayl && <label className="ij__c"><input type="checkbox" checked={fayl} onChange={(e) => setFayl(e.target.checked)} /> Biriktirilgan fayl yetakchiga ham ko‘rinsin</label>}
          {i.shikoyat && <label className="ij__c"><input type="checkbox" checked={rozi} onChange={(e) => setRozi(e.target.checked)} /> Shikoyat shu yetakchining o‘zi ustidan emas</label>}
          <small>Yetakchiga murojaatchining ismi va matni ko‘rinadi, telefoni va pochtasi ko‘rinmaydi.</small>
          {tugmalar('Yo‘naltirish', () => murojaatniYonaltir(id, place, muddat, matn, fayl), !place || (i.shikoyat && !rozi))}
        </div>
      )}
      {oyna === 'izoh' && <div className="ij__o">{maydon('Yetakchiga izoh', 'Savol yoki ko‘rsatmangizni yozing')}{tugmalar('Yuborish', () => yetakchigaIzoh(id, matn))}</div>}
      {oyna === 'ol' && <div className="ij__o">{maydon('Sababi (yetakchiga ko‘rinadi)', 'Masalan: masalani Kengash o‘zi hal qiladi', 2)}{tugmalar('Kengashga olish', () => murojaatniOl(id, matn))}</div>}
      {oyna === 'qayta' && <div className="ij__o">{maydon('Nimani to‘ldirish kerak', 'Masalan: murojaatchiga berilgan javobni aniqroq yozing')}{sana}{tugmalar('Yetakchiga qaytarish', () => natijaniQaytar(id, matn, muddat))}</div>}
      {oyna === 'qabul' && (
        <div className="ij__o">
          {maydon('Murojaatchiga boradigan yakuniy javob', 'Ko‘rib chiqish natijasini yozing', 5)}
          {!i.telegram && <small>Murojaatchining Telegrami yo‘q: javobni telefon yoki pochta orqali o‘zingiz berasiz.</small>}
          {tugmalar('Qabul qilish va yopish', () => natijaniQabulQil(id, matn), false, true)}
        </div>
      )}

      {!suhbatda && i.qadamlar.length > 0 && (
        <ol className="ij__q">
          {i.qadamlar.map((x) => (
            <li key={x.id} data-tomon={x.tomon}>
              <p><b>{TOMON[x.tomon]}</b>{x.kim && x.tomon !== 'murojaatchi' ? `, ${x.kim}` : ''} <span>{x.tomon === 'kengash' && x.tur === 'xabar' ? 'Murojaatchiga javob' : QADAM[x.tur]}</span> <time>{vaqt(x.vaqt)}</time></p>
              {x.matn && <p className="ix__body">{x.matn}</p>}
              {x.fayl && <a href={`/api/ijro/qadam/${x.id}`} target="_blank" rel="noopener noreferrer">{x.fayl}</a>}
              {x.xato && <small>Telegramga yetkazilmadi</small>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
