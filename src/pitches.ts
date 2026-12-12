// The pitches, as data. Adding one is an entry here plus, if it needs new
// scenery, a branch in drawDecor() — nothing to download either way.

export type Decor = 'crowd' | 'castle' | 'rainbow' | 'beach' | 'night' | 'snow' | 'volcano';

export interface Pitch {
  id: string;
  name: string;
  icon: string;
  /** The two mown stripes. */
  grassA: number;
  grassB: number;
  /** Everything outside the pitch. */
  surround: number;
  /** The deeper area behind each goal. */
  stand: number;
  /** Pitch markings. */
  line: number;
  lineAlpha: number;
  /** Optional: a colour per mown stripe instead of the two above. */
  stripes?: number[];
  decor: Decor;
  /** Golden balls needed; 0 means it is there from the first match. */
  at: number;
}

export const PITCHES: Pitch[] = [
  {
    id: 'stade', name: 'Stade', icon: '🏟️',
    grassA: 0x3fae52, grassB: 0x37a04a, surround: 0x15351f, stand: 0x24402c,
    line: 0xffffff, lineAlpha: 0.92, decor: 'crowd', at: 0,
  },
  {
    id: 'chateau', name: 'Château', icon: '🏰',
    grassA: 0x3c9a52, grassB: 0x338a47, surround: 0x2b2b38, stand: 0x4a4a5c,
    line: 0xfff3c4, lineAlpha: 0.9, decor: 'castle', at: 0,
  },
  {
    id: 'arcenciel', name: 'Arc-en-ciel', icon: '🌈',
    grassA: 0x7fe08a, grassB: 0x6fd47c, surround: 0x6ec8ff, stand: 0x8fd6ff,
    line: 0xffffff, lineAlpha: 0.95, decor: 'rainbow', at: 0,
    stripes: [
      0xff9d9d, 0xffbf8a, 0xffe79a, 0xc9f0a0, 0x9ae8b4, 0x9adcf0, 0xa9b6f5, 0xd7a6f0, 0xf7a6d8, 0xffb3a7,
    ],
  },
  {
    id: 'plage', name: 'Plage', icon: '🏖️',
    grassA: 0x8fcf6e, grassB: 0x83c463, surround: 0xf2d9a0, stand: 0x3fb8d6,
    line: 0xffffff, lineAlpha: 0.95, decor: 'beach', at: 0,
  },
  {
    id: 'nuit', name: 'Nuit', icon: '🌙',
    grassA: 0x2e7f45, grassB: 0x27713c, surround: 0x0c1020, stand: 0x141b33,
    line: 0xffffff, lineAlpha: 0.8, decor: 'night', at: 260,
  },
  {
    id: 'neige', name: 'Neige', icon: '❄️',
    grassA: 0xeef6ff, grassB: 0xe2eefc, surround: 0xcfe2f2, stand: 0xbcd6ea,
    line: 0x7fa8c9, lineAlpha: 0.85, decor: 'snow', at: 580,
  },
  {
    id: 'volcan', name: 'Volcan', icon: '🌋',
    grassA: 0x4a4038, grassB: 0x413831, surround: 0x1d1512, stand: 0x2a1c16,
    line: 0xffd9a0, lineAlpha: 0.85, decor: 'volcano', at: 1040,
  },
];

/** The pitches a child can actually pick in the menu. */
export function ownedPitches(balls: number): Pitch[] {
  return PITCHES.filter((p) => balls >= p.at);
}

export function pitchById(id: string | undefined): Pitch {
  return PITCHES.find((p) => p.id === id) ?? PITCHES[0];
}
