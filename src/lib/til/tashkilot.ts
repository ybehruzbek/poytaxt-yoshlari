import { JOYLAR, SOHALAR, TASHKILOTLAR } from './tashkilot-lugat'

/**
 * Tashkilot nomining ruschasi: oliy ta’lim tashkilotlari va davlat idoralari lug‘atdan, maktab, litsey va texnikumlar qoida bilan.
 * Xususiy firma, bank va xususiy OTTning o‘z nomi (brendi) o‘zgarmaydi. Ishonchli ruschasi bo‘lmasa — null, nom o‘zbekcha qoladi.
 */
type Joy = { nom: string; sifat: string }
let joylar: Map<string, Joy> | null = null
let nomlar: Map<string, string> | null = null
let sohalar: Map<string, string> | null = null
const kalit = (s: string) => s.replace(/[‘’ʻʼ'`]/g, '’').replace(/\s+/g, ' ').trim().toLowerCase()
function yukla() {
  joylar = new Map(JOYLAR.split(/[\n|]/).filter(Boolean).map((q) => { const [uz, r] = q.split('='); const [nom, s] = r.split(','); return [kalit(uz), { nom, sifat: s }] }))
  const lug = (m: string) => new Map(m.split('\n').filter((q) => q.includes(' => ')).map((q) => { const [a, b] = q.split(' => '); return [kalit(a), b.trim()] as const }))
  nomlar = lug(TASHKILOTLAR)
  sohalar = lug(SOHALAR)
}
/** Андижанский, -ая (область), -ого (района) */
const sifat = (j: Joy, q: 'ий' | 'ая' | 'ого' | 'ой') => `${j.sifat}ск${q}`
const JOY = '([\\p{Lu}][\\p{L}‘’ ]*?)'
const re = (s: string) => new RegExp(`^${s}$`, 'u')

/** “Andijon shahri” → город Андижан, “Asaka tumani” → Асакинский район, “Buxoro viloyati” → Бухарская область */
function hudud(s: string, qaratqich = false): string | null {
  const m = re(`${JOY} (tuman|shahar|viloyat)i?`).exec(s.replace(/shahri$/, 'shahari'))
  const j = m && joylar!.get(kalit(m[1]))
  if (!m || !j) return null
  if (m[2] === 'shahar') return qaratqich ? `города ${j.nom}` : `город ${j.nom}`
  if (m[2] === 'viloyat') return qaratqich ? `${sifat(j, 'ой')} области` : `${sifat(j, 'ая')} область`
  return qaratqich ? `${sifat(j, 'ого')} района` : `${sifat(j, 'ий')} район`
}

/** Texnikum yo‘nalishi: aniqlovchi oldin (педагогический техникум) yoki keyin (техникум цифровых технологий) turadi */
const TEXNIKUM: [string, string, string][] = [
  ['pedagogika', 'педагогический техникум', ''], ['yuridik', 'юридический техникум', ''], ['transport', 'транспортный техникум', ''], ['tibbiyot', 'медицинский техникум', ''], ['soliq', 'налоговый техникум', ''], ['energetika', 'энергетический техникум', ''],
  ['“yashil”', '“зеленый” техникум', ''], ['xalqaro tibbiyot', 'международный медицинский техникум', ''], ['innovatsion tibbiyot', 'инновационный медицинский техникум', ''], ['innovatsion-tibbiyot', 'инновационный медицинский техникум', ''],
  ['turizm va madaniy meros', 'техникум', 'туризма и культурного наследия'], ['turizm va mehmonxona menejmenti', 'техникум', 'туризма и гостиничного менеджмента'], ['raqamli texnologiyalar', 'техникум', 'цифровых технологий'], ['raqamli texnologiyalari', 'техникум', 'цифровых технологий'],
  ['ilg‘or kasbiy mahorat', 'техникум', 'передового профессионального мастерства'], ['iqtisodiyot va soliq', 'экономико-налоговый техникум', ''], ['geodeziya va kartografiya', 'техникум', 'геодезии и картографии'], ['noshirlik-matbaa', 'издательско-полиграфический техникум', ''],
  ['raqamli iqtisodiyot va servis', 'техникум', 'цифровой экономики и сервиса'], ['stomatologiya va tibbiyot', 'техникум', 'стоматологии и медицины'], ['kasb-hunar va tibbiyot', 'профессионально-медицинский техникум', ''], ['yuridik va xizmat ko‘rsatish', 'техникум', 'права и сферы услуг'],
  ['xizmat ko‘rsatish va servis', 'техникум', 'обслуживания и сервиса'], ['tibbiyot va IT', 'техникум', 'медицины и IT'], ['agrotexnologiyalar va biznes', 'техникум', 'агротехнологий и бизнеса'], ['salomatlik', 'техникум', 'здоровья'], ['innovatsion tibbiyot va salomatlik', 'техникум', 'инновационной медицины и здоровья'],
  ['Abu Ali ibn Sino nomidagi Jamoat salomatligi', 'техникум', 'общественного здоровья имени Абу Али ибн Сино'],
  ['imkoniyati cheklangan shaxslar uchun ixtisoslashtirilgan maxsus', 'специализированный техникум', 'для лиц с ограниченными возможностями'], ['imkoniyatlari cheklangan shaxslar uchun ixtisoslashtirilgan maxsus', 'специализированный техникум', 'для лиц с ограниченными возможностями'],
]
function texnikum(s: string): string | null {
  let m = re(`(${JOY.slice(1, -1)} (?:tuman|shahar)i?) (\\d+)-son texnikumi`).exec(s)
  if (m) { const h = hudud(m[1], true); return h && `Техникум № ${m[2]} ${h}` }
  m = re(`(${JOY.slice(1, -1)} (?:tuman|shahar)i?) texnikumi`).exec(s)
  if (m) { const h = hudud(m[1], true); if (h) return `Техникум ${h}` }
  m = re('(?:(\\d+)-son )?(.+?) texnikumi?').exec(s)
  if (!m) return null
  for (const [uz, bosh, oxir] of [...TEXNIKUM].sort((a, b) => b[0].length - a[0].length)) {
    if (!m[2].endsWith(` ${uz}`)) continue
    const nom = m[2].slice(0, -uz.length - 1)
    const oq = nom.replace(/ (?:tuman|shahar|viloyat|shahri|tumani|viloyati)$/, '')
    const j = joylar!.get(kalit(oq))
    const kim = nom === 'Respublika' ? 'Республиканский' : nom === 'Qoraqalpog‘iston Respublikasi' ? 'Каракалпакский' : j ? (/viloyat/.test(nom) ? '' : sifat(j, 'ий')) : null
    if (kim === null) return null // xususiy texnikumning o‘z nomi: brend saqlanadi
    const b = `${kim} ${bosh}${m[1] ? ` № ${m[1]}` : ''}${oxir ? ` ${oxir}` : ''}${kim ? '' : ` ${hudud(nom, true)}`}`.trim()
    return b[0].toUpperCase() + b.slice(1)
  }
  return null
}

/** Muassasaga nomi berilganlar, qaratqich kelishigida. Ro‘yxatda yo‘q ism taxminan o‘girilmaydi */
const NOMIDAGI = new Map(Object.entries({
  'M.S.Vosiqova': 'М.С. Васиковой', 'M.S. Vosiqova': 'М.С. Васиковой', 'H.K.Muhitdinova': 'Х.К. Мухитдиновой', 'S.H.Sirojiddinov': 'С.Х. Сираджиддинова', 'Muhammad al-Xorazmiy': 'Мухаммада аль-Хорезми', 'al-Xorazmiy': 'аль-Хорезми', 'Abu Ali ibn Sino': 'Абу Али ибн Сино',
  'Abdulla Qodiriy': 'Абдуллы Кадыри', 'Hamid Olimjon va Zulfiya': 'Хамида Алимджана и Зульфии', 'Muhammad Yusuf': 'Мухаммада Юсуфа', 'Ibroyim Yusupov': 'Ибрайима Юсупова', 'Is’hoqxon Ibrat': 'Исхакхана Ибрата', 'Erkin Vohidov': 'Эркина Вахидова', Ogahiy: 'Огахи', 'Halima Xudoyberdiyeva': 'Халимы Худайбердиевой',
}).map(([k, v]) => [kalit(k), v]))

const katta = (s: string) => s.replace(/\p{L}/u, (h) => h.toUpperCase())
function maktab(s: string): string | null {
  let m = /^(\d+)(?:-son(?:li)?)?[- ]?(?:umum(?:iy o‘rta)? ta’lim )?maktab(?:i)?( \(IDUM\))?$/u.exec(s)
  if (m) return `${m[2] ? 'Специализированная школа' : 'Школа'} № ${m[1]}`
  m = /^(?:(\d+)-son )?(?:(davlat )?(ixtisoslashtirilgan|maxsus|sanatoriy|skolioz maxsus|davlat ixtisoslashtirilgan) )?maktab-internati?$/u.exec(s)
  if (m) { const t = m[3] ?? ''; return `${/ixtisos/.test(t) ? 'Специализированная ш' : /maxsus/.test(t) ? 'Специальная ш' : /sanatoriy/.test(t) ? 'Санаторная ш' : 'Ш'}кола-интернат${m[1] ? ` № ${m[1]}` : ''}` }
  m = /^(?:(\d+)-son )?ixtisoslashtirilgan(?: maxsus)? maktabi?$/u.exec(s)
  if (m) return `Специализированная школа${m[1] ? ` № ${m[1]}` : ''}`
  m = /^(.+) nomidagi (ijod maktabi|ixtisoslashtirilgan maktabi?)$/u.exec(s)
  if (m) { const n = NOMIDAGI.get(kalit(m[1])); return n ? `${m[2].startsWith('ijod') ? 'Творческая' : 'Специализированная'} школа имени ${n}` : null }
  m = re(`(${JOY.slice(1, -1)} shahri)dagi al-Xorazmiy ixtisoslashtirilgan maktabi`).exec(s)
  if (m) { const h = hudud(m[1]); return h && `Специализированная школа имени аль-Хорезми, ${h}` }
  // xususiy maktab: turi ruscha, nomi o‘zgarmaydi
  m = /^(.+) xususiy (maktab(?:i|lari)|litseyi)$/iu.exec(s)
  if (m) return `${/litsey/i.test(m[2]) ? 'Частный лицей' : 'Частная школа'} ${m[1]}`
  // hudud nomi oldida: “Andijon tumani ixtisoslashtirilgan maktabi”, “Denov tumani 79-maktab”, “Andijon shahar 24-umum ta’lim maktabi”
  m = re(`(${JOY.slice(1, -1)} (?:tumani?|shahar|shahri))(?:dagi)? ((?:\\d|ixtisos|maxsus|davlat|sanatoriy|skolioz).+)`).exec(s)
  if (m) { const [h, q] = [hudud(m[1], true), maktab(m[2])]; return h && q && `${q} ${h}` }
  m = re(`(${JOY.slice(1, -1)} shahri)dagi (Prezident|muhandislik) maktabi`).exec(s)
  if (m) { const h = hudud(m[1]); return h && `${m[2] === 'Prezident' ? 'Президентская' : 'Инженерная'} школа, ${h}` }
  m = re(`${JOY} ixtisoslashtirilgan(?: (san’at))? maktabi`).exec(s)
  if (m) { const j = joylar!.get(kalit(m[1])); return j ? `${sifat(j, 'ая')} специализированная ${m[2] ? 'школа искусств' : 'школа'}` : null }
  return null
}

function litsey(s: string): string | null {
  let m = /^(.+?) huzuridagi()(?: (.+?) nomidagi) akademik litseyi?$/u.exec(s) ?? /^()()(.+?) nomidagi akademik litseyi?$/u.exec(s) ?? /^(.+?)(?:ning)?(?: huzuridagi)?(?: (\d+)-son)? akademik litseyi?$/u.exec(s)
  if (!m) return null
  const [, ota, n, xom] = m
  const kim = xom && NOMIDAGI.get(kalit(xom))
  if (xom && !kim) return null
  if (!ota) return `Академический лицей имени ${kim}`
  m = re(`Ichki ishlar vazirligi ${JOY}`).exec(ota)
  const iiv = m && joylar!.get(kalit(m[1]))
  if (iiv) return `${sifat(iiv, 'ий')} академический лицей Министерства внутренних дел`
  // “TDYU huzuridagi Qashqadaryo viloyat akademik litseyi”
  const v = re(`(.+?) huzuridagi (${JOY.slice(1, -1)} viloyat)`).exec(ota)
  const t = nomlar!.get(kalit(v ? v[1] : ota.replace(/ huzuridagi$/, '')))
  if (!t) return null
  const j = v && joylar!.get(kalit(v[2].replace(/ viloyat$/, '')))
  return `${j ? `${sifat(j, 'ий')} а` : 'А'}кадемический лицей${n ? ` № ${n}` : ''}${kim ? ` имени ${kim}` : ''}, ${t}`
}

function idora(s: string): string | null {
  let m = re(`(${JOY.slice(1, -1)} (?:tumani?|shahar|shahri|viloyati?)) hokimligi(?: (.+))?`).exec(s)
  if (m) { const h = hudud(m[1], true); const b = m[2] && /^yoshlar ishlari bo‘limi$/u.test(m[2].replace('\u00f5', 'o‘')) ? 'Отдел по делам молодежи, х' : m[2] ? null : 'Х'; return h && b && `${b}окимият ${h}` }
  m = re('(.+?) (Mirobod|[\\p{Lu}][\\p{L}‘’]+) tumani (bo‘limi|bo‘linmasi|filiali)').exec(s)
  if (m) {
    const [ota, h] = [bitta(m[1].replace(/ Toshkent shahar$/, '')), hudud(`${m[2]} tumani`)]
    return ota && h && `${ota}, ${m[3] === 'bo‘limi' ? 'отдел' : m[3] === 'filiali' ? 'филиал' : 'подразделение'}, ${h}`
  }
  return null
}

function bitta(s: string): string | null {
  const t = nomlar!.get(kalit(s))
  if (t) return t
  // filial, fakultet va kampus: “… Samarqand filiali”
  const m = re(`(.+?)(?:ning)? (${JOY.slice(1, -1)}) (filiali|fakulteti|kampusi|bo‘linmasi)`).exec(s)
  if (m) {
    const so = s.split(' ')
    for (const n of [2, 1]) { // “Yangi Namangan” kabi ikki so‘zli nomlar
      const j = joylar!.get(kalit(so.slice(-1 - n, -1).join(' ')))
      const ota = j && so.slice(0, -1 - n).join(' ').replace(/ning$/, '')
      if (!j || !ota) continue
      const o = nomlar!.get(kalit(ota)) ?? (/universitet|institut/i.test(ota) ? null : ota)
      if (o) return `${o}, ${sifat(j, 'ий')} ${{ filiali: 'филиал', fakulteti: 'факультет', kampusi: 'кампус', 'bo‘linmasi': 'филиал' }[m[3]]}`
    }
  }
  const o = re(`${JOY} olimpiya va paralimpiya sport turlariga tayyorlash markazi`).exec(s)
  if (o) { const j = joylar!.get(kalit(o[1])); return o[1] === 'Respublika' || j ? `${j ? sifat(j, 'ий') : 'Республиканский'} центр подготовки по олимпийским и паралимпийским видам спорта` : null }
  return maktab(s) ?? texnikum(s) ?? litsey(s) ?? idora(s) ?? hudud(s)
}

const FIRMA = /(?:MChJ|\bAJ\b|\bATB\b|xususiy korxonasi|oilaviy korxonasi|unitar korxonasi|fermer xo‘jaligi)/u
export function tashkilotRu(nom: string): string | null {
  if (!joylar) yukla()
  const s = nom.replace(/\u2011/g, '-').replace(/[\s\u00a0]+/g, ' ').trim().replace(/unversiteti/gi, 'universiteti').replace(/ adabiyot universiteti/i, ' adabiyoti universiteti')
  if (!s || FIRMA.test(s)) return null // xususiy firma va banklar o‘z nomi bilan qoladi
  const i = s.indexOf(', ')
  const [a, b] = i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 2)]
  // “Yangihayot tumani, 292-maktab”
  const h = b ? hudud(a) : null
  if (h) { const q = bitta(b); return q && `${katta(h)}, ${/^(?:Академический|Школа|Специал|Санаторная|Частн|Техникум|Творческая|Президентская|Инженерная)/.test(q) ? q[0].toLowerCase() + q.slice(1) : q}` }
  const t = bitta(s)
  if (t) return katta(t)
  if (!b) return null
  // “Yakka tartibdagi tadbirkor, turizm”
  const [o, so] = [bitta(a), sohalar!.get(kalit(b))]
  return o && so ? `${katta(o)}, ${so}` : null
}
