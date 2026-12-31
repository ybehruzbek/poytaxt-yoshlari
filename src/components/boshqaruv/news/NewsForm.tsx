'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import type { MediaItem } from '@/lib/boshqaruv/media-actions'
import { deleteNews, type NewsInput, saveNews, type TgOutcome, unpublishNews } from '@/lib/boshqaruv/news-actions'

import { sanaVaqt } from '@/lib/boshqaruv/vaqt'

import { xato, YANGILANDI } from '../amal'
import { SanaVaqt, Tanlov } from '../form/Pickers'
import { Icon } from '../Icon'
import { SaqlashXato, type SaqlashXatosi } from '../SaqlashXato'
import { Saqlanmagan } from '../Saqlanmagan'
import { xabar as say } from '../Xabar'
import { Editor, hasUnsupported, type RichJson } from './Editor'
import { MediaPicker } from './MediaPicker'
import { PreviewPane } from './PreviewPane'
import type { PreviewData } from '@/lib/korish'
import { TgCard, type TgInit } from './TgCard'

export type Opt = { value: string; t: string }
export type FormInit = {
  id: number | null
  status: 'draft' | 'published'
  /** saytda turgan nusxaning sanasi; saytda bo‘lmasa — null (oxirgi saqlangani esa qoralama bo‘lishi mumkin) */
  elon: string | null
  updatedAt: string | null
  data: NewsInput
  image: MediaItem | null
  gallery: MediaItem[]
  tg: TgInit
}
type Props = {
  init: FormInit
  categories: Opt[]
  kinds: Opt[]
  authors: { id: number; name: string; position: string }[]
  versions: number
  isAdmin: boolean
  oldAdminHref: string | null
}

const EXCERPT_MAX = 320

/** ISO ↔ “YYYY-MM-DDTHH:mm” (SanaVaqt; brauzer vaqti — xodimlar Toshkentda) */
const toLocal = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : '')
const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
/** “Saqlandi, 22:23” (bugun) yoki “Oxirgi tahrir: 14-noyabr, 21:01” */
const savedLabel = (iso: string) => {
  const d = new Date(iso)
  const t = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return d.toDateString() === new Date().toDateString() ? `Saqlandi, ${t}` : `Oxirgi tahrir: ${d.getDate()}-${OY[d.getMonth()]}, ${t}`
}

export function NewsForm({ init, categories, kinds, authors, versions, isAdmin, oldAdminHref }: Props) {
  // vaqtga boğliq yozuvlar faqat brauzerda hisoblanadi: server (UTC) va xodim (UTC+5) vaqti farq qiladi
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )
  const router = useRouter()
  const [id, setId] = useState(init.id)
  const [status, setStatus] = useState(init.status)
  const [d, setD] = useState<NewsInput>(init.data)
  const [image, setImage] = useState<MediaItem | null>(init.image)
  const [gallery, setGallery] = useState<MediaItem[]>(init.gallery)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState<null | 'draft' | 'publish' | 'auto'>(null)
  const [savedAt, setSavedAt] = useState<string | null>(init.updatedAt)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [xatosi, setXatosi] = useState<SaqlashXatosi | null>(null)
  const [rejim, setRejim] = useState<'draft' | 'publish'>('draft')
  const [elon, setElon] = useState(init.elon)
  // sana kelgach “Rejalashtirilgan” o‘zi “E’lon qilingan”ga aylanadi
  const [hozir, setHozir] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setHozir(Date.now()), 30000)
    return () => window.clearInterval(t)
  }, [])
  const kelajak = (iso: string | null) => !!iso && new Date(iso).getTime() > hozir
  const [picker, setPicker] = useState<null | 'image' | 'gallery'>(null)
  const [tag, setTag] = useState('')
  const [confirmDel, setConfirmDel] = useState(false)
  const [tgLast, setTgLast] = useState<TgOutcome | null>(null)
  const [pv, setPv] = useState(false)
  const closePv = useCallback(() => setPv(false), [])
  const editorLocked = hasUnsupported(init.data.content as RichJson)
  // avtomatik saqlaş eng oxirgi qiymatlarni olişi uçun
  const dRef = useRef(d)
  useEffect(() => {
    dRef.current = d
  }, [d])

  const set = useCallback(<K extends keyof NewsInput>(k: K, v: NewsInput[K]) => {
    setD((o) => ({ ...o, [k]: v }))
    setDirty(true)
    setErrors((e) => (e[k] ? { ...e, [k]: '' } : e))
  }, [])

  /** Eʼlon qilişdan oldin majburiy maydonlar (qoralama talab qilmaydi) */
  const check = (): boolean => {
    const d = dRef.current // save() eslab qolingan — qiymatlar ref'dan olinadi
    const e: Record<string, string> = {}
    if (!d.title.trim()) e.title = 'Sarlavhani yozing'
    if (!d.excerpt.trim()) e.excerpt = 'Qisqa matnni yozing'
    if (!d.image) e.image = 'Asosiy rasmni tanlang'
    if (!d.publishedAt) e.publishedAt = 'Sanani belgilang'
    if (d.source && !/^https:\/\/\S+$/.test(d.source.trim())) e.source = 'Havola https:// bilan boshlansin'
    if (!d.generateSlug && !/^[a-z0-9-]+$/.test(d.slug)) e.slug = 'Faqat lotin kichik harflari, raqam va chiziqcha'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const save = useCallback(
    async (mode: 'draft' | 'publish', auto = false, ustiga = false) => {
      if (saving) return
      if (mode === 'publish' && !check()) {
        say('Majburiy maydonlarni to‘ldiring', true)
        return
      }
      if (mode === 'draft' && !dRef.current.title.trim()) {
        if (!auto) {
          setErrors({ title: 'Qoralamani saqlash uchun sarlavha kerak' })
          say('Avval sarlavhani yozing', true)
        }
        return
      }
      setSaving(auto ? 'auto' : mode)
      setRejim(mode)
      const yuborilgan = dRef.current
      const r = await saveNews(id, yuborilgan, mode, ustiga ? null : savedAt).catch(xato)
      setSaving(null)
      if (!r.ok) {
        const maydonlar = 'fields' in r ? r.fields : undefined
        setErrors(maydonlar ?? {})
        setXatosi(maydonlar ? null : { t: r.message, eskirgan: 'eskirgan' in r && r.eskirgan })
        if (!auto) {
          say(r.message, true)
          if (!maydonlar) window.scrollTo({ top: 0 })
        }
        return
      }
      setXatosi(null)
      if (dRef.current === yuborilgan) setDirty(false) // saqlash paytida yozilgani hali saqlanmagan
      const oldin = !!elon && new Date(elon).getTime() <= Date.now() // rejalashtirilgani saytda hali yo‘q edi
      if (mode === 'publish') setElon(yuborilgan.publishedAt)
      const rejada = mode === 'publish' && new Date(yuborilgan.publishedAt).getTime() > Date.now()
      setStatus(r.status)
      setSavedAt(r.updatedAt)
      if (r.tg) setTgLast(r.tg)
      if (!auto)
        say(
          r.tg && !r.tg.ok
            ? `Saytga chiqdi, lekin kanalga yuborilmadi: ${r.tg.message}`
            : rejada
              ? `Yangilik rejalashtirildi: ${sanaVaqt(yuborilgan.publishedAt)}`
              : mode === 'publish'
              ? `${oldin ? 'O‘zgarishlar saytga chiqdi' : 'Yangilik e’lon qilindi'}${r.tg?.ok ? ' va kanalga yuborildi' : ''}`
              : 'Qoralama saqlandi',
          !!(r.tg && !r.tg.ok),
        )
      if (!id) setId(r.id)
      // manzil almashsa, shakl bazadagi nusxadan qayta ochiladi. Shuning uchun avtomatik saqlashda va saqlash paytida
      // yozish davom etgan bo‘lsa, sahifa joyida qoladi: yozilayotgan matn yo‘qolmaydi
      if (auto || dRef.current !== yuborilgan) return
      if (window.location.pathname.endsWith('/yangi')) router.replace(`/boshqaruv/yangiliklar/${r.id}`)
      else router.refresh()
    },
     
    [id, saving, elon, savedAt, router],
  )

  // qoralama 20 soniyada bir avtomatik saqlanadi (eʼlon qilingan yangilik — faqat qöl bilan, saytdagi nusxa tasodifan özgarmasin)
  useEffect(() => {
    // boshqa xodim o‘zgartirgan yoki oyna eskirgan bo‘lsa, avtomatik urinish yordam bermaydi
    if (!dirty || status === 'published' || xatosi?.eskirgan || xatosi?.t === YANGILANDI) return
    const t = window.setTimeout(() => save('draft', true), 20000)
    return () => window.clearTimeout(t)
  }, [dirty, d, status, save, xatosi])

  // ⌘S — saqlaş
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 's' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        save(status === 'published' ? 'publish' : 'draft')
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [save, status])

  const onContent = useCallback((v: RichJson) => set('content', v as NewsInput['content']), [set])

  const addTag = () => {
    const t = tag.trim().replace(/,$/, '')
    if (t && !d.tags.includes(t) && d.tags.length < 12) set('tags', [...d.tags, t])
    setTag('')
  }

  const unpublish = async () => {
    if (!id) return
    const r = await unpublishNews([id]).catch(xato)
    say(r.message, !r.ok)
    if (r.ok) {
      setStatus('draft')
      setElon(null)
      if ('updatedAt' in r && r.updatedAt) setSavedAt(r.updatedAt)
      router.refresh()
    }
  }
  const remove = async () => {
    if (!id) return
    const r = await deleteNews([id]).catch(xato)
    if (r.ok) {
      setDirty(false)
      say(r.message)
      router.replace('/boshqaruv/yangiliklar')
    } else say(r.message, true)
  }

  // “Saytda ko‘rinishi” paneli uchun — shakldagi hozirgi (saqlanmagan bo'lsa ham) holat
  const pvData = useMemo<PreviewData>(() => {
    const au = authors.find((a) => a.id === d.author)
    return {
      title: d.title,
      category: d.category,
      catLabel: categories.find((c) => c.value === d.category)?.t ?? '',
      publishedAt: d.publishedAt,
      image: image ? { url: image.url, alt: image.alt } : null,
      caption: d.imageCaption,
      excerpt: d.excerpt,
      content: d.content,
      gallery: gallery.map((g) => ({ url: g.url, alt: g.alt })),
      source: d.source,
      author: au ? { name: au.name, position: au.position } : null,
      tags: d.tags,
    }
  }, [d, image, gallery, authors, categories])

  const err = (k: string) => (errors[k] ? <p className="f-err">{errors[k]}</p> : null)
  const rejada = kelajak(elon)
  const siteHref = elon && !rejada && d.slug ? `/uz/yangiliklar/${d.slug}` : null

  return (
    <>
      <div className="edit-head">
        <span className={rejada ? 'pill t-blue' : elon ? 'pill t-green' : 'pill t-yellow'}>{rejada ? 'Rejalashtirilgan' : elon ? 'E’lon qilingan' : 'Qoralama'}</span>
        {elon && status === 'draft' && <span className="pill t-yellow">Chiqarilmagan tahriri bor</span>}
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
          ) : (
            'Yangi yangilik'
          )}
        </span>
        <div className="edit-head__acts">
          <button type="button" className={pv ? 'btn btn-ghost is-on' : 'btn btn-ghost'} aria-pressed={pv} onClick={() => setPv((v) => !v)}>
            <Icon name="eye" size={18} />
            {pv ? 'Ko‘rinishni yopish' : 'Saytda ko‘rinishi'}
          </button>
          {siteHref && (
            <a className="btn btn-ghost" href={siteHref} target="_blank" rel="noopener noreferrer">
              Saytdagi sahifa
            </a>
          )}
          {status === 'draft' && (
            <button type="button" className="btn btn-ghost" disabled={!!saving} onClick={() => save('draft')}>
              {saving === 'draft' ? 'Saqlanmoqda…' : 'Qoralamani saqlash'}
            </button>
          )}
          <button type="button" className="btn btn-primary" disabled={!!saving} onClick={() => save('publish')}>
            {saving === 'publish' ? 'Saqlanmoqda…' : kelajak(d.publishedAt) ? (rejada ? 'O‘zgarishlarni saqlash' : 'Rejalashtirish') : elon ? 'O‘zgarishlarni e’lon qilish' : 'E’lon qilish'}
          </button>
        </div>
      </div>

      <SaqlashXato x={xatosi} band={!!saving} ustiga={() => save(rejim, false, true)} />
      <div className="edit">
        <div className="stack">
          <section className="card edit-main">
            <label className="sr" htmlFor="f-title">
              Sarlavha
            </label>
            <textarea
              id="f-title"
              className={errors.title ? 'title-in has-err' : 'title-in'}
              rows={2}
              placeholder="Yangilik sarlavhasi"
              value={d.title}
              onChange={(e) => set('title', e.target.value.replace(/\n/g, ' '))}
            />
            {err('title')}
            <div className="hr" />
            <div className="f">
              <label className="lbl" htmlFor="f-excerpt">
                Qisqa matn <span className="req">*</span>
                <span className={d.excerpt.length > EXCERPT_MAX - 20 ? 'hint is-warn' : 'hint'}>
                  {d.excerpt.length} / {EXCERPT_MAX}
                </span>
              </label>
              <textarea
                id="f-excerpt"
                className={errors.excerpt ? 'inp has-err' : 'inp'}
                rows={3}
                maxLength={EXCERPT_MAX}
                value={d.excerpt}
                onChange={(e) => set('excerpt', e.target.value)}
              />
              {err('excerpt') ?? <p className="help">Bosh sahifadagi va yangiliklar ro‘yxatidagi kartada ko‘rinadi.</p>}
            </div>
            <div className="f">
              <span className="lbl">To‘liq matn</span>
              {editorLocked ? (
                <div className="note">
                  <Icon name="alert" size={18} />
                  <p>
                    Bu matnda yangi muharrir hali qo‘llamaydigan blok bor.{' '}
                    {oldAdminHref ? (
                      <>
                        Matnni hozircha{' '}
                        <a href={oldAdminHref} target="_blank" rel="noopener noreferrer">
                          eski panelda
                        </a>{' '}
                        tahrirlang
                      </>
                    ) : (
                      'Matnni o‘zgartirish uchun administratorga murojaat qiling'
                    )}{' '}
                    — qolgan maydonlarni shu yerda o‘zgartirish mumkin.
                  </p>
                </div>
              ) : (
                <Editor value={init.data.content as RichJson} onChange={onContent} />
              )}
            </div>
            <div className="f">
              <span className="lbl">
                Fotogalereya
                <span className="hint">Ixtiyoriy · {gallery.length} / 24</span>
              </span>
              <div className="gallery">
                {gallery.map((g, i) => (
                  <figure key={g.id}>
                    <img src={g.thumb} alt="" />
                    <div className="gallery__acts">
                      {i > 0 && (
                        <button
                          type="button"
                          title="Oldinga"
                          onClick={() => {
                            const n = [...gallery]
                            ;[n[i - 1], n[i]] = [n[i], n[i - 1]]
                            setGallery(n)
                            set('gallery', n.map((x) => x.id))
                          }}
                        >
                          <Icon name="chev" size={14} className="flip" />
                        </button>
                      )}
                      <button
                        type="button"
                        title="Olib tashlash"
                        onClick={() => {
                          const n = gallery.filter((x) => x.id !== g.id)
                          setGallery(n)
                          set('gallery', n.map((x) => x.id))
                        }}
                      >
                        <Icon name="x" size={14} />
                      </button>
                    </div>
                  </figure>
                ))}
                {gallery.length < 24 && (
                  <button type="button" className="gallery__add" onClick={() => setPicker('gallery')}>
                    <Icon name="plus" />
                    Surat qo‘shish
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>

        <aside className="aside">
          {/* e’lon uchun majburiylari tepada: rasm va turkum */}
          <section className="card is-rasm">
            <h3>
              Asosiy rasm <span className="req">*</span>
            </h3>
            {image ? (
              <div className="cover">
                <img src={image.url} alt="" />
                <div className="cover__acts">
                  <button type="button" onClick={() => setPicker('image')}>
                    Almashtirish
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImage(null)
                      set('image', null)
                    }}
                  >
                    Olib tashlash
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className={errors.image ? 'cover-empty has-err' : 'cover-empty'} onClick={() => setPicker('image')}>
                <Icon name="image" size={28} />
                <b>Rasm tanlash yoki yuklash</b>
                <span>JPG, PNG yoki WebP, 10&nbsp;MB gacha</span>
              </button>
            )}
            {err('image')}
            <div className="f">
              <input className="inp" placeholder="Rasm izohi (ixtiyoriy)" value={d.imageCaption} onChange={(e) => set('imageCaption', e.target.value)} aria-label="Rasm izohi" />
            </div>
          </section>

          <section className="card">
            <h3>Turkum va turi</h3>
            <div className="chips" role="radiogroup" aria-label="Turkum">
              {categories.map((c) => (
                <button key={c.value} type="button" role="radio" aria-checked={d.category === c.value} className={d.category === c.value ? 'is-act' : undefined} onClick={() => set('category', c.value as NewsInput['category'])}>
                  {c.t}
                </button>
              ))}
            </div>
            <div className="f">
              <span className="lbl">Turi</span>
              <div className="chips" role="radiogroup" aria-label="Turi">
                {kinds.map((k) => (
                  <button key={k.value} type="button" role="radio" aria-checked={d.kind === k.value} className={d.kind === k.value ? 'is-act' : undefined} onClick={() => set('kind', k.value as NewsInput['kind'])}>
                    {k.t}
                  </button>
                ))}
              </div>
              <p className="help">
                {d.kind === 'elon'
                  ? 'Saytdagi “E’lonlar” sahifasida ko‘rinadi.'
                  : d.kind === 'tadbir'
                    ? 'Bosh sahifadagi “Yaqin tadbirlar” blokida ko‘rinadi.'
                    : d.kind === 'tabrik'
                      ? 'Yangiliklar orasida sana bo‘yicha va “Tabriklar” rubrikasida ko‘rinadi.'
                      : 'Oddiy yangilik sifatida ko‘rinadi.'}
              </p>
            </div>
            {d.kind === 'tadbir' && (
              <div className="f-row">
                <div className="f">
                  <label className="lbl" htmlFor="f-edate">
                    Tadbir sanasi
                  </label>
                  <SanaVaqt id="f-edate" time value={mounted ? toLocal(d.eventDate) : ''} onChange={(v) => set('eventDate', fromLocal(v) || null)} />
                </div>
                <div className="f">
                  <label className="lbl" htmlFor="f-eplace">
                    Tadbir joyi
                  </label>
                  <input id="f-eplace" className="inp" value={d.eventPlace} onChange={(e) => set('eventPlace', e.target.value)} />
                </div>
              </div>
            )}
            <div className="f">
              <label className="lbl" htmlFor="f-tag">
                Teglar<span className="hint">{d.tags.length} / 12</span>
              </label>
              <div className="tags">
                {d.tags.map((t) => (
                  <span key={t}>
                    {t}
                    <button type="button" aria-label={`${t} tegini olib tashlash`} onClick={() => set('tags', d.tags.filter((x) => x !== t))}>
                      <Icon name="x" size={12} />
                    </button>
                  </span>
                ))}
                <input
                  id="f-tag"
                  value={tag}
                  placeholder={d.tags.length ? '' : 'Teg yozib, Enter bosing'}
                  onChange={(e) => (e.target.value.endsWith(',') ? (setTag(e.target.value), addTag()) : setTag(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addTag()
                    }
                    if (e.key === 'Backspace' && !tag && d.tags.length) set('tags', d.tags.slice(0, -1))
                  }}
                  onBlur={addTag}
                />
              </div>
            </div>
          </section>

          <section className="card">
            <h3>E’lon qilish</h3>
            <div className="f">
              <label className="lbl" htmlFor="f-date">
                Sana va vaqt <span className="req">*</span>
              </label>
              <SanaVaqt id="f-date" time invalid={!!errors.publishedAt} value={mounted ? toLocal(d.publishedAt) : ''} onChange={(v) => set('publishedAt', fromLocal(v))} />
              {err('publishedAt') ?? (mounted && kelajak(d.publishedAt) ? <p className="help">{`Yangilik saytda ${sanaVaqt(d.publishedAt)} da ko‘rinadi${d.tgSend && init.tg.enabled ? ', kanalga ham shu vaqtda yuboriladi' : ''}.`}</p> : null)}
            </div>
            <div className="f">
              <label className="lbl" htmlFor="f-author">
                Muallif
              </label>
              <Tanlov
                id="f-author"
                value={d.author == null ? '' : String(d.author)}
                onChange={(v) => set('author', v ? Number(v) : null)}
                empty="Ko‘rsatilmagan"
                options={authors.map((a) => ({ v: String(a.id), t: a.name, hint: a.position || undefined }))}
              />
            </div>
            {id && (
              <div className="pub-meta">
                <span>
                  <Icon name="history" size={16} />
                  {versions} ta saqlangan versiya
                </span>
                {oldAdminHref && (
                  <a href={`${oldAdminHref}/versions`} target="_blank" rel="noopener noreferrer">
                    Tarix
                  </a>
                )}
              </div>
            )}
            {id && (elon || isAdmin) && (
              <div className="pub-danger">
                {elon && (
                  <button type="button" onClick={unpublish}>
                    {rejada ? 'Rejadan olish' : 'Saytdan olish'}
                  </button>
                )}
                {isAdmin &&
                  (confirmDel ? (
                    <span className="pub-confirm">
                      O‘chirilsinmi?
                      <button type="button" className="is-red" onClick={remove}>
                        Ha, o‘chirish
                      </button>
                      <button type="button" onClick={() => setConfirmDel(false)}>
                        Yo‘q
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="is-red" onClick={() => setConfirmDel(true)}>
                      <Icon name="trash" size={16} />
                      O‘chirish
                    </button>
                  ))}
              </div>
            )}
          </section>
          <TgCard
            id={id}
            status={elon ? 'published' : 'draft'}
            init={init.tg}
            last={tgLast}
            send={d.tgSend}
            text={d.tgText}
            title={d.title}
            excerpt={d.excerpt}
            publishedAt={d.publishedAt}
            hasImage={!!image}
            dirty={dirty}
            onSend={(v) => set('tgSend', v)}
            onText={(v) => set('tgText', v)}
            say={say}
            onSaqlandi={setSavedAt}
          />

          <section className="card">
            <h3>Havola va manba</h3>
            <label className="lbl" htmlFor="f-slug">
              Sahifa manzili
            </label>
            <div className={errors.slug ? 'slug has-err' : 'slug'}>
              <span>/yangiliklar/</span>
              {d.generateSlug ? (
                <b>{d.slug || 'sarlavhadan yasaladi'}</b>
              ) : (
                <input id="f-slug" value={d.slug} onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} />
              )}
              <button
                type="button"
                title={d.generateSlug ? 'Qo‘l bilan o‘zgartirish' : 'Sarlavhadan avtomatik yasash'}
                onClick={() => set('generateSlug', !d.generateSlug)}
              >
                <Icon name={d.generateSlug ? 'lock' : 'unlock'} size={16} />
              </button>
            </div>
            {err('slug') ?? <p className="help">{d.generateSlug ? 'Saqlanganda sarlavhadan avtomatik yasaladi.' : 'Faqat lotin kichik harflari, raqam va chiziqcha.'}</p>}
            <div className="f">
              <label className="lbl" htmlFor="f-src">
                Manba havolasi
              </label>
              <input id="f-src" className={errors.source ? 'inp has-err' : 'inp'} placeholder="https://t.me/…" value={d.source} onChange={(e) => set('source', e.target.value)} />
              {err('source')}
            </div>
          </section>
        </aside>
      </div>

      {picker && (
        <MediaPicker
          multiple={picker === 'gallery'}
          title={picker === 'image' ? 'Asosiy rasm' : 'Fotogalereyaga surat qo‘shish'}
          onClose={() => setPicker(null)}
          onPick={(items) => {
            if (picker === 'image') {
              setImage(items[0])
              set('image', items[0].id)
            } else {
              const n = [...gallery, ...items.filter((x) => !gallery.some((g) => g.id === x.id))].slice(0, 24)
              setGallery(n)
              set('gallery', n.map((x) => x.id))
            }
            setPicker(null)
          }}
        />
      )}

      {pv && <PreviewPane data={pvData} onClose={closePv} />}

      <Saqlanmagan dirty={dirty} />

      <p className="kbd-hint">
        <kbd>⌘S</kbd> — saqlash
        {!id && (
          <>
            {' · '}
            <Link href="/boshqaruv/yangiliklar">Ro‘yxatga qaytish</Link>
          </>
        )}
      </p>
    </>
  )
}
