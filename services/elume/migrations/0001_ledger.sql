-- elume's billing ledger (D1, binding DB). sub3 keeps receipts on chain and
-- holds no balances: purchased credits, the receipts already credited,
-- allowance used per cycle and the charge of each run are ours to keep.
-- Apply: wrangler d1 migrations apply DB --remote (or --local).
--
-- One database per sub3 environment and product: a sandbox payment must
-- never become production credits. `scope` records which one this is; the
-- Worker refuses to bill against a database that belongs to another.
CREATE TABLE IF NOT EXISTS scope (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	value TEXT NOT NULL
);

-- Purchased credits. Integers (SQLite int64); the Worker refuses a receipt
-- above 2^53. The CHECK is what makes spending atomic: an update that would
-- go below zero fails, and the whole batch with it.
CREATE TABLE IF NOT EXISTS credits (
	user TEXT PRIMARY KEY,
	balance INTEGER NOT NULL CHECK (balance >= 0)
);

-- One row per pack receipt, keyed as sub3 keys an order. The trigger adds
-- its credits in the same statement that records it, so a receipt and its
-- credits commit together, and a second insert of the same receipt (ignored
-- on conflict) adds nothing.
CREATE TABLE IF NOT EXISTS receipts (
	chain_id INTEGER NOT NULL,
	contract TEXT NOT NULL,
	payer TEXT NOT NULL,
	order_id TEXT NOT NULL,
	user TEXT NOT NULL,
	item TEXT NOT NULL,
	credits INTEGER NOT NULL CHECK (credits > 0),
	credited_at INTEGER NOT NULL,
	PRIMARY KEY (chain_id, contract, payer, order_id)
);

CREATE TRIGGER IF NOT EXISTS receipts_credit AFTER INSERT ON receipts
BEGIN
	INSERT OR IGNORE INTO credits (user, balance) VALUES (NEW.user, 0);
	UPDATE credits SET balance = balance + NEW.credits WHERE user = NEW.user;
END;

-- How many of a user's orders (GET /v1/orders, oldest first) are settled,
-- so recovery resumes there.
CREATE TABLE IF NOT EXISTS cursors (
	user TEXT PRIMARY KEY,
	next INTEGER NOT NULL
);

-- Allowance used per (user, sub3 cycle.id, meter). The quota is fixed when
-- the cycle's row is created; the CHECK keeps two concurrent runs from both
-- taking the last unit.
CREATE TABLE IF NOT EXISTS usage (
	user TEXT NOT NULL,
	cycle TEXT NOT NULL,
	meter TEXT NOT NULL CHECK (meter IN ('inspect', 'explain')),
	used INTEGER NOT NULL CHECK (used >= 0),
	quota INTEGER NOT NULL,
	CHECK (used <= quota),
	PRIMARY KEY (user, cycle, meter)
);

-- The charge of one run, keyed by (user, idempotency key). `reserved` while
-- it runs; `done` when a report was returned; `refunded` when it failed and
-- everything it took was given back.
CREATE TABLE IF NOT EXISTS operations (
	user TEXT NOT NULL,
	id TEXT NOT NULL,
	fingerprint TEXT NOT NULL,
	cycle TEXT,
	inspect_allowance INTEGER NOT NULL DEFAULT 0,
	inspect_credits INTEGER NOT NULL DEFAULT 0,
	explain_allowance INTEGER NOT NULL DEFAULT 0,
	explain_credits INTEGER NOT NULL DEFAULT 0,
	state TEXT NOT NULL CHECK (state IN ('reserved', 'done', 'refunded')),
	created_at INTEGER NOT NULL,
	finished_at INTEGER,
	PRIMARY KEY (user, id)
);
