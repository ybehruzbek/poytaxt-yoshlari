import { describe, expect, it } from 'vitest'

import { ozSozi, yangiAlifboda } from '@/lib/tgchat/alifbo'

describe('bot yozuvlari yangi alifboda', () => {
  it('matn, tugma va izoh o‘giriladi, havola va buyruq o‘zgarmaydi', () => {
    const r = yangiAlifboda({
      parse_mode: 'HTML',
      text: '<b>Yoshlar</b> <a href="https://yoshkent.uz/uz/boglanish/shosh">bog‘lanish</a> yoshkent.uz/uz/boglanish /boshla <code>ch-1</code>',
      reply_markup: { inline_keyboard: [[{ text: 'Ochish', callback_data: 'sh:1', url: 'https://t.me/shu' }]] },
    })
    expect(r.text).toBe('<b>Yoşlar</b> <a href="https://yoshkent.uz/uz/boglanish/shosh">bo\u011flaniş</a> yoshkent.uz/uz/boglanish /boshla <code>ch-1</code>'.replace('ş</b>', 'ş</b>')) // imlo-ok
    expect(r.reply_markup.inline_keyboard[0][0]).toEqual({ text: 'Oçiş', callback_data: 'sh:1', url: 'https://t.me/shu' }) // imlo-ok
  })
  it('odamning o‘z so‘zi o‘zgarmaydi', () => {
    expect(yangiAlifboda({ text: `Xabar: ${ozSozi('I should check')} shu` }).text).toBe('Xabar: I should check şu') // imlo-ok
  })
  it('https siz havola, parol va login buzilmaydi', () => {
    for (const s of ['forms.gle/ShchAbo1', 'youtu.be/chSh123', 'bit.ly/3shCh', 'parol: Chsh7788', 'Login: shohrux', 'Parolingiz: Chashma']) expect(yangiAlifboda({ text: s }).text).toBe(s)
    expect(yangiAlifboda({ text: '2027-yilda 5-bosqichda sho‘ba, masalan: shahar' }).text).toBe('2027-yilda 5-bosqiçda şöba, masalan: şahar') // imlo-ok
  })
  it('FormData: fayl saqlanadi, belgilar suriladi', () => {
    const fd = new FormData()
    fd.set('caption', 'Shu so‘z: kod')
    fd.set('caption_entities', JSON.stringify([{ type: 'code', offset: 10, length: 3 }]))
    fd.set('chat_id', '12')
    fd.set('document', new Blob(['x']), 'shosh.pdf')
    const r = yangiAlifboda(fd)
    const c = String(r.get('caption'))
    const [e] = JSON.parse(String(r.get('caption_entities')))
    expect(c.slice(e.offset, e.offset + e.length)).toBe('kod')
    expect(r.get('chat_id')).toBe('12')
    expect((r.get('document') as File).name).toBe('shosh.pdf')
  })
})
