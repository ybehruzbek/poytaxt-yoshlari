'use client'

import { useEffect } from 'react'

import './tanlov-royxati.css'

const YOZ = 700

/**
 * Oddiy <select> bosilganda brauzerning o‘z ro‘yxati emas, saytdagi qidiruvli tanlov (Qidiruv) bilan bir xil ro‘yxat ochiladi.
 * Taklifli yozuv maydonlari (<datalist>) ham shu ko‘rinishda: yozilganiga mos takliflar chiqadi.
 * Shakllar o‘zgarmaydi: qiymat shu selectning o‘ziga yoziladi, `input` va `change` hodisalari yuboriladi.
 * Sichqonchada ham, telefonda ham shunday. Klaviatura va ekran o‘quvchi o‘z odatdagi yo‘lida qoladi.
 */
export function TanlovRoyxati() {
  useEffect(() => {
    let sichqon = false
    let yop: (() => void) | null = null
    let yozilmoqda = false

    const och = (s: HTMLSelectElement | HTMLInputElement, takliflar?: HTMLOptionElement[]) => {
      const ul = document.createElement('ul')
      ul.className = 'sr-royxat'
      ul.setAttribute('aria-hidden', 'true') // ekran o‘quvchi uchun haqiqiy maydon — selectning o‘zi
      ul.style.setProperty('--sr-rang', getComputedStyle(s).color)
      const bandlar: { o: HTMLOptionElement; li: HTMLLIElement }[] = []
      const qosh = (o: HTMLOptionElement) => {
        if (o.hidden) return
        const li = document.createElement('li')
        li.textContent = o.label || o.value
        if (o.disabled) li.className = 'is-yopiq'
        else bandlar.push({ o, li })
        if (!takliflar && o.selected) li.classList.add('is-tanlangan')
        ul.append(li)
      }
      for (const x of takliflar ?? s.children) {
        if (x instanceof HTMLOptGroupElement) {
          const g = document.createElement('li')
          g.className = 'is-guruh'
          g.textContent = x.label
          ul.append(g)
          for (const o of x.children) qosh(o as HTMLOptionElement)
        } else if (x instanceof HTMLOptionElement) qosh(x)
      }
      let faol = takliflar ? -1 : Math.max(0, bandlar.findIndex((x) => x.o.selected))
      const belgila = (n: number, kor = true) => {
        bandlar[faol]?.li.classList.remove('is-faol')
        faol = n
        bandlar[faol]?.li.classList.add('is-faol')
        if (kor) bandlar[faol]?.li.scrollIntoView({ block: 'nearest' })
      }
      const tanla = (n: number) => {
        const b = bandlar[n]
        yop?.()
        if (!b) return
        if (s instanceof HTMLInputElement) {
          // React boshqaradigan maydon ham o‘zgarishni sezsin: qiymat brauzerning asl yozuvchisi bilan qo‘yiladi
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(s, b.o.value)
          yozilmoqda = true
        } else if (b.o.selected) return
        else b.o.selected = true
        s.dispatchEvent(new Event('input', { bubbles: true }))
        s.dispatchEvent(new Event('change', { bubbles: true }))
        yozilmoqda = false
      }
      // <dialog> ichidagi ro‘yxat oynaning ostida qolmasin
      ;(s.closest('dialog') ?? document.body).append(ul)
      const r = s.getBoundingClientRect()
      const past = innerHeight - r.bottom - 14
      const tepa = r.top - 14
      const tepaga = past < Math.min(240, ul.scrollHeight) && tepa > past
      ul.style.maxHeight = `${Math.min(340, tepaga ? tepa : past)}px`
      ul.style.minWidth = `${r.width}px`
      ul.style.maxWidth = `${Math.max(r.width, Math.min(460, innerWidth - 24))}px`
      ul.style.left = `${Math.max(12, Math.min(r.left, innerWidth - ul.offsetWidth - 12))}px`
      ul.style.top = `${tepaga ? r.top - 6 - ul.offsetHeight : r.bottom + 6}px`
      belgila(faol)

      let yozuv = ''
      let vaqt = 0
      const tugma = (e: KeyboardEvent) => {
        const n = bandlar.length
        if (e.key === 'ArrowDown') belgila((faol + 1) % n)
        else if (e.key === 'ArrowUp') belgila((Math.max(faol, 0) - 1 + n) % n)
        else if (e.key === 'Escape') yop?.()
        else if (e.key === 'Tab') return yop?.()
        else if (takliflar) {
          if (e.key !== 'Enter' || faol < 0) return
          tanla(faol)
        } else if (e.key === 'Home') belgila(0)
        else if (e.key === 'End') belgila(n - 1)
        else if (e.key === 'Enter' || (e.key === ' ' && !yozuv)) tanla(faol)
        else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
          yozuv = Date.now() - vaqt < YOZ ? yozuv + e.key.toLowerCase() : e.key.toLowerCase()
          vaqt = Date.now()
          const i = bandlar.findIndex((x) => (x.li.textContent ?? '').toLowerCase().replace(/^[“"]/, '').startsWith(yozuv))
          if (i >= 0) belgila(i)
        } else return
        e.preventDefault()
        e.stopPropagation()
      }
      const tashqari = (e: Event) => {
        if (e.target instanceof Node && (ul.contains(e.target) || e.target === s)) return
        yop?.()
      }
      const yopil = () => yop?.()
      // maydon fokusini yo‘qotmasin: aks holda ro‘yxat tanlovdan oldin yopiladi
      ul.addEventListener('mousedown', (e) => e.preventDefault())
      ul.addEventListener('mousemove', (e) => {
        const i = bandlar.findIndex((x) => x.li === e.target)
        if (i >= 0 && i !== faol) belgila(i, false)
      })
      ul.addEventListener('click', (e) => {
        const i = bandlar.findIndex((x) => x.li === e.target)
        if (i >= 0) tanla(i)
      })
      document.addEventListener('keydown', tugma, true)
      document.addEventListener('mousedown', tashqari, true)
      document.addEventListener('touchstart', tashqari, true)
      document.addEventListener('scroll', tashqari, true)
      addEventListener('resize', yopil)
      s.addEventListener('blur', yopil)
      s.classList.add('sr-ochiq')
      yop = () => {
        yop = null
        ul.remove()
        s.classList.remove('sr-ochiq')
        document.removeEventListener('keydown', tugma, true)
        document.removeEventListener('mousedown', tashqari, true)
        document.removeEventListener('touchstart', tashqari, true)
        document.removeEventListener('scroll', tashqari, true)
        removeEventListener('resize', yopil)
        s.removeEventListener('blur', yopil)
      }
    }

    const maydon = (e: Event) => {
      const s = e.target instanceof Element ? e.target.closest('select') : null
      return s && !s.disabled && !s.multiple && s.size <= 1 ? s : null
    }
    const almashtir = (s: HTMLSelectElement) => {
      const shu = s.classList.contains('sr-ochiq')
      yop?.()
      if (!shu) och(s)
    }
    const taklif = (e: Event) => {
      const s = e.target
      if (!(s instanceof HTMLInputElement) || yozilmoqda) return
      // brauzerning o‘z taklif oynasi chiqmasligi uchun bog‘lanish `data-royxat`ga ko‘chiriladi
      if (s.list) {
        s.dataset.royxat = s.list.id
        s.removeAttribute('list')
      }
      const l = s.dataset.royxat && document.getElementById(s.dataset.royxat)
      if (!(l instanceof HTMLDataListElement)) return
      yop?.()
      if (s.readOnly || s.disabled) return
      const q = s.value.trim().toLowerCase()
      const hammasi = [...l.options]
      const mos = q && !hammasi.some((o) => o.value.toLowerCase() === q) ? hammasi.filter((o) => (o.label || o.value).toLowerCase().includes(q)) : hammasi
      if (mos.length) och(s, mos.slice(0, 80))
    }
    const korsatkich = (e: PointerEvent) => (sichqon = e.pointerType === 'mouse')
    const bosildi = (e: MouseEvent) => {
      const s = e.button || !sichqon ? null : maydon(e)
      if (!s) return
      e.preventDefault()
      s.focus({ preventScroll: true })
      almashtir(s)
    }
    // telefonda: barmoq surilmasdan ko‘tarilsa — bosish. Hodisa to‘xtatilsa, qurilmaning o‘z tanlovi chiqmaydi
    let bosh: { x: number; y: number } | null = null
    const tegdi = (e: TouchEvent) => (bosh = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null)
    const kotarildi = (e: TouchEvent) => {
      const s = maydon(e)
      const q = e.changedTouches[0]
      if (!s || !bosh || Math.hypot(q.clientX - bosh.x, q.clientY - bosh.y) > 10 || !e.cancelable) return
      e.preventDefault()
      if (document.activeElement instanceof HTMLElement && document.activeElement !== s) document.activeElement.blur() // ochiq klaviatura yopilsin
      almashtir(s)
    }
    document.addEventListener('pointerdown', korsatkich, true)
    document.addEventListener('mousedown', bosildi)
    document.addEventListener('focusin', taklif)
    document.addEventListener('input', taklif)
    document.addEventListener('touchstart', tegdi, { passive: true })
    document.addEventListener('touchend', kotarildi, { passive: false })
    return () => {
      yop?.()
      document.removeEventListener('pointerdown', korsatkich, true)
      document.removeEventListener('mousedown', bosildi)
      document.removeEventListener('focusin', taklif)
      document.removeEventListener('input', taklif)
      document.removeEventListener('touchstart', tegdi)
      document.removeEventListener('touchend', kotarildi)
    }
  }, [])
  return null
}
