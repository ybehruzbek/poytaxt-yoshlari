import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { db } from '@/lib/tgchat/yozish'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

/** Yutuqqa biriktirilgan hujjat: faqat egasiga */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id)
  const c = await kabinetChat()
  if (!c || !Number.isSafeInteger(id) || id < 1) return xato(404)
  try {
    const y = await (await db()).findByID({ collection: 'achievements', id, depth: 1, overrideAccess: true, disableErrors: true })
    const egasi = typeof y?.chat === 'object' ? y.chat.id : y?.chat
    const f = y && egasi === c.id && typeof y.file === 'object' ? y.file : null
    if (!f?.filename) return xato(404)
    const b = await readFile(path.join(process.cwd(), 'private-uploads/appeal-files', path.basename(f.filename)))
    const rasm = /^image\/(jpeg|png|webp)$/.test(f.mimeType ?? '')
    return new Response(new Uint8Array(b), {
      headers: { 'Content-Type': rasm ? f.mimeType! : 'application/octet-stream', 'Content-Disposition': `${rasm ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.filename)}`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' },
    })
  } catch (e) {
    logError('yutuq-fayl', e)
    return xato(500)
  }
}
