// "Mon code" : the screen that carries a collection to another device
// (lot G of docs/PROGRESSION.md). Plain HTML over the game, so the code can be
// copied, pasted and shared with the phone's own buttons.

import { sfx, unlockAudio } from './audio.ts';
import { el, ensurePanelCss } from './panel.ts';
import { ITEMS, ownedCount } from './collection.ts';
import { levelFor, load as loadProgress } from './progress.ts';
import { TROPHIES, earnedCount } from './trophies.ts';
import { totals } from './progress.ts';
import { applyCode, makeCode, pretty, shareLink, type SaveError } from './save.ts';

const WHY: Record<SaveError, string> = {
  empty: '✏️ Écris le code dans la case.',
  unreadable: '😕 Ce code ne marche pas. Vérifie qu’il est recopié en entier.',
  version: '😕 Ce code vient d’une autre version du jeu.',
};

const EXTRA = `
.bm-save{font-size:26px;letter-spacing:4px;font-weight:bold;color:#ffe14d;text-shadow:0 3px 0 #0b3d1a;
  background:#0d4f21;border:4px solid #fff;border-radius:16px;padding:12px;margin:8px 0;word-break:break-all;
  line-height:1.3}
.bm-paste{font:inherit;font-size:22px;letter-spacing:2px;text-align:center;text-transform:uppercase;
  width:100%;box-sizing:border-box;padding:12px;border-radius:14px;border:4px solid #fff;
  background:#0d4f21;color:#ffe14d;margin:6px 0 12px}
@media (max-height:540px){
  .bm-save{font-size:18px;letter-spacing:2px;padding:8px;margin:4px 0}
  .bm-paste{font-size:18px;padding:8px;margin:4px 0 8px}
}
`;

/**
 * Opens the panel. `onDone` is called when it closes; `changed` says whether a
 * code was taken in, so the caller can redraw with the new collection.
 */
export function openSaveCode(opts: { onDone: (changed: boolean) => void; incoming?: string }): void {
  ensurePanelCss();
  if (!document.getElementById('bm-save-css')) {
    const style = el('style');
    style.id = 'bm-save-css';
    style.textContent = EXTRA;
    document.head.appendChild(style);
  }

  const root = el('div', 'bm-lobby');
  const card = el('div', 'bm-card');
  root.appendChild(card);
  document.body.appendChild(root);

  let changed = false;
  const close = (): void => {
    root.remove();
    opts.onDone(changed);
  };

  const summary = (): string => {
    const p = loadProgress();
    return `Niveau ${levelFor(p.balls)} · ⚽ ${p.balls} · ${ownedCount(p.balls)}/${ITEMS.length} cases`
      + ` · 🏅 ${earnedCount(totals(p))}/${TROPHIES.length}`;
  };

  const draw = (news = ''): void => {
    card.innerHTML = '';
    const code = makeCode();

    card.appendChild(el('h2', '', '🔑 Mon code'));
    card.appendChild(el('p', '', 'Ce code est ta collection. Recopie-le sur l’autre appareil '
      + '(ou envoie-toi le lien) et tu retrouveras tout : tes ballons d’or, tes tenues, '
      + 'tes persos, tes pouvoirs et tes trophées.'));
    card.appendChild(el('p', '', `<b>${summary()}</b>`));

    const box = el('div', 'bm-save', pretty(code));
    card.appendChild(box);

    const row = el('div', 'bm-row');
    const copy = el('button', 'bm-btn green', '📋 Copier le code');
    copy.onclick = async () => {
      unlockAudio();
      sfx.click();
      const ok = await copyText(pretty(code));
      copy.textContent = ok ? '✅ Copié !' : '😕 Copie-le à la main';
      // Selected either way: on a phone that refuses the clipboard, a long
      // press on the highlighted code still offers "Copier".
      selectText(box);
    };
    const share = el('button', 'bm-btn gold', '🔗 Copier le lien');
    share.onclick = async () => {
      unlockAudio();
      sfx.click();
      const link = shareLink(code);
      const ok = await copyText(link);
      share.textContent = ok ? '✅ Lien copié !' : '😕 Essaie le code';
    };
    row.appendChild(copy);
    row.appendChild(share);
    card.appendChild(row);

    card.appendChild(el('p', '', '— ou —'));
    card.appendChild(el('p', '', 'Tu as un code venu d’un autre appareil ? Colle-le ici. '
      + '⚠️ Il remplacera la collection de cet appareil.'));
    const input = el('input', 'bm-paste');
    input.placeholder = 'COLLE LE CODE ICI';
    if (opts.incoming) input.value = pretty(opts.incoming);
    card.appendChild(input);

    const msg = el('p', '', news);
    const take = el('button', 'bm-btn', '📥 Récupérer cette collection');
    take.onclick = () => {
      unlockAudio();
      const r = applyCode(input.value);
      if (!r.ok) {
        sfx.lose();
        msg.innerHTML = `<b>${WHY[r.why]}</b>`;
        return;
      }
      sfx.levelUp();
      changed = true;
      // Drawn again from the new collection, so the child sees it worked: the
      // code at the top is now the one that has just arrived.
      draw(`<b>✅ C’est récupéré : ⚽ ${r.balls} ballons d’or !</b>`);
    };
    const row2 = el('div', 'bm-row');
    row2.appendChild(take);
    card.appendChild(row2);
    card.appendChild(msg);

    const back = el('button', 'bm-btn grey', '◀ Retour');
    back.onclick = () => {
      unlockAudio();
      sfx.click();
      close();
    };
    const row3 = el('div', 'bm-row');
    row3.appendChild(back);
    card.appendChild(row3);

    card.appendChild(el('p', 'bm-note', 'Le code ne part sur aucun serveur : il contient '
      + 'ta collection, c’est tout. Garde-le, il reste valable.'));
  };

  draw();
}

function selectText(node: HTMLElement): void {
  const range = document.createRange();
  range.selectNodeContents(node);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
}

/** The clipboard is not allowed everywhere; falling back keeps it usable. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
