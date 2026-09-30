PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS programs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  medium TEXT NOT NULL CHECK (medium IN ('tv', 'radio', 'stream')),
  platform TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  producer_name TEXT NOT NULL,
  cover_theme TEXT NOT NULL DEFAULT 'sunrise',
  thumbnail_url TEXT,
  total_votes INTEGER NOT NULL DEFAULT 0 CHECK (total_votes >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  normalized_name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS program_tags (
  program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (program_id, tag_id)
);

CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('video', 'audio', 'image')),
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  attribution TEXT,
  created_at TEXT NOT NULL
);

-- One row per on-air click. Guest voting remains unlimited; there is no per-user vote cap.
CREATE TABLE IF NOT EXISTS vote_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  media_asset_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  producer_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE INDEX IF NOT EXISTS idx_programs_category_created ON programs(category_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_programs_medium_created ON programs(medium, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_program_tags_tag ON program_tags(tag_id, program_id);
CREATE INDEX IF NOT EXISTS idx_media_assets_program ON media_assets(program_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_vote_events_program_created ON vote_events(program_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_vote_events_created ON vote_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_user_expires ON sessions(user_id, expires_at);
