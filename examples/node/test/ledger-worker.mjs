// One process-like writer for the concurrency tests: separate SQLite connections race on one file.
import { parentPort, workerData } from 'node:worker_threads';
import { creditOrder, reserve } from '../ledger.mjs';
import { openLedger } from '../sqlite.mjs';

const db = openLedger(workerData.path, 'test');
let result;
try {
	result =
		workerData.kind === 'credit'
			? creditOrder(db, workerData.order)
			: reserve(db, 'alice', `action-${workerData.index}`, {}, 1n, null, 0n).fresh;
} catch (error) {
	result = error.status === 402 ? 'insufficient' : { error: error.message };
}
db.close();
parentPort.postMessage(result);
