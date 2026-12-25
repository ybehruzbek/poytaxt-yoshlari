const xatolar = () => ((globalThis as { __xatolar?: Map<string, number> }).__xatolar ??= new Map())
/** Oxirgi so‘rovdan beri yig‘ilgan xatolar: [joyi, soni]. Faqat joy nomi — shaxsiy ma’lumot yo‘q (xodimlar guruhi uchun) */
export function xatolarniOl(): [string, number][] {
  const l = [...xatolar()].sort((a, b) => b[1] - a[1])
  xatolar().clear()
  return l
}

/**
 * Server xatosini jurnalga şaxsiy maʼlumotsiz yozadi. Drizzle xatosi xabarida söröv parametrlari
 * (fuqaroning ismi, telefoni, matni) böladi — ular jurnalga tuşmasligi kerak.
 */
export function logError(scope: string, err: unknown): void {
  const e = err as { name?: string; message?: string; cause?: { code?: string; message?: string } }
  const msg = String(e?.message ?? err).split(/\n?\s*params:/)[0].slice(0, 300)
  const code = e?.cause?.code ? ` [${e.cause.code}]` : ''
  // Telegramning o‘z xatosi sanalmaydi: uni Telegramga yuborish yangi xato tug‘dirishi mumkin
  if (!scope.startsWith('telegram')) xatolar().set(scope, (xatolar().get(scope) ?? 0) + 1)
  console.error(`[${scope}] ${e?.name ?? 'Error'}${code}: ${msg}`)
}
