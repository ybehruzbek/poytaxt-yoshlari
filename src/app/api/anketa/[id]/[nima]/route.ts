import { anketaOl, maxfiyOch, otaRozilikOch } from '@/lib/anketa/baza'
import { HAMMA_MAYDON, type Javoblar } from '@/lib/anketa/maydonlar'
import { tozala } from '@/lib/anketa/tekshiruv'
import { KORILDI, matnli } from '@/lib/boshqaruv/anketa'
import { maxfiyQayd, maxfiyRuxsat, QAYD_XATO } from '@/lib/boshqaruv/anketa-ruxsat'
import { getPayloadClient } from '@/lib/boshqaruv/auth'
import { isId } from '@/lib/boshqaruv/guard'
import { darajaNomi } from '@/lib/guvohnoma/daraja'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { telefonKorinish } from '@/lib/telefon'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const SARLAVHA = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' }
const rad = (status: number, matn = '') => new Response(matn || null, { status, headers: { ...SARLAVHA, 'Content-Type': 'text/plain; charset=utf-8' } })
const X = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Ma’lumotnoma (chop etiladigan sahifa) va ota-ona roziligi: faqat administrator, sababi jurnalga yoziladi */
export async function POST(req: Request, ctx: { params: Promise<{ id: string; nima: string }> }) {
  const yoq = await maxfiyRuxsat()
  if (yoq) return rad(403, yoq)
  const p = await ctx.params
  const id = Number(p.id)
  if (!isId(id) || (p.nima !== 'malumotnoma' && p.nima !== 'ota')) return rad(404)
  try {
    const sabab = String((await req.formData()).get('sabab') ?? '').trim().slice(0, 200)
    if (sabab.length < 5) return rad(400, 'Nima uchun kerakligini yozing.')
    const [m, a] = await Promise.all([(await getPayloadClient()).findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true, disableErrors: true }), anketaOl(id)])
    if (!m || !a) return rad(404)
    if (p.nima === 'ota') {
      const o = otaRozilikOch(a)
      if (!o) return rad(404)
      const x = JSON.parse(o) as { tur: string; fayl: string }
      if (!(await maxfiyQayd(id, 'Ota-ona roziligi ko‘rildi', sabab))) return rad(500, QAYD_XATO)
      const rasm = /^image\/(jpeg|png|webp)$/.test(x.tur)
      return new Response(new Uint8Array(Buffer.from(x.fayl, 'base64')), { headers: { ...SARLAVHA, 'Content-Type': rasm ? x.tur : 'application/pdf', 'Content-Disposition': `${rasm ? 'inline' : 'attachment'}; filename="ota-ona-roziligi${rasm ? '' : '.pdf'}"`, 'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox" } })
    }
    const yopiq = a.toliqAt ? maxfiyOch(a) : null
    if (!yopiq) return rad(404, 'Anketa to‘ldirilmagan yoki uni ochib bo‘lmadi.')
    if (!(await maxfiyQayd(id, KORILDI, `Ma’lumotnoma: ${sabab}`))) return rad(500, QAYD_XATO)
    return new Response(malumotnoma({ ism: m.name, tug: nuqtali(m.birthDate), joy: m.place, tel: telefonKorinish(m.phone), pochta: m.email ?? '', bosqich: darajaNomi(m.level), raqam: m.certNo ?? '' }, { ...tozala(a.ochiq), ...yopiq }), {
      headers: { ...SARLAVHA, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" },
    })
  } catch (e) {
    logError('anketa-hujjat', e)
    return rad(500)
  }
}

type M = { ism: string; tug: string; joy: string; tel: string; pochta: string; bosqich: string; raqam: string }
function malumotnoma(m: M, j: Javoblar): string {
  const v = (k: string) => matnli(HAMMA_MAYDON.find((x) => x.k === k)!, j)
  const yoq = (s: string) => (/^yo‘q\.?$/i.test(s) ? 'yo‘q' : s)
  const til = [['rus', v('rus')], ['ingliz', v('ingliz')]].filter(([, d]) => d && d !== 'Bilmayman').map(([t, d]) => `${t} tili (${d.toLowerCase()})`)
  const boshqa = v('tillar') === 'Yo‘q' ? '' : v('tillar').toLowerCase()
  const manzil = ['viloyat', 'tuman', 'mahalla', 'uy'].map(v).filter(Boolean).join(', ')
  const tosh = v('turar') === 'Doimiy manzilim bilan bir xil' ? 'doimiy manzili bilan bir xil' : [v('toshTuman'), v('toshMahalla'), v('toshUy')].filter(Boolean).join(', ')
  const q: [string, string][] = [
    ['Tug‘ilgan sanasi va joyi', [m.tug, v('tugJoy')].filter(Boolean).join(', ')],
    ['Millati', v('millat')],
    ['Shaxsini tasdiqlovchi hujjat', `${v('hujjat')}, ${v('seriya')} ${v('raqam')}, ${v('berilgan')} kuni ${v('bergan')} tomonidan berilgan, ${v('muddat')} gacha amal qiladi`],
    ['JSHSHIR', v('jshshir')],
    ['O‘qish yoki ish joyi', m.joy],
    ['Ma’lumoti', [v('avvalgi'), v('fakultet'), v('yonalish'), v('kurs'), v('shakl').toLowerCase()].filter(Boolean).join(', ')],
    ['Mehnat faoliyati', v('mehnat') || [v('tashkilot'), v('vazifa').toLowerCase()].filter(Boolean).join(', ') || 'yo‘q'],
    ['Qaysi tillarni biladi', [...til, boshqa, v('sertifikat') === 'Yo‘q' ? '' : v('sertifikat')].filter(Boolean).join(', ') || 'yo‘q'],
    ['Davlat mukofotlari', yoq(v('mukofot'))],
    ['Yutuqlari', yoq(v('yutuq'))],
    ['Jamoat ishlari', yoq(v('jamoat'))],
    ['Doimiy yashash manzili', manzil],
    ['Hozirgi yashash manzili', tosh],
    ['Aloqa', [m.tel, m.pochta].filter(Boolean).join(', ')],
    ['Ittifoqdagi a’zolik bosqichi', `${m.bosqich}, guvohnoma raqami ${m.raqam}`],
  ]
  return `<!doctype html><html lang="uz"><meta charset="utf-8"><title>Ma’lumotnoma: ${X(m.ism)}</title><style>@page{size:A4;margin:20mm 18mm}body{font:13pt/1.45 Times,serif;color:#000;max-width:180mm;margin:12mm auto}h1{font-size:15pt;text-align:center;margin:0 0 2mm}h2{font-size:15pt;text-align:center;margin:0 0 7mm}dl{margin:0}div{display:grid;grid-template-columns:58mm 1fr;gap:6mm;padding:1.6mm 0;border-bottom:1px solid #bbb;break-inside:avoid}dt{font-weight:bold}dd{margin:0;white-space:pre-line;overflow-wrap:anywhere}p{margin-top:8mm;text-align:right}small{display:block;margin-bottom:6mm;font:10.5pt Arial,sans-serif;color:#555}@media print{small{display:none}body{margin:0}}</style><small>Chop etish yoki PDF qilib saqlash uchun Ctrl + P (Mac: ⌘ + P) ni bosing. Hujjatda shaxsiy ma’lumot bor: ishlatib bo‘lgach, o‘chiring.</small><h1>MA’LUMOTNOMA</h1><h2>${X(m.ism)}</h2><dl>${q.filter(([, x]) => x).map(([t, x]) => `<div><dt>${X(t)}</dt><dd>${X(x)}</dd></div>`).join('')}</dl><p>${nuqtali(bugunSana())}</p></html>`
}
