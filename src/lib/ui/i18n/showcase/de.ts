/**
 * Die Texte der Fallbeispiele auf Deutsch: Startseite, /cases, /scan und das Fenster für Lumen
 * Code. Dieselben Schlüssel wie en.ts (showcase.spec.ts). Die Fakten eines Vorfalls (was geschah,
 * Verlust, Name) geben den Eintrag des Vorfalls selbst wieder (fixture), ohne Zusätze und ohne
 * Wertung: wer was signiert hat und was daraus folgte. Beträge stehen ausgeschrieben, ohne
 * „Mio.“ oder „Mrd.“.
 */
import { localTime } from '../../../format/time.ts';
import type { ShowcaseMessages } from './en.ts';

const num = (n: number) => new Intl.NumberFormat('de').format(n);
const rules = new Intl.PluralRules('de');
const one = (n: number) => rules.select(n) === 'one';
/** Eine Zeitkonvention für die ganze Seite (#lib/format/time.ts). */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'de');
const kib = (bytes: number) =>
	bytes < 1024
		? `${num(bytes)}\u00a0${one(bytes) ? 'Byte' : 'Bytes'}`
		: `${new Intl.NumberFormat('de', { maximumFractionDigits: 1 }).format(bytes / 1024)}\u00a0KiB`;
/** „ohne die vorherige Transaktion“, „ohne die 3 vorherigen Transaktionen“. */
const earlier = (n: number) =>
	one(n) ? 'die vorherige Transaktion' : `die ${num(n)} vorherigen Transaktionen`;

export const showcaseDe: ShowcaseMessages = {
	nav: { cases: 'Fallbeispiele' },

	landing: {
		what: 'In einfachen Worten sehen, was Ihre Wallet Sie signieren lässt.',
		scan: 'Scannen',
		scanHint: 'Eine Anfrage vom Bildschirm eines anderen Geräts empfangen',
		privacy:
			'Keine Wallet-Verbindung, keine Schlüssel; „Prüfen“ sendet die Adressen der Anfrage, um die Chain zu lesen',
		dataLink: 'Wohin Ihre Daten gehen',
		howTitle: 'So funktioniert es',
		steps: ['In der Wallet kopieren', 'Einfügen oder scannen', 'Sehen, was es bewirkt'],
		principle:
			'Fakten, Simulationen, Angaben und Deutungen bleiben getrennt; ein Urteil fällt Elume nicht.',
		examplesTitle: 'Beispiele',
		examples: [
			['send-usdc', 'USDC senden'],
			['uniswap-swap', 'Auf Uniswap tauschen'],
			['bybit-2025', 'Bybit, 2025']
		] as [string, string][],
		allCases: 'Alle Fallbeispiele',
		shelfIncidents: 'Frühere Vorfälle',
		shelfEveryday: 'Alltägliche Vorgänge'
	},

	cases: {
		metaTitle: 'Fallbeispiele · Elume',
		description:
			'Bekannte Signaturvorfälle und alltägliche Vorgänge: die Rohanfrage neben der Lesart von Elume, aus aufgezeichneten Berichten.',
		title: 'Fallbeispiele',
		lede: 'Echte Signaturanfragen, jeweils mit der aufgezeichneten Lesart von Elume. Was erfunden ist, ist als „Beispiel (erfunden)“ gekennzeichnet.',
		filters: 'Anzeigen',
		filter: { everyday: 'Alltag', incident: 'Vorfälle' },
		open: 'Öffnen',
		example: 'Beispiel (erfunden)',
		/** A card's accessible name: its title, the example badge, its line and its date, apart. */
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? ` (${example})` : ''}: ${line}${when ? ` ${when}.` : ''}`,
		back: 'Alle Fallbeispiele'
	},

	case: {
		metaTitle: (title: string) => `${title} · Fallbeispiele bei Elume`,
		recordingTitle: 'Diese Aufzeichnung',
		rawTitle: 'Die Anfrage, wie sie signiert wurde',
		rawSub:
			'Genau das, was der Wallet zum Signieren vorgelegt wurde. Wie eine bestimmte Wallet es angezeigt hat, ist hier nicht aufgezeichnet.',
		rawVerbatim: 'Wie signiert',
		rawUnfold: 'Ganze Anfrage anzeigen',
		rawFold: 'Wieder einklappen',
		rawUnfolded: 'Strukturierte Daten, aufgeklappt',
		rawUnfoldedNote:
			'Dieselbe Nachricht, nur zum Lesen neu eingerückt: params[1] eingelesen und neu ausgegeben.',
		elumeTitle: 'Was Elume zeigt',
		elumeSub:
			'Aufgezeichnet, damit es sofort angezeigt wird; „Im selben Block wiederholen“ führt es jetzt noch einmal aus und liest dabei die Chain live.',
		mode: 'Ansicht',
		simple: 'Einfach',
		pro: 'Ausführlich',
		sourcesTitle: 'Quellen und Einzelheiten',
		happenedTitle: 'Was geschah',
		usedForTitle: 'Wozu:',
		/** After a bold label that ends in a colon (none after a full-width one). */
		labelGap: ' ',
		fields: {
			date: 'Datum',
			who: 'Vorfall',
			chain: 'Chain',
			loss: 'Verlust',
			noLoss: 'Im Vorfallbericht nicht angegeben',
			sources: 'Quellen',
			tx: 'Transaktion',
			attribution: 'Dem Vorfall zugeordnet durch'
		},
		attribution: {
			published: 'eine Quelle, die die Transaktion veröffentlicht hat, on-chain bestätigt',
			matched:
				'Übereinstimmung von Datum, Token und Beträgen; keine Quelle hat diese Transaktion veröffentlicht',
			weak: 'nur Monat, Token, Art und ungefähre Größe; keine Quelle hat diese Transaktion veröffentlicht'
		} as Record<string, string>,
		readingShows: 'Die Lesart von Elume zeigt:',
		readingMissing: (titles: string[]) =>
			`Nicht in dieser aufgezeichneten Lesart: ${titles.map((t) => `„${t}“`).join(', ')}.`,
		readingNote:
			'Diese Zeilen wurden im Nachhinein ausgewählt. Ein neuer Angriff kann auf etwas anderem beruhen, und gewöhnliche Anfragen können dieselben Zeilen zeigen: Elume beschreibt, es urteilt nicht.',
		devTitle: 'Für Entwickler: wie diese Anfrage rekonstruiert wurde',
		rebuild: 'Prüfung der Rekonstruktion',
		signerNote: 'Unterzeichner',
		notKnowable: 'Was die Anfrage allein nicht verraten kann',
		sourceOf: 'Entnommen aus',
		/** The recording's source line, in these words (#lib/ui/showcase/source.ts). */
		source: {
			corpus: (name: string, entry: string | null) =>
				`Testkorpus von Elume (${name}${entry ? `, Eintrag ${entry}` : ''})`,
			examples: (note: string | null) => `Beispiele von Elume${note ? ` (${note})` : ''}`,
			mined: (hash: string, block: number) =>
				`bestätigte Transaktion ${hash} (Block ${num(block)}), rekonstruiert als die eth_sendTransaction-Anfrage, die die Wallet ihres Absenders gesendet hat`,
			permit2: (hash: string, block: number) =>
				`der Befehl PERMIT2_PERMIT der Universal-Router-Transaktion ${hash} (Block ${num(block)}), rekonstruiert als die strukturierten Daten, die der Inhaber der Token signiert hat; die mitgeführte Signatur wird hier nicht erneut geprüft`,
			filled: (hash: string, block: number, file: string) =>
				`ausgeführt in ${hash} (Block ${num(block)}), laut ${file}`,
			join: (a: string, b: string) => `${a}; ${b}`
		},
		constructed:
			'Ein konstruiertes Beispiel aus dem Korpus, keine Anfrage, die on-chain zu sehen war.',
		recorded: (when: string) => `Aufgezeichnet am ${dateTime(when)}`,
		/** "About this recording", in plain words: when, at which block, and that it can be re-run on the same block. */
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`Dieser Bericht wurde am ${dateTime(when)} aufgezeichnet${block != null ? `, auf dem Stand der Chain ${tx ? 'unmittelbar vor dieser Transaktion in' : 'bei'} Block ${num(block)}` : ''}. „Im selben Block wiederholen“ prüft dieselbe Anfrage jetzt erneut, auf dem Stand desselben Blocks.`,
		techTitle: 'Technische Details',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}, ausgeführt wie auf dem Server (Quellcode wird hier nicht kompiliert: Es gilt die Verifizierung des Quellcode-Kanals); Zeitlimit ${deadline}\u00a0s, höchstens ${requests} Anfragen`,
		stateTx: (block: number, index: number) =>
			`Zustand unmittelbar vor dieser Transaktion (Nr. ${num(index)} in Block ${num(block)})`,
		stateBlock: (block: number, missing: number) =>
			missing
				? `Zustand zu Beginn von Block ${num(block)}, ohne ${earlier(missing)}`
				: `Zustand zu Beginn von Block ${num(block)}`,
		stateAfter: (block: number) => `Zustand nach Block ${num(block)}`,
		stateNone: 'kein Zustand der Chain gelesen',
		contractsNow:
			'Angaben zu Smart Contracts in dieser Lesart (Namen, Quellcode, welchen Code ein Proxy ausführt) wurden auf dem heutigen Stand der Chain gelesen, nicht an jenem Block.',
		notIncidentPosition: 'nicht die Position des Vorfalls selbst',
		aboutRecording: 'Über diese Aufzeichnung',
		whyNoTx: (method: string, chain: string) =>
			`Der von Elume angefragte Knoten hat ${method} für diese Transaktion im Netzwerk ${chain} mit null beantwortet, daher ließ sich der Zustand unmittelbar davor nicht lesen; das Fallbeispiel wurde auf dem Zustand zu Beginn ihres Blocks aufgezeichnet.`,
		whyPartial: (n: number, hosts: string[]) =>
			`Die Knoten, die diesen Block tracen sollten, konnten es nicht${hosts.length ? ` (${hosts.join(', ')})` : ''}, daher ${one(n) ? 'ist die vorherige Transaktion' : `sind die ${num(n)} vorherigen Transaktionen`} des Blocks in diesem Zustand nicht berücksichtigt.`,
		whyOther:
			'Die Position des Vorfalls selbst war nicht verwendbar; den vom Kern genannten Grund finden Sie unten.',
		original: 'Im Wortlaut des Kerns',
		engine: 'Engine',
		runLive: 'Im selben Block wiederholen',
		runLiveHint:
			'Simuliert dieselbe Anfrage jetzt erneut und liest dafür den Zustand desselben Blocks (unmittelbar vor derselben Transaktion) live von der Chain, nicht aus dieser Aufzeichnung.',
		showCode: 'An ein anderes Gerät senden',
		copyRequest: 'Anfrage kopieren',
		copied: 'Kopiert',
		notRecorded: 'Für dieses Fallbeispiel gibt es noch keinen aufgezeichneten Bericht.',
		failed: (why: string) => `Der aufgezeichnete Bericht konnte nicht gelesen werden: ${why}`
	},

	scan: {
		metaTitle: 'Anfrage scannen · Elume',
		description:
			'Eine Signaturanfrage per Lumen Code von einem anderen Bildschirm empfangen und dann prüfen. Das Kamerabild verlässt diese Seite nie.',
		title: 'Anfrage scannen',
		back: 'Zurück',
		lede: 'Richten Sie die Kamera auf den Code, den ein anderes Gerät anzeigt. Das Bild wird nur auf dieser Seite gelesen und nie hochgeladen.',
		privacyTitle: 'Bevor sich die Kamera öffnet',
		privacy: [
			'Ihr Browser fragt nach der Kamera. Elume nutzt sie nur, um den Code auf dem anderen Bildschirm zu lesen.',
			'Alles wird innerhalb dieser Seite dekodiert. Weder ein Bild noch ein einziges Byte der Anfrage wird irgendwohin gesendet.',
			'Der empfangene Text wird Ihnen zuerst angezeigt. Geprüft wird erst, wenn Sie es veranlassen.'
		],
		start: 'Kamera öffnen',
		fromFile: 'Videodatei verwenden',
		fromFileHint: 'Eine Bildschirmaufnahme oder ein mit dem Smartphone gefilmter Lumen Code.',
		stop: 'Beenden',
		again: 'Erneut scannen',
		starting: 'Kamera wird geöffnet …',
		aim: 'Richten Sie die Kamera auf den Code. Halten Sie ihn vollständig im Bild – lieber näher heran als schräg.',
		seen: 'Code erkannt: wird empfangen …',
		notSeen: 'Suche nach einem Code …',
		progress: (got: number, need: number | null) =>
			need
				? `${num(got)} von etwa ${num(need)} Paketen`
				: `${num(got)} ${one(got) ? 'Paket' : 'Pakete'}, Größe noch unbekannt`,
		percent: (p: number) => `${p}\u00a0%`,
		restarted:
			'Die empfangenen Daten waren fehlerhaft, daher hat die Übertragung von selbst neu begonnen (das kommt selten vor).',
		stats: (frames: number, ms: number) =>
			`${num(frames)} ${one(frames) ? 'Bild' : 'Bilder'} gelesen · je ${ms}\u00a0ms`,
		denied:
			'Der Zugriff auf die Kamera wurde nicht erlaubt. Sie können ihn in den Website-Einstellungen des Browsers erlauben oder ein aufgezeichnetes Video verwenden.',
		noCamera:
			'Es wurde keine Kamera gefunden. Sie können stattdessen ein aufgezeichnetes Video verwenden.',
		unsupported:
			'Dieser Browser kann hier keine Kamera öffnen (die Seite muss über https oder localhost laufen). Sie können stattdessen ein aufgezeichnetes Video verwenden.',
		failedCamera: (why: string) => `Die Kamera konnte nicht geöffnet werden: ${why}`,
		receivedTitle: 'Empfangen',
		receivedLede:
			'Genau das ist angekommen. Vergewissern Sie sich, dass es die Anfrage ist, die Sie senden wollten, und prüfen Sie sie dann.',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method} · ${kib(bytes)}${name ? ` · gesendet als „${name}“` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `Chain ${chain}` : '', at ? `Zustand bei ${at}` : ''].filter(Boolean).join(' · '),
		inspect: 'Diese Anfrage prüfen',
		refusedTitle: 'Keine Signaturanfrage',
		problem: {
			empty: 'Es wurde nichts empfangen.',
			'too-large': (bytes: number) =>
				`Der Absender hat ${kib(bytes)} angekündigt; eine Anfrage darf höchstens 1\u00a0MiB groß sein, daher wurde sie nicht empfangen.`,
			'not-text': 'Was angekommen ist, ist kein UTF-8-Text und damit keine JSON-RPC-Anfrage.',
			'not-json': 'Was angekommen ist, ist Text, aber kein JSON.',
			'not-request':
				'Was angekommen ist, ist JSON, aber keine JSON-RPC-Anfrage (kein Feld „method“).',
			method: (method: string) =>
				`„${method}“ ist keine Signaturmethode, die Elume liest (eth_sendTransaction, eth_signTypedData_v4, personal_sign, eth_sendUserOperation …).`,
			params: 'Die Anfrage enthält keine params, die sich lesen ließen.'
		},
		helpTitle: 'So senden Sie eine Anfrage hierher',
		help: [
			'Öffnen Sie auf einem anderen Gerät ein Fallbeispiel auf Elume und wählen Sie „An ein anderes Gerät senden“.',
			'Oder öffnen Sie lumencode.link/send, fügen Sie den Text der Anfrage ein und lassen Sie den Code anzeigen.',
			'Vom Computer zum Smartphone geht es genauso: Zeigen Sie den Code am Computer an und öffnen Sie diese Seite auf dem Smartphone.'
		],
		sendLink: 'lumencode.link/send',
		protocol:
			'Lumen Code ist ein offenes Protokoll (MIT); diese Seite nutzt dessen Referenzempfänger.'
	},

	show: {
		title: 'Als Lumen Code anzeigen',
		lede: 'Lumen Code überträgt Daten von einem Bildschirm an eine Kamera, als animiertes Raster farbiger Zellen. Öffnen Sie elume.dev/scan auf einem anderen Gerät und richten Sie dessen Kamera hierher: Die Anfrage kommt ohne Netzverbindung und ohne Konto an.',
		close: 'Schließen',
		paused: 'Angehalten',
		pause: 'Anhalten',
		resume: 'Fortsetzen',
		size: (bytes: number) => `${kib(bytes)} werden gesendet`,
		reduced:
			'Der Code ist animiert: So überträgt er Daten. Er läuft nur, solange dieses Fenster geöffnet ist.',
		failed: 'Diese Anfrage ist zu groß, um sie hier als Code anzuzeigen.'
	},

	items: {
		'bybit-2025': {
			title: 'Cold Wallet von Bybit',
			verb: 'Safe-Transaktion',
			asset: 'der Safe selbst',
			line: 'Eine Safe-Transaktion, die per DELEGATECALL einen anderen Smart Contract aufruft: Dessen Code läuft dann so, als wäre er der Safe.',
			usedFor: null,
			happened:
				'Die Unterzeichner sahen in einer kompromittierten Oberfläche von Safe{Wallet} eine gewöhnliche Übertragung und signierten eine SafeTx, die per DELEGATECALL einen Smart Contract des Angreifers aufrief; dessen transfer() überschrieb die Implementierung des Safe, und die Wallet wurde leergeräumt.',
			loss: 'etwa 1,4 bis 1,5 Milliarden US-Dollar',
			name: 'Cold Wallet von Bybit',
			cardTitle: 'Der Code eines Safe wird ausgetauscht · Bybit 2025',
			cardLine:
				'Die Unterzeichner glaubten, eine gewöhnliche Übertragung zu bestätigen; die Signatur ließ anderen Code die gesamte Multisig-Wallet übernehmen.'
		},
		'curve-dns-approve-2022': {
			title: 'Gekapertes Frontend von Curve',
			verb: 'Genehmigen',
			asset: 'USDC',
			line: 'Eine USDC-Genehmigung in unbegrenzter Höhe, angefordert von der gekaperten Website des Projekts.',
			usedFor: null,
			happened: 'Eine USDC-Genehmigung in unbegrenzter Höhe für den Smart Contract des Angreifers.',
			loss: 'etwa 570.000 US-Dollar',
			name: 'Gekapertes Frontend von Curve (unbegrenzte Genehmigung)',
			cardTitle: 'Unbegrenzter Zugriff auf USDC für einen Fremden · Curve 2022',
			cardLine: 'Eine gekaperte Website forderte eine Genehmigung in unbegrenzter Höhe an.'
		},
		'pepe-permit2-batch-2024': {
			title: 'Permit2-Sammelsignatur (PEPE, APU)',
			verb: 'Permit signieren',
			asset: 'PEPE, APU',
			line: 'Eine einzige Off-Chain-Signatur: Permit2-Genehmigungen in unbegrenzter Höhe für zwei Token, ohne Ablaufdatum.',
			usedFor: null,
			happened:
				'Ein Permit2-PermitBatch mit den größtmöglichen Beträgen und Ablaufzeiten an die Adresse des Drainers. Diese Adresse hatte vor Block 20.957.741 (dem Block der Vorfallstransaktion) keinen Code und enthält danach einen Smart Contract: Der Bericht liest am Vorgängerblock keinen Code, und das ist für diesen Zustand zutreffend.',
			loss: 'etwa 1,39 Millionen US-Dollar',
			name: 'Phishing mit Permit2-PermitBatch (PEPE, APU)',
			cardTitle: 'Eine Signatur, zwei Token-Genehmigungen ohne Ablaufdatum · PEPE 2024',
			cardLine:
				'Eine Off-Chain-Signatur erlaubt einer anderen Adresse, beide Token vollständig zu übertragen, ohne Ablaufdatum.'
		},
		'kevin-rose-seaport-2023': {
			title: 'Seaport-Order von Kevin Rose',
			verb: 'Order signieren',
			asset: '{n} Objekte',
			line: 'Eine einzige Seaport-Order, die {n} Objekte für fast nichts hergibt.',
			usedFor: null,
			happened:
				'Eine einzige Order für Seaport 1.1, die 40 NFTs und WETH für insgesamt 0,001 ETH anbot.',
			loss: 'NFTs im Wert von etwa 1,1 bis 2 Millionen US-Dollar',
			name: 'Seaport-Order von Kevin Rose',
			cardTitle: '{n} Objekte für fast nichts · Kevin Rose 2023',
			cardLine: 'Eine Order auf einem Marktplatz gibt die Objekte fast ohne Gegenleistung her.'
		},
		'bayc-instagram-transfer-2022': {
			title: 'Bored-Ape-Phishing über Instagram',
			verb: 'Senden',
			asset: 'ein NFT',
			line: 'Eine schlichte NFT-Übertragung, signiert über einen Phishing-Link (über das Instagram-Konto des Projekts).',
			usedFor: null,
			happened: 'Die Opfer schickten ihre NFTs selbst an den Angreifer (safeTransferFrom).',
			loss: 'etwa 2,8 Millionen US-Dollar',
			name: 'Bored-Ape-Phishing über Instagram',
			cardTitle: 'Ein NFT direkt an einen Fremden gesendet · BAYC 2022',
			cardLine: 'Eine schlichte Übertragung, signiert über einen Phishing-Link.'
		},
		'eip7702-batch-approve-2025': {
			title: 'Sammelgenehmigung über EIP-7702',
			verb: 'Genehmigen ×{n}',
			asset: '{n} Token',
			line: 'Eine Transaktion an das eigene delegierte Konto des Unterzeichners, die {n} Genehmigungen in unbegrenzter Höhe erteilt.',
			usedFor: null,
			happened:
				'Eine Transaktion an das eigene, per EIP-7702 delegierte Konto des Opfers (den Delegator von MetaMask) führte ein Bündel von 10 Genehmigungen in unbegrenzter Höhe für einen Drainer aus (neun approve-Aufrufe und ein increaseAllowance, jeweils für einen anderen Token).',
			loss: 'etwa 146.000 US-Dollar',
			name: 'Phishing mit EIP-7702-Sammelgenehmigung',
			cardTitle: '{n} unbegrenzte Genehmigungen auf einmal · 2025',
			cardLine:
				'Eine Transaktion an das eigene Konto des Unterzeichners erlaubt einem Fremden, {n} Token zu übertragen.'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital (Arbitrum)',
			verb: 'Safe-Transaktion',
			asset: 'ein Smart Contract des Protokolls',
			line: 'Eine Safe-Transaktion, die die Inhaberschaft am Addresses Provider des Lending-Pools überträgt.',
			usedFor: null,
			happened:
				'Schadsoftware zeigte den Unterzeichnern eine Routinetransaktion, während ihre Hardware-Wallets eine SafeTx signierten, die die Inhaberschaft am Addresses Provider des Lending-Pools an einen Smart Contract des Angreifers übertrug; dieser tauschte anschließend per Upgrade den Code des Pools aus.',
			loss: 'etwa 50 Millionen US-Dollar (zusammen mit BNB Chain)',
			name: 'Radiant Capital (Arbitrum)',
			cardTitle: 'Die Inhaberschaft an einem Protokoll wird übergeben · Radiant 2024',
			cardLine:
				'Als routinemäßige Safe-Transaktion signiert, übergibt sie einen Smart Contract an einen neuen Inhaber.'
		},
		'venus-update-delegate-2025': {
			title: 'Venus-Nutzer (updateDelegate)',
			verb: 'Delegieren',
			asset: 'eine Kreditposition',
			line: 'Ein Aufruf, der einer anderen Adresse erlaubt, für die Kreditposition des Unterzeichners zu handeln.',
			usedFor: null,
			happened:
				'Ein kompromittierter Client machte aus einem redeem ein updateDelegate(attacker, true), sodass der Angreifer gegen die Position leihen und sie leerräumen konnte.',
			loss: 'etwa 13,5 Millionen US-Dollar',
			name: 'Venus-Nutzer (updateDelegate)',
			cardTitle: 'Ein Fremder darf über Ihre Kreditposition verfügen · Venus 2025',
			cardLine:
				'Ein Aufruf erlaubt einer anderen Adresse, in einem Lending-Protokoll in Ihrem Namen zu handeln.'
		},
		'send-usdc': {
			title: 'USDC senden',
			verb: 'Senden',
			asset: 'USDC',
			line: 'Eine Stablecoin-Übertragung an eine andere Adresse.',
			usedFor:
				'jemanden bezahlen oder Stablecoins an eine Börse oder eine andere Wallet übertragen.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'send-eth': {
			title: 'ETH senden',
			verb: 'Senden',
			asset: 'ETH',
			line: 'Eine einfache ETH-Übertragung, ohne Smart Contract.',
			usedFor: 'jemanden in ETH bezahlen oder eine andere Wallet aufladen.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: 'USDT für Uniswap genehmigen',
			verb: 'Genehmigen',
			asset: 'USDT',
			line: 'Erlaubt dem Genehmigungs-Smart-Contract von Uniswap, Ihre USDT später zu übertragen.',
			usedFor:
				'einen Token einmalig genehmigen, vor dem ersten Tausch dieses Tokens auf Uniswap und ähnlichen Apps.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswap-swap': {
			title: 'Auf Uniswap tauschen',
			verb: 'Tauschen',
			asset: 'USDC → USDT',
			line: 'Ein Tausch zwischen zwei Stablecoins auf Uniswap.',
			usedFor: 'einen Token zum Marktkurs gegen einen anderen tauschen.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'lido-stake': {
			title: 'ETH bei Lido staken',
			verb: 'Staken',
			asset: 'ETH → stETH',
			line: 'Übergibt ETH an Lido und erhält dafür stETH.',
			usedFor:
				'ETH bei Lido staken und dafür den Token stETH erhalten, der für den gestakten Betrag steht. Elume hat für diesen Aufruf kein eigenes Modell: Die Karte übernimmt ihren Titel aus der von der Lido DAO veröffentlichten ERC-7730-Beschreibung, weist darauf hin und zeigt die Simulation daneben.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'aave-borrow': {
			title: 'USDT auf Aave leihen',
			verb: 'Leihen',
			asset: 'USDT',
			line: 'Leiht USDT von Aave und verbucht, was Sie schulden.',
			usedFor:
				'Token gegen bei Aave hinterlegte Vermögenswerte leihen. Elume hat für diesen Aufruf kein eigenes Modell: Die Karte übernimmt ihren Titel aus der von der Aave DAO veröffentlichten ERC-7730-Beschreibung, weist darauf hin und zeigt die Simulation daneben.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'okx-swap-fails': {
			title: 'Ein Tausch, der fehlschlagen würde (OKX-Router)',
			verb: 'Tauschen',
			asset: 'Token',
			line: 'Er würde weniger zurückgeben als den von Ihnen festgelegten Mindestbetrag, deshalb schlägt der ganze Aufruf fehl.',
			usedFor:
				'einen Token über einen Tausch-Smart-Contract gegen einen anderen tauschen. Die Simulation zeigt, warum der Aufruf fehlschlägt: In der Simulation kommt weniger an als der Mindestbetrag, den der Aufruf verlangt.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'utb-swap-fails': {
			title: 'Ein Tausch, der fehlschlagen würde (UTB-Smart-Contract)',
			verb: 'Tauschen',
			asset: 'Token',
			line: 'Einer seiner Aufrufe an einen Token schlägt fehl, und damit scheitert der ganze Aufruf.',
			usedFor:
				'einen Token über einen Tausch-Smart-Contract gegen einen anderen tauschen. Die Simulation scheitert an einer Token-Übertragung, deren Fehlermeldung die Karte zitiert, und Elume ermittelt nicht, warum diese Übertragung fehlschlägt.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'permit2-signature': {
			title: 'Eine signierte Genehmigung für Uniswap',
			verb: 'Permit signieren',
			asset: 'ein Token',
			line: 'Die Off-Chain-Signatur, die Uniswap vor einem Tausch anfordert.',
			usedFor:
				'Uniswap erlauben, einen Token für diesen Tausch auszugeben, ohne eigene Genehmigungstransaktion.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswapx-order': {
			title: 'UniswapX-Order',
			verb: 'Order signieren',
			asset: 'USDT → WETH',
			line: 'Eine signierte Order, die jemand anderes für Sie ausführt.',
			usedFor:
				'tauschen, ohne die Netzwerkgebühr selbst zu zahlen: Andere konkurrieren darum, die Order auszuführen.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Sammelzahlung aus einem Safe',
			verb: 'Safe-Transaktion',
			asset: 'ETH',
			line: 'Die Signatur eines Inhabers für mehrere Zahlungen aus einem gemeinsamen Safe-Konto.',
			usedFor:
				'mehrere Empfänger auf einmal aus einem gemeinsamen Konto bezahlen, wie Teams und DAOs es tun.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: 'Mit Ethereum anmelden',
			verb: 'Anmelden',
			asset: 'eine Website',
			line: 'Eine Anmeldenachricht: keine Transaktion, kein Token.',
			usedFor: 'sich mit der Wallet statt mit einem Passwort bei einer Website anmelden.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-revoke': {
			title: 'Token-Genehmigung widerrufen',
			verb: 'Widerrufen',
			asset: 'LBTC',
			line: 'Ein Safe setzt die Genehmigung einer App für einen Token auf null zurück.',
			usedFor:
				'einer App das Recht entziehen, Ihre Token zu übertragen, sobald Sie die App nicht mehr nutzen.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		userop: {
			title: 'Zahlung über ein Smart-Konto',
			verb: 'Senden',
			asset: 'USDC',
			line: 'Eine Zahlung in USDC aus einem Smart-Konto.',
			usedFor:
				'aus einem Smart-Konto senden (Passkeys, gesponsertes Gas): Ein Smart-Konto sendet statt einer Transaktion eine UserOperation.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	}
};
