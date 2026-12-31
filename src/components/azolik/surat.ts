import { fonRangi, joylashtir, type Kadr, KADR_BOYI, oqlash, suratOlchovi, suratXatosi, TALAB_BOYI, TALAB_ENI } from '@/lib/guvohnoma/surat-talab'

/**
 * Tanlangan surat brauzerning o‘zida: guvohnomadagidek qirqilgan ko‘rinishi va talabga mosligi. Server ham xuddi shu
 * hisobni qiladi (lib/guvohnoma/surat.ts). Brauzer suratni ocha olmasa — null, qarorni server chiqaradi.
 */
export async function suratKorish(f: File): Promise<{ rasm: string; xato: string | null } | null> {
  try {
    const b = await createImageBitmap(f)
    const chiz = (w: number, h: number, k: Kadr) => {
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const x = c.getContext('2d', { willReadFrequently: true })!
      x.fillStyle = '#fff'
      x.fillRect(0, 0, w, h)
      x.imageSmoothingQuality = 'high'
      x.drawImage(b, k.x * b.width, k.y * b.height, k.w * b.width, k.h * b.height, 0, 0, w, h)
      return { c, px: () => x.getImageData(0, 0, w, h).data }
    }
    const eni = Math.max(1, Math.round((b.width / b.height) * KADR_BOYI))
    const k = joylashtir(chiz(eni, KADR_BOYI, { x: 0, y: 0, w: 1, h: 1 }).px(), eni, KADR_BOYI, 4, b.height)
    const kichik = chiz(TALAB_ENI, TALAB_BOYI, k).px()
    const oq = oqlash(suratOlchovi(kichik, 4), fonRangi(kichik, TALAB_ENI, TALAB_BOYI, 4))
    const ochart = (d: Uint8ClampedArray) => {
      if (oq) for (let i = 0; i < d.length; i++) if (i % 4 < 3) d[i] = d[i] * oq[i % 4]
      return d
    }
    const xato = suratXatosi(suratOlchovi(ochart(kichik), 4))
    const { c } = chiz(360, 480, k)
    if (oq) {
      const x = c.getContext('2d')!
      const d = x.getImageData(0, 0, 360, 480)
      ochart(d.data)
      x.putImageData(d, 0, 0)
    }
    const rasm = c.toDataURL('image/jpeg', 0.85)
    b.close()
    return { rasm, xato }
  } catch {
    return null
  }
}
