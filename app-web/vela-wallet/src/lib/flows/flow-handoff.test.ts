import { describe, expect, it } from 'vitest';
import { readFlowHandoff } from './flow-handoff';

const ADDR = '0x' + 'a1'.repeat(20);

describe('a wallet URL that opens a flow', () => {
	it('reads each journey from the URL', () => {
		expect(readFlowHandoff(`?to=${ADDR}`)).toEqual({ kind: 'send', recipient: ADDR });
		expect(readFlowHandoff('?flow=receive')).toEqual({ kind: 'receive' });
	});

	it('a plain visit, or a recipient that is not an address, hands nothing off', () => {
		expect(readFlowHandoff('')).toBeNull();
		expect(readFlowHandoff('?to=vitalik.eth')).toBeNull();
		expect(readFlowHandoff('?flow=send')).toBeNull();
		expect(readFlowHandoff('?group=grp_3')).toBeNull();
	});
});
