// The HTML panels drawn on top of the game: the "play together" lobby and the
// save code. A phone keyboard, a copy button and a share link are far easier
// in plain HTML than inside the canvas.

const CSS = `
.bm-lobby{position:fixed;inset:0;z-index:20;display:flex;align-items:flex-start;justify-content:center;
  background:rgba(10,45,20,.92);font-family:'Trebuchet MS','Arial Rounded MT Bold',Arial,sans-serif;color:#fff;
  padding:16px;box-sizing:border-box;overflow:auto;-webkit-overflow-scrolling:touch}
.bm-card{margin:auto;background:#146b2e;border:5px solid rgba(255,255,255,.9);border-radius:26px;padding:22px 24px;
  max-width:560px;width:100%;box-sizing:border-box;text-align:center;box-shadow:0 14px 0 rgba(0,0,0,.25)}
.bm-card h2{margin:0 0 6px;font-size:30px;color:#ffe14d;text-shadow:0 3px 0 #0b3d1a}
.bm-card p{margin:6px 0 14px;font-size:17px;color:#dff5df;line-height:1.35}
.bm-row{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}
.bm-btn{appearance:none;border:4px solid rgba(255,255,255,.9);border-radius:16px;padding:14px 20px;
  font:inherit;font-size:20px;font-weight:bold;color:#fff;background:#2f7bff;cursor:pointer;
  box-shadow:0 5px 0 rgba(0,0,0,.25);min-height:56px;flex:1 1 200px}
.bm-btn:active{transform:translateY(4px);box-shadow:none}
.bm-btn.green{background:#3fae52}.bm-btn.grey{background:#54705c}.bm-btn.gold{background:#e2a32a}
.bm-code{font-size:56px;letter-spacing:12px;font-weight:bold;color:#ffe14d;text-shadow:0 4px 0 #0b3d1a;margin:10px 0}
.bm-input{font:inherit;font-size:40px;letter-spacing:12px;text-align:center;text-transform:uppercase;
  width:100%;max-width:300px;box-sizing:border-box;padding:10px;border-radius:14px;border:4px solid #fff;
  background:#0d4f21;color:#ffe14d;margin:6px 0 14px}
.bm-note{font-size:14px;color:#bcdcc0;margin-top:12px}
.bm-pick{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:4px 0 12px}
.bm-pick button{width:60px;height:60px;border-radius:50%;border:4px solid rgba(255,255,255,.5);
  font-size:28px;cursor:pointer;background:#0d4f21}
.bm-pick button[aria-pressed="true"]{border-color:#ffe14d;box-shadow:0 0 0 3px rgba(255,225,77,.4)}
/* A phone held sideways is short: shrink everything so nothing is cut off. */
@media (max-height:540px){
  .bm-card{padding:12px 16px;border-radius:18px;border-width:4px}
  .bm-card h2{font-size:22px;margin-bottom:2px}
  .bm-card p{font-size:14px;margin:4px 0 8px}
  .bm-btn{font-size:17px;padding:10px 14px;min-height:46px;border-width:3px;border-radius:13px}
  .bm-code{font-size:40px;letter-spacing:9px;margin:4px 0}
  .bm-input{font-size:30px;letter-spacing:9px;margin:2px 0 8px;padding:6px}
  .bm-pick{margin:2px 0 8px;gap:6px}
  .bm-pick button{width:46px;height:46px;font-size:22px;border-width:3px}
  .bm-note{font-size:12px;margin-top:6px}
}
`;

/** Makes an element, and makes sure the panel styles are in the page. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

export function ensurePanelCss(): void {
  if (document.getElementById('bm-lobby-css')) return;
  const style = el('style');
  style.id = 'bm-lobby-css';
  style.textContent = CSS;
  document.head.appendChild(style);
}
