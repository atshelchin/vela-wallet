import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';

export const problem = (status, message) => Object.assign(new Error(message), { status });
export function integer(value, { positive = false } = {}) {
	if (typeof value !== 'string' || !/^\d{1,80}$/.test(value))
		throw problem(400, 'Expected a decimal integer string');
	const n = BigInt(value);
	if (positive && n === 0n) throw problem(400, 'Expected a positive amount');
	return n;
}

// All amounts are TEXT + BigInt: even uint96 credits multiplied by 120 fit without JS/SQLite rounding.
export class Ledger {
	constructor(path, scope = 'tests') {
		this.db = new DatabaseSync(path);
		this.db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS metadata(id INTEGER PRIMARY KEY CHECK(id=1), scope TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS accounts(user TEXT PRIMARY KEY, purchased TEXT NOT NULL DEFAULT '0',
        cycle TEXT, seen_block INTEGER NOT NULL DEFAULT 0, generation TEXT NOT NULL DEFAULT '0');
      CREATE TABLE IF NOT EXISTS cycles(user TEXT, id TEXT, quota TEXT NOT NULL, spent TEXT NOT NULL DEFAULT '0',
        ends INTEGER NOT NULL, PRIMARY KEY(user,id));
      CREATE TABLE IF NOT EXISTS orders(contract TEXT, payer TEXT, id TEXT, user TEXT NOT NULL,
        credits TEXT, state TEXT NOT NULL DEFAULT 'pending', PRIMARY KEY(contract,payer,id));
      CREATE TABLE IF NOT EXISTS cursors(user TEXT, contract TEXT, offset TEXT NOT NULL, PRIMARY KEY(user,contract));
      CREATE TABLE IF NOT EXISTS hints(user TEXT, contract TEXT, payer TEXT, id TEXT, PRIMARY KEY(user,contract,payer,id));
      CREATE TABLE IF NOT EXISTS operations(user TEXT, id TEXT, fingerprint TEXT NOT NULL, cycle TEXT,
        quota TEXT NOT NULL, credits TEXT NOT NULL, state TEXT NOT NULL, result TEXT, PRIMARY KEY(user,id));`);
		this.db.prepare('INSERT OR IGNORE INTO metadata(id,scope) VALUES(1,?)').run(scope);
		const stored = this.db.prepare('SELECT scope FROM metadata WHERE id=1').get();
		if (stored && stored.scope !== scope) {
			this.db.close();
			throw new Error('Database belongs to a different environment/product');
		}
	}
	close() {
		this.db.close();
	}
	tx(fn) {
		this.db.exec('BEGIN IMMEDIATE');
		try {
			const result = fn();
			this.db.exec('COMMIT');
			return result;
		} catch (error) {
			this.db.exec('ROLLBACK');
			throw error;
		}
	}
	account(user) {
		this.db.prepare('INSERT OR IGNORE INTO accounts(user) VALUES(?)').run(user);
		return this.db.prepare('SELECT * FROM accounts WHERE user=?').get(user);
	}
	syncMembership(user, member, quota) {
		return this.tx(() => {
			const account = this.account(user);
			if (
				member.blockNumber < account.seen_block ||
				BigInt(member.generation) < BigInt(account.generation)
			) {
				throw problem(503, 'Subscription state is catching up; retry');
			}
			if (member.confirmed !== true) throw problem(503, 'Wait for confirmed subscription state');
			if (member.active) {
				integer(quota);
				this.db
					.prepare('INSERT OR IGNORE INTO cycles(user,id,quota,ends) VALUES(?,?,?,?)')
					.run(user, member.cycleId, quota, member.cycleEnd);
			}
			this.db
				.prepare('UPDATE accounts SET cycle=?,seen_block=?,generation=? WHERE user=?')
				.run(member.active ? member.cycleId : null, member.blockNumber, member.generation, user);
		});
	}
	balances(user, now = Math.floor(Date.now() / 1000)) {
		const account = this.account(user);
		const cycle =
			account.cycle &&
			this.db.prepare('SELECT * FROM cycles WHERE user=? AND id=?').get(user, account.cycle);
		const allowance = cycle && cycle.ends > now ? BigInt(cycle.quota) - BigInt(cycle.spent) : 0n;
		return {
			allowance: allowance.toString(),
			purchased: account.purchased,
			total: (allowance + BigInt(account.purchased)).toString(),
			cycleId: account.cycle
		};
	}
	fulfill(user, proof) {
		const credits = integer(proof.credits, { positive: true });
		return this.tx(() => {
			const account = this.account(user);
			const old = this.db
				.prepare('SELECT * FROM orders WHERE contract=? AND payer=? AND id=?')
				.get(proof.contract, proof.payer, proof.orderId);
			if (old?.user && old.user !== user) throw problem(403, 'Order belongs to another account');
			if (proof.confirmed) this.forgetHint(user, proof.contract, proof.payer, proof.orderId);
			if (old?.state === 'fulfilled') return false;
			if (!proof.confirmed) {
				this.db
					.prepare('INSERT OR IGNORE INTO orders(contract,payer,id,user) VALUES(?,?,?,?)')
					.run(proof.contract, proof.payer, proof.orderId, user);
				return false;
			}
			this.db
				.prepare(
					`INSERT INTO orders(contract,payer,id,user,credits,state) VALUES(?,?,?,?,?,'fulfilled')
        ON CONFLICT(contract,payer,id) DO UPDATE SET credits=excluded.credits,state='fulfilled'`
				)
				.run(proof.contract, proof.payer, proof.orderId, user, credits.toString());
			this.db
				.prepare('UPDATE accounts SET purchased=? WHERE user=?')
				.run((BigInt(account.purchased) + credits).toString(), user);
			return true;
		});
	}
	pending(user, contract) {
		return this.db
			.prepare(
				`SELECT payer,id FROM orders WHERE user=? AND contract=? AND state='pending'
      UNION SELECT payer,id FROM hints WHERE user=? AND contract=? LIMIT 50`
			)
			.all(user, contract, user, contract);
	}
	queue(user, contract, payer, id) {
		this.tx(() => {
			const count = this.db.prepare('SELECT COUNT(*) AS n FROM hints WHERE user=?').get(user).n;
			if (count >= 100)
				throw problem(429, 'Too many pending orders; complete recovery before adding more');
			this.db
				.prepare('INSERT OR IGNORE INTO hints(user,contract,payer,id) VALUES(?,?,?,?)')
				.run(user, contract, payer, id);
		});
	}
	forgetHint(user, contract, payer, id) {
		this.db
			.prepare('DELETE FROM hints WHERE user=? AND contract=? AND payer=? AND id=?')
			.run(user, contract, payer, id);
	}
	cursor(user, contract) {
		return (
			this.db.prepare('SELECT offset FROM cursors WHERE user=? AND contract=?').get(user, contract)
				?.offset ?? '0'
		);
	}
	advance(user, contract, offset) {
		integer(offset);
		this.tx(() => {
			const old = this.cursor(user, contract);
			if (BigInt(offset) > BigInt(old))
				this.db
					.prepare(
						'INSERT INTO cursors VALUES(?,?,?) ON CONFLICT(user,contract) DO UPDATE SET offset=excluded.offset'
					)
					.run(user, contract, offset);
		});
	}
	reserve(user, id, input, cost, now = Math.floor(Date.now() / 1000), membership = null) {
		if (typeof id !== 'string' || !/^[\w-]{8,100}$/.test(id))
			throw problem(400, 'Send a stable Idempotency-Key');
		const amount = integer(cost);
		const fingerprint = createHash('sha256').update(JSON.stringify({ input, cost })).digest('hex');
		return this.tx(() => {
			const existing = this.db
				.prepare('SELECT * FROM operations WHERE user=? AND id=?')
				.get(user, id);
			if (existing) {
				if (existing.fingerprint !== fingerprint)
					throw problem(409, 'This operation ID was used for a different request');
				return {
					fresh: false,
					state: existing.state,
					result: existing.result && JSON.parse(existing.result)
				};
			}
			const account = this.account(user);
			// Synchronization may have awaited credit proofs while a second request changed the membership.
			// Refuse to authorize old features or charge a newly switched cycle with an earlier snapshot.
			if (
				membership &&
				(account.generation !== membership.generation ||
					account.cycle !== (membership.active ? membership.cycleId : null))
			) {
				throw problem(
					503,
					'Subscription changed during this request; retry with the same operation ID'
				);
			}
			const available = this.balances(user, now);
			if (BigInt(available.total) < amount)
				throw problem(402, 'Not enough credits. Buy a pack to continue.');
			const quota = BigInt(available.allowance) < amount ? BigInt(available.allowance) : amount;
			const purchased = amount - quota;
			if (quota > 0n)
				this.db
					.prepare('UPDATE cycles SET spent=? WHERE user=? AND id=?')
					.run(
						(
							BigInt(
								this.db
									.prepare('SELECT spent FROM cycles WHERE user=? AND id=?')
									.get(user, account.cycle).spent
							) + quota
						).toString(),
						user,
						account.cycle
					);
			this.db
				.prepare('UPDATE accounts SET purchased=? WHERE user=?')
				.run((BigInt(account.purchased) - purchased).toString(), user);
			this.db
				.prepare(
					"INSERT INTO operations(user,id,fingerprint,cycle,quota,credits,state) VALUES(?,?,?,?,?,?,'reserved')"
				)
				.run(user, id, fingerprint, account.cycle, quota.toString(), purchased.toString());
			return { fresh: true, state: 'reserved' };
		});
	}
	finish(user, id, result, failed = false) {
		return this.tx(() => {
			const op = this.db.prepare('SELECT * FROM operations WHERE user=? AND id=?').get(user, id);
			if (!op || op.state !== 'reserved') return false;
			if (failed) {
				const account = this.account(user);
				this.db
					.prepare('UPDATE accounts SET purchased=? WHERE user=?')
					.run((BigInt(account.purchased) + BigInt(op.credits)).toString(), user);
				if (BigInt(op.quota) > 0n) {
					const cycle = this.db
						.prepare('SELECT * FROM cycles WHERE user=? AND id=?')
						.get(user, op.cycle);
					this.db
						.prepare('UPDATE cycles SET spent=? WHERE user=? AND id=?')
						.run((BigInt(cycle.spent) - BigInt(op.quota)).toString(), user, op.cycle);
				}
			}
			this.db
				.prepare('UPDATE operations SET state=?,result=? WHERE user=? AND id=?')
				.run(failed ? 'released' : 'committed', JSON.stringify(result), user, id);
			return true;
		});
	}
}
