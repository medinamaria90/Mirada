// Ficha de la época (engine/era-page.js, ui/screens/era-page.js): la presentación del camino enseña solo las cinco tarjetas
// oficiales; la ficha las tiene todas (ninguna se pierde); se abre solo cuando ya se ha llegado a la época; y su ruta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, basename } from 'node:path';
import { realIndex } from './helpers-real.js';
import { emptyProgress } from '../app/js/engine/progress.js';
import { splitCards, eraPageOpen, eraPageAction, eraPainters, eraShortName, OFFICIAL_CARDS } from '../app/js/engine/era-page.js';
import { prepareEraCards, eraMore, eraMoreLabel } from '../app/js/ui/screens/era-cards.js';
import { parseRoute, eraPageRoute } from '../app/js/ui/router.js';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'data', 'epocas');
const files = readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'index.json');
const read = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8'));
const index = realIndex();

test('ficha de época: cada época tiene cinco oficiales y entre los dos círculos están todas sus tarjetas', () => {
  for (const f of files) {
    const { cards } = read(f);
    const { official, more } = splitCards(cards);
    assert.equal(official.length, OFFICIAL_CARDS, `${f}: no tiene ${OFFICIAL_CARDS} oficiales`);
    assert.equal(official.length + more.length, cards.length, `${f}: se pierde alguna tarjeta`);
    assert.deepEqual(new Set([...official, ...more]), new Set(cards), `${f}: alguna tarjeta no está en la ficha`);
  }
});

test('ficha de época: el itinerario (prepareEraCards) monta solo las cinco oficiales', async () => {
  globalThis.fetch = async (url) => ({ ok: true, status: 200, json: async () => read(basename(new URL(url).pathname)) });
  // La hoja de estilo «carga» al momento.
  const before = globalThis.document;
  globalThis.document = { head: { appendChild: () => {} }, createElement: () => ({ addEventListener: (ev, fn) => { if (ev === 'load') fn(); } }) };
  try {
    const cards = await prepareEraCards('renacimiento');
    assert.equal(cards.length, OFFICIAL_CARDS);
    assert.ok(cards.every((c) => c.oficial === true));
  } finally {
    globalThis.document = before;
  }
});

test('ficha de época: sin marcas, las cinco primeras son las oficiales', () => {
  const cards = Array.from({ length: 8 }, (_, i) => ({ kicker: `k${i}`, text: 't' }));
  const { official, more } = splitCards(cards);
  assert.deepEqual(official, cards.slice(0, 5));
  assert.deepEqual(more, cards.slice(5));
});

test('ficha de época: cada ficha trae su artículo en cinco bloques con fuente', () => {
  for (const f of files) {
    const { ficha } = read(f);
    assert.equal(ficha?.bloques?.length, 5, `${f}: sin artículo`);
    assert.ok(ficha.fuentes.length > 0 && ficha.corto && ficha.donde, `${f}: ficha incompleta`);
    for (const b of ficha.bloques) assert.ok(index.artwork(b.artwork), `${f} ${b.titulo}: obra fuera del catálogo`);
  }
});

test('ficha de época: lo de delante, cerrado; ya vista la presentación, abierta', () => {
  const p = emptyProgress();
  assert.equal(eraPageOpen(p, index, 'barroco'), false, 'una época sin ver se abre');
  const seen = { ...p, intros: { barroco: '2026-11-28' } };
  assert.equal(eraPageOpen(seen, index, 'barroco'), true);
  assert.equal(eraPageOpen(p, index, 'no-existe'), false);
  assert.equal(eraPageOpen(p, index, 'gotico'), false, 'la rama del gótico cerrada abre su ficha');
});

test('ficha de época: se abre al llegar a la época, sin darla por terminada (sus preguntas siguen pendientes)', async () => {
  const { nextStep } = await import('../app/js/engine/next-step.js');
  const p = emptyProgress();
  assert.equal(eraPageOpen(p, index, 'renacimiento'), true, 'partida nueva: la ficha del Renacimiento se abre');
  assert.equal(p.intros.renacimiento, undefined);
  assert.equal(nextStep(p, index, '2026-11-30', {}).lore, 'era:renacimiento', 'al volver de la ficha, la guía sigue en la época');
  const flows = readFileSync(new URL('../app/js/ui/screens/flows.js', import.meta.url), 'utf8');
  assert.match(flows, /go: \(\) => \{ off\(\); ctx\.go\(eraPageRoute\(movementId\)\); \}/, '«Más sobre…» no marca la época como vista');
});

test('ficha de época: botón principal y nombre corto', () => {
  const p = { ...emptyProgress(), intros: { barroco: '2026-11-28' } };
  assert.deepEqual(eraPageAction(p, index, 'barroco'), { label: 'Volver al camino', to: 'inicio' });
  const first = index.stepsOf('barroco')[0];
  const learned = { ...p, artists: { [first.id]: { mastered: true, plays: 1 } } };
  assert.deepEqual(eraPageAction(learned, index, 'barroco'), { label: 'Repasar el Barroco', to: 'repasar-epoca-barroco' });
  assert.equal(eraPageAction(p, index, 'gotico').to, 'rama-gotico');
  assert.equal(eraShortName(index, 'barroco', { corto: 'el Barroco' }), 'el Barroco');
});

test('ficha de época: sus pintores, primero los conocidos y los demás bloqueados', () => {
  const first = index.stepsOf('barroco')[0];
  const p = { ...emptyProgress(), artists: { [first.id]: { mastered: true, plays: 1 } } };
  const rows = eraPainters(p, index, 'barroco');
  assert.ok(rows.length > 5);
  assert.notEqual(rows[0].state, 'locked');
  assert.equal(rows.at(-1).state, 'locked');
});

test('ficha de época: su ruta', () => {
  assert.equal(eraPageRoute('barroco'), 'ficha-epoca-barroco');
  assert.deepEqual(parseRoute('#ficha-epoca-barroco'), { name: 'eraPage', movementId: 'barroco' });
  assert.deepEqual(parseRoute('#epoca-barroco'), { name: 'era', movementId: 'barroco' });
});

test('ficha de época: «Más sobre…» de la última tarjeta solo con la ficha abierta (respeta el bloqueo)', () => {
  const routes = [];
  const ctx = (progress) => ({ index, store: { get: () => ({ progress }) }, go: (r) => routes.push(r) });
  assert.equal(eraMore(ctx(emptyProgress()), 'barroco'), null, 'una época por delante enlaza su ficha');
  const open = ctx({ ...emptyProgress(), intros: { barroco: '2026-11-28' } });
  const more = eraMore(open, 'barroco');
  assert.equal(more.label, eraMoreLabel(open, 'barroco'));
  assert.ok(more.label.startsWith('Más sobre el Barroco'));
  more.go();
  assert.deepEqual(routes, ['ficha-epoca-barroco']);
});
