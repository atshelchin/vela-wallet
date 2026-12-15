-- The explanation's own cache: one request's canonical claims (written and
-- verified once, in English with role tokens) and their rendering into a
-- locale, keyed by a hash of what they depend on (the evidence items, the
-- overview, the models, the rules' version). Shared by everyone who inspects
-- the same request in the same state: no user, no address of the caller.
-- Unlike ai_readings these values are about one request (its addresses and
-- amounts), so the table is bounded twice: rows expire after 7 days, and it
-- keeps at most 20 000 rows (the oldest go first).
CREATE TABLE IF NOT EXISTS ai_cache (
	key TEXT PRIMARY KEY,
	-- claims | rendering
	kind TEXT NOT NULL CHECK (kind IN ('claims', 'rendering')),
	value TEXT NOT NULL CHECK (length(value) <= 262144),
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ai_cache_expires ON ai_cache (expires_at);
CREATE INDEX IF NOT EXISTS ai_cache_created ON ai_cache (created_at);

-- Whether a run's claims and rendering came from the cache (1), were written
-- (0), or do not apply (NULL: an English run has no rendering, a failed run no
-- cache answer). A hit is charged as a normal explanation.
ALTER TABLE ai_runs ADD COLUMN cache_claims INTEGER;
ALTER TABLE ai_runs ADD COLUMN cache_rendering INTEGER;
