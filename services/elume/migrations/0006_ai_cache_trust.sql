-- The claims cache (ai_cache) is written only for reports this server's engine
-- produced in the same request. Rows written before that boundary may hold the
-- claims of a report a caller posted to /api/v1/explain: they are dropped. It is
-- a cache; every row can be made again. ai_readings is kept: readings come from
-- verified sources, never from a report.
DELETE FROM ai_cache;
