// @vitest-environment node
import { getPayload } from 'payload'
import sharp from 'sharp'
import { expect, it } from 'vitest'

import config from '@/payload.config'

it('qoralama o‘chirilsa, boshqa materialdagi rasm qoladi', async () => {
  const payload = await getPayload({ config: await config })
  const o = { overrideAccess: true } as const
  const data = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#fff' } }).webp().toBuffer()
  const rasm = (n: string) => payload.create({ collection: 'org-photos', data: { place: 'Sinov' }, file: { data, mimetype: 'image/webp', name: `sinov-${n}-${Date.now()}.webp`, size: data.length }, ...o })
  const [umumiy, oziniki] = [await rasm('a'), await rasm('b')]
  const mat = (photos: number[]) => payload.create({ collection: 'org-materials', data: { kind: 'yangilik', status: 'qoralama', place: 'Sinov', photos: photos.map((photo) => ({ photo, alt: 'Izoh' })) }, ...o })
  const [asl, qoralama] = [await mat([umumiy.id]), await mat([umumiy.id, oziniki.id])]
  const bor = async (id: number) => (await payload.count({ collection: 'org-photos', where: { id: { equals: id } }, ...o })).totalDocs
  await payload.delete({ collection: 'org-materials', id: qoralama.id, ...o })
  expect([await bor(umumiy.id), await bor(oziniki.id)]).toEqual([1, 0])
  await payload.delete({ collection: 'org-materials', id: asl.id, ...o })
  expect(await bor(umumiy.id)).toBe(0)
}, 40_000)
