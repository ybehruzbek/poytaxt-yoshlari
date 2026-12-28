'use client'

import { useEffect, useRef, useState } from 'react'

import { reportTextError } from '@/app/(frontend)/actions/text-error'
import { NET_ERR, safeCall } from '@/lib/net'

type Sel = { text: string; context: string }

/**
 * Matndagi xato haqida xabar beriş: tashrif buyuruvçi xatoni belgilab Ctrl/Command+Enter bosadi —
 * oyna oçiladi (sensorli ekranda — belgilagandan keyin chiqadigan tugma bilan), belgilangan matn va (ixtiyoriy) izoh admin paneldagi “Matndagi xatolar”ga yuboriladi.
 */
function belgilangan(): Sel | null {
  const s = window.getSelection()
  const text = s?.toString().trim() ?? ''
  if (!text) return null
  // atrofidagi matn: belgilangan qismni töliq öz ičiga olgan eng yaqin element
  const anc = s?.rangeCount ? s.getRangeAt(0).commonAncestorContainer : null
  const base = anc instanceof Element ? anc : anc?.parentElement
  const node = base?.closest('p, li, h1, h2, h3, h4, td, dd, blockquote, article, section') ?? base
  return { text: text.slice(0, 300), context: (node?.textContent ?? '').trim().slice(0, 2000) }
}

export function TextErrorReport() {
  const [sel, setSel] = useState<Sel | null>(null)
  // sensorli ekran: belgilangan matn uchun chiqadigan tugma
  const [tug, setTug] = useState<Sel | null>(null)
  const [comment, setComment] = useState('')
  const [state, setState] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, setPending] = useState(false)
  const trap = useRef<HTMLInputElement>(null)
  const dlg = useRef<HTMLDialogElement>(null)

  const och = (x: Sel) => {
    setSel(x)
    setTug(null)
    setComment('')
    setState(null)
    dlg.current?.showModal()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return
      const x = belgilangan()
      if (!x) return
      e.preventDefault()
      och(x)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // klaviaturasiz qurilma: matn belgilanib, barmoq olingach tugma chiqadi
  useEffect(() => {
    if (!window.matchMedia('(hover: none) and (pointer: coarse)').matches) return
    let id = 0
    const on = () => {
      window.clearTimeout(id)
      // kechikish: belgilash tugashini kutadi va tugma bosilganda belgi yo‘qolsa ham bosishga ulguriladi
      id = window.setTimeout(() => {
        const n = window.getSelection()?.anchorNode
        const el = n instanceof Element ? n : n?.parentElement
        setTug(el?.closest('main, footer') && !el.closest('form') ? belgilangan() : null)
      }, 350)
    }
    document.addEventListener('selectionchange', on)
    return () => {
      window.clearTimeout(id)
      document.removeEventListener('selectionchange', on)
    }
  }, [])

  const send = async () => {
    if (!sel) return
    setPending(true)
    const res = await safeCall(
      () =>
        reportTextError({
          ...sel,
          comment,
          page: location.pathname,
          website: trap.current?.value,
        }),
      { ok: false, message: NET_ERR },
    )
    setPending(false)
    setState(res)
  }

  return (
    <>
      {tug && (
        <button
          type="button"
          className="te-tug"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => och(tug)}
        >
          Xato haqida xabar berish
        </button>
      )}
      <dialog ref={dlg} className="te" aria-labelledby="te-h" onClose={() => setSel(null)}>
        <form
          method="dialog"
          className="te-in"
          onSubmit={(e) => (e.preventDefault(), state?.ok ? dlg.current?.close() : send())}
        >
          <h2 id="te-h">Matndagi xato</h2>
          <input
            ref={trap}
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="te-trap"
          />
          {state?.ok ? (
            <p className="te-ok" role="status">
              {state.message}
            </p>
          ) : (
            <>
              <p className="te-l">Siz belgilagan matn:</p>
              <blockquote className="te-q">{sel?.text}</blockquote>
              <label className="te-l" htmlFor="te-c">
                To‘g‘ri variant yoki izoh (ixtiyoriy)
              </label>
              <textarea
                id="te-c"
                rows={3}
                maxLength={1000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              {state && !state.ok && (
                <p className="te-err" role="alert">
                  {state.message}
                </p>
              )}
            </>
          )}
          <div className="te-act">
            <button type="button" className="te-x" onClick={() => dlg.current?.close()}>
              {state?.ok ? 'Yopish' : 'Bekor qilish'}
            </button>
            {!state?.ok && (
              <button
                type="submit"
                className="btn btn-primary"
                disabled={pending}
                aria-busy={pending}
              >
                Yuborish
              </button>
            )}
          </div>
        </form>
      </dialog>
    </>
  )
}
