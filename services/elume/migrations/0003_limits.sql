-- Per-user locks (an explanation runs one at a time per user) and the
-- indexes the abuse limits read on every paid request.
CREATE TABLE IF NOT EXISTS locks (
	user TEXT NOT NULL,
	name TEXT NOT NULL,
	holder TEXT NOT NULL,
	-- Unix ms after which the lock is stale and may be taken over.
	until INTEGER NOT NULL,
	PRIMARY KEY (user, name)
);
CREATE INDEX IF NOT EXISTS operations_reserved ON operations (user, state, created_at);
CREATE INDEX IF NOT EXISTS ai_runs_user ON ai_runs (user, created_at);
