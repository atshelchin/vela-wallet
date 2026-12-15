-- Verified readings of a called function's source ("what this function does"),
-- shared by every explanation that calls the same function of the same code:
-- keyed by chain, address, source match id and signature, so a new version of
-- the code is a new key (no TTL needed). Request-independent text only: a
-- reading describes the function, never a request, an address's owner or an
-- amount. Bounded per row.
CREATE TABLE IF NOT EXISTS ai_readings (
	key TEXT PRIMARY KEY,
	chain_id TEXT NOT NULL,
	address TEXT NOT NULL,
	match_id TEXT NOT NULL,
	signature TEXT NOT NULL,
	reading TEXT NOT NULL CHECK (length(reading) <= 65536),
	model TEXT NOT NULL,
	created_at INTEGER NOT NULL
);

-- How many source files one explanation fetched (Sourcify, Blockscout): they
-- cost no tokens, but are part of what a run did.
ALTER TABLE ai_runs ADD COLUMN source_fetches INTEGER NOT NULL DEFAULT 0;
