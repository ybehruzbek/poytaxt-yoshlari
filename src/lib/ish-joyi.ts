import { tekis } from './qidir'

/**
 * Ish joyi: tashkilot turi, nomi va faoliyat sohasi. Brauzer ham, server ham ishlatadi.
 * Turlar — O‘zbekiston Respublikasi tashkiliy-huquqiy shakllar tasniflagichi (O‘zDSt 2847:2014), 24 ta shakl. 152-shakl ikkiga
 * ajratilgan (MChJ va qo‘shimcha mas’uliyatli jamiyat). Tasniflagichda yo‘q ikki band qo‘shilgan: o‘zini o‘zi band qilgan shaxs va xorijiy tashkilot.
 * Sohalar — iqtisodiy faoliyat turlari umumdavlat tasniflagichi, 2-tahrir (IFUT-2, O‘zDT 005-2011), 88 ta bo‘lim.
 */
type Tur = {
  /** tasniflagichdagi kod */
  v: string
  t: string
  izoh?: string
  /** odamlar yozadigan boshqa nomlari: faqat qidiruv uchun */
  soz?: string
  /** guvohnomada nomdan keyin yoziladi: “Rosen” MChJ */
  oxir?: string
  /** nomi so‘ralmaydi, shu yozuvning o‘zi chiqadi */
  nomsiz?: string
}
/** Ko‘p uchraydiganlari boshida */
export const ISH_TURI: Tur[] = [
  { v: '152', t: 'Mas’uliyati cheklangan jamiyat (MChJ)', soz: 'mchj ooo llc firma kompaniya', oxir: 'MChJ' },
  { v: '270', t: 'Muassasa', izoh: 'Davlat idorasi, vazirlik, hokimlik, maktab, bog‘cha, shifoxona va boshqalar', soz: 'davlat tashkiloti poliklinika universitet kollej litsey sud prokuratura' },
  { v: '420', t: 'Yakka tartibdagi tadbirkor (YATT)', soz: 'yatt yakka tadbirkor ip', nomsiz: 'Yakka tartibdagi tadbirkor' },
  { v: 'ozini', t: 'O‘zini o‘zi band qilgan shaxs', soz: 'frilanser samozanyatiy', nomsiz: 'O‘zini o‘zi band qilgan shaxs' },
  { v: '153', t: 'Aksiyadorlik jamiyati (AJ)', izoh: 'Banklar va yirik korxonalar', soz: 'aj oao bank', oxir: 'AJ' },
  { v: '110', t: 'Xususiy korxona', soz: 'xk chp', oxir: 'xususiy korxonasi' },
  { v: '120', t: 'Oilaviy korxona', soz: 'ok', oxir: 'oilaviy korxonasi' },
  { v: '160', t: 'Unitar korxona', izoh: 'Davlat unitar korxonalari ham shu yerda', soz: 'duk davlat korxonasi', oxir: 'unitar korxonasi' },
  { v: '130', t: 'Fermer xo‘jaligi', oxir: 'fermer xo‘jaligi' },
  { v: '140', t: 'Dehqon xo‘jaligi (yuridik shaxs)', oxir: 'dehqon xo‘jaligi' },
  { v: '410', t: 'Dehqon xo‘jaligi (yuridik shaxs tashkil etmagan)', nomsiz: 'Dehqon xo‘jaligi' },
  { v: '430', t: 'Oilaviy tadbirkorlik (yuridik shaxs tashkil etmagan)', nomsiz: 'Oilaviy tadbirkorlik' },
  { v: '152q', t: 'Qo‘shimcha mas’uliyatli jamiyat', soz: 'qmj', oxir: 'qo‘shimcha mas’uliyatli jamiyati' },
  { v: '151', t: 'Xo‘jalik shirkati', soz: 'toliq kommandit', oxir: 'xo‘jalik shirkati' },
  { v: '170', t: 'Ishlab chiqarish kooperativi', oxir: 'ishlab chiqarish kooperativi' },
  { v: '190', t: 'Boshqa tijorat tashkiloti' },
  { v: '210', t: 'Jamoat birlashmasi', soz: 'partiya kasaba ittifoq nnt' },
  { v: '220', t: 'Fuqarolarning o‘zini o‘zi boshqarish organi', izoh: 'Mahalla', soz: 'mfy' },
  { v: '250', t: 'Jamoat fondi', soz: 'jamgarma', oxir: 'jamoat fondi' },
  { v: '260', t: 'Yuridik shaxslar birlashmasi (uyushma)', soz: 'assotsiatsiya' },
  { v: '230', t: 'Matlubot kooperativi', oxir: 'matlubot kooperativi' },
  { v: '240', t: 'Xususiy uy-joy mulkdorlarining shirkati', soz: 'xujmsh', oxir: 'xususiy uy-joy mulkdorlari shirkati' },
  { v: '290', t: 'Boshqa notijorat tashkilot', soz: 'nnt diniy' },
  { v: '310', t: 'Filial', oxir: 'filiali' },
  { v: '320', t: 'Vakolatxona', oxir: 'vakolatxonasi' },
  { v: '330', t: 'Boshqa alohida bo‘linma' },
  { v: 'xorij', t: 'Xorijiy yoki xalqaro tashkilot', soz: 'chet el inc gmbh corporation' },
]

/** Seksiya nomi va bo‘limlari: [kod, rasmiy nomi, guvohnomadagi qisqa nomi, odamlar yozadigan so‘zlar] */
const SEKSIYA: [string, [string, string, string, string?][]][] = [
  ['Qishloq, o‘rmon va baliq xo‘jaligi', [
    ['01', 'Dehqonchilik va chorvachilik, ovchilik va bu sohalarda xizmat ko‘rsatish', 'qishloq xo‘jaligi', 'fermer agro'],
    ['02', 'O‘rmonchilik va yog‘och tayyorlash', 'o‘rmonchilik'],
    ['03', 'Baliq ovlash va akvakultura', 'baliqchilik'],
  ]],
  ['Tog‘-kon sanoati va ochiq konlarni ishlash', [
    ['05', 'Ko‘mir va lignit qazib olish', 'ko‘mir qazib olish'],
    ['06', 'Xom neft va tabiiy gaz qazib olish', 'neft va gaz qazib olish'],
    ['07', 'Metall rudalarini qazib olish', 'metall rudalarini qazib olish', 'oltin'],
    ['08', 'Tog‘-kon sanoati bilan bog‘liq boshqa faoliyat', 'tog‘-kon sanoati'],
    ['09', 'Tog‘-kon sanoati sohasidagi texnik xizmatlar', 'tog‘-kon sanoatiga xizmat ko‘rsatish'],
  ]],
  ['Ishlab chiqaradigan sanoat', [
    ['10', 'Oziq-ovqat mahsulotlari ishlab chiqarish', 'oziq-ovqat ishlab chiqarish', 'non qandolat sut gosht'],
    ['11', 'Ichimliklar ishlab chiqarish', 'ichimliklar ishlab chiqarish', 'suv sharbat'],
    ['12', 'Tamaki mahsulotlari ishlab chiqarish', 'tamaki mahsulotlari ishlab chiqarish'],
    ['13', 'To‘qimachilik mahsulotlari ishlab chiqarish', 'to‘qimachilik', 'tekstil paxta'],
    ['14', 'Kiyim ishlab chiqarish', 'kiyim ishlab chiqarish', 'tikuvchilik atelye'],
    ['15', 'Teri va unga tegishli mahsulotlar ishlab chiqarish', 'charm va poyabzal ishlab chiqarish', 'charm poyabzal'],
    ['16', 'Yog‘och va po‘kak buyumlar (mebeldan tashqari), poxol va to‘qish uchun materiallardan buyumlar ishlab chiqarish', 'yog‘och buyumlar ishlab chiqarish', 'duradgorlik'],
    ['17', 'Qog‘oz va qog‘oz mahsulotlari ishlab chiqarish', 'qog‘oz mahsulotlari ishlab chiqarish'],
    ['18', 'Yozilgan materiallarni nashr qilish va aks ettirish', 'matbaa', 'bosmaxona tipografiya poligrafiya'],
    ['19', 'Koks va neftni qayta ishlash mahsulotlari ishlab chiqarish', 'neft mahsulotlari ishlab chiqarish'],
    ['20', 'Kimyo mahsulotlari ishlab chiqarish', 'kimyo sanoati'],
    ['21', 'Asosiy farmatsevtika mahsulotlari va preparatlari ishlab chiqarish', 'farmatsevtika', 'dori'],
    ['22', 'Rezina va plastmassa buyumlar ishlab chiqarish', 'rezina va plastmassa buyumlar ishlab chiqarish', 'plastik'],
    ['23', 'Boshqa nometall mineral mahsulotlar ishlab chiqarish', 'qurilish materiallari ishlab chiqarish', 'gisht sement shisha beton'],
    ['24', 'Metallurgiya sanoati', 'metallurgiya'],
    ['25', 'Mashina va uskunalardan tashqari tayyor metall buyumlar ishlab chiqarish', 'metall buyumlar ishlab chiqarish', 'temir payvand'],
    ['26', 'Kompyuterlar, elektron va optik mahsulotlar ishlab chiqarish', 'elektronika ishlab chiqarish', 'telefon'],
    ['27', 'Elektr uskunalar ishlab chiqarish', 'elektr uskunalar ishlab chiqarish', 'maishiy texnika kabel'],
    ['28', 'Boshqa toifalarga kiritilmagan mashina va uskunalar ishlab chiqarish', 'mashinasozlik'],
    ['29', 'Avtotransport vositalari, treylerlar va yarim pritseplar ishlab chiqarish', 'avtomobilsozlik', 'avtozavod'],
    ['30', 'Boshqa transport uskunalari ishlab chiqarish', 'transport uskunalari ishlab chiqarish', 'samolyot vagon'],
    ['31', 'Mebel ishlab chiqarish', 'mebel ishlab chiqarish'],
    ['32', 'Boshqa tayyor buyumlar ishlab chiqarish', 'tayyor buyumlar ishlab chiqarish', 'zargarlik hunarmand oyinchoq'],
    ['33', 'Mashina va uskunalarni ta’mirlash va o‘rnatish', 'uskunalarni ta’mirlash'],
  ]],
  ['Elektr, gaz, bug‘ bilan ta’minlash va havoni konditsiyalash', [['35', 'Elektr, gaz, bug‘ bilan ta’minlash va havoni konditsiyalash', 'energetika', 'svet issiqlik']]],
  ['Suv bilan ta’minlash; kanalizatsiya tizimi, chiqindilarni yig‘ish va utilizatsiya qilish', [
    ['36', 'Suvni yig‘ish, qayta ishlash va taqsimlash', 'suv ta’minoti', 'suvoqova'],
    ['37', 'Kanalizatsiya tizimi', 'kanalizatsiya'],
    ['38', 'Chiqindilarni yig‘ish, ishlov berish, yo‘qotish, utilizatsiya qilish', 'chiqindilarni qayta ishlash', 'axlat'],
    ['39', 'Tiklash va chiqindilarni yo‘qotish sohasidagi boshqa xizmatlar', 'ekologik xizmatlar'],
  ]],
  ['Qurilish', [
    ['41', 'Binolar va inshootlar qurish', 'qurilish', 'uy kvartira'],
    ['42', 'Fuqarolik obyektlarini qurish', 'yo‘l va inshootlar qurilishi', 'yol koprik'],
    ['43', 'Ixtisoslashtirilgan qurilish ishlari', 'ixtisoslashtirilgan qurilish', 'tamirlash remont elektrik santexnik'],
  ]],
  ['Ulgurji va chakana savdo; motorli transport vositalari va mototsikllarni ta’mirlash', [
    ['47', 'Avtomobillar va mototsikllar savdosidan tashqari chakana savdo', 'chakana savdo', 'dokon supermarket magazin internet sotuvchi dorixona'],
    ['46', 'Avtomobillar va mototsikllar savdosidan tashqari ulgurji savdo', 'ulgurji savdo', 'optom import eksport'],
    ['45', 'Avtomobil va mototsikllarning ulgurji va chakana savdosi va ularni ta’mirlash', 'avtomobil savdosi va ta’miri', 'avtosalon avtoservis ustaxona moyka'],
  ]],
  ['Tashish va saqlash', [
    ['49', 'Quruqlikdagi va quvur transporti', 'transport', 'taksi yuk avtobus metro temir yol haydovchi'],
    ['50', 'Suv transporti', 'suv transporti'],
    ['51', 'Havo transporti', 'havo transporti', 'aviakompaniya'],
    ['52', 'Ombor xo‘jaligi va yordamchi transport faoliyati', 'ombor va logistika', 'sklad aeroport bojxona'],
    ['53', 'Pochta va kuryerlik faoliyati', 'pochta va kuryerlik', 'yetkazib berish dostavka'],
  ]],
  ['Yashash va ovqatlanish bo‘yicha xizmatlar', [
    ['55', 'Yashash bo‘yicha xizmatlar', 'mehmonxona xizmati', 'mehmonxona hotel xostel'],
    ['56', 'Oziq-ovqat mahsulotlari va ichimliklar yetkazish bo‘yicha xizmatlar', 'umumiy ovqatlanish', 'restoran kafe oshxona oshpaz barista'],
  ]],
  ['Axborot va aloqa', [
    ['58', 'Nashriyotchilik faoliyati', 'nashriyot', 'gazeta jurnal kitob'],
    ['59', 'Kino-videofilmlar, televizion dasturlar, fonogrammalar va musiqali yozuvlarni ishlab chiqarish', 'kino va video ishlab chiqarish', 'studiya montaj'],
    ['60', 'Dasturlar yaratish bo‘yicha faoliyat va teleko‘rsatuv va radioeshittirish', 'teleradio', 'televideniye telekanal jurnalist'],
    ['61', 'Aloqa', 'aloqa', 'telekom internet provayder mobil operator'],
    ['62', 'Kompyuter dasturlashtirish, maslahat berish va boshqa yordamchi xizmatlar', 'axborot texnologiyalari', 'it dasturchi dasturlash software'],
    ['63', 'Axborot xizmati ko‘rsatish sohasidagi faoliyat', 'axborot xizmati', 'sayt portal axborot agentligi'],
  ]],
  ['Moliyaviy va sug‘urta faoliyati', [
    ['64', 'Sug‘urtalash va nafaqa ta’minoti bo‘yicha xizmatlardan tashqari moliyaviy xizmatlar', 'moliyaviy xizmatlar', 'bank mikrokredit'],
    ['65', 'Majburiy ijtimoiy sug‘urtalashdan tashqari sug‘urtalash, qayta sug‘urtalash va nafaqa jamg‘armalari faoliyati', 'sug‘urta'],
    ['66', 'Moliyaviy xizmatlar ko‘rsatish va sug‘urtalash bo‘yicha yordamchi faoliyat', 'moliyaviy yordamchi xizmatlar', 'birja tolov'],
  ]],
  ['Ko‘chmas mulk bilan operatsiyalar', [['68', 'Ko‘chmas mulk bilan operatsiyalar', 'ko‘chmas mulk', 'rieltor ijara']]],
  ['Professional, ilmiy va texnik faoliyat', [
    ['69', 'Huquq va buxgalterlik hisobi sohasidagi faoliyat', 'huquq va buxgalteriya', 'yurist advokat notarius audit buxgalter'],
    ['70', 'Bosh kompaniyalar faoliyati; boshqarish masalalari bo‘yicha maslahat berish', 'boshqaruv bo‘yicha maslahat', 'konsalting'],
    ['71', 'Me’morchilik, muhandislik izlanishlari, texnik sinovlar va tahlil sohasidagi faoliyat', 'me’morchilik va muhandislik', 'arxitektor loyiha'],
    ['72', 'Ilmiy tadqiqotlar va ishlanmalar', 'ilmiy tadqiqotlar', 'olim laboratoriya'],
    ['73', 'Reklama faoliyati va bozor konyunkturasini o‘rganish', 'reklama va marketing', 'smm marketing'],
    ['74', 'Boshqa professional, ilmiy va texnik faoliyat', 'professional xizmatlar', 'dizayn dizayner fotograf tarjimon'],
    ['75', 'Veterinariya faoliyati', 'veterinariya'],
  ]],
  ['Boshqarish bo‘yicha faoliyat va yordamchi xizmatlar ko‘rsatish', [
    ['77', 'Ijara, prokat, lizing', 'ijara va lizing', 'arenda'],
    ['78', 'Ishga joylashtirish', 'ishga joylashtirish', 'kadr hr'],
    ['79', 'Turoperatorlar, turagentlar va boshqa turizm sohasida xizmat ko‘rsatuvchi tashkilotlar faoliyati', 'turizm', 'sayohat gid'],
    ['80', 'Xavfsizlikni ta’minlash va surishtiruv o‘tkazish bo‘yicha faoliyat', 'qo‘riqlash va xavfsizlik', 'qoriqchi oxrana'],
    ['81', 'Binolarga xizmat ko‘rsatish va landshaftni obodonlashtirish bo‘yicha faoliyat', 'binolarga xizmat ko‘rsatish', 'tozalash klining obodonlashtirish'],
    ['82', 'Ma’muriy-boshqaruv, xo‘jalik va boshqa yordamchi xizmat ko‘rsatish sohasidagi faoliyat', 'ma’muriy-yordamchi xizmatlar', 'call markaz ofis tadbir'],
  ]],
  ['Davlat boshqaruvi va mudofaa; majburiy ijtimoiy ta’minot', [['84', 'Davlat boshqaruvi va mudofaa; majburiy ijtimoiy ta’minot', 'davlat boshqaruvi', 'vazirlik hokimlik harbiy iib soliq bojxona favqulodda']]],
  ['Ta’lim', [['85', 'Ta’lim', 'ta’lim', 'maktab bogcha universitet oqituvchi oquv markaz repetitor']]],
  ['Sog‘liqni saqlash va ijtimoiy xizmatlar ko‘rsatish', [
    ['86', 'Sog‘liqni saqlash sohasidagi faoliyat', 'sog‘liqni saqlash', 'tibbiyot shifoxona klinika poliklinika shifokor hamshira stomatologiya'],
    ['87', 'Yashash uchun joy bilan ta’minlagan holda parvarishlash', 'ijtimoiy parvarish', 'muruvvat sahovat'],
    ['88', 'Yashash uchun joy bilan ta’minlamagan holda ijtimoiy xizmatlar ko‘rsatish', 'ijtimoiy xizmatlar', 'inson markazi'],
  ]],
  ['San’at, ko‘ngil ochish va dam olish', [
    ['90', 'Ijod, san’at va ko‘ngil ochish sohasidagi faoliyat', 'ijod va san’at', 'teatr aktyor rassom xonanda'],
    ['91', 'Kutubxonalar, arxivlar, muzeylar va boshqa madaniyat muassasalari', 'madaniyat'],
    ['92', 'Azartli o‘yinlarni tashkil qilish va garov tuzish bo‘yicha xizmatlar', 'lotereya va o‘yinlar', 'lotereya'],
    ['93', 'Sport, dam olishni va ko‘ngil ochishni tashkil etish sohasidagi faoliyat', 'sport va dam olish', 'fitnes trener futbol park'],
  ]],
  ['Boshqa turdagi xizmatlar ko‘rsatish', [
    ['94', 'A’zolik tashkilotlari faoliyati', 'a’zolik tashkilotlari faoliyati', 'jamoat birlashma partiya kasaba uyushma'],
    ['95', 'Kompyuterlarni, shaxsiy foydalanish buyumlari va maishiy tovarlarni ta’mirlash', 'maishiy texnika ta’miri', 'telefon ustasi remont'],
    ['96', 'Boshqa shaxsiy xizmatlar ko‘rsatish', 'maishiy xizmatlar', 'gozallik salon sartarosh kosmetolog kir yuvish'],
  ]],
  ['Uy xizmatchilari yollovchi va o‘z iste’moli uchun tovarlar va xizmatlar ishlab chiqaruvchi uy xo‘jaliklari faoliyati', [
    ['97', 'Uy xizmatchilari yollovchi uy xo‘jaliklari faoliyati', 'uy xizmati', 'enaga'],
    ['98', 'Uy xo‘jaliklari tomonidan o‘z iste’moli uchun turli tovarlar va xizmatlar ishlab chiqarish', 'uy xo‘jaligi'],
  ]],
  ['Eksterritorial tashkilotlar faoliyati', [['99', 'Eksterritorial tashkilotlar faoliyati', 'xalqaro tashkilot', 'elchixona bmt']]],
]
export const SOHALAR = SEKSIYA.flatMap(([seksiya, l]) => l.map(([v, t, qisqa, soz]) => ({ v, t, qisqa, soz, seksiya })))

const TUR_SOZ = /^(mchj|ooo|ооо|llc|ltd|ао|оао|aj|oaj|jsc|xk|чп|yatt|qmj)$/i
const kichik = (s: string) => s.toLocaleLowerCase('uz')
/** Odam nomga qo‘shib yozgan qo‘shtirnoq va tur olib tashlanadi: ““Rosen” MCHJ” → “Rosen” */
export function nomTozala(tur: Tur, nom: string): string {
  let n = nom.replace(/[“”"„«»]/g, ' ').replace(/\s+/g, ' ').trim()
  if (tur.oxir) {
    const w = n.split(' ')
    while (w.length > 1 && TUR_SOZ.test(w[0])) w.shift()
    while (w.length > 1 && TUR_SOZ.test(w[w.length - 1])) w.pop()
    n = w.join(' ')
    for (const x of [tur.oxir, tur.oxir.replace(/i$/, ''), 'mas’uliyati cheklangan jamiyati', 'mas’uliyati cheklangan jamiyat', 'aksiyadorlik jamiyati'])
      if (kichik(n).endsWith(` ${kichik(x)}`)) n = n.slice(0, -x.length - 1).trim()
  }
  return n
}

/** Nomining o‘zidan nima ekani ma’lum: soha qo‘shilmaydi, yozuv qisqa bo‘ladi */
const MALUM = /maktab|bogcha|dmtt|litsey|kollej|texnikum|universitet|institut|akademiya|oquv|shifohona|poliklinika|klinika|gospital|bank|vazirlig|hokim|qomita|agentlig|boshqarma|departament|inspeksiya|sudi?\b|prokuratura|metropolit|mahalla|mfy|dorihona|restoran|kafe|mehmonhona|muzey|kutubhona|teatr|temir yol|aeroport|yoshlar ittifoqi|kasaba|partiya|elchihona/

/** Guvohnoma va ro‘yxatdagi yozuv: “Rosen” MChJ, chakana savdo */
export function ishJoyi(turi: string, nomi: string, sohasi: string): string {
  const tur = ISH_TURI.find((x) => x.v === turi)
  const soha = SOHALAR.find((x) => x.v === sohasi)
  if (!tur || !soha) return ''
  if (tur.nomsiz) return `${tur.nomsiz}, ${soha.qisqa}`
  const n = nomTozala(tur, nomi)
  if (!n) return ''
  const qoshma = tur.v === '310' || tur.v === '320' // filial va vakolatxona nomi qo‘shtirnoqsiz
  const t = tur.oxir ? (qoshma ? `${n} ${tur.oxir}` : `“${n}” ${tur.oxir}`) : n
  return MALUM.test(tekis(t)) || tekis(t).includes(tekis(soha.qisqa)) ? t : `${t}, ${soha.qisqa}`
}

/** “17-maktab” yoki “5-bog‘cha”: raqamli muassasa bir necha tumanda bor */
const RAQAMLI = /^№?\s*\d+\s*-?\s*(sonli\s+)?(umum\S*\s+)?(maktab|dmtt|bog.?cha|poliklinika|oilaviy)/i
export function ishJoyiXatosi(turi: string, nomi: string, sohasi: string): string | null {
  const tur = ISH_TURI.find((x) => x.v === turi)
  if (!tur) return 'Tashkilot turini ro‘yxatdan tanlang.'
  if (!tur.nomsiz) {
    const n = nomTozala(tur, nomi)
    if (n.length < 2 || !/[\p{L}\d]{2}/u.test(n)) return 'Korxona yoki tashkilot nomini to‘liq yozing.'
    if (n.length > 120) return 'Tashkilot nomi 120 belgidan oshmasin.'
    if (RAQAMLI.test(n)) return 'Tumanini ham yozing, masalan: Yunusobod tumani, 17-maktab.'
  }
  return SOHALAR.some((x) => x.v === sohasi) ? null : 'Faoliyat sohasini ro‘yxatdan tanlang.'
}
