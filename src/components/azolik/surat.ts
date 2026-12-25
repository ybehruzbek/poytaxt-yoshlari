import { hujjatKadri, type Kadr, KADR_BOYI, suratOlchovi, suratXatosi, TALAB_BOYI, TALAB_ENI } from '@/lib/guvohnoma/surat-talab'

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
    const kadr = hujjatKadri(chiz(eni, KADR_BOYI, { x: 0, y: 0, w: 1, h: 1 }).px(), eni, KADR_BOYI, 4)
    // bosh topilmasa, server kabi o‘rtasidan 3×4 qirqiladi
    const n = b.width / b.height / 0.75
    const orta: Kadr = n > 1 ? { x: (1 - 1 / n) / 2, y: 0, w: 1 / n, h: 1 } : { x: 0, y: (1 - n) / 2, w: 1, h: n }
    const k = kadr && kadr.h * b.height >= 300 ? kadr : orta
    const xato = suratXatosi(suratOlchovi(chiz(TALAB_ENI, TALAB_BOYI, k).px(), 4))
    const rasm = chiz(360, 480, k).c.toDataURL('image/jpeg', 0.85)
    b.close()
    return { rasm, xato }
  } catch {
    return null
  }
}
