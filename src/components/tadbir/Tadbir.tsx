'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { davomatSkaner, tadbirFikr, tadbirJavob, tadbirTaklifi } from '@/app/(frontend)/actions/tadbir'
import { webApp } from '@/components/telegram/ilova'
import { NET_ERR, safeCall } from '@/lib/net'
import type { TadbirMalumoti } from '@/lib/tadbir/korish'

import './tadbir.css'

type R = { ok: boolean; message: string }
const Xabar = ({ r }: { r: R | null }) => (r ? <p className={r.ok ? 'td-ok' : 'td-er'} role="status">{r.message}</p> : null)

/** Tadbir sahifasi: ma’lumot, javob, kirish kodi, do‘stini chaqirish, davomat va fikr. Kabinetda ham, bot havolasida ham shu */
export function Tadbir({ t }: { t: TadbirMalumoti }) {
  const router = useRouter()
  const [r, setR] = useState<R | null>(null)
  const [nusxa, setNusxa] = useState(false)
  const [shakl, setShakl] = useState(t.malumot && (t.keldi || t.holat === 'boradi'))
  const [pending, start] = useTransition()
  const javob = (boradi: boolean, m?: { ism: string; joy: string; tel: string }) =>
    start(async () => {
      const x = await safeCall(() => tadbirJavob(t.id, boradi, m), { ok: false, message: NET_ERR })
      setR(x)
      if (x.ok) {
        setShakl(false)
        router.refresh()
      }
    })
  const borman = () => (t.malumot ? setShakl(true) : javob(true))
  const ulash = t.dost && `https://t.me/share/url?url=${encodeURIComponent(t.dost.havola)}&text=${encodeURIComponent(t.dost.matn)}`
  return (
    <div className="td">
      <section className="td-k">
        <h2>{t.title}</h2>
        {t.text && <p className="td-m">{t.text}</p>}
        <dl className="td-dl">
          <div><dt>Sanasi</dt><dd>{t.kun}</dd></div>
          <div><dt>Vaqti</dt><dd>{`${t.soat}–${t.tugash}`}</dd></div>
          <div><dt>Joyi</dt><dd>{t.xarita ? <a href={t.xarita} target="_blank" rel="noopener noreferrer">{t.joy}</a> : t.joy}</dd></div>
          {t.ochiq && t.qolgan !== null && <div><dt>Bo‘sh joylar</dt><dd>{t.qolgan || 'Joylar to‘lgan'}</dd></div>}
        </dl>
        {t.bekor && <p className="td-er">Tadbir bekor qilingan.</p>}
        {t.keldi && <p className="td-ok">Kelganingiz tasdiqlangan.</p>}
        {t.holat === 'navbat' && t.rad && <p className="td-iz">Siz navbatdasiz. Joy bo‘shasa, botda xabar beramiz.</p>}
        {(t.ochiq || t.rad) && !t.keldi && !shakl && (
          <div className="td-t">
            {t.holat !== 'boradi' && t.holat !== 'navbat' && <button type="button" className="td-b is-s" disabled={pending} onClick={borman}>Boraman</button>}
            {t.holat !== 'bormaydi' && <button type="button" className="td-b" disabled={pending} onClick={() => javob(false)}>{t.holat === 'taklif' ? 'Borolmayman' : 'Bora olmayapman'}</button>}
          </div>
        )}
        {shakl && (
          <form
            className="td-f"
            method="post"
            onSubmit={(e) => {
              e.preventDefault()
              const fd = new FormData(e.currentTarget)
              const q = (k: string) => String(fd.get(k) ?? '')
              javob(true, { ism: q('ism'), joy: q('joy'), tel: q('tel') })
            }}
          >
            <label>Familiya va ismingiz<input name="ism" maxLength={120} autoComplete="name" required /></label>
            <label>O‘qish yoki ish joyingiz<input name="joy" maxLength={160} required /></label>
            {!t.telBor && <label>Telefon raqamingiz<input name="tel" type="tel" inputMode="tel" placeholder="+998" maxLength={30} required /></label>}
            <p className="td-iz">Ma’lumotlaringiz faqat shu tadbir ro‘yxati uchun ishlatiladi.</p>
            <button type="submit" className="td-b is-s" disabled={pending}>{pending ? 'Saqlanmoqda…' : 'Ro‘yxatga yozilaman'}</button>
          </form>
        )}
        <Xabar r={r} />
      </section>
      {t.skaner && <Skaner id={t.id} />}
      {t.qr && (
        <section className="td-k td-qr">
          <h3>Kirish kodingiz</h3>
          {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy kod, tashqariga chiqmaydi */}
          <img src={t.qr} width={260} height={260} alt="Shaxsiy kirish kodi" />
          <p className="td-iz">Kiraverishda ko‘rsating. Kod faqat Siz uchun, boshqalarga yubormang.</p>
        </section>
      )}
      {t.dost && (
        <section className="td-k">
          <h3>Do‘stingizni chaqiring</h3>
          <p className="td-iz">Havolani yuboring. Do‘stingiz tadbirga kelsa, obro‘ ballingiz oshadi. U a’zo bo‘lmasa ham yozila oladi.</p>
          <div className="td-t">
            <a className="td-b is-s" href={ulash!} target="_blank" rel="noopener noreferrer">Telegramda yuborish</a>
            <button type="button" className="td-b" onClick={() => void navigator.clipboard.writeText(`${t.dost!.matn}\n${t.dost!.havola}`).then(() => setNusxa(true), () => null)}>{nusxa ? 'Nusxalandi' : 'Havolani nusxalash'}</button>
          </div>
          {t.dostlar.length > 0 && <ul className="td-l td-dl">{t.dostlar.map((d, i) => <li key={i}><b>{d.ism}</b><span className="td-iz">{d.holat}</span></li>)}</ul>}
        </section>
      )}
      {t.keldi && t.otgan && <Fikr t={t} />}
    </div>
  )
}

function Fikr({ t }: { t: TadbirMalumoti }) {
  const [b, setB] = useState(t.baho)
  const [r, setR] = useState<R | null>(null)
  const [pending, start] = useTransition()
  return (
    <form
      className="td-k"
      method="post"
      onSubmit={(e) => {
        e.preventDefault()
        const f = String(new FormData(e.currentTarget).get('fikr') ?? '')
        start(async () => setR(await safeCall(() => tadbirFikr(t.id, b, f), { ok: false, message: NET_ERR })))
      }}
    >
      <h3>Tadbirni baholang</h3>
      <div className="td-y" role="group" aria-label="Baho">
        {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={b === n} onClick={() => setB(n)}>{n}</button>)}
      </div>
      <div className="td-f">
        <label>Nima yoqdi, nimani yaxshilash kerak<textarea name="fikr" rows={3} maxLength={1000} defaultValue={t.fikr} /></label>
        <button type="submit" className="td-b is-s" disabled={pending || !b}>Yuborish</button>
      </div>
      <Xabar r={r} />
    </form>
  )
}

type Skan = { showScanQrPopup?: (p: { text?: string }, f: (s: string) => boolean | void) => void; closeScanQrPopup?: () => void }
/** Telegram kamerasi ochiq turadi, kodlar ketma-ket o‘qiladi. `belgila` — kim belgilayotganiga qarab: yordamchi yoki xodim */
export function Skaner({ id, belgila = davomatSkaner }: { id: number; belgila?: (id: number, s: string) => Promise<R & { ism?: string; joy?: string; takror?: boolean }> }) {
  const [l, setL] = useState<{ ism: string; joy: string; m: string; ok: boolean }[]>([])
  const [x, setX] = useState('')
  const och = async () => {
    const w = (await webApp()) as Skan | null
    if (!w?.showScanQrPopup || !('TelegramWebviewProxy' in window)) return setX('Kamera Telegram ichida ochiladi. Shu sahifani telefonda bot orqali oching.')
    setX('')
    const oqilgan = new Set<string>()
    w.showScanQrPopup({ text: 'Qatnashchining kirish kodini ramkaga to‘g‘rilang' }, (s) => {
      if (oqilgan.has(s)) return false
      oqilgan.add(s)
      void safeCall(() => belgila(id, s), { ok: false, message: NET_ERR } as Awaited<ReturnType<typeof davomatSkaner>>).then((r) => {
        if (!r.ok) oqilgan.delete(s) // aloqa uzilgan bo‘lsa, qayta o‘qiladi
        setL((q) => [{ ism: r.ism || (r.ok ? 'Ismi yozilmagan' : 'Belgilanmadi'), joy: r.joy ?? '', m: r.message, ok: r.ok && !r.takror }, ...q].slice(0, 30))
      })
      return false // oyna yopilmaydi: keyingi odam navbatda
    })
  }
  return (
    <section className="td-k">
      <h3>Davomat olish</h3>
      <p className="td-iz">Kamera ochiq turadi, kodlarni ketma-ket skanerlang. Natija shu yerda ko‘rinadi.</p>
      <div className="td-t"><button type="button" className="td-b is-s" onClick={() => void och()}>Kamerani ochish</button></div>
      {x && <p className="td-er">{x}</p>}
      {l.length > 0 && <ul className="td-l td-dl">{l.map((q, i) => <li key={l.length - i}><span><b>{q.ism}</b>{q.joy && <><br /><span className="td-iz">{q.joy}</span></>}</span><span className={q.ok ? 'td-ok' : 'td-er'}>{q.m}</span></li>)}</ul>}
    </section>
  )
}

export function TaklifSozlama({ on }: { on: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <label className="kbn-elon">
      <input type="checkbox" checked={on} disabled={pending} onChange={(e) => { const k = e.target.checked; start(async () => { await safeCall(() => tadbirTaklifi(k), { ok: false, message: NET_ERR }); router.refresh() }) }} />
      <span>Tadbir takliflari botga ham kelsin</span>
    </label>
  )
}
