import { suratJavobi } from '@/lib/yetakchi/surat-javobi'
import { azoTop } from '@/lib/yetakchi/azolar'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** A’zoning surati: faqat shu OTTning amaldagi yetakchisiga */
export const GET = (_: Request, ctx: { params: Promise<{ id: string }> }) => suratJavobi(ctx, async (y, id) => (await azoTop(y.place, id))?.photo)
