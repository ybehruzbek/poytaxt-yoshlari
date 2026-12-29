/* eslint-disable @typescript-eslint/no-require-imports -- Next kesh ishlovchisini CommonJS sifatida yuklaydi */
/**
 * Sahifa keshi faqat xotirada turadi (Next.js ning o‘z keshi, diskka yozmasdan). Aks holda yo‘q manzillarni ketma-ket ochib,
 * serverning diskini to‘ldirish mumkin bo‘lardi. Rasm nusxalari keshiga ta’sir qilmaydi: ular odatdagidek diskda saqlanadi.
 */
const { default: FileSystemCache } = require('next/dist/server/lib/incremental-cache/file-system-cache')

module.exports = class XotiraKeshi extends FileSystemCache {
  constructor(ctx) {
    super({ ...ctx, flushToDisk: process.env.NEXT_PHASE === 'phase-production-build' ? ctx.flushToDisk : false })
  }
}
