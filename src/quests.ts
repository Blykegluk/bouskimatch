// The three challenges shown in the menu (docs/PROGRESSION.md §5).
//
// Rules that shape this file:
//  - a challenge never expires and never resets: a child who plays on
//    Wednesday only must not miss anything;
//  - every challenge can be finished alone, against the computer;
//  - finishing one pays golden balls and a new one takes its place, so the
//    list is never empty and never the same for long.

import type { MatchTally } from './progress.ts';

export interface Quest {
  id: string;
  icon: string;
  label: string;
  /** The same thing in three or four words, for the end-of-match screen. */
  short: string;
  /** How many times the thing has to happen. */
  need: number;
  /** Golden balls paid when it is finished (15 to 30, see §5). */
  reward: number;
  /** What this match adds to the count. */
  count: (t: MatchTally) => number;
}

const q = (
  id: string, icon: string, label: string, short: string, need: number, reward: number,
  count: (t: MatchTally) => number,
): Quest => ({ id, icon, label, short, need, reward, count });

/**
 * The pool. Three of these are active at any time; finishing one draws
 * another that is not already on the list.
 */
export const QUESTS: Quest[] = [
  q('canon2', '💣', 'Marque 2 buts au boulet de canon', '2 buts au canon', 2, 20, (t) => t.cannonGoals),
  q('champion1', '🔥', 'Gagne un match en Champion', 'un match en Champion', 1, 30, (t) => (t.result === 'win' && t.difficulty === 'champion' ? 1 : 0)),
  q('tacles3', '🥾', 'Fais 3 tacles', '3 tacles', 3, 15, (t) => t.tackles),
  q('buts5', '🥅', 'Marque 5 buts', '5 buts', 5, 20, (t) => t.goals),
  q('wins2', '🏆', 'Gagne 2 matchs', '2 victoires', 2, 20, (t) => (t.result === 'win' ? 1 : 0)),
  q('arrets3', '🧤', 'Fais faire 3 arrêts à ton gardien', '3 arrêts du gardien', 3, 15, (t) => t.saves),
  q('clean1', '🛡️', 'Gagne un match sans encaisser de but', 'gagner sans encaisser', 1, 25, (t) => (t.result === 'win' && t.conceded === 0 ? 1 : 0)),
  q('matchs3', '⚽', 'Joue 3 matchs jusqu’au bout', '3 matchs joués', 3, 15, () => 1),
  q('pouvoirs5', '⚡', 'Utilise 5 fois ton pouvoir', '5 pouvoirs utilisés', 5, 15, (t) => t.abilities),
  q('double1', '✌️', 'Marque 2 buts dans le même match', '2 buts dans un match', 1, 20, (t) => (t.goals >= 2 ? 1 : 0)),
  q('quatre1', '👨‍👩‍👦', 'Gagne un match en 4 contre 4', 'gagner en 4 contre 4', 1, 25, (t) => (t.result === 'win' && t.size >= 4 ? 1 : 0)),
  q('normal2', '⚽', 'Gagne 2 matchs en Normal ou mieux', '2 victoires en Normal', 2, 20,
    (t) => (t.result === 'win' && t.difficulty !== 'easy' ? 1 : 0)),
];

export function questById(id: string): Quest | undefined {
  return QUESTS.find((x) => x.id === id);
}

export const ACTIVE = 3;
const KEY = 'bm-quests';

/** One of the three challenges on the list, and how far along it is. */
export interface Active {
  quest: Quest;
  done: number;
}

interface Stored {
  id: string;
  n: number;
}

function read(): Stored[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as Stored[];
    if (!Array.isArray(list)) return [];
    return list
      .filter((x) => x && typeof x.id === 'string' && questById(x.id))
      .map((x) => ({ id: x.id, n: Math.max(0, Math.floor(Number(x.n) || 0)) }));
  } catch {
    return [];
  }
}

function write(list: Stored[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Private browsing: the list lasts for this session only.
  }
}

/** Picks a challenge that is not already on the list. */
function draw(taken: Set<string>): Stored | undefined {
  const left = QUESTS.filter((x) => !taken.has(x.id));
  if (left.length === 0) return undefined;
  return { id: left[Math.floor(Math.random() * left.length)].id, n: 0 };
}

/**
 * Tops the list up to three and writes it down. `avoid` holds the challenges
 * just finished: drawing one again straight away would look like nothing
 * happened.
 */
function fill(list: Stored[], avoid: Iterable<string> = []): Stored[] {
  const taken = new Set([...list.map((x) => x.id), ...avoid]);
  while (list.length < ACTIVE) {
    const next = draw(taken);
    if (!next) break;
    taken.add(next.id);
    list.push(next);
  }
  write(list);
  return list;
}

/** The three challenges to show, in the order they were drawn. */
export function active(): Active[] {
  return fill(read()).map((x) => ({ quest: questById(x.id)!, done: Math.min(x.n, questById(x.id)!.need) }));
}

export interface QuestDone {
  quest: Quest;
  reward: number;
}

/**
 * Credits a finished match to the three challenges. Returns the ones that are
 * finished by it; those are replaced on the list straight away.
 */
export function creditMatch(t: MatchTally): QuestDone[] {
  const list = fill(read());
  const done: QuestDone[] = [];
  const kept: Stored[] = [];
  for (const row of list) {
    const quest = questById(row.id)!;
    const n = row.n + Math.max(0, Math.floor(quest.count(t)));
    if (n >= quest.need) done.push({ quest, reward: quest.reward });
    else kept.push({ id: row.id, n });
  }
  // The finished ones leave the list; new ones take their place at once, so
  // the menu always shows three — but never the one just finished.
  write(kept);
  fill(kept, done.map((d) => d.quest.id));
  return done;
}

/** The list as it stands, for the save code (save.ts). */
export function snapshot(): Stored[] {
  return fill(read());
}

/** Puts a list back, as it came out of a save code. */
export function restore(list: { id: string; n: number }[]): void {
  write(list.filter((x) => questById(x.id)).map((x) => ({ id: x.id, n: Math.max(0, Math.floor(x.n)) })));
  fill(read());
}

/** Used by the tools and by a future "start over" button. */
export function reset(): void {
  write([]);
}
