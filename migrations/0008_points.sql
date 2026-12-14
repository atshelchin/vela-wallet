-- One unit, one rule: the point. One request explained (or one API call that
-- returns a report) = 1 point (src/lib/server/pricing.ts). Replaces the two
-- meters (inspect, explain) and their per-cycle run counts.
--
-- Conversion (nothing a test account holds is lost):
-- - pack credits: 1 old credit = 1 point. They stay in `credits.balance`
--   (the pack-point balance; the table keeps its name, the trigger that credits
--   a receipt is unchanged). Whether they can be spent is decided at run time:
--   only while a plan is active, so an account without a plan keeps them
--   frozen, never deleted.
-- - plan allowance: each cycle's explanation count becomes its plan points, one
--   for one (`used` explanations = `used` points; the cycle keeps its quota).
--   A cycle that had only inspections starts its plan points unused on first
--   spend (the full PLAN_POINTS). Unused inspection runs have no counterpart:
--   there is one balance now, and inspecting in the browser is free.
-- - runs still `reserved` are refunded first under the old meters (what the
--   stale sweep would do), so no reservation is lost in the change.
-- - finished runs keep their history: `from_plan` / `from_pack` hold the old
--   allowance units and credits they took. No old run has a `request_key`, so
--   none makes a new run free.

-- 1. Reservations in flight: give back what they took, under the old columns.
UPDATE credits SET balance = balance + (
	SELECT COALESCE(SUM(o.inspect_credits + o.explain_credits), 0)
	FROM operations o WHERE o.user = credits.user AND o.state = 'reserved'
)
WHERE user IN (SELECT user FROM operations WHERE state = 'reserved');

UPDATE usage SET used = used - (
	SELECT COALESCE(SUM(CASE usage.meter WHEN 'inspect' THEN o.inspect_allowance ELSE o.explain_allowance END), 0)
	FROM operations o
	WHERE o.user = usage.user AND o.cycle = usage.cycle AND o.state = 'reserved'
)
WHERE EXISTS (
	SELECT 1 FROM operations o
	WHERE o.user = usage.user AND o.cycle = usage.cycle AND o.state = 'reserved'
);

UPDATE operations
SET state = 'refunded',
	finished_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000,
	inspect_allowance = 0, inspect_credits = 0, explain_allowance = 0, explain_credits = 0
WHERE state = 'reserved';

-- 2. Plan points per (user, sub3 cycle.id). The quota is fixed when the cycle's
-- row is created; the CHECK keeps two concurrent runs from both taking the last
-- point. Plan points expire with their cycle: a new cycle is a new row.
CREATE TABLE IF NOT EXISTS plan_points (
	user TEXT NOT NULL,
	cycle TEXT NOT NULL,
	used INTEGER NOT NULL CHECK (used >= 0),
	quota INTEGER NOT NULL,
	CHECK (used <= quota),
	PRIMARY KEY (user, cycle)
);

INSERT OR IGNORE INTO plan_points (user, cycle, used, quota)
SELECT user, cycle, used, quota FROM usage WHERE meter = 'explain';

DROP TABLE usage;

-- 3. One charge per run: how many points it took from the plan and from packs,
-- and which request it was (`request_key`: a hash of the normalised request, its
-- chain and the state moment asked for; never the request itself), so the same
-- request is counted once per account and 24 hours.
ALTER TABLE operations ADD COLUMN from_plan INTEGER NOT NULL DEFAULT 0;
ALTER TABLE operations ADD COLUMN from_pack INTEGER NOT NULL DEFAULT 0;
ALTER TABLE operations ADD COLUMN request_key TEXT;

UPDATE operations
SET from_plan = inspect_allowance + explain_allowance,
	from_pack = inspect_credits + explain_credits;

ALTER TABLE operations DROP COLUMN inspect_allowance;
ALTER TABLE operations DROP COLUMN inspect_credits;
ALTER TABLE operations DROP COLUMN explain_allowance;
ALTER TABLE operations DROP COLUMN explain_credits;

CREATE INDEX IF NOT EXISTS operations_request ON operations (user, request_key, created_at);
