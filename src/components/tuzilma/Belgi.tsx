import ikon from '@/lib/tuzilma/ikon.json'
import { RANG, yonalish } from '@/lib/tuzilma/tur'

/** Tuzilmaning logotipi; yuklanmagan bo‘lsa, yo‘nalishi belgisi */
export function TuzilmaBelgisi({ id, logo, direction, v = '', k = 56 }: { id: number; logo: boolean; direction: string; v?: string; k?: number }) {
  const d = yonalish(direction)
  if (logo)
    // eslint-disable-next-line @next/next/no-img-element -- o‘lchami tayyor kichik PNG
    return <img className="tz-belgi is-logo" src={`/api/tuzilma/logo/${id}${v ? `?v=${encodeURIComponent(v)}` : ''}`} width={k} height={k} alt="" loading="lazy" />
  return (
    <span className="tz-belgi" style={{ width: k, height: k, background: RANG[d.c][0] }} aria-hidden="true">
      <svg width={k * 0.54} height={k * 0.54} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ikon[d.v] }} />
    </span>
  )
}
