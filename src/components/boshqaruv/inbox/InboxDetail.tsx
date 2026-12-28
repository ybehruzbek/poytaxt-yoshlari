'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import type { InboxItem } from '@/lib/boshqaruv/inbox'
import { deleteInboxItem, saveInboxNote, setInboxStatus } from '@/lib/boshqaruv/inbox-actions'
import { volontyorXabari } from '@/lib/boshqaruv/volontyor-actions'
import type { StatusOpt } from '@/lib/boshqaruv/inbox-config'

import { Icon } from '../Icon'
import { BosqichBlok } from './BosqichBlok'
import { GuvohnomaBlok } from './GuvohnomaBlok'
import { RahbarBlok } from './RahbarBlok'
import { ShaxsBlok } from './ShaxsBlok'
import { TakrorBlok } from './TakrorBlok'
import { YutuqBlok } from './YutuqBlok'
import { VolontyorBlok } from './VolontyorBlok'

/** Matn xatosini atrofidagi matn içida belgilab körsatadi */
function Highlight({ text, context }: { text: string; context: string }) {
  const i = context ? context.indexOf(text) : -1
  if (i < 0) return <mark>{text}</mark>
  return (
    <>
      {context.slice(0, i)}
      <mark>{text}</mark>
      {context.slice(i + text.length)}
    </>
  )
}

/** Tanlangan xabar: holatni bir bosişda almaştiriş, aloqa maʼlumotlari (nusxa oliş), matn, fayl, içki izoh */
export function InboxDetail({ item, statuses, isAdmin, backHref }: { item: InboxItem; statuses: StatusOpt[]; isAdmin: boolean; backHref: string }) {
  const router = useRouter()
  const [status, setStatus] = useState(item.status)
  const [note, setNote] = useState(item.note ?? '')
  const [savedNote, setSavedNote] = useState(item.note ?? '')
  const [toast, setToast] = useState<{ t: string; bad?: boolean } | null>(null)
  const [confirmDel, setConfirmDel] = useState(false)
  const [pending, start] = useTransition()

  const say = (t: string, bad?: boolean) => {
    setToast({ t, bad })
    window.setTimeout(() => setToast(null), 3000)
  }

  const changeStatus = (v: string) => {
    if (v === status) return
    const prev = status
    setStatus(v) // darhol körinadi, xato bölsa qaytariladi
    start(async () => {
      const r = await setInboxStatus(item.slug, item.id, v)
      if (!r.ok) setStatus(prev)
      say(r.message, !r.ok)
      router.refresh()
    })
  }

  const saveNote = () =>
    start(async () => {
      const r = await saveInboxNote(item.slug, item.id, note)
      if (r.ok) setSavedNote(note)
      say(r.message, !r.ok)
    })

  const remove = () =>
    start(async () => {
      const r = await deleteInboxItem(item.slug, item.id)
      if (r.ok) router.replace(backHref)
      else say(r.message, true)
    })

  const copy = async (v: string) => {
    try {
      await navigator.clipboard.writeText(v)
      say('Nusxa olindi')
    } catch {
      say('Nusxa olib bo‘lmadi', true)
    }
  }

  const te = item.textError
  return (
    <article className="card ix">
      <Link href={backHref} className="ix__back" scroll={false}>
        <Icon name="chev" size={16} className="flip" />
        Ro‘yxatga qaytish
      </Link>
      <header className="ix__head">
        <div>
          <h2>{item.title}</h2>
          <p>
            {item.created}
            {item.tag && <span className={`pill no-dot t-${item.tag.tone}`}>{item.tag.t}</span>}
          </p>
        </div>
      </header>

      {!item.rahbar && !item.bosqich && !item.takror && <div className="ix__status" role="radiogroup" aria-label="Holati">
        {statuses.filter((s) => s.v !== 'tekshir').map((s) => (
          <button key={s.v} type="button" role="radio" aria-checked={status === s.v} className={status === s.v ? `is-act t-${s.tone}` : undefined} disabled={pending} onClick={() => changeStatus(s.v)}>
            {status === s.v && <Icon name="check" size={14} />}
            {s.t}
          </button>
        ))}
      </div>}

      {item.fields.length > 0 && (
        <dl className="ix__fields">
          {item.fields.map((f) => (
            <div key={f.t}>
              <dt>{f.t}</dt>
              <dd>
                {f.href ? <a href={f.href} {...(f.href.startsWith('https:') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{f.v}</a> : f.v}
                {f.copy && (
                  <button type="button" className="ix__copy" onClick={() => copy(f.v)} title="Nusxa olish" aria-label={`${f.t}: nusxa olish`}>
                    <Icon name="copy" size={14} />
                  </button>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {item.takror && <TakrorBlok id={item.id} t={item.takror} isAdmin={isAdmin} say={say} />}

      {item.yutuq && <YutuqBlok key={`${item.id}-${item.status}`} id={item.id} status={item.status} y={item.yutuq} say={say} />}

      {item.shaxs && <ShaxsBlok slug={item.slug} id={item.id} jins={item.shaxs.jins} band={item.shaxs.band} say={say} />}

      {item.suhbat && (
        <div className="ix__block">
          <Link className="btn btn-primary btn-sm" href={`/boshqaruv/suhbatlar?id=${item.suhbat.id}`}>
            <Icon name="chat" size={16} />
            Telegramda javob berish: {item.suhbat.kim}
          </Link>
        </div>
      )}

      {item.volontyor && status === 'qabul' && (
        <div className="ix__block">
          <h3>Qabul xabari va guruh havolasi</h3>
          <p>{item.volontyor.yuborilgan ? `Telegram orqali yuborilgan: ${item.volontyor.yuborilgan}` : 'Hali yuborilmagan.'}</p>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await volontyorXabari(item.id).catch(() => ({ ok: false, message: 'Aloqa uzildi. Qayta urinib ko‘ring.' }))
                say(r.message, !r.ok)
                router.refresh()
              })
            }
          >
            {item.volontyor.yuborilgan ? 'Qayta yuborish' : 'Xabarni yuborish'}
          </button>
        </div>
      )}

      {item.guvohnoma && <GuvohnomaBlok key={`${item.guvohnoma.daraja}-${item.guvohnoma.bekor}`} id={item.id} g={item.guvohnoma} isAdmin={isAdmin} say={say} copy={copy} />}

      {item.volGuvohnoma && <VolontyorBlok key={`${item.id}-${item.status}-${item.volGuvohnoma.raqam}-${item.volGuvohnoma.holat}`} id={item.id} g={item.volGuvohnoma} isAdmin={isAdmin} say={say} copy={copy} />}

      {item.rahbar && <RahbarBlok key={`${item.id}-${item.status}-${item.rahbar.bekor}`} id={item.id} status={item.status} r={item.rahbar} isAdmin={isAdmin} say={say} copy={copy} />}

      {item.body && (
        <div className="ix__block">
          <h3>{item.body.t}</h3>
          <p className="ix__body">{item.body.v}</p>
        </div>
      )}

      {item.bosqich && <BosqichBlok key={`${item.id}-${item.status}`} id={item.id} status={item.status} b={item.bosqich} isAdmin={isAdmin} say={say} />}

      {te && (
        <div className="ix__block">
          <h3>Belgilangan matn</h3>
          <p className="ix__body ix__te">
            <Highlight text={te.text} context={te.context} />
          </p>
          {te.comment && (
            <>
              <h3>Foydalanuvchi izohi</h3>
              <p className="ix__body">{te.comment}</p>
            </>
          )}
          <a className="btn btn-ghost btn-sm" href={te.page} target="_blank" rel="noopener noreferrer">
            <Icon name="ext" size={16} />
            Sahifani ochish
          </a>
        </div>
      )}

      {item.file && (
        <div className="ix__block">
          <h3>Biriktirilgan fayl</h3>
          <a className="ix__file" href={item.file.url} target="_blank" rel="noopener noreferrer">
            <Icon name="file" size={22} />
            <span>
              <b>{item.file.name}</b>
              <small>{item.file.size}</small>
            </span>
            <Icon name="ext" size={16} />
          </a>
        </div>
      )}

      {item.note !== null && (
        <div className="ix__block">
          <h3>
            Ichki izoh <small>faqat xodimlar ko‘radi</small>
          </h3>
          <textarea className="inp" rows={3} value={note} maxLength={5000} placeholder="Masalan: 18-noyabr kuni telefon orqali bog‘lanildi" onChange={(e) => setNote(e.target.value)} />
          {note !== savedNote && (
            <div className="ix__note-acts">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNote(savedNote)}>
                Bekor qilish
              </button>
              <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={saveNote}>
                Izohni saqlash
              </button>
            </div>
          )}
        </div>
      )}

      {isAdmin && (
        <footer className="ix__foot">
          {confirmDel ? (
            <span className="pub-confirm">
              Butunlay o‘chirilsinmi? Qaytarish imkoni yo‘q.
              <button type="button" className="btn btn-sm btn-red" disabled={pending} onClick={remove}>
                Ha, o‘chirish
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmDel(false)}>
                Yo‘q
              </button>
            </span>
          ) : (
            <button type="button" className="ix__del" onClick={() => setConfirmDel(true)}>
              <Icon name="trash" size={16} />
              O‘chirish
            </button>
          )}
        </footer>
      )}

      {toast && (
        <div className={toast.bad ? 'toast is-bad' : 'toast'} role="status">
          <Icon name={toast.bad ? 'alert' : 'check'} size={18} />
          {toast.t}
        </div>
      )}
    </article>
  )
}
