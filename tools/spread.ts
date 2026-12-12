// Positioning harness: plays whole computer-only matches and prints how much
// of a crowd the teams make around the ball. Run with `node tools/spread.ts 4`.
import { MATCH_TIME, NO_INPUT, STEP, createState, step, type GameState, type TeamLineup } from '../src/sim.ts';

const CH = { id: 'tigrou', speed: 1, power: 1 };
const SIZE = Number(process.argv[2] ?? 4);
const lineup: TeamLineup = { out: Array.from({ length: SIZE }, () => CH), gk: CH };

let samples = 0;
let crowd = 0;
let mates = 0;
for (let seed = 1; seed <= 12; seed++) {
  const s: GameState = createState('normal', lineup, lineup, seed * 977);
  s.seats = [];
  s.controlled = [];
  let t = 0;
  while (s.clock > 0 && t < MATCH_TIME / STEP) {
    step(s, [], STEP);
    t++;
    if (t % 30) continue;
    samples++;
    for (const p of s.players) {
      if (p.keeper) continue;
      if (Math.hypot(p.x - s.ball.x, p.y - s.ball.y) < 220) crowd++;
      let near = Infinity;
      for (const q of s.players) {
        if (q === p || q.team !== p.team || q.keeper) continue;
        near = Math.min(near, Math.hypot(p.x - q.x, p.y - q.y));
      }
      if (near < Infinity) mates += near;
    }
  }
}
const n = samples * SIZE * 2;
console.log(`${SIZE} contre ${SIZE} : ${(crowd / samples).toFixed(2)} joueurs serres autour du ballon`
  + ` | voisin le plus proche ${(mates / n).toFixed(0)} px`);
