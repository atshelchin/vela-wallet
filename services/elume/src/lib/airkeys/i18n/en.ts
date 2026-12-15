/**
 * The AirKeys panel's words (src/lib/airkeys/AirKeys.svelte), English. Plain text, shown as
 * written (registered in `locale/locale-files.ts` PLAIN_TEXT); entries that take a value are
 * functions. Every locale has its own file, held to this one by the gates.
 *
 * Terms: "AirKeys" is the offline phone signer; "the digest" is the 32-byte hash the phone signs;
 * "the digits" are its first 8 hex digits, which the phone shows.
 */
export const airkeysEn = {
	title: 'An AirKeys signing request',
	digits: {
		label: 'Compare with your phone',
		compare: 'The phone shows the first digits of what it signs. They must be the same.',
		how: 'computed here by Elume from the request'
	},
	what: {
		safeTx: 'A Safe transaction',
		typed: (type: string) => `Typed data: ${type}`,
		message: 'A message (personal_sign)',
		messageHex: 'A message, as bytes (not printable text)',
		safe: 'Safe',
		contract: 'Verifying contract',
		chain: 'Chain',
		chainHow: 'named from the signed chainId',
		safeTxHash: 'The digest is this transaction’s safeTxHash.',
		safeTxHashHow:
			'Safe’s own hash of a transaction; rests on the contract being a Safe (v1.3.0 or later), which is not checked here'
	},
	signer: {
		label: (index: number) => `Signs with AirKeys account #${index}`,
		eoa: 'an ordinary account (EOA)',
		how: 'the request names it; the phone signs only if this is its own account at that number'
	},
	proves: {
		title: 'What the same digits prove',
		yes: 'The phone is about to sign the data Elume read here.',
		no: 'Elume cannot see the phone, so it cannot know the phone filmed this same code. Eight digits are a short check: someone set on it could make other data that starts with them.',
		not: 'The digits say nothing of what the data does. The report below explains that.'
	},
	details: {
		title: 'The digest and what Elume explains',
		digest: 'The full digest',
		typedHow: 'EIP-712: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191: keccak256("\\x19Ethereum Signed Message:\\n" ‖ length ‖ message)',
		copy: 'Copy the digest',
		id: 'Request id',
		checks: (method: string) =>
			`Elume explains it below as ${method} from this account. Built back from that request, the digest is the same.`,
		checksHow: 'the digest computed again from the engine’s request',
		checksFailed:
			'Built back from the request Elume would give its engine, the digest is not the same, so Elume does not explain it.',
		threshold:
			'One owner’s signature does not execute it. The Safe executes it once enough owners (its threshold) have signed. The report below reads the owners, the threshold and the nonce from the chain when it can.',
		request: 'The request given to the engine',
		below:
			'The report below is Elume’s usual report of that request. Its statements carry their own labels.'
	},
	stopped: {
		head: 'This is an AirKeys request, but it is not valid. The phone refuses it.',
		reason: 'Reason',
		rule: 'Checked here by Elume, by the AirKeys protocol’s rules. Nothing is signed, so there are no digits to compare.',
		why: {
			too_large: 'The request is larger than 1 MiB.',
			not_json: 'The request is not one JSON object in UTF-8.',
			member_twice: 'An object has the same member twice.',
			bad_number:
				'A JSON number that is not a whole number up to 2^53 − 1 (write a larger one as a string).',
			lone_surrogate: 'A text has a lone surrogate escape, which is not a character.',
			null_field: 'A field is null.',
			version: 'Only version 1 of the protocol ("airkeys": 1) is read.',
			type: 'Elume reads only AirKeys "evm-sign" requests.',
			unknown_field: 'A field the protocol does not define.',
			missing_field: 'A field the protocol requires is missing.',
			bad_id: 'The id must be 1 to 64 letters, digits, "_" or "-".',
			bad_from: '"from" must be an object with "index" and "address".',
			bad_index: 'The account number must be a whole number from 0 to 2147483647.',
			bad_address: 'The address is not 0x and 40 hex digits.',
			bad_checksum: 'The address’s upper and lower case letters do not match its EIP-55 checksum.',
			both_payloads: 'Both "typedData" and "message": a request carries exactly one.',
			no_payload: 'Neither "typedData" nor "message": there is nothing to sign.',
			bad_message:
				'The message must be 0x and lowercase hex, two digits per byte, at least one byte.',
			bad_typed_data: 'The typed data cannot be hashed as eth_signTypedData_v4 hashes it.'
		} as Record<string, string>
	},
	privacy:
		'Reading this request and computing its digest happen in this page: the request is not sent to Elume’s server. Explaining what it does reads the chain as for any request.',
	privacyLink: 'What is sent, and where'
};

export type AirKeysStrings = typeof airkeysEn;
