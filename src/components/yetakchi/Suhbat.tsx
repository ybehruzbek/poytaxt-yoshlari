'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

import { kengashgaUzat, murojaatHolati, xabarYoz } from '@/app/(yetakchi)/amallar'
import { NET_ERR, safeCall } from '@/lib/net'

import { useYangilik } from './yangilik'

export type XabarK = { id: number; dir: 'azo' | 'yetakchi' | 'tizim'; text: string; soat: string; kun: string; fayl: string; tur: string; xato: boolean }
type P = { /** oynaning hozirgi belgisi (lib/yetakchi/belgi.ts) */ belgi?: string; suhbat?: number; azo?: number; l: XabarK[]; asos: string; yopiq?: string }

/** Yozishma oynasi: xabarlar va yozish qatori. Yangi xabar 8 soniyada ko‘rinadi */
export function Suhbat({ belgi, suhbat, azo, l, asos, yopiq }: P) {
  const router = useRouter()
  const oxir = useRef<HTMLDivElement>(null)
  const forma = useRef<HTMLFormElement>(null)
  const [xato, setXato] = useState('')
  const [fayl, setFayl] = useState('')
  const [pending, start] = useTransition()
  const soni = l.length
  useEffect(() => {
    oxir.current?.scrollIntoView({ block: 'end' })
  }, [soni])
  useYangilik(suhbat ? `suhbat=${suhbat}` : null, belgi ?? '', 8000)
  const yubor = () => {
    const f = forma.current
    if (!f || pending) return
    const fd = new FormData(f)
    if (suhbat) fd.set('suhbat', String(suhbat))
    else fd.set('azo', String(azo))
    start(async () => {
      setXato('')
      const r = await safeCall(() => xabarYoz(fd), { ok: false, message: NET_ERR } as Awaited<ReturnType<typeof xabarYoz>>, fd)
      if (!r.ok) setXato(r.message)
      if (!r.ok && !r.id) return
      f.reset()
      setFayl('')
      if (!suhbat && r.id) router.replace(`${asos}/xabarlar/${r.id}`)
      else router.refresh()
    })
  }
  return (
    <>
      <div className="yk-yozuv" tabIndex={0} role="log" aria-label="Yozishma">
        {!l.length && <p className="yk-bosh-j">Hali xabar yo‘q. Birinchi xabarni yozing, a’zoga Telegram bot orqali yetkaziladi.</p>}
        {l.map((x, i) => (
          <div key={x.id} className={`yk-x is-${x.dir}`}>
            {x.kun !== l[i - 1]?.kun && <time>{x.kun}</time>}
            <div>
              {x.fayl && x.tur === 'rasm' ? (
                <a href={`/api/yetakchi/fayl/${x.id}`} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/yetakchi/fayl/${x.id}`} alt={x.fayl} loading="lazy" />
                </a>
              ) : x.fayl && x.tur === 'ovoz' ? (
                <audio controls preload="none" src={`/api/yetakchi/fayl/${x.id}`} />
              ) : x.fayl ? (
                <a href={`/api/yetakchi/fayl/${x.id}`} target="_blank" rel="noopener noreferrer">{x.fayl}</a>
              ) : null}
              {x.text && <p data-asl={x.dir === 'tizim' ? undefined : ''}>{x.text}</p>}
              {x.dir !== 'tizim' && <small>{x.soat}{x.dir === 'yetakchi' && (x.xato ? ', yetkazilmadi' : ', yetkazildi')}</small>}
            </div>
          </div>
        ))}
        <div ref={oxir} />
      </div>
      {xato && <p className="yk-xato" role="alert">{xato}</p>}
      {yopiq ? (
        <p className="yk-yopiq">{yopiq}</p>
      ) : (
        <form ref={forma} className="yk-yoz" method="post" onSubmit={(e) => (e.preventDefault(), yubor())}>
          <label className="yk-t is-oq" title="Fayl biriktirish">
            {fayl ? `${fayl.slice(0, 14)}${fayl.length > 14 ? '…' : ''}` : 'Fayl'}
            <input type="file" name="fayl" accept="image/jpeg,image/png,image/webp,.pdf,.doc,.docx,.xls,.xlsx" onChange={(e) => setFayl(e.target.files?.[0]?.name ?? '')} />
          </label>
          <textarea name="matn" rows={1} maxLength={3000} placeholder="Xabar yozing" aria-label="Xabar" onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer: fine)').matches && (e.preventDefault(), yubor())} />
          <button type="submit" className="yk-t" disabled={pending}>{pending ? 'Yuborilmoqda…' : 'Yuborish'}</button>
        </form>
      )}
    </>
  )
}

/** Murojaat va suhbat ustidagi amallar */
export function SuhbatAmal({ id, murojaat, holat }: { id: number; murojaat: boolean; holat: string }) {
  const router = useRouter()
  const [sora, setSora] = useState(false)
  const [yop, setYop] = useState(false)
  const [izoh, setIzoh] = useState('')
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await safeCall(f, { ok: false, message: NET_ERR })
      setX(r)
      if (r.ok) (setSora(false), setYop(false))
      router.refresh()
    })
  if (holat === 'kengashda') return x && <p className="yk-ok" role="status">{x.message}</p>
  return (
    <div className="yk-samal">
      {yop ? (
        <div className="yk-uzat">
          <label htmlFor="yk-natija">Natijasi: nima qilindi va qanday javob berildi</label>
          <textarea id="yk-natija" rows={3} maxLength={1500} value={izoh} onChange={(e) => setIzoh(e.target.value)} />
          <small>Natija a’zoga yuboriladi va Kengashga ham ko‘rinadi.</small>
          <span>
            <button type="button" className="yk-t is-kich" disabled={pending || izoh.trim().length < 10} onClick={() => bajar(() => murojaatHolati(id, 'yopildi', izoh))}>Yopish</button>
            <button type="button" className="yk-t is-oq is-kich" onClick={() => setYop(false)}>Bekor qilish</button>
          </span>
        </div>
      ) : sora ? (
        <div className="yk-uzat">
          <label htmlFor="yk-izoh">Kengashga izoh (ixtiyoriy)</label>
          <textarea id="yk-izoh" rows={2} maxLength={500} value={izoh} onChange={(e) => setIzoh(e.target.value)} />
          <small>Kengashga a’zoning ismi, telefoni va yozganlari boradi, a’zoga bu haqda xabar beriladi.</small>
          <span>
            <button type="button" className="yk-t is-kich" disabled={pending} onClick={() => bajar(() => kengashgaUzat(id, izoh))}>Uzatish</button>
            <button type="button" className="yk-t is-oq is-kich" onClick={() => setSora(false)}>Bekor qilish</button>
          </span>
        </div>
      ) : (
        <span>
          {murojaat && holat === 'yopildi' && <button type="button" className="yk-t is-oq is-kich" disabled={pending} onClick={() => bajar(() => murojaatHolati(id, 'jarayonda'))}>Qayta ochish</button>}
          {murojaat && holat !== 'yopildi' && <button type="button" className="yk-t is-oq is-kich" onClick={() => (setYop(true), setIzoh(''))}>Natija yozib yopish</button>}
          {murojaat && holat !== 'yopildi' && <button type="button" className="yk-t is-oq is-kich" onClick={() => setSora(true)}>Kengashga uzatish</button>}
        </span>
      )}
      {x && <p className={x.ok ? 'yk-ok' : 'yk-xato'} role="status">{x.message}</p>}
    </div>
  )
}
