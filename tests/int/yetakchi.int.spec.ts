// @vitest-environment node
import { getPayload, type Payload } from 'payload'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import config from '@/payload.config'
import { birIsm, farqlar, saytTekshir, tarmoqHavolasi } from '@/lib/yetakchi/malumot'

vi.mock('server-only', () => ({}))

let payload: Payload
beforeAll(async () => {
  payload = await getPayload({ config: await config })
})

describe('Yetakchi kabineti', () => {
  it('a’zo o‘chirilsa, yozishmasi ham o‘chadi', async () => {
    const o = { overrideAccess: true } as const
    const n = String(Date.now())
    const [y, a] = await Promise.all(['1', '2'].map((k) => payload.create({ collection: 'tg-chats', data: { chatId: `sinov-${n}-${k}` }, ...o })))
    const m = await payload.create({ collection: 'memberships', data: { name: 'Sinov Azo', birthYear: 2005, phone: '+998900000000', place: 'Sinov', status: 'qabul' }, ...o })
    const t = await payload.create({ collection: 'leader-threads', data: { kind: 'xabar', status: 'jarayonda', place: 'Sinov', leaderChat: y.id, chat: a.id, member: m.id, name: m.name, key: `sinov-${n}` }, ...o })
    await payload.create({ collection: 'leader-messages', data: { thread: t.id, dir: 'azo', text: 'Salom' }, ...o })
    await payload.delete({ collection: 'memberships', id: m.id, ...o })
    expect((await payload.count({ collection: 'leader-threads', where: { id: { equals: t.id } }, ...o })).totalDocs).toBe(0)
    expect((await payload.count({ collection: 'leader-messages', where: { thread: { equals: t.id } }, ...o })).totalDocs).toBe(0)
    await payload.delete({ collection: 'tg-chats', where: { id: { in: [y.id, a.id] } }, ...o })
  })
  it('ijtimoiy tarmoq havolasi faqat o‘z saytiga', () => {
    expect(tarmoqHavolasi('telegram', '@nomim_1')).toBe('https://t.me/nomim_1')
    expect(tarmoqHavolasi('instagram', 'https://www.instagram.com/nom.im/?a=1')).toBe('https://instagram.com/nom.im')
    expect(tarmoqHavolasi('telegram', 'https://yomon.uz/nom')).toBeNull()
    expect(tarmoqHavolasi('facebook', 'javascript:alert(1)')).toBeNull()
    expect(tarmoqHavolasi('telegram', '')).toBe('')
  })
  it('sayt matnida havola yozilmaydi, telefon bitta shaklga keladi', () => {
    expect(saytTekshir({ role: '2-kurs talabasi', about: 'Kiring: reklama.com' })).toMatchObject({ k: 'about' })
    const r = saytTekshir({ role: '2-kurs talabasi', phone: '901234567', achievements: ['  Birinchi   yutuq '] })
    expect(r).toMatchObject({ m: { phone: '+998 90 123 45 67', achievements: ['Birinchi yutuq'] } })
    if ('m' in r) expect(farqlar(r.m, { ...r.m, spec: 'Tarix' })).toEqual([{ k: 'spec', t: 'Mutaxassisligi', eski: '', yangi: 'Tarix' }])
  })
  it('sahifa boshqa odamga ochilmaydi', () => {
    expect(birIsm('Namunov Jasur Olim o‘g‘li', 'Namunov Jasur')).toBe(true)
    expect(birIsm('Namunov Jasur', 'Namunov Bekzod')).toBe(false)
    expect(birIsm('', '')).toBe(false)
  })
})
