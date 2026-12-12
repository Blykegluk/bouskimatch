// "Mon album": the collection screen. Outfits, balls and characters — the
// earned ones in colour, the rest behind a veil with how many golden balls
// are missing. Seeing what comes next is half the fun (docs/PROGRESSION.md §3).

import Phaser from 'phaser';
import { sfx, unlockAudio } from './audio';
import { characterById } from './characters';
import {
  BALLS, CHARS, ITEMS, KITS, POWERS, equip, equippedId, nextUnlock, owned, ownedCount,
  powerChosen, type BallSkin, type Item, type Kit,
} from './collection';
import { levelFor, load as loadProgress } from './progress';
import { drawBall, drawCharacter, drawKit, newAnim, previewPlayer, stepAnim } from './render';
import { FONT, bigButton, setButtonLabel } from './ui';

type Tab = 'kit' | 'ball' | 'char' | 'power';

const TABS: { key: Tab; label: string; items: () => Item[] }[] = [
  { key: 'kit', label: '👕 Tenues', items: () => KITS },
  { key: 'ball', label: '⚽ Ballons', items: () => BALLS },
  { key: 'char', label: '🙂 Persos', items: () => CHARS },
  { key: 'power', label: '⚡ Pouvoirs', items: () => POWERS },
];

const COLS = 7;
const CARD_W = 134;
const CARD_H = 116;
const GAP = 12;
const ROWS = [226, 350, 474];
const SHIRT = 0x2f7bff;
const TAB_GAP = 250;

/** The powers shelf: four columns of two, one column per situation. */
const POWER_W = 196;
const POWER_H = 148;
const POWER_ROWS = [252, 418];
const POWER_ICON: Record<string, string> = {
  cannon: '💣', banana: '🍌', tackle: '🥾', tornado: '🌀',
  keeper: '🧤', icewall: '🧊', turbo: '⚡', magnet: '🧲',
};

interface Card {
  item: Item;
  x: number;
  y: number;
  w: number;
  h: number;
}

export class AlbumScene extends Phaser.Scene {
  private balls = 0;
  private tab: Tab = 'kit';
  private cards: Card[] = [];
  private page!: Phaser.GameObjects.Container;
  private art!: Phaser.GameObjects.Graphics;
  private marks!: Phaser.GameObjects.Graphics;
  private tabButtons: Phaser.GameObjects.Container[] = [];
  private tabMarks!: Phaser.GameObjects.Graphics;
  private hint!: Phaser.GameObjects.Text;
  /** One animation per character card, so they do not all blink together. */
  private charAnims = new Map<string, ReturnType<typeof newAnim>>();

  constructor() {
    super('album');
  }

  init(data: { tab?: Tab }): void {
    this.tab = data?.tab ?? 'kit';
  }

  create(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const p = loadProgress();
    this.balls = p.balls;
    this.tabButtons = [];

    const bg = this.add.graphics();
    bg.fillStyle(0x0d4a1c, 1).fillRect(0, 0, w, h);
    bg.fillStyle(0x0b3d1a, 0.6).fillRoundedRect(w / 2 - 540, 162, 1080, 394, 28);

    this.add.text(w / 2, 40, 'MON ALBUM', {
      fontFamily: FONT, fontSize: '46px', fontStyle: 'bold', color: '#ffe14d',
      stroke: '#0b3d1a', strokeThickness: 9,
    }).setOrigin(0.5);

    const next = nextUnlock(this.balls);
    const left = next ? `  ·  ${next.name} dans ${next.at - this.balls} ⚽` : '  ·  tout est gagné !';
    this.add.text(w / 2, 76,
      `Niveau ${levelFor(this.balls)}  ·  ⚽ ${this.balls}  ·  ${ownedCount(this.balls)} / ${ITEMS.length} débloqués${left}`, {
        fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#eaffea',
        stroke: '#0b3d1a', strokeThickness: 4,
      }).setOrigin(0.5);

    // --- the three shelves of the album
    this.tabMarks = this.add.graphics();
    TABS.forEach((t, i) => {
      this.tabButtons.push(bigButton(this, w / 2 + (i - (TABS.length - 1) / 2) * TAB_GAP, 124, {
        w: 228, h: 58, label: t.label, color: 0x8c5bd6, fontSize: 25,
        onClick: () => {
          if (this.tab === t.key) return;
          this.tab = t.key;
          this.buildPage();
        },
      }));
    });

    this.art = this.add.graphics();
    this.marks = this.add.graphics();
    this.page = this.add.container(0, 0);

    this.hint = this.add.text(w / 2, 584, 'Touche une case pour la porter', {
      fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#cfe9cf',
      stroke: '#0b3d1a', strokeThickness: 4,
    }).setOrigin(0.5);

    bigButton(this, w / 2, 650, {
      w: 300, h: 72, label: '◀  Retour', color: 0x4ec76a, fontSize: 30,
      onClick: () => this.scene.start('menu'),
    });

    this.buildPage();
    this.cameras.main.fadeIn(180, 0, 0, 0);
  }

  /** The current shelf: its cards, their names and their tap areas. */
  private buildPage(): void {
    const w = this.scale.width;
    this.page.removeAll(true);
    this.cards = [];
    const items = TABS.find((t) => t.key === this.tab)!.items();

    const power = this.tab === 'power';
    this.hint.setText(power
      ? 'Touche un pouvoir : celui du haut ou celui du bas, à toi de choisir'
      : 'Touche une case pour la porter');

    items.forEach((item, i) => {
      // The powers go in four columns of two: the starting power on top, the
      // one that replaces it underneath.
      const cw = power ? POWER_W : CARD_W;
      const ch = power ? POWER_H : CARD_H;
      const row = power ? i % 2 : Math.floor(i / COLS);
      const inRow = power ? items.length / 2 : Math.min(COLS, items.length - row * COLS);
      const col = power ? Math.floor(i / 2) : i % COLS;
      const x = w / 2 + (col - (inRow - 1) / 2) * (cw + GAP);
      const y = power ? POWER_ROWS[row] : ROWS[Math.min(row, ROWS.length - 1)];
      this.cards.push({ item, x, y, w: cw, h: ch });
      const got = owned(item, this.balls);
      this.page.add(this.add.text(x, y + ch / 2 - 10, item.name, {
        fontFamily: FONT, fontSize: power ? '19px' : '15px', fontStyle: 'bold',
        color: got ? '#ffffff' : '#9fc0a4',
        stroke: '#0b3d1a', strokeThickness: 3, align: 'center', wordWrap: { width: cw - 10 },
      }).setOrigin(0.5, 1));
      if (power && got) {
        this.page.add(this.add.text(x, y - 14, POWER_ICON[item.id] ?? '⚡', {
          fontFamily: FONT, fontSize: '58px',
        }).setOrigin(0.5));
      }
      if (!got) {
        // What is missing: the point of a locked case is to want it.
        this.page.add(this.add.text(x, y - 8, `⚽ ${item.at - this.balls}`, {
          fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffe14d',
          stroke: '#0b3d1a', strokeThickness: 5,
        }).setOrigin(0.5));
      }
      const zone = this.add.zone(x, y, cw, ch).setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => this.pick(item));
      this.page.add(zone);
    });

    this.tabMarks.clear();
    TABS.forEach((t, i) => {
      if (t.key !== this.tab) return;
      this.tabMarks.lineStyle(7, 0xffe14d, 1)
        .strokeRoundedRect(w / 2 + (i - (TABS.length - 1) / 2) * TAB_GAP - 122, 124 - 36, 244, 72, 22);
    });
    // Keep the labels honest about what is left to find on each shelf.
    TABS.forEach((t, i) => {
      const got = t.items().filter((it) => owned(it, this.balls)).length;
      setButtonLabel(this.tabButtons[i], `${t.label}  ${got}/${t.items().length}`);
    });
    this.drawCards();
  }

  private pick(item: Item): void {
    unlockAudio();
    if (!owned(item, this.balls)) {
      sfx.lose();
      return;
    }
    sfx.click();
    equip(item);
    this.drawCards();
  }

  private drawCards(): void {
    const g = this.art;
    const m = this.marks;
    g.clear();
    m.clear();
    const worn = equippedId(this.tab === 'power' ? 'kit' : this.tab, this.balls);
    for (const card of this.cards) {
      const got = owned(card.item, this.balls);
      const x0 = card.x - card.w / 2;
      const y0 = card.y - card.h / 2;
      g.fillStyle(got ? 0x1b6b2f : 0x0a3415, got ? 1 : 0.9).fillRoundedRect(x0, y0, card.w, card.h, 16);
      g.lineStyle(3, 0xffffff, got ? 0.45 : 0.18).strokeRoundedRect(x0, y0, card.w, card.h, 16);
      const cy = card.y - 12;
      if (card.item.kind === 'kit') this.kitArt(g, card.item, card.x, cy);
      else if (card.item.kind === 'ball') this.ballArt(g, card.item, card.x, cy);
      else if (card.item.kind === 'char') this.charArt(g, card.item.id, card.x, cy + 10);
      const chosen = card.item.kind === 'power'
        ? powerChosen(card.item, this.balls)
        : worn === card.item.id;
      if (got) {
        if (chosen) {
          m.lineStyle(6, 0xffe14d, 1).strokeRoundedRect(x0 - 2, y0 - 2, card.w + 4, card.h + 4, 18);
        }
      } else {
        // Still drawn, but behind a veil: seeing what is coming is the point
        // of an album, and the number says how far away it is.
        g.fillStyle(0x062b12, 0.76).fillRoundedRect(x0, y0, card.w, card.h, 16);
      }
    }
  }

  /** A little shirt wearing the outfit. */
  private kitArt(g: Phaser.GameObjects.Graphics, k: Kit, x: number, y: number): void {
    const w = 62;
    const h = 56;
    const r = 26;
    // Sleeves first, so it reads as a shirt and not a flag.
    for (const side of [-1, 1]) {
      g.fillStyle(SHIRT, 1).fillRoundedRect(x + side * (w / 2) - (side < 0 ? 12 : 0), y - h / 2 + 4, 12, 22, 5);
    }
    g.fillStyle(SHIRT, 1).fillRoundedRect(x - w / 2, y - h / 2, w, h, 12);
    drawKit(g, k, x, y, w, h, r);
    g.fillStyle(0xffffff, 0.85).fillEllipse(x, y - h / 2 + 5, w * 0.44, 7);
    g.lineStyle(3, 0x16307a, 1).strokeRoundedRect(x - w / 2, y - h / 2, w, h, 12);
  }

  private ballArt(g: Phaser.GameObjects.Graphics, b: BallSkin, x: number, y: number): void {
    g.save();
    g.translateCanvas(x, y);
    g.scaleCanvas(2.1, 2.1);
    drawBall(g, 0, 0, 0.6, 0, 0, 0, b);
    g.restore();
  }

  /** The character itself, drawn exactly as on the pitch but without a shirt. */
  private charArt(g: Phaser.GameObjects.Graphics, id: string, x: number, y: number): void {
    const p = previewPlayer(id, x, y);
    let anim = this.charAnims.get(id);
    if (!anim) {
      anim = newAnim();
      this.charAnims.set(id, anim);
    }
    anim.lastX = x;
    anim.lastY = y;
    drawCharacter(g, p, characterById(id), {
      radius: 23,
      controlled: false,
      otherHuman: false,
      anim,
      timeMs: this.time.now,
      charging: -1,
      jersey: false,
    });
  }

  update(_t: number, deltaMs: number): void {
    // Only the characters move (blinking, antennae, wings), and only on their
    // own shelf, so the other two shelves cost nothing.
    if (this.tab !== 'char') return;
    const dt = Math.min(0.05, deltaMs / 1000);
    for (const card of this.cards) {
      const anim = this.charAnims.get(card.item.id);
      if (anim) stepAnim(anim, previewPlayer(card.item.id, anim.lastX, anim.lastY), dt);
    }
    this.drawCards();
  }
}
