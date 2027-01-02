'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { tuzilmaBirga, tuzilmaEslat, tuzilmaLogosiz, tuzilmaQaytaYubor, tuzilmaTushuntir } from '@/lib/boshqaruv/tuzilma-actions'
import { NET_ERR, safeCall } from '@/lib/net'

type R = { ok: boolean; message: string }
function useBos() {
  const router = useRouter()
  const [x, setX] = useState<R | null>(null)
  const [pending, start] = useTransition()
  const bos = (f: () => Promise<R>) => start(async () => { const r = await safeCall(f, { ok: false, message: NET_ERR }); setX(r); if (r.ok) router.refresh() })
  return { pending, bos, xabar: x && <p className={x.ok ? 'tz-ok' : 'err'} role={x.ok ? 'status' : 'alert'}>{x.message}</p> }
}

/** Yetakchisi tasdiqlagan arizalarga bir yo‘la guvohnoma berish */
export function BirgaBerish({ idlar }: { idlar: number[] }) {
  const { pending, bos, xabar } = useBos()
  const [sora, setSora] = useState(false)
  return (
    <div className="tz-birga">
      <p>{`Yoshlar yetakchisi tasdiqlagan arizalar: ${idlar.length} ta. Ularga bir yo‘la guvohnoma berish mumkin.`}</p>
      {sora ? (
        <span>
          <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={() => bos(() => tuzilmaBirga(idlar))}>{pending ? 'Berilmoqda…' : `Ha, ${idlar.length} ta guvohnoma berilsin`}</button>
          <button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => setSora(false)}>Bekor qilish</button>
        </span>
      ) : <button type="button" className="btn btn-sm btn-primary" onClick={() => setSora(true)}>Hammasiga guvohnoma berish</button>}
      {xabar}
    </div>
  )
}
/** Yetakchiga eslatma; u tizimda hali yo‘q bo‘lsa, tuzilma rahbarlariga holat tushuntiriladi. Ikkalasi ham bir kunda bir marta */
export function Eslatish({ joy, bor }: { joy: string; bor: boolean }) {
  const { pending, bos, xabar } = useBos()
  return <span className="tz-eslat"><button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => bos(() => (bor ? tuzilmaEslat(joy) : tuzilmaTushuntir(joy)))}>{bor ? 'Yetakchiga eslatish' : 'Rahbarlarga tushuntirish yuborish'}</button>{xabar}</span>
}
export function QaytaYuborish({ id }: { id: number }) {
  const { pending, bos, xabar } = useBos()
  return <><button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => bos(() => tuzilmaQaytaYubor(id))}>{pending ? 'Yuborilmoqda…' : 'Telegramga qayta yuborish'}</button>{xabar}</>
}
/** Logotip o‘rniga surat yuklangan bo‘lsa. Rasm butunlay o‘chadi, shuning uchun tasdiq so‘raladi */
export function LogoOlish({ id }: { id: number }) {
  const { pending, bos, xabar } = useBos()
  const [sora, setSora] = useState(false)
  return (
    <div className="tz-logo-ol">
      {sora ? (
        <>
          <p>Rasm o‘chiriladi, rahbarga qanday logotip kerakligi Telegramda tushuntiriladi.</p>
          <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={() => bos(() => tuzilmaLogosiz(id))}>{pending ? 'Olib tashlanmoqda…' : 'Ha, olib tashlansin'}</button>{' '}
          <button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => setSora(false)}>Bekor qilish</button>
        </>
      ) : <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSora(true)}>Bu logotip emas</button>}
      {xabar}
    </div>
  )
}
