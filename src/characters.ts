// Characters are plain data so new ones (and later, unlockable ones) are just
// entries in this list: no code change needed. Everything is drawn from these
// numbers, so a whole roster costs no download at all.

import type { TeamLineup } from './sim.ts';

export type EarStyle =
  | 'cat' | 'antenna' | 'horns' | 'frog' | 'tentacles' | 'fin'
  | 'beak' | 'bee' | 'mane' | 'fur' | 'stalks' | 'none';
export type EyeStyle = 'two' | 'three' | 'visor' | 'big';
export type Pattern = 'stripes' | 'bolts' | 'spots' | 'belly' | 'none';
/** Body shape, so the six are told apart by their silhouette alone. */
export type Build = 'slim' | 'normal' | 'big';

export interface Character {
  id: string;
  name: string;
  /** Used in the menu, the scoreboard and the goal message. */
  face: string;
  body: number;
  trim: number;
  accent: number;
  ears: EarStyle;
  eyes: EyeStyle;
  pattern: Pattern;
  build: Build;
  /** A boxy head instead of a round one. */
  square?: boolean;
  /** Small personality tweaks, kept mild so no character is clearly the best. */
  speed: number;
  power: number;
  /**
   * Golden balls needed to play as this one; absent means from the start.
   * A locked character still turns up as a team-mate or an opponent, so a
   * child meets them before earning them.
   */
  at?: number;
}

export const CHARACTERS: Character[] = [
  {
    id: 'tigrou', name: 'Griffe', face: '🐯',
    body: 0xffa63d, trim: 0x8a4a00, accent: 0xfff0d6,
    ears: 'cat', eyes: 'two', pattern: 'stripes', build: 'normal', speed: 1.04, power: 0.98,
  },
  {
    id: 'robot', name: 'Boulon', face: '🤖',
    body: 0xa8bdd0, trim: 0x3d4b5c, accent: 0x6ef0ff,
    ears: 'antenna', eyes: 'visor', pattern: 'bolts', build: 'big', square: true, speed: 0.96, power: 1.06,
  },
  {
    id: 'monstre', name: 'Gloubi', face: '👾',
    body: 0x9b6bff, trim: 0x4a2a8a, accent: 0xd9c6ff,
    ears: 'horns', eyes: 'three', pattern: 'spots', build: 'big', speed: 1.0, power: 1.0,
  },
  {
    id: 'grenouille', name: 'Flap', face: '🐸',
    body: 0x5ed66b, trim: 0x1f6b2a, accent: 0xd8ffd0,
    ears: 'frog', eyes: 'big', pattern: 'spots', build: 'slim', speed: 1.06, power: 0.94,
  },
  {
    id: 'poulpe', name: 'Tentak', face: '🐙',
    body: 0xff6b9d, trim: 0x8a2a4a, accent: 0xffd9e6,
    ears: 'tentacles', eyes: 'big', pattern: 'none', build: 'slim', speed: 0.98, power: 1.04,
  },
  {
    id: 'dino', name: 'Croc', face: '🦖',
    body: 0x3fc7b4, trim: 0x166b60, accent: 0xfff6c9,
    ears: 'fin', eyes: 'two', pattern: 'stripes', build: 'normal', speed: 1.0, power: 1.02,
  },

  {
    id: 'pingouin', name: 'Pingo', face: '🐧',
    body: 0x33415e, trim: 0x1a2235, accent: 0xffb03a,
    ears: 'beak', eyes: 'two', pattern: 'belly', build: 'normal', speed: 0.98, power: 1.02, at: 65,
  },
  {
    id: 'abeille', name: 'Bzz', face: '🐝',
    body: 0xffd23f, trim: 0x4a3410, accent: 0xffffff,
    ears: 'bee', eyes: 'big', pattern: 'stripes', build: 'slim', speed: 1.06, power: 0.94, at: 175,
  },
  {
    id: 'lion', name: 'Rrroar', face: '🦁',
    body: 0xffb558, trim: 0x8a5316, accent: 0xd9802b,
    ears: 'mane', eyes: 'two', pattern: 'none', build: 'big', speed: 0.96, power: 1.06, at: 320,
  },
  {
    id: 'fantome', name: 'Bouh', face: '👻',
    body: 0xeaf0ff, trim: 0x8e9cc2, accent: 0xffffff,
    ears: 'none', eyes: 'big', pattern: 'none', build: 'slim', speed: 1.04, power: 0.96, at: 540,
  },
  {
    id: 'yeti', name: 'Flocon', face: '🧊',
    body: 0xdff2ff, trim: 0x6f9ec2, accent: 0xffffff,
    ears: 'fur', eyes: 'two', pattern: 'spots', build: 'big', speed: 0.96, power: 1.06, at: 830,
  },
  {
    id: 'alien', name: 'Zorg', face: '👽',
    body: 0x7fe08a, trim: 0x2f7a46, accent: 0xc9ffd6,
    ears: 'stalks', eyes: 'three', pattern: 'none', build: 'slim', speed: 1.02, power: 1.0, at: 1160,
  },
];

export function characterById(id: string): Character {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

/**
 * Fill one side: the chosen characters first, then whoever is still free.
 * With big teams the roster runs out, so it starts over rather than refusing.
 */
export function makeLineup(leads: Character[], n: number, used: Set<string>): TeamLineup {
  const out: Character[] = [];
  const take = (c: Character) => { out.push(c); used.add(c.id); };
  for (const c of leads) if (out.length < n) take(c);
  let k = 0;
  while (out.length < n) {
    const free = CHARACTERS.filter((c) => !used.has(c.id));
    take(free.length ? free[k % free.length] : CHARACTERS[(out.length + k) % CHARACTERS.length]);
    k++;
  }
  const free = CHARACTERS.filter((c) => !used.has(c.id));
  const gk = free.length ? free[0] : CHARACTERS[(n + used.size) % CHARACTERS.length];
  used.add(gk.id);
  return { out, gk };
}
