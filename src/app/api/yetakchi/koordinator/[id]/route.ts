import { koordinatorTop } from '@/lib/yetakchi/sorov'
import { suratJavobi } from '@/lib/yetakchi/surat-javobi'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Koordinatorning (yoki yetakchining o‘z) surati: faqat shu OTTning amaldagi yetakchisiga */
export const GET = (_: Request, ctx: { params: Promise<{ id: string }> }) => suratJavobi(ctx, async (y, id) => (id === y.id ? y : await koordinatorTop(y, id))?.photo)
