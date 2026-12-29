// @vitest-environment node
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import config from '@/payload.config'

const email = 'parol-sinovi@example.test'
let payload: Payload
let id: number

/** Eski egalik qoldiqlari: bot sessiyasi va bog‘langan Telegram */
const boglab = () =>
  payload.update({
    collection: 'users',
    id,
    data: { tgId: 'sinov-1', tgName: '@sinov', sessions: [{ id: 'tg-sinov', createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 3_600_000).toISOString() }] } as never,
    overrideAccess: true,
  })
const holat = async () => {
  const u = (await payload.findByID({ collection: 'users', id, overrideAccess: true, showHiddenFields: true })) as unknown as { tgId?: string | null; sessions?: { id: string }[] }
  return { tgId: u.tgId ?? null, bot: (u.sessions ?? []).some((s) => s.id === 'tg-sinov') }
}

describe('Parol almashganda eski kirishlar yopiladi', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await payload.delete({ collection: 'users', where: { email: { equals: email } }, overrideAccess: true })
    id = (await payload.create({ collection: 'users', data: { name: 'Parol sinovi', email, password: `sinov-${Date.now()}`, role: 'operator' }, overrideAccess: true })).id
  })
  afterAll(async () => {
    await payload.delete({ collection: 'users', id, overrideAccess: true })
  })

  it('oddiy tahrir Telegramni uzmaydi', async () => {
    await boglab()
    await payload.update({ collection: 'users', id, data: { name: 'Parol sinovi 2' }, overrideAccess: true })
    expect(await holat()).toEqual({ tgId: 'sinov-1', bot: true })
  })
  it('panelda yangi parol', async () => {
    await boglab()
    await payload.update({ collection: 'users', id, data: { password: `yangi-${Date.now()}` }, overrideAccess: true })
    expect(await holat()).toEqual({ tgId: null, bot: false })
  })
  it('pochta orqali tiklash', async () => {
    await boglab()
    const token = await payload.forgotPassword({ collection: 'users', data: { email }, disableEmail: true })
    await payload.resetPassword({ collection: 'users', data: { token: token!, password: `tiklangan-${Date.now()}` }, overrideAccess: true })
    expect(await holat()).toEqual({ tgId: null, bot: false })
  })
})
