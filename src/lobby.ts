// The "play together" screen. Plain HTML on top of the game, because a phone
// keyboard and a share link are far easier that way than inside the canvas.

import { sfx, unlockAudio } from './audio.ts';
import { el, ensurePanelCss } from './panel.ts';
import { CHARACTERS, makeLineup } from './characters.ts';
import { chosenLoadout } from './collection.ts';
import { load as loadProgress } from './progress.ts';
import { GuestLink, HostLink, type NetError, type NetStatus, type StartMsg, normaliseCode, randomCode } from './net.ts';
import type { Difficulty, MatchMode, TeamLineup } from './sim.ts';

export interface LobbyResult {
  role: 'host' | 'guest';
  link: HostLink | GuestLink;
  start: Omit<StartMsg, 't'>;
}

export interface LobbyOpts {
  charId: string;
  difficulty: Difficulty;
  theme: string;
  size: number;
  onPlay: (r: LobbyResult) => void;
  onCancel: () => void;
}



const STATUS_TEXT: Record<NetStatus, string> = {
  idle: '',
  opening: 'Préparation…',
  waiting: 'Donne le code à ton copain… j’attends qu’il arrive.',
  connecting: 'Connexion au téléphone de ton copain…',
  connected: 'Connecté !',
  closed: 'Connexion perdue.',
  error: 'Ça n’a pas marché.',
};

/** Plain sentences a child can act on. */
const ERROR_TEXT: Record<NetError, string> = {
  'no-such-game': '😕 Pas de partie avec ce code. Vérifie les lettres !',
  'code-taken': 'Ce code est pris, on en prend un autre…',
  offline: '📡 Pas d’internet. Vérifie le wifi et réessaie.',
  timeout: '⏳ Vos deux téléphones n’arrivent pas à se parler. Le plus simple : le même wifi tous les deux.',
  other: '😕 Ça n’a pas marché. Réessaie.',
};

function statusText(s: NetStatus, error?: NetError): string {
  if (s === 'error') return ERROR_TEXT[error ?? 'other'];
  return STATUS_TEXT[s];
}

export function openLobby(opts: LobbyOpts): () => void {
  ensurePanelCss();

  const root = el('div', 'bm-lobby');
  const card = el('div', 'bm-card');
  root.appendChild(card);
  document.body.appendChild(root);

  let link: HostLink | GuestLink | null = null;
  let guestChar = opts.charId;

  const close = () => {
    root.remove();
  };
  const abort = () => {
    link?.close();
    link = null;
    close();
    opts.onCancel();
  };

  const lineups = (hostChar: string, otherChar: string, mode: MatchMode): { home: TeamLineup; away: TeamLineup } => {
    const by = (id: string) => CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
    const mine = by(hostChar);
    const yours = by(otherChar === hostChar ? (CHARACTERS.find((c) => c.id !== hostChar) ?? CHARACTERS[1]).id : otherChar);
    // Side by side needs at least two outfield players, one for each child.
    const n = mode === 'coop' ? Math.max(2, opts.size) : opts.size;
    const used = new Set<string>();
    if (mode === 'coop') {
      return { home: makeLineup([mine, yours], n, used), away: makeLineup([], n, used) };
    }
    return { home: makeLineup([mine], n, used), away: makeLineup([yours], n, used) };
  };

  // ---------------------------------------------------------------- views

  const showChoice = (): void => {
    card.innerHTML = '';
    card.appendChild(el('h2', '', 'Jouer à deux'));
    card.appendChild(el('p', '', 'Chacun sur son téléphone. Un de vous crée la partie, l\'autre entre le code.'));
    const row = el('div', 'bm-row');
    const create = el('button', 'bm-btn green', '🎮 Créer une partie');
    const join = el('button', 'bm-btn', '🔑 Rejoindre');
    const back = el('button', 'bm-btn grey', '◀ Retour');
    create.onclick = () => { unlockAudio(); sfx.click(); showMode(); };
    join.onclick = () => { unlockAudio(); sfx.click(); showJoin(''); };
    back.onclick = () => { sfx.click(); abort(); };
    const row2 = el('div', 'bm-row');
    row2.appendChild(back);
    row.append(create, join);
    card.append(row, row2);
  };

  const showMode = (): void => {
    card.innerHTML = '';
    card.appendChild(el('h2', '', 'Vous jouez comment ?'));
    const row = el('div', 'bm-row');
    const coop = el('button', 'bm-btn green', '🤝 Ensemble<br><small>contre l\'ordinateur</small>');
    const versus = el('button', 'bm-btn gold', '⚔️ L\'un contre l\'autre');
    coop.onclick = () => { sfx.click(); startHost('coop'); };
    versus.onclick = () => { sfx.click(); startHost('versus'); };
    const back = el('button', 'bm-btn grey', '◀ Retour');
    back.onclick = () => { sfx.click(); showChoice(); };
    const row2 = el('div', 'bm-row');
    row2.appendChild(back);
    row.append(coop, versus);
    card.append(row, row2);
  };

  const startHost = (mode: MatchMode): void => {
    const code = randomCode();
    card.innerHTML = '';
    card.appendChild(el('h2', '', 'Ton code de partie'));
    const codeEl = el('div', 'bm-code', code);
    const state = el('p', '', STATUS_TEXT.opening);
    card.append(codeEl, state);

    const url = `${location.origin}${location.pathname}?p=${code}`;
    const share = el('button', 'bm-btn', '🔗 Copier le lien');
    share.onclick = async () => {
      sfx.click();
      try {
        const nav = navigator as Navigator & { share?: (d: { title: string; url: string }) => Promise<void> };
        if (nav.share) await nav.share({ title: 'Bouskimatch', url });
        else { await navigator.clipboard.writeText(url); share.textContent = '✅ Lien copié !'; }
      } catch { share.textContent = url; }
    };
    const back = el('button', 'bm-btn grey', '◀ Annuler');
    back.onclick = () => { sfx.click(); abort(); };
    const row = el('div', 'bm-row');
    row.append(share, back);
    card.append(row, el('div', 'bm-note', 'Ton copain ouvre le lien, ou tape le code dans « Rejoindre ».'));
    card.append(el('div', 'bm-note', 'Gardez le jeu ouvert sur les deux téléphones — et le même wifi, c’est plus sûr.'));

    const host = new HostLink({
      onStatus: (s, error) => { state.textContent = statusText(s, error); },
      onHello: (charId) => { guestChar = charId; },
      onPeerLeft: () => { state.textContent = 'Ton copain est parti.'; },
    }, code);
    host.onCodeTaken = () => { host.close(); startHost(mode); };
    link = host;

    // Wait for the guest to say which character it wants, then kick off.
    const waitAndStart = () => {
      const host = link as HostLink;
      if (!host || !host.ready) return;
      const { home, away } = lineups(opts.charId, guestChar, mode);
      const start = {
        difficulty: opts.difficulty, theme: opts.theme, mode,
        seed: Math.floor(Math.random() * 1e9), home, away,
        // Both ends play with the powers the host has chosen.
        powers: chosenLoadout(loadProgress().balls),
      };
      host.sendStart(start);
      close();
      opts.onPlay({ role: 'host', link: host, start });
    };
    const timer = window.setInterval(() => {
      if (!document.body.contains(root)) { window.clearInterval(timer); return; }
      if (link && link.ready) { window.clearInterval(timer); window.setTimeout(waitAndStart, 350); }
    }, 120);
  };

  const showJoin = (prefill: string): void => {
    card.innerHTML = '';
    card.appendChild(el('h2', '', 'Rejoindre une partie'));
    card.appendChild(el('p', '', 'Tape le code que ton copain te donne.'));

    const input = el('input', 'bm-input');
    input.setAttribute('maxlength', '4');
    input.setAttribute('autocapitalize', 'characters');
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('inputmode', 'text');
    input.placeholder = '····';
    input.value = prefill;
    card.appendChild(input);

    card.appendChild(el('p', '', 'Ton perso :'));
    const pick = el('div', 'bm-pick');
    CHARACTERS.forEach((c) => {
      const b = el('button', '', c.face);
      b.title = c.name;
      b.setAttribute('aria-pressed', String(c.id === guestChar));
      b.onclick = () => {
        guestChar = c.id;
        sfx.click();
        pick.querySelectorAll('button').forEach((o, i) => o.setAttribute('aria-pressed', String(CHARACTERS[i].id === guestChar)));
      };
      pick.appendChild(b);
    });
    card.appendChild(pick);

    const state = el('p', '', '');
    const go = el('button', 'bm-btn green', '▶ Rejoindre');
    const back = el('button', 'bm-btn grey', '◀ Retour');
    back.onclick = () => { sfx.click(); link?.close(); link = null; showChoice(); };
    const row = el('div', 'bm-row');
    row.append(go, back);
    card.append(row, state);

    go.onclick = () => {
      const code = normaliseCode(input.value);
      if (code.length !== 4) { state.textContent = 'Il faut 4 lettres.'; return; }
      unlockAudio();
      sfx.click();
      go.disabled = true;
      input.disabled = true;
      state.textContent = STATUS_TEXT.connecting;
      link = new GuestLink({
        onStatus: (s, error) => {
          state.textContent = statusText(s, error);
          if (s === 'error' || s === 'closed') { go.disabled = false; input.disabled = false; }
        },
        onStart: (msg) => {
          const guest = link as GuestLink;
          close();
          opts.onPlay({ role: 'guest', link: guest, start: msg });
        },
      }, code, guestChar);
    };
    if (prefill.length === 4) window.setTimeout(() => go.click(), 100);
  };

  // A link like ...?p=ABCD goes straight to joining that game.
  const fromUrl = normaliseCode(new URLSearchParams(location.search).get('p') ?? '');
  if (fromUrl.length === 4) showJoin(fromUrl);
  else showChoice();

  return abort;
}
