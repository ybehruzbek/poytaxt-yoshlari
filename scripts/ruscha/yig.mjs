// Ruscha lug‘at uchun manba matnlarni kod ichidan yig‘adi (TypeScript daraxti bo‘yicha). Har satr: kalit, o‘zgaruvchilar {0}, {1}…
import { readFileSync } from 'node:fs'
import { globSync } from 'node:fs'
import ts from 'typescript'

/** Ruscha chiqadigan joylar. Xodimlar ish stoli, yetakchi kabineti va boshqaruv paneli bu yerga kirmaydi */
export const JOYLAR = {
  bot: ['salom', 'kelgan', 'tasdiq', 'guvohnoma', 'kabinet', 'volontyor', 'bosqich', 'faoliyat', 'savol', 'obuna', 'blok-matn', 'raqam-almashdi', 'orin', 'oz-javob', 'yetkazish', 'stori', 'yetakchim', 'yozish', 'blok'].map((f) => `src/lib/tgchat/${f}.ts`),
  xabar: ['src/lib/guvohnoma/*.ts', 'src/lib/kabinet/*.ts', 'src/lib/yetakchi/{suhbat,elon,ijro,orin}.ts', 'src/lib/fayl-qabul.ts', 'src/lib/shaxs.ts', 'src/lib/net.ts'],
  ilova: ['src/app/(frontend)/[[]locale]/{ilova,kabinet,guvohnoma,tekshiruv}/**/*.tsx', 'src/app/(frontend)/[[]locale]/boglanish/{azo-bolish,yetakchi-guvohnomasi,murojaat}/**/*.tsx', 'src/components/{ilova,kabinet,telegram,guvohnoma,azolik,murojaat}/*.tsx', 'src/app/(frontend)/actions/*.ts'],
}
const TASHLA = new Set(['className', 'href', 'src', 'd', 'viewBox', 'id', 'name', 'type', 'key', 'rel', 'target', 'stroke', 'fill', 'role', 'autoComplete', 'inputMode', 'pattern', 'accept', 'htmlFor', 'value', 'style', 'loading', 'referrer', 'collection', 'encType', 'method', 'sizes', 'enterKeyHint'])
const ozbekcha = (s) => /\p{L}{2}/u.test(s) && !/^(https?:|\/|#|\.|@)/.test(s) && !/\b(SELECT|UPDATE|INSERT|DELETE|WHERE|COALESCE|FROM)\b/.test(s) && !/^[a-z0-9_\-:.{}%/ ]+$/.test(s) && !/^[a-z]+[A-Z]\w*$/.test(s) && (/[ ’‘]/.test(s) || /^\p{Lu}\p{Ll}/u.test(s))
export function yig(fayl) {
  const f = ts.createSourceFile(fayl, readFileSync(fayl, 'utf8'), ts.ScriptTarget.Latest, true, fayl.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const l = new Set()
  const qosh = (s) => { const t = s.replace(/<[^>]*>/g, '\n'); for (const q of t.split('\n')) { const x = q.replace(/\s+/g, ' ').trim(); if (ozbekcha(x.replace(/\{\d\}/g, ''))) l.add(x) } }
  const yur = (n) => {
    if (ts.isImportDeclaration(n) || ts.isTypeNode(n) || ts.isLiteralTypeNode(n)) return
    if (ts.isCallExpression(n) && /^(logError|sql|console)/.test(n.expression.getText(f))) return
    if (ts.isTaggedTemplateExpression(n)) return
    if (ts.isJsxAttribute(n) && TASHLA.has(n.name.getText(f))) return
    if (ts.isPropertyAssignment(n) && TASHLA.has(n.name.getText(f))) return
    if (ts.isJsxText(n)) qosh(n.text)
    else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) qosh(n.text)
    else if (ts.isTemplateExpression(n)) { qosh(n.head.text + n.templateSpans.map((s, i) => `{${i}}${s.literal.text}`).join('')); n.templateSpans.forEach((s) => yur(s.expression)); return }
    ts.forEachChild(n, yur)
  }
  yur(f)
  return [...l]
}
export const fayllar = (nom) => JOYLAR[nom].flatMap((p) => globSync(p)).sort()
if (process.argv[2]) for (const f of fayllar(process.argv[2])) { const l = yig(f); if (l.length) console.log(`## ${f.split('/').slice(-2).join('/')}\n${l.join('\n')}`) }
