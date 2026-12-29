import type { News } from '@/payload-types'

/**
 * Tashkilot yozgan oddiy matn → saytdagi maqola shakli. Bo‘sh qator — yangi xatboshi, “## ” — kichik sarlavha, “- ” — ro‘yxat.
 * Havola va HTML bo‘lib qolmaydi: hammasi matn, kerak bo‘lsa havolani matbuot xizmati qo‘yadi.
 */
type T = Record<string, unknown>
const asos = { direction: 'ltr', format: '', indent: 0, version: 1 }
const matn = (text: string): T => ({ type: 'text', text, detail: 0, format: 0, mode: 'normal', style: '', version: 1 })

export function maqola(s: string): News['content'] {
  const children: T[] = []
  for (const blok of s.replace(/\r/g, '').split(/\n{2,}/)) {
    let oddiy: string[] = []
    let royxat: string[] = []
    const yop = () => {
      if (oddiy.length) children.push({ type: 'paragraph', ...asos, textFormat: 0, textStyle: '', children: oddiy.flatMap((x, i) => (i ? [{ type: 'linebreak', version: 1 }, matn(x)] : [matn(x)])) })
      if (royxat.length) children.push({ type: 'list', ...asos, listType: 'bullet', start: 1, tag: 'ul', children: royxat.map((x, i) => ({ type: 'listitem', ...asos, value: i + 1, children: [matn(x)] })) })
      oddiy = []
      royxat = []
    }
    for (const q of blok.split('\n').map((x) => x.trim()).filter(Boolean)) {
      const h = /^#{1,3}\s+(.+)$/.exec(q)
      const l = /^[-–•]\s+(.+)$/.exec(q)
      if (h) {
        yop()
        children.push({ type: 'heading', ...asos, tag: 'h2', children: [matn(h[1])] })
      } else if (l) {
        if (oddiy.length) yop()
        royxat.push(l[1])
      } else {
        if (royxat.length) yop()
        oddiy.push(q)
      }
    }
    yop()
  }
  return { root: { type: 'root', ...asos, children: children.length ? children : [{ type: 'paragraph', ...asos, children: [] }] } } as unknown as News['content']
}
