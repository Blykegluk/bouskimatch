// Checks each of the four earned powers really does what it promises.
// Run with `node tools/powers.ts`.
import {
  BALL_R, DEFAULT_LOADOUT, F, NO_INPUT, STEP, createState, step,
  type GameState, type Loadout, type TeamLineup,
} from '../src/sim.ts';

const CH = { id: 'tigrou', speed: 1, power: 1 };
const lineup: TeamLineup = { out: [CH, CH], gk: CH };

function match(powers: Partial<Loadout>): GameState {
  const s = createState('normal', lineup, lineup, 7, 'solo', { ...DEFAULT_LOADOUT, ...powers });
  s.seats = [];
  s.controlled = [];
  s.phase = 'play';
  s.phaseT = 0;
  return s;
}

/** Runs the match on, with one player pressing the power button once. */
function fire(s: GameState, idx: number, frames: number): void {
  s.teams[s.players[idx].team].meter = 1;
  s.players[idx].prevSpecial = false;
  for (let f = 0; f < frames; f++) {
    const inputs = s.players.map(() => ({ ...NO_INPUT }));
    inputs[idx] = { ...NO_INPUT, special: f < 2 };
    // Only the one player is driven from here; the rest keep their AI.
    s.seats = [{ team: s.players[idx].team, idx }];
    s.controlled = [idx];
    step(s, [inputs[idx]], STEP);
  }
}

let bad = 0;
const check = (name: string, ok: boolean, detail: string): void => {
  if (!ok) bad++;
  console.log(`${ok ? 'OK  ' : 'RATE'} ${name} : ${detail}`);
};

// --- the banana bends
{
  const s = match({ shot: 'banana' });
  const p = s.players[0];
  p.x = 700; p.y = 400; p.fx = 1; p.fy = 0;
  s.ball.owner = 0;
  const y0 = s.ball.y;
  fire(s, 0, 24);
  const bend = Math.abs(s.ball.y - y0);
  const far = s.ball.x - 700;
  check('tir banane', bend > 25 && far > 180, `${bend.toFixed(0)} px de courbe sur ${far.toFixed(0)} px`);
}

// --- the magnet pulls a loose ball in
{
  const s = match({ run: 'magnet' });
  const p = s.players[0];
  p.x = 500; p.y = 400;
  s.ball.owner = -1;
  s.ball.x = 800; s.ball.y = 400; s.ball.vx = 0; s.ball.vy = 0;
  const before = Math.hypot(s.ball.x - p.x, s.ball.y - p.y);
  fire(s, 0, 30);
  const after = Math.hypot(s.ball.x - p.x, s.ball.y - p.y);
  check('aimant', after < before - 60, `${before.toFixed(0)} px avant, ${after.toFixed(0)} px apres`);
}

// --- the tornado spins the players around and frees the ball
{
  const s = match({ tackle: 'tornado' });
  const me = s.players[0];
  const foe = s.players[3];
  me.x = 600; me.y = 400;
  foe.x = 700; foe.y = 420;
  s.ball.owner = 3;
  fire(s, 0, 4);
  check('tornade', foe.stunT > 0 && s.ball.owner !== 3,
    `adversaire sonne ${foe.stunT.toFixed(2)} s, ballon rendu : ${s.ball.owner !== 3}`);
}

// --- the ice wall sends the ball back
{
  const s = match({ guard: 'icewall' });
  const me = s.players[0];
  const foe = s.players[3];
  // The wall is for a raid on our goal: an opponent on the ball, close to it.
  me.x = 700; me.y = 400;
  foe.x = 380; foe.y = 400;
  s.ball.owner = 3;
  fire(s, 0, 2);
  const wall = s.walls[0];
  // The raider shoots at the goal: a loose ball flying at the wall.
  s.ball.owner = -1;
  s.ball.x = (wall?.x ?? 0) + 60; s.ball.y = wall?.y ?? 400;
  s.ball.vx = -900; s.ball.vy = 0;
  let sentBack = 0;
  // Only until someone picks it up again: a wall sends it back, no more.
  for (let f = 0; f < 8 && s.ball.owner < 0; f++) {
    step(s, [], STEP);
    sentBack = Math.max(sentBack, s.ball.vx);
    if (process.env.TRACE) console.log(f, s.ball.x.toFixed(0), s.ball.vx.toFixed(0), 'owner', s.ball.owner);
  }
  check('mur de glace', !!wall && sentBack > 300 && s.ball.x > wall.x,
    `mur a x=${wall?.x.toFixed(0)}, ballon renvoye a ${sentBack.toFixed(0)} px/s`);
}

console.log(bad === 0 ? '\nTout fonctionne.' : `\n${bad} pouvoir(s) a revoir.`);
process.exit(bad === 0 ? 0 : 1);
