'use client'

import { useEffect } from 'react'

import { sanat } from './KorishSoni'

/** Sahifa 4 soniya ko‘rinib turgandan keyin ko‘rish sanaladi. Cookie qo‘yilmaydi, shaxs aniqlanmaydi */
export function Korildi({ t, id }: { t: 'news' | 'albums' | 'videos'; id: number }) {
  useEffect(() => {
    let qoldi = 4000
    let bosh = 0
    let taymer: ReturnType<typeof setTimeout> | undefined
    const yur = () => {
      clearTimeout(taymer)
      if (document.visibilityState !== 'visible') return void (qoldi -= bosh ? Date.now() - bosh : 0)
      bosh = Date.now()
      taymer = setTimeout(() => {
        document.removeEventListener('visibilitychange', yur)
        void sanat(t, id)
      }, Math.max(0, qoldi))
    }
    document.addEventListener('visibilitychange', yur)
    yur()
    return () => {
      clearTimeout(taymer)
      document.removeEventListener('visibilitychange', yur)
    }
  }, [t, id])
  return null
}
