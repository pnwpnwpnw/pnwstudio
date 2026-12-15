-- Cute Studio API schema. Apply with: npx wrangler d1 execute cute-studio --remote --file=schema.sql
-- accounts is the guest account from docs/SYSTEM_PLAN.md, kept minimal here; step 2 adds to it.

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,               -- random id
  token_hash TEXT NOT NULL UNIQUE,   -- SHA-256 of the bearer token; the token itself is never stored
  ip_hash TEXT,                      -- only to slow down account spam
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS accounts_ip ON accounts (ip_hash, created);

-- One decoration (with its wish) per account per tree.
CREATE TABLE IF NOT EXISTS tree_decorations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tree TEXT NOT NULL,                -- e.g. christmas-2026
  account_id TEXT NOT NULL,
  kind TEXT NOT NULL,                -- drawn (the person's own drawing), or an older ready-made kind
  art TEXT,                          -- the drawing as a small PNG data: URL, for kind = drawn
  tag TEXT NOT NULL DEFAULT 'kraft', -- the wish tag: kraft, snow, berry, pine, pink
  a REAL NOT NULL,                   -- angle round the trunk, radians
  h REAL NOT NULL,                   -- height on the tree, 0..1
  wish TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',     -- empty unless the person chose to sign it
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  reports INTEGER NOT NULL DEFAULT 0,
  blocked INTEGER NOT NULL DEFAULT 0, -- hidden by pnw on the review page; stays hidden after edits
  hopes INTEGER NOT NULL DEFAULT 0,  -- "I hope it comes true" stickers from other people
  UNIQUE (tree, account_id)
);
CREATE INDEX IF NOT EXISTS tree_visible ON tree_decorations (tree, blocked, reports, id);

CREATE TABLE IF NOT EXISTS tree_reports (
  decoration_id INTEGER NOT NULL,
  account_id TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY (decoration_id, account_id)
);

-- "I hope it comes true": one per person per wish.
CREATE TABLE IF NOT EXISTS tree_hopes (
  decoration_id INTEGER NOT NULL,
  account_id TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY (decoration_id, account_id)
);
CREATE INDEX IF NOT EXISTS tree_hopes_by ON tree_hopes (account_id, created);
