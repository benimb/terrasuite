/* TerraSuite : infobulles communes aux applications.
   Chaque bouton, icône ou liste montre au survol (souris), au focus clavier ou par un appui long (doigt) une infobulle :
   le nom de la fonction, son raccourci clavier et une ligne d'explication. Elle remplace l'info-bulle du navigateur (lente, absente au doigt).
   Contenu tiré du title des éléments : « Nom (R) : explication », « Nom : explication », ou le seul raccourci « Ctrl+G » ;
   à défaut, du libellé visible ou de l'aria-label. Chaque application peut compléter :
     TSTip.define({ byId: { id: [nom, raccourci, explication] }, keys: { outil: 'R' } (data-tool), custom: el => [nom, raccourci, explication] | null })
   Un bouton dont le libellé visible dit déjà tout n'a pas d'infobulle. data-tip="non" : jamais d'infobulle. */
(function () {
  if (window.TSTip) return;
  const CFG = { byId: {}, keys: {}, custom: [] };
  const KEY_RE = /^(?:(?:Ctrl|Maj|Alt|Cmd)\s*\+\s*)*(?:[A-Z0-9/←→↑↓]|Espace|Suppr|Échap|Entrée|Tab|F\d{1,2}|molette|[Ff]lèches?(?: (?:haut|bas|gauche|droite))?|Page (?:suivante|précédente))$/;
  const isKey = s => KEY_RE.test(String(s).trim());
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clean = t => String(t || '').replace(/\s+/g, ' ').replace(/[▾…]+\s*$/, '').trim();
  /* texte visible (sans la touche affichée, les précisions, les listes intégrées) */
  function visible(el) {
    if (el.tagName === 'SELECT' || el.tagName === 'INPUT') return '';
    const c = el.cloneNode(true); c.querySelectorAll('kbd,.k,small,svg,.sh,select,option,input').forEach(x => x.remove());
    return clean(c.textContent);
  }
  /* title lu puis retiré (sinon le navigateur affiche aussi le sien) ; un title remis par le code est relu */
  function rawTitle(el) {
    const t = el.getAttribute('title'); if (t) { el.dataset.tt = t; el.removeAttribute('title'); if (!el.getAttribute('aria-label') && !visible(el)) el.setAttribute('aria-label', t); }
    return el.dataset.tt || '';
  }
  function parse(el) {
    if (el.dataset.tip === 'non') return null;
    let name = '', key = '', desc = '';
    const id = el.id, txt = clean(el.textContent), aria = clean(el.getAttribute('aria-label'));
    let t = rawTitle(el), vis = visible(el);
    if (t && txt.includes(clean(t))) t = '';           // title déjà écrit sur le bouton
    if (vis && !/\p{L}/u.test(vis) && aria) vis = aria; // bouton à symbole (↶, ×, +) : son nom est l'aria-label
    let c = null; for (const f of CFG.custom) { try { c = f(el); } catch (e) { c = null; } if (c) break; }
    if (c) [name, key = '', desc = ''] = c;
    else if (t) {
      const m = /^(.+?)\s*\(([^()]{1,40})\)\s*[;:,·]?\s*(.*)$/.exec(t), k1 = m && m[2].split(/\s*;\s*/);
      if (m && isKey(m[2])) { name = m[1]; key = m[2]; desc = m[3]; }
      else if (m && k1.length > 1 && isKey(k1[0])) { name = m[1]; key = k1[0]; desc = [k1.slice(1).join(' ; '), m[3]].filter(Boolean).join(' ; '); }
      else if (isKey(t)) { name = vis || aria; key = t; }
      else { let i = -1, d = 0; for (let j = 0; j < t.length; j++) { const c = t[j]; if (c === '(') d++; else if (c === ')') d--; else if (!d && t.startsWith(' : ', j)) { i = j; break; } } if (i > 0 && i < 48) { name = t.slice(0, i); desc = t.slice(i + 3); } else if (vis && clean(t) !== vis) { name = vis; desc = t; } else name = t; }
    }
    if (CFG.byId[id]) { const [n, k, d] = CFG.byId[id]; name = n || name; key = key || k || ''; desc = d || desc; }
    const tool = el.dataset.tool; if (tool && !key && CFG.keys[tool]) key = CFG.keys[tool];
    if (!key && el.closest('.ts-undo')) { key = el.dataset.u === 'u' ? 'Ctrl+Z' : 'Ctrl+Y'; if (/^Rien à/.test(name)) { desc = name; name = ''; } } // boutons de ts-undo.js
    if (!name) name = vis || aria;
    name = clean(name); desc = clean(desc).replace(/^[·;:,\s]+/, '');
    if (desc && (desc.toLowerCase() === name.toLowerCase() || txt.includes(desc))) desc = ''; // déjà écrit sur le bouton
    if (desc) desc = desc[0].toUpperCase() + desc.slice(1);
    if (!name || (!key && !desc && name === vis)) return null; // rien de plus que le libellé visible
    return { name, key, desc };
  }
  const kbdHTML = k => k.split(/\s*\+\s*/).map(x => `<kbd>${esc(x)}</kbd>`).join('+');

  let tip = null;
  function mount() {
    if (tip) return; const css = document.createElement('style'); css.textContent = `
#tsTip{position:fixed;z-index:2147483000;max-width:300px;pointer-events:none;background:#2a2723;color:#fff;border-radius:7px;padding:6px 9px;font:12px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.22);opacity:0;transition:opacity .12s;text-align:left}
#tsTip.on{opacity:1}
#tsTip b{font-weight:600}
#tsTip .tst-k{margin-left:8px;white-space:nowrap}
#tsTip kbd{display:inline-block;min-width:16px;padding:0 4px;border:1px solid rgba(255,255,255,.45);border-radius:4px;font:11px/16px ui-monospace,Consolas,monospace;text-align:center;background:none;color:inherit;box-shadow:none}
#tsTip .tst-d{display:block;margin-top:2px;opacity:.85;font:inherit;border:0;background:none;padding:0;color:inherit}
@media (prefers-color-scheme: dark){#tsTip{background:#f2efe9;color:#2a2723}#tsTip kbd{border-color:rgba(0,0,0,.35)}}`;
    document.head.appendChild(css);
    tip = document.createElement('div'); tip.id = 'tsTip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true; document.body.appendChild(tip);
  }
  /* barre verticale (outils, panneaux) qui contient l'élément : l'infobulle se place à côté, sinon dessous (dessus en bas d'écran) */
  function vbar(el) { let a = el.parentElement; for (let i = 0; a && i < 6; i++, a = a.parentElement) { const r = a.getBoundingClientRect(); if (r.width < 200 && r.height > 200 && r.height > r.width * 2.5) return r; } return null; }
  function place(el) {
    const r = el.getBoundingClientRect(), W = innerWidth, H = innerHeight, tw = tip.offsetWidth, th = tip.offsetHeight, g = 8, br = vbar(el);
    let x, y;
    if (br && br.left < W / 2) { x = br.right + g; y = r.top + (r.height - th) / 2; }
    else if (br) { x = br.left - tw - g; y = r.top + (r.height - th) / 2; }
    else { x = r.left + (r.width - tw) / 2; y = r.bottom + g; if (y + th > H - 4 || r.top > H * 0.6) y = r.top - th - g; }
    if (x + tw > W - 4) x = W - tw - 4; if (x < 4) x = 4;
    y = Math.max(4, Math.min(H - th - 4, y)); tip.style.left = Math.round(x) + 'px'; tip.style.top = Math.round(y) + 'px';
  }
  let cur = null, timer = 0, lastHide = 0, hideT = 0;
  function show(el, touch) {
    mount(); const p = parse(el); if (!p) { hide(); return; }
    tip.innerHTML = `<b>${esc(p.name)}</b>${p.key && !touch ? `<span class="tst-k">${kbdHTML(p.key)}</span>` : ''}${p.desc ? `<span class="tst-d">${esc(p.desc)}</span>` : ''}`;
    tip.hidden = false; place(el); tip.classList.add('on'); cur = el; el.setAttribute('aria-describedby', 'tsTip');
  }
  function hide() { clearTimeout(timer); clearTimeout(hideT); timer = 0; if (cur) { cur.removeAttribute('aria-describedby'); lastHide = performance.now(); } cur = null; if (tip) { tip.classList.remove('on'); tip.hidden = true; } }
  const SEL = 'button, select, a.btn, input[type=text], input[type=number], input[type=search], label[title], [title], [data-tt]';
  const target = e => { const el = e.target && e.target.closest && e.target.closest(SEL); return el && el !== document.body && el !== document.documentElement && el.tagName !== 'CANVAS' && el.tagName !== 'IFRAME' && !el.closest('#tsTip') ? el : null; };
  document.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return; const el = target(e); if (el === cur) return; clearTimeout(timer);
    if (!el) { if (cur) hide(); return; }
    rawTitle(el); if (cur) hide();
    const quick = performance.now() - lastHide < 700; timer = setTimeout(() => { if (el.isConnected && el.matches(':hover')) show(el); }, quick ? 60 : 450);
  });
  document.addEventListener('pointerout', e => { if (cur && (!e.relatedTarget || !cur.contains(e.relatedTarget))) hide(); });
  document.addEventListener('focusin', e => { const el = target(e); if (el && el.tagName !== 'INPUT' && el.matches(':focus-visible')) { rawTitle(el); show(el); } });
  document.addEventListener('focusout', () => { if (cur) hide(); });
  ['pointerdown', 'wheel', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (ev === 'keydown' && cur && cur.matches(':focus-visible')) return; if (cur || timer) hide(); }, true));
  addEventListener('blur', hide); addEventListener('resize', hide); document.addEventListener('scroll', hide, true);
  /* au doigt : appui long = infobulle, sans actionner le bouton */
  let lp = null, eatClick = false;
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return; const el = target(e); if (!el || el.matches('input,select')) return; rawTitle(el); if (lp) clearTimeout(lp.t);
    lp = { el, x: e.clientX, y: e.clientY, t: setTimeout(() => { if (!parse(el)) return; eatClick = true; show(el, true); try { navigator.vibrate && navigator.vibrate(10); } catch (err) {} hideT = setTimeout(hide, 3000); }, 500) };
  }, true);
  document.addEventListener('pointermove', e => { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) { clearTimeout(lp.t); lp = null; } }, true);
  ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, () => { if (lp) { clearTimeout(lp.t); lp = null; } if (eatClick) setTimeout(() => { eatClick = false; }, 700); }, true));
  document.addEventListener('click', e => { if (!eatClick) return; eatClick = false; e.preventDefault(); e.stopImmediatePropagation(); }, true);
  document.addEventListener('contextmenu', e => { if (eatClick || (lp && target(e))) e.preventDefault(); }, true);

  function define(o = {}) { Object.assign(CFG.byId, o.byId || {}); Object.assign(CFG.keys, o.keys || {}); if (o.custom) CFG.custom.push(o.custom); }
  window.TSTip = { define, parse, show, hide };
})();
