'use client'

import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { useEffect, useState, type MouseEvent } from 'react'

import { PageCrumbs } from '@/components/site/PageCrumbs'
import type { NewsCard } from '@/lib/news'
import { CATEGORY_TONE } from '@/lib/news'
import { PREVIEW_MSG, PREVIEW_READY, type PreviewData } from '@/lib/korish'

import { Article, type ArticleData, type MiniNews } from './Article'
import { toYnItem } from './data'

export type { PreviewData } from '@/lib/korish'

const ZERO = { like: 0, fire: 0, dislike: 0, angry: 0, laugh: 0 }

function words(node: unknown): number {
  if (!node || typeof node !== 'object') return 0
  const n = node as { text?: string; children?: unknown[]; root?: unknown }
  let c = typeof n.text === 'string' ? n.text.split(/\s+/).filter(Boolean).length : 0
  if (n.root) c += words(n.root)
  if (Array.isArray(n.children)) for (const ch of n.children) c += words(ch)
  return c
}

function toArticle(p: PreviewData, locale: string): ArticleData {
  const iso = p.publishedAt || new Date().toISOString()
  const total = words(p.content) + (p.excerpt ? p.excerpt.split(/\s+/).length : 0)
  const content = p.content && typeof p.content === 'object' && 'root' in p.content ? (p.content as SerializedEditorState) : null
  return {
    title: p.title || 'Sarlavha yozilmagan',
    catLabel: p.catLabel,
    tone: CATEGORY_TONE[p.category] ?? 'o',
    date: toYnItem({ dateISO: iso, category: p.category } as NewsCard, Date.now()).long,
    dateISO: iso,
    readMin: Math.max(1, Math.round(total / 180)),
    hero: p.image?.url || '/og-yoshkent.jpg',
    heroAlt: p.image?.alt || p.title,
    caption: p.caption || null,
    excerpt: p.excerpt || null,
    content,
    gallery: p.gallery,
    source: p.source || null,
    url: `/${locale}/yangiliklar`,
    id: 0,
    author: p.author ? { name: p.author.name, position: p.author.position, photo: null } : null,
    tags: p.tags,
    rating: { count: 0, avg: 0 },
    reactions: ZERO,
    tagHref: (t) => `/${locale}/yangiliklar/teg/${encodeURIComponent(t)}`,
  }
}

/**
 * Yangilik sahifasining jonli ko'rinishi: admin panel (ota oyna) shakldagi ma'lumotni postMessage bilan yuboradi,
 * sahifa saytdagi `Article` komponenti bilan aynan saytdagidek chiziladi. Hech narsa saqlanmaydi.
 * Havolalar va reaksiya/baho tugmalari bosilmaydi (ko'rinish sahifadan chiqib ketmasin, ovoz yozilmasin).
 */
export function NewsPreview({ locale, latest }: { locale: string; latest: MiniNews[] }) {
  const [p, setP] = useState<PreviewData | null>(null)

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== PREVIEW_MSG) return
      setP(e.data.data as PreviewData)
    }
    window.addEventListener('message', on)
    window.parent?.postMessage({ type: PREVIEW_READY }, window.location.origin)
    return () => window.removeEventListener('message', on)
  }, [])

  const block = (e: MouseEvent) => {
    const t = e.target as HTMLElement
    if (t.closest('a[href], .ar-foot button, [class*="react"] button, [class*="rate"] button')) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  if (!p) return <p className="wrap" style={{ padding: '120px 0', textAlign: 'center' }}>Ko‘rinish tayyorlanmoqda…</p>

  return (
    <div onClickCapture={block}>
      <Article
        a={toArticle(p, locale)}
        crumbs={<PageCrumbs locale={locale} path="/yangiliklar" extra={[{ label: p.title || 'Sarlavha yozilmagan' }]} />}
        related={latest.slice(0, 3)}
        latest={latest}
        listHref={`/${locale}/yangiliklar`}
      />
    </div>
  )
}
