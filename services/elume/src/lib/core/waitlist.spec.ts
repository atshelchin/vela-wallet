// Shell wiring tests: the real wasm core, driven through the TS adapters with
// fake backends. Business rules themselves are tested in Rust (`bun run core:test`);
// these prove the bytes cross the bridge both ways and effects get resolved.
import { describe, expect, it, vi } from 'vitest';
import { WaitlistEvent, createWaitlist, runJoin, type SignupStore } from './waitlist.ts';

describe('runJoin (server use case)', () => {
	it('rejects an invalid address without touching the store', async () => {
		const insert = vi.fn<SignupStore['insert']>();
		const outcome = await runJoin('not-an-email', { insert });
		expect(outcome).toEqual({ kind: 'Rejected', value: { kind: 'Malformed' } });
		expect(insert).not.toHaveBeenCalled();
	});

	it('stores the normalized address and maps the store result', async () => {
		const insert = vi.fn<SignupStore['insert']>().mockResolvedValue({ kind: 'Duplicate' });
		const outcome = await runJoin('  Ada@Example.com ', { insert });
		expect(insert).toHaveBeenCalledWith('ada@example.com');
		expect(outcome).toEqual({ kind: 'AlreadyJoined' });
	});
});

describe('createWaitlist (browser machine)', () => {
	it('goes Editing → Submitting → Joined through the Api effect', async () => {
		let answer!: (outcome: { kind: 'Joined' }) => void;
		const join = vi.fn(() => new Promise<{ kind: 'Joined' }>((r) => (answer = r)));
		const waitlist = await createWaitlist({ join });

		expect(waitlist.view.can_submit).toBe(false);
		waitlist.dispatch(WaitlistEvent.emailChanged('Ada@Example.com'));
		waitlist.dispatch(WaitlistEvent.submit());

		expect(join).toHaveBeenCalledWith('ada@example.com');
		expect(waitlist.view.status).toEqual({ kind: 'Submitting' });
		expect(waitlist.view.can_edit).toBe(false);

		answer({ kind: 'Joined' });
		await waitlist.settled();
		expect(waitlist.view.status).toEqual({
			kind: 'Joined',
			email: 'ada@example.com',
			already: false
		});
		waitlist.dispose();
	});

	it('shows the rule’s message after a failed submit', async () => {
		const waitlist = await createWaitlist({ join: vi.fn() });
		waitlist.dispatch(WaitlistEvent.emailChanged('ada@'));
		expect(waitlist.view.error).toBeNull();
		waitlist.dispatch(WaitlistEvent.submit());
		expect(waitlist.view.error).toBe("That doesn't look like an email address.");
		waitlist.dispose();
	});
});
