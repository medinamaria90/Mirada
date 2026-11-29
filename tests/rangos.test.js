// Rangos recalibrados (29/11): umbrales para un jugador de 10 minutos al día, el caso de María (Renacimiento casi
// acabado → Aficionado), el rango guardado que se recalcula al cargar y sin subidas falsas tras recalcularlo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RANKS, RANK_SCALE, XP_PER_DAY, rankFor, settleRank } from '../app/js/engine/ranks.js';
import { emptyProgress } from '../app/js/engine/progress.js';
import { finishRound } from '../app/js/engine/finish.js';
import { planStage } from '../app/js/engine/planner.js';
import { seenWorks } from '../app/js/engine/levels.js';
import { eraInProgress } from '../app/js/engine/profile.js';
import { migrate, defaultState, SCHEMA_VERSION } from '../app/js/state/schema.js';
import { migrateRankScale } from '../app/js/state/rank-scale.js';
import { realIndex } from './helpers-real.js';

const real = realIndex();
const TODAY = '2026-11-29';
const RENAISSANCE = real.stageArtists('renacimiento').map((a) => a.id);
const done = { plays: 1, best: 1, mastered: true, last: TODAY };

function withPainters(ids, deepKeys = [], xp = 0) {
  const p = emptyProgress();
  p.xp = xp;
  for (const id of ids) p.artists[id] = { ...done };
  for (const k of deepKeys) p.deep[k] = { ...done };
  return p;
}

test('escala: XP y tiempo crecen rango a rango; los dos primeros rápidos y los últimos, de meses y con casi todo «a fondo»', () => {
  assert.equal(RANKS.length, 8);
  for (let i = 1; i < RANKS.length; i += 1) {
    const [a, b] = [RANKS[i - 1], RANKS[i]];
    assert.ok(b.xp > a.xp && b.days > a.days, b.name);
    assert.ok((b.deep || 0) >= (a.deep || 0) && (b.eras || 0) >= (a.eras || 0), `${b.name}: no pide menos contenido`);
    assert.ok(b.xp <= b.days * XP_PER_DAY, `${b.name}: los puntos llegan en el tiempo estimado`);
    if (i >= 2) assert.ok(b.days - a.days >= RANKS[i - 1].days - (RANKS[i - 2]?.days || 0), `${b.name}: cada salto, más largo`);
  }
  assert.equal(RANKS[1].days, 1, 'Aficionado, en la primera sesión');
  assert.ok(RANKS[1].xp <= 2 * 150, 'dos rondas bastan');
  assert.ok(RANKS[3].days >= 14 && RANKS[3].days <= 28, 'Oficial de taller: unas semanas');
  for (const r of RANKS.slice(5)) assert.ok(r.days >= 60 && r.eras >= 7, `${r.name}: meses y casi todas las épocas`);
  const last = RANKS.at(-1);
  assert.equal(last.eras, real.visibleMovements.length, 'Gran maestro: las nueve épocas del camino «a fondo»');
  assert.ok(last.deep >= 75, 'y la mayoría de los niveles «a fondo»');
});

test('María (28/11): 4.327 puntos, el Renacimiento con niveles «a fondo» y 10 pintores → Aficionado, no Oficial de taller', () => {
  const p = withPainters([...RENAISSANCE, 'giotto'], ['rafael:2', 'rafael:3', 'tiziano:2', 'leonardo:2', 'botticelli:2'], 4327);
  const r = rankFor(p, real);
  assert.equal(r.name, 'Aficionado');
  assert.equal(r.stats.eras, 1);
  assert.deepEqual(r.missing.map((m) => m.key), ['eras'], 'le falta «a fondo» en una segunda época');
  // Con todo el Renacimiento «a fondo» y muchos puntos, sigue igual: hace falta avanzar por el camino.
  const all = withPainters(RENAISSANCE, RENAISSANCE.flatMap((id) => real.deepLevels(id).map((l) => `${id}:${l.id}`)), 8000);
  assert.equal(rankFor(all, real).name, 'Aficionado');
  // Un nivel de la época siguiente lo hace Copista.
  all.artists['van-eyck'] = { ...done };
  all.deep['van-eyck:2'] = { ...done };
  assert.equal(rankFor(all, real).name, 'Copista');
});

test('migración: el rango guardado con la escala vieja se recalcula (puede bajar); la marca evita repetirlo', () => {
  const old = { ...defaultState(), version: SCHEMA_VERSION };
  old.progress = { ...old.progress, rank: 3, xp: 4327 };
  delete old.progress.rankScale;
  const out = migrate(JSON.parse(JSON.stringify(old)));
  assert.equal(out.progress.rank, 0);
  assert.equal(out.progress.rankScale, RANK_SCALE);
  assert.equal(out.progress.xp, 4327, 'lo demás no se toca');
  // Ya migrado: un rango ganado con la escala nueva se conserva.
  const again = migrate({ ...out, progress: { ...out.progress, rank: 2 } });
  assert.equal(again.progress.rank, 2);
  assert.equal(defaultState().progress.rankScale, RANK_SCALE, 'una partida nueva ya nace con la escala actual');
  assert.equal(migrateRankScale(null), null);
});

test('sin subida falsa: tras recalcular, la primera ronda no celebra un rango que ya se tenía; una subida de verdad, sí', () => {
  // Rango guardado a 0 (recién migrado) y progreso que ya da Aficionado.
  const p = withPainters(['botticelli'], [], 1000);
  p.rank = 0;
  const plan = planStage(real, 'masaccio', 1, { seen: [...seenWorks(p, 'masaccio')] });
  const answers = plan.questions.map((q) => ({ q, correct: true, retry: false, combo: 1 }));
  const out = finishRound(p, real, { kind: 'stage', artistId: 'masaccio', answers, firstTry: answers.map(() => true) }, TODAY);
  assert.ok(!out.events.some((e) => e.type === 'rank'), JSON.stringify(out.events.filter((e) => e.type === 'rank')));
  assert.equal(out.progress.rank, 1, 'el rango queda guardado igualmente');
  // settleRank: el listón es el rango que ya daba el progreso de antes.
  const before = withPainters([], [], 290);
  const after = withPainters([], [], 310);
  assert.deepEqual(settleRank(before, after, real), { type: 'rank', index: 1, name: 'Aficionado' });
  assert.equal(after.rank, 1);
  const same = withPainters([], [], 320);
  assert.equal(settleRank(after, same, real), null);
  // Nunca baja: el guardado manda si es mayor.
  const high = withPainters([], [], 0);
  high.rank = 2;
  assert.equal(settleRank(high, high, real), null);
  assert.equal(high.rank, 2);
});

test('perfil: la época a medias (lo que lleva de cuántas) para no enseñar un 0 seco en «Épocas»', () => {
  assert.equal(eraInProgress(emptyProgress(), real), null, 'sin nada empezado, nada');
  const p = withPainters(RENAISSANCE.slice(0, 8));
  const era = eraInProgress(p, real);
  assert.equal(era.id, 'renacimiento');
  assert.equal(era.done, 8);
  assert.ok(era.total >= 9 && era.name);
  p.medals['movement-renacimiento'] = TODAY;
  assert.equal(eraInProgress(p, real), null, 'terminada, ya cuenta en el número');
});
