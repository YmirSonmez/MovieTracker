/**
 * Lower-cases for searching so that Turkish and English spellings meet:
 * "Inception" and "ınception" both fold to "inception", "İstanbul" to
 * "istanbul", and accents (é, ü, ç, ş, ğ, ö) are kept apart from neither -
 * they're stripped, so "sule" finds "Şule".
 */
export function foldForSearch(text: string): string {
  return text
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}

export function matchesSearch(text: string | undefined | null, query: string): boolean {
  return Boolean(text) && foldForSearch(text!).includes(foldForSearch(query))
}
