import type { SignupStore, StoreResult } from '#lib/core/waitlist.ts';

// PLACEHOLDER STORE: an in-memory set, so per Worker isolate and gone on every
// deploy or eviction. It exists to run the example end to end; back it with D1
// (a UNIQUE email column, `Duplicate` on constraint violation) before shipping.
const emails = new Set<string>();

export const signupStore: SignupStore = {
	async insert(email): Promise<StoreResult> {
		if (emails.has(email)) return { kind: 'Duplicate' };
		emails.add(email);
		return { kind: 'Inserted' };
	}
};
