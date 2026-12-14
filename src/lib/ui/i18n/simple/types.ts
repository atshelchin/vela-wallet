/**
 * Simple mode's words (Contract 5) around the brief's sentences: the flow
 * picture's labels, the network picker, error screens, tools. Every locale
 * gives the same shape (`SimpleMessages`).
 */
export interface SimpleMessages {
	/** The locale's code (for helpers that format names). */
	code: string;
	mode: { label: string; simple: string; pro: string };
	/** The chain's own coin, by its symbol when the chain is known. */
	native: (symbol: string | null) => string;
	/**
	 * The native coin named on its own, with no amount before it, when no network is set ("your
	 * native coin"): `native(null)` is the form that follows a number ("1 个主币").
	 */
	nativeAlone: string;
	/** An array argument by its length ("3 items"). */
	arrayItems: (n: number) => string;
	/** A token whose name is still being read. */
	tokenPending: string;
	/** The request's kind, in plain words (the caption). */
	kindPlain: Record<string, string>;
	/** A check that was skipped, in the interface's words (the core's reason is in Pro). */
	skipped: (what: 'simulated' | 'read' | 'checked' | 'rendered') => string;
	/** A Safe transaction: signing changes nothing; what execution does, by the item. */
	safeLater: Record<'revoke' | 'grant' | 'control' | 'moves', string>;
	/** How a Safe is named before its address ("Safe 0x…"). */
	safe: string;
	/** A standing that changes the meaning, said first; `was` introduces what it would have done. */
	standing: {
		expired: (date: string | null) => string;
		nonceUsed: string;
		/** `why`: the reason in plain words (from the catalogue), or null. */
		notYet: (why: string | null) => string;
		ignored: (why: string | null) => string;
		/** The core's structured reason a signature does not take effect yet, in plain words. */
		reasons: Record<string, string>;
		/** Introduces what an expired or used signature says. */
		was: string;
		/** Introduces what a not-yet-effective signature would do. */
		ifEffective: string;
		/** The picture's short caption, by standing. */
		caption: Record<'Expired' | 'NonceUsed' | 'NotYetEffective' | 'Ignored', string>;
	};
	/** Pro, opened for this result only from Simple. */
	backToSimple: string;
	/** "N more things in this request", expanding in place. */
	moreItems: (n: number) => string;
	fewer: string;
	watch: string;
	watchMore: (n: number) => string;
	/** A function's arguments beyond the first rows. */
	moreArgs: (n: number) => string;
	/** Heading of the one-line explanation a watch line opens to. */
	means: string;
	/** The count line of what Elume could not determine. */
	unsure: (n: number) => string;
	/** Findings with no plain wording yet: counted, opening Pro. */
	unglossed: (n: number) => string;
	/** Of what Elume is not sure about, those with no plain wording yet (open Pro). */
	unglossedUnknown: (n: number) => string;
	/** A recording made before the core gave Simple its brief. */
	noBrief: string;
	/** Under a control change: what "nothing moves" is, as a caption. */
	signingMovesNothing: string;
	failsCaption: string;
	checking: string;
	howKnown: string;
	raw: {
		raw: string;
		reading: string;
		label: string;
		formatted: string;
		expand: string;
		collapse: string;
		/** Step ⑤'s copy button for the request as pasted. */
		copy: string;
		/** Typed data (EIP-712): the message inside the request, parsed and indented. */
		typed: string;
		typedNote: string;
		copyTyped: string;
	};
	legend: { solid: string; dashed: string };
	flow: {
		label: string;
		you: string;
		yourAccount: string;
		yourAsset: (symbol: string) => string;
		/** Someone else's asset (a Safe's): never "yours". */
		ownedAsset: (owner: string, symbol: string) => string;
		someone: string;
		anyone: string;
		newContract: string;
		canUse: string;
		unlimited: string;
		upTo: (amount: string) => string;
		/** No end date (not "permanent": the data says no expiry). */
		forever: string;
		until: (date: string) => string;
		once: string;
		control: string;
		signIn: string;
		signature: string;
		call: string;
		deploy: string;
		revoke: string;
		about: string;
		atLeast: string;
		nothingMoves: string;
		nothingMovesAccount: string;
		hookBefore: string;
		hookAfter: string;
		/** Under the other side's picture: how Elume knows it. */
		/** The account runs another contract's code as itself (a DELEGATECALL). */
		runsCode: string;
		/** A many-item order's items, by count. */
		items: (n: number, kinds: number | null) => string;
		knownCaption: { listed: string; differs: string; source: string; unnamed: string };
	};
	/** The network picker, for a request that names no chain. */
	network: {
		ask: string;
		more: string;
		fewer: string;
		other: string;
		chainId: string;
		rpc: string;
		run: string;
		last: (name: string) => string;
		useLast: (name: string) => string;
		change: string;
		chosen: (name: string) => string;
		linked: (name: string) => string;
		recorded: (name: string) => string;
		badChain: string;
		/** The searchable list of every network the data service names. */
		search: string;
		noMatch: string;
		/** Under the chain ID field: where to find a network's ID when it is not listed. */
		notListed: string;
		/** The directory's full list is still on its way (Elume's own networks already searchable). */
		loading: string;
		/** The directory's full list could not be loaded: only Elume's own networks are searched. */
		unreachable: string;
		/** Found only by forgiving one typo. */
		closest: string;
		/** The tag on a testnet in the results. */
		testnet: string;
		/** An EIP-7702 authorization for chain ID 0 (valid on every chain where its nonce matches). */
		anyChain: string;
		/** A network Elume has no rules for: the simulation runs on Ethereum's current rules. */
		notRuled: (name: string) => string;
	};
	/** Why a request could not be read, by the core's error title. */
	failure: {
		/**
		 * By the core's error title. `whole`: the core's detail for this title is fixed text
		 * (no value of the request in it) and `body` says all of it, so the core's English is
		 * not repeated under it in this language.
		 */
		known: Record<string, { title: string; body: string; whole?: boolean }>;
		/** Heading of the core's own words, in Pro. */
		original: string;
		to: string;
		from: string;
		wrap: string;
		badAddress: string;
		/** A link that loads an example request. */
		example: string;
		/** What call data alone already shows: its function number. */
		selector: (selector: string) => string;
		/** The selector's known reading (the core's), and where the signature comes from. */
		decoded: (signature: string, from: string) => string;
		/** An argument without a name, by its place. */
		arg: (n: number) => string;
		/** Where a reading's signature comes from (`AbiStanding`). */
		standing: Record<'Reproduced' | 'Channel' | 'Database' | 'ListedCode', string>;
		/**
		 * Input that is not a request, met as what it is before the core is asked (D3, round u23;
		 * `#lib/ui/input-kind.ts`). Nothing of it has been sent anywhere.
		 */
		notRequest: {
			/** A bare address. */
			address: { title: string; body: string };
			/** 64 hex digits without 0x: the form a private key is shown in. */
			key: { title: string; body: string; lookup: string };
			/** Hex with an odd number of digits. */
			oddHex: { title: string; body: string };
			/** Plain text: offered as a message to sign, by a signer the reader gives. */
			text: {
				title: string;
				body: string;
				signer: string;
				/** The signer is the one address the text names. */
				signerNamed: string;
				inspect: string;
				developers: string;
			};
			/** What Elume reads (one line, under every one of these). */
			reads: string;
		};
	};
	/** `terms`: before the jargon a step's headline uses (u23 D7). */
	glossary: { close: string; terms: string };
	copyJson: string;
	/** The simulated block, in Pro's tools. */
	block: (n: string) => string;
	/** Run just before transaction `i` of block `n`. */
	blockBefore: (block: string, index: number, parent: string | null) => string;
	jsonCopied: string;
	jsonWhat: string;
}
