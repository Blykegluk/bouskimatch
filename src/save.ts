// The save code (lot G of docs/PROGRESSION.md): a short string that carries a
// whole collection to another device, with no account and no server.
//
// What it holds: the golden balls, the running totals the trophies read, what
// is worn (outfit, ball, character, celebration, pitch), the four chosen
// powers, and where the three challenges are. Nothing else: trophies are
// worked out again from the totals, so they come along on their own.
//
// Rules that shape the format:
//  - a child types or pastes it, so no lowercase and no letters that look
//    alike (Crockford's alphabet: no I, L, O, U);
//  - a wrong code must be refused, never half-applied: everything is read and
//    checked first, and only then written down.

import {
  BALLS, CELEBS, CHARS, KITS, PITCH_ITEMS, POWERS, chosenCeleb, chosenChar, chosenLoadout,
  chosenPitch, equip, equippedBall, equippedKit, owned,
} from './collection.ts';
import { load as loadProgress, save as saveProgress, totals, type Progress } from './progress.ts';
import { QUESTS, restore as restoreQuests, snapshot as questSnapshot } from './quests.ts';
import { markAllSeen } from './trophies.ts';
import type { AbilitySlot } from './sim.ts';

const VERSION = 1;
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** The four slots, always in this order, so both ends agree. */
const SLOTS: AbilitySlot[] = ['shot', 'tackle', 'guard', 'run'];

// --------------------------------------------------------------- numbers

function putVarint(out: number[], v: number): void {
  let n = Math.max(0, Math.floor(v));
  while (n >= 128) {
    out.push((n & 127) | 128);
    n = Math.floor(n / 128);
  }
  out.push(n);
}

function readVarint(bytes: number[], at: { i: number }): number {
  let n = 0;
  let mul = 1;
  for (let k = 0; k < 5; k++) {
    const b = bytes[at.i++];
    if (b === undefined) throw new Error('short');
    n += (b & 127) * mul;
    if ((b & 128) === 0) return n;
    mul *= 128;
  }
  throw new Error('long');
}

function checksum(bytes: number[]): number {
  let sum = 7;
  for (const b of bytes) sum = (sum * 31 + b) % 251;
  return sum;
}

// ---------------------------------------------------------------- base32

function toBase32(bytes: number[]): string {
  let out = '';
  let bits = 0;
  let acc = 0;
  for (const b of bytes) {
    acc = acc * 256 + b;
    bits += 8;
    // What is taken out is also taken off the accumulator, so it never grows
    // past five bits — bitwise maths would give up long before the end.
    while (bits >= 5) {
      bits -= 5;
      const v = Math.floor(acc / 2 ** bits);
      out += ALPHABET[v];
      acc -= v * 2 ** bits;
    }
  }
  if (bits > 0) out += ALPHABET[acc * 2 ** (5 - bits)];
  return out;
}

function fromBase32(text: string): number[] {
  // Dashes, spaces and the letters that look like digits are forgiven: a
  // child copying by hand will write O for 0 and I for 1 sooner or later.
  const clean = text.toUpperCase().replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
  const bytes: number[] = [];
  let bits = 0;
  let acc = 0;
  for (const ch of clean) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) throw new Error('char');
    acc = acc * 32 + v;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      const byte = Math.floor(acc / 2 ** bits);
      bytes.push(byte);
      acc -= byte * 2 ** bits;
    }
  }
  return bytes;
}

/** Groups of four, so it can be read out loud and typed without losing one. */
export function pretty(code: string): string {
  return (code.match(/.{1,4}/g) ?? []).join('-');
}

// ------------------------------------------------------------- the code

function indexOfId(list: { id: string }[], id: string): number {
  const i = list.findIndex((x) => x.id === id);
  return i < 0 ? 0 : i;
}

/** The code for this device's collection, as it stands right now. */
export function makeCode(): string {
  const p = loadProgress();
  const body: number[] = [];
  putVarint(body, VERSION);
  putVarint(body, p.balls);
  for (const v of [
    p.matches, p.wins, p.goals, p.conceded, p.cannonGoals, p.bananaGoals,
    p.saves, p.tackles, p.cleanSheets, p.championWins, p.bestGoals, p.abilities,
  ]) putVarint(body, v);

  putVarint(body, indexOfId(KITS, equippedKit(p.balls).id));
  putVarint(body, indexOfId(BALLS, equippedBall(p.balls).id));
  putVarint(body, indexOfId(CHARS, chosenChar(p.balls).id));
  putVarint(body, indexOfId(CELEBS, chosenCeleb(p.balls).id));
  putVarint(body, indexOfId(PITCH_ITEMS, chosenPitch(p.balls).id));
  // One number for the four slots: a bit each, 0 for the starting power.
  const loadout = chosenLoadout(p.balls);
  let powers = 0;
  SLOTS.forEach((slot, i) => {
    const starting = POWERS.find((q) => q.slot === slot && q.at === 0);
    if (loadout[slot] !== starting?.id) powers += 1 << i;
  });
  putVarint(body, powers);

  const quests = questSnapshot();
  putVarint(body, quests.length);
  for (const q of quests) {
    putVarint(body, Math.max(0, QUESTS.findIndex((x) => x.id === q.id)));
    putVarint(body, q.n);
  }
  body.push(checksum(body));
  return toBase32(body);
}

export type SaveError = 'empty' | 'unreadable' | 'version';

export interface SaveRead {
  progress: Progress;
  kit: number;
  ball: number;
  char: number;
  celeb: number;
  pitch: number;
  powers: number;
  quests: { id: string; n: number }[];
}

/** Reads a code without changing anything. Throws nothing: it reports. */
export function readCode(text: string): { ok: true; data: SaveRead } | { ok: false; why: SaveError } {
  if (!text.trim()) return { ok: false, why: 'empty' };
  let bytes: number[];
  try {
    bytes = fromBase32(text);
  } catch {
    return { ok: false, why: 'unreadable' };
  }
  if (bytes.length < 6) return { ok: false, why: 'unreadable' };
  const sum = bytes.pop()!;
  if (sum !== checksum(bytes)) return { ok: false, why: 'unreadable' };
  const at = { i: 0 };
  try {
    const version = readVarint(bytes, at);
    if (version !== VERSION) return { ok: false, why: 'version' };
    const balls = readVarint(bytes, at);
    const [
      matches, wins, goals, conceded, cannonGoals, bananaGoals,
      saves, tackles, cleanSheets, championWins, bestGoals, abilities,
    ] = Array.from({ length: 12 }, () => readVarint(bytes, at));
    const kit = readVarint(bytes, at);
    const ball = readVarint(bytes, at);
    const char = readVarint(bytes, at);
    const celeb = readVarint(bytes, at);
    const pitch = readVarint(bytes, at);
    const powers = readVarint(bytes, at);
    const quests: { id: string; n: number }[] = [];
    const n = Math.min(8, readVarint(bytes, at));
    for (let i = 0; i < n; i++) {
      const qi = readVarint(bytes, at);
      const count = readVarint(bytes, at);
      const quest = QUESTS[qi];
      if (quest) quests.push({ id: quest.id, n: count });
    }
    return {
      ok: true,
      data: {
        progress: {
          v: 2, balls, matches, wins, goals, conceded, cannonGoals, bananaGoals,
          saves, tackles, cleanSheets, championWins, bestGoals, abilities, lastDay: '',
        },
        kit, ball, char, celeb, pitch, powers, quests,
      },
    };
  } catch {
    return { ok: false, why: 'unreadable' };
  }
}

/**
 * Takes a code in: the collection it carries replaces this device's one.
 * Nothing is written until the whole code has been read and checked.
 */
export function applyCode(text: string): { ok: true; balls: number } | { ok: false; why: SaveError } {
  const read = readCode(text);
  if (!read.ok) return read;
  const d = read.data;
  saveProgress(d.progress);
  const balls = d.progress.balls;

  // Only put back what the code's own collection has earned, so a hand-typed
  // number can never dress a child in something they have not got.
  const wear = (item: { at: number } | undefined): void => {
    if (item && owned(item as never, balls)) equip(item as never);
  };
  wear(KITS[d.kit]);
  wear(BALLS[d.ball]);
  wear(CHARS[d.char]);
  wear(CELEBS[d.celeb]);
  wear(PITCH_ITEMS[d.pitch]);
  SLOTS.forEach((slot, i) => {
    const want = POWERS.find((q) => q.slot === slot && q.at > 0);
    const starting = POWERS.find((q) => q.slot === slot && q.at === 0);
    const earnedOne = (d.powers & (1 << i)) !== 0;
    const pick = earnedOne && want && owned(want, balls) ? want : starting;
    if (pick) equip(pick);
  });
  restoreQuests(d.quests);
  // The trophies that come with the code are not news: they are not announced
  // again at the end of the next match.
  markAllSeen(totals(d.progress));
  return { ok: true, balls };
}

/** The sharing link, so the code can simply be sent to the other device. */
export function shareLink(code: string): string {
  const url = new URL(location.href);
  url.search = `?s=${code}`;
  url.hash = '';
  return url.toString();
}

/** The code found in the address, when a link has been opened. */
export function codeFromUrl(): string {
  return new URLSearchParams(location.search).get('s') ?? '';
}
