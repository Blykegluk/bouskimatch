// The ten trophies (docs/PROGRESSION.md §3). They are kept for show: a
// trophy pays nothing and changes nothing in a match, it is there to be
// collected and looked at in the album.
//
// Each one reads the running totals kept in progress.ts, so a trophy is never
// lost — once earned it stays earned, whatever happens next.

/**
 * Everything a trophy may look at. progress.ts builds it with totals(); it is
 * declared here so the two files do not have to import each other.
 */
export interface Totals {
  level: number;
  matches: number;
  wins: number;
  goals: number;
  cannonGoals: number;
  bananaGoals: number;
  saves: number;
  tackles: number;
  cleanSheets: number;
  championWins: number;
  /** Most goals scored in a single match. */
  bestGoals: number;
  abilities: number;
}

export interface Trophy {
  id: string;
  icon: string;
  name: string;
  /** What it takes, in words a child can read. */
  hint: string;
  need: number;
  /** How far along it is, from the running totals. */
  value: (p: Totals) => number;
}

const t = (
  id: string, icon: string, name: string, hint: string, need: number,
  value: (p: Totals) => number,
): Trophy => ({ id, icon, name, hint, need, value });

export const TROPHIES: Trophy[] = [
  t('premier', '🥇', 'Premier but', 'Marquer un but', 1, (p) => p.goals),
  t('artilleur', '💣', 'Artilleur', '10 buts au boulet de canon', 10, (p) => p.cannonGoals),
  t('banane', '🍌', 'Roi de la banane', '3 buts en tir banane', 3, (p) => p.bananaGoals),
  t('mur', '🧤', 'Mur infranchissable', '25 arrêts de ton gardien', 25, (p) => p.saves),
  t('tacleur', '🥾', 'Tacleur', '30 tacles réussis', 30, (p) => p.tackles),
  t('triple', '✨', 'Triplé', '3 buts dans le même match', 3, (p) => p.bestGoals),
  t('blanc', '🛡️', 'Cage inviolée', 'Gagner sans encaisser de but', 1, (p) => p.cleanSheets),
  t('champion', '🔥', 'Champion', '5 victoires en Champion', 5, (p) => p.championWins),
  t('habitue', '🏟️', 'Habitué', '25 matchs joués', 25, (p) => p.matches),
  t('veteran', '👑', 'Vétéran', 'Atteindre le niveau 15', 15, (p) => p.level),
];

export function trophyById(id: string): Trophy | undefined {
  return TROPHIES.find((x) => x.id === id);
}

export function earned(tr: Trophy, p: Totals): boolean {
  return tr.value(p) >= tr.need;
}

export function earnedCount(p: Totals): number {
  return TROPHIES.filter((tr) => earned(tr, p)).length;
}

const KEY = 'bm-trophies';

function readSeen(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return new Set();
    const list = JSON.parse(raw) as string[];
    return new Set(Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function writeSeen(ids: Set<string>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids]));
  } catch {
    // Private browsing: the end screen still announces them this session.
  }
}

/**
 * The trophies earned by the match that has just finished, so the end screen
 * can announce them once and only once.
 */
export function newlyEarned(p: Totals): Trophy[] {
  const seen = readSeen();
  const fresh = TROPHIES.filter((tr) => earned(tr, p) && !seen.has(tr.id));
  if (fresh.length > 0) {
    for (const tr of fresh) seen.add(tr.id);
    writeSeen(seen);
  }
  return fresh;
}

/**
 * Marks everything already earned as announced. Used after a save code is
 * taken in: the trophies came with it, they are not news.
 */
export function markAllSeen(p: Totals): void {
  const seen = readSeen();
  for (const tr of TROPHIES) if (earned(tr, p)) seen.add(tr.id);
  writeSeen(seen);
}

/** Used by the tools and by a future "start over" button. */
export function reset(): void {
  writeSeen(new Set());
}
