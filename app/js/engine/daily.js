// Rondas mezcladas de todo el camino: la ronda libre y el reto semanal. Solo usa pintores con etapa propia
// y obras conocidas (nivel general). El reto diario ya no existe: lo sustituye el Cuadro del día (engine/cuadro-dia.js).

import { planGeneral } from './planner.js';

export function dailyPool(index) {
  const stageWorks = index.path.flatMap((a) => index.worksOf(a.id));
  const famous = stageWorks.filter((w) => (w.fame || 1) >= 2);
  return famous.length >= 10 ? famous : stageWorks;
}

// Ronda libre: 10 preguntas mezcladas de todo el camino.
export const FREE_DIFFICULTY = [0.35, 0.7];

export function planFree(index, seed) {
  return { kind: 'general', seed, questions: planGeneral(index, dailyPool(index), `general:${seed}`, FREE_DIFFICULTY) };
}

// Reto semanal: 15 preguntas de todo el camino, iguales para todos en una semana ISO
// (semilla = semana, p. ej. '2026-W48').
export const WEEKLY_SIZE = 15;
export const WEEKLY_DIFFICULTY = [0.35, 0.75];

export function planWeekly(index, weekKey) {
  const questions = planGeneral(index, dailyPool(index), `weekly:${weekKey}`, WEEKLY_DIFFICULTY, WEEKLY_SIZE);
  return { kind: 'weekly', week: weekKey, questions };
}

// Cuadrícula compartible del reto semanal: una fila con una casilla por pregunta.
export function dailyGrid(firstTry) {
  return firstTry.map((ok) => (ok ? '🟩' : '⬜')).join('');
}

export function shareText({ title, score, total, grid, url }) {
  return [`${title} · ${score}/${total}`, grid, url].filter(Boolean).join('\n');
}
