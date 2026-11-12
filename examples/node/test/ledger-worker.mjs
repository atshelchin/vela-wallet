import { parentPort, workerData } from 'node:worker_threads';
import { Ledger } from '../ledger.mjs';
const ledger = new Ledger(workerData.path);
let result;
try {
	result =
		workerData.kind === 'fulfill'
			? ledger.fulfill('alice', workerData.proof)
			: ledger.reserve('alice', `operation-${workerData.index}`, { text: 'x' }, '1').fresh;
} catch (error) {
	result = error.status === 402 ? 'insufficient' : { error: error.message };
}
ledger.close();
parentPort.postMessage(result);
