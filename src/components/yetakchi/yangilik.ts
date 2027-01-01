'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/** Sahifa faqat yangilik bo‘lganda yangilanadi. `belgi` — sahifa chizilgandagi holat; `savol` — “suhbat=5”, “ijro=7” yoki bo‘sh (menyudagi sonlar) */
export function useYangilik(savol: string | null, belgi: string, ms: number, /** shuncha vaqtda bir marta baribir to‘liq yangilanadi */ toliq = 0) {
  const router = useRouter()
  useEffect(() => {
    if (savol === null) return
    let oxirgi = Date.now()
    const t = setInterval(async () => {
      if (document.visibilityState !== 'visible') return
      if (toliq && Date.now() - oxirgi >= toliq) {
        oxirgi = Date.now()
        return router.refresh()
      }
      const r = await fetch(`/api/yetakchi/yangilik${savol && `?${savol}`}`).catch(() => null)
      // kabinetdan chiqilgan bo‘lsa, sahifa kirish oynasini ko‘rsatadi
      if (r?.status === 401) return router.refresh()
      const j = r?.ok ? ((await r.json().catch(() => null)) as { b: string } | null) : null
      if (j && j.b !== belgi) router.refresh()
    }, ms)
    return () => clearInterval(t)
  }, [router, savol, belgi, ms, toliq])
}
