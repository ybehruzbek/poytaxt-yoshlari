import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { kunlikTolgan } from '@/lib/rate-limit'
import { yarimQolganlar, yetkazilmaganlar, yetkazilmaganRahbarlar, yetkazilmaganTuzilmalar, yetkazilmaganVolontyorlar } from '@/lib/tgchat/yetkazish'
import { drizzle } from '@/lib/tgchat/yozish'
import { egasizlarniQaytar } from '@/lib/yetakchi/otkazish'

let p: Payload
const JOY = 'Yetkazish sinovi universiteti'
beforeAll(async () => void (p = await getPayload({ config })))
afterAll(async () => {
  const d = await drizzle()
  await d.execute(sql`DELETE FROM "student_orgs" WHERE "place" = ${JOY}`)
  await d.execute(sql`DELETE FROM "officers" WHERE "place" = ${JOY}`)
})

it('yetib bormaganlar so‘rovlari hamma tur uchun ishlaydi', async () => {
  for (const f of [yetkazilmaganlar, yetkazilmaganRahbarlar, yetkazilmaganVolontyorlar, yetkazilmaganTuzilmalar]) expect(Array.isArray(await f())).toBe(true)
})
it('raqamsiz qolgan tasdiq navbatga qaytadi, yangisiga tegilmaydi', async () => {
  const yarat = () => p.create({ collection: 'officers', data: { name: 'Sinov Yarim Qolgan', lastName: 'Sinov', firstName: 'Yarim', appointedAt: '2027-01-01', post: 'yonalish', place: JOY, status: 'yangi', phone: '+998900000000' } as never, overrideAccess: true })
  const [a, b] = [await yarat(), await yarat()]
  const d = await drizzle()
  await d.execute(sql`UPDATE "officers" SET "status" = 'qabul', "updated_at" = now() - interval '20 minutes' WHERE "id" = ${a.id}`)
  await d.execute(sql`UPDATE "officers" SET "status" = 'qabul', "updated_at" = now() WHERE "id" = ${b.id}`)
  await yarimQolganlar()
  const h = async (id: number | string) => (await p.findByID({ collection: 'officers', id, overrideAccess: true })).status
  expect(await h(a.id)).toBe('yangi')
  expect(await h(b.id)).toBe('qabul')
})
it('yetakchisi ro‘yxatdan o‘tmagan OTT tuzilmasi uni kutadi, Kengashga o‘tmaydi', async () => {
  const d = await drizzle()
  const r = await d.execute(sql`INSERT INTO "student_orgs" ("name", "kind", "direction", "scope", "place", "founded", "goal", "works", "size", "head_name", "head_role", "cert_token", "cert_code", "status", "updated_at", "created_at") VALUES ('Yetkazish klubi', 'klub', 'media', 'ott', ${JOY}, 2024, 'sinov', '[]', 5, 'Sinov Rahbar', 'rahbar', 'sinov-yetkazish-token', 'SINOVYETKAZ', 'kengashda', now(), now()) RETURNING "id"`)
  await egasizlarniQaytar()
  const s = await d.execute(sql`SELECT "status"::text AS s FROM "student_orgs" WHERE "id" = ${Number(r.rows[0].id)}`)
  expect(s.rows[0].s).toBe('yetakchida')
})
it('kunlik chegara', () => {
  expect([1, 2, 3].map(() => kunlikTolgan('sinov:1', 2))).toEqual([false, false, true])
  expect(kunlikTolgan('sinov:2', 2)).toBe(false)
})
