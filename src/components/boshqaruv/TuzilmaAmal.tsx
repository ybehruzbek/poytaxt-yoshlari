'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { tuzilmaChiqar, tuzilmaQaytar, tuzilmaRahbari, tuzilmaRoyxatga } from '@/lib/boshqaruv/tuzilma-actions'
import { NET_ERR, safeCall } from '@/lib/net'

type R = { ok: boolean; message: string }
type Oyna = '' | 'ha' | 'tuzatish' | 'rad' | 'chiqar' | 'rahbar'
const MATN: Record<Exclude<Oyna, ''>, { savol: string; tugma: string; qizil?: boolean; sabab?: boolean }> = {
  ha: { savol: 'Tuzilma ro‘yxatga olinadi, guvohnomasi rahbarining Telegramiga boradi va saytda sahifasi ochiladi. Davom etilsinmi?', tugma: 'Ha, guvohnoma berilsin' },
  tuzatish: { savol: 'Nimani tuzatish kerakligini yozing: u rahbarga yuboriladi.', tugma: 'Tuzatishga qaytarish', sabab: true },
  rad: { savol: 'Rad etish sababini yozing: u rahbarga yuboriladi.', tugma: 'Rad etish', qizil: true, sabab: true },
  chiqar: { savol: 'Tuzilma sahifasi yopiladi, guvohnomasi bekor bo‘ladi. Sababini yozing.', tugma: 'Ro‘yxatdan chiqarish', qizil: true, sabab: true },
  rahbar: { savol: 'Yangi rahbarning Ittifoq guvohnomasi raqamini yozing. A’zo bo‘lmasa, botda tasdiqlangan telefon raqami va ismini yozing. Tuzilma kabineti unga o‘tadi.', tugma: 'Tasdiqlash' },
}

/** Tuzilma bo‘yicha qarorlar: ariza uchun yoki ro‘yxatdan o‘tgani uchun */
export function TuzilmaAmal({ id, royxatda, ogoh, tosiq, ozi }: { id: number; royxatda: boolean; /** ro‘yxatdan o‘tkazib bo‘lmasligi sababi */ tosiq?: string; /** yetakchi yo‘q: Kengash o‘zi tekshirganini belgilaydi */ ozi?: string; /** qarordan oldin aytiladigan gap */ ogoh?: string }) {
  const router = useRouter()
  const [o, setO] = useState<Oyna>('')
  const [sabab, setSabab] = useState('')
  const [azo, setAzo] = useState('')
  const [ism, setIsm] = useState('')
  const [tek, setTek] = useState(false)
  const [x, setX] = useState<R | null>(null)
  const [pending, start] = useTransition()
  const bajar = () =>
    start(async () => {
      const r = await safeCall(() => (o === 'ha' ? tuzilmaRoyxatga(id, tek) : o === 'chiqar' ? tuzilmaChiqar(id, sabab) : o === 'rahbar' ? tuzilmaRahbari(id, azo, ism) : tuzilmaQaytar(id, o === 'rad' ? 'rad' : 'tuzatish', sabab)), { ok: false, message: NET_ERR })
      setX(r)
      if (!r.ok) return
      setO('')
      router.refresh()
    })
  const och = (v: Oyna) => (setSabab(''), setX(null), setO(v))
  const m = o ? MATN[o] : null
  return (
    <div className="yks__t">
      {m ? (
        <>
          <p>{o === 'ha' && ogoh ? `${ogoh} ` : ''}{m.savol}</p>
          {o === 'ha' && ozi && <label className="chk"><input type="checkbox" checked={tek} onChange={(e) => setTek(e.target.checked)} /> {ozi} Tuzilma borligini, rahbarini va ma’lumotlarini tekshirdim.</label>}
          {m.sabab && <textarea className="inp" rows={2} maxLength={500} value={sabab} aria-label="Sababi" onChange={(e) => setSabab(e.target.value)} />}
          {o === 'rahbar' && (
            <>
              <input className="inp" value={azo} aria-label="Yangi rahbarning guvohnoma yoki telefon raqami" placeholder="2026-00001 yoki +998 90 123 45 67" maxLength={24} onChange={(e) => setAzo(e.target.value)} />
              <input className="inp" value={ism} aria-label="Familiyasi, ismi, otasining ismi" placeholder="A’zo bo‘lmasa: familiyasi, ismi, otasining ismi" maxLength={120} onChange={(e) => setIsm(e.target.value)} />
            </>
          )}
          <button type="button" className={`btn btn-sm ${m.qizil ? 'btn-red' : 'btn-primary'}`} disabled={pending || (o === 'rahbar' && !azo) || (o === 'ha' && !!ozi && !tek)} onClick={bajar}>{m.tugma}</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setO('')}>Bekor qilish</button>
        </>
      ) : royxatda ? (
        <>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => och('rahbar')}>Rahbarni almashtirish</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => och('chiqar')}>Ro‘yxatdan chiqarish</button>
        </>
      ) : (
        <>
          {tosiq ? <p>{tosiq}</p> : <button type="button" className="btn btn-sm btn-primary" onClick={() => och('ha')}>Guvohnoma berish</button>}
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => och('tuzatish')}>Tuzatishga qaytarish</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => och('rad')}>Rad etish</button>
        </>
      )}
      {x && <p className={x.ok ? undefined : 'err'} role={x.ok ? 'status' : 'alert'}>{x.message}</p>}
    </div>
  )
}
