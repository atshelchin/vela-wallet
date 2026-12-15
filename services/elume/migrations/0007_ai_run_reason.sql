-- Why an explanation run ended as it did, as a typed, non-secret code
-- (`ExplainReason`: provider_refused_region, provider_error, writer_rejected:<rule>,
-- verifier_rejected, deadline, no_topic, …). NULL for an accepted run and for rows
-- written before this column. Written by a separate UPDATE after the run's row, so a
-- database without this column still records every run.
ALTER TABLE ai_runs ADD COLUMN reason TEXT;
