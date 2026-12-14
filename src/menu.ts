import Phaser from 'phaser';
import { sfx, unlockAudio } from './audio.ts';
import { CHARACTERS, characterById, type Character } from './characters.ts';
import { chosenChar, chosenPitch, equip, equippedKit, nextUnlock, ownedChars } from './collection.ts';
import { openLobby } from './lobby.ts';
import { codeFromUrl } from './save.ts';
import { openSaveCode } from './savepanel.ts';
import { ownedPitches, type Pitch } from './pitches.ts';
import { levelFor, levelRatio, load as loadProgress } from './progress.ts';
import { active as activeQuests } from './quests.ts';
import { drawCharacter, drawStadium, newAnim, previewPlayer, stepAnim } from './render.ts';
import { TEAM_SIZES, type Difficulty, type TeamSize } from './sim.ts';
import { FONT, bigButton } from './ui.ts';

const DIFF_LABELS: { key: Difficulty; label: string; color: number }[] = [
  { key: 'easy', label: '😊 Facile', color: 0x4ec76a },
  { key: 'normal', label: '⚽ Normal', color: 0xf2a33c },
  { key: 'champion', label: '🔥 Champion', color: 0xe8524a },
];

const CHAR_Y = 224;
const CHAR_GAP = 128;
/** The card drawn round the chosen character, at the widest spacing. */
const CARD_W = 112;
const DIFF_Y = 340;
const SIZE_Y = 444;
const PITCH_Y = 538;
const PITCH_GAP = 256;
const PLAY_Y = 624;

export class MenuScene extends Phaser.Scene {
  private bgPitch!: Phaser.GameObjects.Graphics;
  private bgVeil!: Phaser.GameObjects.Graphics;
  private portraits!: Phaser.GameObjects.Graphics;
  private portraitAnims: ReturnType<typeof newAnim>[] = [];
  private charPick = 0;
  private diffPick: Difficulty = 'easy';
  private pitchPick = 'stade';
  private sizePick: TeamSize = 2;
  private charMarks: Phaser.GameObjects.Graphics[] = [];
  private diffMarks: Phaser.GameObjects.Graphics[] = [];
  private sizeMarks: Phaser.GameObjects.Graphics[] = [];
  private pitchMarks: Phaser.GameObjects.Graphics[] = [];
  private lobbyOpen = false;
  private relayout?: Phaser.Time.TimerEvent;
  private builtAt = '';
  private myKit = equippedKit(0);
  /** The characters earned so far: the row grows as the album fills up. */
  private roster: Character[] = CHARACTERS.slice(0, 6);
  private charGap = CHAR_GAP;
  /** The pitches earned so far: the row grows as the album fills up. */
  private pitches: Pitch[] = [];
  private pitchGap = PITCH_GAP;

  constructor() {
    super('menu');
  }

  create(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.charMarks = [];
    this.diffMarks = [];
    this.sizeMarks = [];
    this.pitchMarks = [];
    this.lobbyOpen = false;
    const balls = loadProgress().balls;
    this.roster = ownedChars(balls).map((c) => characterById(c.id));
    // Spread them out, but never wider than the screen: twelve still fit.
    this.charGap = Math.min(CHAR_GAP, (w - 240) / Math.max(1, this.roster.length - 1));
    const want = chosenChar(balls).id;
    this.charPick = Math.max(0, this.roster.findIndex((c) => c.id === want));
    this.diffPick = (this.registry.get('diffPick') as Difficulty) ?? 'easy';
    // The pitch is kept in the collection, like the outfit, so the album can
    // set it too — and so a pitch that is not earned falls back to the first.
    this.pitchPick = chosenPitch(balls).id;
    this.pitches = ownedPitches(balls);
    this.pitchGap = Math.min(PITCH_GAP, (w - 120) / Math.max(1, this.pitches.length));
    this.sizePick = (this.registry.get('sizePick') as TeamSize) ?? 2;
    this.myKit = equippedKit(balls);

    // The chosen pitch, drawn behind the menu: picking one shows what it
    // looks like before the match starts.
    this.bgPitch = this.add.graphics();
    this.bgVeil = this.add.graphics();
    this.drawBackdrop();

    this.add.text(w / 2, 52, 'BOUSKIMATCH', {
      fontFamily: FONT, fontSize: '62px', fontStyle: 'bold', color: '#ffe14d',
      stroke: '#0b3d1a', strokeThickness: 11,
    }).setOrigin(0.5);
    this.add.text(w / 2, 94, 'Le foot rigolo', {
      fontFamily: FONT, fontSize: '22px', color: '#eaffea', stroke: '#0b3d1a', strokeThickness: 4,
    }).setOrigin(0.5);

    this.drawProgress();

    // --- characters
    this.label(w / 2, 126, 'Choisis ton perso');

    const n = this.roster.length;
    const x0 = w / 2 - ((n - 1) * this.charGap) / 2;
    const cardW = Math.min(CARD_W, this.charGap - 6);
    // The real characters, drawn the same way as on the pitch.
    this.portraits = this.add.graphics();
    this.portraitAnims = this.roster.map(() => newAnim());
    this.roster.forEach((c, i) => {
      const x = x0 + i * this.charGap;
      this.charMarks.push(this.add.graphics());
      this.add.text(x, CHAR_Y + 28, c.name, {
        fontFamily: FONT, fontSize: n > 8 ? '15px' : '19px', color: '#ffffff',
        stroke: '#0b3d1a', strokeThickness: 4,
      }).setOrigin(0.5);
      // The tap area matches the frame drawn around the chosen character.
      const zone = this.add.zone(x, CHAR_Y - 21, cardW, 126).setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => {
        unlockAudio();
        sfx.click();
        this.charPick = i;
        equip({ kind: 'char', id: c.id, name: c.name, at: c.at ?? 0 });
        this.drawMarks();
      });
    });

    // --- difficulty
    this.label(w / 2, DIFF_Y - 46, 'Difficulté');
    DIFF_LABELS.forEach((d, i) => {
      this.diffMarks.push(this.add.graphics());
      bigButton(this, w / 2 + (i - 1) * 248, DIFF_Y, {
        w: 224, h: 58, label: d.label, color: d.color, fontSize: 27,
        onClick: () => { this.diffPick = d.key; this.drawMarks(); },
      });
    });

    // --- how many players a side
    this.label(w / 2, SIZE_Y - 46, 'Joueurs');
    TEAM_SIZES.forEach((size, i) => {
      this.sizeMarks.push(this.add.graphics());
      bigButton(this, w / 2 + (i - 1) * 248, SIZE_Y, {
        w: 224, h: 58, label: `${size} contre ${size}`, color: 0x7a5bd6, fontSize: 27,
        onClick: () => { this.sizePick = size; this.drawMarks(); },
      });
    });

    // --- pitch: the names and icons say it, so no heading here.
    const pw = Math.min(242, this.pitchGap - 8);
    this.pitches.forEach((p, i) => {
      this.pitchMarks.push(this.add.graphics());
      bigButton(this, this.pitchX(i), PITCH_Y, {
        w: pw, h: 56, label: `${p.icon} ${p.name}`, color: 0x3b7f8c,
        fontSize: this.pitches.length > 5 ? 20 : 25,
        onClick: () => {
          this.pitchPick = p.id;
          equip({ kind: 'pitch', id: p.id, name: p.name, icon: p.icon, at: p.at });
          this.drawMarks();
          this.drawBackdrop();
        },
      });
    });

    // The three challenges live on their own screen; the button says how many
    // are already finished so there is a reason to open it.
    const quests = activeQuests();
    const near = quests.filter((q) => q.done > 0).length;
    bigButton(this, w / 2 - 434, PLAY_Y, {
      w: 200, h: 84, label: near > 0 ? `🎯 Mes défis\n${near} commencé${near > 1 ? 's' : ''}` : '🎯 Mes\ndéfis',
      color: 0xd6675b, fontSize: 22,
      onClick: () => {
        this.remember();
        this.scene.start('defis');
      },
    });
    bigButton(this, w / 2 - 208, PLAY_Y, {
      w: 220, h: 84, label: '🎁 Mon\nalbum', color: 0x8c5bd6, fontSize: 25,
      onClick: () => {
        this.remember();
        this.scene.start('album');
      },
    });
    bigButton(this, w / 2 + 68, PLAY_Y, {
      w: 300, h: 84, label: '▶  JOUER SEUL', color: 0x2f7bff, fontSize: 31,
      onClick: () => this.startMatch(),
    });
    bigButton(this, w - 70, 56, {
      w: 76, h: 76, label: '?', color: 0x54705c, fontSize: 40,
      onClick: () => {
        this.registry.set('showHelp', true);
        this.startMatch();
      },
    });
    bigButton(this, w / 2 + 384, PLAY_Y, {
      w: 300, h: 84, label: '👬  JOUER À DEUX', color: 0xe2a32a, fontSize: 29,
      onClick: () => this.openOnline(),
    });

    this.add.text(w / 2, h - 20, 'À deux : chacun son téléphone, avec un code de partie  ·  Ordinateur : flèches, Espace, Maj, E', {
      fontFamily: FONT, fontSize: '17px', color: '#cfe9cf', stroke: '#0b3d1a', strokeThickness: 3,
    }).setOrigin(0.5);

    this.drawMarks();
    this.builtAt = `${w}x${h}`;
    this.cameras.main.fadeIn(220, 0, 0, 0);

    // On a phone the address bar sliding away changes the size of the game.
    // Everything is laid out from that size, so the whole menu is rebuilt —
    // otherwise the buttons end up somewhere else than where they are drawn.
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize, this);
      this.relayout?.remove();
    });

    // A shared link (…?p=CODE) opens the join screen straight away, and a
    // save link (…?s=CODE) offers to take that collection in.
    if (new URLSearchParams(location.search).get('p')) this.openOnline();
    else if (codeFromUrl()) this.openSave(codeFromUrl());
  }

  private pitchX(i: number): number {
    return this.scale.width / 2 + (i - (this.pitches.length - 1) / 2) * this.pitchGap;
  }

  private label(x: number, y: number, text: string): void {
    this.add.text(x, y, text, {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#0b3d1a', strokeThickness: 5,
    }).setOrigin(0.5);
  }

  private onResize(): void {
    // A refresh can fire this without anything actually changing.
    if (this.lobbyOpen || `${this.scale.width}x${this.scale.height}` === this.builtAt) return;
    this.relayout?.remove();
    // Wait for the size to settle: it changes several times in a row.
    this.relayout = this.time.delayedCall(220, () => {
      if (this.lobbyOpen || !this.scene.isActive()) return;
      if (`${this.scale.width}x${this.scale.height}` === this.builtAt) return;
      this.remember();
      this.scene.restart();
    });
  }

  private startMatch(): void {
    this.remember();
    this.scene.start('match', {
      charPick: Math.max(0, CHARACTERS.indexOf(this.roster[this.charPick])),
      difficulty: this.diffPick,
      theme: this.pitchPick,
      size: this.sizePick,
    });
  }

  /** The chosen pitch as wallpaper, dimmed so the buttons stay readable. */
  private drawBackdrop(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.bgPitch.clear();
    drawStadium(this.bgPitch, w, this.pitchPick);
    this.bgPitch.setPosition((w - 1280) / 2, 0);
    this.bgVeil.clear();
    this.bgVeil.fillStyle(0x062b12, 0.52).fillRect(-w, -h, w * 3, h * 3);
  }

  /** The level badge and the bar: what the player has earned so far. */
  private drawProgress(): void {
    const p = loadProgress();
    const lvl = levelFor(p.balls);
    const x = 74;
    const y = 60;
    const bx = 118;
    const bw = 252;
    const bh = 20;
    const g = this.add.graphics();
    g.fillStyle(0x0b3d1a, 0.5).fillRoundedRect(28, 20, 470, 80, 20);
    g.fillStyle(0x08300f, 0.9).fillRoundedRect(bx, y - 10 - bh / 2, bw, bh, bh / 2);
    g.fillStyle(0xffe14d, 1).fillRoundedRect(bx, y - 10 - bh / 2, Math.max(bh, bw * levelRatio(p.balls)), bh, bh / 2);
    g.lineStyle(3, 0xffffff, 0.85).strokeRoundedRect(bx, y - 10 - bh / 2, bw, bh, bh / 2);
    g.fillStyle(0xffe14d, 1).fillCircle(x, y, 32);
    g.lineStyle(5, 0xffffff, 0.9).strokeCircle(x, y, 32);
    this.add.text(x, y, `${lvl}`, {
      fontFamily: FONT, fontSize: '32px', fontStyle: 'bold', color: '#12612a',
    }).setOrigin(0.5);
    const next = nextUnlock(p.balls);
    const tail = next ? `   ·   ${next.name} dans ${next.at - p.balls} ⚽` : '';
    this.add.text(bx, y + 22, `Niveau ${lvl}   ·   ⚽ ${p.balls}${tail}`, {
      fontFamily: FONT, fontSize: '19px', fontStyle: 'bold', color: '#eaffea',
      stroke: '#0b3d1a', strokeThickness: 4,
    }).setOrigin(0, 0.5);
  }

  private remember(): void {
    this.registry.set('charPick', this.charPick);
    this.registry.set('diffPick', this.diffPick);
    this.registry.set('themePick', this.pitchPick);
    this.registry.set('sizePick', this.sizePick);
  }

  /** The save code screen, from a shared link or from the album. */
  private openSave(incoming?: string): void {
    this.remember();
    this.lobbyOpen = true;
    this.scene.pause();
    openSaveCode({
      incoming,
      onDone: (changed) => {
        history.replaceState(null, '', location.pathname);
        this.lobbyOpen = false;
        this.scene.resume();
        // The menu shows the level, the characters and the pitches, so it is
        // rebuilt from scratch when a collection has just arrived.
        if (changed) this.scene.restart();
      },
    });
  }

  private openOnline(): void {
    this.remember();
    this.lobbyOpen = true;
    this.scene.pause();
    openLobby({
      charId: this.roster[this.charPick].id,
      difficulty: this.diffPick,
      theme: this.pitchPick,
      size: this.sizePick,
      onCancel: () => {
        history.replaceState(null, '', location.pathname);
        this.lobbyOpen = false;
        this.scene.resume();
      },
      onPlay: ({ role, link, start }) => {
        history.replaceState(null, '', location.pathname);
        this.lobbyOpen = false;
        this.scene.resume();
        this.scene.start('match', {
          role, link, start, difficulty: start.difficulty,
          charPick: Math.max(0, CHARACTERS.indexOf(this.roster[this.charPick])),
        });
      },
    });
  }

  update(_t: number, deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs / 1000);
    const w = this.scale.width;
    const x0 = w / 2 - ((this.roster.length - 1) * this.charGap) / 2;
    const zoom = Math.min(1, this.charGap / CHAR_GAP);
    this.portraits.clear();
    this.roster.forEach((c, i) => {
      const chosen = i === this.charPick;
      const p = previewPlayer(c.id, x0 + i * this.charGap, CHAR_Y);
      const anim = this.portraitAnims[i];
      anim.lastX = p.x;
      anim.lastY = p.y;
      // The chosen one bounces on the spot; the others just blink.
      if (chosen) anim.celebrate = 1;
      stepAnim(anim, p, dt);
      drawCharacter(this.portraits, p, c, {
        radius: (chosen ? 31 : 27) * zoom,
        controlled: false,
        otherHuman: false,
        anim,
        timeMs: this.time.now,
        charging: -1,
        jersey: false,
        kit: this.myKit,
      });
    });
  }

  private drawMarks(): void {
    const w = this.scale.width;
    const x0 = w / 2 - ((this.roster.length - 1) * this.charGap) / 2;
    const cardW = Math.min(CARD_W, this.charGap - 6);
    this.charMarks.forEach((g, i) => {
      g.clear();
      if (i !== this.charPick) return;
      const cx = x0 + i * this.charGap - cardW / 2;
      g.fillStyle(0xffffff, 0.12).fillRoundedRect(cx, CHAR_Y - 84, cardW, 126, 20);
      g.lineStyle(6, 0xffe14d, 1).strokeRoundedRect(cx, CHAR_Y - 84, cardW, 126, 20);
    });
    const ring = (g: Phaser.GameObjects.Graphics, x: number, y: number, bw: number, bh: number) => {
      g.lineStyle(7, 0xffe14d, 1).strokeRoundedRect(x - bw / 2, y - bh / 2, bw, bh, 22);
    };
    this.diffMarks.forEach((g, i) => {
      g.clear();
      if (DIFF_LABELS[i].key === this.diffPick) ring(g, w / 2 + (i - 1) * 248, DIFF_Y, 240, 72);
    });
    this.sizeMarks.forEach((g, i) => {
      g.clear();
      if (TEAM_SIZES[i] === this.sizePick) ring(g, w / 2 + (i - 1) * 248, SIZE_Y, 240, 72);
    });
    const pw = Math.min(242, this.pitchGap - 8);
    this.pitchMarks.forEach((g, i) => {
      g.clear();
      if (this.pitches[i].id === this.pitchPick) ring(g, this.pitchX(i), PITCH_Y, pw + 16, 72);
    });
  }
}
