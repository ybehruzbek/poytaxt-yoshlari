/**
 * Bazasiz yig‘ishda (`next build --experimental-build-mode compile`) Next.js ochiq sahifalarni keshlanadigan deb belgilamaydi va ularni
 * har so‘rovda qayta chizadi (sahifaga 150–300 ms protsessor). Bu skript yig‘ilgandan keyin ro‘yxatni (sahifalar.json) kesh jadvaliga
 * qo‘shadi: sahifa birinchi kirishda chiziladi, keyin xotiradan beriladi va `revalidate` muddatida yangilanadi.
 *
 * Himoya: Next versiyasi boshqa bo‘lsa, sahifa yo‘qolgan yoki `force-dynamic` bo‘lib qolgan bo‘lsa, u keshlanmaydi — sayt avvalgidek ishlaydi.
 * Next yangilansa: to‘liq yig‘ishdan (`pnpm build`) keyin `node scripts/isr/yoq.mjs --yoz` ro‘yxatni qayta yozadi.
 */
import fs from 'node:fs'
import path from 'node:path'

const ILDIZ = path.resolve(import.meta.dirname, '../..')
const R = path.join(import.meta.dirname, 'sahifalar.json')
const oqi = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const NEXT = oqi(path.join(ILDIZ, 'node_modules/next/package.json')).version
const M = path.join(ILDIZ, '.next/prerender-manifest.json')

if (process.argv.includes('--yoz')) {
  const m = oqi(M)
  if (!Object.keys(m.dynamicRoutes).length) throw new Error('Avval to‘liq yig‘ing: pnpm build')
  fs.writeFileSync(R, `${JSON.stringify({ next: NEXT, manifest: m.version, dynamicRoutes: m.dynamicRoutes }, null, 1)}\n`)
  console.log(`isr: ${Object.keys(m.dynamicRoutes).length} ta sahifa yozildi (Next ${NEXT})`)
  process.exit(0)
}

/** Sahifa manbasi: shaxsiy yoki har safar yangi bo‘lishi kerak bo‘lgan sahifa keshga tushib qolmasin */
const manba = (yol) => {
  const f = path.join(ILDIZ, 'src/app/(frontend)', yol, 'page.tsx')
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null
}
const TAQIQ = /force-dynamic|next\/headers|searchParams|sessiya/

const r = oqi(R)
const m = oqi(M)
if (r.next !== NEXT || r.manifest !== m.version) {
  console.warn(`isr: ro‘yxat Next ${r.next} uchun, o‘rnatilgani ${NEXT}. Kesh yoqilmadi: scripts/isr/yoq.mjs --yoz`)
  process.exit(0)
}
const olindi = {}
for (const [yol, x] of Object.entries(r.dynamicRoutes)) {
  const s = manba(yol)
  if (s && !TAQIQ.test(s)) olindi[yol] = x
  else console.warn(`isr: ${yol} keshlanmaydi (${s ? 'shaxsiy yoki dinamik' : 'sahifa topilmadi'})`)
}
for (const f of [M, path.join(ILDIZ, '.next/standalone/.next/prerender-manifest.json')]) {
  if (!fs.existsSync(f)) continue
  const j = oqi(f)
  if (Object.keys(j.dynamicRoutes).length) continue // to‘liq yig‘ilgan: Next o‘zi belgilagan
  fs.writeFileSync(f, JSON.stringify({ ...j, dynamicRoutes: olindi }))
}
console.log(`isr: ${Object.keys(olindi).length} ta ochiq sahifa keshlanadi`)
