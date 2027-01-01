'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'

import type { InboxItem } from '@/lib/boshqaruv/inbox'
import { deleteInboxItem, saveInboxNote, setInboxStatus } from '@/lib/boshqaruv/inbox-actions'
import { volontyorXabari } from '@/lib/boshqaruv/volontyor-actions'
import type { StatusOpt } from '@/lib/boshqaruv/inbox-config'

import { xato } from '../amal'
import { Icon } from '../Icon'
import { xabar as say } from '../Xabar'
import { BosqichBlok } from './BosqichBlok'
import { GuvohnomaBlok } from './GuvohnomaBlok'
import { IjroBlok } from './IjroBlok'
import { RadSababi } from './RadSababi'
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

type Props = {
  item: InboxItem
  statuses: StatusOpt[]
  isAdmin: boolean
  backHref: string
  /** ochiq varaqdagi holatlar (null — “Barchasi”): yozuv varaqdan chiqib ketsa, keyingisi ochiladi */
  varaq: string[] | null
  nextHref: string | null
}

/** Tanlangan xabar: holatni bir bosişda almaştiriş, aloqa maʼlumotlari (nusxa oliş), matn, fayl, içki izoh */
export function InboxDetail({ item, statuses, isAdmin, backHref, varaq, nextHref }: Props) {
  const router = useRouter()
  const [status, setStatus] = useState(item.status)
  const [note, setNote] = useState(item.note ?? '')
  const [savedNote, setSavedNote] = useState(item.note ?? '')
  const [confirmDel, setConfirmDel] = useState(false)
  const [rad, setRad] = useState(false)
  const [pending, start] = useTransition()

  // saqlanmagan izoh bilan varaq yopilsa — ogohlantirish (boshqa qatorga o‘tishda izoh o‘zi saqlanadi)
  useEffect(() => {
    if (note === savedNote) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [note, savedNote])

  /** Holat o‘zgardi: yozuv ochiq varaqdan ketgan bo‘lsa keyingisi ochiladi, xabardagi havola orqali qaytish mumkin */
  const yakun = (v: string, m: string) => {
    if (!varaq || varaq.includes(v)) {
      say(m)
      router.refresh()
      return
    }
    say(m, false, `${backHref.split('?')[0]}?holat=all&id=${item.id}`)
    router.push(nextHref ?? backHref, { scroll: false })
  }

  const changeStatus = (v: string, sabab?: string) => {
    if (v === status) return
    // sabab so‘raladigan rad: avval sababi tanlanadi, so‘ng xabar bilan birga ketadi
    if (v === 'rad' && item.radSabablari && !sabab) return setRad(true)
    setRad(false)
    const prev = status
    setStatus(v) // darhol körinadi, xato bölsa qaytariladi
    start(async () => {
      const r = await setInboxStatus(item.slug, item.id, v, sabab, prev).catch(xato)
      if (r.ok) return yakun(v, r.message)
      setStatus(prev)
      say(r.message, true)
      router.refresh()
    })
  }

  const saveNote = () => {
    if (note === savedNote) return
    start(async () => {
      const r = await saveInboxNote(item.slug, item.id, note).catch(xato)
      if (r.ok) setSavedNote(note)
      say(r.message, !r.ok)
    })
  }

  const remove = () =>
    start(async () => {
      const r = await deleteInboxItem(item.slug, item.id).catch(xato)
      say(r.message, !r.ok)
      if (r.ok) router.replace(nextHref ?? backHref, { scroll: false })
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
            <span className="nb">№ {item.id}</span>
            {item.created}
            {item.tag && <span className={`pill no-dot t-${item.tag.tone}`}>{item.tag.t}</span>}
          </p>
        </div>
      </header>

      {/* guvohnomasi bor a’zo umumiy tugma bilan rad etilmaydi: bekor qilish pastda, tasdiq va xabar bilan */}
      {!item.rahbar && !item.bosqich && !item.takror && !item.guvohnoma && <div className="ix__status" role="radiogroup" aria-label="Holati">
        {statuses.filter((s) => s.v !== 'tekshir' && !(item.slug === 'appeals' && s.v === 'yopildi' && status !== 'yopildi') && !(item.slug === 'memberships' && s.v === 'qabul')).map((s) => (
          <button key={s.v} type="button" role="radio" aria-checked={status === s.v} className={status === s.v ? `is-act t-${s.tone}` : undefined} disabled={pending} onClick={() => changeStatus(s.v)}>
            {status === s.v && <Icon name="check" size={14} />}
            {s.t}
          </button>
        ))}
      </div>}

      {rad && item.radSabablari && <RadSababi sabablar={item.radSabablari} pending={pending} rad={(s) => changeStatus('rad', s)} bekor={() => setRad(false)} />}

      {/* qaror kutayotgan ariza: surat, asosiy ma’lumot va tugmalar birinchi ekranda turadi, tafsiloti pastda */}
      {item.rahbar && !item.rahbar.raqam && <RahbarBlok key={`${item.id}-${item.status}-${item.rahbar.bekor}`} id={item.id} status={item.status} r={item.rahbar} isAdmin={isAdmin} say={say} copy={copy} tugadi={yakun} />}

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

      {item.yutuq && <YutuqBlok key={`${item.id}-${item.status}`} id={item.id} status={item.status} y={item.yutuq} say={say} radBoldi={(m) => yakun('rad', m)} />}

      {item.shaxs && <ShaxsBlok slug={item.slug} id={item.id} jins={item.shaxs.jins} band={item.shaxs.band} say={say} />}

      {item.suhbat && (
        <div className="ix__block">
          <Link className="btn btn-primary btn-sm ix__tg" href={`/boshqaruv/suhbatlar?id=${item.suhbat.id}`}>
            <Icon name="chat" size={16} />
            <span>Telegramda javob berish: {item.suhbat.kim}</span>
          </Link>
          <Link className="btn btn-ghost btn-sm" href={`/boshqaruv/shaxs/${item.suhbat.id}`} prefetch={false}>
            Shaxs kartasi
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
                const r = await volontyorXabari(item.id).catch(xato)
                say(r.message, !r.ok)
                router.refresh()
              })
            }
          >
            {item.volontyor.yuborilgan ? 'Qayta yuborish' : 'Xabarni yuborish'}
          </button>
        </div>
      )}

      {item.guvohnoma && item.guvohnoma.daraja !== 'azo' && (
        <div className="ix__block">
          <Link className="btn btn-ghost btn-sm" href={`/boshqaruv/azolar/${item.id}`} prefetch={false}>
            Bosqich anketasi
          </Link>
        </div>
      )}

      {item.guvohnoma && <GuvohnomaBlok key={`${item.guvohnoma.daraja}-${item.guvohnoma.bekor}`} id={item.id} g={item.guvohnoma} isAdmin={isAdmin} say={say} copy={copy} />}

      {item.volGuvohnoma && <VolontyorBlok key={`${item.id}-${item.status}-${item.volGuvohnoma.raqam}-${item.volGuvohnoma.holat}`} id={item.id} g={item.volGuvohnoma} isAdmin={isAdmin} say={say} copy={copy} />}


      {item.rahbar?.raqam && <RahbarBlok key={`${item.id}-${item.status}-${item.rahbar.bekor}`} id={item.id} status={item.status} r={item.rahbar} isAdmin={isAdmin} say={say} copy={copy} tugadi={yakun} />}

      {item.body && (
        <div className="ix__block">
          <h3>{item.body.t}</h3>
          <p className="ix__body">{item.body.v}</p>
        </div>
      )}

      {item.ijro && <IjroBlok key={`${item.id}-${item.ijro.holat}`} id={item.id} i={item.ijro} say={say} yopildi={(m) => yakun('yopildi', m)} />}

      {item.bosqich && <BosqichBlok key={`${item.id}-${item.status}`} id={item.id} status={item.status} b={item.bosqich} isAdmin={isAdmin} say={say} radBoldi={(m) => yakun('rad', m)} />}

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
          <textarea className="inp" rows={3} value={note} maxLength={5000} placeholder="Masalan: 18-noyabr kuni telefon orqali bog‘lanildi" onChange={(e) => setNote(e.target.value)} onBlur={(e) => !(e.relatedTarget as Element | null)?.closest('.ix__note-acts') && saveNote()} />
          {note !== savedNote && (
            <div className="ix__note-acts">
              <button type="button" className="btn btn-ghost btn-sm" onMouseDown={(e) => e.preventDefault()} onClick={() => setNote(savedNote)}>
                Bekor qilish
              </button>
              <button type="button" className="btn btn-primary btn-sm" disabled={pending} onMouseDown={(e) => e.preventDefault()} onClick={saveNote}>
                Izohni saqlash
              </button>
            </div>
          )}
        </div>
      )}

      {item.tarix.length > 0 && (
        <div className="ix__block">
          <h3>Qarorlar tarixi</h3>
          <ul className="ix__tarix">
            {item.tarix.map((x) => (
              <li key={x.id}>
                <b>{x.amal}</b>
                <span>
                  {x.kim}, {x.vaqt}
                </span>
                {x.izoh && <p>{x.izoh}</p>}
              </li>
            ))}
          </ul>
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
    </article>
  )
}
