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

import { CHARACTERS } from './characters.ts';
import { PITCHES } from './pitches.ts';
import { ABILITY_SLOT, DEFAULT_LOADOUT, type AbilityKind, type AbilitySlot, type Loadout } from './sim.ts';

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

/**
 * One of the eight powers. The four starting ones are there from the first
 * match; the four earned ones replace one of them, and are no stronger —
 * they just play differently (docs/PROGRESSION.md §4).
 */
export interface PowerItem {
  kind: 'power';
  id: AbilityKind;
  name: string;
  slot: AbilitySlot;
  at: number;
}

/** How a goal is celebrated. Drawn by code, like everything else. */
export type CelebStyle = 'confetti' | 'flip' | 'dance' | 'hearts' | 'fireworks' | 'knees';

export interface CelebItem {
  kind: 'celeb';
  id: CelebStyle;
  name: string;
  icon: string;
  at: number;
}

/** A pitch of pitches.ts, earned like the rest. */
export interface PitchItem {
  kind: 'pitch';
  id: string;
  name: string;
  icon: string;
  at: number;
}

export type Item = Kit | BallSkin | CharItem | PowerItem | CelebItem | PitchItem;

const celeb = (id: CelebStyle, name: string, icon: string, at: number): CelebItem =>
  ({ kind: 'celeb', id, name, icon, at });

/** Six ways to celebrate a goal (docs/PROGRESSION.md §3). */
export const CELEBS: CelebItem[] = [
  celeb('confetti', 'Confettis', '\u{1F38A}', 0),
  celeb('flip', 'Saut périlleux', '\u{1F938}', 190),
  celeb('dance', 'Danse', '\u{1F57A}', 430),
  celeb('hearts', 'Pluie de cœurs', '\u{1F495}', 760),
  celeb('fireworks', 'Feu d’artifice', '\u{1F386}', 1020),
  celeb('knees', 'Glissade sur les genoux', '\u{1F6F7}', 1300),
];

/** Built from pitches.ts, so a new pitch only goes in one file. */
export const PITCH_ITEMS: PitchItem[] = PITCHES.map((q) => ({
  kind: 'pitch', id: q.id, name: q.name, icon: q.icon, at: q.at,
}));

const power = (id: AbilityKind, name: string, at: number): PowerItem =>
  ({ kind: 'power', id, name, slot: ABILITY_SLOT[id], at });

/** Four pairs: the starting power first, then the one that replaces it. */
export const POWERS: PowerItem[] = [
  power('cannon', 'Boulet de canon', 0),
  power('banana', 'Tir banane', 950),
  power('tackle', 'Super tacle', 0),
  power('tornado', 'Tornade', 350),
  power('keeper', 'Gardien géant', 0),
  power('icewall', 'Mur de glace', 620),
  power('turbo', 'Turbo', 0),
  power('magnet', 'Aimant', 150),
];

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

export const ITEMS: Item[] = [...KITS, ...BALLS, ...CHARS, ...POWERS, ...CELEBS, ...PITCH_ITEMS];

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
/** One key per slot: 'bm-power-shot', 'bm-power-run'… */
const POWER_KEY = 'bm-power-';
const CELEB_KEY = 'bm-celeb';
const PITCH_KEY = 'bm-pitch';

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

export function powerById(id: string): PowerItem | undefined {
  return POWERS.find((q) => q.id === id);
}

/**
 * The four powers in use. A slot whose choice is not earned (another device,
 * a cleared collection) falls back to the starting power.
 */
export function chosenLoadout(balls: number): Loadout {
  const out: Loadout = { ...DEFAULT_LOADOUT };
  for (const slot of Object.keys(out) as AbilitySlot[]) {
    const p = powerById(read(POWER_KEY + slot));
    if (p && p.slot === slot && owned(p, balls)) {
      (out as Record<AbilitySlot, AbilityKind>)[slot] = p.id;
    }
  }
  return out;
}

/** The celebration played after one of the player's goals. */
export function chosenCeleb(balls: number): CelebItem {
  const c = CELEBS.find((q) => q.id === read(CELEB_KEY));
  return c && owned(c, balls) ? c : CELEBS[0];
}

/** The pitch chosen in the menu, kept here so the album can set it too. */
export function chosenPitch(balls: number): PitchItem {
  const q = PITCH_ITEMS.find((x) => x.id === read(PITCH_KEY));
  return q && owned(q, balls) ? q : PITCH_ITEMS[0];
}

export function equip(item: Item): void {
  if (item.kind === 'power') { write(POWER_KEY + item.slot, item.id); return; }
  if (item.kind === 'celeb') { write(CELEB_KEY, item.id); return; }
  if (item.kind === 'pitch') { write(PITCH_KEY, item.id); return; }
  write(item.kind === 'kit' ? KIT_KEY : item.kind === 'ball' ? BALL_KEY : CHAR_KEY, item.id);
}

export function equippedId(kind: Item['kind'], balls: number): string {
  if (kind === 'kit') return equippedKit(balls).id;
  if (kind === 'ball') return equippedBall(balls).id;
  if (kind === 'char') return chosenChar(balls).id;
  if (kind === 'celeb') return chosenCeleb(balls).id;
  if (kind === 'pitch') return chosenPitch(balls).id;
  return '';
}

/** True when this power is the one chosen for its situation. */
export function powerChosen(item: PowerItem, balls: number): boolean {
  return chosenLoadout(balls)[item.slot] === item.id;
}
