-- One account's accepted explanation of one request, kept for the window in which that same
-- request is not charged again (SAME_REQUEST_MS, 24 hours): a repeat within it is answered from
-- here with no model call, so a free repeat costs nobody anything.
--
-- The key is a hash of the account, the request's key (request-key.ts: the request as the core
-- read it and the state moment asked for), the locale and the explanation's rules' version.
-- Because the account is part of it, a report a caller posts can only ever be served back to
-- that same account: another account's key differs, so it never reads this row. Unlike ai_cache
-- (shared, only for reports this server's engine produced), nothing here is shared.
--
-- Bounded like ai_cache: rows expire after 24 hours, at most 20 000 rows (the oldest go first),
-- values at most 256 KiB.
CREATE TABLE IF NOT EXISTS ai_results (
	key TEXT PRIMARY KEY,
	user TEXT NOT NULL,
	value TEXT NOT NULL CHECK (length(value) <= 262144),
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ai_results_expires ON ai_results (expires_at);
CREATE INDEX IF NOT EXISTS ai_results_created ON ai_results (created_at);
