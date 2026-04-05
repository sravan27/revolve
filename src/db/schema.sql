CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  name TEXT NOT NULL,
  title TEXT,
  company TEXT,
  industry TEXT,
  company_size TEXT,
  recent_signals TEXT DEFAULT '[]',
  source TEXT DEFAULT 'manual',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS prompt_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version TEXT NOT NULL UNIQUE,
  system_prompt TEXT NOT NULL,
  eval_score REAL DEFAULT 0,
  emails_generated INTEGER DEFAULT 0,
  positive_reply_rate REAL DEFAULT 0,
  is_active INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS emails (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  lead_id TEXT REFERENCES leads(id),
  prompt_version_id INTEGER REFERENCES prompt_versions(id),
  channel TEXT CHECK(channel IN ('email', 'linkedin')) DEFAULT 'email',
  subject TEXT,
  body TEXT NOT NULL,
  tone TEXT DEFAULT 'professional',
  eval_score REAL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS engagement (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  email_id TEXT REFERENCES emails(id),
  event_type TEXT CHECK(event_type IN ('sent','opened','replied','positive_reply','negative_reply','meeting_booked')),
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS improvement_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  baseline_version TEXT NOT NULL,
  candidate_version TEXT NOT NULL,
  baseline_score REAL NOT NULL,
  candidate_score REAL NOT NULL,
  kept INTEGER NOT NULL DEFAULT 0,
  details TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
