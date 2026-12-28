export interface PosterTemplateMeta {
  id: string;
  name: string;
  subtitle: string;
  tag: string;
  swatches: [string, string, string];
}

export const POSTER_TEMPLATES: PosterTemplateMeta[] = [
  {
    id: '1',
    name: 'Comic Pop Art',
    subtitle: 'Halftone kuning cerah & outline komik',
    tag: 'Populer',
    swatches: ['#facc15', '#ef4444', '#0f172a'],
  },
  {
    id: '2',
    name: 'Scrapbook Polaroid',
    subtitle: 'Kolase ompreng, kertas robek & sticky note',
    tag: 'Favorit',
    swatches: ['#f7f1e3', '#f59e0b', '#1e293b'],
  },
  {
    id: '3',
    name: 'Sunburst Promo',
    subtitle: 'Sinar sunburst, pita & tipografi tebal',
    tag: 'Favorit',
    swatches: ['#dc2626', '#facc15', '#0f172a'],
  },
  {
    id: '4',
    name: 'Fresh Mint Market',
    subtitle: 'Gelombang scalloped mint segar & kafe',
    tag: 'Segar',
    swatches: ['#10b981', '#fef9ef', '#f59e0b'],
  },
  {
    id: '5',
    name: 'Retro Diner Check',
    subtitle: 'Bingkai kotak retro & nuansa kuliner hits',
    tag: 'Estetik',
    swatches: ['#e11d48', '#fffbeb', '#1e293b'],
  },
  {
    id: '6',
    name: 'Neon Pop Night',
    subtitle: 'Kontras gelap vibran & cincin neon',
    tag: 'Viral',
    swatches: ['#312e81', '#22d3ee', '#facc15'],
  },
];
