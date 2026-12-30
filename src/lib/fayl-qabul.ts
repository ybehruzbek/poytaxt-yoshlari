import 'server-only'

const TUR: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
export type Fayl = { data: Buffer; nom: string; mime: string; rasm: boolean }

/** Yozishmaga biriktirilgan fayl: yo‘q bo‘lsa — null, mos kelmasa — sababi */
export async function faylQabul(f: FormDataEntryValue | null): Promise<Fayl | { xato: string } | null> {
  if (!(f instanceof File) || !f.size) return null
  if (f.size > 10 * 1024 * 1024) return { xato: 'Fayl hajmi 10 MB dan oshmasin.' }
  const mime = TUR[f.name.split('.').pop()?.toLowerCase() ?? '']
  if (!mime) return { xato: 'Rasm, PDF, Word yoki Excel fayl yuboring.' }
  return { data: Buffer.from(await f.arrayBuffer()), nom: f.name.replace(/[^\p{L}\p{N}._ -]/gu, '').slice(-80) || 'fayl', mime, rasm: mime.startsWith('image/') }
}
