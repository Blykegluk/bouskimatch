// "Mes défis": the three challenges on the list (docs/PROGRESSION.md §5).
//
// Nothing is clickable here: a challenge advances by playing. The screen is
// there so a child knows what to try next, and sees how close it is.

import Phaser from 'phaser';
import { levelFor, load as loadProgress } from './progress.ts';
import { active } from './quests.ts';
import { FONT, bigButton } from './ui.ts';

const ROWS = [250, 374, 498];
const CARD_W = 940;
const CARD_H = 104;

export class DefisScene extends Phaser.Scene {
  constructor() {
    super('defis');
  }

  create(): void {
    const w = this.scale.width;
    const p = loadProgress();
    const list = active();

    const bg = this.add.graphics();
    bg.fillStyle(0x0d4a1c, 1).fillRect(0, 0, w, this.scale.height);

    this.add.text(w / 2, 56, 'MES DÉFIS', {
      fontFamily: FONT, fontSize: '46px', fontStyle: 'bold', color: '#ffe14d',
      stroke: '#0b3d1a', strokeThickness: 9,
    }).setOrigin(0.5);
    this.add.text(w / 2, 102,
      `Niveau ${levelFor(p.balls)}  ·  ⚽ ${p.balls}  ·  trois défis à la fois, jamais de temps limite`, {
        fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#eaffea',
        stroke: '#0b3d1a', strokeThickness: 4,
      }).setOrigin(0.5);
    this.add.text(w / 2, 158, 'Ils avancent tout seuls en jouant. Un défi réussi est remplacé par un nouveau.', {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#0b3d1a', strokeThickness: 5,
    }).setOrigin(0.5);

    const g = this.add.graphics();
    list.forEach((a, i) => {
      const y = ROWS[Math.min(i, ROWS.length - 1)];
      const x0 = w / 2 - CARD_W / 2;
      const y0 = y - CARD_H / 2;
      g.fillStyle(0x1b6b2f, 1).fillRoundedRect(x0, y0, CARD_W, CARD_H, 20);
      g.lineStyle(4, 0xffffff, 0.45).strokeRoundedRect(x0, y0, CARD_W, CARD_H, 20);

      this.add.text(x0 + 56, y, a.quest.icon, { fontFamily: FONT, fontSize: '50px' }).setOrigin(0.5);
      this.add.text(x0 + 112, y - 22, a.quest.label, {
        fontFamily: FONT, fontSize: '27px', fontStyle: 'bold', color: '#ffffff',
        stroke: '#0b3d1a', strokeThickness: 5,
      }).setOrigin(0, 0.5);

      // How far along, as a bar and as a count: a bar alone means nothing at
      // six, and a count alone is less fun to watch fill up.
      const bx = x0 + 112;
      const bw = 560;
      const bh = 22;
      const by = y + 20;
      const k = a.done / a.quest.need;
      g.fillStyle(0x08300f, 0.9).fillRoundedRect(bx, by - bh / 2, bw, bh, bh / 2);
      if (k > 0) {
        g.fillStyle(0xffe14d, 1).fillRoundedRect(bx, by - bh / 2, Math.max(bh, bw * k), bh, bh / 2);
      }
      g.lineStyle(3, 0xffffff, 0.85).strokeRoundedRect(bx, by - bh / 2, bw, bh, bh / 2);
      this.add.text(bx + bw + 14, by, `${a.done} / ${a.quest.need}`, {
        fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#eaffea',
        stroke: '#0b3d1a', strokeThickness: 4,
      }).setOrigin(0, 0.5);

      this.add.text(x0 + CARD_W - 34, y, `+${a.quest.reward} ⚽`, {
        fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#ffe14d',
        stroke: '#0b3d1a', strokeThickness: 6,
      }).setOrigin(1, 0.5);
    });

    bigButton(this, this.scale.width / 2, 622, {
      w: 300, h: 72, label: '◀  Retour', color: 0x4ec76a, fontSize: 30,
      onClick: () => this.scene.start('menu'),
    });
    this.cameras.main.fadeIn(180, 0, 0, 0);
  }
}
