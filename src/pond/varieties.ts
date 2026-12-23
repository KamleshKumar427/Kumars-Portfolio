/** Each row supplies the ground, markings and accent on one fish. Length and
 * girth vary independently so an older, broader koi can swim beside a juvenile. */
export const coats = { patches: 0, metallic: 1, netted: 2, cap: 3 } as const

export const koiVarieties = [
  { name: 'Kohaku', kanji: '紅白', coat: 'patches', base: '#ddd6bf', mark: '#b44525', accent: '#98391e', length: 1.02, girth: 1.04, fins: 1.00 },
  { name: 'Ogon', kanji: '黄金', coat: 'metallic', base: '#a9781f', mark: '#d3a544', accent: '#82673a', length: 0.78, girth: 0.86, fins: 0.90 },
  { name: 'Shiro Utsuri', kanji: '白写り', coat: 'patches', base: '#373b38', mark: '#d2cfba', accent: '#b7b6a4', length: 0.95, girth: 1.10, fins: 1.12 },
  { name: 'Sanke', kanji: '三色', coat: 'patches', base: '#e2d9c4', mark: '#bc572e', accent: '#353935', length: 0.88, girth: 0.94, fins: 0.93 },
  { name: 'Asagi', kanji: '浅黄', coat: 'netted', base: '#78878a', mark: '#57696e', accent: '#af6242', length: 0.92, girth: 0.89, fins: 1.03 },
  { name: 'Tancho', kanji: '丹頂', coat: 'cap', base: '#dedbc9', mark: '#ac3524', accent: '#bcbda9', length: 0.74, girth: 0.93, fins: 1.18 },
  { name: 'Showa', kanji: '昭和', coat: 'patches', base: '#2b2e2d', mark: '#ad3a22', accent: '#d9d5c4', length: 0.98, girth: 1.02, fins: 1.08 },
  { name: 'Chagoi', kanji: '茶鯉', coat: 'netted', base: '#7d5b36', mark: '#8c6a40', accent: '#74532f', length: 1.10, girth: 1.08, fins: 1.00 },
] as const
