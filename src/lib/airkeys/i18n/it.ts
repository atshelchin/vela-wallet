/** Testi del pannello AirKeys, italiano (struttura: vedi en.ts). */
import type { AirKeysStrings } from './en.ts';

export const airkeysIt = {
	title: 'Una richiesta di firma AirKeys',
	digits: {
		label: 'Confronta con il tuo telefono',
		compare: 'Il telefono mostra le prime cifre di ciò che firma. Devono essere uguali.',
		how: 'calcolato qui da Elume a partire dalla richiesta'
	},
	what: {
		safeTx: 'Una transazione Safe',
		typed: (type: string) => `Dati tipizzati: ${type}`,
		message: 'Un messaggio (personal_sign)',
		messageHex: 'Un messaggio, in byte (non è testo stampabile)',
		safe: 'Safe',
		contract: 'Contratto di verifica',
		chain: 'Rete',
		chainHow: 'nominata in base al chainId firmato',
		safeTxHash: 'Il digest è il safeTxHash di questa transazione.',
		safeTxHashHow:
			'l’hash che Safe calcola per una transazione; presuppone che il contratto sia una Safe (v1.3.0 o successiva), cosa che qui non viene verificata'
	},
	signer: {
		label: (index: number) => `Firma con l’account AirKeys #${index}`,
		eoa: 'un account ordinario (EOA)',
		how: 'la richiesta lo indica; il telefono firma solo se è il suo account a quel numero'
	},
	proves: {
		title: 'Che cosa provano le stesse cifre',
		yes: 'Il telefono sta per firmare i dati che Elume ha letto qui.',
		no: 'Elume non può vedere il telefono, quindi non può sapere se il telefono ha inquadrato questo stesso codice. Otto cifre sono un controllo breve: chi ci si mette d’impegno potrebbe creare altri dati che iniziano con le stesse cifre.',
		not: 'Le cifre non dicono nulla di ciò che fanno i dati. Lo spiega il report qui sotto.'
	},
	details: {
		title: 'Il digest e ciò che Elume spiega',
		digest: 'Il digest completo',
		typedHow: 'EIP-712: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191: keccak256("\\x19Ethereum Signed Message:\\n" ‖ lunghezza ‖ messaggio)',
		copy: 'Copia il digest',
		id: 'ID della richiesta',
		checks: (method: string) =>
			`Elume la spiega qui sotto come ${method} da questo account. Ricostruendo quella richiesta si ottiene lo stesso digest.`,
		checksHow: 'il digest ricalcolato dalla richiesta data al motore',
		checksFailed:
			'Ricostruendo la richiesta che Elume darebbe al suo motore non si ottiene lo stesso digest, quindi Elume non la spiega.',
		threshold:
			'La firma di un solo proprietario non la esegue. La Safe la esegue quando hanno firmato abbastanza proprietari (la sua soglia). Il report qui sotto legge dalla rete i proprietari, la soglia e il nonce quando può.',
		request: 'La richiesta data al motore',
		below:
			'Qui sotto c’è il report abituale di Elume su quella richiesta. Ogni sua affermazione ha la propria etichetta.'
	},
	stopped: {
		head: 'È una richiesta AirKeys, ma non è valida. Il telefono la rifiuta.',
		reason: 'Motivo',
		rule: 'Controllato qui da Elume, secondo le regole del protocollo AirKeys. Non viene firmato nulla, quindi non ci sono cifre da confrontare.',
		why: {
			too_large: 'La richiesta supera 1 MiB.',
			not_json: 'La richiesta non è un unico oggetto JSON in UTF-8.',
			member_twice: 'Un oggetto ha lo stesso membro due volte.',
			bad_number:
				'Un numero JSON che non è un intero fino a 2^53 − 1 (scrivine uno più grande come stringa).',
			lone_surrogate: 'Un testo ha un escape surrogato isolato, che non è un carattere.',
			null_field: 'Un campo è null.',
			version: 'Si legge solo la versione 1 del protocollo ("airkeys": 1).',
			type: 'Elume legge solo richieste AirKeys "evm-sign".',
			unknown_field: 'Un campo che il protocollo non definisce.',
			missing_field: 'Manca un campo richiesto dal protocollo.',
			bad_id: 'L’id deve avere da 1 a 64 lettere, cifre, "_" o "-".',
			bad_from: '"from" deve essere un oggetto con "index" e "address".',
			bad_index: 'Il numero dell’account deve essere un intero da 0 a 2147483647.',
			bad_address: 'L’indirizzo non è 0x seguito da 40 cifre esadecimali.',
			bad_checksum:
				'Le maiuscole e minuscole dell’indirizzo non corrispondono al suo checksum EIP-55.',
			both_payloads: 'Sia "typedData" sia "message": una richiesta ne contiene esattamente uno.',
			no_payload: 'Né "typedData" né "message": non c’è nulla da firmare.',
			bad_message:
				'Il messaggio deve essere 0x ed esadecimale minuscolo, due cifre per byte, almeno un byte.',
			bad_typed_data:
				'Questi dati tipizzati non si possono sottoporre a hash come fa eth_signTypedData_v4.'
		} as Record<string, string>
	},
	privacy:
		'La lettura di questa richiesta e il calcolo del suo digest avvengono in questa pagina: la richiesta non viene inviata al server di Elume. Per spiegare che cosa fa, Elume legge la rete come per qualsiasi richiesta.',
	privacyLink: 'Che cosa viene inviato, e dove'
} satisfies AirKeysStrings;
