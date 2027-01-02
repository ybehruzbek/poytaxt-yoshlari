/**
 * Talabalar tuzilmalari guvohnomalarining fonlari (o‘zgarmaydigan qismi). Matnni server chizadi: src/lib/tuzilma/chizish.tsx
 * npx tsx scripts/tuzilma/shablon.ts
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { chromium } from '@playwright/test'
import sharp from 'sharp'

import { toYangiAlifbo } from '../../src/lib/alifbo'
import ikon from '../../src/lib/tuzilma/ikon.json'
import { RANG, YONALISH } from '../../src/lib/tuzilma/tur'

const ILDIZ = path.join(import.meta.dirname, '../..')
const CHIQ = path.join(ILDIZ, 'src/lib/tuzilma/shablon')
const b64 = (f: string) => readFileSync(path.join(ILDIZ, f)).toString('base64')
const shrift = ([['Medium', 500], ['SemiBold', 600], ['Bold', 700], ['ExtraBold', 800]] as const).map(([n, w]) => `@font-face{font-family:M;font-weight:${w};src:url(data:font/ttf;base64,${b64(`src/lib/tuzilma/shrift/Montserrat-${n}.ttf`)})}`).join('')
const LOGO = `<img class="logo" src="data:image/png;base64,${b64('scripts/tuzilma/logo-kengash.png')}">`
const T1 = '#b8944a'
const T2 = '#d9bd7c'

const yq = (cx: number, cy: number, r: number, m = 1) => Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8, q = r * m * (i % 2 ? 0.7654 : 1); return `${(cx + q * Math.cos(a)).toFixed(2)} ${(cy + q * Math.sin(a)).toFixed(2)}` })
const yp = (cx: number, cy: number, r: number, m = 1) => `M${yq(cx, cy, r, m).join('L')}Z`
/** Sakkiz burchakli yulduz panjarasi */
function naqsh(w: number, h: number, st: number, c: string, o: number, sw: number) {
  let d = '', e = ''
  const R = st / 2
  for (let y = 0; y <= h + R; y += st)
    for (let x = 0; x <= w + R; x += st) {
      d += yp(x, y, R)
      e += yp(x, y, R, 0.5)
      const t = yq(x, y, R), n = yq(x, y, R, 0.5)
      for (let i = 1; i < 16; i += 2) e += `M${n[i]}L${t[i]}`
      const X = x + R, Y = y + R, k = R * 0.3
      e += `M${X} ${Y - k}L${X + k} ${Y}L${X} ${Y + k}L${X - k} ${Y}Z`
    }
  return `<g fill="none" stroke="${c}" stroke-width="${sw}" opacity="${o}"><path d="${d}"/><path d="${e}" opacity=".6"/></g>`
}
function koshin(L: number, h: number, fill: string) {
  const son = Math.round(L / h), st = L / son, R = st / 2
  let a = '', o = '', x2 = ''
  for (let i = 0; i < son; i++) { a += yp(i * st + R, h / 2, R, 0.93); o += yp(i * st + R, h / 2, R, 0.56) }
  for (let i = 1; i < son; i++) for (const z of [-1, 1]) { const X = i * st, Y = h / 2 + z * (h / 2 - 1); x2 += `M${(X - R * 0.3).toFixed(1)} ${Y}L${X.toFixed(1)} ${(Y - z * R * 0.42).toFixed(1)}L${(X + R * 0.3).toFixed(1)} ${Y}Z` }
  return `<path d="${a}" fill="${fill}"/><path d="${o}" fill="#fff"/><path d="${x2}" fill="${fill}" opacity=".75"/>`
}
const belgi = (v: string, c: string, w: number) => `<svg class="ik" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ikon[v as keyof typeof ikon]}</svg>`
const y = toYangiAlifbo

/** Tuzilma guvohnomasi, A4 yotiq (1123 × 794) */
function a4(d: (typeof YONALISH)[number]) {
  const [c, c2] = RANG[d.c]
  return `<div class="v" style="width:1123px;height:794px"><svg viewBox="0 0 1123 794"><defs><linearGradient id="g" x2=".35" y2="1"><stop stop-color="${c}"/><stop offset="1" stop-color="${c2}"/></linearGradient><linearGradient id="z" x2="1" y2="1"><stop stop-color="#a57e35"/><stop offset=".5" stop-color="#e8d096"/><stop offset="1" stop-color="#a57e35"/></linearGradient><clipPath id="k"><rect x="822" y="38" width="263" height="718"/></clipPath></defs><rect width="1123" height="794" fill="#fff"/><rect x="24" y="24" width="1075" height="746" fill="none" stroke="url(#z)" stroke-width="3"/><rect x="31" y="31" width="1061" height="732" fill="none" stroke="${T1}" stroke-width=".8"/><rect x="822" y="38" width="263" height="718" fill="url(#g)"/><g clip-path="url(#k)"><g transform="translate(822 38)">${naqsh(300, 740, 87.7, '#fff', 0.14, 1)}</g></g><g transform="translate(818 38) rotate(90)">${koshin(718, 30, c)}</g><path d="M785 38V756M821 38V756" stroke="${T1}" stroke-width="1.2"/></svg>
<div class="lg">${LOGO}</div><div class="us"><b>yoshkent.uz</b><div>${belgi(d.v, T2, 1.35)}${d.v === 'boshqa' ? '' : `<small>${y('Asosiy yo‘nalishi')} / Main field</small><strong>${y(d.t)}</strong><span>${d.en}</span>`}</div></div></div>`
}

const LB = (uz: string, en: string) => `<small>${y(uz)} <i>/ ${en}</i></small>`
/** A’zo va rahbar kartasi, bank kartasi nisbatida (1012 × 638) */
function karta(rahbar: boolean, c: string, c2: string) {
  const T = 1012
  const n = Math.round(T / 40), s = T / n
  let a = '', o = ''
  for (let i = 0; i <= n; i++) { a += yp(i * s, 20, (s / 2) * 0.95); o += yp(i * s, 20, (s / 2) * 0.56) }
  let tor = ''
  for (let q = 0; q <= 720; q += 76) for (let x = 0; x <= 1090; x += 76) tor += yp(x, q, 38) + yp(x, q, 19)
  return `<div class="v k" style="width:1012px;height:638px;--c:${c}"><svg viewBox="0 0 1012 638"><defs><linearGradient id="f" x2="1" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#f4f8fc"/></linearGradient><linearGradient id="g" x2="0" y2="1"><stop stop-color="${c}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="1012" height="638" fill="url(#f)"/><path d="${tor}" fill="none" stroke="${c}" stroke-opacity=".1"/><rect x="928" width="84" height="638" fill="url(#g)"/><rect y="598" width="1012" height="40" fill="#fff"/><g transform="translate(0 598)"><path d="${a}" fill="${c}"/><path d="${o}" fill="#fff"/></g></svg>
<div class="h"><h1>${y(rahbar ? 'RAHBAR GUVOHNOMASI' : 'A’ZOLIK GUVOHNOMASI')}</h1><p>${rahbar ? 'Leader card' : 'Membership card'}</p></div><div class="kl">${LOGO}</div>
<div class="l" style="left:334px;top:162px">${LB('Familiyasi', 'Surname')}</div><div class="l" style="left:334px;top:231px">${LB('Ismi', 'Given name')}</div><div class="l" style="left:334px;top:300px">${LB('Otasining ismi', 'Patronymic')}</div>
<div class="l" style="left:40px;top:530px">${LB('Raqami', 'No.')}</div><div class="l o" style="left:660px;top:162px">${rahbar ? LB('Amal qilish muddati', 'Date of expiry') : LB('A’zolikka qabul qilingan', 'Member since')}</div>
<div class="yn"><b style="color:${rahbar ? '#e3cf9d' : '#fff'}">${y(rahbar ? 'RAHBAR' : 'A’ZO')}</b><span>${rahbar ? 'LEADER' : 'MEMBER'}</span></div></div>`
}
const css = `${shrift}*{box-sizing:border-box;margin:0;padding:0}body{background:#fff}i{font-style:normal}.v{position:relative;overflow:hidden;font:500 16px/1.4 M;color:#10243a}.v>*{position:absolute}.v>svg{inset:0;width:100%;height:100%}.logo{display:block;width:100%}
.lg{left:322px;top:50px;width:172px}.us{left:846px;top:66px;bottom:62px;width:215px;color:#fff;text-align:center;display:flex;flex-direction:column}.us>b{font-weight:700;font-size:17px;letter-spacing:.02em}.us>div{margin:auto 0;transform:translateY(-18px)}.us .ik{display:block;width:124px;height:124px;margin:0 auto 20px}.us small{display:block;font-size:12.5px;margin-bottom:5px}.us strong{display:block;font-weight:800;font-size:25px;line-height:1.15;letter-spacing:-.01em;text-wrap:balance}.us span{display:block;font-size:15px;margin-top:7px;opacity:.9;text-wrap:balance}
.h{left:170px;width:530px;top:44px;text-align:center}.h h1{font-size:32px;line-height:1.1;font-weight:800;color:var(--c);white-space:nowrap}.h p{font-size:19px;font-weight:600;color:#4a5d70}.kl{left:714px;top:32px;width:186px}.l small{display:block;font-size:16px;line-height:21px;color:#4a5d70;white-space:nowrap}.l i{color:#5c6e80}.l.o{width:240px;text-align:right}.l.o i{display:block}
.yn{right:0;top:0;bottom:0;width:84px;color:#fff}.yn>*{position:absolute;left:50%;writing-mode:vertical-rl;text-orientation:sideways;white-space:nowrap;rotate:180deg;translate:-50% 0}.yn b{bottom:66px;font-size:46px;font-weight:800;line-height:1}.yn span{top:30px;font-size:19px;font-weight:700;letter-spacing:.06em}`

async function main() {
  const b = await chromium.launch({ channel: 'chrome' })
  const ish: [string, string, number][] = [
    ...YONALISH.map((d) => [`tuzilma-${d.v}`, a4(d), 3] as [string, string, number]),
    ...Object.entries(RANG).map(([k, [c, c2]]) => [`azo-${k}`, karta(false, c, c2), 2] as [string, string, number]),
    ['rahbar', karta(true, '#14284a', '#0a1730'), 2],
  ]
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let x; (x = ish.shift()); ) {
        const [nom, html, z] = x
        const p = await b.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: z })
        await p.setContent(`<!doctype html><html lang="uz"><style>${css}</style><body>${html}</body></html>`)
        await p.evaluate(() => document.fonts.ready)
        await sharp(await p.locator('.v').screenshot()).webp({ quality: 90, effort: 6 }).toFile(path.join(CHIQ, `${nom}.webp`))
        await p.close()
      }
    }),
  )
  await b.close()
}
void main()
