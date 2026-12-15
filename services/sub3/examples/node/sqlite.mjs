// The ledger on a SQLite file (node:sqlite), for Node. Cloudflare Workers use ledgerOn (ledger.mjs) instead.
import { DatabaseSync } from 'node:sqlite';
import { setUp } from './ledger.mjs';

export function openLedger(path, scope) {
	const sqlite = new DatabaseSync(path);
	sqlite.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;');
	return setUp(
		{
			get: (sql, ...args) => sqlite.prepare(sql).get(...args),
			run: (sql, ...args) => Number(sqlite.prepare(sql).run(...args).changes),
			exec: (sql) => sqlite.exec(sql),
			transaction(fn) {
				sqlite.exec('BEGIN IMMEDIATE');
				try {
					const result = fn();
					sqlite.exec('COMMIT');
					return result;
				} catch (error) {
					sqlite.exec('ROLLBACK');
					throw error;
				}
			},
			close: () => sqlite.close()
		},
		scope,
		path
	);
}
