CREATE TABLE IF NOT EXISTS accounts (
  nick_key TEXT PRIMARY KEY,
  nick TEXT NOT NULL,
  salt TEXT NOT NULL,
  hash TEXT NOT NULL,
  profile TEXT,
  fails INTEGER NOT NULL DEFAULT 0,
  lock_until INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  nick TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_nick ON sessions(nick);
CREATE TABLE IF NOT EXISTS decorations (
  id TEXT PRIMARY KEY,
  item TEXT NOT NULL,
  x REAL NOT NULL,
  y REAL NOT NULL,
  nick TEXT NOT NULL,
  uid TEXT NOT NULL,
  msg TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_decorations_uid_item ON decorations(uid,item);
CREATE INDEX IF NOT EXISTS idx_decorations_created ON decorations(created_at);
