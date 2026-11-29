// "Mon album": the collection screen. Every outfit and every ball, the earned
// ones in colour, the rest as silhouettes with how many golden balls are
// missing — seeing what comes next is half the fun (docs/PROGRESSION.md §3).

import Phaser from 'phaser';
import { sfx, unlockAudio } from './audio';
import {
  BALLS, ITEMS, KITS, equip, equippedId, nextUnlock, owned, ownedCount,
  type BallSkin, type Item, type Kit,
} from './collection';
import { levelFor, load as loadProgress } from './progress';
import { drawBall, drawKit } from './render';
import { FONT, bigButton } from './ui';

const COLS = 7;
const CARD_W = 134;
const CARD_H = 112;
const GAP = 12;
const SHIRT = 0x2f7bff;

interface Card {
  item: Item;
  x: number;
  y: number;
}

export class AlbumScene extends Phaser.Scene {
  private balls = 0;
  private cards: Card[] = [];
  private art!: Phaser.GameObjects.Graphics;
  private marks!: Phaser.GameObjects.Graphics;

  constructor() {
    super('album');
  }

  create(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const p = loadProgress();
    this.balls = p.balls;
    this.cards = [];

    const bg = this.add.graphics();
    bg.fillStyle(0x0d4a1c, 1).fillRect(0, 0, w, h);
    bg.fillStyle(0x0b3d1a, 0.6).fillRoundedRect(w / 2 - 540, 96, 1080, 528, 28);

    this.add.text(w / 2, 40, 'MON ALBUM', {
      fontFamily: FONT, fontSize: '46px', fontStyle: 'bold', color: '#ffe14d',
      stroke: '#0b3d1a', strokeThickness: 9,
    }).setOrigin(0.5);

    const next = nextUnlock(this.balls);
    const left = next ? `  ·  ${next.name} dans ${next.at - this.balls} ⚽` : '  ·  tout est gagné !';
    this.add.text(w / 2, 76, `Niveau ${levelFor(this.balls)}  ·  ⚽ ${this.balls}  ·  ${ownedCount(this.balls)} / ${ITEMS.length} débloqués${left}`, {
      fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#eaffea',
      stroke: '#0b3d1a', strokeThickness: 4,
    }).setOrigin(0.5);

    this.art = this.add.graphics();
    this.marks = this.add.graphics();

    this.section(w, 'Tenues', 110, KITS, [172, 294]);
    this.section(w, 'Ballons', 368, BALLS, [430, 552]);

    bigButton(this, w / 2, 668, {
      w: 300, h: 72, label: '◀  Retour', color: 0x4ec76a, fontSize: 30,
      onClick: () => this.scene.start('menu'),
    });

    this.drawCards();
    this.cameras.main.fadeIn(180, 0, 0, 0);
  }

  /** One row of the album: a heading and its cards, laid out on a grid. */
  private section(w: number, title: string, labelY: number, items: Item[], rows: number[]): void {
    this.add.text(w / 2 - 520, labelY, title, {
      fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#0b3d1a', strokeThickness: 5,
    }).setOrigin(0, 0.5);

    items.forEach((item, i) => {
      const row = Math.floor(i / COLS);
      const inRow = Math.min(COLS, items.length - row * COLS);
      const x = w / 2 + (i % COLS - (inRow - 1) / 2) * (CARD_W + GAP);
      const y = rows[Math.min(row, rows.length - 1)];
      this.cards.push({ item, x, y });
      this.add.text(x, y + CARD_H / 2 - 12, item.name, {
        fontFamily: FONT, fontSize: '15px', fontStyle: 'bold',
        color: owned(item, this.balls) ? '#ffffff' : '#9fc0a4',
        stroke: '#0b3d1a', strokeThickness: 3, align: 'center', wordWrap: { width: CARD_W - 10 },
      }).setOrigin(0.5, 1);
      if (!owned(item, this.balls)) {
        // What is missing: the point of a locked case is to want it.
        this.add.text(x, y - 10, `⚽ ${item.at - this.balls}`, {
          fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffe14d',
          stroke: '#0b3d1a', strokeThickness: 5,
        }).setOrigin(0.5);
      }
      const zone = this.add.zone(x, y, CARD_W, CARD_H).setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => this.pick(item));
    });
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
    const wornKit = equippedId('kit', this.balls);
    const wornBall = equippedId('ball', this.balls);
    for (const card of this.cards) {
      const got = owned(card.item, this.balls);
      const x0 = card.x - CARD_W / 2;
      const y0 = card.y - CARD_H / 2;
      g.fillStyle(got ? 0x1b6b2f : 0x0a3415, got ? 1 : 0.9).fillRoundedRect(x0, y0, CARD_W, CARD_H, 16);
      g.lineStyle(3, 0xffffff, got ? 0.45 : 0.18).strokeRoundedRect(x0, y0, CARD_W, CARD_H, 16);
      const cy = card.y - 12;
      if (got) {
        if (card.item.kind === 'kit') this.kitArt(g, card.item, card.x, cy);
        else this.ballArt(g, card.item, card.x, cy);
        const worn = card.item.kind === 'kit' ? wornKit : wornBall;
        if (worn === card.item.id) {
          m.lineStyle(6, 0xffe14d, 1).strokeRoundedRect(x0 - 2, y0 - 2, CARD_W + 4, CARD_H + 4, 18);
        }
      } else {
        // Still drawn, but behind a veil: seeing what is coming is the point
        // of an album, and the number says how far away it is.
        if (card.item.kind === 'kit') this.kitArt(g, card.item, card.x, cy);
        else this.ballArt(g, card.item, card.x, cy);
        g.fillStyle(0x062b12, 0.76).fillRoundedRect(x0, y0, CARD_W, CARD_H, 16);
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
}
