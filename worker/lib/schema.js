// Esquema de la base D1 «sfumato-stats» (binding STATS del Worker sfumato-stats). Se creó una vez con el conector de
// Cloudflare; es idempotente, así que se puede volver a lanzar. Las pruebas lo usan sobre SQLite.

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, key)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, seen INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS sessions_seen ON sessions (seen);
CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID;
`;
