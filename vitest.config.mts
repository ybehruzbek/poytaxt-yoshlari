import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  // paket faqat Next yig‘ishida bor: sinovda bo‘sh modul
  resolve: { alias: { 'server-only': new URL('./node_modules/next/dist/compiled/server-only/empty.js', import.meta.url).pathname } },
  test: {
    hookTimeout: 60_000, // fayllar bir vaqtda bazaga ulanganda tayyorgarlik 10 soniyadan oshadi
    maxWorkers: 4, // har fayl bazaga alohida ulanadi: ko‘p oqimda lokal baza ulgurmay, sinovlar bekorga yiqiladi
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['tests/int/**/*.int.spec.ts'],
  },
})
