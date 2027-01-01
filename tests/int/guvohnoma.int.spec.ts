import { crc32, inflateRawSync } from 'node:zlib'

import { describe, expect, it } from 'vitest'

import { OTTLAR } from '@/config/ottlar'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { fakultetTogri } from '@/lib/guvohnoma/lavozim'
import { amalQilishMuddati, bugunSana, nuqtali, rahbarMuddati, sanaTogri, saylanganXatosi, vakolatOxiri, yosh, yoshXatosi } from '@/lib/guvohnoma/muddat'
import { a4Pdf, kartaPdf } from '@/lib/guvohnoma/pdf'
import { qrKod } from '@/lib/guvohnoma/qr'
import { mosmi, qisqartma } from '@/lib/qidir'
import { jinsTaxmin } from '@/lib/shaxs'
import { oziningRaqami, raqamYozilgan } from '@/lib/tgchat/telefon'
import { storiBelgisi, storiIzohi } from '@/lib/tgchat/stori'
import { hujjatKadri, suratOlchovi, suratXatosi } from '@/lib/guvohnoma/surat-talab'
import { birOdam, oxshashOdam } from '@/lib/guvohnoma/shaxs-kaliti'
import { BIR_XIL, izFarqi } from '@/lib/guvohnoma/surat-farqi'
import { ozgarishlar, shaxsFarqi, tahrirMatni } from '@/lib/guvohnoma/tahrir-matn'
import { ornAlmashgan, otaIsmi } from '@/lib/ism'
import royxat from '@/config/muassasalar.json'
import { TUMANLAR } from '@/config/tumanlar'
import { joyXatosi, muassasaNomi, ottTop } from '@/lib/joy-nomi'
import { NET_ERR, safeCall } from '@/lib/net'
import { rateLimited } from '@/lib/rate-limit'
import { panelYoli } from '@/lib/boshqaruv/panel-yoli'
import { havolaTozala, korinishOqi, yutuqIzohi } from '@/lib/kabinet/yutuq-turi'
import { kalitYop } from '@/lib/tgchat/yop'
import { qidiruvMatni, telefonKorinish, telefonNorm } from '@/lib/telefon'
import { fakultetGuruhlari, fakultetNomi, ismShakli, KURSLAR, ottTuri, qisqaNom, talimNomi, talimTogri, toliqNom, yonalishNomi } from '@/lib/guvohnoma/kengash-nomi'
import { och, shifrla } from '@/lib/maxfiy'
import { parolTogri, parolXatosi, parolXesh, yangiParol } from '@/lib/guvohnoma/kabinet-parol'
import { hisobotMatni, xabarlarniYig } from '@/lib/tgchat/xodim-matn'
import { xlsx } from '@/lib/xlsx'

describe('guvohnoma: sana va muddat', () => {
  it('kalendarda yo‘q sanani rad etadi', () => {
    expect(sanaTogri('2006-02-29')).toBe(false)
    expect(sanaTogri('2008-02-29')).toBe(true)
    expect(sanaTogri('2006-3-5')).toBe(false)
  })
  it('yosh tug‘ilgan kunda oshadi', () => {
    expect(yosh('2012-12-24', '2026-12-23')).toBe(13)
    expect(yosh('2012-12-24', '2026-12-24')).toBe(14)
  })
  it('muddat 31 yoshga to‘lishdan bir kun oldin tugaydi', () => {
    expect(amalQilishMuddati('2006-03-15')).toBe('2037-03-14')
    expect(amalQilishMuddati('2008-02-29')).toBe('2039-02-28')
    expect(yosh('2006-03-15', '2037-03-14')).toBe(30)
  })
  it('yetakchi vakolati 2,5 yil, oy oxiri to‘g‘ri hisoblanadi', () => {
    expect(vakolatOxiri('2026-09-15')).toBe('2029-03-14')
    expect(vakolatOxiri('2026-08-31')).toBe('2029-02-27')
    expect(vakolatOxiri('2025-08-31')).toBe('2028-02-28')
  })
  it('yetakchida chegara yo‘q: avvalgi muddatlar o‘tgan bo‘lsa, joriysining oxiri; koordinatorda 2,5 yil', () => {
    const b = '2026-12-30'
    expect(rahbarMuddati('yetakchi', '2026-09-15', b)).toBe('2029-03-14')
    expect(rahbarMuddati('yetakchi', '2023-09-21', b)).toBe('2028-09-20')
    expect(rahbarMuddati('yetakchi', '2018-01-10', b)).toBe('2028-01-09')
    expect(rahbarMuddati('yetakchi', '2024-06-30', b)).toBe('2029-06-29') // birinchi muddat kecha tugagan
    expect(rahbarMuddati('fakultet', '2023-09-21', b)).toBe('2026-03-20')
    expect(saylanganXatosi('yetakchi', '2018-01-10', b)).toBeNull()
    expect(saylanganXatosi('yonalish', '2023-09-21', b)).toMatch(/2,5 yil/)
    expect(saylanganXatosi('yetakchi', '0201-01-10', b)).toBeTruthy()
    expect(saylanganXatosi('yetakchi', '2027-01-10', b)).toBeTruthy()
  })
  it('bugungi sana Toshkent vaqti bo‘yicha', () => {
    expect(bugunSana(new Date('2026-12-31T19:30:00Z'))).toBe('2027-01-01')
    expect(nuqtali('2006-03-15')).toBe('15.03.2006')
  })
})

describe('guvohnoma: holat', () => {
  const m = { status: 'qabul', certRevokedAt: null, certValidUntil: '2037-03-14' }
  it('oddiy a’zolik tasdiqsiz haqiqiy; rad, bekor va muddat', () => {
    expect(guvohnomaHolati(m, '2026-12-24')).toBe('haqiqiy')
    expect(guvohnomaHolati({ ...m, status: 'takror' }, '2026-12-24')).toBe('haqiqiy')
    expect(guvohnomaHolati({ ...m, status: 'rad' }, '2026-12-24')).toBe('bekor')
    expect(guvohnomaHolati({ ...m, certRevokedAt: '2026-12-25' }, '2026-12-26')).toBe('bekor')
    expect(guvohnomaHolati(m, '2037-03-14')).toBe('haqiqiy')
    expect(guvohnomaHolati(m, '2037-03-15')).toBe('muddati')
  })
})

describe('shaxsiy havola', () => {
  it('yozishmada kalit yashiriladi, boshqa havolalar qoladi', () => {
    expect(kalitYop(`Holat: https://yoshkent.uz/uz/guvohnoma/${'aB3_-xYz'.repeat(4)}#koordinatorlar`)).toBe('Holat: https://yoshkent.uz/uz/guvohnoma/…#koordinatorlar')
    expect(kalitYop('https://yoshkent.uz/uz/boglanish/yetakchi-guvohnomasi')).toBe('https://yoshkent.uz/uz/boglanish/yetakchi-guvohnomasi')
  })
})

describe('telefon raqami', () => {
  it('har xil yozilgan raqam bitta shaklga keladi', () => {
    for (const x of ['+998901234567', '998901234567', '901234567', '90 123 45 67', '+901234567', '0901234567', '+998 (90) 123-45-67', '00998901234567', '998998901234567'])
      expect(telefonNorm(x)).toBe('+998901234567')
    expect(telefonNorm('+7 701 123 45 67')).toBe('+77011234567')
    for (const x of ['', '12345678', '99890123456', '9989012345678', '77011234567', 'telefon', '+998 90 123 45 67 dan keyin']) expect(telefonNorm(x)).toBeNull()
  })
  it('ko‘rinish va qidiruv', () => {
    expect(telefonKorinish('+901234567').replace(/\u00a0/g, ' ')).toBe('+998 90 123 45 67')
    expect(telefonKorinish('123')).toBe('123')
    expect(telefonNorm(telefonKorinish('901234567'))).toBe('+998901234567')
    expect(qidiruvMatni('90 123 45')).toBe('9012345')
    expect(qidiruvMatni('@nom')).toBe('nom')
    expect(qidiruvMatni('Ali Valiyev')).toBe('Ali Valiyev')
  })
})

describe('qidiruv', () => {
  it('apostrof, alifbo, so‘z tartibi va x/h farq qilmaydi', () => {
    const t = 'Samarqand davlat tibbiyot universiteti, Bo‘ston Xolmatov'
    for (const q of ['', '  ', 'tibbiyot samarqand', "bo'ston", 'boston', 'холматов', 'Böston', 'holmatov', 'SAMARQAND']) expect(mosmi(q, t)).toBe(true)
    expect(mosmi('samarqand yuridik', t)).toBe(false)
    expect(mosmi('чирчиқ', 'Chirchiq davlat pedagogika universiteti')).toBe(true)
  })
  it('qisqartma', () => {
    expect(qisqartma('TDYU', 'Toshkent davlat yuridik universiteti')).toBe(true)
    expect(qisqartma('SamDU', 'Sharof Rashidov nomidagi Samarqand davlat universiteti')).toBe(true)
    expect(qisqartma('ozmu', 'Mirzo Ulug‘bek nomidagi O‘zbekiston Milliy universiteti')).toBe(true)
    expect(qisqartma('ТАТУ', 'Muhammad al-Xorazmiy nomidagi Toshkent axborot texnologiyalari universiteti')).toBe(true)
    expect(qisqartma('tdyu', 'Toshkent davlat iqtisodiyot universiteti')).toBe(false)
  })
  it('panel qidiruvi: apostrofning istalgan turi', () => expect(qidiruvMatni("Jo'rayev")).toBe('Jo_rayev'))
})

describe('surat talabi', () => {
  // bosh va yelka shakli: [cx, eni] o‘zgartirilib, fon funksiyasi bilan chiziladi
  const chiz = (fon: (x: number, y: number) => number[], { cx = 45, r = 19, tepa = 14 } = {}) => {
    const px: number[] = []
    for (let y = 0; y < 120; y++)
      for (let x = 0; x < 90; x++) {
        const bosh = ((x - cx) / r) ** 2 + ((y - tepa - r * 1.4) / (r * 1.4)) ** 2 < 1
        const yelka = y > tepa + r * 3 && Math.abs(x - cx) < r * 2
        px.push(...(bosh || yelka ? [60, 45, 40] : fon(x, y)))
      }
    return suratXatosi(suratOlchovi(px, 3))
  }
  const oq = () => [250, 250, 250]
  it('oq fon o‘tadi, yengil soya ham', () => {
    expect(chiz(oq)).toBeNull()
    expect(chiz((_, y) => [222 + y / 8, 225 + y / 8, 232])).toBeNull()
  })
  it('qorong‘i, rangli va notekis fon o‘tmaydi', () => {
    expect(chiz(() => [25, 30, 20])).toContain('foni')
    expect(chiz(() => [0, 110, 208])).toContain('foni')
    expect(chiz((x, y) => ((x >> 3) + (y >> 3)) % 2 ? [240, 240, 240] : [90, 140, 80])).toContain('foni')
  })
  it('uzoqdan olingan surat yuzga yaqinlashtiriladi, rangli fonda tegilmaydi', () => {
    const [w, h] = [320, 320]
    const rasm = (fon: number[]) =>
      Array.from({ length: w * h }, (_, i) => {
        const [x, y] = [i % w, Math.floor(i / w)]
        if (((x - 220) / 20) ** 2 + ((y - 155) / 26) ** 2 < 1) return [215, 165, 140] // yuz
        if (((x - 220) / 24) ** 2 + ((y - 145) / 30) ** 2 < 1 || (y > 195 && Math.abs(x - 220) < 45)) return [40, 35, 35]
        return fon
      }).flat()
    const k = hujjatKadri(rasm([252, 252, 252]), w, h, 3)!
    expect((k.x + k.w / 2) * w).toBeGreaterThan(212)
    expect((k.x + k.w / 2) * w).toBeLessThan(228)
    expect(k.y * h).toBeLessThan(115)
    expect((k.y + k.h) * h).toBeGreaterThan(181)
    expect(k.h).toBeLessThan(0.4)
    expect(hujjatKadri(rasm([60, 120, 60]), w, h, 3)).toBeNull()
  })
  it('kadr: qirqilgan, kichik, chetda', () => {
    expect(chiz(oq, { tepa: -8, r: 16 })).not.toBeNull()
    expect(chiz(oq, { r: 5, tepa: 40 })).toContain('juda kichik')
    expect(chiz(oq, { cx: 27 })).toContain('o‘rtasida')
  })
})

describe('bir odam', () => {
  const a = { lastName: 'Jo‘rayev', firstName: 'Xasan', birthDate: '2004-03-15' }
  it('imlo farqi hisobga olinmaydi, sana va ism farqi olinadi', () => {
    expect(birOdam(a, { lastName: "JO'RAYEV", firstName: 'hasan', birthDate: '2004-03-15' })).toBe(true)
    expect(birOdam(a, { ...a, birthDate: '2004-03-16' })).toBe(false)
    expect(birOdam(a, { ...a, firstName: 'Husan' })).toBe(false)
    expect(birOdam({}, {})).toBe(false)
  })
})

describe('stori izohi', () => {
  it('sahifa nomi aniq belgilanadi va Telegram chegarasiga sig‘adi', () => {
    for (const t of ['azo', 'rahbar'] as const) {
      const x = storiIzohi(t)
      const [b] = storiBelgisi(x)
      expect(x.slice(b.offset, b.offset + b.length)).toBe('@yoshlar.uzb')
      expect(x.length).toBeLessThan(1024)
    }
  })
})

describe('jins taxmini', () => {
  it('otasining ismi familiyadan ustun', () => {
    for (const x of ["Karimov Ali Vali o'g'li", 'Karimov Ali Valiyevich', 'Каримов Али Вали ўғли', 'Karimov Ali']) expect(jinsTaxmin(x)).toBe('erkak')
    for (const x of ['Karimova Lola Vali qizi', 'Karimova Lola Valiyevna', 'Usmon Lola Vali qizi', 'Каримова Лола', 'Aliyeva Eva']) expect(jinsTaxmin(x)).toBe('ayol')
    for (const x of ['', 'Usmon Lola', 'Eva', 'Karimiy Jasur Vali']) expect(jinsTaxmin(x)).toBeNull()
  })
})

describe('a’zolik yoshi', () => {
  it('14 yoshga to‘lmagan va 30 yoshdan oshganga berilmaydi', () => {
    expect(yoshXatosi('2012-12-25', '2026-12-25')).toBeNull()
    expect(yoshXatosi('2012-12-26', '2026-12-25')).toContain('26.12.2026')
    expect(yoshXatosi('1995-12-26', '2026-12-25')).toBeNull()
    expect(yoshXatosi('1995-12-25', '2026-12-25')).toContain('30 yoshdan oshgan')
  })
})

describe('Telegram raqami', () => {
  it('faqat odamning o‘z kontakti qabul qilinadi', () => {
    expect(oziningRaqami({ phone_number: '998901234567', user_id: 7 }, 7)).toBe('+998901234567')
    expect(oziningRaqami({ phone_number: '+998 90 123-45-67', user_id: 7 }, 7)).toBe('+998901234567')
    expect(oziningRaqami({ phone_number: '998901234567', user_id: 8 }, 7)).toBeNull()
    expect(oziningRaqami({ phone_number: '998901234567' }, 7)).toBeNull()
    expect(oziningRaqami({ phone_number: '12', user_id: 7 }, 7)).toBeNull()
  })
  it('qo‘lda yozilgan raqam oddiy savoldan ajratiladi', () => {
    expect(raqamYozilgan('+998 90 123 45 67')).toBe(true)
    expect(raqamYozilgan('901234567')).toBe(true)
    for (const x of ['Salom', '034441', 'Raqamim 901234567', '2026']) expect(raqamYozilgan(x)).toBe(false)
  })
})

describe('fakultet nomi', () => {
  it('oddiy nom o‘tadi, havola va kirill yozuvi o‘tmaydi', () => {
    for (const x of ['Dasturiy injiniring', 'Xalqaro huquq va qiyosiy huquqshunoslik fakulteti', '2-son davolash ishi', 'Iqtisodiyot (kechki)', 'Geologiya-qidiruv ishlari texnikasi va texnologiyasi fakulteti']) expect(fakultetTogri(x)).toBe(true)
    for (const x of ['kiring evil.com', 'https://x', '@kanal obuna', 't.me/x', 'Ҳуқуқ', '12', 'a'.repeat(121)]) expect(fakultetTogri(x)).toBe(false)
  })
})

describe('OTTlar ro‘yxati', () => {
  it('takror yo‘q, nomlar shakldagi chegaradan oshmaydi', () => {
    const h = OTTLAR.flatMap((x) => x.ott)
    expect(new Set(h).size).toBe(h.length)
    expect(OTTLAR).toHaveLength(15)
    expect(h.every((x) => x.length >= 3 && x.length <= 200)).toBe(true)
  })
})

describe('guvohnoma: fayllar', () => {
  it('QR o‘lchami matn uzunligiga mos', () => {
    expect(qrKod('A').length).toBe(21)
    expect(qrKod('https://yoshkent.uz/uz/tekshiruv/ABCDEFGHJKMN').length).toBe(33)
    expect(() => qrKod('x'.repeat(200))).toThrow()
  })
  it('PDF jadvali obyektlar joyiga to‘g‘ri ko‘rsatadi', () => {
    const r = { jpeg: Buffer.from([0xff, 0xd8, 0xff, 0xd9]), w: 1, h: 1 }
    for (const [b, soni] of [[kartaPdf([r, r], 'A’zolik'), 9], [a4Pdf([r, r], 'A’zolik'), 7]] as const) {
      const t = b.toString('latin1')
      const joylar = [...t.matchAll(/^(\d{10}) 00000 n /gm)].map((x) => Number(x[1]))
      expect(joylar).toHaveLength(soni)
      joylar.forEach((j, i) => expect(t.slice(j).startsWith(`${i + 1} 0 obj`)).toBe(true))
    }
  })
})

describe('Excel fayl', () => {
  it('ZIP tuzilishi to‘g‘ri, qiymatlar matn sifatida yoziladi', async () => {
    const b = await xlsx('A’zolar', [{ t: 'Ism', eni: 20 }], [['=1+1 <b>'], ['\u0000Ali']])
    const oxir = b.length - 22
    expect(b.readUInt32LE(oxir)).toBe(0x06054b50)
    expect(b.readUInt16LE(oxir + 10)).toBe(6)
    expect(b.readUInt32LE(b.readUInt32LE(oxir + 16))).toBe(0x02014b50)
    // oxirgi fayl — varaq: mahalliy sarlavhasi bo‘yicha ochib o‘qiladi
    const joy = b.lastIndexOf(Buffer.from('PK\x03\x04', 'latin1'))
    const bosh = joy + 30 + b.readUInt16LE(joy + 26)
    const x = inflateRawSync(b.subarray(bosh, bosh + b.readUInt32LE(joy + 18))).toString()
    expect(x).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1 &lt;b&gt;</t>')
    expect(x).toContain('>Ali</t>')
    expect(x).not.toContain('<f>')
  })
  it('bo‘lib kelgan qatorlar tartib bilan yoziladi va chegarada to‘xtamaydi', async () => {
    async function* oqim() {
      for (let i = 0; i < 60; i++) yield Array.from({ length: 1000 }, (_, k) => [`A${i * 1000 + k}`])
    }
    const b = await xlsx('A’zolar', [{ t: 'Ism', eni: 20 }], oqim())
    const joy = b.lastIndexOf(Buffer.from('PK\x03\x04', 'latin1'))
    const bosh = joy + 30 + b.readUInt16LE(joy + 26)
    const xom = inflateRawSync(b.subarray(bosh, bosh + b.readUInt32LE(joy + 18)))
    expect(crc32(xom)).toBe(b.readUInt32LE(joy + 14))
    const x = xom.toString()
    expect(x).toContain('<row r="60001"><c r="A60001" t="inlineStr"><is><t xml:space="preserve">A59999</t>')
    expect(x).toContain('<autoFilter ref="A1:A60001"/>')
  })
})

describe('boshlang‘ich tashkilot yoshlar kengashi', () => {
  it('sahifadagi nomlar', () => {
    expect(qisqaNom({ post: 'yonalish', direction: 'Media' })).toBe('Media koordinatori')
    expect(qisqaNom({ post: 'fakultet' })).toBe('Bosh koordinator')
    expect(toliqNom({ post: 'fakyonalish', place: 'X', faculty: fakultetNomi('Menejment'), direction: 'Talaba qizlar' })).toBe('Menejment fakulteti talaba qizlar yo‘nalishi koordinatori')
    expect(KURSLAR.flatMap((k) => k.l)).toHaveLength(9)
    expect(talimNomi('Menejment', KURSLAR[0].l[3])).toBe('Menejment yo‘nalishi')
    expect(talimNomi('Menejment', KURSLAR[1].l[0])).toBe('Menejment mutaxassisligi')
    expect(talimNomi('Iqtisodiyot (tarmoqlar va sohalar bo‘yicha)', '')).toBe('Iqtisodiyot (tarmoqlar va sohalar bo‘yicha)')
    expect(ottTuri('Toshkent davlat iqtisodiyot universiteti')).toBe('Universitet')
    expect(ottTuri('TEAM University')).toBe('Universitet')
    expect(ottTuri('Xalqaro moda akademiyasi')).toBe('Akademiya')
  })
  it('ta’lim yo‘nalishiga havola yoki begona belgi yozilmaydi', () => {
    for (const x of ['Menejment', 'Iqtisodiyot (tarmoqlar va sohalar bo‘yicha)', 'Xorijiy til va adabiyoti: '.replace(': ', '')]) expect(talimTogri(x)).toBe(true)
    for (const x of ['kazino.com', 'https://x', '@kanal', 'ab', 'Менежмент', 'Mene\u202Ejment', 'a'.repeat(101)]) expect(talimTogri(x)).toBe(false)
  })
  it('bosh harflarda yozilgan ism to‘g‘rilanadi', () => {
    expect(ismShakli('SHOMA’RUF O‘G‘LI')).toBe('Shoma’ruf o‘g‘li')
    expect(ismShakli('Vali-Ali')).toBe('Vali-Ali')
  })
})

describe('yetakchi kabineti', () => {
  it('parol xeshlanadi, faqat to‘g‘ri parol o‘tadi', async () => {
    const p = yangiParol()
    expect(p).toMatch(/^[a-hjkmnp-z2-9]{5}-[a-hjkmnp-z2-9]{5}$/)
    const x = await parolXesh(p)
    expect(x).not.toContain(p)
    expect(await parolTogri(p, x)).toBe(true)
    expect(await parolTogri(p.replace('-', ' '), x)).toBe(true)
    expect(await parolTogri(`${p}1`, x)).toBe(false)
    for (const yoq of [null, undefined, '', 's1.x.y']) expect(await parolTogri('', yoq)).toBe(false)
  })
  it('oson topiladigan parol qabul qilinmaydi', () => {
    for (const x of ['12345678', '11111111', '12052005', '12.05.2005', '20050512', 'parol123', 'abc12', '2026-00015', '90 123 45 67']) expect(parolXatosi(x, ['2026-00015', '+998901234567']), x).not.toBeNull()
    for (const x of ['lola daryo 77', 'Chinor-2718', '48271935']) expect(parolXatosi(x, ['2026-00015']), x).toBeNull()
  })
  it('administratorga ko‘rinadigan nusxa shifrlangan, boshqa yozuvda ochilmaydi', () => {
    process.env.PAYLOAD_SECRET ||= 'sinov'
    const s = shifrla('Chinor-2718', 'officer:1')
    expect(s).not.toContain('Chinor')
    expect(och(s, 'officer:1')).toBe('Chinor-2718')
    expect(och(s, 'officer:2')).toBeNull()
    expect(och(null, 'officer:1')).toBeNull()
  })
})

describe('xodimlar guruhi', () => {
  const x = (i: number, ism = `Odam ${i}`) => ({ bolim: 'azolik' as const, kalit: `azo:${i}`, sarlavha: 'Yangi a’zo', qatorlar: [ism, 'TDIU'], yol: `/boshqaruv/kiruvchi/azolik?holat=all&id=${i}` })
  it('uchtagacha alohida, ko‘pi bitta ro‘yxatda boradi va birorta kalit yo‘qolmaydi', () => {
    expect(xabarlarniYig([1, 2, 3].map((i) => x(i)))).toHaveLength(3)
    const y = xabarlarniYig(Array.from({ length: 40 }, (_, i) => x(i)))
    expect(y).toHaveLength(1)
    expect(y[0].kalitlar).toHaveLength(40)
    expect(y[0].matn).toContain('va yana 25 ta')
    expect(y[0].yol).toBe('/boshqaruv/kiruvchi/azolik?holat=all')
  })
  it('ism orqali havola, @ism yoki belgilash yuborib bo‘lmaydi', () => {
    const [y] = xabarlarniYig([x(1, '<a href="https://x.uz">Ali</a> kazino.com @kanal')])
    expect(y.matn).not.toMatch(/<a|https:\/\/|kazino\.com|@kanal/)
    for (const d of ['казино.рф', 'kazинo.com', 'x。uz', '1.uz', 'a-.com']) expect(xabarlarniYig([x(1, d)])[0].matn, d).not.toContain(d)
  })
  it('kesilgan emoji yoki buzuq belgi xabarni yaroqsiz qilmaydi', () => {
    const [y] = xabarlarniYig([x(1, `${'a'.repeat(119)}😀😀\ud83d`)])
    expect(() => encodeURIComponent(y.matn)).not.toThrow()
  })
  it('hisobotda kutayotganlar va farq ko‘rinadi', () => {
    const nol = { murojaat: 0, azolik: 0, yetakchi: 0, bosqich: 0, volontyor: 0 }
    const m = hisobotMatni('Kunlik', { tashrif: { tashrif: 1250, koris: 3000 }, oldingi: { tashrif: 1000, koris: 3000 }, yangi: { ...nol, azolik: 12 }, kutmoqda: { ...nol, suhbat: 2, matn: 0 }, azolar: { jami: 22, erkak: 12, ayol: 10 } })
    expect(m).toContain('1\u00a0250 (+250)')
    expect(m).toContain('Telegram suhbatlari: 2')
    expect(m).not.toContain('Murojaatlar: 0\nYetakchi arizalari')
  })
})

describe('fakultet nomi', () => {
  it('turlicha yozilgan bitta fakultet bitta guruh bo‘ladi', () => {
    const l = ['Dizayn fakulteti', 'Dizayn Fakulteti', 'dizayn  fakulteti', 'Dizayn fakulteti', 'Iqtisodiyot fakulteti', null].map((faculty) => ({ faculty }))
    expect(fakultetGuruhlari(l).map((x) => [x.nom, x.azolar.length])).toEqual([['Dizayn fakulteti', 4], ['Iqtisodiyot fakulteti', 1]])
    expect(fakultetNomi('Dizayn Fakulteti')).toBe('Dizayn fakulteti')
    expect(fakultetNomi('Tabiiy fanlar oliy maktabi')).toBe('Tabiiy fanlar oliy maktabi')
  })
})

describe('qo‘lda yozilgan yo‘nalish nomi', () => {
  it('ortiqcha so‘zlar olinadi, ro‘yxatdagi nom o‘z yozuviga keladi', () => {
    for (const [yozilgan, kutilgan] of [
      ['Targ‘ibot koordinatori', 'Targ‘ibot'],
      ['Talaba qizlar koordinatori', 'Talaba qizlar'],
      ['talaba  qizlar yo‘nalishi koordinatori', 'Talaba qizlar'],
      ['yoshlar daftari va metsenatlik dasturlari', '“Yoshlar daftari” va metsenatlik dasturlari'],
      ['MEDIA', 'Media'],
      ['Media bo‘yicha koordinator', 'Media'],
      ['Ekologiya va yashil hudud', 'Ekologiya va yashil hudud'],
      ['Talabalar turar joyi', 'Talabalar turar joyi'],
      ['Kasbiy yo‘nalishlarni rivojlantirish', 'Kasbiy yo‘nalishlarni rivojlantirish'],
      ['Koordinator', ''],
    ])
      expect(yonalishNomi(yozilgan)).toBe(kutilgan)
  })
  it('juda uzun matn serverni band qilmaydi', () => {
    const uzun = `A${',-'.repeat(500_000)}x`
    const t = performance.now()
    expect(yonalishNomi(uzun)).toBe(uzun)
    for (const x of [',-'.repeat(99), 'koordinatori '.repeat(15), 'yo‘nalish,'.repeat(19)]) yonalishNomi(`${x}x`)
    expect(performance.now() - t).toBeLessThan(200)
  })
})

describe('arizadagi ism va joy', () => {
  it('otasining ismiga qo‘shimcha bir marta qo‘shiladi', () => {
    for (const x of ['Karim', 'Karim o‘g‘li', 'karim ogli', "KARIM O'G'LI", 'Karimo‘g‘li', 'Karim ugli', 'Karim o‘g‘li o‘g‘li']) expect(otaIsmi(x, 'erkak')).toEqual({ nom: 'Karim o‘g‘li' })
    for (const x of ['Karim', 'Karim Qizi', 'Karimqizi', 'karim kizi']) expect(otaIsmi(x, 'ayol')).toEqual({ nom: 'Karim qizi' })
    // qo‘shimchani odam o‘zi yozsa ham, ikki marta chiqmaydi
    for (const x of ['Abdulaziz', 'Abdulaziz o‘g‘li', 'abdulaziz o`g`li', 'Abdulaziz ogli', 'ABDULAZIZ UGLI', 'Abdulaziz  o‘g‘li ', 'Abdulaziz o‘g‘li o‘g‘li']) expect(otaIsmi(x, 'erkak')).toEqual({ nom: 'Abdulaziz o‘g‘li' })
    expect(otaIsmi(otaIsmi('Abdulaziz', 'erkak').nom, 'erkak').nom).toBe('Abdulaziz o‘g‘li')
    // telefon klaviaturasida “o‘” o‘rniga boshqa harf yoki ortiqcha “i” yozilgani: qo‘shimcha ikki marta chiqmasin
    for (const x of ['Shavkat Õg‘li', 'Shavkat Óg‘li', 'Shavkat Õģli', 'Shavkat Òĝli', 'shavkat òg‘li', "Shavkat õgʻli", 'Shavkat O‘g‘ili', 'Shavkat Õg‘li o‘g‘li', 'Shavkat O‘g‘ili o‘g‘li']) expect(otaIsmi(x, 'erkak'), x).toEqual({ nom: 'Shavkat o‘g‘li' })
    expect(ismShakli('Jóraqulova')).toBe('Jo‘raqulova')
    expect(ismShakli('Õrinboyeva')).toBe('O‘rinboyeva')
    expect(ismShakli('Behrõzbek')).toBe('Behro‘zbek')
    expect(ismShakli('Úsenova')).toBe('Úsenova')
    expect(otaIsmi('Karimovich', 'erkak').nom).toBe('Karimovich')
    expect(otaIsmi('Baxtiyar uli', 'erkak').nom).toBe('Baxtiyar uli')
    for (const [x, j] of [['Karim qizi', 'erkak'], ['Karimovna', 'erkak'], ['Karimov', 'erkak'], ['o‘g‘li', 'erkak']] as const) expect(otaIsmi(x, j).xato).toBeTruthy()
  })
  it('ism va familiya o‘rni', () => {
    expect(ornAlmashgan('Vali', 'Aliyev')).toBe(true)
    expect(ornAlmashgan('Aliyev', 'Vali')).toBe(false)
    expect(oxshashOdam({ lastName: 'Aliyev', firstName: 'Sardor', birthDate: '2005-01-01' }, { lastName: 'Sardor', firstName: 'Aliyev', birthDate: '2005-01-01' })).toBe(true)
    expect(oxshashOdam({ lastName: 'Aliyev', firstName: 'Sardor', birthDate: '2005-01-01' }, { lastName: 'Aliyev', firstName: 'Sardorr', birthDate: '2005-01-01' })).toBe(true)
    expect(oxshashOdam({ lastName: 'Aliyev', firstName: 'Sardor', birthDate: '2005-01-01' }, { lastName: 'Aliyev', firstName: 'Sardorr', birthDate: '2005-01-02' })).toBe(false)
  })
  it('hudud nomi ish yoki o‘qish joyi o‘rnida o‘tmaydi', () => {
    for (const x of ['Chust shahar', 'Chust', 'Toshkent shahri', 'yo‘q', 'Ishsiz']) expect(joyXatosi('ishlaydi', x)).toBeTruthy()
    for (const x of ['Toshkent metropoliteni', 'Chust tuman hokimligi', 'IT Park']) expect(joyXatosi('ishlaydi', x)).toBeNull()
    expect(muassasaNomi('Yunusobod tumani', '17 maktab')).toBe('Yunusobod tumani, 17-maktab')
    expect(joyXatosi('oquvchi', 'Yunusobod tumani, Vosiqova')).toBeTruthy()
  })
  it('qo‘lda yozilgan OTT ro‘yxatdan topiladi', () => {
    const l = ['Toshkent kimyo xalqaro universiteti', 'Toshkent kimyo xalqaro universiteti Samarqand filiali', 'Toshkent davlat yuridik universiteti']
    for (const x of ['Kiut', 'КИУТ', 'Kimyo xalqaro universiteti', 'KIUT universiteti']) expect(ottTop(x, l)).toBe(l[0])
    expect(ottTop('Garvard universiteti', l)).toBeNull()
    expect(ottTop('Toshkent', l)).toBeNull()
  })
})

describe('surat izi', () => {
  it('bir xil surat mos keladi, boshqasi yo‘q', () => {
    const a = Uint8Array.from({ length: 768 }, (_, i) => (i * 37) % 200)
    expect(izFarqi(a, a.map((x) => x + 3))).toBeLessThanOrEqual(BIR_XIL)
    expect(izFarqi(a, a.map((_, i) => (i * 11) % 200))).toBeGreaterThan(BIR_XIL)
    expect(izFarqi(a, new Uint8Array(3))).toBe(255)
  })
})

describe('guvohnomani tuzatish', () => {
  const m = { lastName: 'Aliyev', firstName: 'Vali', patronymic: 'Karim', birthDate: '2005-03-05', gender: 'erkak', citizenship: 'uz', band: 'talaba', region: 'Toshkent shahri', place: 'Kiut', email: 'a@example.test' }
  it('faqat o‘zgargan maydonlar, odam tushunadigan ko‘rinishda', () => {
    expect(ozgarishlar(m, m)).toEqual([])
    const l = ozgarishlar(m, { ...m, patronymic: 'Karim o‘g‘li', birthDate: '2005-04-05', email: 'b@example.test' })
    expect(l.map((o) => [o.t, o.eski, o.yangi, o.karta])).toEqual([['Otasining ismi', 'Karim', 'Karim o‘g‘li', true], ['Tug‘ilgan sanasi', '05.03.2005', '05.04.2005', true], ['Elektron pochtasi', 'a@example.test', 'b@example.test', false]])
  })
  it('qayta arizada otasining ismi almashsa, xodim ko‘radi', () => {
    expect(shaxsFarqi(m, { ...m, patronymic: 'Karim o‘g‘li' })).toBe('')
    expect(shaxsFarqi({ ...m, patronymic: null, gender: null }, m)).toBe('')
    expect(shaxsFarqi(m, { ...m, patronymic: 'Salim o‘g‘li' })).toContain('otasining ismi')
    expect(shaxsFarqi(m, { ...m, gender: 'ayol' })).toContain('jinsi')
  })
  it('a’zoga boradigan xabar', () => {
    const t = tahrirMatni(ozgarishlar(m, { ...m, firstName: 'Valijon' }), '2026-00001', 'kengash', 'Pasportdagidek')
    for (const x of ['Edi: Vali\n', 'Bo‘ldi: Valijon', 'Izoh: Pasportdagidek', 'o‘zgarmadi: 2026-00001', 'eskisidan foydalanmang']) expect(t).toContain(x)
    expect(tahrirMatni(ozgarishlar(m, { ...m, email: '' }), '2026-00001', 'ozi')).not.toContain('eskisidan')
  })
})

describe('muassasalar ro‘yxati va kabinet', () => {
  it('hamma hudud va tuman nomi shakldagi ro‘yxatga mos, har bir tumanda muassasa bor', () => {
    for (const [h, l] of Object.entries(TUMANLAR)) for (const t of l) expect((royxat as Record<string, Record<string, string[]>>)[h]?.[t]?.length, `${h}, ${t}`).toBeGreaterThan(0)
    for (const [h, l] of Object.entries(royxat)) for (const [t, n] of Object.entries(l)) {
      expect(TUMANLAR[h], `${h}, ${t}`).toContain(t)
      for (const x of n as string[]) expect(muassasaNomi(t, x).length).toBeLessThanOrEqual(200)
    }
  })
  it('dalil havolasi faqat ochiq https manzil', () => {
    expect(havolaTozala('example.uz/a')).toBe('https://example.uz/a')
    for (const x of ['http://example.uz', 'javascript:alert(1)', 'https://localhost/a', 'https://127.0.0.1/', 'https://a:b@example.uz', 'https://example.uz:8080/', 'salom']) expect(havolaTozala(x), x).toBeNull()
  })
  it('QR sahifada surat va tasdiqlanmagan ma’lumot o‘zidan o‘zi chiqmaydi', () => {
    expect(korinishOqi(null)).not.toContain('surat')
    expect(korinishOqi(undefined)).not.toContain('ozi')
    expect(korinishOqi('')).toEqual([])
    expect(yutuqIzohi({ kind: 'tajriba', year: 2025, from: '2025-03' })).toBe('03.2025 – hozirgacha')
  })
})

describe('himoya', () => {
  it('bir manzil chegarasi ishlaydi, butun sayt esa bir necha manzil bilan to‘xtamaydi', () => {
    for (let i = 0; i < 150; i++) expect(rateLimited('198.51.100.1', 'volunteer')).toBe(false)
    expect(rateLimited('198.51.100.1', 'volunteer')).toBe(true)
    for (let m = 2; m < 40; m++) for (let i = 0; i < 40; i++) rateLimited(`198.51.100.${m}`, 'volunteer')
    expect(rateLimited('203.0.113.9', 'volunteer')).toBe(false)
  })
  it('panel yo‘li faqat o‘z manzilimiz', () => {
    for (const x of ['//evil.example', 'https://evil.example', '/boshqaruvchi', '/boshqaruv//evil.example', '/uz', null]) expect(panelYoli(x)).toBe('/boshqaruv')
    expect(panelYoli('/boshqaruv/kiruvchi/azolik?holat=all&id=5')).toBe('/boshqaruv/kiruvchi/azolik?holat=all&id=5')
  })
  it('sayt yangilangach eski oyna “qayta yuboring” demaydi', async () => {
    const r = await safeCall(async () => Promise.reject(new Error('Server Action "70" was not found on the server.')), { ok: false, message: NET_ERR })
    expect(r.message).toContain('yangilang')
  })
})
