/* TerraSuite : page des entreprises, version LT (étape 3). Une entreprise ouvre son lien, voit ses questions et réserves, répond par un texte et des photos.
   - La clé du lien est après le # de l'adresse : elle ne va qu'au relais (TerraChantier/relais/entreprise.ts), jamais à l'hébergeur ni dans un relevé d'erreur.
   - Hors réseau : la page s'ouvre avec le dernier contenu reçu ; les réponses attendent sur le téléphone et partent au retour du réseau.
   - Brouillon gardé à chaque frappe : certains téléphones ferment la page quand l'appareil photo s'ouvre. */
'use strict';
const RELAIS = 'https://jkfxoapwpsbvporsfwho.supabase.co/functions/v1/entreprise', PHOTOS_MAX = 5;
const $ = (q, el = document) => el.querySelector(q), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); // dictee.js
function toast(m, ms = 4000) { document.querySelectorAll('.toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), ms); }
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map((x, i) => (i === 6 ? x & 15 | 64 : i === 8 ? x & 63 | 128 : x).toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
const jour = d => new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const moment = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' à ' + new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const aujourdhui = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

/* ---- mémoire du téléphone ; si elle est refusée (navigation privée), la page marche sans, en gardant tout en mémoire vive ---- */
const Mem = (() => {
  const vive = { liens: new Map(), envois: new Map(), brouillons: new Map() }; let dbp = null, sans = false;
  const ouvre = () => dbp || (dbp = new Promise((ok, ko) => { const r = indexedDB.open('ts-entreprise', 1); r.onupgradeneeded = () => { for (const s of Object.keys(vive)) r.result.createObjectStore(s, { keyPath: 'id' }); }; r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { try { r.result.close(); } catch (e) { } dbp = null; }; ok(r.result); }; r.onerror = () => ko(r.error); }));
  async function op(s, mode, f, repli) { if (!sans) for (let i = 0; i < 2; i++) try { const d = await ouvre(); return await new Promise((ok, ko) => { const t = d.transaction(s, mode), q = f(t.objectStore(s)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => ko(t.error); }); } catch (e) { dbp = null; if (i) { console.warn('mémoire', e && e.name); sans = true; } } return repli(vive[s]); }
  return { lit: (s, id) => op(s, 'readonly', o => o.get(id), m => m.get(id)), tous: s => op(s, 'readonly', o => o.getAll(), m => [...m.values()]), garde: (s, x) => op(s, 'readwrite', o => o.put(x), m => { m.set(x.id, x); }), ote: (s, id) => op(s, 'readwrite', o => o.delete(id), m => { m.delete(id); }), durable: () => !sans };
})();
const nomLit = () => { try { return localStorage.getItem('ts-ent-nom') || ''; } catch (e) { return ''; } }, nomGarde = n => { try { localStorage.setItem('ts-ent-nom', n); } catch (e) { } };

let CLE = '', ID = '', D = null, recuLe = 0, horsReseau = false; // ID : empreinte de la clé, sert de repère dans la mémoire du téléphone
const attente = new Map(), cartes = new Map(); // réponses en attente ; cartes affichées

async function relais(corps, ms = 30000) {
  const a = new AbortController(), t = setTimeout(() => a.abort(), ms);
  try { const r = await fetch(RELAIS, { method: 'POST', body: corps instanceof FormData ? corps : JSON.stringify(corps), signal: a.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); let d = {}; try { d = await r.json(); } catch (e) { } return { s: r.status, d, etat: d.etat || 'panne' }; }
  catch (e) { return { s: 0, d: {}, etat: 'reseau' }; } finally { clearTimeout(t); }
}

/* ---- chargement ---- */
async function charge() {
  const r = await relais({ a: 'ouvrir', cle: CLE });
  if (r.s === 200) { D = r.d; recuLe = Date.now(); horsReseau = false; await Mem.garde('liens', { id: ID, d: { ...D, points: D.points.map(p => ({ ...p, photos: [], nb: p.photos.length })) }, at: recuLe }); return peint(); }
  if (r.etat === 'eteint' || r.etat === 'inconnu') { await Mem.ote('liens', ID); for (const b of await Mem.tous('brouillons')) if (b.lien === ID) await Mem.ote('brouillons', b.id); D = null; return fin(r.etat); }
  if (!D) { const m = await Mem.lit('liens', ID); if (m) { D = m.d; recuLe = m.at; } }
  horsReseau = r.etat === 'reseau' ? 'reseau' : r.etat === 'trop' ? 'trop' : 'panne';
  if (D) return peint();
  ecran(r.etat === 'reseau' ? 'Pas de réseau' : 'Service momentanément indisponible', r.etat === 'trop' ? 'Trop d\'ouvertures en peu de temps. Réessayez dans une heure.' : r.etat === 'reseau' ? 'La page s\'ouvrira dès que le téléphone aura du réseau.' : 'Réessayez dans quelques minutes.', true);
}
function ecran(t, m, encore) { cartes.clear(); $('#titre').textContent = t; $('#sous').textContent = ''; $('#pied').hidden = true; $('#app').innerHTML = `<p class="info${encore ? '' : ' ko'}">${esc(m)}</p>${encore ? '<div class="ac"><button class="btn pri" id="enc">Réessayer</button></div>' : ''}<div id="reste"></div>`; const b = $('#enc'); if (b) b.onclick = () => { b.disabled = true; charge(); }; reste(); }
const fin = e => e === 'eteint' ? ecran('Ce lien n\'est plus valable', 'Il a expiré ou a été retiré. Demandez un nouveau lien à l\'agence d\'architecture qui vous l\'a envoyé.') : ecran('Lien incomplet ou remplacé', 'Vérifiez que le lien a été copié en entier, ou utilisez le dernier lien reçu. Sinon, demandez-en un nouveau à l\'agence d\'architecture.');

/* ---- affichage ---- */
const NOM = p => (p.type === 'question' ? 'Question ' : 'Réserve n° ') + p.numero;
const SUITE = { recue: 'Envoyée', prise_en_compte: 'Prise en compte', a_completer: 'À compléter' };
const ECHEC = { eteint: 'Le lien n\'est plus valable.', inconnu: 'Le lien a été remplacé.', point: 'Ce point n\'est plus en cours.', photo: 'Une photo n\'a pas pu être lue.', vide: 'La réponse était vide.', place: 'L\'espace de l\'agence est plein : renvoyez sans photo, ou prévenez l\'agence.', taille: 'Les photos sont trop lourdes.', demande: 'La réponse n\'a pas été acceptée.' };
const derniere = p => (p.reponses || [])[(p.reponses || []).length - 1];
function attend(e) { return `<div class="rep ${e.echec ? 'ko' : 'at'}"><span class="su${e.echec ? ' ko' : ''}">${e.echec ? 'Non envoyée' : 'En attente d\'envoi'}</span>${e.fait ? ' <b>Fait, à contrôler</b>' : ''}<div class="tx">${esc(e.texte)}</div><div class="m">${esc(e.nom)} · ${moment(e.at)}${e.photos.length ? ` · ${e.photos.length} photo${e.photos.length > 1 ? 's' : ''}` : ''}</div>${e.echec ? `<div class="er">${esc(ECHEC[e.echec] || 'Envoi refusé.')}</div>` : e.plus ? `<div class="m">${esc(e.plus)}</div>` : ''}${e.echec ? `<div class="ac"><button type="button" class="btn sm" data-ote="${e.id}">Supprimer de ce téléphone</button></div>` : ''}</div>`; }
const recue = r => `<div class="rep"><span class="su ${esc(r.suite)}">${SUITE[r.suite] || ''}</span>${r.fait ? ' <b>Fait, à contrôler</b>' : ''}${r.texte ? `<div class="tx">${esc(r.texte)}</div>` : ''}<div class="m">${esc(r.nom)} · ${moment(r.at)}${r.nb_photos ? ` · ${r.nb_photos} photo${r.nb_photos > 1 ? 's' : ''}` : ''}</div>${r.suite_texte ? `<div class="tx"><b>${esc(D.agence)} :</b> ${esc(r.suite_texte)}</div>` : ''}</div>`;

function peint() {
  $('#titre').textContent = D.projet; $('#sous').textContent = `${D.agence} · pour ${D.entreprise}`; document.title = D.projet + ' : vos questions et réserves'; $('#pied').hidden = false;
  if (!$('#liste')) { $('#app').innerHTML = '<div id="etat"></div><div id="liste"></div><div id="reste"></div>'; cartes.clear(); }
  $('#etat').innerHTML = (horsReseau ? `<p class="info ko">${horsReseau === 'reseau' ? 'Pas de réseau' : horsReseau === 'trop' ? 'Trop d\'ouvertures en peu de temps' : 'Service momentanément indisponible'} : contenu reçu le ${moment(recuLe)}. Vous pouvez répondre, l'envoi se fera ensuite.</p>` : '')
    + `<p class="info">${D.points.length ? 'Répondez par un texte ou des photos : l\'agence reçoit votre réponse et décide de la suite.' : 'Aucun point en cours pour vous sur ce chantier.'} Lien valable jusqu'au ${jour(D.expire_at)}.</p>`;
  const ids = new Set(D.points.map(p => p.id));
  for (const [id, c] of cartes) if (!ids.has(id)) { if (c.ouvert) { c.el.dataset.fini = '1'; $('.er', c.el).textContent = 'Ce point n\'est plus en cours : la réponse ne pourra pas être envoyée.'; } else { c.el.remove(); cartes.delete(id); } }
  for (const p of D.points) { let c = cartes.get(p.id); if (!c) { c = carte(p); cartes.set(p.id, c); } c.p = p; contenu(c); }
  if (![...cartes.values()].some(c => c.ouvert)) range(); reste();
}
/* à traiter d'abord (sans réponse, ou à compléter), dans l'ordre des échéances ; jamais déplacé pendant une saisie */
function range() {
  const fait = p => attente.size && [...attente.values()].some(e => e.point === p.id && !e.echec) || (derniere(p) && derniere(p).suite !== 'a_completer'), A = D.points.filter(p => !fait(p)), B = D.points.filter(fait), L = $('#liste'); L.querySelectorAll('h2').forEach(h => h.remove());
  const titre = t => { const h = document.createElement('h2'); h.textContent = t; L.append(h); }; if (A.length) titre(`À traiter (${A.length})`); A.forEach(p => L.append(cartes.get(p.id).el)); if (B.length) titre(`Réponse envoyée (${B.length})`); B.forEach(p => L.append(cartes.get(p.id).el));
}
function carte(p) { const el = document.createElement('section'); el.className = 'pt'; el.innerHTML = '<div class="k"></div><div class="z"></div>'; const c = { el, p, ouvert: false }; $('#liste').append(el); ferme(c); return c; }
function contenu(c) {
  const p = c.p, tard = p.echeance && p.echeance < aujourdhui(), n = p.photos.length || p.nb || 0;
  const cle = JSON.stringify([p.numero, p.texte, p.local, p.echeance, p.etat, p.reponses, p.photos, [...attente.values()].filter(e => e.point === p.id).map(e => [e.id, e.echec, e.plus]), tard]); if (c.vu === cle) return; c.vu = cle;
  $('.k', c.el).innerHTML = `<div class="tt"><h3>${esc(NOM(p))}</h3>${p.echeance ? `<span class="ec${tard ? ' tard' : ''}">${tard ? 'En retard : ' : 'Pour le '}${jour(p.echeance)}</span>` : ''}</div><div class="tx">${esc(p.texte)}</div><div class="m">${esc([p.local, p.etat].filter(Boolean).join(' · '))}</div>
    ${p.photos.length ? `<div class="ph">${p.photos.map((u, i) => `<button type="button" class="v" data-g="${i}" aria-label="Agrandir la photo ${i + 1}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join('')}</div>` : n ? `<div class="m">${n} photo${n > 1 ? 's' : ''}, visible${n > 1 ? 's' : ''} avec du réseau</div>` : ''}
    ${(p.reponses || []).map(recue).join('')}${[...attente.values()].filter(e => e.point === p.id).map(attend).join('')}`;
  c.el.querySelectorAll('[data-g]').forEach(b => { const im = $('img', b); im.onerror = () => { b.textContent = 'Photo indisponible'; }; b.onclick = () => { if (!im.isConnected) return; $('#grandI').src = im.src; $('#grand').showModal(); }; }); lieOte(c.el);
}
const lieOte = el => el.querySelectorAll('[data-ote]').forEach(b => b.onclick = async () => { if (!confirm('Supprimer cette réponse non envoyée ? Son texte sera perdu.')) return; attente.delete(b.dataset.ote); await Mem.ote('envois', b.dataset.ote); D ? peint() : reste(); });
/* réponses en attente dont le point n'est plus affiché, ou d'un autre lien */
function reste() { const z = $('#reste'); if (!z) return; const L = [...attente.values()].filter(e => !D || e.lien !== ID || !D.points.some(p => p.id === e.point)); z.innerHTML = L.length ? `<h2>Autres réponses gardées sur ce téléphone</h2>${L.map(e => `<section class="pt"><div class="m">${esc(e.titre)}</div>${attend(e)}</section>`).join('')}` : ''; lieOte(z); }

/* ---- réponse ---- */
function ferme(c) { if (c.urls) c.urls.forEach(u => URL.revokeObjectURL(u)); c.urls = []; c.ouvert = false; const z = $('.z', c.el); z.innerHTML = '<div class="ac"><button type="button" class="btn pri">Répondre</button></div>'; $('button', z).onclick = () => ouvreForm(c); }
async function ouvreForm(c, focus = true) {
  const bid = ID + '|' + c.p.id, B = (await Mem.lit('brouillons', bid)) || { id: bid, lien: ID, point: c.p.id, texte: '', fait: false, photos: [] }; if (c.ouvert) return; c.ouvert = true; const z = $('.z', c.el);
  z.innerHTML = `<form novalidate><label class="f">Votre réponse<textarea id="t-${c.p.id}" maxlength="2000" placeholder="Ce qui a été fait, ce qui bloque, une date…"></textarea></label><div><div class="ph"></div><div class="ac"><button type="button" class="btn" data-c>Prendre une photo</button><button type="button" class="btn" data-l>Choisir des photos</button></div><input type="file" accept="image/*" capture="environment" hidden><input type="file" accept="image/*" multiple hidden></div>
    <label class="c"><input type="checkbox">C'est fait, à contrôler</label><label class="f">Votre nom<input type="text" id="n-${c.p.id}" maxlength="80" autocomplete="name"></label><div class="er" role="alert"></div><div class="ac"><button type="button" class="btn" data-a>Annuler</button><button type="submit" class="btn pri">Envoyer</button></div></form>`;
  const f = $('form', z), t = $('textarea', f), n = $('input[type=text]', f), k = $('input[type=checkbox]', f), er = $('.er', f), [cam, gal] = f.querySelectorAll('input[type=file]'); t.value = B.texte; k.checked = B.fait; n.value = nomLit();
  let dernier = Promise.resolve(), tm = 0; const garde = () => { clearTimeout(tm); B.texte = t.value; B.fait = k.checked; return dernier = dernier.then(() => c.ouvert && Mem.garde('brouillons', B)); }, bientot = () => { B.texte = t.value; clearTimeout(tm); tm = setTimeout(garde, 250); };
  const vues = () => { c.urls.forEach(u => URL.revokeObjectURL(u)); c.urls = B.photos.map(b => URL.createObjectURL(b)); $('.ph', f).innerHTML = c.urls.map((u, i) => `<span><img src="${u}" alt="Photo ${i + 1}"><button type="button" data-o="${i}" aria-label="Retirer la photo ${i + 1}">×</button></span>`).join(''); f.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { B.photos.splice(+b.dataset.o, 1); garde(); vues(); }); f.querySelectorAll('[data-c],[data-l]').forEach(b => { b.disabled = B.photos.length >= PHOTOS_MAX; }); };
  const ajoute = async inp => { const L = [...inp.files]; inp.value = ''; er.textContent = ''; for (const x of L) { if (B.photos.length >= PHOTOS_MAX) { er.textContent = `${PHOTOS_MAX} photos au plus par réponse.`; break; } try { B.photos.push(await reduit(x)); } catch (e) { er.textContent = 'Cette image n\'a pas pu être lue. Essayez une photo JPEG ou prenez-la depuis cette page.'; } } await garde(); vues(); };
  cam.onchange = () => ajoute(cam); gal.onchange = () => ajoute(gal); $('[data-c]', f).onclick = async () => { await garde(); cam.click(); }; $('[data-l]', f).onclick = () => gal.click();
  t.oninput = () => { er.textContent = ''; bientot(); }; t.onchange = garde; k.onchange = () => { er.textContent = ''; garde(); }; n.onchange = () => nomGarde(n.value.trim());
  $('[data-a]', f).onclick = async () => { if ((t.value.trim() || B.photos.length) && !confirm('Abandonner cette réponse ? Le texte et les photos seront perdus.')) return; clearTimeout(tm); c.ouvert = false; await dernier; await Mem.ote('brouillons', bid); ferme(c); D && peint(); };
  f.onsubmit = async e => { e.preventDefault(); const nom = n.value.trim(), texte = t.value.trim(); if (c.el.dataset.fini) return;
    if (!texte && !B.photos.length && !k.checked) { er.textContent = 'Écrivez un texte, ajoutez une photo ou cochez « C\'est fait ».'; t.focus(); return; } if (!nom) { er.textContent = 'Indiquez votre nom, pour que l\'agence sache qui répond.'; n.focus(); return; }
    $('[type=submit]', f).disabled = true; nomGarde(nom); clearTimeout(tm); await dernier; const x = { id: uuid(), lien: ID, cle: CLE, point: c.p.id, titre: D.projet + ' · ' + NOM(c.p), nom, texte, fait: k.checked, photos: B.photos, at: Date.now() };
    await Mem.garde('envois', x); attente.set(x.id, x); c.ouvert = false; await Mem.ote('brouillons', bid); ferme(c); peint(); envoie(true); };
  vues(); if (focus) t.focus({ preventScroll: true });
}
/* photo : redressée, 1600 px, redessinée, donc sans position GPS ni données de l'appareil */
async function reduit(x) {
  let b; try { b = await createImageBitmap(x, { imageOrientation: 'from-image' }); } catch (e) { const u = URL.createObjectURL(x); try { b = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = u; }); } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); } }
  const W = b.naturalWidth || b.width, H = b.naturalHeight || b.height; for (const [m, q] of [[1600, .76], [1280, .6]]) { const k = Math.min(1, m / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); const o = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (o && o.type === 'image/jpeg' && o.size < 1.5e6) return o; } throw new Error('image');
}

/* ---- envoi : une réponse à la fois ; même identifiant à chaque essai, donc jamais de doublon ---- */
let enCours = false, relance = 0;
async function envoie(dit) {
  if (enCours) return; enCours = true; let parti = 0, garde = '';
  try { for (const x of [...attente.values()].sort((a, b) => a.at - b.at)) { if (x.echec || (x.pas || 0) > Date.now()) continue;
    const f = new FormData(); f.set('a', 'repondre'); f.set('cle', x.cle); f.set('point', x.point); f.set('id', x.id); f.set('nom', x.nom); f.set('texte', x.texte); if (x.fait) f.set('fait', '1'); x.photos.forEach((p, i) => f.append('photo', p, i + '.jpg'));
    const r = await relais(f, 120000);
    if (r.s === 200 && r.etat === 'ok') { attente.delete(x.id); await Mem.ote('envois', x.id); parti++; continue; }
    if (r.etat === 'reseau') { garde = 'reseau'; break; }
    if (r.etat === 'trop' || r.etat === 'plafond') { x.pas = Date.now() + (r.etat === 'trop' ? 15 : 60) * 6e4; x.plus = r.etat === 'trop' ? 'Beaucoup d\'envois en peu de temps : nouvel essai automatique dans un quart d\'heure.' : 'Limite de 50 réponses par jour atteinte : nouvel essai automatique.'; garde = garde || r.etat; }
    else if (r.s >= 500 && r.etat !== 'place') { x.pas = Date.now() + 6e4; garde = 'panne'; } else { x.echec = r.etat; garde = 'echec'; }
    await Mem.garde('envois', x); } }
  finally { enCours = false; }
  if (dit) toast(garde === 'reseau' ? (Mem.durable() ? 'Pas de réseau : la réponse est gardée et partira dès que possible, page ouverte.' : 'Pas de réseau : gardez cette page ouverte jusqu\'à l\'envoi.') : garde === 'echec' ? 'La réponse n\'a pas pu être envoyée.' : garde ? 'Envoi différé : nouvel essai automatique.' : 'Réponse envoyée', 5000);
  else if (parti) toast(parti > 1 ? `${parti} réponses envoyées` : 'Réponse en attente envoyée');
  if (parti && ID) await charge(); else if (D) peint(); else reste();
  clearTimeout(relance); if ([...attente.values()].some(x => !x.echec)) relance = setTimeout(() => envoie(), 60000);
}

async function depart() {
  const h = decodeURIComponent(location.hash.replace(/^#/, '')).trim(); D = null; cartes.clear(); $('#app').innerHTML = '<p class="att">Ouverture…</p>'; attente.clear(); for (const e of await Mem.tous('envois')) attente.set(e.id, e);
  if (!/^[A-Za-z0-9_-]{43}$/.test(h) || !window.crypto || !crypto.subtle) { ID = ''; return fin('inconnu'); }
  CLE = h; ID = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(h)))].map(x => x.toString(16).padStart(2, '0')).join('');
  await charge(); if (!D) return envoie();
  /* saisie interrompue (page fermée par l'appareil photo) : rouverte telle quelle */
  for (const b of await Mem.tous('brouillons')) if (b.lien === ID && (b.texte || b.photos.length || b.fait)) { const c = cartes.get(b.point); if (c) { await ouvreForm(c, false); c.el.scrollIntoView({ block: 'center' }); } }
  if (attente.size) envoie();
}
$('#grandX').onclick = () => $('#grand').close(); $('#grand').onclick = e => { if (e.target.id === 'grand' || e.target.id === 'grandI') $('#grand').close(); };
addEventListener('hashchange', depart); addEventListener('online', async () => { if (ID && horsReseau) await charge(); if (attente.size) envoie(); });
/* retour sur la page : adresses de photos renouvelées (valables 5 minutes) et suites données par l'architecte */
document.addEventListener('visibilitychange', () => { if (document.hidden || !ID || !(D || horsReseau) || Date.now() - recuLe < 24e4) return; charge().then(() => { if (attente.size) envoie(); }); });
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('entreprise-sw.js', { scope: './entreprise.html' }).catch(e => console.warn('hors réseau', e && e.name));
depart();
