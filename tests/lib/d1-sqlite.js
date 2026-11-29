// D1 de mentira sobre node:sqlite (en memoria): la misma API que usan las funciones (prepare/bind/run/first/all/batch),
// para probar el SQL de verdad sin Cloudflare.
import { DatabaseSync } from 'node:sqlite';

export function fakeD1(schemaSql) {
  const db = new DatabaseSync(':memory:');
  db.exec(schemaSql);
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { const r = db.prepare(sql).run(...args); return { success: true, meta: { changes: Number(r.changes) } }; },
    all: async () => ({ success: true, results: db.prepare(sql).all(...args) }),
    first: async (col) => { const row = db.prepare(sql).get(...args); return row ? (col ? row[col] : row) : null; },
    exec: () => (/^\s*select/i.test(sql) ? { success: true, results: db.prepare(sql).all(...args) } : (() => { const r = db.prepare(sql).run(...args); return { success: true, results: [], meta: { changes: Number(r.changes) } }; })()),
  });
  return {
    raw: db,
    prepare: (sql) => stmt(sql),
    batch: async (list) => {
      db.exec('BEGIN');
      try { const out = list.map((s) => s.exec()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}
