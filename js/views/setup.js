// Premier lancement et changement de programme.
import { esc, nbsp, today } from '../util.js';
import { DAY_ORDER, DAY_SHORT, PROGRAMS } from '../library.js';
import { S } from '../store.js';
import { progId, programOf, savedPrograms, savedTplCount, settings } from '../data.js';
import { expChoice, sexChips } from './profile.js';
import { goalForm, setupData } from './goal.js';
import { planFor } from '../nutrition.js';
import { emile } from '../emile.js';
import { programCard } from './program.js';

export function newSetup(mode){ return { mode, step:1, name: settings().name || '', sex:null, birth:'', height:'', weight:'', prog:null, progName:'', days:[], perWeek:null, restart:true, exp:null,
  n:{ on:false, activity:null, goal:'keep', target:'', by:'' }, ask:[] }; }
export function viewSetup(){
  const U = S.setup; const first = U.mode === 'welcome';
  let h = '';
  // Accueil en 4 écrans (version 3.42) : toi, ton niveau, ton entraînement, ton alimentation
  if (first && U.step === 4) return viewSetupFood(U);
  if (first && U.step === 2) return viewSetupLevel(U);
  if (first && U.step !== 3) {
    // Écran 1 : bienvenue et « Toi »
    h += '<section class="card welcome"><img class="hero-logo" src="icons/logo.png" alt="La loutre des Loutrons qui soulève une barre" width="128" height="128"><h1>Bienvenue chez les Loutrons</h1><p class="muted small">Tout reste sur ce téléphone, sans compte. Pense à exporter une sauvegarde de temps en temps, depuis ton profil (le rond en haut à droite).</p></section>';
    h += emile('<p>Salut ! Moi, c’est Émile, ton coach. Note tes séances : je calcule tes objectifs de charge et de reps à partir des précédentes, et je te conseille au fil des semaines.</p>');
    h += '<section class="card"><span class="label">Étape 1 sur 4</span><h3>Toi</h3><label class="f"><span>Prénom ou pseudo</span><input id="setup-name" data-u="name" value="' + esc(U.name) + '" autocomplete="nickname" required></label>' + sexChips('setup-sex', U.sex);
    h += '<label class="f"><span>Date de naissance</span><input type="date" id="setup-birth" data-u="birth" value="' + esc(U.birth) + '" max="' + today() + '"></label>';
    h += '<div class="fields"><label class="f"><span>Taille (cm)</span><input class="n" id="setup-height" data-u="height" inputmode="decimal" value="' + esc(U.height) + '" placeholder="ex. 180"></label>';
    h += '<label class="f"><span>Poids (kg)</span><input class="n" id="setup-weight" data-u="weight" inputmode="decimal" value="' + esc(U.weight) + '" placeholder="ex. 75"></label></div>';
    h += '<p class="muted small">Seul le prénom ou pseudo est obligatoire. Le reste aide l’appli à mieux te conseiller ; tu pourras le compléter plus tard dans ton profil.</p></section>';
    return h + '<button type="button" class="btn primary big" data-act="setup-next">Continuer</button>' + importCard();
  }
  // Écran 2 de l'accueil, ou changement de programme
  if (first) {
    h += '<div class="row between"><button type="button" class="link" data-act="setup-back" data-back>‹ Retour</button><span class="label">Étape 3 sur 4</span></div><h1>Ton entraînement</h1>';
  } else {
    h += '<div class="row between"><h1>Ton programme</h1><button type="button" class="link" data-act="setup-cancel">Fermer</button></div>' + programCard();
  }
  const opt = (k, title, desc) => '<button type="button" class="pick' + (U.prog === k ? ' on' : '') + '" data-act="setup-prog" data-v="' + esc(k) + '" aria-pressed="' + (U.prog === k) + '"><span class="stack" style="gap:2px"><span class="n">' + esc(title) + '</span><span class="m">' + esc(desc) + '</span></span><span aria-hidden="true">' + (U.prog === k ? '✓' : '') + '</span></button>';
  // Changement de programme : d'abord les programmes déjà enregistrés (créés ou déjà suivis), puis ceux qu'on peut commencer
  const saved = first ? [] : savedPrograms(); const pris = saved.map(p => p.id).concat(first ? [] : [progId(programOf())]);
  if (saved.length) h += '<section class="card"><h3>Tes programmes</h3><p class="muted small">Chacun garde ses séances, sa rotation et son nombre de séances par semaine.</p>'
    + saved.map(p => { const n = savedTplCount(p); return opt('saved:' + p.id, p.name || 'Mon programme', n + (n > 1 ? ' séances' : ' séance') + (p.perWeek ? ' · ' + p.perWeek + ' par semaine' : '')); }).join('') + '</section>';
  h += '<section class="card"><h3>' + (first ? 'Ton programme de départ' : 'Commencer un autre programme') + '</h3>' + (first ? '' : '<p class="muted small">Ton programme actuel est gardé avec ses séances : tu le retrouveras dans « Tes programmes ». Ton historique ne change pas.</p>');
  Object.keys(PROGRAMS).filter(k => pris.indexOf(k) < 0).forEach(k => { h += opt(k, PROGRAMS[k].name, PROGRAMS[k].desc); });
  h += opt('custom', 'Créer mon programme', 'Tu le nommes, tu crées tes séances et tu choisis tes exercices.');
  if (U.prog === 'custom') h += '<label class="f"><span>Nom de ton programme</span><input id="setup-pname" data-u="progName" value="' + esc(U.progName) + '" placeholder="ex. Prise de masse"></label><p class="muted small">Tu régleras ta rotation dans Entraînement › Planning, une fois tes séances créées.</p>';
  h += '</section>';
  const reprise = String(U.prog || '').indexOf('saved:') === 0;
  if (U.prog && !reprise) {
    const per = U.perWeek || 3;
    h += '<section class="card"><h3>Combien de séances par semaine ?</h3><p class="muted small">Tes séances reviennent dans l’ordre, quel que soit le jour : l’appli te propose la suivante. Tu pourras aussi prévoir tes jours à l’avance.</p><div class="chips" role="group" aria-label="Séances par semaine">'
      + [2, 3, 4, 5, 6].map(n => '<button type="button" class="chip' + (per === n ? ' on' : '') + '" data-act="setup-per-week" data-v="' + n + '" aria-pressed="' + (per === n) + '">' + n + '</button>').join('') + '</div></section>';
  }
  if (!first) h += '<section class="card"><label class="toggle"><input type="checkbox" id="setup-restart" data-act="setup-restart"' + (U.restart ? ' checked' : '') + '><span><b>Recommencer en semaine 1</b><br><span class="muted small">Nouveau bloc de 6 semaines, en commençant par une semaine de calibration.</span></span></label></section>';
  else h += '<p class="muted small">Douleurs à suivre, autres sports : tu pourras les ajouter plus tard dans ton profil.</p>';
  h += first ? '<button type="button" class="btn primary big" data-act="setup-next">Continuer</button>' : '<button type="button" class="btn primary big" data-act="setup-done">' + (reprise ? 'Reprendre ce programme' : U.prog === 'custom' ? 'Créer ce programme' : 'Passer à ce programme') + '</button>';
  return h;
}
// Écran 2 de l'accueil : le niveau sportif (version 3.42). Il règle le détail des conseils et la prudence du début, jamais la vitesse
// de hausse des charges, qui suit les séances réellement faites
function viewSetupLevel(U){
  let h = '<div class="row between"><button type="button" class="link" data-act="setup-back" data-back>‹ Retour</button><span class="label">Étape 2 sur 4</span></div><h1>Ton niveau</h1>';
  h += emile('<p>' + nbsp('Dis-moi où tu en es en musculation : j’adapte mes explications et ma prudence. Tu pourras le changer quand tu progresses.') + '</p>');
  h += '<section class="card"><h3>Ton niveau en musculation</h3>' + expChoice(U.exp, 'setup-exp') + '</section>';
  return h + '<button type="button" class="btn primary big" data-act="setup-next"' + (U.exp ? '' : ' disabled') + '>Continuer</button>';
}
// Écran 4 de l'accueil : suivre son alimentation ou non. U.ask : données de l'écran 1 encore manquantes, demandées ici.
function viewSetupFood(U){
  let h = '<div class="row between"><button type="button" class="link" data-act="setup-back" data-back>‹ Retour</button><span class="label">Étape 4 sur 4</span></div><h1>Ton alimentation</h1>';
  h += '<section class="card">' + emile('<p>Veux-tu suivre ton alimentation ? Je calcule tes besoins en calories et en protéines, et un rythme réaliste si tu veux perdre de la masse grasse ou prendre de la masse musculaire.</p>');
  h += '<div class="chips" role="group">' + [['1', 'Oui'], ['0', 'Pas maintenant']].map(o => '<button type="button" class="chip txt' + ((U.n.on ? '1' : '0') === o[0] ? ' on' : '') + '" data-act="setup-n-on" data-v="' + o[0] + '" aria-pressed="' + ((U.n.on ? '1' : '0') === o[0]) + '">' + o[1] + '</button>').join('') + '</div>';
  if (U.n.on) {
    if (U.ask.length) {
      h += '<div class="stack"><span class="label">Pour le calcul</span>';
      if (U.ask.indexOf('sex') >= 0) h += sexChips('setup-sex', U.sex);
      if (U.ask.indexOf('birth') >= 0) h += '<label class="f"><span>Date de naissance</span><input type="date" id="setup-birth" data-u="birth" value="' + esc(U.birth) + '" max="' + today() + '"></label>';
      const f = [['height', 'Taille (cm)', 'ex. 180'], ['weight', 'Poids (kg)', 'ex. 75']].filter(x => U.ask.indexOf(x[0]) >= 0);
      if (f.length) h += '<div class="fields">' + f.map(x => '<label class="f"><span>' + x[1] + '</span><input class="n" id="setup-' + x[0] + '" data-u="' + x[0] + '" inputmode="decimal" value="' + esc(U[x[0]]) + '" placeholder="' + x[2] + '"></label>').join('') + '</div>';
      h += '</div>';
    }
    h += goalForm(U.n, planFor(setupData(U), U.n, today()));
  }
  h += '</section><p class="muted small">Tu pourras activer, modifier ou arrêter ce suivi plus tard dans ton profil.</p>';
  return h + '<button type="button" class="btn primary big" data-act="setup-done">C’est parti</button>';
}
function importCard(){
  return '<section class="card"><h3>Tu as déjà une sauvegarde ?</h3><p class="muted small">Importe ton fichier d’export pour retrouver tes séances et tes réglages.</p><label class="btn file-btn"><input type="file" id="import-file" accept=".json,application/json">Importer une sauvegarde (JSON)</label></section>';
}
