/**
 * Der einfache Modus auf Deutsch: die Wörter rund um das Schaubild, die Netzwerkauswahl, die
 * Fehleransichten und die Werkzeuge. Die Sätze selbst kommen aus dem Brief des Kerns
 * (src/lib/brief/words.de.ts). Die Glossarbegriffe (Genehmigung, Signatur, Simulation, Smart
 * Contract …) stehen hier genau so wie in glossary/de.ts, damit die Unterstreichung sie findet.
 * Einfacher Modus: „Einfach“, ausführlicher Modus: „Ausführlich“.
 */
import { sayIn } from '#lib/locale/text/say.ts';
import type { SimpleMessages } from './types.ts';
import { pluralFor } from '../format.ts';

const p = pluralFor('de');

export const simpleDe: SimpleMessages = {
	code: 'de',
	mode: { label: 'Ansicht', simple: 'Einfach', pro: 'Ausführlich' },
	// Ohne bekanntes Netzwerk gibt es kein Symbol: „0,5 in nativer Währung“ passt zu jeder Zahl.
	native: (s) => (s ? `${s} (native Währung dieser Chain)` : 'in nativer Währung'),
	nativeAlone: 'native Währung',
	/** An array argument by its length ("3 items"). */
	arrayItems: (n) => sayIn('de', '{n} {n|one:Element|other:Elemente}', { n }),
	tokenPending: 'ein Token (Name wird gelesen)',
	kindPlain: {
		Transaction: 'Transaktion',
		'Typed data (EIP-712)': 'Nachricht zum Signieren',
		'Message (personal_sign)': 'Nachricht zum Signieren',
		'Raw signature (eth_sign)': 'Nachricht zum Signieren',
		'ERC-4337 user operation': 'Operation eines Smart-Kontos',
		'Batch of calls (EIP-5792)': 'Gebündelte Aufrufe',
		'EIP-7702 authorization': 'EIP-7702-Autorisierung'
	},
	backToSimple: 'Zurück zur einfachen Ansicht',
	safeLater: {
		revoke:
			'Die Signatur allein ändert nichts; erst wenn der Safe die Transaktion ausführt, wird die Genehmigung widerrufen.',
		grant:
			'Die Signatur allein ändert nichts; die Genehmigung wird erst wirksam, wenn der Safe die Transaktion ausführt.',
		control:
			'Die Signatur allein ändert nichts; die Kontrolle geht erst über, wenn der Safe die Transaktion ausführt.',
		moves:
			'Die Signatur allein ändert nichts; Vermögenswerte werden erst bewegt, wenn der Safe die Transaktion ausführt.'
	},
	safe: 'Safe ',
	standing: {
		expired: (d) =>
			`Diese Signatur ist abgelaufen${d ? ` (Frist: ${d})` : ''}: Beim aktuellen Stand der Chain lässt sie sich nicht mehr verwenden.`,
		nonceUsed:
			'Die Nonce dieser Signatur ist bereits verbraucht: Beim aktuellen Stand der Chain lässt sich die Signatur nicht mehr verwenden.',
		// Der Grund des Kerns ist technisch; in einfachen Worten steht er unter „Zu beachten“.
		notYet: (why) =>
			why
				? `Diese Signatur ist noch nicht wirksam: ${why}.`
				: 'Diese Signatur ist noch nicht wirksam.',
		ignored: () =>
			'Das Netzwerk würde diese Delegierung ignorieren: Die Delegierung würde nicht wirksam (der Grund steht unten).',
		reasons: {
			NoApprovalToPermit2: 'der Unterzeichner hat Permit2 für diesen Token nicht genehmigt',
			NoApprovalToConduit:
				'was die Order hergibt, ist für Seaport (oder seinen Conduit) nicht genehmigt',
			NotOwner: 'der Unterzeichner besitzt diese Objekte nicht',
			EarlierNonce: 'eine Signatur mit einer früheren Nonce ist noch nicht verwendet'
		},
		was: ' Was darin steht: ',
		ifEffective: ' Falls sie wirksam würde: ',
		caption: {
			Expired: 'abgelaufen: nicht mehr verwendbar',
			NonceUsed: 'Nonce verbraucht: nicht mehr verwendbar',
			NotYetEffective: 'noch nicht wirksam',
			Ignored: 'vom Netzwerk ignoriert'
		}
	},
	skipped: (w) =>
		({
			simulated: 'Diesmal lief keine Simulation (den Grund zeigt die ausführliche Ansicht).',
			read: 'Diesmal wurde nichts von der Chain gelesen (den Grund zeigt die ausführliche Ansicht).',
			checked:
				'Der Smart Contract wurde diesmal nicht geprüft (den Grund zeigt die ausführliche Ansicht).',
			rendered:
				'Diesmal wurde keine ERC-7730-Beschreibung für Wallets verwendet (den Grund zeigt die ausführliche Ansicht).'
		})[w],
	moreItems: (n) =>
		`${p.number(n)} ${p.form(n, { one: 'weiterer Eintrag', other: 'weitere Einträge' })} in dieser Anfrage`,
	fewer: 'Weniger anzeigen',
	watch: 'Zu beachten',
	moreArgs: (n) =>
		`${p.number(n)} ${p.form(n, { one: 'weiteres Argument', other: 'weitere Argumente' })}`,
	watchMore: (n) => `${p.number(n)} weitere`,
	means: 'Was das bedeutet',
	unsure: (n) =>
		`${p.count(n, { one: 'Eintrag, den', other: 'Einträge, die' })} Elume nicht klären konnte`,
	checking: 'Die Prüfung läuft noch: Das kann sich ändern.',
	howKnown: 'Woher weiß Elume das?',
	failsCaption: 'Findet nicht statt',
	unglossedUnknown: (n) =>
		n === 1
			? 'Einer davon ist noch nicht in einfachen Worten beschrieben: Die ausführliche Ansicht zeigt ihn'
			: `${p.number(n)} davon sind noch nicht in einfachen Worten beschrieben: Die ausführliche Ansicht zeigt sie`,
	signingMovesNothing: 'die Signatur allein bewegt keine Vermögenswerte',
	noBrief:
		'Diese Aufzeichnung hat keine Fassung in einfachen Worten: Der Kern von Elume hat bei ihrer Erstellung keine geliefert.',
	unglossed: (n) =>
		`${p.number(n)} ${p.form(n, { one: 'weiterer Befund, für den', other: 'weitere Befunde, für die' })} Elume keine einfache Formulierung hat`,
	raw: {
		raw: 'Anfrage im Rohformat',
		reading: 'Lesart von Elume',
		label: 'Anzeigen',
		formatted: 'Wie eingefügt, zum Lesen eingerückt',
		expand: 'Aufklappen',
		collapse: 'Zuklappen',
		copy: 'Anfrage kopieren',
		typed: 'Strukturierte Daten, aufgeklappt',
		typedNote:
			'Dieselbe Nachricht, nur zum Lesen neu eingerückt: der Text der strukturierten Daten in params, eingelesen und neu ausgegeben.',
		copyTyped: 'Strukturierte Daten kopieren'
	},
	legend: {
		solid: 'durchgezogen: geschieht, wenn die Transaktion in einen Block aufgenommen wird',
		dashed: 'gestrichelt: kann später geschehen'
	},
	flow: {
		label: 'Wer was bekommt',
		you: 'Sie',
		yourAccount: 'Ihr Konto',
		yourAsset: (s) => `Ihre ${s}`,
		ownedAsset: (o, s) => `${o}: ${s}`,
		someone: 'Jemand',
		anyone: 'Wer die Order ausführt',
		newContract: 'Neuer Smart Contract',
		canUse: 'darf ausgeben',
		unlimited: 'unbegrenzt',
		upTo: (a) => `bis zu ${a}`,
		forever: 'ohne Ablaufdatum',
		until: (d) => `bis ${d}`,
		once: 'einmalig',
		control: 'Kontrolle',
		signIn: 'Anmeldung',
		signature: 'Signatur',
		call: 'Aufruf',
		deploy: 'Bereitstellung',
		revoke: 'Zugriff entzogen',
		about: 'etwa',
		atLeast: 'mindestens',
		nothingMoves: 'Beim Signieren verlässt nichts Ihre Wallet.',
		nothingMovesAccount: 'Bei der Ausführung verlässt nichts dieses Konto.',
		hookBefore: 'vor dem Tausch',
		hookAfter: 'nach dem Tausch',
		runsCode: 'führt dessen Code als eigenen aus',
		items: (n, k) =>
			`${p.count(n, { one: 'Objekt', other: 'Objekte' })}${k ? ` (${p.count(k, { one: 'Sammlung', other: 'Sammlungen' })})` : ''}`,
		knownCaption: {
			listed: 'Code wie veröffentlicht',
			differs: 'Code weicht vom Eintrag ab',
			source: 'Name aus dem Quellcode',
			unnamed: 'Elume kennt diese Adresse nicht'
		}
	},
	network: {
		ask: 'Diese Anfrage nennt kein Netzwerk: Wählen Sie eines, um sie zu simulieren',
		anyChain:
			'Diese Autorisierung hat die Chain-ID 0: Sie gilt in jedem Netzwerk, in dem die Nonce des Kontos passt. Wählen Sie das Netzwerk, in dem sie simuliert werden soll',
		more: 'Mehr',
		fewer: 'Weniger',
		other: 'Anderes',
		chainId: 'Chain-ID',
		rpc: 'RPC-URL (optional)',
		run: 'Simulieren',
		last: (name) => `Zuletzt verwendet: ${name}`,
		useLast: (name) => `Im Netzwerk ${name} simulieren`,
		change: 'Ändern',
		chosen: (name) => `Von Ihnen gewähltes Netzwerk: ${name}`,
		linked: (name) => `Netzwerk aus dem geöffneten Link: ${name}`,
		recorded: (name) => `Netzwerk laut Aufzeichnung: ${name}`,
		badChain: 'Eine Chain-ID ist eine Zahl',
		search: 'Netzwerk nach Name oder Chain-ID suchen',
		noMatch: 'Kein Netzwerk mit diesem Namen; geben Sie unten seine Chain-ID ein',
		notListed:
			'Nicht in der Liste? Geben Sie die Chain-ID des Netzwerks ein (sie steht in den Netzwerkeinstellungen Ihrer Wallet).',
		loading:
			'Die vollständige Netzwerkliste wird geladen; die Netzwerke, die Elume selbst kennt, sind schon auffindbar.',
		unreachable:
			'Die vollständige Netzwerkliste konnte nicht geladen werden, daher werden nur die Netzwerke durchsucht, die Elume selbst kennt. Für jedes andere geben Sie unten seine Chain-ID ein.',
		closest: 'Kein Netzwerk mit genau diesem Namen; die ähnlichsten:',
		testnet: 'Testnetz',
		notRuled: (name) =>
			`Elume hat keine eigenen Regeln für das Netzwerk ${name}: Die Simulation läuft nach den aktuellen Regeln von Ethereum und weist darauf hin.`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: 'Diese Anfrage ist abgeschnitten oder beschädigt',
				body: 'Sie beginnt wie eine aus einer Wallet kopierte Anfrage, lässt sich aber nicht bis zum Ende lesen. Kopieren Sie sie noch einmal vollständig.',
				whole: false
			},
			'Not a request': {
				title: 'Das ist keine Anfrage',
				body: 'Elume liest eine einzelne Transaktion oder Signaturanfrage, die aus einer Wallet kopiert wurde (ein Stück JSON).',
				whole: false
			},
			'Not a signature request': {
				title: 'Diese Methode verlangt keine Signatur',
				body: 'Die Methode fordert nicht dazu auf, etwas zu signieren oder zu senden. Elume liest Transaktionen, Signaturen strukturierter Daten, Nachrichten und UserOperations.'
			},
			'Malformed parameters': {
				title: 'Die Parameter sind nicht verwendbar',
				body: 'Die Methode ist bekannt, aber ihre Parameter sind unvollständig oder falsch aufgebaut.'
			},
			'Not a request Elume reads': {
				title: 'Elume erkennt dieses Objekt nicht',
				body: 'Es hat kein Feld „method“ und sieht weder wie eine Transaktion aus noch wie gebündelte Aufrufe (wallet_sendCalls), strukturierte Daten nach EIP-712, eine UserOperation oder ein Export einer Safe-Transaktion.',
				whole: false
			},
			'This batch of calls cannot be read': {
				title: 'Diese gebündelten Aufrufe lassen sich nicht lesen',
				body: 'Das sieht aus wie gebündelte Aufrufe einer Wallet (wallet_sendCalls), aber ein Teil davon ist fehlerhaft.',
				whole: true
			},
			'More than one way to read it': {
				title: 'Dieses Objekt lässt sich auf mehrere Arten lesen',
				body: 'Es gibt nicht an, welche Art von Anfrage es ist, und passt zu mehreren Formaten; deshalb legt sich Elume nicht fest. Fügen Sie die ganze Anfrage samt „method“ ein.'
			},
			'Calldata only': {
				title: 'Das sind nur Aufrufdaten',
				body: 'Es fehlt der Smart Contract, an den die Daten gehen. Ergänzen Sie dessen Adresse, dann liest Elume das Ganze als Transaktion; ergänzen Sie zusätzlich den Unterzeichner, um die Transaktion zu simulieren.',
				whole: false
			},
			'A raw transaction': {
				title: 'Das ist eine signierte Rohtransaktion',
				body: 'Signierte Rohtransaktionen lassen sich noch nicht lesen. Fügen Sie stattdessen die Transaktionsdaten ein, die Sie aus der Wallet kopiert haben (JSON).'
			}
		},
		original: 'Die Einzelheiten im Wortlaut von Elume',
		to: 'Gesendet an (Adresse des Smart Contracts)',
		from: 'Unterzeichner (optional, für die Simulation)',
		wrap: 'Als Transaktion lesen',
		badAddress: 'Eine Adresse besteht aus 0x und 40 Hexadezimalziffern',
		example: 'Beispiel ansehen',
		selector: (s) => `Die Daten beginnen mit der Funktionsnummer ${s}.`,
		arg: (n) => `Argument ${n}`,
		decoded: (sig, from) =>
			`Laut ${from} lassen sich die Daten als ${sig} lesen (ohne den Smart Contract, an den sie gehen, ist nicht bekannt, was der Aufruf tatsächlich bewirkt):`,
		standing: {
			Reproduced: 'dem hier nachgebauten Quellcode des Smart Contracts',
			Channel: 'der veröffentlichten Schnittstelle des Smart Contracts',
			Database:
				'einer Datenbank für Funktionssignaturen (dieselbe Nummer kann für eine andere Funktion stehen)',
			ListedCode: 'dem Protokollcode, den Elume führt'
		},
		notRequest: {
			address: {
				title: 'Das ist eine Adresse, keine Anfrage',
				body: 'Eine Adresse allein enthält nichts zu signieren, also gibt es hier nichts zu lesen.'
			},
			key: {
				title: 'Das sieht aus wie ein privater Schlüssel',
				body: 'Es sind 64 Hexadezimalziffern ohne 0x – die Form, in der ein privater Schlüssel angezeigt wird. Ist es ein privater Schlüssel, fügen Sie ihn nirgendwo ein, auch hier nicht: Wer ihn hat, kontrolliert das Konto. Elume fragt nie danach und hat dies nirgendwohin gesendet.',
				lookup: 'Es ist ein Transaktions-Hash: nachschlagen'
			},
			oddHex: {
				title: 'Dieser Hex-Wert ist abgeschnitten',
				body: 'Er hat eine ungerade Zahl von Hex-Ziffern, und jedes Byte braucht zwei: Ein Teil fehlt. Kopieren Sie ihn noch einmal vollständig.'
			},
			text: {
				title: 'Das ist Text, keine aus einer Wallet kopierte Anfrage',
				body: 'Wenn eine Website Sie bittet, diesen Text als Nachricht zu signieren, kann Elume ihn als diese Nachricht lesen.',
				signer: 'Das Konto, das zum Signieren aufgefordert wird (Ihre Adresse)',
				signerNamed:
					'Der Text nennt diese Adresse; ändern Sie sie, wenn ein anderes Konto zum Signieren aufgefordert wird.',
				inspect: 'Als zu signierende Nachricht prüfen',
				developers:
					'Für Entwickler: Es ist weder JSON noch Hex, noch ein Transaktions-Hash oder ein Explorer-Link.'
			},
			reads:
				'Elume liest eine aus einer Wallet kopierte Anfrage, einen Transaktions-Hash (0x und 64 Hex-Ziffern) oder einen Link zu einer Transaktion in einem Block-Explorer.'
		}
	},
	glossary: { close: 'Schließen', terms: 'Hier vorkommende Begriffe:' },
	copyJson: 'Bericht als JSON kopieren',
	block: (n) => `Zustand nach Block ${n}`,
	blockBefore: (b, i, parent) =>
		i === 0
			? `Zustand unmittelbar vor der ersten Transaktion von Block ${b}${parent ? `; Vorgängerblock ${parent}` : ''}`
			: `Zustand unmittelbar vor Transaktion Nr. ${p.number(i + 1)} (Index ${p.number(i)}) von Block ${b}${parent ? `; Vorgängerblock ${parent}` : ''}`,
	jsonCopied: 'Kopiert',
	jsonWhat: 'JSON des Berichts'
};
