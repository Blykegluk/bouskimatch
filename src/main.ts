import Phaser from 'phaser';
import { MenuScene } from './menu';
import { MatchScene } from './scene';

const HEIGHT = 720;
// The pitch is 1280 wide; wider screens just see more grass and get roomier controls.
const gameWidth = () => {
  // A hidden tab can report a 0x0 window; fall back to the base width.
  const ratio = window.innerWidth / window.innerHeight;
  if (!Number.isFinite(ratio) || ratio <= 0) return 1280;
  // Rounded in steps, so the address bar sliding away does not keep
  // changing the size (and with it the position of every button).
  const wide = Phaser.Math.Clamp(HEIGHT * ratio, 1280, 1720);
  return Math.round(wide / 40) * 40;
};

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1f7a35',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: gameWidth(),
    height: HEIGHT,
  },
  input: { activePointers: 4 },
  scene: [MenuScene, MatchScene],
});

// Handle used by the automated browser checks.
(window as unknown as Record<string, unknown>).__game = game;

const resize = () => {
  game.scale.setGameSize(gameWidth(), HEIGHT);
  // Phaser remembers how big its box was; on a phone the browser bars move
  // without always telling it, and then taps land next to the buttons.
  game.scale.refresh();
};
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 250));
const holder = document.getElementById('game');
if (holder && 'ResizeObserver' in window) new ResizeObserver(resize).observe(holder);
window.visualViewport?.addEventListener('resize', resize);

// Fullscreen (and landscape lock where the browser allows it) for phones.
const goFullscreen = () => {
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) {
    el.requestFullscreen()
      .then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape'))
      .catch(() => undefined);
  }
};
// iPhones have no fullscreen in Safari: installing the game to the home
// screen is the only way, so the button explains how instead of failing.
const nav = navigator as Navigator & { standalone?: boolean };
const standalone = nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const canFullscreen = !!document.documentElement.requestFullscreen && document.fullscreenEnabled;
const iosPanel = document.getElementById('ios');
const showIosHelp = () => { if (iosPanel) iosPanel.style.display = 'flex'; };
document.getElementById('iosOk')?.addEventListener('click', () => {
  if (iosPanel) iosPanel.style.display = 'none';
});

const fsButton = document.getElementById('fs');
const touch = window.matchMedia('(pointer: coarse)').matches;
if (fsButton && touch && !standalone && (canFullscreen || iOS)) {
  fsButton.style.display = 'block';
  fsButton.addEventListener('click', canFullscreen ? goFullscreen : showIosHelp);
}
document.getElementById('rotate')?.addEventListener('click', () => {
  if (canFullscreen) goFullscreen();
  else if (iOS && !standalone) showIosHelp();
});

document.addEventListener('contextmenu', (e) => e.preventDefault());

// Locking the phone or switching app pauses a solo match, so the clock does not
// run down while nobody is playing.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  const match = game.scene.getScene('match') as Phaser.Scene & { pauseFromOutside?: () => void };
  if (match?.scene.isActive()) match.pauseFromOutside?.();
});
