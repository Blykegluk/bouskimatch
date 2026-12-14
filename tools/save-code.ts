// Checks the save code (lot G) without a browser: a collection goes out as a
// code and comes back whole on another device, and a wrong code is refused
// rather than half-applied.
// Run with `node tools/save-code.ts` (Node strips the types).

const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => store.clear(),
};
// shareLink() reads the address of the page; here there is none.
(globalThis as Record<string, unknown>).location = { href: 'https://example.org/bouskimatch/', search: '' };

const { applyCode, makeCode, pretty, readCode, shareLink } = await import('../src/save.ts');
const { load, save } = await import('../src/progress.ts');
const { equip, equippedKit, equippedBall, chosenChar, chosenCeleb, chosenPitch, chosenLoadout,
  BALLS, CELEBS, CHARS, KITS, PITCH_ITEMS, POWERS } = await import('../src/collection.ts');
const { active, restore } = await import('../src/quests.ts');
const { TROPHIES, earnedCount, newlyEarned } = await import('../src/trophies.ts');
const { totals } = await import('../src/progress.ts');

let bad = 0;
function ok(name: string, cond: boolean, extra = ''): void {
  console.log(`${cond ? 'OK  ' : 'RATE'} ${name}${extra ? '  —  ' + extra : ''}`);
  if (!cond) bad++;
}

// ------------------------------------------------- a full collection goes out
store.clear();
save({
  v: 2, balls: 1320, matches: 46, wins: 29, goals: 88, conceded: 41, cannonGoals: 17,
  bananaGoals: 6, saves: 33, tackles: 52, cleanSheets: 4, championWins: 7, bestGoals: 5,
  abilities: 140, lastDay: '2026-12-14',
});
equip(KITS[12]);          // doré
equip(BALLS[8]);          // glaçon
equip(CHARS[11]);         // Zorg
equip(CELEBS[4]);         // feu d'artifice
equip(PITCH_ITEMS[6]);    // volcan
equip(POWERS.find((p) => p.id === 'tornado')!);
equip(POWERS.find((p) => p.id === 'magnet')!);
restore([{ id: 'buts5', n: 3 }, { id: 'tacles3', n: 1 }, { id: 'matchs3', n: 2 }]);

const code = makeCode();
console.log(`Code : ${pretty(code)}   (${code.length} caractères)`);
ok('le code tient en moins de 60 caractères', code.length <= 60, `${code.length}`);
ok('le code n’a que des lettres et des chiffres sûrs', /^[0-9A-HJKMNP-TV-Z]+$/.test(code));
ok('le lien de partage porte le code', shareLink(code).endsWith(`?s=${code}`));

// ------------------------------------------------ and comes back on a new one
store.clear();
ok('l’appareil neuf part de zéro', load().balls === 0);
const applied = applyCode(pretty(code));
ok('le code est accepté', applied.ok === true && applied.balls === 1320);
const back = load();
ok('les ballons d’or reviennent', back.balls === 1320, `${back.balls}`);
ok('les totaux reviennent',
  back.goals === 88 && back.saves === 33 && back.tackles === 52 && back.championWins === 7
  && back.bestGoals === 5 && back.abilities === 140);
ok('la tenue revient', equippedKit(back.balls).id === 'dore');
ok('le ballon revient', equippedBall(back.balls).id === 'glacon');
ok('le perso revient', chosenChar(back.balls).id === CHARS[11].id);
ok('la célébration revient', chosenCeleb(back.balls).id === 'fireworks');
ok('le stade revient', chosenPitch(back.balls).id === 'volcan');
const loadout = chosenLoadout(back.balls);
ok('les pouvoirs choisis reviennent',
  loadout.tackle === 'tornado' && loadout.run === 'magnet'
  && loadout.shot === 'cannon' && loadout.guard === 'keeper', JSON.stringify(loadout));
const quests = active();
ok('les défis reviennent où ils en étaient',
  quests.find((q) => q.quest.id === 'buts5')?.done === 3
  && quests.find((q) => q.quest.id === 'matchs3')?.done === 2,
  quests.map((q) => `${q.quest.id} ${q.done}/${q.quest.need}`).join(', '));
ok('les trophées suivent', earnedCount(totals(load())) === TROPHIES.length,
  `${earnedCount(totals(load()))}/${TROPHIES.length}`);
ok('et ne sont pas réannoncés', newlyEarned(totals(load())).length === 0);

// ------------------------------------------------------------- wrong codes
store.clear();
save({ ...load(), balls: 500 });
for (const [name, text] of [
  ['vide', ''],
  ['n’importe quoi', 'BONJOUR-LES-AMIS'],
  ['une lettre changée', pretty(code).replace(/[0-9]/, (d) => String((Number(d) + 3) % 10))],
  ['coupé en deux', code.slice(0, Math.floor(code.length / 2))],
] as [string, string][]) {
  const r = readCode(text);
  ok(`un code ${name} est refusé`, r.ok === false);
  const before = load().balls;
  applyCode(text);
  ok(`… et ne touche à rien`, load().balls === before, `${before} ⚽`);
}

// Letters a child confuses are forgiven, not refused.
const sloppy = pretty(code).toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l');
ok('O pour 0 et L pour 1 sont pardonnés', readCode(sloppy).ok === true);

console.log(bad === 0 ? '\nTout est bon.' : `\n${bad} problème(s).`);
process.exit(bad === 0 ? 0 : 1);
