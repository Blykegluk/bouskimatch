// The collection: outfits and balls earned with golden balls (lot B of
// docs/PROGRESSION.md). Plain data, so adding more later needs no code.
//
// Two rules shape everything here:
//  - nothing unlocked makes a player stronger: an outfit only decorates the
//    shirt and a ball only changes how the ball looks;
//  - the two teams must still read at a glance, so an outfit never replaces
//    the team colour — it draws its pattern on top of it.

export type KitStyle =
  | 'classic' | 'stripes' | 'flames' | 'stars' | 'camo' | 'hoops'
  | 'sash' | 'bolt' | 'spots' | 'rainbow' | 'hearts' | 'checks' | 'gold';

import { CHARACTERS } from './characters';

export type BallStyle =
  | 'classic' | 'melon' | 'beach' | 'fire' | 'egg' | 'bowling' | 'star' | 'disco' | 'ice';

export interface Kit {
  kind: 'kit';
  id: string;
  name: string;
  style: KitStyle;
  /** Colour of the pattern drawn over the team shirt. */
  ink: number;
  /** A second colour, used by the patterns that need one. */
  ink2: number;
  /** Golden balls needed; 0 means it is there from the first match. */
  at: number;
}

export interface BallSkin {
  kind: 'ball';
  id: string;
  name: string;
  style: BallStyle;
  base: number;
  ink: number;
  at: number;
}

/** A character of the roster, earned like the rest (docs/PROGRESSION.md §3). */
export interface CharItem {
  kind: 'char';
  id: string;
  name: string;
  at: number;
}

export type Item = Kit | BallSkin | CharItem;

const kit = (id: string, name: string, style: KitStyle, ink: number, ink2: number, at: number): Kit =>
  ({ kind: 'kit', id, name, style, ink, ink2, at });
const ball = (id: string, name: string, style: BallStyle, base: number, ink: number, at: number): BallSkin =>
  ({ kind: 'ball', id, name, style, base, ink, at });

export const KITS: Kit[] = [
  kit('classique', 'Classique', 'classic', 0x000000, 0xffffff, 0),
  kit('rayures', 'Rayures', 'stripes', 0xffffff, 0x1b2a3a, 20),
  kit('flammes', 'Flammes', 'flames', 0xff7a1c, 0xffe14d, 55),
  kit('etoiles', 'Étoiles', 'stars', 0xffe14d, 0xffffff, 110),
  kit('camo', 'Camouflage', 'camo', 0x3f6b32, 0x8fa857, 185),
  kit('bandes', 'Cerclé', 'hoops', 0xffffff, 0x1b2a3a, 280),
  kit('echarpe', 'Écharpe', 'sash', 0xffffff, 0x58d6ff, 395),
  kit('eclair', 'Éclair', 'bolt', 0xffe14d, 0xffffff, 530),
  kit('pois', 'À pois', 'spots', 0xffffff, 0xff6b9d, 690),
  kit('arcenciel', 'Arc-en-ciel', 'rainbow', 0xffffff, 0xffffff, 880),
  kit('coeurs', 'Cœurs', 'hearts', 0xff5c8a, 0xffffff, 990),
  kit('damier', 'Damier', 'checks', 0xffffff, 0x1b2a3a, 1110),
  kit('dore', 'Doré', 'gold', 0xffd34d, 0xfff6c9, 1240),
];

export const BALLS: BallSkin[] = [
  ball('classique', 'Classique', 'classic', 0xffffff, 0x222222, 0),
  ball('melon', 'Melon', 'melon', 0x4fbf5a, 0x1d5c27, 35),
  ball('plage', 'Ballon de plage', 'beach', 0xffffff, 0xff4d4d, 80),
  ball('feu', 'Ballon de feu', 'fire', 0xff8a1c, 0xffe14d, 145),
  ball('oeuf', 'Œuf', 'egg', 0xfff2d6, 0xb07b3a, 230),
  ball('bowling', 'Boule de bowling', 'bowling', 0x2b2b38, 0xd9d9e6, 335),
  ball('etoile', 'Étoile filante', 'star', 0xffe14d, 0xff7a1c, 460),
  ball('disco', 'Boule disco', 'disco', 0xc9d4e6, 0x6f7f99, 605),
  ball('glacon', 'Glaçon', 'ice', 0xcdeeff, 0x3f8fc0, 780),
];

/** Built from the roster itself, so a new character only goes in one file. */
export const CHARS: CharItem[] = CHARACTERS.map((c) => ({
  kind: 'char', id: c.id, name: c.name, at: c.at ?? 0,
}));

export const ITEMS: Item[] = [...KITS, ...BALLS, ...CHARS];

/** Everything that can be earned, in the order it arrives. */
export const UNLOCKS: Item[] = ITEMS.filter((i) => i.at > 0).sort((a, b) => a.at - b.at);

export function charItemById(id: string): CharItem {
  return CHARS.find((c) => c.id === id) ?? CHARS[0];
}

/** The characters a child can actually pick in the menu. */
export function ownedChars(balls: number): CharItem[] {
  return CHARS.filter((c) => balls >= c.at);
}

export function kitById(id: string): Kit {
  return KITS.find((k) => k.id === id) ?? KITS[0];
}

export function ballById(id: string): BallSkin {
  return BALLS.find((b) => b.id === id) ?? BALLS[0];
}

export function owned(item: Item, balls: number): boolean {
  return balls >= item.at;
}

export function ownedCount(balls: number): number {
  return ITEMS.filter((i) => owned(i, balls)).length;
}

/** What arrives next, to show at the menu and on the end screen. */
export function nextUnlock(balls: number): Item | undefined {
  return UNLOCKS.find((i) => i.at > balls);
}

/** Everything crossed by a match, so the end screen can celebrate it. */
export function newlyUnlocked(before: number, after: number): Item[] {
  return UNLOCKS.filter((i) => i.at > before && i.at <= after);
}

// ------------------------------------------------------------- what is worn

const KIT_KEY = 'bm-kit';
const BALL_KEY = 'bm-ball';
const CHAR_KEY = 'bm-char';

function read(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function write(key: string, v: string): void {
  try {
    localStorage.setItem(key, v);
  } catch {
    // Private browsing: the choice lasts for this session only.
  }
}

/**
 * The outfit worn right now. A choice that is not earned (another device, a
 * cleared collection) quietly falls back to the plain shirt rather than
 * showing something the child has not got.
 */
export function equippedKit(balls: number): Kit {
  const k = kitById(read(KIT_KEY));
  return owned(k, balls) ? k : KITS[0];
}

export function equippedBall(balls: number): BallSkin {
  const b = ballById(read(BALL_KEY));
  return owned(b, balls) ? b : BALLS[0];
}

/** The character chosen in the menu, kept here so the album can set it too. */
export function chosenChar(balls: number): CharItem {
  const c = charItemById(read(CHAR_KEY));
  return owned(c, balls) ? c : CHARS[0];
}

export function equip(item: Item): void {
  write(item.kind === 'kit' ? KIT_KEY : item.kind === 'ball' ? BALL_KEY : CHAR_KEY, item.id);
}

export function equippedId(kind: Item['kind'], balls: number): string {
  if (kind === 'kit') return equippedKit(balls).id;
  if (kind === 'ball') return equippedBall(balls).id;
  return chosenChar(balls).id;
}
