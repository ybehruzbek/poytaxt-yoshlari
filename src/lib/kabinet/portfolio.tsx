import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { ImageResponse } from 'next/og'
import sharp from 'sharp'

import { qrHavola, qrRasm, shrift, SURATLAR, toza } from '@/lib/guvohnoma/chizish'
import { lavozim } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { pdfYasa } from '@/lib/guvohnoma/pdf'
import { db } from '@/lib/tgchat/yozish'

import type { KabinetMalumot } from './malumot'
import { pubHavola } from './ochiq'
import { YUTUQ_GURUHI, yutuqGuruhi, yutuqIzohi } from './yutuq-turi'

/** Portfolio: A4 varaqlar, 150 dpi. Har bir yutuqda uni kim tasdiqlagani yoziladi; rad etilgani chiqmaydi */
const [W, H] = [1240, 1754]
const [NAVY, KUL, YASHIL] = ['#532822', '#6d5751', '#1f6b35']
type Q = { tur: 'bosh'; t: string } | { tur: 'q'; t: string; s: string; o: string; c?: string }
const BOY = { bosh: 84, q: 92 } as const

const qisqa = (s: string, n: number) => ([...s].length > n ? `${[...s].slice(0, n - 1).join('').trimEnd()}…` : s)

async function data(fayl: string, tur: string) {
  return `data:image/${tur};base64,${(await readFile(fayl)).toString('base64')}`
}

export async function portfolioPdf(m: KabinetMalumot): Promise<Buffer> {
  const son = (n: number) => String(n).replace('.', ',')
  const yutuq = m.yutuqlar.filter((y) => y.status !== 'rad').sort((a, b) => Number(b.status === 'qabul') - Number(a.status === 'qabul') || b.year - a.year)
  const qatorlar: Q[] = [
    ...(m.unvon.length ? [{ tur: 'bosh', t: 'Guvohnomalar' } as Q, ...[m.amal.azo && ['A’zolik guvohnomasi', m.amal.azo], m.amal.vol && ['Volontyor guvohnomasi', m.amal.vol], m.amal.rahbar && [lavozim(m.amal.rahbar.post).bosh, m.amal.rahbar]].filter((x) => !!x).map((x) => { const [t, g] = x as [string, NonNullable<typeof m.azo>]; return { tur: 'q', t, s: `Berilgan sana: ${nuqtali(g.certIssuedAt)}, amal qilish muddati: ${nuqtali(g.certValidUntil)}`, o: g.certNo ?? '' } as Q })] : []),
    ...YUTUQ_GURUHI.flatMap((g): Q[] => {
      const l = yutuq.filter((y) => yutuqGuruhi(y.kind) === g.v)
      return l.length ? [{ tur: 'bosh', t: g.t }, ...l.map((y): Q => ({ tur: 'q', t: y.title, s: yutuqIzohi(y), o: y.status === 'qabul' ? 'Kengash tasdiqlagan' : y.status === 'yangi' ? 'Tekshirilmoqda' : 'O‘zi kiritgan', c: y.status === 'qabul' ? YASHIL : KUL }))] : []
    }),
    ...(m.soatlar.length ? [{ tur: 'bosh', t: `Volontyorlik: ${son(m.jami)} soat` } as Q, ...m.soatlar.map((s): Q => ({ tur: 'q', t: s.title, s: [nuqtali(s.date), s.task].filter(Boolean).join(', '), o: `${son(s.hours)} soat`, c: YASHIL }))] : []),
  ]
  // varaqlarga bo‘lish: birinchisida shaxs qismi bor; sarlavha varaq oxirida yolg‘iz qolmaydi
  const varaqlar: Q[][] = [[]]
  let joy = 1010
  qatorlar.forEach((q, i) => {
    const kerak = BOY[q.tur] + (q.tur === 'bosh' && qatorlar[i + 1] ? BOY.q : 0)
    if (kerak > joy) {
      varaqlar.push([])
      joy = 1450
    }
    varaqlar[varaqlar.length - 1].push(q)
    joy -= BOY[q.tur]
  })

  const logo = await data(path.join(process.cwd(), 'public/img/logo-uz.png'), 'png')
  const s = m.suratId ? await (await db()).findByID({ collection: 'membership-photos', id: m.suratId, depth: 0, overrideAccess: true, disableErrors: true }) : null
  const surat = s?.filename ? await sharp(path.join(SURATLAR, path.basename(s.filename))).resize(270, 360, { fit: 'cover' }).jpeg({ quality: 90 }).toBuffer().then((b) => `data:image/jpeg;base64,${b.toString('base64')}`).catch(() => null) : null
  const kod = (m.amal.azo ?? m.amal.vol ?? m.amal.rahbar)?.certCode
  // QR sahifa ochiq bo‘lsa, kod o‘shanga, aks holda guvohnoma tekshiruviga olib boradi
  const ochiq = m.chat.pubOn && m.chat.pubToken && kod ? pubHavola(m.chat.pubToken) : null
  const qr = kod ? `data:image/png;base64,${(await sharp(ochiq ? qrHavola(ochiq, 220) : qrRasm(kod, 220)).flatten({ background: '#fff' }).png().toBuffer()).toString('base64')}` : null
  const fonts = await shrift()

  const rasmlar = []
  for (const [i, v] of varaqlar.entries()) {
    const r = new ImageResponse(
      (
        <div style={{ width: W, height: H, display: 'flex', flexDirection: 'column', background: '#fff', padding: '70px 84px', fontFamily: 'Inter', color: NAVY }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 26, borderBottom: '3px solid #ffd25a' }}>
            {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- PDF chizuvchisi */}
            <img src={logo} height={92} />
            <div style={{ display: 'flex', fontSize: 40, fontWeight: 700 }}>Portfolio</div>
          </div>
          {i === 0 && (
            <div style={{ display: 'flex', gap: 40, alignItems: 'center', marginTop: 40, height: 360 }}>
              {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- PDF chizuvchisi */}
              {surat && <img src={surat} width={270} height={360} style={{ borderRadius: 24 }} />}
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 14 }}>
                <div style={{ display: 'flex', fontSize: 46, lineHeight: 1.2, fontWeight: 700 }}>{toza(m.ism)}</div>
                {m.joy && <div style={{ display: 'flex', fontSize: 26, lineHeight: 1.35, color: KUL }}>{toza(qisqa(m.joy, 110))}</div>}
                {m.unvon.map((u) => (
                  <div key={u.t} style={{ display: 'flex', fontSize: 27, fontWeight: 700 }}>
                    {toza(u.t)}
                  </div>
                ))}
              </div>
              {qr && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, fontSize: 19, color: KUL }}>
                  {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- PDF chizuvchisi */}
                  <img src={qr} width={200} height={200} />
                  {ochiq ? 'Shaxsiy sahifa' : 'Guvohnomani tekshirish'}
                </div>
              )}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, marginTop: 20 }}>
            {v.map((q, k) =>
              q.tur === 'bosh' ? (
                <div key={k} style={{ display: 'flex', alignItems: 'flex-end', height: BOY.bosh, paddingBottom: 10, fontSize: 33, fontWeight: 700 }}>
                  {toza(q.t)}
                </div>
              ) : (
                <div key={k} style={{ display: 'flex', alignItems: 'center', height: BOY.q, borderTop: '2px solid #f1e7e1', gap: 24 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 5 }}>
                    <div style={{ display: 'flex', fontSize: 26, fontWeight: 700 }}>{toza(qisqa(q.t, 58))}</div>
                    <div style={{ display: 'flex', fontSize: 21, color: KUL }}>{toza(qisqa(q.s, 78))}</div>
                  </div>
                  <div style={{ display: 'flex', fontSize: 22, fontWeight: 700, color: q.c ?? NAVY }}>{toza(q.o)}</div>
                </div>
              ),
            )}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 20, borderTop: '2px solid #f1e7e1', fontSize: 18, color: KUL }}>
            <div style={{ display: 'flex' }}>{`yoshkent.uz shaxsiy kabinetida ${nuqtali(bugunSana())} kuni tayyorlandi. Faqat “Kengash tasdiqlagan” ma’lumot tekshirilgan.`}</div>
            <div style={{ display: 'flex' }}>{`${i + 1} / ${varaqlar.length}`}</div>
          </div>
        </div>
      ),
      { width: W, height: H, fonts },
    )
    rasmlar.push({ jpeg: await sharp(Buffer.from(await r.arrayBuffer())).flatten({ background: '#fff' }).jpeg({ quality: 88, chromaSubsampling: '4:4:4' }).toBuffer(), w: W, h: H })
  }
  return pdfYasa(rasmlar, rasmlar.map((_, i) => ({ w: 210, h: 297, joylar: [{ rasm: i, x: 0, y: 0, w: 210, h: 297 }] })), `Portfolio: ${m.ism}`)
}
