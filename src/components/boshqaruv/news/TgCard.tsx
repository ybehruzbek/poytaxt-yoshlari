'use client'

import { useState } from 'react'

import { sendNewsTelegram, type TgOutcome, updateNewsTelegram } from '@/lib/boshqaruv/news-actions'
import { footerText } from '@/lib/tg/footer'

import { xato } from '../amal'

/** Telegram kanal holati (lib/boshqaruv/news.ts → formInit().tg) */
export type TgInit = { enabled: boolean; sentAt: string | null; url: string | null; fromChannel: boolean }

type Props = {
  id: number | null
  status: 'draft' | 'published'
  init: TgInit
  /** saqlash natijasida kelgan yangi holat (NewsForm uzatadi) */
  last: TgOutcome | null
  send: boolean
  text: string
  title: string
  excerpt: string
  publishedAt: string
  hasImage: boolean
  dirty: boolean
  onSend: (v: boolean) => void
  onText: (v: string) => void
  say: (t: string, bad?: boolean) => void
  /** yuborish yozuvning o‘zini ham yangilaydi: shakl keyingi saqlashda buni boshqa xodimning tahriri deb hisoblamasin */
  onSaqlandi: (updatedAt: string) => void
}

const MAX = 900
const pad = (n: number) => String(n).padStart(2, '0')
const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const when = (iso: string) => {
  const d = new Date(iso)
  return `${d.getDate()}-${OY[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/**
 * “Telegram kanal” kartochkasi: e'lon qilinganda kanalga qisqa matn + rasm + “Saytda o‘qish” tugmasi ketadi.
 * Matn bo'sh bo'lsa qisqa matn (excerpt) olinadi. Yuborilgach — holat va “Kanaldagi postni yangilash”.
 */
export function TgCard(p: Props) {
  const [busy, setBusy] = useState<null | 'send' | 'update'>(null)
  const [sent, setSent] = useState<{ at: string; url: string | null } | null>(p.init.sentAt ? { at: p.init.sentAt, url: p.init.url } : null)
  const [fail, setFail] = useState<string | null>(null)
  // “hozir” — kartochka ochilgan payt (render paytida soat o'qilmaydi)
  const [now] = useState(() => Date.now())

  // saqlash natijasi kelganda holatni yangilash (render paytida — effektsiz)
  const [seen, setSeen] = useState<TgOutcome | null>(null)
  if (p.last && p.last !== seen) {
    setSeen(p.last)
    if (p.last.ok) {
      setSent({ at: p.last.sentAt, url: p.last.url })
      setFail(null)
    } else setFail(p.last.message)
  }

  const body = p.text.trim() || p.excerpt.trim()
  const future = new Date(p.publishedAt).getTime() > now + 60_000

  const run = async (kind: 'send' | 'update') => {
    if (!p.id) return
    setBusy(kind)
    const r = await (kind === 'send' ? sendNewsTelegram(p.id) : updateNewsTelegram(p.id)).catch(xato)
    setBusy(null)
    if (r.ok) {
      if (r.updatedAt) p.onSaqlandi(r.updatedAt)
      if (kind === 'send') setSent({ at: r.sentAt, url: r.url })
      setFail(null)
      p.say(kind === 'send' ? 'Kanalga yuborildi' : 'Kanaldagi post yangilandi')
    } else {
      setFail(r.message)
      p.say(r.message, true)
    }
  }

  if (p.init.fromChannel)
    return (
      <section className="card tg-card">
        <h3>Telegram kanal</h3>
        <p className="help">Bu yangilik kanaldan avtomatik olingan — kanalga qayta yuborilmaydi.</p>
      </section>
    )

  return (
    <section className="card tg-card">
      <h3>Telegram kanal</h3>
      {!p.init.enabled && <p className="tg-warn">Bot hali ulanmagan — sozlamalarga TG_BOT_TOKEN qo‘shilgach ishlaydi.</p>}

      {sent ? (
        <div className="tg-done">
          <p>
            ✓ Kanalga yuborildi · {when(sent.at)}
            {sent.url && (
              <>
                {' · '}
                <a href={sent.url} target="_blank" rel="noopener noreferrer">
                  Postni ochish
                </a>
              </>
            )}
          </p>
          <button type="button" className="btn btn-sm btn-ghost" disabled={busy !== null || p.dirty || !p.init.enabled} onClick={() => run('update')} title={p.dirty ? 'Avval o‘zgarishlarni saqlang' : undefined}>
            {busy === 'update' ? 'Yangilanmoqda…' : 'Kanaldagi postni yangilash'}
          </button>
        </div>
      ) : (
        <>
          <label className="switch-row" htmlFor="f-tgsend">
            <input id="f-tgsend" type="checkbox" className="switch" checked={p.send} onChange={(e) => p.onSend(e.target.checked)} />
            <span>E’lon qilinganda kanalga ham yuborish</span>
          </label>
          {p.send && (
            <>
              <div className="f">
                <label className="lbl" htmlFor="f-tgtext">
                  Kanal uchun qisqa matn
                </label>
                <textarea
                  id="f-tgtext"
                  className="inp"
                  rows={4}
                  maxLength={MAX}
                  value={p.text}
                  placeholder={p.excerpt || 'Bo‘sh qolsa — qisqa matn olinadi'}
                  onChange={(e) => p.onText(e.target.value)}
                />
                <p className="help tg-count">
                  2–3 gap: qiziqtirsin, lekin hammasini aytmasin — to‘liq maqola saytda. {p.text.length}/{MAX}
                </p>
              </div>
              {/* kanalda qanday ko'rinishi */}
              <div className="tg-prev" aria-label="Kanalda ko‘rinishi">
                {p.hasImage && <div className="tg-prev-img">Rasm</div>}
                <div className="tg-prev-body">
                  <b>{p.title || 'Sarlavha'}</b>
                  {body && <p>{body.length > 220 ? `${body.slice(0, 220)}…` : body}</p>}
                  <p className="tg-prev-link">👉 Batafsil — yoshkent.uz</p>
                  <p className="tg-prev-foot">{footerText()}</p>
                </div>
                <div className="tg-prev-btn">📖 Saytda to‘liq o‘qish</div>
              </div>
              {p.status === 'published' && p.id && !future ? (
                <button type="button" className="btn btn-sm btn-primary btn-tg" disabled={busy !== null || p.dirty || !p.init.enabled} onClick={() => run('send')} title={p.dirty ? 'Avval o‘zgarishlarni saqlang' : undefined}>
                  {busy === 'send' ? 'Yuborilmoqda…' : fail ? 'Qayta urinish' : 'Hozir kanalga yuborish'}
                </button>
              ) : (
                <p className="help">{future ? 'Belgilangan vaqt kelganda kanalga o‘zi yuboriladi.' : '“E’lon qilish” bosilganda kanalga yuboriladi.'}</p>
              )}
            </>
          )}
        </>
      )}
      {fail && <p className="f-err">{fail}</p>}
    </section>
  )
}
