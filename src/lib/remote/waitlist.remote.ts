import { command } from '$app/server';
import { error } from '@sveltejs/kit';
import { runJoin, type JoinOutcome } from '#lib/core/waitlist.ts';
import { signupStore } from '#lib/server/signups.ts';

/**
 * The browser's `Api(Join)` effect lands here. The Worker re-runs the email
 * rule and decides the outcome in Rust (`elume_core::waitlist::join`); this
 * function only checks the transport shape and supplies the store.
 */
export const joinWaitlist = command('unchecked', async (email: string): Promise<JoinOutcome> => {
	if (typeof email !== 'string') error(400, 'expected an email string');
	return runJoin(email, signupStore);
});
