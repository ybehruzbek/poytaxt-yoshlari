/* Payload yaratgan fayl: kirmagan so‘rovlar uchun cheklovlar qo‘shilgan (lib/rest-himoya.ts) */
import config from '@payload-config'
import '@payloadcms/next/css'
import {
  REST_DELETE,
  REST_GET,
  REST_OPTIONS,
  REST_PATCH,
  REST_POST,
  REST_PUT,
} from '@payloadcms/next/routes'

import { ochiqOqish, ochiqYozish, ochirish } from '@/lib/rest-himoya'

export const GET = ochiqOqish(REST_GET(config) as never)
export const POST = ochiqYozish(REST_POST(config) as never)
export const DELETE = ochirish(REST_DELETE(config) as never)
export const PATCH = ochiqYozish(REST_PATCH(config) as never)
export const PUT = ochiqYozish(REST_PUT(config) as never)
export const OPTIONS = REST_OPTIONS(config)
