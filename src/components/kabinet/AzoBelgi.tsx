'use client'

import { useEffect } from 'react'

import { azoBelgila } from '@/lib/azo-belgisi'

/** Kabinet holatini sayt tepasidagi tugmaga bildiradi: kirgan a’zo — bor, kirish oynasi — yo‘q */
export function AzoBelgi({ bor }: { bor: boolean }) {
  useEffect(() => azoBelgila(bor), [bor])
  return null
}
