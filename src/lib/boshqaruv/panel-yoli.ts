/** Panel ichidagi manzilmi: Telegramdan kelgan yo‘l boshqa saytga olib ketmasin */
export const panelYoli = (y: unknown): string => (typeof y === 'string' && /^\/boshqaruv(?:[/?][\w\-/?=&%.]*)?$/.test(y) && !y.includes('//') && !y.startsWith('/boshqaruv/tg') ? y : '/boshqaruv')
