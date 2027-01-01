'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

import { elonYubor } from '@/app/(yetakchi)/amallar'
import { NET_ERR, safeCall } from '@/lib/net'

const MB = 1024 * 1024
const hajm = (n: number) => (n >= MB ? `${(n / MB).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

export function ElonForma({ soni, max, faylMax, bugun }: { soni: number; max: number; faylMax: number; bugun: boolean }) {
  const router = useRouter()
  const [matn, setMatn] = useState('')
  const [fayl, setFayl] = useState<{ f: File; rasm: string } | null>(null)
  const [sora, setSora] = useState(false)
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const tanlagich = useRef<HTMLInputElement>(null)
  useEffect(() => () => void (fayl?.rasm && URL.revokeObjectURL(fayl.rasm)), [fayl])
  if (bugun && !x?.ok) return <p className="yk-yopiq">Bugungi xabarlar soni tugadi. Keyingisini ertaga yuborishingiz mumkin.</p>

  const chegara = fayl ? faylMax : max
  const tanla = (f?: File) => {
    setSora(false)
    setX(null)
    if (!f) return
    if (f.size > 10 * MB) return setX({ ok: false, message: 'Fayl hajmi 10 MB dan oshmasin. Kattaroq videoni Telegram bot orqali yuboring: /yetakchim, “Hamma a’zoga xabar yuborish”.' })
    setFayl({ f, rasm: f.type.startsWith('image/') ? URL.createObjectURL(f) : '' })
  }
  const yubor = () =>
    start(async () => {
      const fd = new FormData()
      fd.set('matn', matn)
      if (fayl) fd.set('fayl', fayl.f)
      const r = await safeCall(() => elonYubor(fd), { ok: false, message: NET_ERR })
      setX(r)
      setSora(false)
      if (r.ok) (setMatn(''), setFayl(null))
      router.refresh()
    })
  return (
    <form
      method="post"
      className="yk-f"
      onSubmit={(e) => {
        e.preventDefault()
        if (matn.length > chegara) setX({ ok: false, message: `Fayl bilan yuborilganda matn ${faylMax} belgidan oshmasin.` })
        else if (fayl || matn.trim().length >= 10) (setX(null), setSora(true))
        else setX({ ok: false, message: 'E’lon matnini to‘liqroq yozing.' })
      }}
    >
      <label htmlFor="yk-elon">E’lon matni</label>
      <textarea id="yk-elon" rows={7} maxLength={max} value={matn} disabled={pending} placeholder="Nima, qachon va qayerda bo‘lishini yozing" onChange={(e) => (setMatn(e.target.value), setSora(false))} />
      <small className={matn.length > chegara ? 'yk-xato' : undefined}>{matn.length} / {chegara}</small>

      <input ref={tanlagich} type="file" hidden aria-label="Fayl biriktirish" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,.pdf,.doc,.docx,.xls,.xlsx" onChange={(e) => (tanla(e.target.files?.[0]), (e.target.value = ''))} />
      {fayl ? (
        <div className="yk-ilova-f">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {fayl.rasm && <img src={fayl.rasm} alt="" />}
          <p>
            <b>{fayl.f.name}</b>
            <span>{hajm(fayl.f.size)}</span>
          </p>
          <button type="button" className="yk-t is-oq" disabled={pending} onClick={() => (setFayl(null), setSora(false))}>Olib tashlash</button>
        </div>
      ) : (
        <div className="yk-ilova-t">
          <button type="button" className="yk-t is-oq" disabled={pending} onClick={() => tanlagich.current?.click()}>Rasm, video yoki fayl biriktirish</button>
          <small>Bitta fayl, 10 MB gacha: rasm, video, PDF, Word yoki Excel</small>
        </div>
      )}

      {sora ? (
        <div className="yk-tasdiq">
          <p>{`E’lon ${soni} kishiga yuborilsinmi? Yuborilgandan keyin qaytarib bo‘lmaydi.`}{fayl && <span> Nusxasi Sizning Telegramingizga ham keladi.</span>}</p>
          <button type="button" className="yk-t" disabled={pending} onClick={yubor}>{pending ? (fayl ? 'Fayl yuklanmoqda…' : 'Yuborilmoqda…') : 'Ha, yuborilsin'}</button>
          <button type="button" className="yk-t is-oq" disabled={pending} onClick={() => setSora(false)}>Bekor qilish</button>
        </div>
      ) : (
        <button type="submit" className="yk-t" disabled={!soni}>Yuborish</button>
      )}
      {x && <p className={x.ok ? 'yk-ok' : 'yk-xato'} role="status">{x.message}</p>}
    </form>
  )
}
