/**
 * Maktab, litsey, texnikum va boshqa muassasalar ro‘yxatini shakl uchun ixcham faylga aylantiradi:
 *   node scripts/muassasalar.mjs <muassasalar.json>  →  src/config/muassasalar.json
 * Kirish fayli: [{ hudud, tuman, nom, tur, manba }]. Nomlar ochiq manbalardan: lex.uz qarorlari, vazirlik va agentlik
 * ro‘yxatlari, litsenziya reyestri, © OpenStreetMap contributors (ODbL).
 */
import { readFileSync, writeFileSync } from 'node:fs'

const TARTIB = ['davlat', 'ixtisos', 'litsey', 'texnikum', 'boshqa', 'xususiy']
// litsenziya egasining ismi: bu maktab nomi emas
const SHAXS = new Set(['Xursheda Nasimova', 'Xolmatova Shohida'])
const raqam = (s) => Number(/^\d+/.exec(s)?.[0] ?? Infinity)
const natija = {}
const l = JSON.parse(readFileSync(process.argv[2], 'utf8')).filter((x) => !SHAXS.has(x.nom))
l.sort((a, b) => TARTIB.indexOf(a.tur) - TARTIB.indexOf(b.tur) || raqam(a.nom) - raqam(b.nom) || a.nom.localeCompare(b.nom, 'uz'))
for (const { hudud, tuman, nom, tur } of l) {
  if (!TARTIB.includes(tur)) throw new Error(`noma’lum tur: ${tur}`)
  const t = ((natija[hudud] ??= {})[tuman] ??= [])
  const n = tur === 'xususiy' && !/maktab|litsey|gimnaziya/i.test(nom) ? `${nom} xususiy maktabi` : nom
  if (!t.includes(n)) t.push(n)
}
writeFileSync(new URL('../src/config/muassasalar.json', import.meta.url), JSON.stringify(natija).replace(/\},"/g, '},\n"').replace(/\],"/g, '],\n"') + '\n')
console.log(Object.values(natija).flatMap((x) => Object.values(x)).reduce((s, x) => s + x.length, 0), 'ta muassasa')
