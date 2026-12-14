/**
 * The showcase's words: the landing page, /cases, /scan and the Lumen Code
 * dialog. Source of truth for `ShowcaseMessages`; zh.ts must have the same
 * keys (showcase.spec.ts). Registered beside the interface's own messages by
 * index.ts, read as `sc.t`.
 *
 * Rules (as for the rest of the interface): no verdict, no word that says a
 * request is safe or not; an incident's facts are the fixture's own (its
 * metadata and cited sources) — `happened` and `loss` are null here because
 * the English page shows the fixture's text itself; zh.ts translates it.
 */

import { localTime } from '../../../format/time.ts';
import type { SourceWords } from '../../showcase/source.ts';

export interface CaseWords {
	/** The card's title: the incident's name, or the operation. */
	title: string;
	/** The action, as a short verb phrase ("Send", "Approve"). */
	verb: string;
	/** What it acts on ("USDC", "Safe", "NFTs"). */
	asset: string;
	/** One line under the title: the mechanism, or what it does. */
	line: string;
	/** Everyday: what this is used for. Incidents: null. */
	usedFor: string | null;
	/** Incidents, other locales: the fixture's `what_happened`, translated. Null: shown as is. */
	happened: string | null;
	/** Incidents, other locales: the fixture's `loss`, translated. Null: shown as is. */
	loss: string | null;
	/** Incidents, other locales: the fixture's name, translated. Null: shown as is. */
	name: string | null;
	/** Incidents: the card's plain title (no jargon; `{n}` from the gist). Null: `title`. */
	cardTitle: string | null;
	/** Incidents: the card's plain line. Null: `line`. */
	cardLine: string | null;
}

const num = (n: number) => new Intl.NumberFormat('en').format(n);
/** One time convention for the whole page (#lib/format/time.ts): UTC, 24-hour. */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'en');
const kib = (bytes: number) =>
	bytes < 1024
		? `${bytes} bytes`
		: `${new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(bytes / 1024)} KiB`;

export const showcaseEn = {
	nav: { cases: 'Cases' },

	landing: {
		what: 'See in plain words what your wallet asks you to sign.',
		scan: 'Scan',
		scanHint: 'Receive a request shown on another device’s screen',
		privacy:
			'No wallet connection, no keys; Inspect sends the request’s addresses to read the chain',
		dataLink: 'Where data goes',
		howTitle: 'How it works',
		steps: ['Copy it in your wallet', 'Paste or scan it', 'See what it does'],
		principle: 'Facts, simulations, claims and inferences kept apart; no safety verdicts.',
		examplesTitle: 'Examples',
		examples: [
			['send-usdc', 'Send USDC'],
			['uniswap-swap', 'Swap on Uniswap'],
			['bybit-2025', 'Bybit, 2025']
		] as [string, string][],
		allCases: 'All cases',
		shelfIncidents: 'Past incidents',
		shelfEveryday: 'Everyday operations'
	},

	cases: {
		metaTitle: 'Cases · Elume',
		description:
			'Classic signing incidents and everyday operations: the raw request beside Elume’s reading, from recorded reports.',
		title: 'Cases',
		lede: 'Real signing requests, each with Elume’s recorded reading. Anything made up is marked as an example.',
		filters: 'Show',
		filter: { everyday: 'Everyday', incident: 'Incidents' },
		open: 'Open',
		example: 'Example (made up)',
		/** A card's accessible name: its title, the example badge, its line and its date, apart. */
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? ` (${example})` : ''}: ${line}${when ? ` ${when}.` : ''}`,
		back: 'All cases'
	},

	case: {
		metaTitle: (title: string) => `${title} · Elume cases`,
		recordingTitle: 'This recording',
		rawTitle: 'The request as signed',
		rawSub:
			'Exactly what the wallet was asked to sign. How a particular wallet displayed it is not recorded here.',
		rawVerbatim: 'As signed',
		rawUnfold: 'Show the whole request',
		rawFold: 'Fold it again',
		rawUnfolded: 'Typed data, unfolded',
		rawUnfoldedNote:
			'The same message, only re-indented for reading: params[1] parsed and printed.',
		elumeTitle: 'What Elume shows',
		elumeSub:
			'Recorded so it opens instantly; “Re-run on the same block” runs it again now, reading the chain live.',
		mode: 'View',
		simple: 'Simple',
		pro: 'Pro',
		sourcesTitle: 'Sources and details',
		happenedTitle: 'What happened',
		usedForTitle: 'Used for:',
		/** After a bold label that ends in a colon (none after a full-width one). */
		labelGap: ' ',
		fields: {
			date: 'Date',
			who: 'Incident',
			chain: 'Chain',
			loss: 'Lost',
			noLoss: 'Not stated in the incident record',
			sources: 'Sources',
			tx: 'Transaction',
			attribution: 'Tied to the incident by'
		},
		attribution: {
			published: 'a source that published the transaction, confirmed on chain',
			matched: 'matching its date, tokens and amounts; no source has published this transaction',
			weak: 'only its month, token, kind and rough size; no source has published this transaction'
		} as Record<string, string>,
		readingShows: 'Elume’s reading shows:',
		readingMissing: (titles: string[]) =>
			`Not in this recorded reading: ${titles.map((t) => `“${t}”`).join(', ')}.`,
		readingNote:
			'These lines were chosen after the fact. A new attack can rest on something else, and ordinary requests can show the same lines: Elume describes, it does not judge.',
		devTitle: 'For developers: how this request was rebuilt',
		rebuild: 'Rebuild check',
		signerNote: 'Signer',
		notKnowable: 'What the request alone cannot tell',
		sourceOf: 'Taken from',
		/** The recording's source line, in these words (#lib/ui/showcase/source.ts). */
		source: {
			corpus: (name: string, entry: string | null) =>
				`Elume’s test corpus (${name}${entry ? `, entry ${entry}` : ''})`,
			examples: (note: string | null) => `Elume’s examples${note ? ` (${note})` : ''}`,
			mined: (hash: string, block: number) =>
				`mined transaction ${hash} (block ${num(block)}), rebuilt as the eth_sendTransaction its sender’s wallet sent`,
			permit2: (hash: string, block: number) =>
				`the PERMIT2_PERMIT command of Universal Router transaction ${hash} (block ${num(block)}), rebuilt as the typed data its owner signed; the signature it carries is not re-verified here`,
			filled: (hash: string, block: number, file: string) =>
				`filled in ${hash} (block ${num(block)}), per ${file}`,
			join: (a: string, b: string) => `${a}; ${b}`
		} satisfies SourceWords,
		constructed: 'A constructed example from the corpus, not a request seen on chain.',
		recorded: (when: string) => `Recorded ${dateTime(when)}`,
		/** "About this recording", in plain words: when, at which block, and that it can run live. */
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`This report was recorded ${dateTime(when)}${block != null ? `, on the chain as it was ${tx ? 'just before this transaction in' : 'at'} block ${num(block)}` : ''}. “Re-run on the same block” checks the same request again now, on that same block.`,
		techTitle: 'Technical details',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}, run as the server runs it (sources not compiled here: the channel’s verification is used); time limit ${deadline} s, at most ${requests} requests`,
		stateTx: (block: number, index: number) =>
			`state just before this transaction (number ${num(index)} in block ${num(block)})`,
		stateBlock: (block: number, missing: number) =>
			missing
				? `state at the start of block ${num(block)}, without the ${num(missing)} transactions before this one`
				: `state at the start of block ${num(block)}`,
		stateAfter: (block: number) => `state after block ${num(block)}`,
		stateNone: 'no chain state was read',
		contractsNow:
			'Contract details in this reading (names, sources, which code a proxy runs) were read on the chain as it is today, not at that block.',
		notIncidentPosition: 'not the incident’s own position',
		aboutRecording: 'About this recording',
		whyNoTx: (method: string, chain: string) =>
			`The node Elume asked answered ${method} for this transaction with null on ${chain}, so the state just before it could not be read; the case was recorded on the state at the start of its block.`,
		whyPartial: (n: number, hosts: string[]) =>
			`The nodes asked to trace this block could not${hosts.length ? ` (${hosts.join(', ')})` : ''}, so the ${num(n)} earlier transactions of the block are not applied to this state.`,
		whyOther: 'The incident’s own position could not be used; the core’s reason is below.',
		original: 'In the core’s words',
		engine: 'Engine',
		runLive: 'Re-run on the same block',
		runLiveHint:
			'Simulates the same request again now, reading the chain live at the same block (just before the same transaction), not from this recording.',
		showCode: 'Send to another device',
		copyRequest: 'Copy request',
		copied: 'Copied',
		notRecorded: 'This case has no recorded report yet.',
		failed: (why: string) => `The recorded report could not be read: ${why}`
	},

	scan: {
		metaTitle: 'Scan a request · Elume',
		description:
			'Receive a signing request from another screen over Lumen Code, then inspect it. The camera image never leaves this page.',
		title: 'Scan a request',
		back: 'Back',
		lede: 'Point the camera at the code another device shows. The picture is read in this page only and never uploaded.',
		privacyTitle: 'Before the camera opens',
		privacy: [
			'Your browser will ask for the camera. Elume uses it only to read the code on the other screen.',
			'Everything is decoded inside this page. No image and no byte of the request is sent anywhere.',
			'The received text is shown to you first. Nothing is inspected until you say so.'
		],
		start: 'Open the camera',
		fromFile: 'Use a video file',
		fromFileHint: 'A screen recording or a phone video of a Lumen Code.',
		stop: 'Stop',
		again: 'Scan again',
		starting: 'Opening the camera…',
		aim: 'Point the camera at the code. Keep it all in view; closer is better than tilted.',
		seen: 'Code found: receiving…',
		notSeen: 'Looking for a code…',
		progress: (got: number, need: number | null) =>
			need
				? `${num(got)} of about ${num(need)} packets`
				: `${num(got)} packets, waiting for the size`,
		percent: (p: number) => `${p}%`,
		restarted: 'The file did not check out, so the transfer started again by itself (rare).',
		stats: (frames: number, ms: number) => `${num(frames)} frames read · ${ms} ms each`,
		denied:
			'The camera was not allowed. You can allow it in the browser’s site settings, or use a recorded video.',
		noCamera: 'No camera was found. You can use a recorded video instead.',
		unsupported:
			'This browser cannot open a camera here (the page must be on https or localhost). You can use a recorded video instead.',
		failedCamera: (why: string) => `The camera could not be opened: ${why}`,
		receivedTitle: 'Received',
		receivedLede:
			'This is exactly what arrived. Check it is the request you meant to send, then inspect it.',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method} · ${kib(bytes)}${name ? ` · sent as “${name}”` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `chain ${chain}` : '', at ? `state at ${at}` : ''].filter(Boolean).join(' · '),
		inspect: 'Inspect this request',
		refusedTitle: 'Not a signing request',
		problem: {
			empty: 'Nothing was received.',
			'too-large': (bytes: number) =>
				`The sender announced ${kib(bytes)}; a request may be at most 1 MiB, so it was not received.`,
			'not-text': 'What arrived is not UTF-8 text, so it is not a JSON-RPC request.',
			'not-json': 'What arrived is text, but not JSON.',
			'not-request': 'What arrived is JSON, but not a JSON-RPC request (no "method").',
			method: (method: string) =>
				`“${method}” is not a signing method Elume reads (eth_sendTransaction, eth_signTypedData_v4, personal_sign, eth_sendUserOperation…).`,
			params: 'The request has no params to read.'
		},
		helpTitle: 'How to send a request here',
		help: [
			'On another device, open a case on Elume and choose “Send to another device”.',
			'Or open lumencode.link/send, paste the request text, and show its code.',
			'Desktop to phone works the same way: show the code on the computer, open this page on the phone.'
		],
		sendLink: 'lumencode.link/send',
		protocol: 'Lumen Code is an open protocol (MIT); this page uses its reference receiver.'
	},

	show: {
		title: 'Show as Lumen Code',
		lede: 'Lumen Code passes data from one screen to a camera as an animated grid of coloured cells. Open elume.dev/scan on another device and point its camera here: the request arrives with no network and no account.',
		close: 'Close',
		paused: 'Paused',
		pause: 'Pause',
		resume: 'Resume',
		size: (bytes: number) => `Sending ${kib(bytes)}`,
		reduced:
			'The code animates: that is how it carries data. It runs only while this dialog is open.',
		failed: 'This request is too large to show as a code here.'
	},

	items: {
		'bybit-2025': {
			title: 'Bybit cold wallet',
			verb: 'Safe transaction',
			asset: 'the Safe itself',
			line: 'A Safe transaction that DELEGATECALLs another contract: that code then runs as the Safe.',
			usedFor: null,
			happened: null,
			loss: null,
			name: null,
			cardTitle: 'A Safe’s code is swapped · Bybit 2025',
			cardLine:
				'They thought they were approving an ordinary transfer; the signature let other code take over the whole multisig wallet.'
		},
		'curve-dns-approve-2022': {
			title: 'Curve front-end hijack',
			verb: 'Approve',
			asset: 'USDC',
			line: 'An unlimited USDC approval, asked for by the project’s hijacked website.',
			usedFor: null,
			happened: null,
			loss: null,
			name: null,
			cardTitle: 'Unlimited USDC access for a stranger · Curve 2022',
			cardLine: 'A hijacked website asked for an unlimited approval.'
		},
		'pepe-permit2-batch-2024': {
			title: 'Permit2 batch signature (PEPE, APU)',
			verb: 'Sign permit',
			asset: 'PEPE, APU',
			line: 'One off-chain signature: unlimited Permit2 allowances on two tokens, never expiring.',
			usedFor: null,
			happened: null,
			loss: null,
			name: null,
			cardTitle: 'One signature, two tokens open for good · PEPE 2024',
			cardLine:
				'An off-chain signature lets another address move all of both tokens, with no end date.'
		},
		'kevin-rose-seaport-2023': {
			title: 'Kevin Rose Seaport order',
			verb: 'Sign order',
			asset: '{n} items',
			line: 'One Seaport order giving {n} items away for almost nothing.',
			usedFor: null,
			happened: null,
			loss: null,
			name: null,
			cardTitle: '{n} items for almost nothing · Kevin Rose 2023',
			cardLine: 'A marketplace order gives the items away for almost nothing in return.'
		},
		'bayc-instagram-transfer-2022': {
			title: 'Bored Ape Instagram phishing',
			verb: 'Send',
			asset: 'an NFT',
			line: 'A plain NFT transfer, signed on a phishing link (the project’s Instagram account).',
			usedFor: null,
			happened: null,
			loss: null,
			name: null,
			cardTitle: 'An NFT sent straight to a stranger · BAYC 2022',
			cardLine: 'A plain transfer, signed on a phishing link.'
		},
		'eip7702-batch-approve-2025': {
			title: 'EIP-7702 batch approval',
			verb: 'Approve ×{n}',
			asset: '{n} tokens',
			line: 'One transaction to the signer’s own delegated account, running {n} unlimited approvals.',
			usedFor: null,
			happened: null,
			loss: null,
			name: null,
			cardTitle: '{n} unlimited approvals at once · 2025',
			cardLine: 'One transaction to the signer’s own account lets a stranger move {n} tokens.'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital (Arbitrum)',
			verb: 'Safe transaction',
			asset: 'a protocol contract',
			line: 'A Safe transaction that transfers ownership of the lending pool’s addresses provider.',
			usedFor: null,
			happened: null,
			loss: null,
			name: null,
			cardTitle: 'A protocol’s ownership handed over · Radiant 2024',
			cardLine: 'Signed as a routine Safe transaction, it gives a contract to a new owner.'
		},
		'venus-update-delegate-2025': {
			title: 'Venus user (updateDelegate)',
			verb: 'Delegate',
			asset: 'a lending position',
			line: 'One call that lets another address act on the signer’s lending position.',
			usedFor: null,
			happened: null,
			loss: null,
			name: null,
			cardTitle: 'A stranger may act on your loan · Venus 2025',
			cardLine: 'One call lets another address act for you in a lending protocol.'
		},
		'send-usdc': {
			title: 'Send USDC',
			verb: 'Send',
			asset: 'USDC',
			line: 'A stablecoin transfer to another address.',
			usedFor: 'paying someone, or moving stablecoins to an exchange or another wallet.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'send-eth': {
			title: 'Send ETH',
			verb: 'Send',
			asset: 'ETH',
			line: 'A plain ETH transfer, no contract involved.',
			usedFor: 'paying someone in ETH, or topping up another wallet.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: 'Approve USDT for Uniswap',
			verb: 'Approve',
			asset: 'USDT',
			line: 'Lets Uniswap’s approval contract move your USDT later.',
			usedFor: 'approving a token once, before your first swap of it on Uniswap and similar apps.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswap-swap': {
			title: 'Swap on Uniswap',
			verb: 'Swap',
			asset: 'USDC → USDT',
			line: 'A swap between two stablecoins on Uniswap.',
			usedFor: 'exchanging one token for another at the market price.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'lido-stake': {
			title: 'Stake ETH with Lido',
			verb: 'Stake',
			asset: 'ETH → stETH',
			line: 'Hands ETH to Lido and gets stETH back.',
			usedFor:
				'staking ETH with Lido, getting back stETH that stands for the stake. Elume has no model of its own for this call: the card takes its title from the ERC-7730 descriptor Lido DAO publishes, says so, and shows the simulation beside it.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'aave-borrow': {
			title: 'Borrow USDT on Aave',
			verb: 'Borrow',
			asset: 'USDT',
			line: 'Borrows USDT from Aave and records what you owe.',
			usedFor:
				'borrowing tokens against assets deposited in Aave. Elume has no model of its own for this call: the card takes its title from the ERC-7730 descriptor Aave DAO publishes, says so, and shows the simulation beside it.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'okx-swap-fails': {
			title: 'A swap that would fail (OKX router)',
			verb: 'Swap',
			asset: 'tokens',
			line: 'It would return less than the minimum you set, so the whole call reverts.',
			usedFor:
				'swapping one token for another through a swap contract. The AI explanation below reads its published source to say how it would use your tokens; the simulation shows why it fails: the run receives less than the minimum the call asks for.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'utb-swap-fails': {
			title: 'A swap that would fail (UTB contract)',
			verb: 'Swap',
			asset: 'tokens',
			line: 'One of its token calls fails, so the whole call reverts.',
			usedFor:
				'swapping one token for another through a swap contract. The AI explanation below reads its published source to say what the call would do with your tokens; the run fails at a token transfer, whose error the card quotes, and Elume does not determine why that transfer fails.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'permit2-signature': {
			title: 'A signed approval for Uniswap',
			verb: 'Sign permit',
			asset: 'a token',
			line: 'The off-chain signature Uniswap asks for before a swap.',
			usedFor:
				'letting Uniswap spend a token for this swap without a separate approval transaction.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswapx-order': {
			title: 'UniswapX order',
			verb: 'Sign order',
			asset: 'USDT → WETH',
			line: 'A signed order that someone else completes for you.',
			usedFor:
				'swapping without paying the network fee yourself: others compete to fill the order.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Safe batch payment',
			verb: 'Safe transaction',
			asset: 'ETH',
			line: 'One owner’s signature on a batch of payments from a shared Safe account.',
			usedFor: 'paying several people at once from a shared account, as teams and DAOs do.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: 'Sign in with Ethereum',
			verb: 'Sign in',
			asset: 'a website',
			line: 'A login message: no transaction, no token.',
			usedFor: 'logging in to a website with your wallet instead of a password.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-revoke': {
			title: 'Revoke a token approval',
			verb: 'Revoke',
			asset: 'LBTC',
			line: 'A Safe sets an app’s allowance on a token back to zero.',
			usedFor: 'taking back an app’s permission to move your tokens, once you no longer use it.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		userop: {
			title: 'Smart account payment',
			verb: 'Send',
			asset: 'USDC',
			line: 'A smart-wallet payment in USDC.',
			usedFor:
				'sending from a smart wallet (passkeys, sponsored gas): it sends one of these instead of a transaction.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	} satisfies Record<string, CaseWords> as Record<string, CaseWords>
};

export type ShowcaseMessages = typeof showcaseEn;
