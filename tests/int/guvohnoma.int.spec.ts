import { inflateRawSync } from 'node:zlib'

import { describe, expect, it } from 'vitest'

import { OTTLAR } from '@/config/ottlar'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { fakultetTogri } from '@/lib/guvohnoma/lavozim'
import { amalQilishMuddati, bugunSana, nuqtali, sanaTogri, vakolatOxiri, yosh, yoshXatosi } from '@/lib/guvohnoma/muddat'
import { a4Pdf, kartaPdf } from '@/lib/guvohnoma/pdf'
import { qrKod } from '@/lib/guvohnoma/qr'
import { mosmi, qisqartma } from '@/lib/qidir'
import { oziningRaqami, raqamYozilgan } from '@/lib/tgchat/telefon'
import { storiBelgisi, storiIzohi } from '@/lib/tgchat/stori'
import { kalitYop } from '@/lib/tgchat/yop'
import { qidiruvMatni, telefonKorinish, telefonNorm } from '@/lib/telefon'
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

describe('a’zolik yoshi', () => {
  it('14 yoshga to‘lmagan va 30 yoshdan oshganga berilmaydi', () => {
    expect(yoshXatosi('2012-12-25', '2026-12-25')).toBeNull()
    expect(yoshXatosi('2012-12-26', '2026-12-25')).toContain('26.12.2026')
    expect(yoshXatosi('1995-12-26', '2026-12-25')).toBeNull()
    expect(yoshXatosi('1995-12-25', '2026-12-25')).toContain('30 yoshdan oshgansiz')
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
    for (const x of ['Dasturiy injiniring', 'Xalqaro huquq va qiyosiy huquqshunoslik fakulteti', '2-son davolash ishi', 'Iqtisodiyot (kechki)']) expect(fakultetTogri(x)).toBe(true)
    for (const x of ['kiring evil.com', 'https://x', '@kanal obuna', 't.me/x', 'Ҳуқуқ', '12', 'a'.repeat(61)]) expect(fakultetTogri(x)).toBe(false)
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
  it('ZIP tuzilishi to‘g‘ri, qiymatlar matn sifatida yoziladi', () => {
    const b = xlsx('A’zolar', [{ t: 'Ism', eni: 20 }], [['=1+1 <b>'], ['\u0000Ali']])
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
})
