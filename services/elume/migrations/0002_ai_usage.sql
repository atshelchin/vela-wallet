-- What every AI explanation attempt cost, for exact cost accounting.
-- Ids and numbers only: never the report, the evidence text or the
-- explanation (privacy). Written on every attempt, accepted or not: failed
-- and uncharged runs cost money too.
CREATE TABLE IF NOT EXISTS ai_runs (
	id TEXT PRIMARY KEY,
	created_at INTEGER NOT NULL,
	-- sub3 address of the caller; NULL when billing is off.
	user TEXT,
	route TEXT NOT NULL CHECK (route IN ('explain', 'inspect')),
	locale TEXT NOT NULL,
	-- accepted | degraded (both charged) | unfaithful | upstream | too_large |
	-- not_configured | invalid_request | error (never charged)
	outcome TEXT NOT NULL,
	turns INTEGER NOT NULL DEFAULT 0,
	prompt_tokens INTEGER NOT NULL DEFAULT 0,
	completion_tokens INTEGER NOT NULL DEFAULT 0,
	reasoning_tokens INTEGER NOT NULL DEFAULT 0,
	cached_tokens INTEGER NOT NULL DEFAULT 0,
	-- As the provider reported it; NULL when it reported none (never estimated).
	cost_usd REAL,
	unpriced_calls INTEGER NOT NULL DEFAULT 0,
	ms INTEGER NOT NULL DEFAULT 0,
	evidence_items INTEGER NOT NULL DEFAULT 0,
	-- What the caller was charged for the explanation: allowance | credits | free | none.
	charged_kind TEXT,
	charged_amount INTEGER,
	-- The run's charge id (Idempotency-Key or a generated one).
	request_id TEXT
);
CREATE INDEX IF NOT EXISTS ai_runs_created ON ai_runs (created_at);

-- One row per model call, failed ones included.
CREATE TABLE IF NOT EXISTS ai_calls (
	run_id TEXT NOT NULL,
	seq INTEGER NOT NULL,
	step TEXT NOT NULL,
	turn INTEGER NOT NULL,
	model TEXT NOT NULL,
	provider TEXT NOT NULL,
	generation_id TEXT,
	prompt_tokens INTEGER NOT NULL DEFAULT 0,
	completion_tokens INTEGER NOT NULL DEFAULT 0,
	reasoning_tokens INTEGER NOT NULL DEFAULT 0,
	cached_tokens INTEGER NOT NULL DEFAULT 0,
	cost_usd REAL,
	ms INTEGER NOT NULL DEFAULT 0,
	ok INTEGER NOT NULL,
	error TEXT,
	PRIMARY KEY (run_id, seq)
);
