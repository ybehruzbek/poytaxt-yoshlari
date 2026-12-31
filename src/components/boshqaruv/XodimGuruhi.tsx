'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'

import { xodimBolim, xodimSinovi, xodimUlash, xodimUzish } from '@/lib/boshqaruv/xodim-actions'
import type { XodimHolati } from '@/lib/tgchat/xodim'
import { BOLIMLAR } from '@/lib/tgchat/xodim-matn'

import { xato } from './amal'

/** Xodimlar guruhi: ulash bosqichlari, holati va qaysi xabarlar borishi */
/** Panelda bo‘lim nomi belgisiz: rangli belgi faqat Telegram guruhining o‘zida turadi */
const nomi = (t: string) => t.replace(/^[^\p{L}]+/u, '')

export function XodimGuruhi({ holat }: { holat: XodimHolati }) {
  const router = useRouter()
  const [ulash, setUlash] = useState<{ url: string; kod: string } | null>(null)
  const [xabar, setXabar] = useState<{ t: string; ok: boolean } | null>(null)
  const [sora, setSora] = useState(false)
  const [pending, start] = useTransition()
  const tayyor = !!holat && holat.mavzular === holat.jami
  const kalit = `${holat?.nom ?? ''}:${holat?.mavzular ?? 0}`
  const [oldingi, setOldingi] = useState(kalit)
  // guruh ulangach, ko‘rsatma o‘zi yopiladi
  if (kalit !== oldingi) {
    setOldingi(kalit)
    if (tayyor) setUlash(null)
  }
  useEffect(() => {
    if (!ulash) return
    const t = setInterval(() => router.refresh(), 4000)
    return () => clearInterval(t)
  }, [ulash, router])

  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await f().catch(xato)
      setXabar({ t: r.message, ok: r.ok })
      setSora(false)
      router.refresh()
    })
  const boshla = () =>
    start(async () => {
      setXabar(null)
      const r = await xodimUlash().catch(xato)
      if (r.ok) setUlash({ url: r.url, kod: r.kod })
      else setXabar({ t: r.message, ok: false })
    })

  return (
    <div className="xg">
      <section className="card xg__k">
        <div className="xg__bosh">
          <div>
            <h2>{holat ? holat.nom : 'Guruh ulanmagan'}</h2>
            <span className={`pill t-${tayyor ? 'green' : 'orange'}`}>{tayyor ? 'Ishlayapti' : holat ? `Bo‘limlar: ${holat.mavzular} / ${holat.jami}` : 'Ulanmagan'}</span>
          </div>
          <div className="xg__amal">
            {holat && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bajar(xodimSinovi)}>
                Sinov xabari
              </button>
            )}
            {!ulash && (
              <button type="button" className={`btn btn-sm ${holat ? 'btn-ghost' : 'btn-primary'}`} disabled={pending} onClick={boshla}>
                {holat ? 'Guruhni almashtirish' : 'Guruhni ulash'}
              </button>
            )}
            {holat &&
              (sora ? (
                <span className="pub-confirm">
                  Guruh uzilsinmi?
                  <button type="button" className="btn btn-sm btn-red" disabled={pending} onClick={() => bajar(xodimUzish)}>
                    Ha, uzish
                  </button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSora(false)}>
                    Yo‘q
                  </button>
                </span>
              ) : (
                <button type="button" className="ix__del" onClick={() => setSora(true)}>
                  Uzish
                </button>
              ))}
          </div>
        </div>
        {holat && !tayyor && <p>Guruh sozlamalarida “Mavzular”ni yoqing va botga “Mavzularni boshqarish” huquqini bering. Bo‘limlar bir necha daqiqada o‘zi ochiladi.</p>}
        {xabar && (
          <p className={xabar.ok ? 'xg__ok' : 'xg__xato'} role="status">
            {xabar.t}
          </p>
        )}
        {ulash && (
          <div className="xg__ulash">
            <ol>
              <li>Telegramda yangi yopiq guruh oching, masalan “Yoshkent”.</li>
              <li>Guruh sozlamalarida “Mavzular”ni yoqing.</li>
              <li>
                <a className="btn btn-primary btn-sm" href={ulash.url} target="_blank" rel="noopener noreferrer">
                  Botni guruhga qo‘shish
                </a>
              </li>
              <li>Ro‘yxatdan shu guruhni tanlab, botni administrator qilib tasdiqlang.</li>
            </ol>
            <p>
              Bot guruhda bo‘lsa yoki ulanmasa, xodimlar guruhiga shu buyruqni yozing: <code>/ulash {ulash.kod}</code>. Kod bir soat amal qiladi. Uni volontyorlar guruhiga yozmang.
            </p>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUlash(null)}>
              Yopish
            </button>
          </div>
        )}
      </section>

      <section className="card xg__k">
        <h2>Guruhga boradigan xabarlar</h2>
        <ul className="xg__l">
          {BOLIMLAR.map((b) => (
            <li key={b.k}>
              <label>
                <input type="checkbox" checked={!holat?.ochirilgan.includes(b.k)} disabled={!holat || pending} onChange={(e) => bajar(() => xodimBolim(b.k, e.target.checked))} />
                <span>
                  <b>{nomi(b.t)}</b>
                  {b.d}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="card xg__k">
        <h2>Kim nimani ko‘radi</h2>
        <p>Guruhga qo‘shilgan har bir odam hamma bo‘limni ko‘radi: ariza beruvchining ismi, o‘qish yoki ish joyi va ariza turi. Faqat ishonchli xodimlarni qo‘shing.</p>
        <p>Telefon, elektron pochta, surat va murojaat matni guruhga yuborilmaydi. “Panelda ochish” tugmasi faqat paneldagi hisobi bor xodimga ishlaydi.</p>
        <p>
          Guruhda <code>/holat</code> yozilsa, hozirgi holat, <code>/hafta</code> yozilsa, oxirgi 7 kunlik hisobot keladi.
        </p>
      </section>
    </div>
  )
}
