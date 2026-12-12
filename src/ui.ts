import Phaser from 'phaser';
import { sfx, unlockAudio } from './audio.ts';

export const FONT = "'Trebuchet MS', 'Arial Rounded MT Bold', Arial, sans-serif";

export interface ButtonOpts {
  w: number;
  h: number;
  label: string;
  color: number;
  fontSize?: number;
  onClick: () => void;
}

/** A big, rounded, kid-sized button that reacts clearly to a tap. */
export function bigButton(scene: Phaser.Scene, x: number, y: number, o: ButtonOpts): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const draw = (pressed: boolean) => {
    g.clear();
    const dy = pressed ? 4 : 0;
    g.fillStyle(0x000000, 0.25).fillRoundedRect(-o.w / 2, -o.h / 2 + 7, o.w, o.h, 18);
    g.fillStyle(o.color, 1).fillRoundedRect(-o.w / 2, -o.h / 2 + dy, o.w, o.h, 18);
    g.lineStyle(5, 0xffffff, 0.9).strokeRoundedRect(-o.w / 2, -o.h / 2 + dy, o.w, o.h, 18);
  };
  draw(false);
  const t = scene.add.text(0, 0, o.label, {
    fontFamily: FONT, fontSize: `${o.fontSize ?? 34}px`, fontStyle: 'bold',
    color: '#ffffff', stroke: '#00000055', strokeThickness: 4, align: 'center',
  }).setOrigin(0.5);
  c.add([g, t]);
  c.setSize(o.w, o.h);
  // The tap area is a plain zone laid over the button rather than the
  // container itself: containers turned out not to catch taps reliably,
  // which is what made the menu feel like it had to be aimed at.
  const hit = scene.add.zone(x, y, o.w + 8, o.h + 8).setInteractive({ useHandCursor: true });
  c.setData('hit', hit);
  const release = () => { draw(false); t.y = 0; };
  hit.on('pointerdown', () => { draw(true); t.y = 4; });
  hit.on('pointerout', release);
  hit.on('pointerupoutside', release);
  hit.on('pointerup', () => {
    release();
    unlockAudio();
    sfx.click();
    o.onClick();
  });
  return c;
}

/**
 * Buttons keep their tap zone outside the layer they are drawn in, so hiding
 * or throwing away a panel has to take the zones with it.
 */
function zonesOf(layer: Phaser.GameObjects.Container): Phaser.GameObjects.Zone[] {
  return layer.list
    .map((o) => (o as Phaser.GameObjects.Container).getData?.('hit') as Phaser.GameObjects.Zone | undefined)
    .filter((z): z is Phaser.GameObjects.Zone => !!z);
}

export function showLayer(layer: Phaser.GameObjects.Container, visible: boolean): void {
  layer.setVisible(visible);
  for (const z of zonesOf(layer)) {
    z.setVisible(visible);
    if (visible) z.setInteractive({ useHandCursor: true });
    else z.disableInteractive();
  }
}

export function destroyLayer(layer: Phaser.GameObjects.Container): void {
  for (const z of zonesOf(layer)) z.destroy();
  layer.destroy(true);
}

export function setButtonLabel(c: Phaser.GameObjects.Container, label: string): void {
  const t = c.list.find((o) => o instanceof Phaser.GameObjects.Text) as Phaser.GameObjects.Text | undefined;
  t?.setText(label);
}
