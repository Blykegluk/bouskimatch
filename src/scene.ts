import Phaser from 'phaser';
import { isMuted, setMuted, sfx, unlockAudio } from './audio.ts';
import { goalRoar, holdMusic, musicOn, setMusicOn, startMusic, stopMusic } from './music.ts';
import { CHARACTERS, characterById, makeLineup } from './characters.ts';
import { SnapshotBuffer, type GuestLink, type HostLink, type StartMsg } from './net.ts';
import {
  ballsToNext, finishMatch, levelRatio, load as loadProgress, MAX_LEVEL, newTally, type MatchTally,
} from './progress.ts';
import {
  chosenCeleb, chosenLoadout, equippedBall, equippedKit, newlyUnlocked,
  type BallSkin, type CelebItem, type Item, type Kit,
} from './collection.ts';
import {
  CHARGE_MAX, DIFFS, F, MATCH_TIME, NO_INPUT, PLAYER_R, STEP,
  abilityFor, createState, firstOutfield, playerRadius, step,
  type AbilityKind, type Difficulty, type GameState, type Player, type PlayerInput, type SimEvent, type TeamLineup,
} from './sim.ts';
import {
  drawBall, drawBallTrail, drawCharacter, drawIceWall, drawNetBulge, drawPickup, drawSlideMark, drawStadium,
  heart, newAnim, stepAnim, type Anim,
} from './render.ts';
import { FONT, bigButton, destroyLayer, setButtonLabel, showLayer } from './ui.ts';

const JOY_R = 72;

/** How the end screen announces each kind of unlock. */
const LABEL: Record<Item['kind'], string> = {
  kit: 'Nouveau maillot', ball: 'Nouveau ballon', char: 'Nouveau perso', power: 'Nouveau pouvoir',
  celeb: 'Nouvelle célébration', pitch: 'Nouveau stade',
};

const ABILITY_ICON: Record<AbilityKind, string> = {
  cannon: '💣',
  banana: '🍌',
  tackle: '🥾',
  tornado: '🌀',
  turbo: '⚡',
  magnet: '🧲',
  keeper: '🧤',
  icewall: '🧊',
};
const ABILITY_NAME: Record<AbilityKind, string> = {
  cannon: 'Boulet de canon !',
  banana: 'Tir banane !',
  tackle: 'Super tacle !',
  tornado: 'Tornade !',
  turbo: 'Turbo !',
  magnet: 'Aimant !',
  keeper: 'Gardien géant !',
  icewall: 'Mur de glace !',
};

type TouchRole = 'joy' | 'shoot' | 'slide' | 'special';

interface Btn {
  role: 'shoot' | 'slide' | 'special';
  x: number;
  y: number;
  r: number;
  color: number;
  icon: Phaser.GameObjects.Text;
}

export class MatchScene extends Phaser.Scene {
  private state!: GameState;
  private acc = 0;
  private charPick = 0;
  private pitchTheme = 'stade';
  private teamSize = 2;
  private difficulty: Difficulty = 'easy';
  /** 'solo' plays alone; 'host' runs the match for both; 'guest' draws what the host sends. */
  private role: 'solo' | 'host' | 'guest' = 'solo';
  private link: HostLink | GuestLink | null = null;
  private start: Omit<StartMsg, 't'> | null = null;
  /** Which seat this screen belongs to. */
  private seat = 0;
  private snaps = new SnapshotBuffer();
  private snapTick = 0;
  private sentPhase: GameState['phase'] | null = null;
  private remoteInput: PlayerInput = NO_INPUT;
  private netText!: Phaser.GameObjects.Text;
  private pauseLayer!: Phaser.GameObjects.Container;
  private pauseBtn = { x: 0, y: 0, r: 30 };
  private muteBtn = { x: 0, y: 0, r: 26 };
  private muteIcon!: Phaser.GameObjects.Text;
  private paused = false;
  private peerGone = false;

  private world!: Phaser.GameObjects.Container;
  private pitch!: Phaser.GameObjects.Graphics;
  private pitchW = 0;
  private g!: Phaser.GameObjects.Graphics;
  private ui!: Phaser.GameObjects.Graphics;
  private charAnims: Anim[] = [];
  /** Short-lived drawn effects: shockwaves and impact bursts. */
  private fx: {
    x: number; y: number; age: number; life: number;
    kind: 'ring' | 'burst' | 'heart'; color: number; size: number; vx?: number; vy?: number;
  }[] = [];
  /** Slide streaks left on the grass, and the last places the ball was. */
  private marks: { x: number; y: number; fx: number; fy: number; age: number }[] = [];
  private trail: { x: number; y: number }[] = [];
  private bulge = { side: 1 as -1 | 1, t: 0 };
  private dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private flames!: Phaser.GameObjects.Particles.ParticleEmitter;
  private confetti!: Phaser.GameObjects.Particles.ParticleEmitter;
  private scoreText!: Phaser.GameObjects.Text;
  private clockText!: Phaser.GameObjects.Text;
  private bigText!: Phaser.GameObjects.Text;
  private abilityText!: Phaser.GameObjects.Text;
  private endLayer!: Phaser.GameObjects.Container;
  private hint!: Phaser.GameObjects.Text;
  private layoutW = 0;

  /** What this match earns, counted as it happens (see progress.ts). */
  private tally: MatchTally = newTally('easy', 2);
  private lastCannon = { team: -1, t: -1e9 };
  private lastBanana = { team: -1, t: -1e9 };
  /** The celebration chosen in the album, and the one playing right now. */
  private celeb: CelebItem = chosenCeleb(0);
  private celebFx = { kind: '', t: 0, idx: -1 };

  private keys = new Set<string>();
  private isTouch = false;
  private touches = new Map<number, TouchRole>();
  private joy = { active: false, bx: 0, by: 0, dx: 0, dy: 0 };
  private buttons: Btn[] = [];

  constructor() {
    super('match');
  }

  init(data: {
    charPick?: number; difficulty?: Difficulty; theme?: string; size?: number;
    role?: 'solo' | 'host' | 'guest'; link?: HostLink | GuestLink; start?: Omit<StartMsg, 't'>;
  }): void {
    this.charPick = data.charPick ?? 0;
    this.difficulty = data.difficulty ?? 'easy';
    this.pitchTheme = data.start?.theme ?? data.theme ?? (this.registry.get('themePick') as string) ?? 'stade';
    this.teamSize = data.start?.home.out.length ?? data.size ?? (this.registry.get('sizePick') as number) ?? 2;
    this.role = data.role ?? 'solo';
    this.link = data.link ?? null;
    this.start = data.start ?? null;
    this.seat = this.role === 'guest' ? 1 : 0;
    this.snaps = new SnapshotBuffer();
    this.snapTick = 0;
    this.sentPhase = null;
    this.remoteInput = NO_INPUT;
    this.peerGone = false;
  }

  create(): void {
    // What the player wears, plays with and has chosen as powers.
    const owned = loadProgress().balls;
    this.myKit = equippedKit(owned);
    this.myBall = equippedBall(owned);
    if (this.start) {
      // Both ends build exactly the same match from what the host decided.
      const st = this.start;
      this.state = createState(st.difficulty, st.home, st.away, st.seed, st.mode, st.powers);
      this.difficulty = st.difficulty;
    } else {
      // Line-ups: the chosen character leads your team, the rest are shared out.
      const mine = CHARACTERS[this.charPick % CHARACTERS.length];
      const used = new Set<string>();
      const home: TeamLineup = makeLineup([mine], this.teamSize, used);
      const away: TeamLineup = makeLineup([], this.teamSize, used);
      this.state = createState(this.difficulty, home, away, Math.floor(Math.random() * 1e9),
        'solo', chosenLoadout(owned));
    }
    this.bindLink();
    this.acc = 0;
    this.tally = newTally(this.difficulty, (this.state.players.length - 2) / 2);
    this.lastCannon = { team: -1, t: -1e9 };
    this.lastBanana = { team: -1, t: -1e9 };
    this.celeb = chosenCeleb(owned);
    this.celebFx = { kind: '', t: 0, idx: -1 };
    this.isTouch = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    this.keys.clear();
    this.touches.clear();
    this.joy.active = false;

    this.world = this.add.container(0, 0);
    this.pitch = this.add.graphics();
    // A restart makes a fresh, empty pitch graphic, so force it to be drawn.
    this.pitchW = 0;
    this.layoutW = 0;
    this.lastScore = '';
    this.world.add(this.pitch);
    this.fx = [];
    this.marks = [];
    this.trail = [];
    this.bulge.t = 0;
    this.charAnims = this.state.players.map(() => {
      const a = newAnim();
      return a;
    });
    this.state.players.forEach((p, i) => { this.charAnims[i].lastX = p.x; this.charAnims[i].lastY = p.y; });

    const tex = this.make.graphics({ x: 0, y: 0 }, false);
    tex.fillStyle(0xffffff);
    tex.fillRect(0, 0, 10, 10);
    tex.generateTexture('px', 10, 10);
    tex.destroy();

    this.dust = this.add.particles(0, 0, 'px', {
      speed: { min: 20, max: 90 }, angle: { min: 0, max: 360 },
      lifespan: 420, scale: { start: 0.9, end: 0 }, alpha: { start: 0.55, end: 0 },
      tint: 0xe8ffd8, emitting: false,
    });
    this.flames = this.add.particles(0, 0, 'px', {
      speed: { min: 10, max: 70 }, angle: { min: 0, max: 360 },
      lifespan: 350, scale: { start: 1.6, end: 0 }, alpha: { start: 0.9, end: 0 },
      tint: [0xffe14d, 0xff9f1c, 0xff4d20], emitting: false,
    });
    this.world.add([this.dust, this.flames]);

    this.g = this.add.graphics();
    this.world.add(this.g);

    this.confetti = this.add.particles(0, 0, 'px', {
      speed: { min: 180, max: 640 }, angle: { min: 0, max: 360 }, gravityY: 520,
      lifespan: { min: 800, max: 1600 }, scale: { start: 1.3, end: 0.4 }, rotate: { min: 0, max: 360 },
      tint: [0xffd23f, 0xff4d6d, 0x3fa7ff, 0x7dff6b, 0xffffff, 0xff9f1c], emitting: false,
    });
    this.world.add(this.confetti);

    this.ui = this.add.graphics();
    this.scoreText = this.add.text(0, 28, '', {
      fontFamily: FONT, fontSize: '38px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#0b3d1a', strokeThickness: 7,
    }).setOrigin(0.5);
    this.clockText = this.add.text(0, 70, '', {
      fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#eaffea',
      stroke: '#0b3d1a', strokeThickness: 5,
    }).setOrigin(0.5);
    this.bigText = this.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: '130px', fontStyle: 'bold', color: '#ffe14d',
      stroke: '#0b3d1a', strokeThickness: 16, align: 'center',
    }).setOrigin(0.5).setVisible(false);
    this.abilityText = this.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#0b3d1a', strokeThickness: 8,
    }).setOrigin(0.5).setVisible(false);

    const icon = (t: string, size: number) =>
      this.add.text(0, 0, t, { fontFamily: FONT, fontSize: `${size}px` }).setOrigin(0.5);
    this.buttons = [
      { role: 'shoot', x: 0, y: 0, r: 70, color: 0xffc93c, icon: icon('⚽', 56) },
      { role: 'slide', x: 0, y: 0, r: 50, color: 0x58d6ff, icon: icon('💨', 40) },
      { role: 'special', x: 0, y: 0, r: 56, color: 0xb05cff, icon: icon('⚡', 44) },
    ];

    this.hint = this.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: '19px', color: '#eaffea', stroke: '#0b3d1a', strokeThickness: 4,
    }).setOrigin(0.5);
    this.muteIcon = this.add.text(0, 0, '🔊', { fontFamily: FONT, fontSize: '26px' }).setOrigin(0.5);
    this.netText = this.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffd23f',
      stroke: '#0b3d1a', strokeThickness: 5,
    }).setOrigin(0.5).setVisible(false);
    this.endLayer = this.add.container(0, 0).setVisible(false);
    this.paused = false;
    this.buildPauseMenu();
    this.buildHelp();
    this.events.once('shutdown', () => {
      if (this.leaving) this.link?.close();
      stopMusic();
    });

    this.cameras.main.fadeIn(220, 0, 0, 0);
    startMusic();
    this.setupInput();
    this.layout();
    this.refreshHud();
    let seen = true;
    try {
      seen = localStorage.getItem('bm-seen-help') === '1';
    } catch {
      seen = false;
    }
    if ((!seen || this.registry.get('showHelp')) && this.role === 'solo') {
      this.registry.set('showHelp', false);
      this.time.delayedCall(60, () => this.openHelp());
    }
    (window as unknown as Record<string, unknown>).__bm = { scene: this, getState: () => this.state };
  }

  private leaving = false;

  /** A way out of a match, and the sound switch, for a child alone with the game. */
  private buildPauseMenu(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.pauseLayer = this.add.container(0, 0).setVisible(false).setDepth(50);
    const panel = this.add.graphics();
    // Drawn well past the edges: the layer may be scaled down to fit.
    panel.fillStyle(0x000000, 0.55).fillRect(-w, -h, w * 3, h * 3);
    panel.fillStyle(0x12612a, 0.97).fillRoundedRect(w / 2 - 260, h / 2 - 190, 520, 380, 26);
    panel.lineStyle(6, 0xffffff, 0.9).strokeRoundedRect(w / 2 - 260, h / 2 - 190, 520, 380, 26);
    const online = this.role !== 'solo';
    const title = this.add.text(w / 2, h / 2 - (online ? 150 : 138), 'Pause', {
      fontFamily: FONT, fontSize: '48px', fontStyle: 'bold', color: '#ffe14d',
      stroke: '#0b3d1a', strokeThickness: 8,
    }).setOrigin(0.5);
    const note = this.add.text(w / 2, h / 2 - 112, online ? 'Le match continue pour ton copain !' : '', {
      fontFamily: FONT, fontSize: '22px', color: '#ffffff', stroke: '#0b3d1a', strokeThickness: 4,
    }).setOrigin(0.5);
    const resume = bigButton(this, w / 2, h / 2 - 56, {
      w: 420, h: 76, label: '▶  Reprendre', color: 0x2f7bff, fontSize: 34,
      onClick: () => this.setPaused(false),
    });
    const music = bigButton(this, w / 2 - 110, h / 2 + 36, {
      w: 200, h: 72, label: '', color: 0x7a5bd6, fontSize: 25,
      onClick: () => {
        setMusicOn(!musicOn());
        this.refreshSoundLabel();
      },
    });
    this.musicPauseBtn = music;
    const sound = bigButton(this, w / 2 + 110, h / 2 + 36, {
      w: 200, h: 72, label: '', color: 0xe2a32a, fontSize: 28,
      onClick: () => {
        setMuted(!isMuted());
        this.refreshSoundLabel();
      },
    });
    this.soundBtn = sound;
    const quit = bigButton(this, w / 2, h / 2 + 130, {
      w: 420, h: 72, label: '☰  Menu', color: 0x4ec76a, fontSize: 30,
      onClick: () => this.quitToMenu(),
    });
    this.pauseLayer.add([panel, title, note, resume, music, sound, quit]);
    // Built while hidden: its tap zones must start switched off.
    showLayer(this.pauseLayer, this.pauseLayer.visible);
    this.refreshSoundLabel();
  }

  private soundBtn?: Phaser.GameObjects.Container;
  private helpLayer!: Phaser.GameObjects.Container;

  /** Shown once, the first time a child plays: four pictures, almost no words. */
  private buildHelp(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.helpLayer = this.add.container(0, 0).setVisible(false).setDepth(60);
    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.6).fillRect(0, 0, w, h);
    panel.fillStyle(0x12612a, 0.97).fillRoundedRect(w / 2 - 440, h / 2 - 220, 880, 420, 28);
    panel.lineStyle(6, 0xffffff, 0.9).strokeRoundedRect(w / 2 - 440, h / 2 - 220, 880, 420, 28);
    const items: Phaser.GameObjects.GameObject[] = [panel];
    items.push(this.add.text(w / 2, h / 2 - 166, 'Comment jouer', {
      fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color: '#ffe14d',
      stroke: '#0b3d1a', strokeThickness: 8,
    }).setOrigin(0.5));

    const touch = this.isTouch;
    const rows: [string, string][] = [
      [touch ? '🕹️' : '⬅️➡️', 'Bouge ton joueur'],
      ['⚽', 'Appui court : passe   ·   Appui long : tir puissant'],
      ['💨', 'Tacle pour prendre le ballon'],
      ['⚡', 'Super pouvoir quand la barre est pleine'],
    ];
    rows.forEach(([icon, text], i) => {
      const y = h / 2 - 90 + i * 62;
      items.push(this.add.text(w / 2 - 330, y, icon, { fontFamily: FONT, fontSize: '42px' }).setOrigin(0.5));
      items.push(this.add.text(w / 2 - 280, y, text, {
        fontFamily: FONT, fontSize: '28px', color: '#ffffff', stroke: '#0b3d1a', strokeThickness: 4,
      }).setOrigin(0, 0.5));
    });
    items.push(bigButton(this, w / 2, h / 2 + 160, {
      w: 340, h: 76, label: "▶  C'est parti !", color: 0x2f7bff, fontSize: 34,
      onClick: () => this.closeHelp(),
    }));
    this.helpLayer.add(items);
    showLayer(this.helpLayer, this.helpLayer.visible);
  }

  private openHelp(): void {
    showLayer(this.helpLayer, true);
    this.setPaused(true);
  }

  private closeHelp(): void {
    showLayer(this.helpLayer, false);
    try {
      localStorage.setItem('bm-seen-help', '1');
    } catch {
      // Nothing to remember it with; it will show again next time.
    }
    this.setPaused(false);
  }

  private refreshSoundLabel(): void {
    if (this.soundBtn) setButtonLabel(this.soundBtn, isMuted() ? '🔇  Son' : '🔊  Son');
    if (this.musicPauseBtn) setButtonLabel(this.musicPauseBtn, musicOn() ? '🎵  Musique' : '🔇  Musique');
  }

  private musicPauseBtn?: Phaser.GameObjects.Container;

  private setPaused(v: boolean): void {
    holdMusic(v);
    if (this.state.phase === 'over') return;
    this.paused = v;
    showLayer(this.pauseLayer, v);
    this.refreshSoundLabel();
    if (v) {
      this.keys.clear();
      this.touches.clear();
      this.joy.active = false;
    } else {
      this.acc = 0;
    }
  }

  /** Called when the phone is locked or the player switches app. */
  pauseFromOutside(): void {
    if (this.role === 'solo' && !this.paused) this.setPaused(true);
  }

  /** Listen to the other phone: its buttons if we are the host, its match if we are the guest. */
  private bindLink(): void {
    const link = this.link;
    if (!link) return;
    link.setHandlers({
      onInput: (inp) => { this.remoteInput = inp; },
      onSnapshot: (snap, events) => {
        this.snaps.push(snap);
        for (const e of events) this.onEvent(e);
      },
      onPeerLeft: () => this.onPeerLeft(),
      // The host starting another match restarts this one too.
      onStart: (msg) => this.scene.restart({ role: 'guest', link, start: msg }),
    });
  }

  private onPeerLeft(): void {
    if (this.peerGone) return;
    this.peerGone = true;
    this.netText.setText(this.role === 'host' ? 'Ton copain est parti — le jeu le remplace' : 'Partie terminée (déconnecté)').setVisible(true);
    this.time.delayedCall(3500, () => this.netText.setVisible(false));
    if (this.role === 'host') {
      // The computer takes over the player who left.
      this.state.seats = this.state.seats.slice(0, 1);
      this.state.controlled = this.state.controlled.slice(0, 1);
      this.role = 'solo';
    } else if (this.state.phase !== 'over') {
      this.time.delayedCall(1200, () => this.quitToMenu());
    }
  }

  private replayMatch(): void {
    if (this.role === 'host' && this.start && this.link) {
      const start = { ...this.start, seed: Math.floor(Math.random() * 1e9) };
      (this.link as HostLink).sendStart(start);
      this.scene.restart({ role: 'host', link: this.link, start });
      return;
    }
    this.scene.restart({ charPick: this.charPick, difficulty: this.difficulty, theme: this.pitchTheme, size: this.teamSize });
  }

  private quitToMenu(): void {
    this.leaving = true;
    stopMusic();
    this.scene.start('menu');
  }

  /** The team this screen is playing for. */
  private get myTeam(): 0 | 1 {
    return this.state.seats[this.seat]?.team ?? 0;
  }

  /** The player this screen is driving. */
  private get myPlayer(): number {
    return this.state.controlled[this.seat] ?? this.state.controlled[0] ?? 0;
  }

  // ---------------------------------------------------------------- input

  private setupInput(): void {
    const handled = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
    this.input.keyboard?.removeAllListeners();
    const onDown = (e: KeyboardEvent) => {
      unlockAudio();
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.helpLayer.visible) this.closeHelp();
        else this.setPaused(!this.paused);
        return;
      }
      this.keys.add(e.code);
      if (handled.includes(e.code)) e.preventDefault();
    };
    const onUp = (e: KeyboardEvent) => this.keys.delete(e.code);
    const onBlur = () => { this.keys.clear(); this.touches.clear(); this.joy.active = false; };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      unlockAudio();
      if (p.wasTouch) this.isTouch = true;
      if (this.state.phase === 'over') return;
      if (this.helpLayer.visible) return;
      if (Math.hypot(p.x - this.pauseBtn.x, p.y - this.pauseBtn.y) < this.pauseBtn.r + 10) {
        sfx.click();
        this.setPaused(!this.paused);
        return;
      }
      if (Math.hypot(p.x - this.muteBtn.x, p.y - this.muteBtn.y) < this.muteBtn.r + 10) {
        // The speaker cuts everything: effects and soundtrack alike.
        const quiet = !isMuted();
        setMuted(quiet);
        // The click can only be heard on the way back on.
        if (!quiet) sfx.click();
        this.refreshSoundLabel();
        return;
      }
      if (this.paused) return;
      if (p.x < this.scale.width * 0.45) {
        if (this.joy.active) return;
        this.touches.set(p.id, 'joy');
        this.joy = {
          active: true,
          bx: Math.max(p.x, JOY_R + 12),
          by: Phaser.Math.Clamp(p.y, JOY_R + 12, this.scale.height - JOY_R - 12),
          dx: 0, dy: 0,
        };
        this.moveJoy(p);
      } else {
        let best = this.buttons[0];
        for (const b of this.buttons) {
          if (Math.hypot(p.x - b.x, p.y - b.y) - b.r < Math.hypot(p.x - best.x, p.y - best.y) - best.r) best = b;
        }
        this.touches.set(p.id, best.role);
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.touches.get(p.id) === 'joy') this.moveJoy(p);
    });
    const up = (p: Phaser.Input.Pointer) => {
      if (this.touches.get(p.id) === 'joy') this.joy.active = false;
      this.touches.delete(p.id);
    };
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up);
  }

  private moveJoy(p: Phaser.Input.Pointer): void {
    let dx = p.x - this.joy.bx;
    let dy = p.y - this.joy.by;
    const d = Math.hypot(dx, dy);
    if (d > JOY_R) { dx = (dx / d) * JOY_R; dy = (dy / d) * JOY_R; }
    this.joy.dx = dx;
    this.joy.dy = dy;
  }

  private touchHeld(role: TouchRole): boolean {
    for (const r of this.touches.values()) if (r === role) return true;
    return false;
  }

  private readInput(): PlayerInput {
    const k = this.keys;
    let mx = 0;
    let my = 0;
    // e.code is the physical key, so KeyW/KeyA are Z/Q on a French keyboard.
    if (k.has('ArrowLeft') || k.has('KeyA')) mx -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) mx += 1;
    if (k.has('ArrowUp') || k.has('KeyW')) my -= 1;
    if (k.has('ArrowDown') || k.has('KeyS')) my += 1;
    if (this.joy.active) {
      const len = Math.hypot(this.joy.dx, this.joy.dy) / JOY_R;
      if (len > 0.15) {
        // Full speed from 65% of the stick travel: small thumbs do not reach the edge.
        const m = Math.min(1, len / 0.65) / len;
        mx = (this.joy.dx / JOY_R) * m;
        my = (this.joy.dy / JOY_R) * m;
      }
    }
    return {
      mx, my,
      shoot: k.has('Space') || this.touchHeld('shoot'),
      slide: k.has('ShiftLeft') || k.has('ShiftRight') || this.touchHeld('slide'),
      special: k.has('KeyE') || this.touchHeld('special'),
    };
  }

  // --------------------------------------------------------------- layout

  private layout(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.layoutW = w;
    this.world.x = (w - F.w) / 2;
    if (this.pitchW !== w) {
      this.pitchW = w;
      this.pitch.clear();
      drawStadium(this.pitch, w, this.pitchTheme);
    }
    this.scoreText.setPosition(w / 2, 36);
    this.clockText.setPosition(w / 2, 79);
    this.bigText.setPosition(w / 2, h / 2 - 20);
    this.netText.setPosition(w / 2, 148);
    this.pauseBtn.x = 54;
    this.pauseBtn.y = 48;
    this.muteBtn.x = 122;
    this.muteBtn.y = 48;
    this.muteIcon?.setPosition(this.muteBtn.x, this.muteBtn.y);
    // Turning the phone changes the size, so these panels are rebuilt to fit.
    if (this.pauseLayer) {
      const wasPaused = this.pauseLayer.visible;
      const wasHelp = this.helpLayer.visible;
      destroyLayer(this.pauseLayer);
      destroyLayer(this.helpLayer);
      this.buildPauseMenu();
      this.buildHelp();
      showLayer(this.pauseLayer, wasPaused);
      showLayer(this.helpLayer, wasHelp);
    }
    this.abilityText.setPosition(w / 2, h / 2 + 120);
    // Kept in the bottom-right corner, clear of the goal mouth.
    const [shoot, slide, special] = this.buttons;
    shoot.x = w - 110; shoot.y = h - 112;
    slide.x = w - 248; slide.y = h - 78;
    special.x = w - 142; special.y = h - 248;
    for (const b of this.buttons) b.icon.setPosition(b.x, b.y);
  }

  // ----------------------------------------------------------------- loop

  update(_time: number, deltaMs: number): void {
    if (this.scale.width !== this.layoutW) this.layout();

    const s = this.state;
    if (this.paused && this.role === 'solo') {
      this.draw();
      return;
    }
    const input = this.readInput();

    if (this.role === 'guest') {
      (this.link as GuestLink | null)?.sendInput(input);
      this.applyRemote();
      this.draw();
      return;
    }

    if (s.phase !== 'over') {
      this.acc += Math.min(deltaMs / 1000, 0.1);
      const events: SimEvent[] = [];
      const inputs = this.role === 'host' ? [input, this.remoteInput] : [input];
      while (this.acc >= STEP) {
        s.events = [];
        step(s, inputs, STEP);
        events.push(...s.events);
        this.acc -= STEP;
      }
      for (const e of events) this.onEvent(e);
      // Publish the match about 30 times a second, and always on a kick-off,
      // a goal or the final whistle so the other phone never misses one.
      if (this.role === 'host') {
        const changed = s.phase !== this.sentPhase;
        if (++this.snapTick % 2 === 0 || changed || events.length > 0) {
          (this.link as HostLink).sendSnapshot(s, events);
          this.sentPhase = s.phase;
        }
      }
    }
    this.draw();
  }

  /** Draw the host's match, sliding between the last two updates so it stays smooth. */
  private applyRemote(): void {
    const sample = this.snaps.sample();
    if (!sample) return;
    const { a, b, k } = sample;
    const s = this.state;
    const mix = (x: number, y: number) => x + (y - x) * k;
    // A big jump means a goal reset or a hiccup: snap instead of sliding across the pitch.
    const far = (x: number, y: number) => Math.abs(y - x) > 260;

    s.phase = b.phase;
    s.phaseT = b.phaseT;
    s.clock = b.clock;
    s.score = [b.score[0], b.score[1]];
    s.teams[0].meter = b.meters[0];
    s.teams[1].meter = b.meters[1];
    s.controlled = b.controlled.slice();
    s.ball.x = far(a.ball.x, b.ball.x) ? b.ball.x : mix(a.ball.x, b.ball.x);
    s.ball.y = far(a.ball.y, b.ball.y) ? b.ball.y : mix(a.ball.y, b.ball.y);
    s.ball.spin = b.ball.spin;
    s.ball.power = b.ball.power;
    s.ball.owner = b.ball.owner;
    s.pickups = b.pickups.map((p) => ({ x: p.x, y: p.y, born: 0, alive: true }));
    b.players.forEach((np, i) => {
      const p = s.players[i];
      const op = a.players[i] ?? np;
      if (!p) return;
      p.x = far(op.x, np.x) ? np.x : mix(op.x, np.x);
      p.y = far(op.y, np.y) ? np.y : mix(op.y, np.y);
      p.fx = np.fx; p.fy = np.fy;
      p.charge = np.charge; p.slideT = np.slideT; p.stunT = np.stunT;
      p.turboT = np.turboT; p.giantT = np.giantT; p.superSlide = np.superSlide;
      p.magnetT = np.magnetT;
    });
    s.walls = b.walls.map((w) => ({ ...w }));
    if (s.phase === 'over' && !this.endLayer.visible) this.showEnd();
  }

  private onEvent(e: SimEvent): void {
    switch (e.type) {
      case 'kick':
        sfx.kick(Math.min(1, e.power));
        if (e.power > 0.75) this.cameras.main.shake(90, 0.004);
        this.dust.explode(4 + Math.round(e.power * 6), e.x, e.y);
        break;
      case 'pass':
        sfx.pass();
        break;
      case 'bounce':
        sfx.bounce();
        break;
      case 'save':
        // A save in the half the player defends is their keeper's.
        if ((e.x < F.w / 2) === (this.myTeam === 0)) this.tally.saves += 1;
        sfx.save();
        sfx.ooh();
        this.dust.explode(8, e.x, e.y);
        this.fx.push({ x: e.x, y: e.y, age: 0, life: 0.4, kind: 'ring', color: 0xffffff, size: 90 });
        break;
      case 'slide': {
        sfx.slide();
        this.dust.explode(10, e.x, e.y);
        // Leave a streak on the grass, pointing the way the slide is going.
        const sl = this.state.players.find((q) => q.slideT > 0 && Math.hypot(q.x - e.x, q.y - e.y) < 46);
        this.marks.push({ x: e.x, y: e.y, fx: sl?.fx ?? 1, fy: sl?.fy ?? 0, age: 0 });
        if (this.marks.length > 14) this.marks.shift();
        break;
      }
      case 'stun':
        // A tackle counts for the side that made it, whoever was knocked over.
        if (e.by === this.myTeam) this.tally.tackles += 1;
        sfx.stun();
        this.dust.explode(14, e.x, e.y);
        this.cameras.main.shake(140, 0.005);
        this.fx.push({ x: e.x, y: e.y, age: 0, life: 0.35, kind: 'burst', color: 0xffe14d, size: 60 });
        break;
      case 'pickup':
        sfx.pickup();
        this.confetti.explode(18, e.x, e.y);
        break;
      case 'ready':
        if (e.team === this.myTeam) sfx.ready();
        break;
      case 'ability':
        if (e.team === this.myTeam) this.tally.abilities += 1;
        if (e.kind === 'cannon') this.lastCannon = { team: e.team, t: this.time.now };
        if (e.kind === 'banana') this.lastBanana = { team: e.team, t: this.time.now };
        this.onAbility(e.kind, e.team, e.x, e.y);
        break;
      case 'whistle':
        sfx.whistle();
        this.bigText.setVisible(false);
        break;
      case 'goal': {
        const mine = e.team === this.myTeam;
        if (mine) {
          this.tally.goals += 1;
          // A goal within a couple of seconds of our cannon counts as one.
          if (this.lastCannon.team === this.myTeam && this.time.now - this.lastCannon.t < 2200) {
            this.tally.cannonGoals += 1;
          }
          if (this.lastBanana.team === this.myTeam && this.time.now - this.lastBanana.t < 2600) {
            this.tally.bananaGoals += 1;
          }
        } else {
          this.tally.conceded += 1;
        }
        // The stadium roar takes the soundtrack's place; the small synth
        // jingles would only muddy it.
        goalRoar();
        if (!musicOn()) { if (mine) sfx.goal(); else sfx.conceded(); }
        this.bulge = { side: e.team === 0 ? 1 : -1, t: 0.9 };
        this.refreshHud();
        this.cameras.main.shake(260, 0.008);
        if (mine) {
          this.celebrate(e.x, e.y);
          if (!musicOn()) sfx.cheer();
        } else if (!musicOn()) {
          sfx.groan();
        }
        // A little zoom punch, and the scorers jump for joy.
        const cam = this.cameras.main;
        cam.zoomTo(1.07, 160, 'Sine.easeOut');
        this.time.delayedCall(700, () => cam.zoomTo(1, 320, 'Sine.easeInOut'));
        this.state.players.forEach((p, i) => {
          if (p.team === e.team && !p.keeper) this.charAnims[i].celebrate = 2.4;
        });
        this.fx.push({ x: e.x, y: e.y, age: 0, life: 0.6, kind: 'ring', color: 0xffe14d, size: 240 });
        this.flash(mine ? 'BUT !' : 'Oups !', mine ? '#ffe14d' : '#ffffff');
        // Who scored it, under the banner.
        const scorer = this.state.players[this.lastOwner];
        if (scorer && scorer.team === e.team) {
          const ch = characterById(scorer.charId);
          this.abilityText.setText(`${ch.face}  ${ch.name} !`).setVisible(true).setAlpha(1).setScale(0.6);
          this.tweens.add({ targets: this.abilityText, scale: 1, duration: 260, ease: 'Back.easeOut' });
          this.tweens.add({ targets: this.abilityText, alpha: 0, delay: 1300, duration: 400 });
        }
        break;
      }
      case 'end':
        sfx.whistleLong();
        if (this.role !== 'guest') this.showEnd();
        break;
    }
  }

  /**
   * The celebration chosen in the album, played after one of our goals. Each
   * one is drawn by code: either an effect over the pitch, or something the
   * scorer does (see drawPlayer).
   */
  private celebrate(x: number, y: number): void {
    const kind = this.celeb.id;
    // Only the three the scorer performs need to be remembered for drawing.
    this.celebFx = kind === 'flip' || kind === 'dance' || kind === 'knees'
      ? { kind, t: 0.001, idx: this.lastOwner }
      : { kind: '', t: 0, idx: -1 };
    switch (kind) {
      case 'flip':
      case 'dance':
      case 'knees':
        // Done by the scorer, with a handful of confetti all the same.
        this.confetti.explode(40, x, y);
        break;
      case 'hearts':
        // Hearts floating up from where the ball went in.
        for (let i = 0; i < 26; i++) {
          this.fx.push({
            x: x + (Math.random() - 0.5) * 220, y: y + (Math.random() - 0.5) * 120,
            age: 0, life: 1.4 + Math.random() * 0.8, kind: 'heart',
            color: Math.random() < 0.5 ? 0xff5c8a : 0xff9ec4,
            size: 12 + Math.random() * 12,
            vx: (Math.random() - 0.5) * 40, vy: -70 - Math.random() * 70,
          });
        }
        break;
      case 'fireworks':
        // Three bursts in a row, high over the pitch.
        for (let i = 0; i < 3; i++) {
          this.time.delayedCall(i * 320, () => {
            const fx2 = F.w / 2 + (Math.random() - 0.5) * 700;
            const fy2 = 120 + Math.random() * 180;
            this.confetti.explode(60, fx2, fy2);
            this.fx.push({
              x: fx2, y: fy2, age: 0, life: 0.7, kind: 'burst',
              color: [0xffe14d, 0x58d6ff, 0xff5c8a][i % 3], size: 150,
            });
            sfx.cannon();
          });
        }
        break;
      default:
        this.confetti.explode(110, x, y);
    }
  }

  private onAbility(kind: AbilityKind, team: 0 | 1, x: number, y: number): void {
    if (kind === 'cannon' || kind === 'banana') {
      sfx.cannon();
      this.cameras.main.flash(140, 255, 220, 140, false);
    }
    else if (kind === 'turbo' || kind === 'magnet') sfx.turbo();
    else if (kind === 'keeper' || kind === 'icewall') sfx.giant();
    else sfx.slide();
    this.flames.explode(26, x, y);
    const colors: Record<AbilityKind, number> = {
      cannon: 0xff9f1c, banana: 0xffe14d,
      tackle: 0x58d6ff, tornado: 0xbfefff,
      turbo: 0xffe14d, magnet: 0xff5c8a,
      keeper: 0xb05cff, icewall: 0x8fe6ff,
    };
    // The tornado reaches further, so its ring is drawn wider.
    const size = kind === 'tornado' ? 300 : kind === 'magnet' ? 240 : 180;
    this.fx.push({ x, y, age: 0, life: 0.5, kind: 'ring', color: colors[kind], size });
    if (team === this.myTeam) {
      this.cameras.main.shake(200, 0.006);
      this.abilityText.setText(ABILITY_NAME[kind]).setVisible(true).setAlpha(1).setScale(0.6);
      this.tweens.add({ targets: this.abilityText, scale: 1, duration: 260, ease: 'Back.easeOut' });
      this.tweens.add({ targets: this.abilityText, alpha: 0, delay: 700, duration: 400 });
    }
  }

  private flash(text: string, color: string): void {
    this.bigText.setText(text).setColor(color).setVisible(true).setScale(0).setAngle(-8);
    this.tweens.add({ targets: this.bigText, scale: 1, angle: 0, duration: 420, ease: 'Back.easeOut' });
    this.time.delayedCall(1800, () => {
      if (this.state.phase !== 'over') this.bigText.setVisible(false);
    });
  }

  private lastScore = '';
  /** The outfit and the ball the player has earned and chosen to wear. */
  private myKit!: Kit;
  private myBall!: BallSkin;
  /** The last player to have the ball, so a goal can be credited by name. */
  private lastOwner = -1;

  private refreshHud(): void {
    const s = this.state;
    const n = (s.players.length - 2) / 2;
    const mine = characterById(s.players[firstOutfield(0, n)].charId);
    const theirs = characterById(s.players[firstOutfield(1, n)].charId);
    const text = `${mine.face} ${s.score[0]}  –  ${s.score[1]} ${theirs.face}`;
    if (text !== this.lastScore) {
      this.lastScore = text;
      this.scoreText.setText(text);
    }
  }

  private showEnd(): void {
    if (this.endLayer.visible) return;
    const s = this.state;
    const w = this.scale.width;
    const h = this.scale.height;
    const mine = this.myTeam;
    const won = s.score[mine] > s.score[1 - mine];
    const draw = s.score[0] === s.score[1];
    if (won) sfx.win(); else if (!draw) sfx.lose();
    if (won) {
      this.confetti.explode(160, F.w / 2, 240);
      this.time.delayedCall(500, () => this.confetti.explode(140, F.w / 2 - 240, 220));
      this.time.delayedCall(950, () => this.confetti.explode(140, F.w / 2 + 240, 220));
    }
    this.bigText.setVisible(false);
    stopMusic();

    // What the match earned, written down before anything is shown.
    this.tally.result = won ? 'win' : draw ? 'draw' : 'lose';
    const r = finishMatch(this.tally);
    // Anything the match unlocked, announced right here: a child should not
    // have to open the album to find out something new arrived.
    const gained = newlyUnlocked(r.before, r.after);
    // Everything shown once the level bar has settled: what the golden balls
    // unlocked, then the trophies this match earned.
    const all = [
      ...gained.map((item) => `🎁 ${LABEL[item.kind]} : ${item.name} !`),
      ...r.trophies.map((tr) => `${tr.icon} Trophée : ${tr.name} !`),
    ];
    // A very good match can unlock half a dozen things at once; past four,
    // the rest is summed up in one line and waits in the album.
    const announce = all.length > 4
      ? [...all.slice(0, 3), `… et ${all.length - 3} autres dans ton album !`]
      : all;

    const pw = 700;
    // Lines get tighter when there are many, and the whole panel is scaled
    // down if it still does not fit the screen.
    const STEP_Y = r.lines.length > 6 ? 27 : 32;
    const ph = 406 + r.lines.length * STEP_Y + announce.length * 34;
    const fit = Math.min(1, (h - 16) / ph);
    this.endLayer.setScale(fit).setPosition((w * (1 - fit)) / 2, (h * (1 - fit)) / 2);
    const top = h / 2 - ph / 2;
    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.55).fillRect(0, 0, w, h);
    panel.fillStyle(0x12612a, 0.96).fillRoundedRect(w / 2 - pw / 2, top, pw, ph, 26);
    panel.lineStyle(6, 0xffffff, 0.9).strokeRoundedRect(w / 2 - pw / 2, top, pw, ph, 26);
    const title = this.add.text(w / 2, top + 54, won ? 'TU AS GAGNÉ !' : draw ? 'ÉGALITÉ !' : 'PERDU…', {
      fontFamily: FONT, fontSize: '52px', fontStyle: 'bold',
      color: won ? '#ffe14d' : '#ffffff', stroke: '#0b3d1a', strokeThickness: 9,
    }).setOrigin(0.5);
    const score = this.add.text(w / 2, top + 116, `${s.score[0]} – ${s.score[1]}`, {
      fontFamily: FONT, fontSize: '52px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#0b3d1a', strokeThickness: 8,
    }).setOrigin(0.5);
    const parts: Phaser.GameObjects.GameObject[] = [panel, title, score];

    // --- what the match earned, one line at a time so it feels like a reward
    const lineStyle = {
      fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#0b3d1a', strokeThickness: 5,
    };
    let y = top + 170;
    const STAGGER = 180;
    r.lines.forEach((l, i) => {
      const left = this.add.text(w / 2 - 270, y, `${l.icon}  ${l.label}`, lineStyle).setOrigin(0, 0.5).setAlpha(0);
      const right = this.add.text(w / 2 + 270, y, `+${l.balls}`, { ...lineStyle, color: '#ffe14d' })
        .setOrigin(1, 0.5).setAlpha(0);
      const delay = 240 + i * STAGGER;
      this.tweens.add({ targets: [left, right], alpha: 1, duration: 150, delay });
      this.time.delayedCall(delay, () => sfx.coin(i));
      parts.push(left, right);
      y += STEP_Y;
    });

    // --- the total, then the level bar filling up
    const afterLines = 240 + r.lines.length * STAGGER;
    y += 14;
    const total = this.add.text(w / 2, y, `⚽ +${r.total} ballons d'or`, {
      fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#ffe14d',
      stroke: '#0b3d1a', strokeThickness: 7,
    }).setOrigin(0.5).setAlpha(0).setScale(0.6);
    this.tweens.add({ targets: total, alpha: 1, scale: 1, duration: 260, delay: afterLines, ease: 'Back.easeOut' });
    parts.push(total);

    y += 54;
    const barX = w / 2 - 198;
    const barW = 450;
    const barH = 26;
    const bar = this.add.graphics();
    const badgeX = w / 2 - 248;
    const lvl = this.add.text(badgeX, y, `${r.levelBefore}`, {
      fontFamily: FONT, fontSize: '32px', fontStyle: 'bold', color: '#12612a',
    }).setOrigin(0.5);
    const anim = { k: levelRatio(r.before), lvl: r.levelBefore };
    const drawBar = (): void => {
      bar.clear();
      bar.fillStyle(0xffe14d, 1).fillCircle(badgeX, y, 30);
      bar.lineStyle(5, 0xffffff, 0.9).strokeCircle(badgeX, y, 30);
      bar.fillStyle(0x0b3d1a, 0.85).fillRoundedRect(barX, y - barH / 2, barW, barH, barH / 2);
      bar.fillStyle(0xffe14d, 1).fillRoundedRect(barX, y - barH / 2, Math.max(barH, barW * anim.k), barH, barH / 2);
      bar.lineStyle(4, 0xffffff, 0.9).strokeRoundedRect(barX, y - barH / 2, barW, barH, barH / 2);
      lvl.setText(`${anim.lvl}`);
    };
    drawBar();
    const hintY = y + 46;
    const hint = this.add.text(w / 2, hintY, '', {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#eaffea',
      stroke: '#0b3d1a', strokeThickness: 5,
    }).setOrigin(0.5).setAlpha(0);
    parts.push(bar, lvl, hint);

    // --- new outfits or balls, shown once the bar has settled.
    const gainTexts = announce.map((label, i) => {
      const t = this.add.text(w / 2, hintY + 38 + i * 34, label, {
          fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#ffe14d',
          stroke: '#0b3d1a', strokeThickness: 6,
        }).setOrigin(0.5).setAlpha(0).setScale(0.7);
      parts.push(t);
      return t;
    });
    const showGains = (): void => {
      gainTexts.forEach((t, i) => {
        this.time.delayedCall(i * 420, () => {
          sfx.levelUp();
          this.confetti.explode(70, F.w / 2, 320);
          this.tweens.add({ targets: t, alpha: 1, scale: 1, duration: 320, ease: 'Back.easeOut' });
        });
      });
    };

    const fillTo = (k: number, duration: number, onDone?: () => void): void => {
      this.tweens.add({
        targets: anim, k, duration, ease: 'Cubic.easeOut',
        onUpdate: drawBar,
        onComplete: () => { drawBar(); onDone?.(); },
      });
    };
    const settle = (): void => {
      const left = ballsToNext(r.after);
      hint.setText(r.levelAfter >= MAX_LEVEL
        ? '🏅 Niveau maxi !'
        : `Plus que ${left} ⚽ avant le niveau ${r.levelAfter + 1}`);
      this.tweens.add({ targets: hint, alpha: 1, duration: 220 });
      showGains();
    };
    this.time.delayedCall(afterLines + 320, () => {
      if (!r.levelUp) {
        fillTo(levelRatio(r.after), 700, settle);
        return;
      }
      // Fill to the top, celebrate the new level, then start the next one.
      fillTo(1, 520, () => {
        sfx.levelUp();
        this.confetti.explode(90, F.w / 2 - 180, 300);
        anim.k = 0;
        anim.lvl = r.levelAfter;
        drawBar();
        lvl.setScale(1.8);
        this.tweens.add({ targets: lvl, scale: 1, duration: 380, ease: 'Back.easeOut' });
        hint.setText(`🎉 Niveau ${r.levelAfter} !`).setColor('#ffe14d').setFontSize(28);
        this.tweens.add({ targets: hint, alpha: 1, duration: 200 });
        this.time.delayedCall(1100, () => {
          hint.setColor('#eaffea').setFontSize(22);
          fillTo(levelRatio(r.after), 520, settle);
        });
      });
    });

    // --- the way out. Only the host can start another match; the guest follows.
    const btnY = top + ph - 62;
    if (this.role !== 'guest') {
      parts.push(bigButton(this, w / 2 - 150, btnY, {
        w: 260, h: 80, label: '↻  Rejouer', color: 0x2f7bff, fontSize: 34,
        onClick: () => this.replayMatch(),
      }));
    }
    parts.push(bigButton(this, w / 2 + (this.role === 'guest' ? 0 : 150), btnY, {
      w: 260, h: 80, label: '☰  Menu', color: 0x4ec76a, fontSize: 34,
      onClick: () => this.quitToMenu(),
    }));
    this.endLayer.add(parts);
    showLayer(this.endLayer, true);
  }

  // ----------------------------------------------------------------- draw

  private draw(): void {
    const g = this.g;
    const s = this.state;
    g.clear();

    const dt = Math.min(0.05, this.game.loop.delta / 1000);
    s.players.forEach((p, i) => stepAnim(this.charAnims[i], p, dt));
    // The scorer celebrates for a second and a half, then plays on.
    if (this.celebFx.t > 0) {
      this.celebFx.t += dt;
      if (this.celebFx.t > 1.5) this.celebFx = { kind: '', t: 0, idx: -1 };
    }

    // Shockwaves and bursts, drawn on the grass under everyone.
    this.fx = this.fx.filter((f) => (f.age += dt) < f.life);
    for (const f of this.fx) {
      const k = f.age / f.life;
      if (f.kind === 'heart') {
        // Floating up, swaying a little, fading out at the end.
        f.x += (f.vx ?? 0) * dt + Math.sin(f.age * 6) * 14 * dt;
        f.y += (f.vy ?? 0) * dt;
        g.fillStyle(f.color, Math.min(1, 2.2 * (1 - k)));
        heart(g, f.x, f.y, f.size);
        continue;
      }
      if (f.kind === 'ring') {
        g.lineStyle(Math.max(2, 10 * (1 - k)), f.color, 0.85 * (1 - k));
        g.strokeCircle(f.x, f.y, 10 + f.size * k);
      } else {
        g.lineStyle(Math.max(2, 6 * (1 - k)), f.color, 0.9 * (1 - k));
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI * 2) / 6 + k;
          const r0 = 10 + f.size * k * 0.5;
          const r1 = r0 + f.size * 0.35;
          g.lineBetween(f.x + Math.cos(ang) * r0, f.y + Math.sin(ang) * r0,
            f.x + Math.cos(ang) * r1, f.y + Math.sin(ang) * r1);
        }
      }
    }

    // Slide streaks, under everything, fading over a few seconds.
    this.marks = this.marks.filter((m) => (m.age += dt) < 3.5);
    for (const m of this.marks) drawSlideMark(g, m.x, m.y, m.fx, m.fy, 1 - m.age / 3.5);

    for (const pk of s.pickups) {
      if (!pk.alive) continue;
      drawPickup(g, pk.x, pk.y, this.time.now);
    }

    // A magnet shows as rings closing in on its owner.
    for (const p of s.players) {
      if (p.magnetT <= 0) continue;
      const k = (this.time.now / 260) % 1;
      for (let r = 0; r < 3; r++) {
        const t = (k + r / 3) % 1;
        g.lineStyle(4, 0xff5c8a, 0.5 * (1 - t));
        g.strokeCircle(p.x, p.y, 20 + 150 * (1 - t));
      }
    }

    for (const w of s.walls) drawIceWall(g, w, this.time.now);

    // Draw from the back of the pitch forward, so nobody is hidden oddly.
    [...s.players.keys()].sort((i, j) => s.players[i].y - s.players[j].y)
      .forEach((i) => this.drawPlayer(g, s.players[i], i));

    const b = s.ball;
    if (b.owner >= 0) this.lastOwner = b.owner;
    if (b.power > 0.3) this.flames.emitParticleAt(b.x, b.y, 2);
    // A streak behind the ball while it travels fast.
    if (Math.hypot(b.vx, b.vy) > 420) {
      this.trail.push({ x: b.x, y: b.y });
      if (this.trail.length > 9) this.trail.shift();
    } else if (this.trail.length) {
      this.trail.shift();
    }
    drawBallTrail(g, this.trail, b.power);
    drawBall(g, b.x, b.y, b.spin, b.power, b.vx, b.vy, this.myBall);

    if (this.bulge.t > 0) {
      this.bulge.t = Math.max(0, this.bulge.t - dt);
      drawNetBulge(g, this.bulge.side, this.bulge.t / 0.9);
    }

    this.drawHud();
  }

  private drawPlayer(g: Phaser.GameObjects.Graphics, p: Player, i: number): void {
    const seat = this.state.controlled.indexOf(i);
    const anim = this.charAnims[i];
    // A celebration the scorer performs: the whole character is turned or
    // swayed, which costs nothing but reads from across the room.
    const c = this.celebFx;
    const mine = c.t > 0 && c.idx === i;
    if (mine) {
      const k = c.t;
      g.save();
      g.translateCanvas(p.x, p.y);
      if (c.kind === 'flip') {
        g.rotateCanvas(k * Math.PI * 2);
        g.translateCanvas(0, -Math.sin(k * Math.PI) * 40);
      } else if (c.kind === 'dance') {
        g.rotateCanvas(Math.sin(k * 22) * 0.34);
        g.translateCanvas(Math.sin(k * 11) * 18, -Math.abs(Math.sin(k * 22)) * 10);
      } else {
        // Knees: leaning back, sliding, with streaks left on the grass.
        g.rotateCanvas(-0.5);
        if (Math.random() < 0.5) {
          this.marks.push({ x: p.x, y: p.y, fx: p.fx, fy: p.fy, age: 0 });
          if (this.marks.length > 14) this.marks.shift();
        }
      }
      g.translateCanvas(-p.x, -p.y);
      anim.celebrate = 1;
    }
    if (p.turboT > 0 && Math.random() < 0.8) this.flames.emitParticleAt(p.x - p.fx * 24, p.y - p.fy * 24, 1);
    if (p.turboT > 0) {
      // Speed lines streaming out behind a turbo.
      const px = -p.fy;
      const py = p.fx;
      g.lineStyle(4, 0xffe14d, 0.55);
      for (const side of [-1, 0, 1]) {
        const ox = px * side * 16;
        const oy = py * side * 16;
        const len = 34 + Math.abs(side) * 10 + Math.sin(this.time.now / 70 + side) * 8;
        g.lineBetween(p.x + ox - p.fx * 26, p.y + oy - p.fy * 26,
          p.x + ox - p.fx * (26 + len), p.y + oy - p.fy * (26 + len));
      }
    }
    if (p.keeper && p.giantT > 0) {
      const pulse = 0.5 + Math.sin(this.time.now / 130) * 0.5;
      g.lineStyle(5, 0xb05cff, 0.3 + pulse * 0.5);
      g.strokeEllipse(p.x, p.y + 14, 120 + pulse * 16, 56 + pulse * 8);
    }
    if (p.slideT > 0 && Math.random() < 0.7) this.dust.emitParticleAt(p.x, p.y + 8, 1);
    drawCharacter(g, p, characterById(p.charId), {
      // Drawn a little larger than they really are, so they read on a phone.
      radius: playerRadius(p) * 1.12,
      controlled: seat === this.seat,
      otherHuman: seat >= 0 && seat !== this.seat,
      anim,
      timeMs: this.time.now,
      charging: p.charge >= 0 ? p.charge / CHARGE_MAX : -1,
      // The outfit is worn by the player's own side only, so the two teams
      // still read at a glance.
      kit: p.team === this.myTeam ? this.myKit : undefined,
    });
    if (mine) g.restore();
  }

  private drawHud(): void {
    const ui = this.ui;
    const s = this.state;
    const w = this.scale.width;
    const h = this.scale.height;
    ui.clear();

    this.refreshHud();
    // Pause button, top-left, clear of the joystick area.
    const pb = this.pauseBtn;
    pb.x = 54;
    pb.y = 48;
    ui.fillStyle(0x0b3d1a, 0.55).fillCircle(pb.x, pb.y, pb.r);
    ui.lineStyle(4, 0xffffff, 0.8).strokeCircle(pb.x, pb.y, pb.r);
    ui.fillStyle(0xffffff, 0.9);
    ui.fillRect(pb.x - 10, pb.y - 12, 7, 24);
    ui.fillRect(pb.x + 3, pb.y - 12, 7, 24);

    // The whole sound, on or off, right next to it.
    const mb = this.muteBtn;
    const loud = !isMuted();
    ui.fillStyle(0x0b3d1a, 0.55).fillCircle(mb.x, mb.y, mb.r);
    ui.lineStyle(4, 0xffffff, loud ? 0.8 : 0.4).strokeCircle(mb.x, mb.y, mb.r);
    this.muteIcon.setText(loud ? '🔊' : '🔇').setAlpha(loud ? 1 : 0.55);

    // Scoreboard: a panel with a colour tab for each team.
    const pw = 372;
    const px = w / 2 - pw / 2;
    ui.fillStyle(0x08240f, 0.72).fillRoundedRect(px, 6, pw, 58, 20);
    ui.lineStyle(4, 0xffffff, 0.75).strokeRoundedRect(px, 6, pw, 58, 20);
    ui.fillStyle(0x2f7bff, 1).fillRoundedRect(px + 12, 16, 18, 38, 8);
    ui.fillStyle(0xff4d4d, 1).fillRoundedRect(px + pw - 30, 16, 18, 38, 8);

    const secs = Math.ceil(s.clock);
    this.clockText.setText(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`);
    const low = secs <= 15 && s.phase !== 'over';
    this.clockText.setColor(low ? '#ffd23f' : '#eaffea');
    // The clock sits in its own little pill under the score.
    const cw = low ? 124 : 108;
    ui.fillStyle(0x08240f, 0.72).fillRoundedRect(w / 2 - cw / 2, 64, cw, 30, 15);
    ui.lineStyle(3, low ? 0xffd23f : 0xffffff, low ? 0.9 : 0.6)
      .strokeRoundedRect(w / 2 - cw / 2, 64, cw, 30, 15);
    this.clockText.setScale(low ? 1 + Math.sin(this.time.now / 160) * 0.06 : 1);

    // Super gauge, with a lightning pip at the end when it is full.
    const meter = s.teams[this.myTeam].meter;
    const bw = 280;
    const bx = w / 2 - bw / 2;
    const by = 100;
    ui.fillStyle(0x08240f, 0.6).fillRoundedRect(bx, by, bw, 18, 9);
    const col = meter >= 1 ? 0xffe14d : 0xb05cff;
    ui.fillStyle(col, 1).fillRoundedRect(bx + 2, by + 2, Math.max(6, (bw - 4) * meter), 14, 7);
    ui.fillStyle(0xffffff, 0.25).fillRoundedRect(bx + 3, by + 3, Math.max(4, (bw - 6) * meter), 5, 3);
    ui.lineStyle(3, 0xffffff, 0.8).strokeRoundedRect(bx, by, bw, 18, 9);
    if (meter >= 1) {
      const pulse = 0.5 + Math.sin(this.time.now / 110) * 0.5;
      ui.lineStyle(4, 0xffe14d, 0.35 + pulse * 0.65).strokeRoundedRect(bx - 4, by - 4, bw + 8, 26, 13);
    }

    if (s.phase === 'kickoff') {
      this.bigText.setText('Prêt ?').setColor('#ffffff').setVisible(true).setScale(0.6).setAngle(0);
    }

    this.hint.setVisible(!this.isTouch);
    for (const b of this.buttons) b.icon.setVisible(this.isTouch);
    if (!this.isTouch && !this.joy.active) {
      this.drawKeyboardHint(w, h);
      return;
    }

    if (this.joy.active) {
      const jx = this.joy.bx;
      const jy = this.joy.by;
      ui.fillStyle(0x000000, 0.22).fillCircle(jx, jy + 4, JOY_R + 3);
      ui.fillStyle(0xffffff, 0.15).fillCircle(jx, jy, JOY_R);
      ui.lineStyle(5, 0xffffff, 0.55).strokeCircle(jx, jy, JOY_R);
      // Four little marks, so a child sees it is a direction pad.
      ui.fillStyle(0xffffff, 0.3);
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        ui.fillCircle(jx + Math.cos(ang) * (JOY_R - 14), jy + Math.sin(ang) * (JOY_R - 14), 4);
      }
      const kx = jx + this.joy.dx;
      const ky = jy + this.joy.dy;
      ui.fillStyle(0x000000, 0.25).fillCircle(kx, ky + 4, 33);
      ui.fillStyle(0xffffff, 0.85).fillCircle(kx, ky, 33);
      ui.fillStyle(0xffffff, 0.45).fillCircle(kx, ky - 8, 20);
    } else {
      ui.lineStyle(5, 0xffffff, 0.28).strokeCircle(150, h - 150, JOY_R);
      ui.fillStyle(0xffffff, 0.3).fillCircle(150, h - 150, 33);
      ui.fillStyle(0xffffff, 0.16).fillCircle(150, h - 158, 20);
    }

    if (!this.isTouch) return;
    const ready = s.teams[this.myTeam].meter >= 1;
    for (const b of this.buttons) {
      const held = this.touchHeld(b.role);
      const isSuper = b.role === 'special';
      const r = held ? b.r * 0.92 : b.r;
      const alpha = isSuper && !ready ? 0.34 : held ? 0.95 : 0.8;
      // A shadow underneath, a lighter cap on top: it looks like a real button.
      ui.fillStyle(0x000000, 0.3).fillCircle(b.x, b.y + (held ? 3 : 7), r);
      ui.fillStyle(b.color, alpha).fillCircle(b.x, b.y, r);
      ui.fillStyle(0xffffff, held ? 0.1 : 0.22).fillEllipse(b.x, b.y - r * 0.38, r * 1.3, r * 0.75);
      ui.lineStyle(5, 0xffffff, isSuper && !ready ? 0.4 : 0.9).strokeCircle(b.x, b.y, r);
      b.icon.setPosition(b.x, b.y + (held ? 3 : 0));
      if (isSuper) {
        b.icon.setText(ABILITY_ICON[abilityFor(s, this.myPlayer)]);
        b.icon.setAlpha(ready ? 1 : 0.4);
        if (ready) {
          const pulse = 0.5 + Math.sin(this.time.now / 110) * 0.5;
          ui.lineStyle(5, 0xffe14d, 0.3 + pulse * 0.7).strokeCircle(b.x, b.y, r + 9);
        }
      }
    }
  }

  private drawKeyboardHint(w: number, h: number): void {
    const ready = this.state.teams[this.myTeam].meter >= 1;
    const kind = abilityFor(this.state, this.myPlayer);
    this.hint
      .setText(`Flèches : bouger   ·   Espace : tirer (tap = passe)   ·   Maj : tacle   ·   E : ${ABILITY_ICON[kind]} ${ready ? 'prêt !' : '…'}`)
      .setPosition(w / 2, h - 22);
  }
}

export { MATCH_TIME, DIFFS, PLAYER_R };
