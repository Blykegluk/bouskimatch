// The match soundtrack, and the goal roar that takes its place for a moment.
// Both are plain audio files in `public/`, so they are fetched only when a
// match starts and never weigh on the first load of the game.

import { isMuted, onMute } from './audio.ts';

const KEY = 'bm-music';
// Served from `public/`, next to the page itself.
const URL_MUSIC = new URL('music.mp3', document.baseURI).href;
const URL_GOAL = new URL('goal.mp3', document.baseURI).href;
const VOLUME = 0.42;

let music: HTMLAudioElement | null = null;
let roar: HTMLAudioElement | null = null;
/** True between the kick-off and leaving the match. */
let inMatch = false;
/** True while the goal roar is taking the soundtrack's place. */
let roaring = false;
let resumeTimer = 0;

let on = true;
try {
  on = localStorage.getItem(KEY) !== '0';
} catch {
  // Private browsing: start with the music on.
}

export function musicOn(): boolean {
  return on;
}

/** The soundtrack plays only if it is wanted *and* the game is not muted. */
function audible(): boolean {
  return on && !isMuted();
}

// Cutting the sound cuts everything, the soundtrack included; turning it back
// on starts the music again if the match is still running.
onMute((muted) => {
  if (muted) {
    music?.pause();
    roar?.pause();
    return;
  }
  if (inMatch && on && !roaring) startMusic();
});

function get(url: string, loop: boolean): HTMLAudioElement {
  const a = new Audio(url);
  a.loop = loop;
  a.volume = VOLUME;
  a.preload = 'auto';
  a.setAttribute('playsinline', '');
  a.style.display = 'none';
  // In the page rather than floating free: some phone browsers treat a
  // detached player as throwaway and stop it when the page is touched.
  document.body.appendChild(a);
  return a;
}

/** Browsers refuse to play before a tap; every caller comes from one. */
function play(a: HTMLAudioElement): void {
  const p = a.play();
  if (p && typeof p.catch === 'function') p.catch(() => undefined);
}

export function setMusicOn(v: boolean): void {
  on = v;
  try {
    localStorage.setItem(KEY, v ? '1' : '0');
  } catch {
    // Nothing to remember it with; the setting lasts for this match.
  }
  if (!v) {
    music?.pause();
    roar?.pause();
    return;
  }
  if (inMatch && !roaring) startMusic();
}

export function startMusic(): void {
  inMatch = true;
  if (!audible()) return;
  if (!music) music = get(URL_MUSIC, true);
  music.volume = VOLUME;
  play(music);
}

export function stopMusic(): void {
  inMatch = false;
  roaring = false;
  window.clearTimeout(resumeTimer);
  if (music) {
    music.pause();
    music.currentTime = 0;
  }
  roar?.pause();
}

/** The pause screen silences the match without forgetting the setting. */
export function holdMusic(held: boolean): void {
  if (!inMatch) return;
  if (held) {
    music?.pause();
    return;
  }
  if (audible() && !roaring) play(music ?? (music = get(URL_MUSIC, true)));
}

/**
 * A goal: the crowd roar takes the soundtrack's place, and the soundtrack
 * picks up where it left off once the roar is over.
 */
export function goalRoar(): void {
  if (!audible()) return;
  if (!roar) roar = get(URL_GOAL, false);
  roaring = true;
  music?.pause();
  roar.currentTime = 0;
  roar.volume = Math.min(1, VOLUME * 1.6);
  play(roar);
  const back = (): void => {
    if (!roaring) return;
    roaring = false;
    window.clearTimeout(resumeTimer);
    if (audible() && inMatch) play(music ?? (music = get(URL_MUSIC, true)));
  };
  roar.onended = back;
  // Belt and braces: resume even if the file never reports its end.
  window.clearTimeout(resumeTimer);
  const wait = Number.isFinite(roar.duration) && roar.duration > 0 ? roar.duration * 1000 + 400 : 9000;
  resumeTimer = window.setTimeout(back, wait);
}
