import 'server-only'

import { revalidatePath as nextRevalidate } from 'next/cache'
import { after as nextAfter } from 'next/server'

import { logError } from '@/lib/log-error'

import { botdan } from './auth'

/**
 * Panel amallari botdan ham chaqiriladi (tgchat/stol.ts). U yerda so‘rov konteksti bo‘lmasligi mumkin: fon ishlari oddiy
 * tartibda bajariladi, sahifa keshini yangilab bo‘lmasa, amalning o‘zi bekor bo‘lmaydi.
 */
export function after(f: () => unknown): void {
  if (!botdan()) return nextAfter(f as () => Promise<void>)
  void Promise.resolve()
    .then(f)
    .catch((e) => logError('bot-fon', e))
}
export function revalidatePath(path: string, type?: 'layout' | 'page'): void {
  if (!botdan()) return nextRevalidate(path, type)
  try {
    nextRevalidate(path, type)
  } catch {
    // so‘rovdan tashqarida: panel sahifalari baribir har safar bazadan o‘qiladi
  }
}
