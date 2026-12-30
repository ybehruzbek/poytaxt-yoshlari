'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { deleteDoc, saveDoc, saveGlobalDoc } from '@/lib/boshqaruv/docs-actions'
import type { DocSchema, SField } from '@/lib/boshqaruv/schema-types'

import { xato } from '../amal'
import { Icon } from '../Icon'
import { MediaPicker } from '../news/MediaPicker'
import { SaqlashXato, type SaqlashXatosi } from '../SaqlashXato'
import { Saqlanmagan } from '../Saqlanmagan'
import { xabar as say } from '../Xabar'
import { Fields, type PickReq, type RelOpts } from './Fields'
import { type Nusxa, nusxaOchir, nusxaOl, nusxaYoz } from './nusxa'

type Any = Record<string, unknown>
type Props = {
  schema: DocSchema
  id: number | null
  init: Any
  status: 'draft' | 'published' | null
  updatedAt: string | null
  rel: RelOpts
  isAdmin: boolean
  oldHref: string | null
  siteHref: string | null
  backHref: string
}

const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const savedLabel = (iso: string) => {
  const d = new Date(iso)
  const t = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return d.toDateString() === new Date().toDateString() ? `Saqlandi, ${t}` : `Oxirgi tahrir: ${d.getDate()}-${OY[d.getMonth()]}, ${t}`
}

/** Yuqori darajadagi maydonlar: asosiy ustun va öng ustun (Payload'dagi position: 'sidebar') */
const split = (fs: SField[]) => [fs.filter((f) => !f.side), fs.filter((f) => f.side)] as const

/** Barça bölimlar uçun umumiy şakl: maydonlar sxemadan çiziladi, saqlaş Payload orqali */
export function DocForm({ schema, id: id0, init, status: st0, updatedAt, rel, isAdmin, oldHref, siteHref, backHref }: Props) {
  const router = useRouter()
  const [id, setId] = useState(id0)
  const [v, setV] = useState<Any>(init)
  const [status, setStatus] = useState(st0)
  const [savedAt, setSavedAt] = useState(updatedAt)
  const [dirty, setDirty] = useState(false)
  const [rejim, setRejim] = useState<'draft' | 'publish'>('publish')
  const [saving, setSaving] = useState<null | 'draft' | 'publish'>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [xatosi, setXatosi] = useState<SaqlashXatosi | null>(null)
  const [pick, setPick] = useState<PickReq | null>(null)
  const [confirmDel, setConfirmDel] = useState(false)
  const vRef = useRef(v)
  useEffect(() => {
    vRef.current = v
  }, [v])
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )
  const [main, side] = split(schema.fields)

  // saqlanmagan matn shu brauzerda turadi: oyna yopilib qolsa, keyingi ochilishda tiklash taklif qilinadi
  const kalit = `${schema.slug}:${id0 ?? 'yangi'}`
  const [nusxa, setNusxa] = useState<Nusxa | null>(null)
  const [tiklash, setTiklash] = useState(0) // muharrirlar boshlang‘ich qiymatni bir marta oladi: tiklangach qayta chiziladi
  useEffect(() => {
    const n = nusxaOl(kalit)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- brauzer xotirasi faqat sahifa ochilgach o‘qiladi
    if (n && JSON.stringify(n.v) !== JSON.stringify(init)) setNusxa(n)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- faqat ochilganda
  }, [])
  useEffect(() => {
    if (!dirty) return
    const t = window.setTimeout(() => nusxaYoz(kalit, v), 1000)
    return () => window.clearTimeout(t)
  }, [dirty, v, kalit])

  const onChange = useCallback((nv: Any) => {
    setV(nv)
    setDirty(true)
  }, [])

  const save = useCallback(
    async (mode: 'draft' | 'publish', ustiga = false) => {
      if (saving) return
      setSaving(mode)
      setRejim(mode)
      const yuborilgan = vRef.current
      const asos = ustiga ? null : savedAt
      const r = await (schema.kind === 'global' ? saveGlobalDoc(schema.slug, yuborilgan, mode, asos) : saveDoc(schema.slug, id, yuborilgan, mode, asos)).catch(xato)
      setSaving(null)
      if (!r.ok) {
        const maydonlar = 'fields' in r ? r.fields : undefined
        setErrors(maydonlar ?? {})
        setXatosi(maydonlar ? null : { t: r.message, eskirgan: 'eskirgan' in r && r.eskirgan })
        say(r.message, true)
        if (maydonlar) window.setTimeout(() => document.querySelector('.f-err')?.scrollIntoView({ block: 'center' }), 50)
        else window.scrollTo({ top: 0 })
        return
      }
      setXatosi(null)
      setErrors({})
      if (vRef.current === yuborilgan) nusxaOchir(kalit)
      setNusxa(null)
      if (vRef.current === yuborilgan) setDirty(false) // saqlash paytida yozilgani hali saqlanmagan
      setStatus(r.status)
      setSavedAt(r.updatedAt)
      say(r.status === 'draft' ? 'Qoralama saqlandi' : 'Saqlandi va saytga chiqdi')
      if (schema.kind === 'collection' && !id && r.id) {
        setId(r.id)
        router.replace(`/boshqaruv/bolim/${schema.slug}/${r.id}`)
      } else router.refresh()
    },
    [saving, schema, id, router, savedAt, kalit],
  )

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 's' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        save(schema.drafts && status !== 'published' ? 'draft' : 'publish')
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [save, schema.drafts, status])

  const remove = async () => {
    if (!id) return
    const r = await deleteDoc(schema.slug, id).catch(xato)
    if (r.ok) {
      nusxaOchir(kalit)
      setDirty(false)
      say(r.message)
      router.replace(backHref)
    } else say(r.message, true)
  }

  const ctx = { root: v, rel, errors, pick: setPick, oldHref }
  const errCount = Object.keys(errors).length

  return (
    <>
      <div className="edit-head">
        {schema.drafts && <span className={status === 'published' ? 'pill t-green' : 'pill t-yellow'}>{status === 'published' ? 'E’lon qilingan' : 'Qoralama'}</span>}
        <span className="save-state">
          {saving ? (
            'Saqlanmoqda…'
          ) : dirty ? (
            <>
              <i className="is-dirty" />
              Saqlanmagan o‘zgarishlar bor
            </>
          ) : savedAt && mounted ? (
            <>
              <i />
              {savedLabel(savedAt)}
            </>
          ) : id || schema.kind === 'global' ? null : (
            `Yangi: ${schema.singular.toLocaleLowerCase('uz')}`
          )}
        </span>
        <div className="edit-head__acts">
          {siteHref && (
            <a className="btn btn-ghost" href={siteHref} target="_blank" rel="noopener noreferrer">
              <Icon name="eye" size={18} />
              Saytda ko‘rish
            </a>
          )}
          {schema.drafts && status !== 'published' && (
            <button type="button" className="btn btn-ghost" disabled={!!saving} onClick={() => save('draft')}>
              {saving === 'draft' ? 'Saqlanmoqda…' : 'Qoralamani saqlash'}
            </button>
          )}
          <button type="button" className="btn btn-primary" disabled={!!saving} onClick={() => save('publish')}>
            {saving === 'publish' ? 'Saqlanmoqda…' : schema.drafts ? (status === 'published' ? 'O‘zgarishlarni e’lon qilish' : 'E’lon qilish') : 'Saqlash'}
          </button>
        </div>
      </div>

      <SaqlashXato x={xatosi} band={!!saving} ustiga={() => save(rejim, true)} />
      {nusxa && !dirty && (
        <div className="note nusxa" role="status">
          <Icon name="history" size={18} />
          <p>Saqlanmay qolgan matn bor: {nusxa.vaqt}.</p>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => {
              onChange(nusxa.v)
              setTiklash((n) => n + 1)
              setNusxa(null)
            }}
          >
            Tiklash
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => {
              nusxaOchir(kalit)
              setNusxa(null)
            }}
          >
            Kerak emas
          </button>
        </div>
      )}
      {errCount > 0 && (
        <p className="err form-err" role="alert">
          <Icon name="alert" size={18} />
          Saqlanmadi: {errCount} ta maydonda xato bor — ular qizil bilan belgilangan.
        </p>
      )}
      {schema.description && <p className="note doc-note">{schema.description}</p>}

      <div className={side.length || id ? 'edit' : 'edit edit--one'}>
        <section className="card edit-main">
          <Fields key={tiklash} fields={main} value={v} onChange={onChange} path="" ctx={ctx} />
        </section>
        {(side.length > 0 || (id && isAdmin)) && (
          <aside className="aside">
            {side.length > 0 && (
              <section className="card">
                <Fields key={tiklash} fields={side} value={v} onChange={onChange} path="" ctx={ctx} />
              </section>
            )}
            {id && (oldHref || isAdmin) && (
              <section className="card">
                {oldHref && (
                  <a className="side-link" href={`${oldHref}${schema.drafts ? '/versions' : ''}`} target="_blank" rel="noopener noreferrer">
                    <Icon name="history" size={16} />
                    {schema.drafts ? 'Versiyalar tarixi' : 'Eski panelda ochish'}
                  </a>
                )}
                {isAdmin &&
                  (confirmDel ? (
                    <span className="pub-confirm">
                      O‘chirilsinmi? Qaytarish imkoni yo‘q.
                      <button type="button" className="btn btn-sm btn-red" onClick={remove}>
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
                  ))}
              </section>
            )}
          </aside>
        )}
      </div>

      {pick && (
        <MediaPicker
          col={pick.col}
          multiple={pick.multiple}
          title={pick.title}
          onClose={() => setPick(null)}
          onPick={(items) => {
            pick.onPick(items)
            setPick(null)
          }}
        />
      )}
      <Saqlanmagan dirty={dirty} />
      <p className="kbd-hint">
        <kbd>⌘S</kbd> — saqlash
      </p>
    </>
  )
}
