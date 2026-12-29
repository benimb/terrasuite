/* TerraSuite : détection des problèmes, pour qu'ils arrivent d'eux-mêmes sur la liste des choses à faire.
   Chaque application charge ce fichier. Il relève sans rien demander :
     - les erreurs du programme (exception, promesse rejetée) ;
     - les fichiers de la suite qui ne se chargent pas (script, image, feuille de style) ;
     - les appels qui échouent : fichiers de la suite (404, 500), services publics (cadastre, PLU, BOAMP…) injoignables ;
     - les liens externes morts : à chaque clic sur un lien, son site est sondé ; un site qui ne répond pas est relevé.
   Plus un bouton « Signaler un problème » (TSIncidents.report()), pour ce qu'un programme ne peut pas voir.
   Chaque problème a une signature (application, nature, message ramené à sa forme générale, fichier et ligne) : il n'est compté
   qu'une fois par appareil et par jour, envoyé au serveur central (table ts_incidents, sans donnée personnelle : pas d'e-mail,
   pas de nom, pas de contenu de projet, chemin de la page sans l'identifiant du projet), puis, côté serveur, transformé en ticket GitHub PUBLIC (benimb/terrasuite, étiquette « incident »)
   la première fois qu'il apparaît. Les tickets alimentent la liste des choses à faire. Hors connexion, la file attend sur l'appareil. */
(function () {
  if (window.TSIncidents) return;
  const SRV = { url: 'https://jkfxoapwpsbvporsfwho.supabase.co', key: 'sb_publishable_i70WIqsYN_40tk9N7OJbjA_2q6Fcaic' };
  const LEGAL = (() => { try { return new URL('../aide/legal.html', (document.currentScript && document.currentScript.src) || location.href).href; } catch (e) { return 'aide/legal.html'; } })();
  const KL = 'ts-incidents', KQ = 'ts-incidents-file', MAX = 120;
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const app = () => { const p = location.pathname; const m = /\/(Terra\w+)\//.exec(p) || /\/(Terra\w+)\.html/.exec(p); return m ? m[1] + (/contacts\.html/.test(p) ? '/TerraContacts' : '') : 'TerraSuite'; };
  const version = () => { try { if (typeof APP_VERSION !== 'undefined') return String(APP_VERSION); } catch (e) {} try { if (typeof TS_VERSION !== 'undefined') return String(TS_VERSION); } catch (e) {} const v = document.querySelector('.ver, #ver'); return v ? v.textContent.replace(/[^\d.]/g, '') : ''; };
  /* rien de personnel : adresses e-mail, numéros longs, identifiants et textes entre guillemets remplacés */
  const scrub = t => String(t || '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '<e-mail>').replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi, '<id>').replace(/\b\d{6,}\b/g, '<n>').replace(/[«"][^«»"]{3,}[»"]/g, '<texte>').slice(0, 400);
  /* signalement écrit par la personne : gardé tel quel, sauf les adresses e-mail */
  const light = t => String(t || '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '<e-mail>').slice(0, 1500);
  /* forme générale du message, pour réunir les mêmes problèmes */
  const shape = t => scrub(t).replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 160);
  const file = s => String(s || '').replace(location.origin, '').replace(/[?#].*$/, '');
  const page = () => location.pathname.replace(/[?#].*$/, '');
  let busy = false;
  function record(kind, message, source, line, extra) {
    if (busy) return; busy = true;
    try {
      const a = app(), sig = [a, kind, shape(message), file(source), line || ''].join('|'), sc = kind === 'signalement' ? light : scrub;
      const L = ls.get(KL, []), today = new Date().toISOString().slice(0, 10);
      let it = L.find(x => x.sig === sig);
      if (it) { it.n++; it.vu = new Date().toISOString(); if (it.jour === today) { ls.set(KL, L); return; } it.jour = today; }
      else { it = { sig, app: a, kind, message: sc(message), source: file(source), line: line || null, n: 1, jour: today, vu: new Date().toISOString(), extra: extra ? scrub(extra) : '' }; L.unshift(it); if (L.length > MAX) L.length = MAX; }
      ls.set(KL, L);
      const Q = ls.get(KQ, []); Q.push({ sig, app: a, version: version(), kind, message: it.message, source: it.source, line: it.line, page: page(), extra: it.extra, ua: navigator.userAgent.replace(/\s*\([^)]*\)/g, ' ').slice(0, 120), ecran: innerWidth + 'x' + innerHeight }); ls.set(KQ, Q.slice(-50));
      flushSoon();
    } catch (e) {} finally { busy = false; }
  }
  let ft = 0; const flushSoon = () => { clearTimeout(ft); ft = setTimeout(flush, 4000); };
  async function flush() {
    const Q = ls.get(KQ, []); if (!Q.length || !navigator.onLine) return;
    try {
      const r = await origFetch(SRV.url + '/rest/v1/ts_incidents', { method: 'POST', headers: { apikey: SRV.key, Authorization: 'Bearer ' + SRV.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(Q), keepalive: true });
      if (r.ok) ls.set(KQ, []);
    } catch (e) { /* hors réseau, ou table absente : la file attend */ }
  }

  /* erreurs du programme */
  addEventListener('error', e => {
    const t = e.target;
    if (t && t !== window && (t.tagName === 'SCRIPT' || t.tagName === 'LINK' || t.tagName === 'IMG')) {
      const u = t.src || t.href || ''; if (!u || !u.startsWith(location.origin) || u.split('#')[0] === location.href.split('#')[0]) return; /* src vide : l'adresse de la page, pas un fichier de la suite (#51) */ // images externes (logos de fabricants…) : attendues parfois absentes
      record('fichier', 'Fichier de la suite non chargé : ' + file(u), u); return;
    }
    if (!e.message || /^Script error\.?$/.test(e.message) || /ResizeObserver loop/.test(e.message)) return;
    record('erreur', e.message, e.filename, e.lineno);
  }, true);
  addEventListener('unhandledrejection', e => { const r = e.reason; const m = r && (r.message || String(r)); if (!m || /AbortError|NotAllowedError|The user aborted/i.test(m)) return; record('erreur', m, r && r.stack && (/(https?:[^\s)]+):(\d+)/.exec(r.stack) || [])[1], r && r.stack && +(/:(\d+):\d+\)?\s*$/m.exec(r.stack.split('\n')[1] || '') || [])[1]); });

  /* appels qui échouent ; un appel marqué { tsSecours: true } a un serveur de secours derrière lui : son échec n'est pas relevé (seul l'échec du dernier serveur l'est) */
  const origFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const u = typeof input === 'string' ? input : (input && input.url) || '';
    try {
      const r = await origFetch(input, init);
      if (!r.ok && r.type !== 'opaque' && u && !u.startsWith(SRV.url) && !(init && init.tsSecours)) {
        const own = u.startsWith('/') || u.startsWith(location.origin) || !/^https?:/.test(u);
        if (own && r.status >= 400) record('fichier', 'Réponse ' + r.status + ' pour ' + file(new URL(u, location.href).href), u);
        else if (!own && r.status >= 500) record('service', 'Service ' + new URL(u, location.href).host + ' en erreur ' + r.status, u);
      }
      return r;
    } catch (err) {
      if (navigator.onLine && u && !u.startsWith(SRV.url) && !(err && err.name === 'AbortError') && !(init && init.tsSecours)) { try { record('service', 'Service injoignable : ' + new URL(u, location.href).host, u); } catch (e) {} }
      throw err;
    }
  };

  /* liens externes : sondés au clic (un site qui ne répond plus est relevé ; une page 404 derrière un site vivant ne se voit pas d'ici) */
  const probed = new Set();
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="http"]'); if (!a || a.href.startsWith(location.origin) || probed.has(a.href) || !navigator.onLine) return;
    probed.add(a.href); const u = a.href, ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
    origFetch(u, { mode: 'no-cors', signal: ctl.signal, cache: 'no-store' }).then(() => clearTimeout(t)).catch(err => { clearTimeout(t); if (navigator.onLine) record('lien', 'Lien mort : ' + u.replace(/[?#].*$/, ''), u, null, (a.closest('[data-pid],[data-id]') || {}).dataset ? JSON.stringify((a.closest('[data-pid],[data-id]') || {}).dataset) : ''); });
  }, true);

  /* signaler un problème : ce que la personne a vu, plus les derniers problèmes relevés sur l'appareil */
  function report() {
    const d = document.createElement('dialog'); d.style.cssText = 'max-width:520px;width:calc(100% - 32px);border:1px solid #ccc;border-radius:12px;padding:18px 20px;font:14px/1.45 system-ui,sans-serif';
    const last = ls.get(KL, []).slice(0, 5);
    d.innerHTML = `<form method="dialog"><h3 style="margin:0 0 6px;font-size:17px">Signaler un problème</h3>
      <p style="margin:0 0 10px;color:#666">Ce qui ne marche pas, ce qui est faux ou ce qui manque. Le message arrive sur la liste des choses à faire de TerraSuite, sans votre nom ni le contenu de vos projets.</p>
      <p style="margin:0 0 10px;color:#8a3a1c"><b>Le message est publié</b> dans la liste publique des problèmes de TerraSuite (GitHub) : n'y mettez ni nom, ni adresse, ni donnée de projet. <a href="${LEGAL}#confidentialite" target="_blank" rel="noopener" style="color:inherit">En savoir plus</a></p>
      <textarea name="t" rows="5" required style="width:100%;box-sizing:border-box;font:inherit;padding:8px;border:1px solid #bbb;border-radius:8px" placeholder="Ex. : dans TerraDocs, le lien « Fiche technique » du produit X ne mène nulle part"></textarea>
      ${last.length ? `<label style="display:flex;gap:6px;margin:8px 0;color:#555"><input type="checkbox" name="j" checked> Joindre les ${last.length} derniers problèmes relevés sur cet appareil</label>` : ''}
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button value="non" type="button" data-x style="padding:7px 14px;border-radius:8px;border:1px solid #bbb;background:#fff;cursor:pointer">Annuler</button><button value="ok" style="padding:7px 14px;border-radius:8px;border:0;background:#176bcb;color:#fff;cursor:pointer">Envoyer</button></div></form>`;
    document.body.appendChild(d); d.showModal(); d.querySelector('textarea').focus();
    d.querySelector('[data-x]').onclick = () => d.close();
    d.addEventListener('close', () => {
      if (d.returnValue === 'ok') { const f = d.querySelector('form'), t = f.t.value.trim(); if (t) { record('signalement', t, '', null, f.j && f.j.checked ? last.map(x => x.kind + ' : ' + x.message).join(' ¶ ') : ''); flush(); toast('Merci : le problème est noté.'); } }
      d.remove();
    });
  }
  function toast(t) { const s = document.createElement('div'); s.textContent = t; s.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#2a2723;color:#fff;padding:9px 14px;border-radius:8px;font:13px system-ui,sans-serif;z-index:2147483000'; document.body.appendChild(s); setTimeout(() => s.remove(), 2600); }

  addEventListener('online', flushSoon); setTimeout(flush, 8000);
  window.TSIncidents = { record, report, flush, list: () => ls.get(KL, []), clear: () => { ls.set(KL, []); ls.set(KQ, []); } };
})();
