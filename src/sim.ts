// Pure game simulation: no rendering, no browser APIs.
// The same step() runs on the host device in online play, so everything that
// decides the outcome of a match lives here and only here.

export const F = {
  w: 1280,
  h: 720,
  left: 80,
  right: 1200,
  top: 124,
  bottom: 672,
  goalTop: 300,
  goalBottom: 496,
  goalDepth: 46,
};

export const BALL_R = 11;
export const PLAYER_R = 26;
export const CHARGE_MAX = 0.6;
export const STEP = 1 / 60;
export const MATCH_TIME = 120;

const MAX_SPEED = 275;
const ACCEL = 2300;
const CHARGE_SLOWDOWN = 0.7;
const SLIDE_SPEED = 600;
const SLIDE_TIME = 0.3;
const SLIDE_CD = 0.9;
const KICK_MIN = 650;
const KICK_MAX = 1120;
const KICK_CD = 0.3;
const PASS_TAP = 0.17;
const BALL_DRAG = 0.9;
const BALL_MAX = 1700;
const NET_DRAG = 9;
const WALL_BOUNCE = 0.72;
const NET_BOUNCE = 0.12;
const POST_R = 7;
const KEEPER_SPEED = 205;
const GOAL_PAUSE = 2.6;
const KICKOFF_PAUSE = 1.1;
// How far outside the goal mouth a shot may point and still be bent on target.
const AIM_ASSIST_MARGIN = 200;

// Abilities.
const METER_RATE = 0.028;
const COMEBACK_BONUS = 0.45;
const TURBO_TIME = 3;
const TURBO_MULT = 1.8;
const GIANT_TIME = 4;
const GIANT_MULT = 2.4;
const SUPER_SLIDE_SPEED = 1000;
const SUPER_SLIDE_TIME = 0.5;
const CANNON_SPEED = 1500;
const MAGNET_TIME = 2;
const MAGNET_RANGE = 430;
const MAGNET_PULL = 2600;
const MAGNET_STEAL = 185;
const WALL_TIME = 3;
const WALL_HEIGHT = 300;
const WALL_AHEAD = 150;
const WALL_THICK = 14;
const TORNADO_RANGE = 300;
const TORNADO_SPIN = 440;
const BANANA_SPEED = 1240;
const BANANA_CURVE = 1750;
const STUN_TIME = 0.7;
const SUPER_STUN_TIME = 1.5;
const PICKUP_EVERY = 16;
const PICKUP_R = 20;

/**
 * The eight powers, in four pairs. Each pair fits one situation, and a child
 * picks one of the two in the album (lot E of docs/PROGRESSION.md): the second
 * is a different taste, never a stronger power.
 */
export type AbilityKind =
  | 'cannon' | 'banana'    // shooting
  | 'tackle' | 'tornado'   // taking the ball back
  | 'keeper' | 'icewall'   // defending the goal
  | 'turbo' | 'magnet';    // running without the ball

export type AbilitySlot = 'shot' | 'tackle' | 'guard' | 'run';

/** The power chosen for each of the four situations. */
export interface Loadout {
  shot: 'cannon' | 'banana';
  tackle: 'tackle' | 'tornado';
  guard: 'keeper' | 'icewall';
  run: 'turbo' | 'magnet';
}

export const DEFAULT_LOADOUT: Loadout = { shot: 'cannon', tackle: 'tackle', guard: 'keeper', run: 'turbo' };

/** The slot each power belongs to, so a saved choice can be checked. */
export const ABILITY_SLOT: Record<AbilityKind, AbilitySlot> = {
  cannon: 'shot', banana: 'shot',
  tackle: 'tackle', tornado: 'tackle',
  keeper: 'guard', icewall: 'guard',
  turbo: 'run', magnet: 'run',
};
export type Difficulty = 'easy' | 'normal' | 'champion';
/** solo: one child vs the computer. coop: two children, same team. versus: one against the other. */
export type MatchMode = 'solo' | 'coop' | 'versus';

/** One human player: which team they are on and which player they start on. */
export interface Seat {
  team: 0 | 1;
  idx: number;
}

/** Outfield players per side; each side also has a keeper. */
export type TeamSize = 1 | 2 | 4;
export const TEAM_SIZES: TeamSize[] = [1, 2, 4];

/**
 * Players are laid out team by team: team 0's outfielders, team 0's keeper,
 * then team 1's outfielders and keeper. So with `n` outfielders a side,
 * team 1 starts at index n + 1.
 */
export function firstOutfield(team: 0 | 1, n: number): number {
  return team === 0 ? 0 : n + 1;
}

export function seatsFor(mode: MatchMode, n = 2): Seat[] {
  if (mode === 'coop') return [{ team: 0, idx: 0 }, { team: 0, idx: Math.min(1, n - 1) }];
  if (mode === 'versus') return [{ team: 0, idx: 0 }, { team: 1, idx: n + 1 }];
  return [{ team: 0, idx: 0 }];
}

interface DiffCfg {
  speed: number;
  react: number;
  press: number;
  shootRange: number;
  error: number;
  meter: number;
  /** How much the computer aims away from the keeper: 0 shoots at them. */
  finish: number;
}

export const DIFFS: Record<Difficulty, DiffCfg> = {
  easy: { speed: 0.7, react: 0.44, press: 150, shootRange: 310, error: 0.34, meter: 0.5, finish: 0.1 },
  normal: { speed: 0.84, react: 0.26, press: 200, shootRange: 395, error: 0.17, meter: 0.85, finish: 0.42 },
  champion: { speed: 0.95, react: 0.13, press: 280, shootRange: 470, error: 0.07, meter: 1.15, finish: 0.72 },
};

export interface PlayerInput {
  mx: number;
  my: number;
  shoot: boolean;
  slide: boolean;
  special: boolean;
}

export const NO_INPUT: PlayerInput = { mx: 0, my: 0, shoot: false, slide: false, special: false };

export interface Player {
  team: 0 | 1;
  keeper: boolean;
  role: 'fwd' | 'def' | 'gk';
  charId: string;
  speedMul: number;
  powerMul: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
  /** Seconds the shot has been charged, -1 when not charging. */
  charge: number;
  slideT: number;
  slideCd: number;
  kickCd: number;
  stunT: number;
  turboT: number;
  giantT: number;
  /** Seconds left pulling the ball in. */
  magnetT: number;
  superSlide: boolean;
  prevShoot: boolean;
  prevSlide: boolean;
  prevSpecial: boolean;
  /** Where this player sits across the pitch, -1 (top) to 1 (bottom). */
  lane: number;
  /** Seconds an opponent has been leaning on the ball carrier. */
  press: number;
  /** Seconds the carrier has been going nowhere, so the AI can get rid of it. */
  stuck: number;
  /** AI only: time left before it re-decides. */
  think: number;
  aimErrX: number;
  aimErrY: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: number;
  spin: number;
  /** Sideways push while it flies: what makes a banana shot bend. */
  curve: number;
  /** > 0 while the ball is a flaming cannonball. */
  power: number;
  /** Team of the last player to touch the ball, -1 at kickoff. */
  lastTouch: -1 | 0 | 1;
}

export interface Pickup {
  x: number;
  y: number;
  born: number;
  alive: boolean;
}

export interface TeamState {
  meter: number;
}

/** A bar of ice standing in front of a goal, which the ball bounces off. */
export interface IceWall {
  team: 0 | 1;
  x: number;
  y: number;
  h: number;
  /** Seconds left before it melts. */
  t: number;
}

export type SimEvent =
  | { type: 'kick'; power: number; x: number; y: number }
  | { type: 'pass'; x: number; y: number }
  | { type: 'bounce'; x: number; y: number }
  | { type: 'save'; x: number; y: number }
  | { type: 'slide'; x: number; y: number }
  | { type: 'stun'; x: number; y: number; by: 0 | 1 | -1 }
  | { type: 'pickup'; x: number; y: number; team: 0 | 1 }
  | { type: 'ability'; kind: AbilityKind; team: 0 | 1; x: number; y: number }
  | { type: 'ready'; team: 0 | 1 }
  | { type: 'goal'; team: 0 | 1; x: number; y: number }
  | { type: 'whistle' }
  | { type: 'end' };

export type Phase = 'kickoff' | 'play' | 'goal' | 'over';

export interface GameState {
  players: Player[];
  ball: Ball;
  score: [number, number];
  teams: [TeamState, TeamState];
  pickups: Pickup[];
  walls: IceWall[];
  /** The powers in use, the same for both teams so nobody has an advantage. */
  loadout: Loadout;
  phase: Phase;
  phaseT: number;
  clock: number;
  time: number;
  difficulty: Difficulty;
  mode: MatchMode;
  seats: Seat[];
  /** Player index each seat is driving, one per seat. */
  controlled: number[];
  /** Which team restarts after the current goal. */
  nextKickoff: 0 | 1;
  events: SimEvent[];
  rng: () => number;
}

// Indices: 0,1 team 0 field - 2 team 0 keeper - 3,4 team 1 field - 5 team 1 keeper.

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface CharStats {
  id: string;
  speed: number;
  power: number;
}

export interface TeamLineup {
  /** One per outfield player: its length sets the size of the match. */
  out: CharStats[];
  gk: CharStats;
}

function makePlayer(team: 0 | 1, role: 'fwd' | 'def' | 'gk', char: CharStats, lane: number): Player {
  return {
    team, keeper: role === 'gk', role, charId: char.id, speedMul: char.speed, powerMul: char.power,
    x: 0, y: 0, vx: 0, vy: 0, fx: team === 0 ? 1 : -1, fy: 0,
    charge: -1, slideT: 0, slideCd: 0, kickCd: 0, stunT: 0, turboT: 0, giantT: 0, magnetT: 0, superSlide: false,
    prevShoot: false, prevSlide: false, prevSpecial: false,
    lane, press: 0, stuck: 0, think: 0, aimErrX: 0, aimErrY: 0,
  };
}

/**
 * Outfielders alternate forward, defender, and each line is spread across the
 * width of the pitch: two forwards stand either side of the middle rather than
 * on top of each other, and the defenders sit wider still behind them.
 */
function buildTeam(team: 0 | 1, lineup: TeamLineup, n: number): Player[] {
  const roles: ('fwd' | 'def')[] = [];
  for (let i = 0; i < n; i++) roles.push(i % 2 === 0 ? 'fwd' : 'def');
  const total = { fwd: roles.filter((r) => r === 'fwd').length, def: roles.filter((r) => r === 'def').length };
  const seen = { fwd: 0, def: 0 };
  const out: Player[] = [];
  for (let i = 0; i < n; i++) {
    const role = roles[i];
    const m = total[role];
    const k = seen[role]++;
    const width = role === 'fwd' ? 0.62 : 1;
    // On his own, a forward still leans one way and his defender the other.
    const lane = n === 1 ? 0 : m === 1 ? (role === 'fwd' ? -0.5 : 0.5) : ((k / (m - 1)) * 2 - 1) * width;
    out.push(makePlayer(team, role, lineup.out[i % lineup.out.length], lane));
  }
  out.push(makePlayer(team, 'gk', lineup.gk, 0));
  return out;
}

export function createState(
  difficulty: Difficulty, home: TeamLineup, away: TeamLineup, seed = 12345, mode: MatchMode = 'solo',
  loadout: Loadout = DEFAULT_LOADOUT,
): GameState {
  const n = Math.max(1, Math.min(4, home.out.length || 2));
  const seats = seatsFor(mode, n);
  const s: GameState = {
    players: [...buildTeam(0, home, n), ...buildTeam(1, away, n)],
    ball: { x: F.w / 2, y: F.h / 2, vx: 0, vy: 0, owner: -1, spin: 0, curve: 0, power: 0, lastTouch: -1 },
    score: [0, 0],
    teams: [{ meter: 0 }, { meter: 0 }],
    pickups: [],
    walls: [],
    loadout,
    phase: 'kickoff',
    phaseT: KICKOFF_PAUSE,
    clock: MATCH_TIME,
    time: 0,
    difficulty,
    mode,
    seats,
    controlled: seats.map((seat) => seat.idx),
    nextKickoff: 1,
    events: [],
    rng: makeRng(seed),
  };
  kickoff(s, 1);
  return s;
}

function keeperHomeX(team: 0 | 1): number {
  return team === 1 ? F.right - 26 : F.left + 26;
}

/** +1 when the team shoots at the right-hand goal. */
function attackDir(team: 0 | 1): 1 | -1 {
  return team === 0 ? 1 : -1;
}

function kickoff(s: GameState, withBall: 0 | 1): void {
  const midY = (F.top + F.bottom) / 2;
  for (const p of s.players) {
    p.vx = 0; p.vy = 0; p.charge = -1; p.slideT = 0; p.slideCd = 0; p.kickCd = 0;
    p.stunT = 0; p.turboT = 0; p.giantT = 0; p.magnetT = 0; p.superSlide = false; p.think = 0;
    p.fx = attackDir(p.team); p.fy = 0;
    const dir = attackDir(p.team);
    if (p.keeper) {
      p.x = keeperHomeX(p.team);
      p.y = midY;
    } else if (p.role === 'fwd') {
      p.x = F.w / 2 - dir * (p.team === withBall ? 70 : 170);
      p.y = midY + p.lane * 150 + (p.lane === 0 ? (p.team === 0 ? -60 : 60) : 0);
    } else {
      p.x = F.w / 2 - dir * 300;
      p.y = midY + p.lane * 190;
    }
  }
  const starter = s.players.findIndex((p) => p.team === withBall && p.role === 'fwd');
  s.ball = { x: F.w / 2, y: midY, vx: 0, vy: 0, owner: starter, spin: 0, curve: 0, power: 0, lastTouch: withBall };
  s.phase = 'kickoff';
  s.phaseT = KICKOFF_PAUSE;
  s.controlled = s.seats.map((seat) => seat.idx);
}

/** True when a human, rather than the computer, is driving this player. */
export function isControlled(s: GameState, p: Player): boolean {
  return s.controlled.some((i) => s.players[i] === p);
}

function teamSpeed(s: GameState, p: Player): number {
  let v = MAX_SPEED * p.speedMul;
  if (!isControlled(s, p)) {
    if (p.team === 1) v *= DIFFS[s.difficulty].speed;
    v *= 0.93;
  }
  if (p.turboT > 0) v *= TURBO_MULT;
  return v;
}

export function playerRadius(p: Player): number {
  return p.giantT > 0 ? PLAYER_R * GIANT_MULT : PLAYER_R;
}

/** Which of the four situations the player is in right now. */
export function abilitySlot(s: GameState, idx: number): AbilitySlot {
  const p = s.players[idx];
  const b = s.ball;
  if (b.owner === idx) return 'shot';
  const holder = b.owner >= 0 ? s.players[b.owner] : null;
  if (holder !== null && holder.team !== p.team) {
    const d = Math.hypot(holder.x - p.x, holder.y - p.y);
    if (d < 260) return 'tackle';
    const ownGoalX = p.team === 0 ? F.left : F.right;
    if (Math.abs(holder.x - ownGoalX) < 420) return 'guard';
  }
  return 'run';
}

/** Which ability the super button will trigger for this player, right now. */
export function abilityFor(s: GameState, idx: number): AbilityKind {
  return s.loadout[abilitySlot(s, idx)];
}

function aimAssist(p: Player, strength = 1): [number, number] {
  const goalX = p.team === 0 ? F.right : F.left;
  const towards = p.team === 0 ? p.fx : -p.fx;
  if (towards < 0.2) return [p.fx, p.fy];
  const hitY = p.y + (p.fy / p.fx) * (goalX - p.x);
  if (hitY < F.goalTop - AIM_ASSIST_MARGIN || hitY > F.goalBottom + AIM_ASSIST_MARGIN) {
    return [p.fx, p.fy];
  }
  const targetY = clamp(hitY, F.goalTop + 22, F.goalBottom - 22);
  const dx = goalX - p.x;
  const dy = (targetY - p.y) * strength + (hitY - p.y) * (1 - strength);
  const d = Math.hypot(dx, dy) || 1;
  return [dx / d, dy / d];
}

/** A child gets the full aim help; the computer only a little. */
function assistFor(s: GameState, p: Player): number {
  if (isControlled(s, p)) return 1;
  return { easy: 0.3, normal: 0.55, champion: 0.8 }[s.difficulty];
}

function kick(s: GameState, idx: number, dirX: number, dirY: number, speed: number, power = 0): void {
  const p = s.players[idx];
  const b = s.ball;
  const r = playerRadius(p);
  b.owner = -1;
  b.lastTouch = p.team;
  b.curve = 0;
  b.x = p.x + dirX * (r + BALL_R + 2);
  b.y = p.y + dirY * (r + BALL_R + 2);
  b.vx = dirX * speed + p.vx * 0.25;
  b.vy = dirY * speed + p.vy * 0.25;
  b.power = power;
  p.kickCd = KICK_CD;
  p.charge = -1;
  s.events.push({ type: 'kick', power: clamp(speed / KICK_MAX, 0, 1.5), x: b.x, y: b.y });
}

/** Best teammate to pass to, or -1. */
function passTarget(s: GameState, idx: number): number {
  const p = s.players[idx];
  const dir = attackDir(p.team);
  let best = -1;
  let bestScore = -Infinity;
  s.players.forEach((m, i) => {
    if (i === idx || m.team !== p.team || m.keeper || m.stunT > 0) return;
    const dx = m.x - p.x;
    const dy = m.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 70 || d > 650) return;
    // Prefer team-mates ahead of the ball, roughly where the player is
    // facing, free of markers, and with nobody standing in the way.
    const facing = (dx / d) * p.fx + (dy / d) * p.fy;
    let open = 0;
    let blocked = false;
    s.players.forEach((q) => {
      if (q.team === p.team || q.keeper || q.stunT > 0) return;
      open -= Math.max(0, 1 - Math.hypot(q.x - m.x, q.y - m.y) / 200) * 2;
      if (laneGap(p.x, p.y, m.x, m.y, q) < 50) blocked = true;
    });
    const score = (dx * dir) / 100 + facing * 2.2 - d / 400 + open - (blocked ? 3.5 : 0);
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}

function addMeter(s: GameState, team: 0 | 1, amount: number): void {
  const t = s.teams[team];
  if (t.meter >= 1) return;
  t.meter = Math.min(1, t.meter + amount);
  if (t.meter >= 1) s.events.push({ type: 'ready', team });
}

function doPass(s: GameState, idx: number): boolean {
  const t = passTarget(s, idx);
  if (t < 0) return false;
  const m = s.players[t];
  const p = s.players[idx];
  // Lead the pass a little so it arrives in front of a moving teammate.
  const tx = m.x + m.vx * 0.22;
  const ty = m.y + m.vy * 0.22;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy) || 1;
  kick(s, idx, dx / d, dy / d, clamp(d * 2.1, 480, 980));
  s.events.push({ type: 'pass', x: p.x, y: p.y });
  addMeter(s, p.team, 0.05);
  return true;
}

function startSlide(s: GameState, idx: number, superTackle: boolean): void {
  const p = s.players[idx];
  p.slideT = superTackle ? SUPER_SLIDE_TIME : SLIDE_TIME;
  p.slideCd = superTackle ? 0.5 : SLIDE_CD;
  p.superSlide = superTackle;
  p.vx = p.fx * (superTackle ? SUPER_SLIDE_SPEED : SLIDE_SPEED);
  p.vy = p.fy * (superTackle ? SUPER_SLIDE_SPEED : SLIDE_SPEED);
  p.charge = -1;
  if (s.ball.owner === idx) kick(s, idx, p.fx, p.fy, 520);
  s.events.push({ type: 'slide', x: p.x, y: p.y });
}

function useAbility(s: GameState, idx: number): void {
  const p = s.players[idx];
  const kind = abilityFor(s, idx);
  s.teams[p.team].meter = 0;
  s.events.push({ type: 'ability', kind, team: p.team, x: p.x, y: p.y });
  switch (kind) {
    case 'cannon': {
      const [dx, dy] = aimAssist(p, assistFor(s, p));
      kick(s, idx, dx, dy, CANNON_SPEED * p.powerMul, 1);
      break;
    }
    case 'banana': {
      // Softer than the cannon, but it bends away from the keeper and back
      // in, which beats a keeper who follows the ball.
      const [dx, dy] = aimAssist(p, assistFor(s, p));
      const gk = s.players.find((q) => q.team !== p.team && q.keeper);
      const midY = (F.goalTop + F.goalBottom) / 2;
      // Bend towards the side the keeper has left open.
      const away = gk && gk.y > midY ? -1 : 1;
      kick(s, idx, dx, dy, BANANA_SPEED * p.powerMul, 0.5);
      s.ball.curve = BANANA_CURVE * away * (p.team === 0 ? 1 : -1);
      break;
    }
    case 'tackle':
      startSlide(s, idx, true);
      break;
    case 'tornado': {
      // Everyone close enough spins on the spot, and whoever had the ball
      // lets go of it.
      for (const q of s.players) {
        if (q.team === p.team || q.keeper) continue;
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > TORNADO_RANGE) continue;
        const i = s.players.indexOf(q);
        if (s.ball.owner === i) { s.ball.owner = -1; s.ball.curve = 0; }
        // Thrown sideways, as if the whirl had caught them.
        stun(s, q, (-dy / (d || 1)) * TORNADO_SPIN, (dx / (d || 1)) * TORNADO_SPIN, false, p.team);
      }
      break;
    }
    case 'turbo':
      p.turboT = TURBO_TIME;
      break;
    case 'magnet':
      p.magnetT = MAGNET_TIME;
      break;
    case 'keeper': {
      const gk = s.players.find((q) => q.team === p.team && q.keeper);
      if (gk) gk.giantT = GIANT_TIME;
      break;
    }
    case 'icewall': {
      // One wall per team: a second one replaces the first.
      const ownGoalX = p.team === 0 ? F.left : F.right;
      const dir = attackDir(p.team);
      s.walls = s.walls.filter((w) => w.team !== p.team);
      s.walls.push({
        team: p.team,
        x: ownGoalX + dir * WALL_AHEAD,
        y: (F.top + F.bottom) / 2,
        h: WALL_HEIGHT,
        t: WALL_TIME,
      });
      break;
    }
  }
}

function updateField(s: GameState, idx: number, inp: PlayerInput, dt: number): void {
  const p = s.players[idx];
  const frozen = s.phase !== 'play';
  // The pressing timer fades as soon as contact stops.
  p.press = Math.max(0, p.press - dt * 1.6);

  p.slideCd = Math.max(0, p.slideCd - dt);
  p.kickCd = Math.max(0, p.kickCd - dt);
  p.turboT = Math.max(0, p.turboT - dt);
  p.giantT = Math.max(0, p.giantT - dt);
  p.magnetT = Math.max(0, p.magnetT - dt);

  if (p.stunT > 0) {
    p.stunT -= dt;
    const k = Math.exp(-3 * dt);
    p.vx *= k; p.vy *= k;
    p.x = clamp(p.x + p.vx * dt, F.left - 8, F.right + 8);
    p.y = clamp(p.y + p.vy * dt, F.top - 8, F.bottom + 8);
    p.prevShoot = inp.shoot; p.prevSlide = inp.slide; p.prevSpecial = inp.special;
    return;
  }

  let mx = frozen ? 0 : inp.mx;
  let my = frozen ? 0 : inp.my;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }

  if (p.slideT > 0) {
    p.slideT -= dt;
    const k = Math.exp(-1.6 * dt);
    p.vx *= k; p.vy *= k;
    if (p.slideT <= 0) p.superSlide = false;
  } else {
    if (len > 0.2) { p.fx = mx / len; p.fy = my / len; }
    const top = teamSpeed(s, p) * (p.charge >= 0 ? CHARGE_SLOWDOWN : 1);
    const tx = mx * top;
    const ty = my * top;
    const dvx = tx - p.vx;
    const dvy = ty - p.vy;
    const dv = Math.hypot(dvx, dvy);
    const maxDv = ACCEL * dt;
    if (dv <= maxDv) { p.vx = tx; p.vy = ty; } else { p.vx += (dvx / dv) * maxDv; p.vy += (dvy / dv) * maxDv; }

    if (!frozen && inp.slide && !p.prevSlide && p.slideCd <= 0) startSlide(s, idx, false);
  }

  if (!frozen && inp.special && !p.prevSpecial && s.teams[p.team].meter >= 1 && p.slideT <= 0) {
    useAbility(s, idx);
  }

  // Shoot: tap to pass, hold to shoot harder.
  if (s.ball.owner === idx && p.slideT <= 0 && !frozen) {
    if (inp.shoot && !p.prevShoot && p.charge < 0) p.charge = 0;
    if (p.charge >= 0) {
      p.charge += dt;
      if (!inp.shoot || p.charge >= CHARGE_MAX + 0.25) {
        if (!(p.charge < PASS_TAP && doPass(s, idx))) {
          const t = clamp(p.charge / CHARGE_MAX, 0, 1);
          const [dx, dy] = aimAssist(p, assistFor(s, p));
          kick(s, idx, dx, dy, (KICK_MIN + (KICK_MAX - KICK_MIN) * t) * p.powerMul);
        }
      }
    }
  } else if (s.ball.owner !== idx) {
    p.charge = -1;
  }

  p.prevShoot = inp.shoot;
  p.prevSlide = inp.slide;
  p.prevSpecial = inp.special;

  p.x = clamp(p.x + p.vx * dt, F.left - 8, F.right + 8);
  p.y = clamp(p.y + p.vy * dt, F.top - 8, F.bottom + 8);
}

function updateKeeper(s: GameState, idx: number, dt: number): void {
  const p = s.players[idx];
  const b = s.ball;
  p.giantT = Math.max(0, p.giantT - dt);
  if (p.stunT > 0) { p.stunT -= dt; return; }

  const home = keeperHomeX(p.team);
  const sign = p.team === 1 ? 1 : -1;
  let ty = b.y;
  const approach = b.vx * sign;
  if (approach > 60) {
    const t = ((home - b.x) * sign) / approach;
    if (t > 0 && t < 1.0) ty = b.y + b.vy * t;
  }
  ty = clamp(ty, F.goalTop + 14, F.goalBottom - 14);
  const dist = Math.hypot(b.x - home, b.y - p.y);
  const tx = home - sign * 30 * clamp((420 - dist) / 420, 0, 1);
  const diffMul = p.team === 1 ? DIFFS[s.difficulty].speed : 1;
  // One against one has no defender in front, so the keeper gives a chance.
  const alone = s.players.length <= 4 ? 0.86 : 1;
  const speed = s.phase === 'play' ? KEEPER_SPEED * diffMul * alone : 0;

  p.vx = clamp((tx - p.x) * 6, -speed, speed);
  p.vy = clamp((ty - p.y) * 6, -speed, speed);
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  const fx = b.x - p.x;
  const fy = b.y - p.y;
  const fl = Math.hypot(fx, fy) || 1;
  p.fx = fx / fl; p.fy = fy / fl;
}

/** `by` is the team that caused it, or -1 when nobody did (a fast ball). */
function stun(s: GameState, p: Player, vx: number, vy: number, long = false, by: 0 | 1 | -1 = -1): void {
  p.stunT = long ? SUPER_STUN_TIME : STUN_TIME;
  p.vx = vx;
  p.vy = vy;
  p.slideT = 0;
  p.superSlide = false;
  p.charge = -1;
  s.events.push({ type: 'stun', x: p.x, y: p.y, by });
}

function collidePlayers(s: GameState): void {
  for (let i = 0; i < s.players.length; i++) {
    for (let j = i + 1; j < s.players.length; j++) {
      const a = s.players[i];
      const b = s.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = playerRadius(a) + playerRadius(b);
      if (d >= min || d === 0) continue;
      const nx = dx / d;
      const ny = dy / d;

      // A slide tackle from an opponent knocks the other player over.
      const tackle = (attIdx: number, vicIdx: number): boolean => {
        const att = s.players[attIdx];
        const vic = s.players[vicIdx];
        if (att.slideT <= 0 || att.team === vic.team || vic.stunT > 0 || vic.keeper) return false;
        if (!att.superSlide) {
          if (vic.slideT > 0) return false;
          const onBall = s.ball.owner === vicIdx || Math.hypot(s.ball.x - vic.x, s.ball.y - vic.y) < 55;
          if (!onBall) return false;
        }
        const sp = att.superSlide ? 760 : 380;
        const away = vicIdx === j ? 1 : -1;
        stun(s, vic, nx * sp * away, ny * sp * away, att.superSlide, att.team);
        if (s.ball.owner === vicIdx) {
          s.ball.owner = -1;
          s.ball.vx = nx * 300 * away;
          s.ball.vy = ny * 300 * away;
          att.kickCd = 0;
        }
        if (!att.superSlide) addMeter(s, att.team, 0.09);
        return true;
      };
      if (!tackle(i, j)) tackle(j, i);

      // Leaning on the carrier shakes the ball loose after a moment. Without
      // this, a faster player can pin the carrier in a corner for ever.
      const owner = s.ball.owner;
      if ((owner === i || owner === j) && a.team !== b.team) {
        const pressed = owner === i ? a : b;
        const presser = owner === i ? b : a;
        if (presser.stunT <= 0 && !presser.keeper) {
          presser.press += 1 / 60;
          if (presser.press > 1.2) {
            presser.press = 0;
            pressed.charge = -1;
            pressed.kickCd = 0.35;
            s.ball.owner = -1;
            const away = owner === i ? 1 : -1;
            s.ball.vx = nx * 260 * away;
            s.ball.vy = ny * 260 * away;
            s.ball.lastTouch = presser.team;
            addMeter(s, presser.team, 0.06);
            s.events.push({ type: 'slide', x: s.ball.x, y: s.ball.y });
          }
        }
      }

      // Simple separation so nobody overlaps.
      const push = (min - d) / 2;
      const aStuck = a.stunT > 0 ? 0.25 : 1;
      const bStuck = b.stunT > 0 ? 0.25 : 1;
      a.x -= nx * push * aStuck; a.y -= ny * push * aStuck;
      b.x += nx * push * bStuck; b.y += ny * push * bStuck;
    }
  }
}

function collidePlayerBall(s: GameState, idx: number): void {
  const p = s.players[idx];
  const b = s.ball;
  if (b.owner === idx) return;
  const r = playerRadius(p);
  const dx = b.x - p.x;
  const dy = b.y - p.y;
  const d = Math.hypot(dx, dy);
  const reach = r + BALL_R;

  // A flaming cannonball bowls over anyone in its way.
  if (b.power > 0.3 && d < reach + 4 && p.team !== b.lastTouch) {
    if (p.keeper && p.giantT > 0) {
      b.power = 0; // A giant keeper stops even the cannonball.
    } else {
      const sp = Math.hypot(b.vx, b.vy) || 1;
      stun(s, p, (b.vx / sp) * 520, (b.vy / sp) * 520, true);
      b.power *= 0.75;
      b.vx *= 0.92; b.vy *= 0.92;
      return;
    }
  }

  if (p.stunT > 0) return;

  if (p.keeper) {
    if (d >= reach + 2 || s.phase !== 'play') return;
    const away = p.team === 1 ? -1 : 1;
    let nx = (d > 0 ? dx / d : away) + away * 1.1;
    let ny = d > 0 ? dy / d : 0;
    const nl = Math.hypot(nx, ny) || 1;
    nx /= nl; ny /= nl;
    if (b.owner >= 0) s.players[b.owner].kickCd = 0.45;
    b.owner = -1;
    b.power = 0;
    b.lastTouch = p.team;
    b.x = p.x + nx * (reach + 3);
    b.y = p.y + ny * (reach + 3);
    b.vx = nx * 560;
    b.vy = ny * 560;
    s.events.push({ type: 'save', x: b.x, y: b.y });
    addMeter(s, p.team, 0.12);
    return;
  }

  if (b.owner >= 0) return;

  // Generous trap: a player touching a free ball takes control of it.
  if (s.phase === 'play' && p.kickCd <= 0 && p.slideT <= 0 && b.power <= 0.3 && d < reach + 7) {
    const stolen = b.lastTouch >= 0 && b.lastTouch !== p.team;
    b.owner = idx;
    b.power = 0;
    b.lastTouch = p.team;
    if (stolen) addMeter(s, p.team, 0.07);
    return;
  }

  if (d >= reach || d === 0) return;
  const nx = dx / d;
  const ny = dy / d;
  b.x = p.x + nx * reach;
  b.y = p.y + ny * reach;
  const vn = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny;
  if (vn < 0) {
    b.vx -= 1.5 * vn * nx;
    b.vy -= 1.5 * vn * ny;
    b.lastTouch = p.team;
    s.events.push({ type: 'kick', power: clamp(-vn / KICK_MAX, 0.2, 1), x: b.x, y: b.y });
  }
}

function collidePost(s: GameState, px: number, py: number): void {
  const b = s.ball;
  const dx = b.x - px;
  const dy = b.y - py;
  const d = Math.hypot(dx, dy);
  const reach = BALL_R + POST_R;
  if (d >= reach || d === 0) return;
  const nx = dx / d;
  const ny = dy / d;
  b.x = px + nx * reach;
  b.y = py + ny * reach;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= (1 + WALL_BOUNCE) * vn * nx;
    b.vy -= (1 + WALL_BOUNCE) * vn * ny;
    b.power = 0;
    if (vn < -80) s.events.push({ type: 'bounce', x: b.x, y: b.y });
  }
}

/** Keep the ball inside the pitch and the nets; returns the scoring team or -1. */
function ballWalls(s: GameState): -1 | 0 | 1 {
  const b = s.ball;
  const bounce = (x: number, y: number, speed: number) => {
    if (speed > 80) s.events.push({ type: 'bounce', x, y });
  };

  collidePost(s, F.left, F.goalTop);
  collidePost(s, F.left, F.goalBottom);
  collidePost(s, F.right, F.goalTop);
  collidePost(s, F.right, F.goalBottom);

  if (b.y < F.top + BALL_R) { b.y = F.top + BALL_R; bounce(b.x, b.y, -b.vy); b.vy = Math.abs(b.vy) * WALL_BOUNCE; }
  if (b.y > F.bottom - BALL_R) { b.y = F.bottom - BALL_R; bounce(b.x, b.y, b.vy); b.vy = -Math.abs(b.vy) * WALL_BOUNCE; }

  const inMouth = b.y > F.goalTop && b.y < F.goalBottom;

  if (b.x < F.left + BALL_R) {
    if (!inMouth && b.x >= F.left - BALL_R) {
      b.x = F.left + BALL_R; bounce(b.x, b.y, -b.vx); b.vx = Math.abs(b.vx) * WALL_BOUNCE;
    } else if (b.x < F.left) {
      if (b.y < F.goalTop + BALL_R) { b.y = F.goalTop + BALL_R; b.vy = Math.abs(b.vy) * NET_BOUNCE; }
      if (b.y > F.goalBottom - BALL_R) { b.y = F.goalBottom - BALL_R; b.vy = -Math.abs(b.vy) * NET_BOUNCE; }
      const back = F.left - F.goalDepth + BALL_R;
      if (b.x < back) { b.x = back; b.vx = Math.abs(b.vx) * NET_BOUNCE; }
      if (b.x < F.left - BALL_R) return 1;
    }
  }

  if (b.x > F.right - BALL_R) {
    if (!inMouth && b.x <= F.right + BALL_R) {
      b.x = F.right - BALL_R; bounce(b.x, b.y, b.vx); b.vx = -Math.abs(b.vx) * WALL_BOUNCE;
    } else if (b.x > F.right) {
      if (b.y < F.goalTop + BALL_R) { b.y = F.goalTop + BALL_R; b.vy = Math.abs(b.vy) * NET_BOUNCE; }
      if (b.y > F.goalBottom - BALL_R) { b.y = F.goalBottom - BALL_R; b.vy = -Math.abs(b.vy) * NET_BOUNCE; }
      const back = F.right + F.goalDepth - BALL_R;
      if (b.x > back) { b.x = back; b.vx = -Math.abs(b.vx) * NET_BOUNCE; }
      if (b.x > F.right + BALL_R) return 0;
    }
  }
  return -1;
}

// ------------------------------------------------------------------ the AI

/** The next closest team-mate to a point, ignoring the keeper and the chaser. */
function secondNearest(s: GameState, team: 0 | 1, x: number, y: number, skip: number): number {
  let best = -1;
  let bestD = Infinity;
  s.players.forEach((p, i) => {
    if (i === skip || p.team !== team || p.keeper || p.stunT > 0) return;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

/**
 * Where a player stands when the ball is somebody else's business: a place on
 * the pitch, not a place next to the ball. The whole shape slides up and down
 * with the ball, but only part of the way, so a team keeps its two lines and
 * its width instead of collapsing into a crowd around the ball.
 */
function formationSpot(s: GameState, p: Player): [number, number] {
  const b = s.ball;
  const dir = attackDir(p.team);
  const midX = (F.left + F.right) / 2;
  const midY = (F.top + F.bottom) / 2;
  // +1 when the ball is deep in the other half, -1 when it is in ours.
  const push = clamp(((b.x - midX) / ((F.right - F.left) / 2)) * dir, -1, 1);
  const line = p.role === 'fwd' ? 170 : -215;
  const x = midX + dir * line + dir * push * 215;
  const y = midY + p.lane * 168 + (b.y - midY) * 0.28;
  return [
    clamp(x, F.left + 95, F.right - 95),
    clamp(y, F.top + 58, F.bottom - 58),
  ];
}

/**
 * Keep a target clear of team-mates: two players walking to nearly the same
 * place is what makes a team look like a swarm.
 */
function spreadOut(s: GameState, p: Player, tx: number, ty: number): [number, number] {
  let ox = 0;
  let oy = 0;
  for (const q of s.players) {
    if (q === p || q.team !== p.team || q.keeper) continue;
    const dx = tx - q.x;
    const dy = ty - q.y;
    const d = Math.hypot(dx, dy);
    if (d > 195 || d < 1) continue;
    const push = (195 - d) * 0.8;
    ox += (dx / d) * push;
    oy += (dy / d) * push;
  }
  return [
    clamp(tx + ox, F.left + 80, F.right - 80),
    clamp(ty + oy, F.top + 52, F.bottom - 52),
  ];
}

/** Distance from an opponent to the line a pass would travel along. */
function laneGap(ax: number, ay: number, bx: number, by: number, q: Player): number {
  const vx = bx - ax;
  const vy = by - ay;
  const len2 = vx * vx + vy * vy || 1;
  const t = clamp(((q.x - ax) * vx + (q.y - ay) * vy) / len2, 0, 1);
  return Math.hypot(q.x - (ax + vx * t), q.y - (ay + vy * t));
}

/**
 * How good a spot is to receive a pass: away from opponents, with nobody
 * standing in the ball's way, at a sensible distance, and forward if possible.
 */
function openness(s: GameState, p: Player, holder: Player, x: number, y: number): number {
  const dir = attackDir(p.team);
  let score = ((x - holder.x) * dir) / 420;
  score -= Math.abs(Math.hypot(x - holder.x, y - holder.y) - 280) / 130;
  for (const q of s.players) {
    if (q === p || q === holder || q.keeper) continue;
    const d = Math.hypot(q.x - x, q.y - y);
    if (q.team === p.team) {
      // Do not stand on a team-mate.
      score -= Math.max(0, 1 - d / 170) * 1.5;
      continue;
    }
    if (q.stunT > 0) continue;
    score -= Math.max(0, 1 - d / 210) * 2.4;
    if (laneGap(holder.x, holder.y, x, y, q) < 54) score -= 1.9;
  }
  return score;
}

/**
 * Where to run when a team-mate has the ball: offer a pass instead of
 * following the carrier around. Defenders stay behind as a safe way out.
 */
function supportSpot(s: GameState, p: Player, holder: Player): [number, number] {
  const dir = attackDir(p.team);
  const midY = (F.top + F.bottom) / 2;
  const ahead = p.role === 'fwd' ? 250 : -130;
  const baseX = clamp(holder.x + dir * ahead, F.left + 90, F.right - 90);
  const baseY = clamp(midY + p.lane * 200 + (holder.y - midY) * 0.3, F.top + 60, F.bottom - 60);
  let bx = baseX;
  let by = baseY;
  let best = -Infinity;
  // Try the spot itself and a ring around it; keep the most open one.
  for (let k = 0; k < 7; k++) {
    const ang = ((k - 1) / 6) * Math.PI * 2;
    const rad = k === 0 ? 0 : 120;
    const cx = clamp(baseX + Math.cos(ang) * rad, F.left + 70, F.right - 70);
    const cy = clamp(baseY + Math.sin(ang) * rad, F.top + 50, F.bottom - 50);
    const score = openness(s, p, holder, cx, cy);
    if (score > best) { best = score; bx = cx; by = cy; }
  }
  return [bx, by];
}

function nearestTo(s: GameState, team: 0 | 1, x: number, y: number, taken?: Set<number>): number {
  let best = -1;
  let bd = Infinity;
  s.players.forEach((p, i) => {
    if (p.team !== team || p.keeper || taken?.has(i)) return;
    const d = Math.hypot(p.x - x, p.y - y) + (p.stunT > 0 ? 400 : 0);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

function aiInput(s: GameState, idx: number, dt: number): PlayerInput {
  /** True about `perSecond` times a second. */
  const chance = (perSecond: number) => s.rng() < perSecond * dt;
  const p = s.players[idx];
  const b = s.ball;
  const cfg = DIFFS[s.difficulty];
  const dir = attackDir(p.team);
  const goalX = p.team === 0 ? F.right : F.left;
  const inp: PlayerInput = { mx: 0, my: 0, shoot: false, slide: false, special: false };

  p.think -= dt;
  if (p.think <= 0) {
    p.think = cfg.react * (0.6 + s.rng() * 0.8);
    p.aimErrX = (s.rng() - 0.5) * cfg.error * 300;
    p.aimErrY = (s.rng() - 0.5) * cfg.error * 300;
  }

  const chaser = nearestTo(s, p.team, b.x, b.y);
  const holder = b.owner >= 0 ? s.players[b.owner] : null;
  const weHaveIt = holder !== null && holder.team === p.team;
  // When a team-mate carries the ball, only one player runs to offer a pass;
  // the others hold their place so there is somewhere to pass to.
  const support = weHaveIt && holder
    ? nearestTo(s, p.team, holder.x + dir * 240, holder.y, new Set([b.owner]))
    : -1;

  let tx: number;
  let ty: number;

  if (b.owner === idx) {
    // Going nowhere with the ball: hit it upfield rather than stall there.
    p.stuck = Math.hypot(p.vx, p.vy) < 45 ? p.stuck + dt : 0;
    if (p.stuck > 0.7) {
      p.stuck = 0;
      const midY = (F.top + F.bottom) / 2;
      const dx = goalX - p.x;
      const dy = midY - p.y;
      const dl = Math.hypot(dx, dy) || 1;
      kick(s, idx, dx / dl, dy / dl, 980);
      return inp;
    }
    const goalDist = Math.abs(goalX - p.x);
    let pressure = Infinity;
    s.players.forEach((q) => {
      if (q.team === p.team || q.keeper) return;
      pressure = Math.min(pressure, Math.hypot(q.x - p.x, q.y - p.y));
    });

    tx = goalX;
    // Aim away from where their keeper is standing, more so on hard levels.
    let aimY = clamp(b.y, F.goalTop + 30, F.goalBottom - 30);
    const theirGk = s.players.find((q) => q.team !== p.team && q.keeper);
    if (theirGk) {
      const midY = (F.goalTop + F.goalBottom) / 2;
      const gap = theirGk.y > midY ? F.goalTop + 28 : F.goalBottom - 28;
      aimY += (gap - aimY) * cfg.finish;
    }
    ty = aimY + p.aimErrY * 0.4;

    if (goalDist < cfg.shootRange && Math.abs(p.y - (F.top + F.bottom) / 2) < 280) {
      inp.shoot = true;
      if (s.teams[p.team].meter >= 1 && goalDist < cfg.shootRange * 0.85 && chance(1.2)) inp.special = true;
    } else if (pressure < 130 && chance(1.5)) {
      // Quick tap: a pass.
      if (passTarget(s, idx) >= 0) { inp.shoot = p.charge < 0; }
    }
  } else if (weHaveIt && holder && idx === support) {
    [tx, ty] = supportSpot(s, p, holder);
    tx += p.aimErrX * 0.12;
    ty += p.aimErrY * 0.12;
  } else if (weHaveIt) {
    // Keep the shape while a team-mate goes forward. On the easy levels the
    // spot wanders, so the team is not a perfect machine.
    [tx, ty] = spreadOut(s, p, ...formationSpot(s, p));
    tx += p.aimErrX * 1.2;
    ty += p.aimErrY * 1.2;
  } else if (idx === chaser) {
    tx = b.x + b.vx * 0.12 + p.aimErrX * 0.35;
    ty = b.y + b.vy * 0.12 + p.aimErrY * 0.35;
    if (holder && holder.team !== p.team) {
      const d = Math.hypot(holder.x - p.x, holder.y - p.y);
      if (d < 72 && p.slideCd <= 0 && chance(0.45)) inp.slide = true;
      if (d < cfg.press && s.teams[p.team].meter >= 1 && chance(0.6)) inp.special = true;
    }
  } else if (holder && holder.team !== p.team && idx === secondNearest(s, p.team, b.x, b.y, chaser)
      && (holder.x - (p.team === 0 ? F.left : F.right)) * dir < 420) {
    // The ball is coming our way: the next player back shadows the carrier
    // on the goal side instead of leaving it to the chaser alone.
    const ownGoalX = p.team === 0 ? F.left : F.right;
    const gy = (F.top + F.bottom) / 2;
    const vx = ownGoalX - holder.x;
    const vy = gy - holder.y;
    const vl = Math.hypot(vx, vy) || 1;
    tx = holder.x + (vx / vl) * 90;
    ty = holder.y + (vy / vl) * 90;
  } else {
    [tx, ty] = spreadOut(s, p, ...formationSpot(s, p));
    tx += p.aimErrX * 1.2;
    ty += p.aimErrY * 1.2;
  }

  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 6) {
    const m = Math.min(1, d / 90);
    inp.mx = (dx / d) * m;
    inp.my = (dy / d) * m;
  }
  // Release a charged shot once it is strong enough.
  if (inp.shoot && p.charge > CHARGE_MAX * (0.55 + s.rng() * 0.45)) inp.shoot = false;
  return inp;
}

/** Hand each human the team-mate who should be theirs right now. */
function pickControlled(s: GameState): void {
  const b = s.ball;
  const taken = new Set<number>();
  s.seats.forEach((seat, i) => {
    const cur = s.controlled[i];
    // Whoever has the ball keeps it.
    if (b.owner >= 0 && !taken.has(b.owner)) {
      const holder = s.players[b.owner];
      if (holder.team === seat.team && !holder.keeper) {
        s.controlled[i] = b.owner;
        taken.add(b.owner);
        return;
      }
    }
    const near = nearestTo(s, seat.team, b.x, b.y, taken);
    if (near < 0) { taken.add(cur); return; }
    if (taken.has(cur)) {
      s.controlled[i] = near;
    } else if (near !== cur) {
      // Hysteresis: only switch when the other player is clearly closer.
      const curP = s.players[cur];
      const dCur = Math.hypot(curP.x - b.x, curP.y - b.y) + (curP.stunT > 0 ? 500 : 0);
      const dNew = Math.hypot(s.players[near].x - b.x, s.players[near].y - b.y);
      if (dNew < dCur - 60) s.controlled[i] = near;
    }
    taken.add(s.controlled[i]);
  });
}

/** Pulls a loose ball towards anyone holding a magnet. */
function magnets(s: GameState, dt: number): void {
  const b = s.ball;
  for (let i = 0; i < s.players.length; i++) {
    const p = s.players[i];
    if (p.magnetT <= 0 || p.stunT > 0) continue;
    const dx = p.x - b.x;
    const dy = p.y - b.y;
    const d = Math.hypot(dx, dy);
    if (d > MAGNET_RANGE || d < 1) continue;
    // Close enough, it even plucks the ball off an opponent.
    if (b.owner >= 0) {
      if (s.players[b.owner].team === p.team || d > MAGNET_STEAL) continue;
      b.owner = -1;
      b.curve = 0;
    }
    // Stronger the nearer it is, so the last stretch is quick.
    const pull = MAGNET_PULL * (1 - (d / MAGNET_RANGE) * 0.5) * dt;
    b.vx += (dx / d) * pull;
    b.vy += (dy / d) * pull;
  }
}

/** Melts the ice walls, and bounces the ball off those still standing. */
function iceWalls(s: GameState, dt: number): void {
  const b = s.ball;
  for (const w of s.walls) w.t -= dt;
  s.walls = s.walls.filter((w) => w.t > 0);
  if (b.owner >= 0) return;
  for (const w of s.walls) {
    if (Math.abs(b.y - w.y) > w.h / 2 + BALL_R) continue;
    const gap = b.x - w.x;
    if (Math.abs(gap) > WALL_THICK / 2 + BALL_R) continue;
    const side = gap >= 0 ? 1 : -1;
    b.x = w.x + side * (WALL_THICK / 2 + BALL_R);
    if (b.vx * side < 0) {
      b.vx = -b.vx * WALL_BOUNCE;
      b.curve = 0;
      s.events.push({ type: 'bounce', x: b.x, y: b.y });
    }
  }
}

function updatePickups(s: GameState): void {
  if (s.phase !== 'play') return;
  const none = !s.pickups.some((p) => p.alive);
  const last = s.pickups.length ? s.pickups[s.pickups.length - 1].born : -PICKUP_EVERY;
  if (none && s.time > 5 && s.time - last > PICKUP_EVERY) {
    s.pickups.push({
      x: F.left + 180 + s.rng() * (F.right - F.left - 360),
      y: F.top + 70 + s.rng() * (F.bottom - F.top - 140),
      born: s.time,
      alive: true,
    });
  }
  for (const pk of s.pickups) {
    if (!pk.alive) continue;
    for (const p of s.players) {
      if (p.keeper || p.stunT > 0) continue;
      if (Math.hypot(p.x - pk.x, p.y - pk.y) < playerRadius(p) + PICKUP_R) {
        pk.alive = false;
        s.teams[p.team].meter = 1;
        s.events.push({ type: 'pickup', x: pk.x, y: pk.y, team: p.team });
        s.events.push({ type: 'ready', team: p.team });
        break;
      }
    }
  }
  if (s.pickups.length > 8) s.pickups.splice(0, s.pickups.length - 8);
}

/** Advance the match by dt seconds. inputs[i] drives the player of seat i. */
export function step(s: GameState, inputs: PlayerInput[], dt: number): void {
  const b = s.ball;
  if (s.phase === 'over') return;
  s.time += dt;

  if (s.phase === 'goal' || s.phase === 'kickoff') {
    s.phaseT -= dt;
    if (s.phaseT <= 0) {
      if (s.phase === 'goal') {
        kickoff(s, s.nextKickoff);
      } else {
        s.phase = 'play';
        s.events.push({ type: 'whistle' });
      }
    }
  }

  if (s.phase === 'play') {
    s.clock -= dt;
    // The gauge fills as you play; the team behind fills a little faster.
    for (const t of [0, 1] as const) {
      const behind = s.score[t] < s.score[1 - t];
      const rate = METER_RATE * (t === 1 ? DIFFS[s.difficulty].meter : 1) * (behind ? 1 + COMEBACK_BONUS : 1);
      addMeter(s, t, rate * dt);
    }
    if (s.clock <= 0) {
      s.clock = 0;
      s.phase = 'over';
      s.events.push({ type: 'end' });
      return;
    }
  }

  pickControlled(s);

  s.players.forEach((p, i) => {
    if (p.keeper) { updateKeeper(s, i, dt); return; }
    const seat = s.controlled.indexOf(i);
    updateField(s, i, seat >= 0 ? (inputs[seat] ?? NO_INPUT) : aiInput(s, i, dt), dt);
  });

  if (b.owner >= 0) {
    const p = s.players[b.owner];
    if (p.stunT > 0) {
      b.owner = -1;
    } else {
      const r = playerRadius(p);
      const tx = p.x + p.fx * (r + BALL_R - 1);
      const ty = p.y + p.fy * (r + BALL_R - 1);
      const k = Math.min(1, 20 * dt);
      b.x += (tx - b.x) * k;
      b.y += (ty - b.y) * k;
      b.vx = p.vx; b.vy = p.vy;
      if (s.phase === 'play' && Math.hypot(p.vx, p.vy) > 60) addMeter(s, p.team, 0.02 * dt);
    }
  }
  if (b.owner < 0 && b.curve !== 0) {
    // A banana shot: pushed sideways to where it is going, fading as it slows.
    const sp = Math.hypot(b.vx, b.vy) || 1;
    const nx = b.vx / sp;
    const ny = b.vy / sp;
    b.vx += -ny * b.curve * dt;
    b.vy += nx * b.curve * dt;
    b.curve *= Math.exp(-1.2 * dt);
    if (Math.abs(b.curve) < 60 || sp < 220) b.curve = 0;
  }
  magnets(s, dt);
  iceWalls(s, dt);
  if (b.owner < 0) {
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > BALL_MAX) { b.vx *= BALL_MAX / sp; b.vy *= BALL_MAX / sp; }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const inNet = b.x < F.left || b.x > F.right;
    const drag = Math.exp(-(inNet ? NET_DRAG : BALL_DRAG) * dt);
    b.vx *= drag; b.vy *= drag;
    if (Math.hypot(b.vx, b.vy) < 6) { b.vx = 0; b.vy = 0; }
    if (b.power > 0) {
      b.power -= dt * 0.5;
      if (Math.hypot(b.vx, b.vy) < 700 || b.power < 0) b.power = 0;
    }
  }
  b.spin += (Math.hypot(b.vx, b.vy) / BALL_R) * dt * (b.vx >= 0 ? 1 : -1);

  collidePlayers(s);
  for (let i = 0; i < s.players.length; i++) collidePlayerBall(s, i);
  updatePickups(s);

  const scorer = ballWalls(s);
  if (scorer !== -1 && s.phase === 'play') {
    s.score[scorer] += 1;
    s.phase = 'goal';
    s.phaseT = GOAL_PAUSE;
    s.nextKickoff = (1 - scorer) as 0 | 1;
    b.owner = -1;
    b.power = 0;
    s.events.push({ type: 'goal', team: scorer, x: b.x, y: b.y });
  }
}
