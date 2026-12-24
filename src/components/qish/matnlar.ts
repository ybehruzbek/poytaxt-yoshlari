/** Ekrandagi yozuvlar egallagan joylar — qor ularning ustiga chiqmasligi uchun (QorCanvas). */
export type Joy = { l: number; t: number; r: number; b: number }

const TUGMA = 'button, input, textarea, select, .btn, .more-btn'
/** suratlar ham ochiq qoladi (yuzlar to‘silmasin); bosh ekran kollaji bundan mustasno */
const SURAT = 'main img, main video'
/** ko‘rinadigan qismdan tashqarida ham shuncha zaxira olinadi — aylantirganda yozuv “kutilmaganda” chiqmaydi */
const ZAXIRA = 500

/** Matn satrlari va tugmalarning to‘rtburchaklari (ekran koordinatasida) */
export function matnJoylari(): Joy[] {
  const h = window.innerHeight
  const joylar: Joy[] = []
  const yaqin = (q: DOMRect) => q.bottom > -ZAXIRA && q.top < h + ZAXIRA && q.width > 0
  const qosh = (q: DOMRect) => {
    if (yaqin(q)) joylar.push({ l: q.left, t: q.top, r: q.right, b: q.bottom })
  }
  const oraliq = document.createRange()
  const kez = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      if (n.nodeType === Node.TEXT_NODE) return n.nodeValue?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
      const el = n as Element
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName) || el.classList.contains('qish-bezak')) return NodeFilter.FILTER_REJECT
      if (el.matches(TUGMA) || (el.matches(SURAT) && !el.closest('.hero'))) return NodeFilter.FILTER_ACCEPT
      // uzoqdagi bo‘limlar ichiga kirilmaydi — hisob yengil qoladi
      if (/^(SECTION|ARTICLE|FOOTER)$/.test(el.tagName)) {
        const q = el.getBoundingClientRect()
        if (q.bottom < -ZAXIRA || q.top > h + ZAXIRA) return NodeFilter.FILTER_REJECT
      }
      return NodeFilter.FILTER_SKIP
    },
  })
  while (kez.nextNode()) {
    const n = kez.currentNode
    if (n.nodeType === Node.TEXT_NODE) {
      oraliq.selectNodeContents(n)
      for (const q of oraliq.getClientRects()) qosh(q)
    } else qosh((n as Element).getBoundingClientRect())
  }
  return joylar
}

/** nuqtadan eng yaqin yozuvgacha masofa, px (yozuv ichida — 0) */
export function masofa(x: number, y: number, joylar: Joy[], chegara: number): number {
  let eng = chegara
  for (const j of joylar) {
    const dy = Math.max(j.t - y, 0, y - j.b)
    if (dy >= eng) continue
    const dx = Math.max(j.l - x, 0, x - j.r)
    if (dx >= eng) continue
    const d = Math.hypot(dx, dy)
    if (d < eng) eng = d
    if (!eng) break
  }
  return eng
}
