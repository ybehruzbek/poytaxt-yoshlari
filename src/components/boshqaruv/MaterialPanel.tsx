'use client'

import { SanaVaqt } from './form/Pickers'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { Korinish, MaterialShakli, Royxat } from '@/components/material/Shakl'
import { materialBolimi, materialElon, materialOl, materialQaytar, materialRad, materialSaytdanOl, materialTahrir, qaytaElon, rejaniBekor, vakolatBer } from '@/lib/boshqaruv/material-actions'
import { type Baho, bahoJami, bahoTogri, type Holat, type Mazmun, type Tur } from '@/lib/material/tur'
import { safeCall } from '@/lib/net'

import { BahoTuzat, Mezonlar } from './ReytingPanel'

type X = { ok: boolean; message: string }
const XATO: X = { ok: false, message: 'Aloqa uzildi. Qayta urinib ko‘ring.' }
/** Ko‘p uchraydigan kamchiliklar: bosilsa, izohga qo‘shiladi */
const TAYYOR = ['Voqea sanasi va joyini aniq ko‘rsating.', 'Qatnashchilar soni va natijani yozing.', 'Ism va faoliyat turlarini to‘liq yozing.', 'Rasm sifati past, tiniqrog‘ini yuklang.', 'Rasmlarga aniq izoh yozing.', 'Matnni qisqartirib, takrorlarni olib tashlang.']

type P = { id: number; tur: Tur; holat: Holat; asl: Mazmun; org: string; meniki: boolean; boshqasi: string; huquq: boolean; baho: Baho | null }
/** Holat yoki matn yangilansa, ichki qism qaytadan ochiladi, natija xabari esa ekranda qoladi */
export function MaterialPanel({ versiya, ...p }: P & { versiya: string }) {
  const [x, setX] = useState<X | null>(null)
  return <Ichi key={versiya} {...p} x={x} setX={setX} />
}

function Ichi({ id, tur, holat, asl, org, meniki, boshqasi, huquq, baho: b0, x, setX }: P & { x: X | null; setX: (x: X | null) => void }) {
  const router = useRouter()
  const [m, setM] = useState(asl)
  const [tahrir, setTahrir] = useState(false)
  const [oyna, setOyna] = useState<'' | 'qaytar' | 'rad' | 'ol'>('')
  const [matn, setMatn] = useState('')
  const [baho, setBaho] = useState<Partial<Baho>>(b0 ?? {})
  const [bosh, setBosh] = useState(false)
  const [kanal, setKanal] = useState(false)
  const [vaqt, setVaqt] = useState('')
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<X>, keyin?: () => void) =>
    start(async () => {
      const r = await safeCall(f, XATO)
      setX(r)
      if (!r.ok) return
      setOyna('')
      setMatn('')
      keyin?.()
      router.refresh()
    })
  const tekshir = holat === 'navbatda' || holat === 'korilmoqda'
  const toliq = bahoTogri(baho)
  return (
    <div className="mt-gr">
      <section className="card mtp">
        {tahrir ? (
          <>
            <MaterialShakli tur={tur} m={m} set={setM} />
            <div className="mtp__t">
              <button type="button" className="btn btn-primary" disabled={pending} onClick={() => bajar(() => materialTahrir(id, m), () => setTahrir(false))}>Saqlash</button>
              <button type="button" className="btn btn-ghost" onClick={() => (setM(asl), setTahrir(false))}>Bekor qilish</button>
            </div>
          </>
        ) : (
          <Korinish tur={tur} m={asl} org={org} />
        )}
      </section>
      <aside className="mt-yon">
        {x && <p className={x.ok ? 'mtp__ok' : 'err'} role="status">{x.message}</p>}
        {boshqasi && <section className="card mtp"><p>Bu materialni hozir <b>{boshqasi}</b> ko‘rib chiqmoqda. U 30 daqiqa ishlamasa, o‘zingizga olishingiz mumkin.</p></section>}
        {tekshir && !meniki && !boshqasi && (
          <section className="card mtp">
            <h2>Tekshiruvni boshlash</h2>
            <p>Material Sizga biriktiriladi, shu paytda boshqa xodim uni o‘zgartira olmaydi.</p>
            <button type="button" className="btn btn-primary" disabled={pending} onClick={() => bajar(() => materialOl(id))}>Ko‘rib chiqaman</button>
          </section>
        )}
        {tekshir && meniki && (
          <>
            <section className="card mtp">
              <h2>Sifat bahosi{toliq ? `: ${bahoJami(baho as Baho)}` : ''}</h2>
              <Mezonlar baho={baho} set={setBaho} />
            </section>
            <section className="card mtp">
              <h2>Qaror</h2>
              {!oyna && (
                <>
                  <label className="mtp__c"><input type="checkbox" checked={bosh} onChange={(e) => setBosh(e.target.checked)} /> Bosh sahifada ham ko‘rsatish</label>
                  {tur !== 'albom' && tur !== 'video' && <label className="mtp__c"><input type="checkbox" checked={kanal} onChange={(e) => setKanal(e.target.checked)} /> Telegram kanalga ham yuborish</label>}
                  <label className="lbl" htmlFor="mt-vaqt">E’lon vaqti (bo‘sh qoldirilsa, darhol)</label>
                  <SanaVaqt id="mt-vaqt" time value={vaqt} onChange={setVaqt} />
                  <button type="button" className="btn btn-primary" disabled={pending || !huquq || !toliq || tahrir} onClick={() => bajar(() => materialElon(id, { baho, bosh, kanal, vaqt: vaqt ? `${vaqt}:00+05:00` : '' }))}>{pending ? 'Bajarilmoqda…' : vaqt ? 'Vaqtini belgilash' : 'E’lon qilish'}</button>
                  {!huquq ? <small>E’lon qilish va rad etish matbuot xizmati rahbariga ruxsat etilgan. Siz tahrirlashingiz va izoh bilan qaytarishingiz mumkin.</small> : !toliq && <small>Avval sifat bahosining hamma mezonini belgilang.</small>}
                  <div className="mtp__t">
                    {!tahrir && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTahrir(true)}>Tahrirlash</button>}
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOyna('qaytar')}>Izoh bilan qaytarish</button>
                    {huquq && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOyna('rad')}>Rad etish</button>}
                  </div>
                </>
              )}
              {(oyna === 'qaytar' || oyna === 'rad') && (
                <>
                  <label className="lbl" htmlFor="mt-izoh">{oyna === 'qaytar' ? 'Nimani tuzatish kerak' : 'Rad etish sababi'}</label>
                  <textarea id="mt-izoh" className="inp" rows={5} maxLength={1500} value={matn} onChange={(e) => setMatn(e.target.value)} />
                  {oyna === 'qaytar' && <div className="mtp__t">{TAYYOR.map((t) => <button key={t} type="button" className="mtp__q" onClick={() => setMatn((v) => `${v}${v && !v.endsWith('\n') ? '\n' : ''}${t}`)}>{t}</button>)}</div>}
                  <small>{oyna === 'qaytar' ? 'Tashkilot tuzatib, qayta yuboradi. Reytingiga ta’sir qilmaydi.' : 'Yakuniy qaror. Tashkilot sababini ko‘radi.'}</small>
                  <div className="mtp__t">
                    <button type="button" className={`btn btn-sm ${oyna === 'rad' ? 'btn-red' : 'btn-primary'}`} disabled={pending || matn.trim().length < 10} onClick={() => bajar(() => (oyna === 'rad' ? materialRad(id, matn) : materialQaytar(id, matn)))}>{oyna === 'rad' ? 'Rad etish' : 'Qaytarish'}</button>
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOyna('')}>Bekor qilish</button>
                  </div>
                </>
              )}
            </section>
          </>
        )}
        {holat === 'rejada' && huquq && <section className="card mtp"><h2>Vaqti belgilangan</h2><div className="mtp__t"><button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bajar(() => rejaniBekor(id))}>Bekor qilib, ko‘rib chiqishga qaytarish</button></div></section>}
        {holat === 'elon' && huquq && (
          <section className="card mtp">
            <h2>E’lon qilingan</h2>
            {oyna === 'ol' ? (
              <>
                <label className="lbl" htmlFor="mt-ol">Saytdan olish sababi</label>
                <textarea id="mt-ol" className="inp" rows={3} maxLength={500} value={matn} onChange={(e) => setMatn(e.target.value)} />
                <div className="mtp__t"><button type="button" className="btn btn-sm btn-red" disabled={pending} onClick={() => bajar(() => materialSaytdanOl(id, matn))}>Saytdan olish</button><button type="button" className="btn btn-sm btn-ghost" onClick={() => setOyna('')}>Bekor qilish</button></div>
              </>
            ) : (
              <div className="mtp__t">{!tahrir && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTahrir(true)}>Xatoni tuzatish</button>}<button type="button" className="btn btn-ghost btn-sm" onClick={() => setOyna('ol')}>Saytdan olish</button></div>
            )}
          </section>
        )}
        {['elon', 'olindi', 'rejada'].includes(holat) && huquq && b0 && <section className="card mtp"><h2>Sifat bahosi: {bahoJami(b0)}</h2><BahoTuzat key={bahoJami(b0)} id={id} asl={b0} /></section>}
        {holat === 'olindi' && huquq && <section className="card mtp"><h2>Saytdan olingan</h2><button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => bajar(() => qaytaElon(id))}>Qayta e’lon qilish</button></section>}
        <section className="card mtp"><h2>Avtomatik tekshiruv</h2><Royxat tur={tur} m={m} />{asl.voyaga && <p className="mtp__og">Tasvirda 18 yoshga to‘lmaganlar bor. Ota-onasining yozma roziligi olinganini so‘rab aniqlang.</p>}</section>
      </aside>
    </div>
  )
}

/** Bo‘limni hamma yetakchilarga ochish yoki yopish */
export function BolimTugmasi({ ochiq }: { ochiq: boolean }) {
  const router = useRouter()
  const [x, setX] = useState<X | null>(null)
  const [sorash, setSorash] = useState(false)
  const [pending, start] = useTransition()
  return (
    <section className="card mtp">
      <h2>{ochiq ? 'Bo‘lim yetakchilarga ochiq' : 'Bo‘lim hali yopiq'}</h2>
      <p>{ochiq ? 'Yetakchilar kabinetida “Materiallar” va “Reyting” bo‘limlari ko‘rinadi.' : 'Yetakchilar kabinetida “Materiallar” va “Reyting” bo‘limlari ko‘rinmaydi. Matbuot xizmati xodimlari va vakolatlari tayyor bo‘lgach, oching.'}</p>
      <button type="button" className={`btn btn-sm ${ochiq ? 'btn-ghost' : 'btn-primary'}`} disabled={pending} onClick={() => ochiq && !sorash ? setSorash(true) : start(async () => {
        setX(await safeCall(() => materialBolimi(!ochiq), XATO))
        setSorash(false)
        router.refresh()
      })}>{sorash ? 'Ha, hamma yetakchilar uchun yopilsin' : ochiq ? 'Bo‘limni yopish' : 'Bo‘limni ochish'}</button>
      {sorash && <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSorash(false)}>Bekor qilish</button>}
      {x && <p className={x.ok ? 'mtp__ok' : 'err'} role="status">{x.message}</p>}
    </section>
  )
}

export function Vakolatlar({ l }: { l: { id: number; name: string; ha: boolean; muddat: string }[] }) {
  const router = useRouter()
  const [muddat, setMuddat] = useState<Record<number, string>>({})
  const [x, setX] = useState<X | null>(null)
  const [pending, start] = useTransition()
  const bajar = (id: number, ha: boolean) => start(async () => {
    setX(await safeCall(() => vakolatBer(id, ha, muddat[id] ?? ''), XATO))
    router.refresh()
  })
  return (
    <section className="card mtp">
      <h2>E’lon qilish vakolati</h2>
      <p>Muharrir materialni tekshiradi, tahrirlaydi va qaytaradi. E’lon qilish va rad etish uchun vakolat kerak: matbuot xizmati rahbariga muddatsiz, o‘rinbosarga muddat bilan bering.</p>
      {l.length ? l.map((u) => (
        <div key={u.id} className="mtp__v">
          <b>{u.name}</b>
          <span>{u.ha ? (u.muddat ? `Vakolati bor, ${u.muddat} gacha` : 'Vakolati bor') : 'Vakolati yo‘q'}</span>
          {!u.ha && <SanaVaqt value={muddat[u.id] ?? ''} onChange={(v) => setMuddat({ ...muddat, [u.id]: v })} placeholder="Muddati (ixtiyoriy)" />}
          <button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => bajar(u.id, !u.ha)}>{u.ha ? 'Vakolatni olish' : 'Vakolat berish'}</button>
        </div>
      )) : <p>Muharrir roli bor xodim yo‘q. Uni “Foydalanuvchilar” bo‘limida qo‘shing.</p>}
      {x && <p className={x.ok ? 'mtp__ok' : 'err'} role="status">{x.message}</p>}
    </section>
  )
}
