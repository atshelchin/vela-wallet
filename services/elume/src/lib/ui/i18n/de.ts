/**
 * Deutsch. Dieselben Schlüssel wie en.ts (der Typ `Messages` prüft das). Anrede mit „Sie“
 * (Ihr, Ihnen großgeschrieben), Schaltflächen im Infinitiv, ohne Urteil und ohne Rat: Elume sagt,
 * was gelesen wurde und woher es bekannt ist, nie, ob signiert werden soll. Zahlen, Daten und
 * Plural über `Intl` (`format.ts`): „1 Punkt“, „2 Punkte“, „21 Punkte“. Zwischen Zahl und
 * Einheit steht ein geschütztes Leerzeichen. Die Aussagen des Kerns (Titel, Details,
 * Begründungen) werden hier nicht übersetzt.
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import type { Messages, TemplateWords } from './en.ts';
import { dateFor, pluralFor } from './format.ts';

const p = pluralFor('de');
const d = dateFor('de');

/** „1 Punkt“, „2 Punkte“, „21 Punkte“ (Zahl und Wort durch ein geschütztes Leerzeichen verbunden). */
const pts = (n: number) => p.count(n, { one: 'Punkt', other: 'Punkte' }, ' ');
/** „1 weiterer Punkt“, „3 weitere Punkte“. */
const morePts = (n: number) => p.count(n, { one: 'weiterer Punkt', other: 'weitere Punkte' }, ' ');

type Template = (item: GistItem, w: TemplateWords) => TicketLine[];

type Leg = { amount: GistItem['amount']; asset: GistItem['asset'] };
/** Betrag und Vermögenswert sind Werte des Kerns; die Einschränkungen stehen als Wörter davor. */
const value = (leg: Leg, w: TemplateWords, lead: string[] = []): GistPart[] => {
	const a = leg.amount;
	return [
		...lead.map((text) => ({ t: 'word' as const, text })),
		...(a?.at_least && !lead.length ? [{ t: 'word' as const, text: 'mindestens' }] : []),
		...(a?.at_most && !lead.length ? [{ t: 'word' as const, text: 'bis zu' }] : []),
		...(a?.increase ? [{ t: 'word' as const, text: '+' }] : []),
		...(a ? [{ t: 'amount' as const, amount: a, text: w.amount(a) }] : []),
		...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
		...(a?.raw && !a.unlimited ? [{ t: 'note' as const, text: 'in kleinsten Einheiten' }] : [])
	];
};
const action = (text: string): TicketLine => ({ line: 'action', parts: [{ t: 'verb', text }] });
const valueLine = (leg: Leg, w: TemplateWords, lead: string[] = []): TicketLine[] =>
	leg.amount || leg.asset ? [{ line: 'value', parts: value(leg, w, lead) }] : [];
const partyLine = (p: GistItem['party'], w: TemplateWords): TicketLine[] =>
	p ? [{ line: 'party', parts: [{ t: 'party', party: p, label: w.role(p) }] }] : [];
const untilLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.until
		? [{ line: 'until', parts: [{ t: 'until', until: i.until, text: w.until(i.until) }] }]
		: i.usable_until
			? [
					{
						line: 'until',
						parts: [{ t: 'until', until: i.usable_until, text: w.usable(i.usable_until) }]
					}
				]
			: [];
const accountLine = (i: GistItem, w: TemplateWords, label = w.fromAccount): TicketLine[] =>
	i.account ? [{ line: 'account', parts: [{ t: 'account', address: i.account, label }] }] : [];
const viaLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.via ? [{ line: 'via', parts: [{ t: 'note', text: w.hook(i.via.phase) }] }] : [];
/** `sign`: eine Saldoänderung liest sich als eine Zahl („− 1 ETH“, „+ 207,48 USDC“). */
const simple =
	(verb: string, sign?: '−' | '+'): Template =>
	(i, w) => [
		...viaLine(i, w),
		action(verb),
		...valueLine(i, w, sign ? [sign] : []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	];

/** Eine Seite als Zeile mit Bezeichnung und Wert: Betrag und Vermögenswert, ohne Wort davor. */
const rowLine = (label: string, leg: Leg, w: TemplateWords, star = false): TicketLine[] =>
	leg.amount || leg.asset
		? [
				{
					line: 'row',
					label,
					parts: [
						...(leg.amount?.increase ? [{ t: 'word' as const, text: '+' }] : []),
						...(leg.amount
							? [{ t: 'amount' as const, amount: leg.amount, text: w.amount(leg.amount) }]
							: []),
						...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
						...(star ? [{ t: 'note' as const, text: '*' }] : []),
						...(leg.amount?.raw && !leg.amount.unlimited && !star
							? [{ t: 'note' as const, text: 'in kleinsten Einheiten' }]
							: [])
					]
				}
			]
		: [];

/** Eine Grenze eines Tauschs (Mindestbetrag, Kursangebot) als Zeile; `*`, wenn ihre Einheit angenommen ist. */
const boundRow = (i: GistItem, bound: GistItem['counter_min'], label: string, w: TemplateWords) =>
	bound
		? rowLine(
				label,
				{
					amount: bound.amount,
					asset: bound.amount.raw && !bound.unit_assumed ? null : (i.counter?.asset ?? null)
				},
				w,
				bound.unit_assumed
			)
		: [];

const templates: Record<GistKind, Template> = {
	Send: simple('Senden', '−'),
	Receive: simple('Erhalten', '+'),
	Allow: simple('Genehmigen'),
	AllowOnce: simple('Einmal genehmigen'),
	AllowAll: simple('Alle genehmigen'),
	Revoke: simple('Genehmigung widerrufen'),
	Order: (i, w) => [
		action('Per Order tauschen'),
		...rowLine(i.amount?.at_most ? 'Höchstens geben' : 'Geben', i, w),
		...(i.counter
			? rowLine(
					`${i.counter.amount?.at_least ? 'Mindestens erhalten' : 'Erhalten'}${i.counter_for_all ? ', insgesamt' : ''}`,
					i.counter,
					w
				)
			: []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	],
	Delegate: simple('Kontrolle über das Konto übergeben'),
	Control: (i, w) => [
		...viaLine(i, w),
		action('Kontrolle übergeben'),
		...accountLine(i, w, 'über'),
		...partyLine(i.party, w),
		...untilLine(i, w)
	],
	Execute: simple('Ausführen'),
	Deploy: simple('Smart Contract bereitstellen'),
	SignMessage: simple('Nachricht signieren'),
	SignIn: (i, w) => simple('Anmelden')(signInUntil(i), w),
	Call: simple('Aufrufen'),
	NoMovement: simple('Keine Übertragung'),
	Hook: simple('Aufruf ausführen'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('Tauschen'),
		...rowLine('Zahlen', i, w),
		...(i.counter ? rowLine('Erhalten', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [
					{
						line: 'caption' as const,
						parts: [
							{ t: 'note' as const, text: 'laut Simulation auf dem aktuellen Stand der Chain' }
						]
					}
				]
			: []),
		...boundRow(i, i.counter_min, 'Mindestens', w),
		...boundRow(i, i.counter_quoted, 'Kursangebot', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [
							{
								t: 'note' as const,
								text: `* unter der Annahme, dass der Wert in Einheiten von ${i.counter?.asset?.symbol ?? ''} angegeben ist`
							}
						]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

/** Das Richtungswort vor der anderen Partei. */
const roles: Record<GistRole, string> = {
	Recipient: 'an',
	Sender: 'von',
	Spender: 'für',
	Operator: 'für',
	Delegate: 'an',
	Verifier: 'bei',
	Target: 'an',
	Site: 'bei',
	Controller: 'an',
	Via: 'über'
};

export const de: Messages = {
	meta: {
		originalShort: 'Original',
		original: 'Original (Englisch)',
		language: 'Sprache',
		offer: 'Diese Seite auf Deutsch lesen',
		offerDismiss: 'Nein, danke'
	},
	common: {
		copy: (what: string) => `${what} kopieren`,
		copied: (what: string) => `${what} kopiert`,
		copyFailed:
			'Kopieren nicht möglich: Der Browser hat den Zugriff auf die Zwischenablage verweigert',
		value: 'Wert',
		address: 'Adresse',
		token: 'Token',
		account: 'Konto',
		callData: 'Aufrufdaten',
		hookTarget: 'Ziel des Hooks',
		slot: 'Slot',
		code: 'Code',
		link: 'Link',
		none: 'Keine.',
		enlargeIcon: 'Symbol vergrößern',
		close: 'Schließen',
		whole: 'alles',
		less: 'weniger',
		escapes: 'unsichtbare Zeichen als Escape-Sequenzen dargestellt',
		/** Eine Folge leerer Zeilen oder Leerzeichen im Text eines Dritten, auf diese Marke zusammengefasst (u23 F4). */
		blankLines: (n: number) =>
			`[${p.count(n, { one: 'Leerzeile', other: 'Leerzeilen' })} zusammengefasst]`,
		blankSpaces: (n: number) =>
			`[${p.count(n, { one: 'Leerzeichen', other: 'Leerzeichen' })} zusammengefasst]`,
		/** Rohe Antworten der Knoten, in einem Satz eingeklappt (u23 D8): die Wendung und der Schalter, der sie öffnet. */
		foldedAttempts: 'keinem der angefragten Knoten ist das gelungen',
		foldedDetail: 'technische Details',
		you: 'Sie'
	},
	nav: {
		skip: 'Zum Inhalt springen',
		home: 'Elume, Startseite',
		main: 'Hauptnavigation',
		inspect: 'Prüfen',
		docs: 'Entwickler',
		account: 'Konto',
		accountOf: 'Konto:',
		theme: (which: 'system' | 'light' | 'dark') =>
			`Erscheinungsbild: ${{ system: 'wie im System', light: 'hell', dark: 'dunkel' }[which]}. Erscheinungsbild ändern`,
		footer: 'Fußzeile',
		principle: 'Erklären, was Sie signieren. Zeigen, was es bewirkt.'
	},
	basis: {
		tag: {
			Verified: 'geprüft',
			Rpc: 'laut Knoten, nicht bewiesen',
			Claim: 'Angabe',
			Simulated: 'simuliert',
			Inference: 'Deutung',
			Inconclusive: 'nicht eindeutig'
		},
		short: {
			Inconclusive: 'unklar'
		},
		meaning: {
			Verified:
				'Hier berechnet oder geprüft, aus der Anfrage selbst oder aus geprüften Daten (ein Hash, eine Dekodierung, eine Kompilierung).',
			Rpc: 'Was ein Knoten über die Chain geantwortet hat. Nicht bewiesen: Ein Knoten kann sich irren oder lügen.',
			Claim:
				'Die Angabe eines Dritten: ein Quellcode-Kanal, ein Register für Beschreibungen, das eigene Event eines Tokens. Ungeprüft übernommen.',
			Simulated:
				'Beobachtet, indem die Anfrage in revm auf dem Zustand eines angegebenen Blocks ausgeführt wurde. Ein Ergebnis unter diesen Bedingungen, kein Versprechen.',
			Inference:
				'Die Deutung von Elume, anhand von Aufbau, Selektor oder Konvention. Ihrer Natur nach ungewiss und als solche ausgewiesen.',
			Inconclusive:
				'Ließ sich hier nicht ermitteln, mit Angabe des Grundes. Nie dasselbe wie „keine“.'
		}
	},
	kind: {
		Transaction: 'Transaktion',
		'Batch of calls (EIP-5792)': 'Aufrufbündel',
		'Typed data (EIP-712)': 'Strukturierte Nachricht',
		'Message (personal_sign)': 'Nachricht',
		'Raw signature (eth_sign)': 'Rohsignatur',
		'ERC-4337 user operation': 'UserOperation',
		'EIP-7702 authorization': 'EIP-7702-Autorisierung'
	} as Record<string, string>,
	chain: (id: string) => `Chain ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `×${p.number(n)}`,
		unlimited: 'Unbegrenzt',
		never: 'Läuft nie ab',
		usable: (when: string) => `verwendbar bis ${when}`,
		until: (when: string) => `bis ${when}`,
		native: 'native Währung',
		fromAccount: 'vom Konto',
		hook: (phase: string): string =>
			phase === 'pre'
				? 'Über einen Hook, vor dem Tausch'
				: phase === 'post'
					? 'Über einen Hook, nach dem Tausch'
					: 'Über einen Hook'
	},
	ticket: {
		notReduced: 'Elume konnte dies nicht auf eine einfache Aktion zurückführen',
		editRequest: 'Anfrage bearbeiten',
		copyAddress: (address: string) => `Adresse ${address} kopieren`
	},
	amount: {
		what: 'Betrag',
		copy: (value: string) => `${value} kopieren`
	},
	identity: {
		KnownProtocol: 'Eine Adresse, die Elume unter diesem Namen führt',
		ContractName: 'Der eigene Name des Smart Contracts, aus seinem verifizierten Quellcode',
		Ens: 'Ein ENS-Name, auf den die Adresse auflöst',
		SelfDeclared: 'Ein selbst gewählter Name: Jeder kann jeden Namen verwenden',
		ExplorerName: 'Der Name, den ein Block-Explorer dafür angibt: seine Angabe, hier nicht geprüft',
		unnamed: 'ohne Namen'
	},
	details: {
		compare: 'Mit Ihrer Wallet vergleichen',
		compareLede:
			'Der Bestätigungsbildschirm der Wallet sollte genau diese Werte anzeigen. Eine Seite kann Elume eine Anfrage zeigen und der Wallet eine andere: Ein abweichender Wert verrät das.',
		compareTechnical:
			'Zeigt die Wallet auch die technischen Felder (eine erweiterte Ansicht wie die erweiterten Details von MetaMask oder „View Raw“ bei Rabby, oder den Bildschirm einer Hardware-Wallet), müssen auch diese übereinstimmen:',
		compareKey: {
			network: 'Netzwerk',
			from: 'Unterzeichner',
			to: 'An',
			value: 'Wert',
			calldata: 'Aufrufdaten',
			selector: 'Funktionsselektor',
			verifying: 'Prüfender Smart Contract',
			domain: 'Domain-Name',
			primaryType: 'Primärtyp',
			separator: 'Domain-Separator',
			messageHash: 'Nachrichten-Hash',
			digest: 'Zu signierender Hash',
			digestPrefixed: 'Hash, falls die Wallet das Nachrichtenpräfix voranstellt',
			digestRaw: 'Hash, falls die Wallet die Bytes unverändert signiert',
			entryPoint: 'EntryPoint',
			nonce: 'Nonce',
			data: 'Signierte Daten',
			callTo: 'An',
			callValue: 'Wert'
		},
		compareCall: (n: number) => `Aufruf ${p.number(n)}`,
		compareUpgrade:
			'Wenn Ihre Wallet ankündigt, Ihr Konto auf ein Smart-Konto umzustellen, führt sie dieses Bündel auf diese Weise aus: als eigene Änderung an Ihrem Konto, nicht als Teil dieser Anfrage.',
		notSet: 'nicht festgelegt'
	},
	report: {
		stale:
			'Die Anfrage oder die Einstellungen haben sich geändert, nachdem dieses Ergebnis erstellt wurde. Zum Aktualisieren erneut prüfen.',
		classification: 'Einordnung',
		classificationPrefix: 'Einordnung: ',
		copyLink: 'Link kopieren',
		linkCopied: 'Link kopiert',
		atBlock: (n: string) => `Simuliert auf dem Stand von Block ${p.number(Number(n))} (historisch)`,
		atTx: (hash: string) =>
			`Simuliert unmittelbar vor der Transaktion ${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash}`,
		atClear: 'Historischen Block entfernen und auf dem neuesten Stand erneut ausführen',
		sections: 'Abschnitte des Berichts',
		part: {
			signing: 'Was Sie signieren',
			sent: 'Was gesendet wurde',
			now: 'Was es jetzt bewirkt',
			later: 'Was es anderen später erlaubt',
			unknown: 'Was unbekannt bleibt',
			evidence: 'Belege'
		},
		nextShare: (n: number) => `Die nächsten ${p.number(n)}:`,
		stillChecking: (sections: string[]) =>
			`Wird noch geprüft: ${sections.join(' · ')}. Die Abschnitte füllen sich, sobald ihre Antworten eintreffen.`,
		factsFromRequest: 'Aus der Anfrage gelesene Fakten',
		whatIsSigned: 'Was signiert wird',
		notComputed: 'Nicht berechnet (siehe unten).',
		descriptorSays: 'Was die ERC-7730-Beschreibung angibt',
		noRendering: 'Keine Darstellung.',
		seeWhy: 'Begründung in den Belegen ansehen',
		inferences: 'Deutungen (ungewiss)',
		effects: 'Wirkungen (was die Anfrage bewirkt)',
		simulation: 'Simulation',
		nowEmpty:
			'Dieser Bericht führt für diese Anfrage keine Wirkung auf und enthält keine Simulation. Das bedeutet nicht, dass sie nichts bewirkt: siehe „Was unbekannt bleibt“.',
		permissions: 'Erteilte Berechtigungen',
		noneInterpreted: 'Keine Berechtigung gedeutet; was sich nicht ermitteln lässt, steht unten.',
		chainShows: 'Was die Chain über diese Signatur zeigt',
		hooks: 'Hooks, die die App-Daten der Order nennen',
		hookBefore: 'Vor dem Tausch:',
		hookAfter: 'Nach dem Tausch:',
		hookLine: (gas: string) => `Gaslimit ${gas}; Aufrufdaten`,
		hookFrom: (dapp: string) => `; von ${dapp}`,
		risks: 'Mögliche Risiken',
		noRisks:
			'In dieser Phase keine gefunden. Das bedeutet nicht, dass von der Anfrage kein Risiko ausgeht.',
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'Bisher ist kein mögliches Risiko aufgeführt.',
				notFinished.length ? `Nicht abgeschlossen: ${notFinished.join('; ')}.` : '',
				notChecked.length ? `Nicht geprüft: ${notChecked.join('; ')}.` : '',
				'Das bedeutet nicht, dass von der Anfrage kein Risiko ausgeht.'
			]
				.filter(Boolean)
				.join(' '),
		unknownLede:
			'Alles, was der Bericht nicht feststellen konnte, aus allen Abschnitten gesammelt. Jeder Eintrag bleibt zusätzlich an seiner Stelle in den Belegen.',
		notFinished: 'Noch nicht abgeschlossen',
		notCheckedHeading: 'Nicht geprüft',
		undetermined: 'Nicht ermittelt, nicht eindeutig oder nicht modelliert',
		nothingUnknown:
			'Kein Abschnitt dieses Berichts markiert etwas als nicht ermittelt oder nicht eindeutig. Das bedeutet nicht, dass alles bekannt ist: Beachten Sie den Prüfumfang.',
		evidenceLede:
			'Jeder Abschnitt des Berichts vollständig, so wie der Kern von Elume ihn erzeugt hat. Jede Aussage oben stammt aus einem davon.',
		expandAll: 'Alle aufklappen',
		collapseAll: 'Alle zuklappen',
		request: 'Die Anfrage',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				p.count(facts, { one: 'Fakt', other: 'Fakten' }),
				risks > 0 ? p.count(risks, { one: 'mögliches Risiko', other: 'mögliche Risiken' }) : '',
				effects > 0 ? p.count(effects, { one: 'Wirkung', other: 'Wirkungen' }) : '',
				p.count(inferences, { one: 'Deutung', other: 'Deutungen' })
			]
				.filter(Boolean)
				.join(' · '),
		showInEvidence: 'In den Belegen zeigen: ',
		notRun: {
			noChainChecked: 'Nicht geprüft: Die Anfrage nennt kein Netzwerk.',
			noChainRendered: 'Nicht dargestellt: Die Anfrage nennt kein Netzwerk.',
			noChainSimulated: 'Nicht simuliert: Die Anfrage nennt kein Netzwerk.',
			noChainRead: 'Nicht gelesen: Die Anfrage nennt kein Netzwerk.',
			skippedSimulation: (why: string) => `Nicht simuliert: ${why}.`,
			skippedChain: (why: string) => `Nicht gelesen: ${why}.`,
			hint: 'Oben eine Chain-ID eingeben und erneut prüfen.',
			hintEmbed: 'Übergeben Sie mit der Anfrage eine Chain-ID.'
		},
		panel: {
			signature: 'Was diese Signatur erlaubt',
			simulation: 'Simulation',
			chain: 'Von der Chain gelesen',
			appData: 'Die App-Daten der Order',
			readable: (title: string) => `ERC-7730 · ${title}`
		}
	},
	findings: {
		risks: 'Mögliche Risiken',
		noRisks:
			'In dieser Phase keine gefunden. Das bedeutet nicht, dass von der Anfrage kein Risiko ausgeht.',
		effects: 'Wirkungen (was die Anfrage bewirkt)',
		inferences: 'Deutungen (ungewiss)',
		factsContract: 'Für diesen Smart Contract festgestellte Fakten',
		factsDescriptor: 'Fakten zur Beschreibung',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				p.count(facts, { one: 'Fakt', other: 'Fakten' }),
				risks > 0 ? p.count(risks, { one: 'mögliches Risiko', other: 'mögliche Risiken' }) : '',
				inferences > 0 ? p.count(inferences, { one: 'Deutung', other: 'Deutungen' }) : ''
			].filter(Boolean),
		notCheckedContract:
			'Nicht geprüft: Die Anfrage nennt kein Netzwerk. Oben eine Chain-ID eingeben und erneut prüfen.',
		notRenderedReadable:
			'Nicht dargestellt: Die Anfrage nennt kein Netzwerk. Oben eine Chain-ID eingeben und erneut prüfen.',
		readableMeta: (intent: string) => `„${intent}“ · Angabe der Beschreibung`,
		noRendering: 'Keine Darstellung'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'Was signiert wird',
				grants > 0 ? p.count(grants, { one: 'Berechtigung', other: 'Berechtigungen' }) : '',
				chain ? 'von der Chain gelesen' : '',
				appData ? 'die App-Daten der Order' : '',
				unknowns ? 'was sich nicht ermitteln lässt' : ''
			].filter(Boolean),
		signed: 'Was signiert wird',
		notComputed: 'Nicht berechnet (siehe unten).',
		grants: 'Erteilte Berechtigungen',
		noneInterpreted: 'Keine Berechtigung gedeutet; was sich nicht ermitteln lässt, steht unten.',
		risks: 'Mögliche Risiken (aus der Nachricht gelesen)',
		noRisks:
			'In der Nachricht keine gefunden. Das bedeutet nicht, dass vom Signieren kein Risiko ausgeht.',
		chain: 'Von der Chain gelesen (nicht bewiesen)',
		notRead: (why: string) => `Nicht gelesen: ${why}.`,
		chainFindings: 'Was die Chain über diese Signatur zeigt',
		nothingStops: 'Nichts, was ihre Verwendung verhindert.',
		appData: 'Die App-Daten der Order (was ihr signierter appData-Hash bezeichnet)',
		askedOutside: 'Extern abgefragt',
		before: 'Vor dem Tausch',
		after: 'Nach dem Tausch',
		appRisks: 'Mögliche Risiken (aus den App-Daten gelesen)',
		undetermined: 'Nicht ermittelt',
		effects: 'Wirkungen des bestätigten Aufrufs (was er bewirkt, nicht als Risiko aufgeführt)',
		unknowns: 'Was sich hier nicht ermitteln lässt',
		nothingListed: 'Nichts aufgeführt.'
	},
	simulation: {
		notSimulated: 'Nicht simuliert',
		notSimulatedNoChain: 'Nicht simuliert: kein Netzwerk',
		skipped: (why: string) => `Nicht simuliert: ${why}.`,
		noChain:
			'Nicht simuliert: Die Anfrage nennt kein Netzwerk. Oben eine Chain-ID eingeben und erneut prüfen.',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'Ablauf',
				p.count(observed, { one: 'Kontostandsänderung', other: 'Kontostandsänderungen' }),
				p.count(movements, { one: 'Token-Event', other: 'Token-Events' }),
				storage > 0
					? p.count(storage, { one: 'Speicheränderung', other: 'Speicheränderungen' })
					: '',
				created > 0
					? p.count(created, {
							one: 'erstellter Smart Contract',
							other: 'erstellte Smart Contracts'
						})
					: ''
			]
				.filter(Boolean)
				.join(' · '),
		howItRan: 'Ablauf',
		problems: 'Beobachtete Probleme',
		noProblems: 'In dieser Simulation keine beobachtet.',
		observed: 'Änderungen der Kontostände (im simulierten Zustand beobachtet)',
		noObserved: 'Keine Änderungen der Kontostände beobachtet.',
		movements: 'Token-Bewegungen (wie die Events der Token sie melden)',
		noMovements: 'Keine Standard-Token-Events.',
		storage: 'Speicheränderungen (im simulierten Zustand)',
		created: 'Erstellte Smart Contracts (wie die Simulation sie ausgeführt hat)',
		heuristics: 'Heuristiken (Muster, die einen Blick wert sind, keine Befunde)',
		noHeuristics:
			'Kein Muster hat gepasst. Das bedeutet nicht, dass von der Anfrage kein Risiko ausgeht.',
		unsupported: 'Nicht simuliert oder nur näherungsweise',
		noUnsupported: 'Nichts über die unten genannten Grenzen hinaus.',
		inferences: 'Annahmen, und was eine Simulation nicht versprechen kann',
		col: {
			account: 'Konto',
			asset: 'Vermögenswert',
			change: 'Änderung',
			readFrom: 'Gelesen aus',
			event: 'Event',
			from: 'Von',
			to: 'An',
			amount: 'Betrag',
			slot: 'Slot',
			before: 'Vorher',
			after: 'Nachher',
			holds: 'Inhalt',
			address: 'Adresse',
			how: 'Wie',
			result: 'Ergebnis'
		},
		you: '(Sie)',
		notKnown: 'nicht bekannt',
		notDerived: 'nicht abgeleitet',
		token: 'Token',
		from: 'von',
		to: 'an',
		more: 'Speicheränderungen und erstellte Smart Contracts, in den Belegen der Simulation'
	},
	args: {
		standing: {
			Reproduced: {
				label: 'Argumente, dekodiert mit der reproduzierten ABI',
				note: 'Die Bytes, wie die eigenen Typen des Smart Contracts sie lesen. Was der Aufruf bewirkt, bestimmt sein Code.'
			},
			Channel: {
				label: 'Argumente, dekodiert mit der ABI des Quellcode-Kanals (nicht reproduziert)',
				note: 'Typen und Namen sind die Angabe des Kanals.'
			},
			Database: {
				label: 'Argumente, falls die Funktion der Funktionssignatur aus der Datenbank entspricht',
				note: 'Von 4byte, ohne Namen: Der Selektor kann zu einer anderen Signatur gehören.'
			},
			ListedCode: {
				label:
					'Argumente, dekodiert mit der Schnittstelle des Protokolls, das Elume unter dieser Adresse führt',
				note: 'Der Code hier ist der für dieses Protokoll hinterlegte, daher gilt seine Schnittstelle.'
			}
		},
		none: 'Keine Argumente.',
		name: 'Name',
		type: 'Typ',
		value: 'Wert'
	},
	rendering: {
		standing: {
			Attested: {
				label: 'Angabe der Beschreibung, attestiert von einem Auditor, dem Sie vertrauen',
				note: 'Die Attestierung bezieht sich auf die Beschreibung, nicht auf diese Anfrage oder ihr Ergebnis.'
			},
			Unattested: {
				label:
					'Vorschau: Angabe der Beschreibung, nicht attestiert von einem Auditor, dem Sie vertrauen',
				note: 'Jeder kann eine Beschreibung im Register einreichen. Lesen Sie sie als Angabe.'
			},
			Template: {
				label: 'Deutung: die ERC-20-Vorlage von Elume, gewählt anhand des Funktionsselektors',
				note: 'Es wurde nicht bestätigt, dass sich der Smart Contract wie ein Standard-Token verhält.'
			}
		}
	},
	form: {
		request:
			'Eine Transaktion, eine Signaturanfrage oder eine EIP-7702-Autorisierung, aus einer Wallet kopiert',
		placeholder:
			'Einfügen, was Ihre Wallet zum Signieren vorlegt (eine Transaktion, eine Signaturanfrage, eine EIP-7702-Autorisierung), oder einen Transaktions-Hash bzw. einen Explorer-Link',
		local:
			'Keine Verbindung zur Wallet, keine Schlüssel. „Prüfen“ sendet die Adressen und den Aufruf der Anfrage an die aufgeführten Dienste',
		examplesLink: 'Beispiele ansehen →',
		guide: {
			ask: 'Wie kopiere ich die Anfrage aus meiner Wallet?',
			sent: 'Schon gesendet? Fügen Sie den Transaktions-Hash ein oder den Link zu ihrer Seite in einem Block-Explorer (Etherscan, Blockscout, OKLink …): Elume liest sie von der Chain und erklärt sie auf dem Stand unmittelbar vor ihrer Aufnahme in einen Block oder so, als würde sie jetzt gesendet.',
			hide: 'Ausblenden',
			pick: 'Ihre Wallet',
			transaction: 'Eine Transaktion',
			signature: 'Eine Signatur',
			missing: 'Nicht in der Kopie:',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'Klicken Sie oben rechts auf das Schieberegler-Symbol („Erweiterte Details anzeigen“); die Einstellung bleibt für spätere Bestätigungen aktiv.',
						'Scrollen Sie zum Abschnitt „Daten“.',
						'Klicken Sie in der Zeile „Daten“ auf das Kopiersymbol: Es kopiert die vollständigen Aufrufdaten (einen Aufruf, den MetaMask nicht dekodieren kann, zeigt MetaMask unter „Hexadezimal“ an). Fügen Sie sie hier ein.',
						'Die Zieladresse: Klicken Sie unter „Interaktion mit“ auf die Adresse, dann auf „Adresse in die Zwischenablage kopieren“.'
					],
					sig: [
						'Klicken Sie in der Zeile „Nachricht“ auf das Kopiersymbol (es ist auch bei eingeklappter Zeile sichtbar).',
						'Strukturierte Nachricht: Kopiert wird das ganze EIP-712-Objekt (domain, types, primaryType, message). Fügen Sie es hier ein.',
						'Einfache Nachricht (personal_sign): Kopiert wird der dekodierte Text, unsichtbare Zeichen als \\uXXXX geschrieben, also nicht immer exakt dieselben Bytes. Bei einer „Anmeldeanfrage“ werden die ausgelesenen Felder (JSON) kopiert, nicht der ursprüngliche Text.'
					],
					missing:
						'Bei einer Transaktion enthält die Kopie nur die Aufrufdaten. Zieladresse und Netzwerk fehlen: Elume fragt nach der Adresse (Schritt 4 kopiert sie), dann nach dem Netzwerk. Auch der mitgesendete Betrag in der nativen Währung fehlt, und hier gibt es kein Feld dafür: Lesen Sie ihn in der Wallet ab. Eine gebündelte Transaktion (EIP-7702) hat keine „Daten“ auf oberster Ebene: Jeder Aufruf hat eigene.'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: [
						'Tippen Sie auf die Zeile „Erweiterte Details“.',
						'Tippen Sie im Fenster „Erweiterte Details“ in der Zeile „Daten“ auf das Kopiersymbol. Fügen Sie die Daten hier ein.'
					],
					sig: [
						'Tippen Sie auf die Zeile „Nachricht“.',
						'Tippen Sie oben im Fenster „Nachricht“ auf das Kopiersymbol: Eine strukturierte Nachricht wird so kopiert, wie die Website sie gesendet hat. Fügen Sie sie hier ein.'
					],
					missing:
						'Bei einer Transaktion enthält die Kopie nur die Aufrufdaten: Elume fragt nach der Zieladresse und dem Netzwerk; der mitgesendete Betrag in der nativen Währung fehlt, und hier gibt es kein Feld dafür. Eine EIP-7702-Transaktion hat keine Zeile „Daten“; bei einem Bündel zeigt jeder Aufruf seine eigenen „Daten“.'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'Klicken Sie oben rechts auf der Aktionskarte auf „Rohdaten anzeigen >“.',
						'Der Reiter DATA ist die ganze Transaktion (chainId, from, to, value, data sowie die von Rabby gesetzte Nonce und das Gas); HEX enthält nur die Aufrufdaten.',
						'Im Pop-up gibt es keine Kopierschaltfläche: Markieren Sie den Text unter DATA, kopieren Sie ihn und fügen Sie ihn hier ein.'
					],
					sig: [
						'Strukturierte Nachricht: Klicken Sie auf das Kopiersymbol neben der Überschrift „Typed-Daten signieren“; es kopiert exakt das, was die Website gesendet hat.',
						'Text: Das Kopiersymbol neben „Text signieren“ kopiert den dekodierten Text; „Rohdaten anzeigen >“ → DATA zeigt den unveränderten Parameter (meist hexadezimal).',
						'Fügen Sie ihn hier ein.'
					],
					missing:
						'DATA lässt nichts weg (Nonce und Gas sind die von Rabby gesetzten). HEX allein sind die Aufrufdaten: Elume fragt dann nach der Zieladresse und dem Netzwerk, und der Betrag ist nicht enthalten.'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: [
						'Tippen Sie auf „Rohdaten anzeigen“.',
						'Tippen Sie bei DATA auf das Kopiersymbol (die ganze Transaktion; HEX enthält nur die Aufrufdaten) und fügen Sie sie hier ein.'
					],
					sig: [
						'Die Anfrage ist mit „Typed-Daten signieren“ oder „Text signieren“ überschrieben.',
						'Tippen Sie auf „Rohdaten anzeigen“, dann bei DATA auf das Kopiersymbol, und fügen Sie es hier ein.'
					],
					missing:
						'DATA lässt nichts weg (Nonce und Gas sind die von Rabby gesetzten). HEX allein sind die Aufrufdaten: Elume fragt dann nach der Zieladresse und dem Netzwerk, und der Betrag ist nicht enthalten.'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'Öffnen Sie die Transaktion in der Warteschlange (oder unter „Review details“) und klappen Sie „Transaction details“ auf.',
						'Der Reiter „JSON“ enthält die SafeTx-Felder mit einer Kopierschaltfläche: Kopieren Sie sie und fügen Sie sie hier ein.',
						'Der Reiter „Data“ listet To, Value, Data (mit Kopierschaltfläche), Operation („0 (call)“ / „1 (delegate call)“) und Nonce.',
						'Der Reiter „Hashes“ enthält „Domain hash“, „Message hash“ und „safeTxHash“, jeweils kopierbar: Vergleichen Sie sie in Schritt ⑤.'
					],
					sig: [
						'Eine Off-Chain-Nachricht: die Kopierschaltfläche neben „Message:“. Fügen Sie sie hier ein.',
						'„SafeMessage details“ zeigt „SafeMessage hash“, „Domain hash“ und „Message hash“: Vergleichen Sie sie in Schritt ⑤.'
					],
					missing:
						'Das JSON enthält nur die SafeTx-Felder: Die Adresse des Safe und das Netzwerk fehlen.'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'Öffnen Sie den Reiter „Data“ (unter „Overview / Details / Data“).',
						'Klicken Sie auf „Copy“: Das kopiert die Aufrufdaten. Fügen Sie sie hier ein.'
					],
					sig: [
						'Erweiterung: Klicken Sie unter „Overview“ auf die Kopierschaltfläche.',
						'Mobil: Die Karte „Message“ hat „Copy“. Fügen Sie es hier ein.'
					],
					missing:
						'Bei einer Transaktion enthält die Kopie nur die Aufrufdaten: Elume fragt nach der Zieladresse und dem Netzwerk; der mitgesendete Betrag in der nativen Währung fehlt, und hier gibt es kein Feld dafür. Rainbow Mobile zeigt bei Transaktionen keine rohen Aufrufdaten.'
				}
			},
			other: {
				name: 'Eine andere Wallet',
				says: [
					'Diese Anleitung deckt nur die Wallets oben ab, deren Kopierfunktion in ihrem eigenen Code geprüft wurde. Bietet Ihre Wallet keine Möglichkeit, eine Anfrage zu kopieren, kann Elume sie nicht lesen, bevor Sie signieren.',
					'Was trotzdem geht: Sobald eine Transaktion gesendet ist, fügen Sie hier ihren Hash oder ihre Seite in einem Block-Explorer ein.',
					'Fügen Sie niemals Code in die Konsole Ihres Browsers ein, weil eine Website oder eine Person Sie dazu auffordert: So beginnen viele Diebstähle aus Wallets.'
				],
				docs: 'Für Entwickler: eine Anfrage auf dem eigenen Rechner mitschneiden'
			}
		},
		advanced: 'Erweiterte Einstellungen',
		set: {
			chain: (id: string) => `Chain ${id}`,
			at: 'Zustand zu einem festgelegten Zeitpunkt',
			rpc: 'Ihr RPC',
			trust: 'Quellcode-Kanälen vertrauen',
			auditors: 'Auditoren, denen Sie vertrauen',
			appData: 'App-Daten der Order'
		},
		contractChecks: 'Prüfungen der Smart Contracts',
		at: 'Zustand an einem Block oder unmittelbar vor einer Transaktion (optional; leer: der neueste)',
		atPlaceholder: 'latest, eine Blocknummer oder ein Transaktions-Hash',
		atByMoment:
			'Nicht verwendet für eine per Hash eingegebene Transaktion: Den Zustand legt der Zeitpunkt fest, der über dem Bericht steht.',
		rpc: 'Ihr RPC für das Netzwerk der Anfrage (optional)',
		verify: 'Quellcode verifizieren',
		verifyBrowser: 'durch Kompilieren in diesem Browser',
		verifyTrust: 'nein: der Verifizierung durch Sourcify oder Blockscout vertrauen',
		descriptors: 'ERC-7730-Beschreibungen',
		auditors: 'Auditoren, denen Sie vertrauen (Adressen, optional; ERC-8176)',
		auditorsHint:
			'Standardmäßig wird keinem Auditor vertraut. Ohne Auditor wird jede Beschreibung als Vorschau angezeigt.',
		appDataLegend: 'Die App-Daten einer CoW-Order (das Dokument, das sie mitführt)',
		appData:
			'Das App-Daten-Dokument, falls die Seite, die die Signatur anfordert, es anzeigt (optional)',
		appDataHint:
			'Wird nur verwendet, wenn sein keccak256-Hash dem signierten appData-Hash der Order entspricht. Andernfalls wird nur dieser Hash an die API von CoW gesendet, und deren Antwort wird nur verwendet, wenn sie denselben Hash ergibt.',
		inspect: 'Prüfen',
		clear: 'Leeren'
	},
	inspect: {
		title: 'Eine Signaturanfrage prüfen',
		metaTitle: 'Eine Signaturanfrage prüfen · Elume',
		badLink:
			'Die Anfrage in diesem Link ließ sich nicht lesen: Der Teil nach #r= ist beschädigt oder abgeschnitten. Fügen Sie stattdessen die Anfrage selbst ein.',
		description:
			'Fügen Sie eine Signaturanfrage ein und sehen Sie, was sie bewirkt, was sie anderen erlaubt und was unbekannt bleibt – jede Aussage mit dem Hinweis, woher sie stammt.'
	},
	privacy: {
		metaTitle: 'Wohin Ihre Daten gehen · Elume',
		title: 'Wohin Ihre Daten gehen',
		description:
			'Was in Ihrem Browser bleibt, wenn Sie eine Anfrage prüfen, und jeder Dienst, den die Seite oder der Server kontaktiert – mit genau dem, was gesendet wird.',
		lede: 'Elume verbindet sich nie mit Ihrer Wallet und braucht nie Ihre Schlüssel. Was Sie einfügen, bleibt auf dieser Seite, bis Sie auf „Prüfen“ klicken; dann wird gesendet, was darin genannt ist, um die Chain, die Smart Contracts und die Listen zu lesen. Wer was erhält:',
		summary: (data: string) => [
			'Vor „Prüfen“: die Seitenstatistik von Elume (tj.appsdata.org) – ein Seitenaufruf für jede Seite, die Sie öffnen (Adresse ohne den Teil nach #, Titel, Referrer, Sprache, Bildschirmgröße), nie das, was Sie einfügen. Schalter unten.',
			'Bei „Prüfen“: das Relay von Elume (diese Website, die an Alchemy weiterleitet) – die Abfragen auf der Chain für die beteiligten Adressen und die ganze Transaktion (from, to, value, Calldata) für die Simulation; bei einem Transaktions-Hash der Hash.',
			'Bei „Prüfen“: Sourcify und Blockscout – die beteiligten Adressen (Quellcode der Smart Contracts, Namen, Adressprofile); GoPlus – höchstens vier Adressen, die der Bericht nennt, solange sein Schalter an ist.',
			`Bei „Prüfen“: ${data} – die Chain-ID und die Token-Adressen (Namen, Logos); die Listen, die Sie eingeschaltet lassen (GitHub, Uniswap), werden vollständig geladen, höchstens einmal am Tag, ohne etwas aus der Anfrage.`,
			'Nur auf Ihren Wunsch: die KI-Erklärung (openrouter.ai, über den Server von Elume) und die Anmeldung (sub3.dev). Die vollständige Liste der Hosts steht am Ende dieser Seite.'
		],
		analytics:
			'Die Statistik (Rybbit, unter `tj.appsdata.org`) wird nur auf elume.dev geladen, nie in `/embed`, und ist so eingestellt, dass sie nur Seitenaufrufe zählt: Elume prüft diese Einstellung vor dem Laden und lädt sie andernfalls nicht. Die Sitzungsaufzeichnung ist im Skript-Tag ausgeschaltet und durch die Content Security Policy der Seite blockiert. Das Skript speichert in diesem Browser eine zufällige Besucher-ID (localStorage `rybbit-visitor-id`). Sendet Ihr Browser Global Privacy Control oder Do Not Track, wird nichts geladen; um der Statistik in diesem Browser sonst zu widersprechen, schalten Sie den Schalter unten aus.',
		countViews: 'Meine Seitenaufrufe in der Statistik von Elume zählen (dieser Browser)',
		countViewsOff: 'Aus: Dieser Browser sendet ab jetzt keine Seitenaufrufe mehr.',
		staysTitle: 'Was im Browser bleibt',
		stays: [
			'Der Bericht wird in diesem Browser erstellt. Was Sie einfügen, bleibt nur in diesem Tab gespeichert (es übersteht ein Neuladen, nicht das Schließen des Tabs).',
			'Ein Link zu einem Bericht (`/inspect#r=…`) enthält die Anfrage nach dem `#`: Diesen Teil senden Browser nie an einen Server.',
			'Elume braucht nie Ihren privaten Schlüssel oder Ihre Wiederherstellungsphrase, und beim Prüfen wird Ihre Wallet um nichts gebeten. Für die (optionale) Anmeldung signieren Sie eine Nachricht.',
			'Dieser Browser speichert Ihre Zeitzone in einem Cookie (`elume.tz`, nur ihr Name, etwa `Europe/Berlin`), der mit jedem Seitenaufruf gesendet wird, damit die Zeiten, die der Server schreibt, in Ihrer Zeitzone stehen. Eine gewählte Sprache wird in localStorage (`elume.lang`) gespeichert, nur damit die Website keine andere mehr anbietet.'
		],
		rpcTitle: 'Lesen der Chain',
		rpc: 'Um die Chain zu lesen, sendet die Seite den Aufruf (Absender, Empfänger, Wert, Aufrufdaten) an einen RPC-Knoten: standardmäßig an das Relay von Elume; haben Sie unter „Erweiterte Einstellungen“ einen eigenen festgelegt, wird zuerst dieser gefragt, und schlägt er fehl, dann das Relay von Elume und danach öffentliche Knoten.',
		ownRpc: 'Zuerst Ihren eigenen RPC-Knoten fragen',
		listsTitle: 'Adresslisten und GoPlus',
		listsLede:
			'Diese Schalter gelten für jede Prüfung in diesem Browser und werden darin gespeichert (localStorage). Eine Liste wird vollständig abgerufen, höchstens einmal am Tag: Der Host der Liste sieht Ihre IP-Adresse, aber nichts über die Anfrage; eine ausgeschaltete Liste wird nicht abgerufen, und der Bericht gleicht keine Adressen mit ihr ab.',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: 'Token-Liste von Uniswap Labs: benennt Token (Symbol, Dezimalstellen). Von tokens.uniswap.org.'
			},
			'safe-deployments': {
				name: 'Safe-Deployments',
				what: 'Positivliste von Safe: die Adressen der eigenen Smart Contracts von Safe. Von GitHub.'
			},
			'uniswap-deployments': {
				name: 'Uniswap-Deployments',
				what: 'Positivliste von Uniswap Labs: die Smart Contracts von Uniswap in jedem Netzwerk. Von GitHub; die Chain-ID steht im abgerufenen Dateinamen.'
			},
			ofac: {
				name: 'OFAC-Sanktionen',
				what: 'Sperrliste von 0xB10C: sanktionierte Adressen, jede Nacht aus der Liste des US-Finanzministeriums erzeugt. Von GitHub.'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: 'Sperrliste von ScamSniffer: gemeldete Adressen; die Datei hat sich seit Februar 2024 nicht geändert. Von GitHub.'
			}
		} as Record<string, { name: string; what: string }>,
		goplus: {
			name: 'GoPlus-Adressprüfung',
			what: 'Ein nicht quelloffener Dienst, der ohne API-Schlüssel antwortet; seine Antwort wird als Angabe von GoPlus angezeigt. Standardmäßig eingeschaltet.',
			sent: 'Solange die GoPlus-Adressprüfung eingeschaltet ist, wird jede Adresse, für die ein Profil erstellt wird, mit der Chain-ID an GoPlus unter api.gopluslabs.io gesendet: die Adressen, die die Zusammenfassung des Berichts nennt, und die Zone einer eingeschränkten Seaport-Order, höchstens vier pro Prüfung; nie das eigene Konto des Unterzeichners und nie die Adresse, die einen Smart Contract bereitgestellt hat.'
		},
		tokenList: {
			label: 'Ihre eigene Token-Liste',
			hint: 'Eine https-URL zu einer Liste im Format Uniswap Token Lists. Ihr Browser ruft sie höchstens einmal am Tag ab; ihr Host sieht Ihre IP-Adresse, nichts über die Anfrage.',
			invalid: 'Nicht gespeichert: Die URL muss mit https:// beginnen und einen Host nennen.',
			save: 'Speichern',
			remove: 'Entfernen'
		},
		profiles:
			'Für Adressprofile gibt es keinen Schalter: Jede Adresse, für die ein Profil erstellt wird, geht an die Blockscout-Instanz des Netzwerks, jeder Smart Contract, für den ein Profil erstellt wird, an Sourcify (siehe Tabelle unten).',
		saved: 'Gespeichert. Gilt ab der nächsten Prüfung.',
		hostsTitle: 'Jeder Dienst, den die Website oder eine Prüfung kontaktieren kann',
		hosts:
			'Dieselbe Liste, die der Server unter `/api/v1/config` veröffentlicht: einmal im Code hinterlegt und gegen die Hosts getestet, die die Engine tatsächlich kontaktiert.',
		cols: {
			host: 'Host',
			use: 'Wofür',
			sends: 'Was gesendet wird',
			when: 'Wann und von wo'
		},
		side: {
			browser: 'Ihr Browser',
			server: 'der Server von Elume',
			both: 'Ihr Browser oder der Server von Elume'
		} as Record<string, string>,
		aiTitle: '„In einfachen Worten erklären“',
		ai: (provider: string, writer: string, verifier: string) =>
			`„In einfachen Worten erklären“ sendet den Bericht, der Ihre Adresse und die Aufrufdaten enthält, an den Server von Elume. Dieser leitet ihn über ${provider} an zwei Modelle weiter: an das Modell, das die Erklärung schreibt (${writer}), und an das Modell, das sie prüft (${verifier}).`,
		aiOff: 'Dieser Server bietet keine Erklärungen in einfachen Worten an.',
		aiUnknown:
			'Die Einstellungen des Servers ließen sich nicht abrufen; daher kann diese Seite nicht angeben, welche Modelle „In einfachen Worten erklären“ verwendet.',
		aiCache:
			'Geprüfte Zeilen einer Erklärung werden auf dem Server bis zu 7 Tage zwischengespeichert, unter einem Hash der Belege, ohne Bezug zu einem Konto.',
		csp: 'Die Content Security Policy der Seite schränkt Verbindungen zu diesen Hosts nicht ein: Hier steht, was die Seite tut, nicht, was ihr technisch verwehrt ist.'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: 'Unbegrenzte Token-Genehmigung',
				blurb:
					'Die USDC-Genehmigung, die während der Übernahme des Curve-Frontends (August 2022) signiert wurde, simuliert auf dem aktuellen Zustand der Chain.'
			},
			'permit2-approve': {
				title: 'Permit2-Genehmigung für eine unbekannte Adresse',
				blurb:
					'Permit2.approve für USDC: der größtmögliche Betrag, ohne Ablaufdatum, für eine Testadresse.'
			},
			'uniswapx-order': {
				title: 'UniswapX-Order',
				blurb: 'Eine echte V2-Dutch-Order, über Permit2 signiert und im Mainnet ausgeführt.'
			},
			'cow-hooks': {
				title: 'CoW-Order mit Hooks',
				blurb:
					'Eine echte Order von CoW Protocol, deren App-Daten Hooks nennen; das Dokument wird über seinen Hash abgerufen.'
			},
			eip7702: {
				title: 'EIP-7702-Delegierung',
				blurb:
					'Ein Konto delegiert seinen Code an einen Smart Contract mit 29 Byte Code, simuliert an der ursprünglichen Position der Transaktion im Block.'
			},
			userop: {
				title: 'ERC-4337-UserOperation',
				blurb:
					'Ein Smart-Konto sendet USDC mit einer Signatur, die das Konto selbst nicht akzeptiert.'
			},
			'safe-multisend': {
				title: 'Safe-Transaktion',
				blurb:
					'Ein echtes Bündel aus Safe{Wallet} (MultiSend), so wie ein Inhaber es signiert, rekonstruiert aus seiner Ausführung im Mainnet.'
			},
			'personal-sign': {
				title: 'Mit Ethereum anmelden (SIWE)',
				blurb: 'Eine Anmeldenachricht per personal_sign (Format EIP-4361).'
			}
		}
	},
	landing: {
		metaTitle: 'Elume · Verstehen, was Sie signieren',
		description:
			'Elume erklärt Signaturanfragen auf Ethereum mit Aussagen, die ihre Belegart nennen: was Sie signieren, was es anderen erlaubt und was unbekannt bleibt. Elume sagt Ihnen nie, ob Sie signieren sollen.',
		title: 'Verstehen, was Sie signieren.'
	},
	ai: {
		auto: 'Automatisch erklären',
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? 'Automatisch erklärt' : 'Die KI-Erklärung wurde automatisch gestartet'}${billed && n ? `; sie verbraucht ${pts(n)}, aber nur, wenn eine Erklärung zustande kommt` : ''}`,
		askEachTime: 'Stattdessen jedes Mal fragen',
		dismiss: 'Weiter automatisch erklären (diesen Hinweis ausblenden)',
		no: 'Nein',
		gate: {
			line: (n: number | null) =>
				n
					? `KI-Erklärung erfordert eine Anmeldung · ${pts(n)} pro Anfrage`
					: 'KI-Erklärung erfordert eine Anmeldung',
			go: 'Anmelden und erklären',
			details: 'Details',
			points: [
				'Sie signieren auf sub3.dev mit Ihrer Wallet eine Anmeldenachricht; das kostet nichts',
				'Dieser Bericht (mit Ihrer Adresse) wird an Elume und die KI-Modelle gesendet',
				'Alles andere im Browser ist kostenlos, ohne Anmeldung'
			],
			privacy: 'Wohin Ihre Daten gehen'
		},
		costTag: (n: number) => pts(n),
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) =>
			`Was gesendet wird: dieser Bericht, der Ihre Adresse und die Aufrufdaten enthält (nie Ihre Schlüssel). Er geht an den Server von Elume, der ihn ${ai?.provider ? `über ${ai.provider} ` : ''}an zwei Modelle weiterleitet: an das Modell, das die Erklärung schreibt${ai?.writer ? ` (${ai.writer})` : ''}, und an das Modell, das sie prüft${ai?.verifier ? ` (${ai.verifier})` : ''}.`,
		sendGo: 'Senden und erklären',
		signin: {
			what: 'Die Anmeldung läuft über sub3.dev, den Anmelde- und Bezahldienst, den Elume nutzt: Ihre Wallet zeigt eine Anmeldenachricht zum Signieren an (eine Signatur, die Sie vorher hier einfügen und prüfen können). Die Anmeldung kostet nichts.',
			window:
				'Die Schaltfläche öffnet ein neues Fenster auf sub3.dev. Nach der Anmeldung kehren Sie hierher zurück, und die Erklärung beginnt.',
			cost: (n: number) =>
				`Eine KI-Erklärung einer Anfrage verbraucht ${pts(n)} (ein Abo gibt Ihnen Punkte); kommt keine zustande, wird nichts verbraucht.`,
			free: 'Prüfen im Browser ist kostenlos und braucht keine Anmeldung.',
			go: 'Mit sub3 anmelden und erklären',
			back: 'Mit sub3 angemeldet: Die Erklärung beginnt.'
		},
		cancel: 'Abbrechen',
		waiting: 'Der Bericht wird noch erstellt …',
		noPoints:
			'Keine Punkte mehr. Kaufen Sie ein Punktepaket oder warten Sie auf den nächsten Abrechnungszeitraum Ihres Abos.',
		noPlan: (frozen: number) =>
			`Kein aktives Abo: Punkte lassen sich nur mit einem aktiven Abo verwenden; schließen Sie also zuerst eines ab.${frozen > 0 ? ` ${p.form(frozen, { one: `Ihr verbleibender Punkt wird`, other: `Ihre ${pts(frozen)} werden` })} dann wieder verwendbar.` : ''}`,
		subscribe: (price: string) => `Abo abschließen · ${price} pro Monat`,
		buy: (price: string) => `Punktepaket kaufen · ${price}`,
		yourAccount: 'Ihr Konto',
		tooMany: (seconds?: number) =>
			seconds
				? `Zu viele Anfragen. Versuchen Sie es in ${p.number(seconds)}\u00a0s erneut.`
				: 'Zu viele Anfragen. Versuchen Sie es gleich noch einmal.',
		notConfigured: 'KI-Erklärungen sind auf diesem Server derzeit nicht verfügbar.',
		noAnswer: 'Keine Antwort vom Server von Elume. Prüfen Sie die Verbindung.',
		retry: 'Erneut versuchen',
		ownWording: 'Wortlaut des Berichts',
		recorded: 'Diese KI-Erklärung wurde zusammen mit dem Beispiel aufgezeichnet',
		cost: (n: number) =>
			`Eine Erklärung einer Anfrage verbraucht ${pts(n)}; kommt keine zustande, wird nichts verbraucht. Wer dieselbe Anfrage innerhalb eines Tages noch einmal ansieht, bekommt das letzte Ergebnis, ohne dass ein Punkt verbraucht wird.`,
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? 'Diese Anfrage wurde in den letzten 24 Stunden bereits gezählt: kein Punkt verbraucht.'
				: c.kind === 'plan' || c.kind === 'pack'
					? `${pts(c.points)} ${c.kind === 'plan' ? 'aus Ihrem Abo' : 'aus einem Punktepaket'} verbraucht${typeof c.left === 'number' ? `; ${pts(c.left)} übrig` : ''}.`
					: ''
	},
	sandbox: {
		badge: 'Sandbox – Testgeld',
		hint: 'Die Abrechnung läuft über die Sandbox von sub3: Test-USDC auf Arc Testnet'
	},
	account: {
		metaTitle: 'Konto · Elume',
		title: 'Konto',
		lede: 'Prüfen im Browser ist kostenlos und braucht kein Konto: das Einfügen einer Anfrage, der vollständige Bericht, die Simulation, die Belege, Deep Links und die Einbettung. Ein Konto brauchen Sie nur für die KI-Erklärung und für die HTTP-API.',
		yours: 'Ihr Konto',
		unavailableTitle: 'Hier nicht verfügbar',
		unavailable:
			'Auf diesem Server sind keine Konten eingerichtet. Zum Prüfen brauchen Sie keines:',
		inspectLink: 'eine Anfrage prüfen',
		offTitle: 'Die Abrechnung ist auf diesem Server ausgeschaltet',
		off: 'Eine lokale Entwicklungsumgebung: API und Erklärungen sind offen, unter einer festen Entwicklungsidentität.',
		signInTitle: 'Anmelden',
		signInText:
			'sub3 ist der Anmelde- und Bezahldienst, den Elume nutzt. Die Anmeldung dort ist selbst eine Signatur: Ihre Wallet zeigt eine Anmeldenachricht an, die Sie vorher hier einfügen und prüfen können. Keine Transaktion, keine Kosten, und Elume sieht nie einen Schlüssel. Die Sitzung bleibt bis zu sieben Tage in diesem Browser gespeichert.',
		signIn: 'Mit sub3 anmelden',
		freeNote:
			'Prüfen im Browser ist kostenlos und ohne Anmeldung möglich; eine KI-Erklärung und Prüfungen über die API kosten Punkte.',
		signedIn: 'Angemeldet',
		confirming: 'Die Adresse wird mit dem Server abgeglichen …',
		validUntil: (when: number) => `Sitzung gültig bis ${d.time(when)}.`,
		refresh: 'Aktualisieren',
		signOut: 'Abmelden',
		plan: 'Abo und Punkte',
		activeUntil: (end: number) => `aktiv bis ${d.day(end)}`,
		ended: (end: number) => `beendet am ${d.day(end)}`,
		noPlan: 'Kein Abo.',
		balance: (n: number) => `${pts(n)} übrig`,
		planPart: (n: number, end: number | null) =>
			p.form(n, {
				one: `Davon ist ${pts(n)} ein Abo-Punkt dieses Abrechnungszeitraums${end ? `, der am ${d.day(end)} verfällt` : ', der mit dem Zeitraum verfällt'}.`,
				other: `Davon sind ${pts(n)} Abo-Punkte dieses Abrechnungszeitraums${end ? `, die am ${d.day(end)} verfallen` : ', die mit dem Zeitraum verfallen'}.`
			}),
		frozen: (n: number) =>
			`${morePts(n)} ${p.form(n, { one: 'wird', other: 'werden' })} mit einem Abo verwendbar.`,
		rule: (n: number) =>
			`Das Prüfen in Ihrem Browser verbraucht keine Punkte. Eine KI-Erklärung einer Anfrage verbraucht ${pts(n)}, ebenso das Prüfen einer Anfrage über die API. Wer dieselbe Anfrage innerhalb eines Tages noch einmal ansieht, bekommt das letzte Ergebnis, ohne dass ein Punkt verbraucht wird; eine neue Berechnung verbraucht ${morePts(n)}. Schlägt etwas fehl, wird nichts verbraucht.`,
		autoExplain: (n: number) =>
			`Beim Öffnen eines Berichts automatisch mit KI erklären (${pts(n)} pro Anfrage)`,
		pending: 'Eine Zahlung wird noch bestätigt.',
		buyTitle: 'Abo und Punktepakete',
		buyText: (sandbox: boolean) =>
			`Bezahlt wird in USDC über die Bezahlseite von sub3${sandbox ? ', in einem Testnetzwerk mit Test-USDC' : ''}. Elume schreibt die Punkte gut, sobald die Zahlung on-chain bestätigt ist.`,
		planEyebrow: 'Abo',
		planPoints: (n: number) => `${pts(n)} pro Abrechnungszeitraum`,
		packEyebrow: 'Punktepaket',
		perMonth: 'pro Monat',
		packTitle: (n: string) => (n === '1' ? '1\u00a0Punkt' : `${n}\u00a0Punkte`),
		packNeedsPlan: 'Punktepakete laden ein Abo auf: Schließen Sie zuerst ein Abo ab.',
		renew: 'Verlängern',
		subscribe: 'Abo abschließen',
		buy: 'Kaufen',
		freeTitle: 'Kostenlos, ohne Konto',
		free: [
			'Der vollständige Bericht für jede Anfrage: Einordnung, Smart Contracts und Quellcode, Argumente, ERC-7730-Beschreibungen, Lesen der Chain, die Simulation, alles Unbekannte.',
			'Deep Links zu einem Bericht (`/inspect#r=…`) und der einbettbare Bericht (`/embed`) für Wallets und Dapps.',
			'Der Bericht wird in Ihrem Browser erstellt und liest die Chain über einen RPC-Knoten. Die API ist in der Entwicklerdokumentation beschrieben.'
		],
		docsLink: 'die Entwicklerdokumentation',
		apiError: {
			invalid_request: 'Der Server hat die Anfrage nicht angenommen.',
			sign_in: 'Bitte melden Sie sich erneut an.',
			payment_required: 'Dafür werden Punkte benötigt.',
			not_found: 'Auf diesem Server nicht verfügbar.',
			too_large: 'Der Bericht ist zu groß zum Senden.',
			rate_limited: 'Zu viele Anfragen. Versuchen Sie es gleich noch einmal.',
			not_configured: 'Auf diesem Server nicht verfügbar.',
			upstream:
				'Ein Dienst, auf den der Server angewiesen ist, hat nicht geantwortet. Versuchen Sie es gleich noch einmal.',
			network: 'Keine Antwort vom Server.',
			other: (status: number) => `Der Server hat mit einem Fehler geantwortet (HTTP ${status}).`,
			saidBy: { server: 'Wortlaut des Servers', browser: 'Wortlaut des Browsers' }
		},
		notice: {
			expired:
				'Ihre Sitzung ist abgelaufen oder nicht mehr gültig. Bitte melden Sie sich erneut an.',
			explainExpired:
				'Ihre Sitzung ist abgelaufen. Melden Sie sich erneut an, um die Erklärung zu starten.',
			invalid: 'Sitzung ungültig. Bitte melden Sie sich erneut an.',
			mismatch:
				'Die Anmeldung ließ sich für diese Adresse nicht bestätigen. Bitte melden Sie sich erneut an.',
			notConfigured: 'Die Anmeldung ist auf diesem Server nicht eingerichtet.',
			wrongSite: 'Dieser Link führt nicht zur sub3-Website dieses Servers.',
			confirmed: 'Zahlung bestätigt.',
			confirming: 'Zahlung eingegangen, wird bestätigt …',
			stillConfirming:
				'Wird noch bestätigt. Aktualisieren Sie die Seite in einer Minute: Die Zahlung erscheint hier, sobald sie bestätigt ist.',
			closed: 'Das Fenster von sub3 wurde geschlossen, bevor der Vorgang abgeschlossen war.',
			cancelled: 'Abgebrochen.',
			ignored:
				'Ein Ergebnis einer Anmeldung oder eines Bezahlvorgangs, das diese Seite nicht angefordert hat, wurde ignoriert.',
			sub3: 'sub3 hat vor dem Abschluss abgebrochen.',
			sub3By: 'Wortlaut von sub3',
			audience: (origin: string, audience: string) =>
				`Unter dieser Adresse (${origin}) ist keine Anmeldung bei dieser Website möglich; öffnen Sie die Website über ${audience}, um sich anzumelden`
		}
	},
	embed: {
		metaTitle: 'Elume-Bericht',
		open: 'In Elume öffnen',
		waiting: 'Warten auf eine Anfrage.',
		waitingHint:
			"Übergeben Sie eine im URL-Fragment (`#r=…`) oder mit `postMessage({ type: 'elume:inspect', request })`.",
		foot: 'Erklären, was Sie signieren. Zeigen, was es bewirkt.'
	},
	docs: {
		metaTitle: 'Entwickler · Elume',
		description:
			'Elume für KI-Agenten und App-Entwickler: die HTTP-API, x402-Punktepakete, der einbettbare Bericht, Deep Links und das Belegmodell.',
		eyebrow: 'Für KI-Agenten und App-Entwickler',
		title: 'Entwickler',
		lede: 'Eine Engine, zwei Zugänge: der kostenlose Bericht im Browser (auch eingebettet und per Deep Link) und eine HTTP-API für KI-Agenten und Backends. KI-Agenten können alles Folgende mit einem Abruf unter `/llms.txt` lesen, das maschinenlesbare Schema unter `/api/v1/openapi.json`.',
		shortcut: 'Auf der Seite „Prüfen“ startet ⌘/Strg + Eingabe die Prüfung.',
		server: 'Dieser Server',
		billing: 'Abrechnung',
		billingMode: {
			live: 'live',
			sandbox: 'Sandbox',
			off: 'aus',
			unconfigured: 'nicht eingerichtet'
		},
		colon: ': ',
		sentenceGap: ' ',
		aiAvailable: 'KI-Erklärung',
		available: 'verfügbar',
		notConfigured: 'nicht eingerichtet',
		prices: (n: number) => `Preis: ${pts(n)} pro Anfrage`,
		notAvailable: 'kostenpflichtige API hier nicht verfügbar: ',
		onPage: 'Auf dieser Seite',
		toc: {
			evidence: 'Das Belegmodell',
			deepLink: 'Deep Links',
			capture: 'Eine Anfrage mitschneiden (Entwickler)',
			embed: 'Den Bericht einbetten',
			api: 'HTTP-API',
			x402: 'Bezahlen als KI-Agent (x402)',
			errors: 'Fehler'
		},
		evidenceText:
			'Ein Bericht ist eine Menge von Aussagen: Fakten (eine Bezeichnung und ein Wert) und Befunde (ein Titel und ein Detail), eingeordnet als Fakten, Wirkungen, mögliche Risiken, Deutungen und Unbekanntes. Jede trägt eine `basis`: woher sie bekannt ist. Kein Feld enthält ein Urteil über die Anfrage; leiten Sie auch keines daraus ab.',
		evidencePoints: [
			'Vom stärksten zum schwächsten: Verified, Rpc, Claim, Simulated, Inference, Inconclusive. Eine Aussage, die auf mehreren beruht, zählt so viel wie die schwächste.',
			'Ein noch laufender Abschnitt ist ausstehend; ausstehende, übersprungene oder ungeprüfte Teile sind nicht ermittelt, nie „keine“.',
			'Jeder Bericht enthält außerdem einen `gist`: die eigene kurze Liste des Kerns, was die Anfrage bewirkt und erlaubt; jeder Eintrag gibt eine Aussage des Berichts wieder, mit deren Basis.',
			'Und einen `brief`: die einfache Lesart als Daten, jede Zeile eine ID mit Slots, die nach Rolle gekennzeichnet sind, und Bedingungen. Stellen Sie jede Bedingung einer Zeile dar oder die Zeile gar nicht. Slots und Bedingungen jeder ID: `/api/v1/brief-table.json`.',
			'Die KI-Erklärung ist eine Wiedergabe: Jeder Satz verweist auf Beleg-IDs (`E1`, `E2`, …, aus `evidence`), trägt die schwächste Basis unter ihnen und wird verworfen, wenn er auf nichts verweist oder ein Urteil abgibt.'
		],
		deepLinkText:
			'Direkt auf einen Bericht verlinken: `/inspect#r=<base64url JSON>`, mit `{ request, chain?, at?, appData? }`. Das Fragment selbst wird nie an einen Server gesendet; der Browser des Besuchers erstellt den Bericht und sendet zum Lesen der Chain den Aufruf und die Adressen an einen RPC-Knoten (standardmäßig das Relay von Elume) und an öffentliche Register. Ein Sprachpräfix am Anfang des Pfads wählt die Sprache (`/zh-hans/inspect#r=…` für vereinfachtes Chinesisch). „Link kopieren“ in einem Bericht erzeugt einen solchen Link.',
		deepLinkCode: 'Einen Deep Link erstellen',
		captureText:
			'Für Entwickler, die ihre eigene Website auf dem eigenen Rechner testen, mit einer Wallet, die keine Anfrage kopieren kann: Führen Sie in der Entwicklerkonsole dieser Seite die Zeile unten aus, bevor Sie auf die Schaltfläche der Website klicken. Jede Anfrage, die die Website an die Wallet stellt, wird dann als JSON protokolliert; fügen Sie die Zeile mit eth_sendTransaction, wallet_sendCalls, eth_signTypedData_v4 oder personal_sign in Elume ein. Tun Sie das nur auf einer Website, die Sie selbst kontrollieren, und führen Sie nie Code aus, den Ihnen jemand anderes schickt.',
		captureCode: 'Protokollieren, was eine Seite von der Wallet verlangt',
		captureCaveats: [
			'Das zeigt, was die Website gesendet hat, nicht, was die Wallet signieren wird: Die Wallet kann Nonce und Gas ändern.',
			'Nichts im Log? Dann nutzt die Website ein anderes Provider-Objekt (EIP-6963).',
			'Der Reiter „Netzwerk“ (Network) zeigt keine Wallet-Anfragen (sie laufen über Nachrichten innerhalb der Seite): Ein eth_estimateGas oder eth_call dort ist nur die eigene Schätzung der Website.'
		],
		embedText:
			'`/embed` ist der Bericht ohne die Website drumherum, für einen iframe in einer Wallet oder einer Dapp. Er erstellt den Bericht im Browser des Endnutzers (und liest die Chain über einen RPC-Knoten, standardmäßig das Relay von Elume) und ist kostenlos. Übergeben Sie die Anfrage per Fragment (wie oben, `/embed#r=…`) oder per Nachricht:',
		embedCode: 'Einbetten und damit kommunizieren',
		embedTable: {
			message: 'Nachricht',
			direction: 'Richtung',
			body: 'Inhalt',
			toFrame: 'an den Frame',
			fromFrame: 'vom Frame',
			inspect: '`request` (Objekt oder exakter Text), `chain?`, `at?`, `appData?`, `lang?`',
			ready: 'er ist empfangsbereit',
			report:
				'`report`: das Ergebnis des Kerns als einfaches JSON, sobald alle Abschnitte fertig sind',
			resize: '`height` in CSS-Pixeln'
		},
		embedNote:
			'Gelesen werden nur Nachrichten des einbettenden Fensters; die erste legt dessen Origin fest, und `elume:report` und `elume:resize` gehen nur an diese Origin. Eine Anfrage, die nur im Fragment übergeben wird, wird angezeigt, aber es wird kein Bericht gesendet. Mit `?theme=light` oder `?theme=dark` legen Sie das Erscheinungsbild fest, mit `?lang=zh` die Sprache.',
		apiText:
			'JSON rein und raus, CORS offen, große Ganzzahlen als Dezimal-Strings. Der Server führt dieselbe Engine aus wie der Browser, mit zwei Unterschieden, die er in `meta` angibt: Er läuft auf dem Server (`ranOn`), und er kompiliert nie Quellcode von Smart Contracts: Die Verifizierung ist die des Quellcode-Kanals (`sources: "trusted-channel"`).',
		configNoteStrong: 'Hängt von der Konfiguration des Servers ab.',
		configNote:
			'Die kostenpflichtigen Endpunkte setzen eine eingerichtete Abrechnung über sub3 voraus (live oder Sandbox); andernfalls antworten sie mit `503 not_configured`. Bei ausgeschalteter Abrechnung (nur lokale Entwicklung) sind sie offen. Die Erklärung braucht außerdem ein eingerichtetes Sprachmodell (`ai` in `/api/v1/config`).',
		endpoints: {
			endpoint: 'Endpunkt',
			auth: 'Authentifizierung',
			what: 'Was er tut',
			public: 'öffentlich',
			bearerOrX402: 'Bearer (x402-Punktepakete)',
			bearer: 'Bearer',
			config: 'Abrechnungsmodus, sub3-Website und -Produkt, ob KI verfügbar ist, Preise.',
			inspect:
				'Ein Bericht für eine Anfrage; mit `explain: true` auch eine Erklärung, zum selben Preis.',
			explain:
				'Eine Erklärung zu einem Bericht (aus dem Browser oder aus inspect). Die Belege werden auf dem Server neu berechnet.',
			account: 'Abo, Punkte und Kauflinks.',
			openapi: 'Das Schema.'
		},
		inspectTitle: 'Inspect',
		inspectText:
			'Optionale Felder: `chain` (falls die Anfrage keines nennt), `at` (`"latest"`, eine Blocknummer oder ein Transaktions-Hash: der Zustand unmittelbar davor), `rpc` (nur https), `appData` (das Dokument einer CoW-Order, exakte Bytes), `auditors` (ERC-8176-Auditor-Adressen), `explain`, `locale`.',
		request: 'Anfrage',
		deadline:
			'Bricht eine Frist den Lauf ab, antwortet die API trotzdem mit 200, mit `meta.complete: false` und den nicht abgeschlossenen Abschnitten in `meta.pending`: Diese sind nicht ermittelt, nicht etwa leer.',
		explainTitle: 'Explain',
		signInTitle: 'Anmeldung',
		signInText:
			'Die Identität ist ein Sitzungstoken von sub3 (ein EdDSA-JWT, dessen Audience diese Origin ist), gesendet als `Authorization: Bearer`. Menschen erhalten eines über die gehostete Anmeldung von sub3 (das erledigt die Kontoseite); KI-Agenten, die nur einen Wallet-Schlüssel haben, folgen der Anmeldung ohne Browser in `/llms.txt`.',
		x402Cost: (n: number) =>
			`Kosten: ${pts(n)} pro Anfrage (inspect, mit oder ohne \`explain\`; oder explain). Zuerst werden die Punkte eines Abos verbraucht, dann Punktepakete, die ein Abo aufladen und nur nutzbar sind, solange eines aktiv ist. Für einen Lauf, der fehlschlägt oder nichts liefert, wird nichts verbraucht. Dieselbe Anfrage, innerhalb eines Tages erneut gesendet, liefert das zuletzt gespeicherte Ergebnis (\`meta.stored\`) und verbraucht keinen Punkt; für eine neue Berechnung senden Sie \`fresh: true\`, für ${morePts(n)}.`,
		x402Steps: [
			'Rufen Sie die API auf. Ohne Punkte antwortet sie mit `402 payment_required`: mit `reason: "no_points"` und `purchase`-Links (die x402-Ressourcen von sub3 für Punktepakete) sowie einem gehosteten `checkout`; oder, ohne aktives Abo, mit `reason: "no_plan"` und der gehosteten `subscribe`-Seite des Abos, für einen Menschen.',
			'Ist `pending` > 0, wird eine Zahlung noch bestätigt: Warten und erneut versuchen, nicht noch einmal bezahlen.',
			'Andernfalls rufen Sie eine `purchase[].url` per GET mit einem x402-Client auf (Schema `exact`). sub3 wickelt die Zahlung ab und antwortet mit der Bestellung.',
			'Wiederholen Sie dieselbe Anfrage (ein `Idempotency-Key` sorgt dafür, dass nur einmal belastet wird). Elume liest die Bestellung bei sub3 und schreibt ihre Punkte genau einmal gut.'
		],
		x402More: 'Die genauen Schritte, Header und Regeln für Wiederholungen stehen in `/llms.txt`.',
		errorsShape: '`{ "error": "<für Menschen>", "code": "<für Programme>" }`',
		errorCols: { status: 'Status', code: 'Code', meaning: 'Bedeutung' },
		errors: {
			invalid_request: 'Der Body ist keine Anfrage, die diese API liest.',
			sign_in: 'Das Token fehlt, ist abgelaufen oder gilt für eine andere Origin.',
			payment_required:
				'Keine Punkte verfügbar: keine mehr übrig (`no_points`) oder kein aktives Abo (`no_plan`); was zu kaufen ist, steht dabei.',
			too_large: 'Der Body ist zu groß.',
			conflict:
				'Dieselbe Anfrage läuft für dieses Konto bereits; versuchen Sie es erneut, wenn sie abgeschlossen ist.',
			rate_limited:
				'Zu viele Anfragen von diesem Konto oder dieser Adresse in kurzer Zeit (inspect und explain gleichermaßen); warten Sie die Sekunden ab, die `Retry-After` angibt.',
			unfaithful:
				'Keine Erklärung hat die Prüfung gegen die Belege bestanden. Kein Punkt verbraucht.',
			not_configured:
				'Hier nicht eingerichtet, oder sub3 bzw. das Modell hat nicht geantwortet: unbekannt, nie „unbezahlt“.'
		}
	},
	error: {
		notFoundTitle: 'Seite nicht gefunden',
		notFound: 'Unter dieser Adresse gibt es keine Seite.',
		noCase: 'Unter dieser Adresse gibt es kein Beispiel.',
		failedTitle: 'Diese Seite konnte nicht angezeigt werden',
		failed: 'Beim Anzeigen ist etwas schiefgegangen. Ein Neuladen der Seite kann helfen.',
		status: (code: number) => `Fehler ${code}`,
		metaTitle: (title: string) => `${title} · Elume`,
		inspect: 'Eine Anfrage prüfen',
		cases: 'Beispiele ansehen'
	}
};
