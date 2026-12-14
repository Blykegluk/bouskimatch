// Checks lot F without a browser: the three challenges advance, pay and are
// replaced, and the ten trophies are earned exactly once.
// Run with `node tools/lot-f.ts` (Node strips the types).

// A tiny stand-in for the browser's localStorage, so the real files can run
// here untouched.
const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => store.clear(),
};

const { ACTIVE, QUESTS, active, creditMatch, reset: resetQuests } = await import('../src/quests.ts');
const { TROPHIES, earnedCount, newlyEarned } = await import('../src/trophies.ts');
const { finishMatch, load, newTally, reset: resetProgress, totals } = await import('../src/progress.ts');
const { CELEBS, ITEMS, PITCH_ITEMS, UNLOCKS, owned } = await import('../src/collection.ts');

let bad = 0;
function ok(name: string, cond: boolean, extra = ''): void {
  console.log(`${cond ? 'OK  ' : 'RATE'} ${name}${extra ? '  —  ' + extra : ''}`);
  if (!cond) bad++;
}

function wipe(): void {
  store.clear();
  resetProgress();
  resetQuests();
}

// ----------------------------------------------------------------- défis
wipe();
ok('trois défis au départ', active().length === ACTIVE, `${active().length}`);
ok('aucun défi en double', new Set(active().map((a) => a.quest.id)).size === ACTIVE);
ok('récompenses entre 15 et 30', QUESTS.every((q) => q.reward >= 15 && q.reward <= 30));

// "Joue 3 matchs" is the one challenge every match advances: three matches
// must finish it, pay it, and leave three challenges on the list. The list is
// seeded by hand here, because which three are drawn is random.
wipe();
localStorage.setItem('bm-quests', JSON.stringify([
  { id: 'matchs3', n: 0 }, { id: 'buts5', n: 0 }, { id: 'tacles3', n: 0 },
]));
let paid = 0;
let rounds = 0;
let seen = false;
for (let i = 0; i < 4 && !seen; i++) {
  const before = active().map((a) => a.quest.id);
  const r = finishMatch(newTally('normal', 2));
  rounds++;
  for (const q of r.quests) paid += q.reward;
  if (r.quests.length > 0) {
    seen = true;
    ok('un défi fini paie des ballons', paid > 0, `+${paid} ⚽`);
    ok('la liste reste à trois', active().length === ACTIVE);
    ok('le défi fini quitte la liste',
      !active().some((a) => r.quests.some((q) => q.quest.id === a.quest.id)),
      before.join(', '));
  }
}
ok('un défi se termine en quelques matchs', seen, `${rounds} matchs`);

// A challenge never goes backwards, even after a lost match.
wipe();
localStorage.setItem('bm-quests', JSON.stringify([{ id: 'matchs3', n: 0 }]));
finishMatch(newTally('normal', 2));
const afterOne = active().find((a) => a.quest.id === 'matchs3')?.done ?? 0;
const lost = newTally('normal', 2);
lost.result = 'lose';
finishMatch(lost);
const afterTwo = active().find((a) => a.quest.id === 'matchs3')?.done ?? 0;
ok('un match perdu fait quand même avancer', afterTwo >= afterOne, `${afterOne} → ${afterTwo}`);

// ---------------------------------------------------------------- trophées
wipe();
ok('aucun trophée au départ', earnedCount(totals(load())) === 0);
const scorer = newTally('champion', 4);
scorer.result = 'win';
scorer.goals = 3;
scorer.cannonGoals = 10;
scorer.bananaGoals = 3;
scorer.saves = 25;
scorer.tackles = 30;
scorer.conceded = 0;
const first = finishMatch(scorer);
const names = first.trophies.map((t) => t.name).join(', ');
ok('un gros match donne plusieurs trophées', first.trophies.length >= 6, names);
ok('les trophées ne sont annoncés qu’une fois', newlyEarned(totals(load())).length === 0);
const again = finishMatch(newTally('easy', 2));
ok('rien à annoncer au match suivant', again.trophies.length === 0);
ok('un trophée gagné reste gagné', earnedCount(totals(load())) >= 6);
ok('les dix trophées ont un but atteignable', TROPHIES.every((t) => t.need >= 1 && t.need <= 30));

// -------------------------------------------------- célébrations et stades
ok('six célébrations', CELEBS.length === 6);
ok('une célébration dès le premier match', CELEBS.filter((c) => c.at === 0).length === 1);
ok('sept stades, quatre offerts', PITCH_ITEMS.length === 7 && PITCH_ITEMS.filter((p) => p.at === 0).length === 4);
ok('les paliers montent sans trou', UNLOCKS.every((u, i) => i === 0 || u.at >= UNLOCKS[i - 1].at));
ok('rien de gagné n’est gratuit par erreur', !owned(CELEBS[5], 0) && owned(CELEBS[0], 0));
console.log(`\n${ITEMS.length} cases dans l'album, ${TROPHIES.length} trophées, ${QUESTS.length} défis possibles.`);

console.log(bad === 0 ? '\nTout est bon.' : `\n${bad} problème(s).`);
process.exit(bad === 0 ? 0 : 1);
