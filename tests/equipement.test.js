// Équipement des exercices, haltères, volume, ordre des exercices pendant la séance, expérience et chrono (version 3.40).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { docs, donnees, jour, reglages, seance } from './aide.js';
import { S } from '../js/store.js';
import { dbMode, equipOf, exDef, exLabel, groupItems, loadMult, moveGroup, setVolume, variantsOf, volMult } from '../js/data.js';
import { computeTarget, targetRIR } from '../js/engine.js';
import { sessionVolume } from '../js/social.js';
import { clock } from '../js/util.js';

const ex = id => exDef(id);

test('le développé couché existe à la barre, aux haltères et à la machine, chacun avec son équipement', () => {
  donnees(docs(reglages()));
  assert.equal(equipOf(ex('lib_bench')), 'barre');
  assert.equal(equipOf(ex('ua_bench')), 'halteres');
  assert.equal(equipOf(ex('ex_chestpress')), 'machine');
  assert.equal(equipOf(ex('ex_smithbench')), 'smith');
  assert.equal(exLabel(ex('ua_bench')), 'Haltères');
  // deux exercices distincts, chacun avec son nom et son historique
  assert.equal(ex('ua_bench').name, 'Développé couché haltères');
  assert.equal(ex('ex_chestpress').name, 'Développé couché à la machine');
  assert.notEqual(ex('ua_bench').id, ex('ex_chestpress').id);
});

test('les variantes d’un même mouvement sont reliées, mais restent des exercices distincts', () => {
  donnees(docs(reglages()));
  const ids = variantsOf('lib_bench').map(e => e.id);
  assert.deepEqual(ids.sort(), ['ex_chestpress', 'ex_smithbench', 'ua_bench']);
  assert.equal(variantsOf('ua_bench').some(e => e.id === 'ua_bench'), false);
  assert.deepEqual(variantsOf('ex_kbswing'), []);
  // toute la famille dans un ordre fixe (puces « Matériel » de la séance), l'exercice compris
  assert.deepEqual(variantsOf('ua_bench', true).map(e => e.id), ['lib_bench', 'ua_bench', 'ex_chestpress', 'ex_smithbench']);
});

test('barre, poulie, haltères, kettlebell, machine : l’équipement est reconnu ; poids du corps à part, rien pour le cardio', () => {
  donnees(docs(reglages()));
  ['lib_squat', 'lib_pulldown', 'ex_dbcurl', 'ex_kbswing', 'lb_press', 'ua_lat', 'lib_facepull'].forEach(id => assert.ok(equipOf(ex(id)), id));
  assert.equal(equipOf(ex('ua_pull')), 'pdc');
  assert.equal(equipOf(ex('ex_treadrun')), null);
});

test('deux haltères de 20 kg × 10 reps : 40 kg tenus, 400 kg de volume ; jamais de doublement hors haltères', () => {
  donnees(docs(reglages()));
  const db = ex('ua_bench');
  assert.equal(dbMode(db), 'pair'); assert.equal(loadMult(db), 2); assert.equal(setVolume(db, '20', '10'), 400);
  assert.equal(setVolume(ex('lib_bench'), '60', '10'), 600);
  assert.equal(loadMult(ex('ex_chestpress')), 1);
});

test('un seul haltère n’est pas doublé ; un haltère par bras compte les deux côtés', () => {
  donnees(docs(reglages()));
  const goblet = ex('lib_goblet'); assert.equal(dbMode(goblet), 'one'); assert.equal(setVolume(goblet, '24', '10'), 240);
  // rowing à un bras : 30 kg × 10 reps par bras = 600 kg pour les deux bras
  const row = ex('ex_dbrow'); assert.equal(dbMode(row), 'one'); assert.equal(volMult(row), 2); assert.equal(setVolume(row, '30', '10'), 600);
});

test('des haltères en alterné : poids d’un haltère, reps par bras, les deux bras comptés', () => {
  donnees(docs(reglages(), { x_ex_dbcurl: Object.assign({}, ex('ex_dbcurl'), { id: undefined, custom: undefined, db: 'alt' }) }));
  const c = ex('ex_dbcurl');
  assert.equal(dbMode(c), 'alt'); assert.equal(loadMult(c), 1); assert.equal(setVolume(c, '12', '10'), 240);
});

test('l’équipement choisi dans un exercice modifié l’emporte sur celui lu dans le nom', () => {
  donnees(docs(reglages(), { x_ub_row: Object.assign({}, ex('ub_row'), { id: undefined, custom: undefined, eq: 'halteres' }) }));
  assert.equal(equipOf(ex('ub_row')), 'halteres'); assert.equal(dbMode(ex('ub_row')), 'pair');
});

test('le volume d’une séance compte les deux haltères', () => {
  jour('2026-11-17');
  const a = seance('2026-11-16', { ua_bench: { kg: 20, reps: [10, 10] }, lib_bench: { kg: 60, reps: [5] } });
  donnees(docs(reglages(), a));
  const w = Object.assign({ id: a[0] }, S.docs.get(a[0]));
  assert.equal(sessionVolume(w), 20 * 10 * 2 * 2 + 60 * 5);
});

test('changer l’ordre pendant la séance déplace un superset en entier, sans le séparer', () => {
  const items = [{ ex: 'a' }, { ex: 'b', ss: 'A' }, { ex: 'c', ss: 'A' }, { ex: 'd' }];
  assert.deepEqual(groupItems(items).map(g => g.map(i => i.ex)), [['a'], ['b', 'c'], ['d']]);
  assert.deepEqual(moveGroup(items, 1, 0).map(i => i.ex), ['b', 'c', 'a', 'd']);
  assert.deepEqual(moveGroup(items, 0, 2).map(i => i.ex), ['b', 'c', 'd', 'a']);
  // place hors de la liste : rien ne bouge
  assert.deepEqual(moveGroup(items, 0, 9).map(i => i.ex), ['a', 'b', 'c', 'd']);
});

test('un débutant garde une rep de plus en réserve ; un expert jamais moins que la règle commune', () => {
  const wk = { bw: 2 };
  donnees(docs(reglages({ exp: 'debut' })));
  assert.equal(targetRIR({ cat: 'iso' }, wk), 2); assert.equal(targetRIR({ cat: 'upper' }, wk), 3);
  donnees(docs(reglages({ exp: 'expert' })));
  assert.equal(targetRIR({ cat: 'iso' }, wk), 1); assert.equal(targetRIR({ cat: 'upper' }, wk), 2);
  donnees(docs(reglages()));
  assert.equal(targetRIR({ cat: 'upper' }, wk), 2);
});

test('se déclarer expert ne fait pas monter la charge plus vite', () => {
  jour('2026-11-17');
  const a = seance('2026-11-10', { lib_bench: { kg: 60, reps: [8, 8, 8], rir: 2 } });
  const wk = { bw: 2, block: 1, deload: false };
  donnees(docs(reglages(), a)); const t0 = computeTarget(ex('lib_bench'), wk);
  donnees(docs(reglages({ exp: 'expert' }), a)); const t1 = computeTarget(ex('lib_bench'), wk);
  assert.equal(t1.kg, t0.kg); assert.equal(t1.type, t0.type);
});

test('le chrono se calcule depuis l’heure de début, sans repasser par 0:00', () => {
  assert.equal(clock(0), '0:00'); assert.equal(clock(65000), '1:05'); assert.equal(clock(-500), '0:00'); assert.equal(clock(90 * 60000 + 3000), '90:03');
});
