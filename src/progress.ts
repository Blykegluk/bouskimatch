// Progression: golden balls earned every match, and levels.
// Rules (docs/PROGRESSION.md): nothing is ever lost, every match pays, and
// none of it makes a player stronger against a friend.
//
// The match rules (sim.ts) never read this file: the host stays the only
// judge of a match. This is only what the device remembers about its owner.

import { creditMatch, type QuestDone } from './quests.ts';
import { newlyEarned, type Totals, type Trophy } from './trophies.ts';
import type { Difficulty } from './sim.ts';

const KEY = 'bm-progress';

export const BALLS_PER_LEVEL = 60;
export const MAX_LEVEL = 30;

export interface Progress {
  v: 2;
  balls: number;
  matches: number;
  wins: number;
  goals: number;
  /** Running totals, used by the trophies (trophies.ts). */
  conceded: number;
  cannonGoals: number;
  bananaGoals: number;
  saves: number;
  tackles: number;
  cleanSheets: number;
  championWins: number;
  /** Most goals scored in a single match. */
  bestGoals: number;
  abilities: number;
  /** Local date of the last match played, for the once-a-day bonus. */
  lastDay: string;
}

function empty(): Progress {
  return {
    v: 2, balls: 0, matches: 0, wins: 0, goals: 0, conceded: 0, cannonGoals: 0,
    bananaGoals: 0, saves: 0, tackles: 0, cleanSheets: 0, championWins: 0,
    bestGoals: 0, abilities: 0, lastDay: '',
  };
}

/** Everything the trophies look at, in one plain object. */
export function totals(p: Progress): Totals {
  return {
    level: levelFor(p.balls),
    matches: p.matches,
    wins: p.wins,
    goals: p.goals,
    cannonGoals: p.cannonGoals,
    bananaGoals: p.bananaGoals,
    saves: p.saves,
    tackles: p.tackles,
    cleanSheets: p.cleanSheets,
    championWins: p.championWins,
    bestGoals: p.bestGoals,
    abilities: p.abilities,
  };
}

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function levelFor(balls: number): number {
  return Math.min(MAX_LEVEL, 1 + Math.floor(balls / BALLS_PER_LEVEL));
}

/** How far along the current level, 0..1 (full once the last level is reached). */
export function levelRatio(balls: number): number {
  if (levelFor(balls) >= MAX_LEVEL) return 1;
  return (balls % BALLS_PER_LEVEL) / BALLS_PER_LEVEL;
}

export function ballsToNext(balls: number): number {
  if (levelFor(balls) >= MAX_LEVEL) return 0;
  return BALLS_PER_LEVEL - (balls % BALLS_PER_LEVEL);
}

export function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const p = JSON.parse(raw) as Partial<Progress>;
    // Anything missing or odd falls back to a sane value: a child's collection
    // must survive a format change, never be wiped by it.
    const n = (v: unknown): number => Math.max(0, Math.floor(Number(v) || 0));
    return {
      v: 2,
      balls: n(p.balls),
      matches: n(p.matches),
      wins: n(p.wins),
      goals: n(p.goals),
      // A save written by lot A or B has none of these: they simply start at
      // zero, and the collection is never wiped by a format change.
      conceded: n(p.conceded),
      cannonGoals: n(p.cannonGoals),
      bananaGoals: n(p.bananaGoals),
      saves: n(p.saves),
      tackles: n(p.tackles),
      cleanSheets: n(p.cleanSheets),
      championWins: n(p.championWins),
      bestGoals: n(p.bestGoals),
      abilities: n(p.abilities),
      lastDay: typeof p.lastDay === 'string' ? p.lastDay : '',
    };
  } catch {
    return empty();
  }
}

export function save(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Private browsing or no room: the level still shows for this session.
  }
}

// ------------------------------------------------------------------ a match

export interface MatchTally {
  result: 'win' | 'draw' | 'lose';
  /** Goals scored by the player's own team. */
  goals: number;
  /** Goals let in by the player's own team. */
  conceded: number;
  /** Of the goals scored, the ones blasted in with the cannon. */
  cannonGoals: number;
  /** And the ones bent in with the banana shot. */
  bananaGoals: number;
  /** Saves made by the player's own keeper. */
  saves: number;
  /** Opponents knocked over by the player's own side. */
  tackles: number;
  /** Powers used by the player's own side. */
  abilities: number;
  difficulty: Difficulty;
  /** Players a side, so a challenge can ask for a 4 against 4. */
  size: number;
}

/** A blank tally, so a match only has to fill in what happens. */
export function newTally(difficulty: Difficulty, size: number): MatchTally {
  return {
    result: 'draw', goals: 0, conceded: 0, cannonGoals: 0, bananaGoals: 0,
    saves: 0, tackles: 0, abilities: 0, difficulty, size,
  };
}

export interface RewardLine {
  icon: string;
  label: string;
  balls: number;
}

export interface Reward {
  lines: RewardLine[];
  /** Challenges finished by this match (quests.ts). */
  quests: QuestDone[];
  /** Trophies earned by this match (trophies.ts). */
  trophies: Trophy[];
  total: number;
  before: number;
  after: number;
  levelBefore: number;
  levelAfter: number;
  levelUp: boolean;
}

export const PAY = {
  played: 3,
  win: 5,
  draw: 3,
  goal: 2,
  cannonGoal: 1,
  save: 1,
  maxSaves: 3,
  firstOfDay: 5,
};

/** Works out what a match is worth. Never negative, never zero. */
export function rewardFor(t: MatchTally, p: Progress): Reward {
  const lines: RewardLine[] = [{ icon: '⚽', label: 'Partie jouée', balls: PAY.played }];
  if (t.result === 'win') lines.push({ icon: '🏆', label: 'Victoire !', balls: PAY.win });
  else if (t.result === 'draw') lines.push({ icon: '🤝', label: 'Égalité', balls: PAY.draw });
  if (t.goals > 0) {
    lines.push({ icon: '🥅', label: t.goals > 1 ? `${t.goals} buts` : '1 but', balls: t.goals * PAY.goal });
  }
  if (t.cannonGoals > 0) {
    lines.push({
      icon: '💣',
      label: t.cannonGoals > 1 ? `${t.cannonGoals} buts au canon` : 'But au canon',
      balls: t.cannonGoals * PAY.cannonGoal,
    });
  }
  // A busy keeper can make twenty saves in one match, which would dwarf
  // everything the child actually did, so this line is capped.
  const saves = Math.min(t.saves, PAY.maxSaves);
  if (saves > 0) {
    lines.push({
      icon: '🧤',
      label: saves > 1 ? `${saves} arrêts du gardien` : 'Arrêt du gardien',
      balls: saves * PAY.save,
    });
  }
  if (p.lastDay !== today()) {
    lines.push({ icon: '🌞', label: 'Première partie du jour', balls: PAY.firstOfDay });
  }
  const total = lines.reduce((n, l) => n + l.balls, 0);
  const before = p.balls;
  const after = before + total;
  return {
    lines, total, before, after, quests: [], trophies: [],
    levelBefore: levelFor(before),
    levelAfter: levelFor(after),
    levelUp: levelFor(after) > levelFor(before),
  };
}

/** Works out the reward, writes it down, and hands it back for the screen. */
export function finishMatch(t: MatchTally): Reward {
  const p = load();
  const r = rewardFor(t, p);
  // The challenges are credited here, because finishing one pays on the spot
  // and a new one has to take its place before the menu is seen again.
  r.quests = creditMatch(t);
  for (const q of r.quests) {
    r.lines.push({ icon: '🎯', label: `Défi : ${q.quest.short}`, balls: q.reward });
  }
  r.total = r.lines.reduce((n, l) => n + l.balls, 0);
  r.after = r.before + r.total;
  r.levelAfter = levelFor(r.after);
  r.levelUp = r.levelAfter > r.levelBefore;

  p.balls = r.after;
  p.matches += 1;
  if (t.result === 'win') p.wins += 1;
  p.goals += t.goals;
  p.conceded += t.conceded;
  p.cannonGoals += t.cannonGoals;
  p.bananaGoals += t.bananaGoals;
  p.saves += t.saves;
  p.tackles += t.tackles;
  p.abilities += t.abilities;
  if (t.result === 'win' && t.conceded === 0) p.cleanSheets += 1;
  if (t.result === 'win' && t.difficulty === 'champion') p.championWins += 1;
  p.bestGoals = Math.max(p.bestGoals, t.goals);
  p.lastDay = today();
  save(p);
  // Trophies are read from the totals that have just been written down.
  r.trophies = newlyEarned(totals(p));
  return r;
}

/** Used by the tests, and by a future "start over" button. */
export function reset(): void {
  save(empty());
}
