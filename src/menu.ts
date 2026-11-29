import Phaser from 'phaser';
import { sfx, unlockAudio } from './audio';
import { CHARACTERS } from './characters';
import { equippedKit, nextUnlock } from './collection';
import { openLobby } from './lobby';
import { PITCHES } from './pitches';
import { levelFor, levelRatio, load as loadProgress } from './progress';
import { drawCharacter, drawStadium, newAnim, previewPlayer, stepAnim } from './render';
import { TEAM_SIZES, type Difficulty, type TeamSize } from './sim';
import { FONT, bigButton } from './ui';

const DIFF_LABELS: { key: Difficulty; label: string; color: number }[] = [
  { key: 'easy', label: '😊 Facile', color: 0x4ec76a },
  { key: 'normal', label: '⚽ Normal', color: 0xf2a33c },
  { key: 'champion', label: '🔥 Champion', color: 0xe8524a },
];

const CHAR_Y = 224;
const CHAR_GAP = 128;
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
    this.charPick = (this.registry.get('charPick') as number) ?? 0;
    this.diffPick = (this.registry.get('diffPick') as Difficulty) ?? 'easy';
    this.pitchPick = (this.registry.get('themePick') as string) ?? 'stade';
    this.sizePick = (this.registry.get('sizePick') as TeamSize) ?? 2;
    this.myKit = equippedKit(loadProgress().balls);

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
    bigButton(this, 140, 136, {
      w: 224, h: 56, label: '🎁 Mon album', color: 0x8c5bd6, fontSize: 23,
      onClick: () => {
        this.remember();
        this.scene.start('album');
      },
    });

    // --- characters
    this.label(w / 2, 126, 'Choisis ton perso');

    const n = CHARACTERS.length;
    const x0 = w / 2 - ((n - 1) * CHAR_GAP) / 2;
    // The real characters, drawn the same way as on the pitch.
    this.portraits = this.add.graphics();
    this.portraitAnims = CHARACTERS.map(() => newAnim());
    CHARACTERS.forEach((c, i) => {
      const x = x0 + i * CHAR_GAP;
      this.charMarks.push(this.add.graphics());
      this.add.text(x, CHAR_Y + 28, c.name, {
        fontFamily: FONT, fontSize: '19px', color: '#ffffff', stroke: '#0b3d1a', strokeThickness: 4,
      }).setOrigin(0.5);
      // The tap area matches the frame drawn around the chosen character.
      const zone = this.add.zone(x, CHAR_Y - 21, 112, 126).setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => {
        unlockAudio();
        sfx.click();
        this.charPick = i;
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
    PITCHES.forEach((p, i) => {
      this.pitchMarks.push(this.add.graphics());
      bigButton(this, w / 2 + (i - (PITCHES.length - 1) / 2) * PITCH_GAP, PITCH_Y, {
        w: 242, h: 56, label: `${p.icon} ${p.name}`, color: 0x3b7f8c, fontSize: 25,
        onClick: () => { this.pitchPick = p.id; this.drawMarks(); this.drawBackdrop(); },
      });
    });

    bigButton(this, w / 2 - 190, PLAY_Y, {
      w: 320, h: 84, label: '▶  JOUER SEUL', color: 0x2f7bff, fontSize: 33,
      onClick: () => this.startMatch(),
    });
    bigButton(this, w - 70, 56, {
      w: 76, h: 76, label: '?', color: 0x54705c, fontSize: 40,
      onClick: () => {
        this.registry.set('showHelp', true);
        this.startMatch();
      },
    });
    bigButton(this, w / 2 + 190, PLAY_Y, {
      w: 320, h: 84, label: '👬  JOUER À DEUX', color: 0xe2a32a, fontSize: 33,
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

    // A shared link (…?p=CODE) opens the join screen straight away.
    if (new URLSearchParams(location.search).get('p')) this.openOnline();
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
      charPick: this.charPick,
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

  private openOnline(): void {
    this.remember();
    this.lobbyOpen = true;
    this.scene.pause();
    openLobby({
      charId: CHARACTERS[this.charPick].id,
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
        this.scene.start('match', { role, link, start, charPick: this.charPick, difficulty: start.difficulty });
      },
    });
  }

  update(_t: number, deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs / 1000);
    const w = this.scale.width;
    const x0 = w / 2 - ((CHARACTERS.length - 1) * CHAR_GAP) / 2;
    this.portraits.clear();
    CHARACTERS.forEach((c, i) => {
      const chosen = i === this.charPick;
      const p = previewPlayer(c.id, x0 + i * CHAR_GAP, CHAR_Y);
      const anim = this.portraitAnims[i];
      anim.lastX = p.x;
      anim.lastY = p.y;
      // The chosen one bounces on the spot; the others just blink.
      if (chosen) anim.celebrate = 1;
      stepAnim(anim, p, dt);
      drawCharacter(this.portraits, p, c, {
        radius: chosen ? 31 : 27,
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
    const x0 = w / 2 - ((CHARACTERS.length - 1) * CHAR_GAP) / 2;
    this.charMarks.forEach((g, i) => {
      g.clear();
      if (i !== this.charPick) return;
      g.fillStyle(0xffffff, 0.12).fillRoundedRect(x0 + i * CHAR_GAP - 56, CHAR_Y - 84, 112, 126, 20);
      g.lineStyle(6, 0xffe14d, 1).strokeRoundedRect(x0 + i * CHAR_GAP - 56, CHAR_Y - 84, 112, 126, 20);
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
    this.pitchMarks.forEach((g, i) => {
      g.clear();
      if (PITCHES[i].id === this.pitchPick) {
        ring(g, w / 2 + (i - (PITCHES.length - 1) / 2) * PITCH_GAP, PITCH_Y, 258, 72);
      }
    });
  }
}
