/** Shaxsiy sahifa kaliti yozishmada saqlanmaydi: panelda suhbatni ko‘rgan xodim egasining nomidan ish qila olmasin */
export const kalitYop = (s: string) => s.replace(/(\/guvohnoma\/)[\w-]{20,}/g, '$1…')
