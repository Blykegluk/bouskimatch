// "Mon album": the collection screen. Outfits, balls, characters, powers,
// celebrations, pitches and trophies — the earned ones in colour, the rest
// behind a veil with how many golden balls are missing. Seeing what comes
// next is half the fun (docs/PROGRESSION.md §3).

import Phaser from 'phaser';
import { sfx, unlockAudio } from './audio.ts';
import { characterById } from './characters.ts';
import {
  BALLS, CELEBS, CHARS, ITEMS, KITS, PITCH_ITEMS, POWERS, equip, equippedId, nextUnlock, owned,
  ownedCount, powerChosen, type BallSkin, type Item, type Kit, type PitchItem,
} from './collection.ts';
import { pitchById } from './pitches.ts';
import { levelFor, load as loadProgress, totals } from './progress.ts';
import { TROPHIES, earned, earnedCount, type Totals, type Trophy } from './trophies.ts';
import { drawBall, drawCharacter, drawKit, newAnim, previewPlayer, stepAnim } from './render.ts';
import { openSaveCode } from './savepanel.ts';
import { FONT, bigButton, setButtonLabel } from './ui.ts';

type Tab = 'kit' | 'ball' | 'char' | 'power' | 'celeb' | 'pitch' | 'trophy';

/**
 * The seven shelves. The buttons only carry an icon and a count, so they fit
 * on a phone; the shelf says its own name in the heading underneath.
 */
const TABS: { key: Tab; icon: string; title: string; hint: string; items: () => Item[] }[] = [
  {
    key: 'kit', icon: '👕', title: 'Les tenues', hint: 'Touche une tenue pour la porter',
    items: () => KITS,
  },
  {
    key: 'ball', icon: '⚽', title: 'Les ballons', hint: 'Touche un ballon pour jouer avec',
    items: () => BALLS,
  },
  {
    key: 'char', icon: '🙂', title: 'Les persos', hint: 'Touche un perso pour le choisir',
    items: () => CHARS,
  },
  {
    key: 'power', icon: '⚡', title: 'Les pouvoirs',
    hint: 'Touche un pouvoir : celui du haut ou celui du bas, à toi de choisir',
    items: () => POWERS,
  },
  {
    key: 'celeb', icon: '🎉', title: 'Les célébrations',
    hint: 'Touche une célébration : c’est ce que fera ton perso après un but',
    items: () => CELEBS,
  },
  {
    key: 'pitch', icon: '🏟️', title: 'Les stades', hint: 'Touche un stade pour y jouer',
    items: () => PITCH_ITEMS,
  },
  {
    key: 'trophy', icon: '🏅', title: 'Les trophées',
    hint: 'Les trophées se gagnent en jouant, pas avec des ballons d’or',
    items: () => [],
  },
];

const COLS = 7;
const CARD_W = 134;
const CARD_H = 116;
const GAP = 12;
const ROWS = [234, 356, 478];
const SHIRT = 0x2f7bff;
const TAB_GAP = 158;

/** The powers shelf: four columns of two, one column per situation. */
const POWER_W = 196;
const POWER_H = 148;
const POWER_ROWS = [252, 418];
const POWER_ICON: Record<string, string> = {
  cannon: '💣', banana: '🍌', tackle: '🥾', tornado: '🌀',
  keeper: '🧤', icewall: '🧊', turbo: '⚡', magnet: '🧲',
};

/** The trophies shelf: five columns of two, with what each one takes. */
const TROPHY_W = 198;
const TROPHY_H = 150;
const TROPHY_COLS = 5;

interface Card {
  x: number;
  y: number;
  w: number;
  h: number;
  /** A collection item, or a trophy — a shelf holds one or the other. */
  item?: Item;
  trophy?: Trophy;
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
  private heading!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  /** One animation per character card, so they do not all blink together. */
  private charAnims = new Map<string, ReturnType<typeof newAnim>>();
  private myTotals!: Totals;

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
    this.myTotals = totals(p);
    this.tabButtons = [];

    const bg = this.add.graphics();
    bg.fillStyle(0x0d4a1c, 1).fillRect(0, 0, w, h);
    bg.fillStyle(0x0b3d1a, 0.6).fillRoundedRect(w / 2 - 560, 166, 1120, 400, 28);

    this.add.text(w / 2, 34, 'MON ALBUM', {
      fontFamily: FONT, fontSize: '42px', fontStyle: 'bold', color: '#ffe14d',
      stroke: '#0b3d1a', strokeThickness: 9,
    }).setOrigin(0.5);

    const next = nextUnlock(this.balls);
    const left = next ? `  ·  ${next.name} dans ${next.at - this.balls} ⚽` : '  ·  tout est gagné !';
    this.add.text(w / 2, 68,
      `Niveau ${levelFor(this.balls)}  ·  ⚽ ${this.balls}  ·  ${ownedCount(this.balls)} / ${ITEMS.length}`
      + `  ·  🏅 ${earnedCount(this.myTotals)} / ${TROPHIES.length}${left}`, {
        fontFamily: FONT, fontSize: '19px', fontStyle: 'bold', color: '#eaffea',
        stroke: '#0b3d1a', strokeThickness: 4,
      }).setOrigin(0.5);

    // --- the seven shelves of the album
    this.tabMarks = this.add.graphics();
    TABS.forEach((t, i) => {
      this.tabButtons.push(bigButton(this, this.tabX(i), 114, {
        w: 146, h: 56, label: t.icon, color: 0x8c5bd6, fontSize: 24,
        onClick: () => {
          if (this.tab === t.key) return;
          this.tab = t.key;
          this.buildPage();
        },
      }));
    });

    this.heading = this.add.text(w / 2, 160, '', {
      fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#0b3d1a', strokeThickness: 5,
    }).setOrigin(0.5);

    this.art = this.add.graphics();
    this.marks = this.add.graphics();
    this.page = this.add.container(0, 0);

    this.hint = this.add.text(w / 2, 584, '', {
      fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#cfe9cf',
      stroke: '#0b3d1a', strokeThickness: 4,
    }).setOrigin(0.5);

    bigButton(this, w / 2 - 170, 650, {
      w: 300, h: 72, label: '◀  Retour', color: 0x4ec76a, fontSize: 30,
      onClick: () => this.scene.start('menu'),
    });
    // The save code lives here: this is the screen about the collection.
    bigButton(this, w / 2 + 170, 650, {
      w: 300, h: 72, label: '🔑  Mon code', color: 0x3b7f8c, fontSize: 30,
      onClick: () => {
        this.scene.pause();
        openSaveCode({
          onDone: (changed) => {
            this.scene.resume();
            // A collection that has just arrived has to be drawn again.
            if (changed) this.scene.restart({ tab: this.tab });
          },
        });
      },
    });

    this.buildPage();
    this.cameras.main.fadeIn(180, 0, 0, 0);
  }

  private tabX(i: number): number {
    return this.scale.width / 2 + (i - (TABS.length - 1) / 2) * TAB_GAP;
  }

  /** The current shelf: its cards, their names and their tap areas. */
  private buildPage(): void {
    this.page.removeAll(true);
    this.cards = [];
    const tab = TABS.find((t) => t.key === this.tab)!;
    this.heading.setText(tab.title);
    this.hint.setText(tab.hint);

    if (this.tab === 'trophy') this.buildTrophies();
    else this.buildItems(tab.items());

    this.tabMarks.clear();
    TABS.forEach((t, i) => {
      if (t.key === this.tab) {
        this.tabMarks.lineStyle(7, 0xffe14d, 1)
          .strokeRoundedRect(this.tabX(i) - 81, 114 - 35, 162, 70, 22);
      }
      // Keep the labels honest about what is left to find on each shelf.
      const got = t.key === 'trophy' ? earnedCount(this.myTotals)
        : t.items().filter((it) => owned(it, this.balls)).length;
      const all = t.key === 'trophy' ? TROPHIES.length : t.items().length;
      setButtonLabel(this.tabButtons[i], `${t.icon} ${got}/${all}`);
    });
    this.drawCards();
  }

  private buildItems(items: Item[]): void {
    const w = this.scale.width;
    const power = this.tab === 'power';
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
      if (got && (power || item.kind === 'celeb')) {
        const icon = item.kind === 'celeb' ? item.icon : POWER_ICON[item.id] ?? '⚡';
        this.page.add(this.add.text(x, y - (power ? 14 : 6), icon, {
          fontFamily: FONT, fontSize: power ? '58px' : '46px',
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
  }

  /** The trophies: nothing to pick, only what has been done and what is left. */
  private buildTrophies(): void {
    const w = this.scale.width;
    TROPHIES.forEach((trophy, i) => {
      const row = Math.floor(i / TROPHY_COLS);
      const col = i % TROPHY_COLS;
      const x = w / 2 + (col - (TROPHY_COLS - 1) / 2) * (TROPHY_W + GAP);
      const y = POWER_ROWS[Math.min(row, POWER_ROWS.length - 1)];
      this.cards.push({ trophy, x, y, w: TROPHY_W, h: TROPHY_H });
      const got = earned(trophy, this.myTotals);
      this.page.add(this.add.text(x, y - 40, trophy.icon, {
        fontFamily: FONT, fontSize: '42px',
      }).setOrigin(0.5).setAlpha(got ? 1 : 0.35));
      this.page.add(this.add.text(x, y - 2, trophy.name, {
        fontFamily: FONT, fontSize: '18px', fontStyle: 'bold',
        color: got ? '#ffe14d' : '#cfe9cf', stroke: '#0b3d1a', strokeThickness: 4,
        align: 'center', wordWrap: { width: TROPHY_W - 14 },
      }).setOrigin(0.5));
      const done = Math.min(trophy.value(this.myTotals), trophy.need);
      this.page.add(this.add.text(x, y + 40,
        got ? '✅ Gagné !' : `${trophy.hint}\n${done} / ${trophy.need}`, {
          fontFamily: FONT, fontSize: '15px', fontStyle: 'bold',
          color: got ? '#ffffff' : '#9fc0a4', stroke: '#0b3d1a', strokeThickness: 3,
          align: 'center', wordWrap: { width: TROPHY_W - 14 },
        }).setOrigin(0.5));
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
    const pickable = this.tab !== 'power' && this.tab !== 'trophy';
    const worn = pickable ? equippedId(this.tab as Item['kind'], this.balls) : '';
    for (const card of this.cards) {
      const got = card.trophy
        ? earned(card.trophy, this.myTotals)
        : owned(card.item!, this.balls);
      const x0 = card.x - card.w / 2;
      const y0 = card.y - card.h / 2;
      g.fillStyle(got ? 0x1b6b2f : 0x0a3415, got ? 1 : 0.9).fillRoundedRect(x0, y0, card.w, card.h, 16);
      g.lineStyle(3, 0xffffff, got ? 0.45 : 0.18).strokeRoundedRect(x0, y0, card.w, card.h, 16);
      const cy = card.y - 12;
      const item = card.item;
      if (item?.kind === 'kit') this.kitArt(g, item, card.x, cy);
      else if (item?.kind === 'ball') this.ballArt(g, item, card.x, cy);
      else if (item?.kind === 'char') this.charArt(g, item.id, card.x, cy + 10);
      else if (item?.kind === 'pitch') this.pitchArt(g, item, card.x, cy);
      const chosen = item?.kind === 'power'
        ? powerChosen(item, this.balls)
        : !!item && worn === item.id;
      if (got) {
        if (chosen) {
          m.lineStyle(6, 0xffe14d, 1).strokeRoundedRect(x0 - 2, y0 - 2, card.w + 4, card.h + 4, 18);
        }
      } else if (card.trophy) {
        // A trophy is not bought, so only a light veil: what it takes has to
        // stay readable, it is the whole point of showing it.
        g.fillStyle(0x062b12, 0.3).fillRoundedRect(x0, y0, card.w, card.h, 16);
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

  /** A pitch seen from above, in its own colours: mown grass and a halfway line. */
  private pitchArt(g: Phaser.GameObjects.Graphics, item: PitchItem, x: number, y: number): void {
    const t = pitchById(item.id);
    const w = 96;
    const h = 56;
    g.fillStyle(t.surround, 1).fillRoundedRect(x - w / 2 - 6, y - h / 2 - 5, w + 12, h + 10, 8);
    const stripes = 6;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      const col = t.stripes ? t.stripes[(i * 2) % t.stripes.length] : (i % 2 === 0 ? t.grassA : t.grassB);
      g.fillStyle(col, 1).fillRect(x - w / 2 + i * sw, y - h / 2, sw, h);
    }
    g.lineStyle(2, t.line, t.lineAlpha);
    g.strokeRect(x - w / 2, y - h / 2, w, h);
    g.lineBetween(x, y - h / 2, x, y + h / 2);
    g.strokeCircle(x, y, 10);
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
    // own shelf, so the other shelves cost nothing.
    if (this.tab !== 'char') return;
    const dt = Math.min(0.05, deltaMs / 1000);
    for (const card of this.cards) {
      const anim = this.charAnims.get(card.item!.id);
      if (anim) stepAnim(anim, previewPlayer(card.item!.id, anim.lastX, anim.lastY), dt);
    }
    this.drawCards();
  }
}
