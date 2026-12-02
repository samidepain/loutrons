// Écran Séance : un exercice ouvert à la fois, la série en cours avec − et +, les autres séries sur une ligne.
import { capFirst, clock, clockCls, daysBetween, esc, fmtDate, fmtKg, fmtRest, lowFirst, nbsp, num } from '../util.js';
import { EQUIP, JUMP_PROTOCOL } from '../library.js';
import { S } from '../store.js';
import { activeWorkout, allTpl, bodyweight, DB_SUFFIX, dbMode, perDb, equipOf, excluded, exDef, exLabel, expOf, variantsOf, history, itemsOf, jumpsOn, loadMult, sessionFocus, sessionGroups, setVolume, testDue, testForBlock, weekInfo, wName, workouts } from '../data.js';
import { lastCardio, prSet, warmup } from '../engine.js';
import { kneeChips } from '../render.js';
import { painZones, ZONES } from '../pain.js';
import { GRIP, noTplCard } from './program.js';
import { emile, hey, returnTip } from '../emile.js';
import { hasMovement } from './movement.js';
import { effortChoice } from './today.js';
import { ring } from '../ring.js';
import { sessionKcal } from '../energy.js';
import { levelOf, xpState } from '../levels.js';
import { levelBar } from './profile.js';
import { ic, ICONS } from '../icons.js';

// Bilan de fin de séance (version 3.43) : une question par zone, une seule fois par séance, au lieu d'une échelle sous chaque exercice.
// « Non » note 0 ; « Oui » ouvre l'échelle de 1 à 10. Mêmes champs qu'avant (w.knee, w.pain) : l'historique et les règles de prudence les lisent tels quels
function painBilan(w){
  const zs = painZones().filter(z => z === 'knee' ? w.lower : ZONES[z].hits && itemsOf(w).some(it => { const e = exDef(it.ex); return e && ZONES[z].hits(e); }));
  return zs.map(z => { const v = z === 'knee' ? w.knee : (w.pain || {})[z]; const yes = v > 0 || (S.painYes || {})[z]; const no = v === 0;
    const name = z === 'knee' ? 'au genou' : ZONES[z].label.toLowerCase();
    return '<div class="bq"><p class="bq-q">' + esc(nbsp(z === 'knee' ? 'Une douleur au genou pendant la séance ?' : 'Une douleur pendant la séance : ' + name + ' ?')) + '</p>'
      + '<div class="chips" role="group" aria-label="Douleur ' + esc(name) + '"><button type="button" class="chip txt' + (no ? ' on' : '') + '" data-act="pain-yn" data-z="' + z + '" data-v="no" aria-pressed="' + no + '">Non</button><button type="button" class="chip txt' + (yes ? ' on' : '') + '" data-act="pain-yn" data-z="' + z + '" data-v="yes" aria-pressed="' + !!yes + '">Oui</button></div>'
      + (yes ? '<p class="small muted">De 1, à peine gênant, à 10, insupportable</p>' + kneeChips(v > 0 ? v : null, z === 'knee' ? 'knee' : 'pain-s', false, z === 'knee' ? null : z, 1) : '') + '</div>';
  }).join('');
}
export function viewSession(){
  const w = S.loaded && activeWorkout();
  if (!w && S.loaded && !allTpl().length) return noTplCard();
  if (!w) return '<section class="card"><h2>Pas de séance en cours</h2><p class="muted">Choisis la séance à faire : les objectifs viennent de tes dernières séances.</p><div class="row">' +
    allTpl().map(t => '<button type="button" class="btn primary" data-act="start" data-v="' + esc(t.id) + '"' + (S.loaded ? '' : ' disabled') + '>' + esc(t.name) + '</button>').join('') + '</div></section>';
  const items = itemsOf(w);
  const { total, done } = setProgress(w);
  const pct = total ? Math.round(done / total * 100) : 0;
  // En-tête compact (il reste collé en haut) : nom et chrono sur une ligne, puis l'avancement ; la série en cours garde la place.
  // Le chrono est écrit déjà à jour : redessiner l'écran (un « + » sur la charge) ne le fait jamais repasser par « 0:00 »
  let h = '<div class="sess-head"><div class="sess-top"><h1>' + esc(wName(w)) + '</h1><span id="elapsed" class="' + clockCls(Date.now() - w.startedAt) + '">' + clock(Date.now() - w.startedAt) + '</span></div>';
  h += '<div class="sess-prog"><div class="bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div><span class="small num">' + done + '/' + total + '<span class="sr"> séries validées</span></span></div>';
  h += '<span class="muted small">Bloc ' + weekInfo(w.date).block + ', ' + (w.deload ? 'décharge' : 'semaine ' + w.blockWeek + '/6') + (w.est ? ' · environ ' + w.est + ' min' : '') + '</span></div>';
  const focus = sessionFocus(w, { open:S.sessOpen, ask:S.rirAsk });
  const groups = sessionGroups(w); const gi = groups.findIndex(g => g.some(it => focus.open.indexOf(it.ex) >= 0));
  h += sessNav(w, groups, gi);
  const b = S.docs.get('b_' + w.date) || {};
  // Conseils du début de séance : seulement sur l'écran du premier exercice, pour laisser la place aux suivants
  const first = gi <= 0;
  if (first && num(b.sleep) != null && num(b.sleep) < 6) h += emile('<p>Nuit courte (' + fmtKg(num(b.sleep)) + ' h) : vise les objectifs, mais garde 1 rep de plus en réserve et ne force pas de record aujourd’hui.</p>', { tone:'warn', key:'sleep:' + w.id });
  // Première séance après plus de 14 jours sans séance : le conseil du retour, en haut de la séance
  const prev = workouts().filter(x => x.status === 'terminée' && x.date < w.date).pop();
  if (first && prev && daysBetween(prev.date, w.date) > 14) h += emile('<p>' + esc(nbsp(returnTip(daysBetween(prev.date, w.date)))) + '</p>', { key:'retour-s:' + prev.date });
  if (first && w.lower && jumpsOn() && testDue(w.date)) {
    h += '<section class="card plan"><div class="stack" style="gap:4px"><h3>Test de détente du bloc ' + weekInfo(w.date).block + '</h3><p class="small">' + esc(JUMP_PROTOCOL) + '</p></div>';
    h += '<div class="fields">' + [0,1,2].map(i => '<label class="f"><span>Essai ' + (i + 1) + ' (cm)</span><input class="n" id="jump-' + i + '" inputmode="decimal" placeholder="cm"></label>').join('') + '</div>';
    const prevT = testForBlock(weekInfo(w.date).block - 1);
    h += (prevT ? '<p class="muted small">Bloc précédent : ' + fmtKg(prevT.cm) + ' cm.</p>' : '') + '<button type="button" class="btn primary" data-act="save-jump">Enregistrer le test</button></section>';
  }
  h += emile('<p>Plus de 75 min : si tu manques de temps, coupe ' + (w.cut ? 'dans cet ordre : ' + esc(w.cut) : 'les dernières séries d’isolation') + '. Ne raccourcis pas les repos des mouvements lourds.</p>', { id:'cutwarn', hidden: Date.now() - w.startedAt < 75 * 60000, tone:'warn', key:'long:' + w.id });
  // Un seul bloc #cur à l'écran : la série en correction, sinon la question des reps en réserve, sinon la série en cours
  const ed = S.setEdit; const edSet = ed && w.ex[ed.ex] && w.ex[ed.ex].sets[ed.i];
  focus.cur = edSet && edSet.done && focus.open.indexOf(ed.ex) >= 0 ? 'edit' : focus.ask ? 'ask' : 'turn';
  // Un exercice à la fois (version 3.40) : celui en cours, ou un superset entier ; les autres sont dans « Toute la séance »
  const g = groups[gi];
  h += '<div class="sess-stage">' + (!g ? '<section class="sess-done"><h2>Toutes les séries sont faites</h2><p class="muted">Note tes sensations si tu veux, puis termine la séance.</p></section>'
    : g.length > 1 && g.every(it => it.kind === 'load' || it.kind === 'bw') ? ssCard(g, w, focus)
    : g.length > 1 ? '<div class="group"><span class="gh">Superset : alterne sans repos, puis repos ' + fmtRest(g[g.length - 1].rest || 90) + '</span>' + g.map(it => openCard(it, w, items.indexOf(it), focus)).join('') + '</div>'
    : openCard(g[0], w, items.indexOf(g[0]), focus)) + '</div>';
  // Passer à l'exercice suivant ne valide rien : les séries notées restent, on peut revenir
  const nx = gi >= 0 ? groups[gi + 1] : null;
  if (nx) h += '<button type="button" class="btn big sess-next" data-act="ex-open" data-v="' + esc(nx[0].ex) + '"><span class="stack"><span>Exercice suivant</span><span class="m">' + esc(groupName(nx)) + '</span></span><span aria-hidden="true">›</span></button>';
  h += '<section class="sess-notes"><label class="label" for="notes-' + w.id + '">Notes</label><textarea id="notes-' + w.id + '" data-f="notes" placeholder="Sensations, réglages de machine, ce qui a gêné…">' + esc(w.notes || '') + '</textarea></section>';
  // Une seule action orange : « Valider la série » pendant la séance, « Terminer la séance » une fois tout validé
  const allDone = !focus.ask && items.every(it => { const st = w.ex[it.ex]; return !st || st.skip || finished(it, st); });
  // Terminer avant la fin demande une confirmation : la séance ne peut plus être reprise ensuite
  const left = total - done;
  if (S.confirm === 'finish' && left > 0) h += '<div class="alert warn"><p>' + left + ' série' + (left > 1 ? 's' : '') + ' pas encore validée' + (left > 1 ? 's' : '') + ' : elles ne compteront pas. La séance ne pourra plus être reprise.</p></div><button type="button" class="btn big" data-act="finish-yes">Terminer quand même</button><button type="button" class="link" data-act="finish-no">Continuer la séance</button>';
  else h += '<button type="button" class="btn' + (allDone ? ' primary' : '') + ' big" data-act="' + (left > 0 ? 'finish' : 'finish-yes') + '">Terminer la séance</button>';
  h += S.confirm === 'abandon' ? '<button type="button" class="btn danger big" data-act="abandon-yes">Confirmer : supprimer cette séance</button>' : '<button type="button" class="btn ghost big" data-act="abandon">Abandonner la séance</button>';
  return h;
}

const groupName = g => g.map(it => it.name).join(' + ');
const groupDone = (w, g) => g.every(it => { const st = w.ex[it.ex]; return !st || st.skip || finished(it, st); });
// Position dans la séance : flèches précédent et suivant, « Exercice 2 sur 6 » avec un point par exercice ; le milieu ouvre toute la séance
function sessNav(w, groups, gi){
  const n = groups.length; const prev = gi > 0 ? groups[gi - 1] : gi < 0 && n ? groups[n - 1] : null; const next = gi >= 0 ? groups[gi + 1] : null;
  const arrow = (g, lab, ch) => '<button type="button" class="sn-arrow" data-act="ex-open" data-v="' + (g ? esc(g[0].ex) : '') + '"' + (g ? '' : ' disabled') + ' aria-label="' + lab + (g ? ' : ' + esc(groupName(g)) : '') + '">' + ch + '</button>';
  return '<nav class="sess-nav" aria-label="Exercices de la séance">' + arrow(prev, 'Exercice précédent', ICONS.prev)
    + '<button type="button" class="sn-mid" data-act="sess-list"><span class="sn-pos">' + (gi >= 0 ? 'Exercice ' + (gi + 1) + ' sur ' + n : 'Tout est fait') + '</span>'
    + '<span class="sn-dots" aria-hidden="true">' + groups.map((g, k) => '<i class="' + (k === gi ? 'on' : groupDone(w, g) ? 'ok' : '') + '"></i>').join('') + '</span><span class="sn-all">Toute la séance</span></button>'
    + arrow(next, 'Exercice suivant', ICONS.next) + '</nav>';
}
// Toute la séance (fenêtre) : les exercices dans l'ordre avec leur avancement ; toucher : y aller ; maintenir puis glisser : changer l'ordre.
// Un superset se déplace en entier : ses exercices restent ensemble
export function viewSessList(){
  const w = activeWorkout(); if (!w) return '';
  const groups = sessionGroups(w); const open = sessionFocus(w, { open:S.sessOpen, ask:S.rirAsk }).open;
  const state = g => g.map(it => { const st = w.ex[it.ex]; if (!st || st.skip) return 'passé'; if (it.kind === 'check') return st.done ? 'fait' : 'à faire';
    const d = st.sets.filter(x => x.done).length; return finished(it, st) ? d + '/' + st.sets.length + ' ✓' : d ? d + '/' + st.sets.length + ' séries' : 'à faire'; }).join(' · ');
  let h = '<div class="row between"><button type="button" class="link" data-act="sess-list-close">Fermer</button><span class="label">' + esc(wName(w)) + '</span></div><h1>Toute la séance</h1>';
  if (groups.length > 1) h += '<p class="muted small">Touche un exercice pour y aller. Maintiens-le puis glisse pour changer l’ordre : ses séries restent avec lui.</p>';
  h += '<div class="rot-list sg-list">' + groups.map((g, k) => { const names = groupName(g); const on = g.some(it => open.indexOf(it.ex) >= 0);
    return '<div class="rot-row sg-row' + (on ? ' on' : '') + (groupDone(w, g) ? ' complete' : '') + '" data-g="' + k + '"><button type="button" class="rot-grip" data-i="' + k + '" aria-label="Déplacer ' + esc(names) + ' (flèches haut et bas)">' + GRIP + '</button>'
      + '<button type="button" class="sg-go" data-act="sess-pick" data-v="' + esc(g[0].ex) + '"' + (on ? ' aria-current="step"' : '') + '><span class="rot-n num">' + (k + 1) + '</span><span class="stack sg-t">' + (g.length > 1 ? '<span class="label">Superset</span>' : '')
      + '<span class="n">' + esc(names) + '</span><span class="m">' + esc(state(g)) + '</span></span></button></div>'; }).join('') + '</div>';
  return h + '<button type="button" class="btn" data-act="pick-add">+ Ajouter un exercice à cette séance</button><p class="muted small sess-hint">« Remplacer », « Passer », « Ajouter » et l’ordre ne valent que pour aujourd’hui : ta séance modèle ne change pas.</p>';
}
// Superset en tours (version 3.40) : « Tour 2 sur 3 », puis chaque exercice avec sa lettre ; la série à faire s'ouvre sous l'exercice dont c'est
// le tour (alternance déjà calculée par sessionFocus), l'autre montre sa série du tour ; en bas, le tableau des tours, chaque série faite corrigeable
function ssCard(g, w, focus){
  const items = itemsOf(w); const st = it => w.ex[it.ex] || { sets:[] }; const act = g.filter(it => !st(it).skip);
  const n = Math.max(1, ...g.map(it => st(it).sets.length)); const doneN = it => st(it).sets.filter(x => x.done).length;
  const fin = act.every(it => finished(it, st(it))); const round = act.length ? Math.min(n, Math.min(...act.map(doneN)) + 1) : n;
  let h = '<section class="ex open ss-card" data-ex="' + esc(g[0].ex) + '"><div class="ss-h"><span class="label">Superset</span><h2 class="ss-round num">' + (fin ? 'Tous les tours sont faits' : 'Tour ' + round + ' sur ' + n) + '</h2>'
    + '<span class="muted small">' + esc(nbsp('Enchaîne sans repos, puis ' + fmtRest(g[g.length - 1].rest || 90) + ' de repos après le tour.')) + '</span></div>';
  g.forEach((it, k) => { h += ssEx(it, w, items.indexOf(it), focus, LETTERS[k], round); });
  h += '<div class="ss-rounds"><span class="label">Tours</span>';
  for (let r = 0; r < n; r++) {
    h += '<div class="ss-rnd' + (!fin && r === round - 1 ? ' now' : '') + '"><span class="ss-rn num">' + (r + 1) + '</span><span class="ss-cells">' + g.map((it, k) => {
      const s = st(it).sets[r]; const t = w.targets[it.ex] || {};
      if (st(it).skip || !s) return '<span class="ss-cell muted">' + LETTERS[k] + ' · —</span>';
      const txt = LETTERS[k] + ' · ' + setText(it, s, t, r);
      return s.done ? '<button type="button" class="ss-cell done" data-act="set-edit" data-ex="' + esc(it.ex) + '" data-i="' + r + '"><span class="sr">Corriger </span>' + esc(txt) + ' <span aria-hidden="true">✓</span></button>' : '<span class="ss-cell">' + esc(txt) + '</span>';
    }).join('') + '</span></div>';
  }
  return h + '<button type="button" class="link" data-act="ss-addset" data-v="' + esc(g.map(it => it.ex).join(',')) + '">+ Ajouter un tour</button></div></section>';
}
const LETTERS = 'ABCDEFGH';
function ssEx(it, w, idx, focus, L, round){
  const key = it.ex; const st = w.ex[key] || { sets:[] }; const t = w.targets[key] || {}; const e = exDef(key) || it; const fin = finished(it, st);
  const turn = focus.turn && focus.turn.ex === key ? focus.turn.i : -1;
  const ed = S.setEdit && S.setEdit.ex === key && st.sets[S.setEdit.i] && st.sets[S.setEdit.i].done ? S.setEdit.i : -1;
  let h = '<div class="ss-ex' + (turn >= 0 || ed >= 0 || focus.ask === key ? ' cur' : '') + (fin ? ' complete' : '') + '" data-ex="' + esc(key) + '"><div class="ss-exh"><span class="ss-l" aria-hidden="true">' + L + '</span><div class="stack ex-h">'
    + '<h3 class="exname">' + esc(it.name) + '</h3><span class="presc">' + esc(prescOf(it, t)) + '</span></div></div>';
  if (!st.skip) h += equipRow(it, w, idx, st);
  if (t.type && t.kg != null && !st.skip) h += '<p class="small ss-tg"><span class="pill ' + (PILL[t.type] || '') + '">' + esc(t.label) + '</span> ' + esc(kgLabel(it, t.kg)) + (Array.isArray(t.reps) ? ' × ' + t.reps.join(', ') : '') + '</p>';
  if (st.skip) h += '<p class="muted small">Passé pour aujourd’hui.</p><button type="button" class="btn sm" data-act="unskip" data-ex="' + esc(key) + '">Je le fais finalement</button>';
  else if (ed >= 0) h += curSet(it, w, ed, true, focus.cur === 'edit');
  else if (turn >= 0) h += curSet(it, w, turn, false, focus.cur === 'turn');
  else if (focus.ask === key) h += rirAsk(key, t, focus.cur === 'ask');
  else if (!fin) h += '<p class="muted small ss-wait">' + esc(nbsp('Série ' + Math.min(round, st.sets.length) + ' juste après l’autre exercice.')) + '</p>';
  else if (focus.ask !== key) h += '<div class="stack" style="gap:6px"><span class="label">Reps en réserve sur la dernière série</span><div class="chips">' + [0,1,2,3,4].map(v => '<button type="button" class="chip' + (st.rir === v ? ' on' : '') + '" data-act="rir" data-ex="' + esc(key) + '" data-v="' + v + '" aria-pressed="' + (st.rir === v) + '">' + (v === 4 ? '4+' : v) + '</button>').join('') + '</div></div>';
  h += exActs(e, key, idx, !st.skip && !fin && !st.sets.some(s => s.done));
  return h + '</div>';
}
// Matériel de l'exercice (version 3.42) : une puce par équipement de ses variantes (barre, haltères, machine…). En choisir une autre remplace
// l'exercice pour aujourd'hui, tant qu'aucune série n'est validée ; chaque variante garde son propre historique
function equipRow(it, w, idx, st){
  // Ordre fixe, celui de la famille (les puces ne bougent pas quand on change) ; une puce par équipement, l'exercice en cours pour le sien
  const cur = exDef(it.ex) || it; const hid = excluded(); const byEq = new Map();
  variantsOf(it.ex, true).filter(v => v.id === cur.id || (!w.ex[v.id] && hid.indexOf(v.id) < 0)).forEach(v => { const q = equipOf(v); if (q && (!byEq.has(q) || v.id === cur.id)) byEq.set(q, v); });
  const opts = [...byEq.values()];
  if (opts.length < 2) return '';
  const locked = (st.sets || []).some(s => s.done);
  return '<div class="eq-row"><span class="label">Matériel</span><div class="chips" role="group" aria-label="Matériel de ' + esc(it.name) + '">' + opts.map(v => { const on = v.id === cur.id;
    return '<button type="button" class="chip txt' + (on ? ' on' : '') + '" data-act="eq-swap" data-i="' + idx + '" data-v="' + esc(v.id) + '" aria-pressed="' + on + '"' + (locked && !on ? ' disabled' : '') + '>' + esc(exLabel(v)) + '</button>'; }).join('') + '</div>'
    + (locked ? '<p class="muted small">Séries déjà validées : le matériel ne change plus aujourd’hui.</p>' : '') + '</div>';
}
// Voir le mouvement, Remplacer, Passer : des actions secondaires, en texte avec un pictogramme, sans cadre (la série en cours reste la vedette)
const exActs = (e, key, idx, canSkip) => '<div class="ex-acts">' + (hasMovement(e) ? '<button type="button" class="ex-act" data-act="move-open" data-v="' + esc(key) + '">' + ICONS.play + 'Voir le mouvement</button>' : '')
  + '<button type="button" class="ex-act" data-act="pick-replace" data-i="' + idx + '">' + ICONS.replace + 'Remplacer</button>'
  + (canSkip ? '<button type="button" class="ex-act" data-act="skip" data-ex="' + esc(key) + '">' + ICONS.skip + 'Passer</button>' : '') + '</div>';
const PILL = { up:'good', reps:'acc', calib:'court', back:'court', deload:'court', down:'warn', reset:'warn', hold:'warn', confirm:'court', skip:'bad', opt:'', plyo:'acc', check:'' };
// Équipement et consigne : « Haltères · 3 × 6-8 · repos 2 min 30 · 2 en réserve » (rien pour « Autre »)
function prescOf(it, t){
  const q = equipOf(it); const eq = q && q !== 'autre' && q !== 'pdc' ? EQUIP[q] + (dbMode(it) === 'one' ? ' (un seul)' : dbMode(it) === 'alt' ? ' en alterné' : '') + ' · ' : '';
  if (it.kind === 'load' || it.kind === 'bw') return eq + (t.sets || it.sets) + ' × ' + it.lo + '-' + it.hi + (it.uni || dbMode(it) === 'alt' ? (/jambe|fente|squat|step|mollet|presse|leg|fessier|rdl|terre/i.test(it.name) ? ' par jambe' : ' par bras') : '') + ' · repos ' + fmtRest(it.rest) + (t.rir != null ? ' · ' + t.rir + ' en réserve' : '');
  if (it.kind === 'plyo') return (t.sets || it.sets) + ' × ' + it.lo + ' ' + it.unit;
  return it.kind === 'cardio' ? it.lo + ' min' : '';
}
// Charge visée en toutes lettres : « 20 kg par haltère » pour deux haltères ou en alterné (le poids noté est celui d'un haltère)
const kgLabel = (it, v) => it.kind === 'bw' ? (v > 0 ? 'Lest ' + fmtKg(v) + ' kg' : 'Poids du corps') : fmtKg(v) + ' kg' + (dbMode(it) === 'pair' || dbMode(it) === 'alt' ? ' par haltère' : '');
// Sous la série en cours, pour deux haltères : la charge totale tenue (aussi mise à jour pendant la saisie, actions.js)
export function totText(it, kg){ const k = num(kg); return loadMult(it) === 2 && k > 0 ? nbsp('2 haltères de ' + fmtKg(k) + ' kg : ' + fmtKg(k * 2) + ' kg au total') : ''; }
// Volume soulevé d'une séance (poids × reps × haltères et côtés), pour l'écran de fin
function workVolume(w){ let v = 0; itemsOf(w).forEach(it => { if (it.kind === 'load') ((w.ex[it.ex] || {}).sets || []).forEach(s => { if (s.done) v += setVolume(it, s.kg, s.reps); }); }); return Math.round(v); }
// Séries validées sur les séries prévues (exercices passés exclus ; une case à cocher compte pour une série)
function setProgress(w){
  let total = 0, done = 0;
  itemsOf(w).forEach(it => { const st = w.ex[it.ex]; if (!st || st.skip) return; if (it.kind === 'check') { total++; if (st.done) done++; } else { total += st.sets.length; done += st.sets.filter(s => s.done).length; } });
  return { total, done };
}
// Écran de fin de séance (fenêtre) : anneau des séries, durée, dépense, effort, records, Émile
export function viewEnd(){
  const w = S.docs.get(S.summary.id); if (!w) return '';
  const { total, done } = setProgress(w); const kc = sessionKcal(w, bodyweight()); const prs = S.summary.prs || [];
  let h = '<div class="end' + (S.summary.enter ? ' enter' : '') + '"><div class="end-top">' + ring(total ? done / total : 1, { label:done + ' séries validées sur ' + total, html:'<b class="num end-n">' + done + '</b><span class="muted small">sur ' + total + ' séries</span>' })
    + '<div class="stack end-t"><span class="label">Séance terminée</span><h1>' + esc(wName(w)) + '</h1></div></div>';
  h += '<div class="stats"><div class="stat"><span class="v">' + (w.duration ? w.duration + '<small>min</small>' : '—') + '</span><span class="l">durée</span></div><div class="stat"><span class="v">' + (kc == null ? '—' : Math.round(kc / 10) * 10) + '<small>kcal</small></span><span class="l">dépensées</span></div><div class="stat"><span class="v">' + prs.length + '</span><span class="l">' + (prs.length > 1 ? 'records' : 'record') + '</span></div></div>';
  const vol = workVolume(w); if (vol > 0) h += '<p class="muted small end-vol">' + esc(nbsp('Volume soulevé : ' + vol.toLocaleString('fr-FR') + ' kg (charge × reps, deux haltères comptés deux fois)')) + '</p>';
  // Bilan de la séance : l'effort ressenti (Facile à Très intense), puis la douleur, une seule fois
  h += '<section class="bilan"><h2>Ton bilan</h2><div class="bq"><p class="bq-q">Comment était l’effort&nbsp;?</p>' + effortChoice(w, true) + '</div>' + painBilan(w) + '</section>';
  if (prs.length) h += '<section class="card gold"><div class="ring-row"><span class="trophy" aria-hidden="true">' + TROPHY + '</span><h2>' + (prs.length > 1 ? prs.length + ' nouveaux records' : 'Nouveau record') + '</h2></div>' + prs.map(p => '<p class="small">' + esc(p) + '</p>').join('') + '</section>';
  // XP gagnée avec cette séance et niveau ; un niveau passé grâce à elle est annoncé en titre
  const x = xpState(); const gain = x.bySession[w.id] || 0;
  if (gain) h += '<section class="end-xp"><div class="ring-row">' + ic('trend') + '<div class="stack rec-t"><h2>' + (levelOf(x.total - gain) < x.level ? 'Niveau ' + x.level + ' atteint' : '+' + gain + ' XP') + '</h2>' + (levelOf(x.total - gain) < x.level ? '<span class="small">+' + gain + ' XP avec cette séance</span>' : '') + '</div></div>' + levelBar() + '</section>';
  // Émile en pied (logo), qui signe le message ; lumière douce derrière lui (réussite)
  // Émile saute de joie une fois, à l'arrivée de l'écran (plus haut pour un record ou un niveau passé) ; jamais pendant la séance
  const fete = prs.length || (gain && levelOf(x.total - gain) < x.level);
  h += '<div class="end-emile"><img class="end-logo' + (S.summary.enter ? (fete ? ' e-cheer' : ' e-hop') : '') + '" src="icons/logo.png" alt="" width="96" height="96"><p><span class="who">Émile</span><br>' + esc(nbsp(hey(prs.length ? 'Bien joué : ' + (prs.length > 1 ? 'de nouveaux records !' : 'un nouveau record !') : 'Séance enregistrée. Pas de record cette fois : la régularité compte plus que chaque séance.'))) + '</p></div>';
  // Débutant déclaré : un repère de récupération (règle de l'appli, pas un résultat d'étude)
  if (expOf() === 'debut') h += '<p class="muted small end-vol">' + esc(nbsp('Pour bien récupérer, laisse au moins un jour avant de retravailler les mêmes muscles, et dors suffisamment.')) + '</p>';
  // Partager reste un choix : un bouton gris sous l'action principale, jamais automatique
  return h + '<button type="button" class="btn primary big" data-act="close-summary">Retour à Aujourd’hui</button><button type="button" class="btn big" data-act="share-open">Partager ma séance</button></div>';
}
const TROPHY = '<svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/></svg>';

const finished = (it, st) => it.kind === 'check' ? !!st.done : st.sets.length > 0 && st.sets.every(s => s.done);
// Reps affichées : celles notées, sinon celles visées pour cette série, sinon le bas de la fourchette
const repsOf = (it, s, t, i) => num(s.reps) != null ? num(s.reps) : (Array.isArray(t.reps) && t.reps[i] != null ? t.reps[i] : it.lo);
const kgText = (it, v) => it.kind === 'bw' ? (v > 0 ? 'Lest ' + fmtKg(v) + ' kg' : 'PdC') : fmtKg(v) + ' kg' + (perDb(it) ? DB_SUFFIX : '');
// Une série en texte : « 49,5 kg × 6 », « PdC × 9 », « 4 sauts » ; charge encore inconnue (calibration) : « 6 reps »
const setText = (it, s, t, i) => { if (it.kind === 'plyo') return it.lo + ' ' + it.unit; const v = num(s.kg) == null ? t.kg : num(s.kg); return it.kind === 'load' && v == null ? repsOf(it, s, t, i) + ' reps' : kgText(it, v) + ' × ' + repsOf(it, s, t, i); };

// Série en cours, ou série faite en correction : − et + pour la charge et les reps, puis Valider (ou Enregistrer la correction)
function curSet(it, w, i, edit, withId){
  const key = esc(it.ex); const s = w.ex[it.ex].sets[i]; const t = w.targets[it.ex] || {}; const n = i + 1;
  const at = ' data-ex="' + key + '" data-i="' + i + '"';
  const box = '<div class="cur-set"' + (withId ? ' id="cur"' : '') + '>';
  if (it.kind === 'plyo') return box + '<span class="plyo-lab">' + it.lo + ' ' + esc(it.unit) + '</span><button type="button" class="btn primary big" data-act="done"' + at + '>Valider la série ' + n + '</button></div>';
  const step = it.step || (exDef(it.ex) || {}).step || 1;
  const kg = num(s.kg); const reps = repsOf(it, s, t, i);
  const row = (f, lab, val, unit, mode, ph, less, more) => '<div class="stepper"><span class="st-lab">' + lab + '</span>'
    + '<button type="button" class="step" data-act="step" data-f="' + f + '" data-v="-1"' + at + ' aria-label="' + less + '">' + ICONS.minus + '</button>'
    + '<label class="fld"><input id="' + f + '-' + key + '-' + i + '" data-f="' + f + '"' + at + ' inputmode="' + mode + '" autocomplete="off" value="' + esc(val) + '" placeholder="' + ph + '" aria-label="' + lab + ', série ' + n + '"><span>' + unit + '</span></label>'
    + '<button type="button" class="step" data-act="step" data-f="' + f + '" data-v="1"' + at + ' aria-label="' + more + '">' + ICONS.plus + '</button></div>';
  const dm = dbMode(it); const kl = it.kind === 'bw' ? 'Lest' : dm === 'pair' || dm === 'alt' ? 'Par haltère' : dm === 'one' ? 'Haltère' : 'Charge';
  let h = box + row('kg', kl, kg == null ? '' : fmtKg(kg), 'kg', 'decimal', it.kind === 'bw' ? '0' : '', 'Moins ' + fmtKg(step) + ' kg', 'Plus ' + fmtKg(step) + ' kg')
    + (loadMult(it) === 2 ? '<p class="muted small tot" id="tot-' + key + '-' + i + '" aria-live="polite">' + esc(totText(it, kg)) + '</p>' : '')
    + row('reps', 'Reps', String(reps), 'reps', 'numeric', String(reps), 'Une rep de moins', 'Une rep de plus');
  h += edit ? '<button type="button" class="btn big" data-act="set-save"' + at + '>Enregistrer la correction</button><button type="button" class="link" data-act="set-undo"' + at + '>Annuler la validation</button>'
    : '<button type="button" class="btn primary big" data-act="done"' + at + '>Valider la série ' + n + '</button>';
  return h + '</div>';
}
// Séries faites (touchées : correction) et à venir (grisées)
function setLine(it, w, i, pr){
  const s = w.ex[it.ex].sets[i]; const t = w.targets[it.ex] || {}; const n = i + 1; const txt = setText(it, s, t, i);
  if (!s.done) return '<div class="set-line next"><span class="sn">' + n + '</span><span class="sl-v">' + esc(txt) + '</span></div>';
  // Nom pour les lecteurs d'écran : l'action (texte caché), puis le texte visible
  const act = it.kind === 'plyo' ? 'done' : 'set-edit'; const lab = it.kind === 'plyo' ? 'Annuler la validation de la série' : 'Corriger la série';
  // Série record (meilleure force estimée que les séances d'avant) : petit trophée doré à la place de la coche
  const rec = pr && pr.i === i;
  return '<button type="button" class="set-line done' + (rec ? ' pr' : '') + (S.justDone === it.ex + ':' + i ? ' flash' : '') + '" data-act="' + act + '" data-ex="' + esc(it.ex) + '" data-i="' + i + '"><span class="sn"><span class="sr">' + lab + ' </span>' + n + '</span><span class="sl-v">' + esc(txt) + '</span>'
    + (rec ? '<span class="sl-pr"><span class="trophy xs" aria-hidden="true">' + TROPHY + '</span>Record</span>' : '<span class="sl-ok" aria-hidden="true">✓</span>') + '</button>';
}

// Question des reps en réserve, juste après la dernière série : la valeur visée est signalée, jamais choisie à la place de la personne
function rirAsk(key, t, withId){
  const k = esc(key);
  return '<div class="cur-set rir-ask"' + (withId ? ' id="cur"' : '') + '><p class="rir-q">Reps en réserve sur la dernière série&nbsp;?</p><div class="chips" role="group" aria-label="Reps en réserve">'
    + [0,1,2,3,4].map(v => '<span class="rir-c"><button type="button" class="chip" data-act="rir" data-ex="' + k + '" data-v="' + v + '" aria-pressed="false"' + (v === t.rir ? ' aria-describedby="vise-' + k + '"' : '') + '>' + (v === 4 ? '4+' : v) + '</button>' + (v === t.rir ? '<span class="vise" id="vise-' + k + '">visé</span>' : '') + '</span>').join('')
    + '</div><button type="button" class="link" data-act="rir-skip" data-ex="' + k + '">Passer la question</button></div>';
}
// Exercice ouvert : en-tête, objectif, dernière fois, séries
function openCard(it, w, idx, focus){
  const key = it.ex; const st = w.ex[key] || { sets:[] }; const t = w.targets[key] || {};
  const e = exDef(key) || it; const fin = finished(it, st);
  const presc = prescOf(it, t); const pillCls = PILL[t.type] || ''; const xp = expOf();
  let h = '<section class="ex open' + (st.skip ? ' skipped' : '') + (fin ? ' complete' : '') + '" data-ex="' + esc(key) + '">';
  h += '<div class="stack ex-h"><h2 class="exname">' + esc(it.name) + '</h2>' + (fin ? '<span class="pill good ex-fin">Terminé ✓</span>' : '') + (presc ? '<span class="presc">' + esc(presc) + '</span>' : '')
    // Passer : seulement tant qu'aucune série n'est validée (machine prise, pas envie) ; la séance modèle ne change pas
    + exActs(e, key, idx, !st.skip && !fin && it.kind !== 'check' && !st.sets.some(s => s.done)) + '</div>';
  if (it.kind === 'load' || it.kind === 'bw') h += equipRow(it, w, idx, st);
  // Débutant déclaré : la consigne d'exécution est affichée dans la carte (ailleurs, elle est dans « Voir le mouvement »)
  if (xp === 'debut' && e.cue && it.kind !== 'check') h += '<p class="small cue-b">' + esc(e.cue) + '</p>';
  if (t.type && t.type !== 'check') {
    const kgTxt = t.kg != null && it.kind !== 'plyo' ? '<b class="num" style="font-size:18px">' + esc(kgLabel(it, t.kg)) + '</b>' + (Array.isArray(t.reps) ? ' × ' + t.reps.join(', ') : '') + '<br>' : '';
    // Confirmé ou expert : l'explication d'une progression ordinaire est retirée (la charge et les reps suffisent) ; les reprises et baisses gardent la leur
    const brief = (xp === 'conf' || xp === 'expert') && ['up', 'reps', 'confirm'].indexOf(t.type) >= 0 && t.kg != null;
    h += '<div class="target"><span class="pill ' + pillCls + ' tl">' + esc(t.label) + '</span><p>' + kgTxt + (brief ? '' : esc(t.text || '')) + '</p></div>';
    const wu = warmup(Object.assign({}, e, it), t); if (wu && !st.sets.some(s => s.done)) h += '<p class="last">' + esc(wu) + '</p>';
  }
  if (it.kind === 'load' || it.kind === 'bw') {
    const last = history(key, w.id)[0];
    if (last) h += '<p class="last">Dernière fois (' + esc(fmtDate(last.date)) + (dbMode(it) === 'pair' || dbMode(it) === 'alt' ? ', par haltère' : '') + ') : <b>' + last.sets.map(s => (it.kind === 'bw' && !s.kg ? 'PdC' : fmtKg(s.kg)) + '×' + s.reps).join(' · ') + '</b>' + (last.rir != null ? ' · ' + (last.rir >= 4 ? '4+' : last.rir) + ' en réserve' : '') + '</p>';
  }
  const turn = focus.turn && focus.turn.ex === key ? focus.turn.i : -1;
  if (it.kind === 'cardio') {
    const lv = e.levels || []; const s = st.sets[0] || {}; const last = lastCardio(key, w.id);
    if (last) h += '<p class="last">Dernière fois (' + esc(fmtDate(last.date)) + ') : <b>' + last.min + ' min' + (last.km ? ' · ' + fmtKg(last.km) + ' km' : '') + '</b>' + (lv.find(l => l[0] === last.level) ? ' · ' + esc(lowFirst(lv.find(l => l[0] === last.level)[1])) : '') + '</p>';
    if (lv.length > 1) h += '<div class="stack" style="gap:6px"><span class="label">Allure</span><div class="chips">' + lv.map(l => '<button type="button" class="chip txt' + (st.level === l[0] ? ' on' : '') + '" data-act="clevel" data-ex="' + esc(key) + '" data-v="' + l[0] + '" aria-pressed="' + (st.level === l[0]) + '"' + (s.done ? ' disabled' : '') + '>' + esc(l[1]) + '</button>').join('') + '</div>' + (lv.find(l => l[0] === st.level) && lv.find(l => l[0] === st.level)[2] ? '<p class="muted small">' + esc(capFirst(lv.find(l => l[0] === st.level)[2])) + '</p>' : '') + '</div>';
    if (s.done) h += '<button type="button" class="set-line done" data-act="done" data-ex="' + esc(key) + '" data-i="0"><span class="sn"><span class="sr">Annuler la validation du cardio </span><span aria-hidden="true">⏱</span></span><span class="sl-v">' + esc(s.min + ' min' + (num(s.km) ? ' · ' + fmtKg(num(s.km)) + ' km' : '')) + '</span><span class="sl-ok" aria-hidden="true">✓</span></button>';
    else h += '<div class="cur-set"' + (turn === 0 && focus.cur === 'turn' ? ' id="cur"' : '') + '><div class="sets"><div class="setrow cardio"><span class="sn">⏱</span>'
      + '<label class="fld"><input id="min-' + esc(key) + '-0" data-f="min" data-ex="' + esc(key) + '" data-i="0" inputmode="numeric" autocomplete="off" value="' + esc(s.min == null ? '' : s.min) + '" placeholder="' + it.lo + '" aria-label="Durée en minutes"><span>min</span></label>'
      + (e.dist ? '<label class="fld"><input id="km-' + esc(key) + '-0" data-f="km" data-ex="' + esc(key) + '" data-i="0" inputmode="decimal" autocomplete="off" value="' + esc(s.km == null || s.km === '' ? '' : s.km) + '" placeholder="km" aria-label="Distance en km, facultative"><span>km</span></label>' : '')
      + '</div></div><button type="button" class="btn primary big" data-act="done" data-ex="' + esc(key) + '" data-i="0">Valider le cardio</button></div>';
  } else if (it.kind === 'check') {
    h += '<p class="small">' + esc(e.cue || '') + '</p>';
    h += st.done ? '<div class="row between"><span class="pill good">Fait ✓</span><button type="button" class="btn" data-act="check" data-ex="' + esc(key) + '">Annuler</button></div>'
      : '<div class="cur-set"' + (turn === 0 && focus.cur === 'turn' ? ' id="cur"' : '') + '><button type="button" class="btn primary big" data-act="check" data-ex="' + esc(key) + '">Marquer comme fait</button></div>';
  } else if (st.skip) {
    h += t.type === 'skip' ? '<p class="muted small">Passé cette semaine.</p>' : (t.type === 'opt' ? '' : '<p class="muted small">Passé pour aujourd’hui : ta séance modèle ne change pas.</p>') + '<button type="button" class="btn" data-act="unskip" data-ex="' + esc(key) + '">' + (t.type === 'opt' ? 'Je le fais cette semaine' : 'Je le fais finalement') + '</button>';
  } else {
    // Une série en correction prend la place de la série en cours (qui s'affiche alors comme une série à venir)
    const ed = S.setEdit && S.setEdit.ex === key && st.sets[S.setEdit.i] && st.sets[S.setEdit.i].done ? S.setEdit.i : -1;
    const pr = prSet(w, it);
    h += '<div class="sets">' + st.sets.map((s, i) => i === ed ? curSet(it, w, i, true, focus.cur === 'edit') : (i === turn && ed < 0 ? curSet(it, w, i, false, focus.cur === 'turn') : setLine(it, w, i, pr))).join('') + '</div>';
    if (focus.ask === key) h += rirAsk(key, t, focus.cur === 'ask');
    h += '<div class="row between"><button type="button" class="link" data-act="addset" data-ex="' + esc(key) + '">+ Ajouter une série</button>' + (st.sets.length > 1 && !st.sets[st.sets.length - 1].done ? '<button type="button" class="link" data-act="rmset" data-ex="' + esc(key) + '">Retirer la dernière</button>' : '') + '</div>';
    if (fin && it.kind !== 'plyo' && focus.ask !== key) h += '<div class="stack" style="gap:6px"><span class="label">Reps en réserve sur la dernière série</span><div class="chips">' + [0,1,2,3,4].map(v => '<button type="button" class="chip' + (st.rir === v ? ' on' : '') + '" data-act="rir" data-ex="' + esc(key) + '" data-v="' + v + '" aria-pressed="' + (st.rir === v) + '">' + (v === 4 ? '4+' : v) + '</button>').join('') + '</div></div>';
  }
  return h + '</section>';
}
