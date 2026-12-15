/**
 * Messaggi del core, report: come è stata letta la richiesta, i campi di una transazione, le
 * autorizzazioni EIP-7702, le note sulla firma. Confluisce in `IT` (`../it.ts`).
 */
import type { MsgKey, Template } from '../types.ts';

export const IT_REPORT = {
	EnvelopeReadAsTransaction: 'nessuno: letta come una transazione perché contiene {fields}',
	EnvelopeReadAsTypedData:
		'nessuno: letta come messaggio strutturato EIP-712 perché contiene {fields}',
	EnvelopeReadAsUserOperation:
		'nessuno: letta come operazione utente ERC-4337 perché contiene {fields}',
	EnvelopeReadAsSafeExport:
		'nessuno: letta come transazione Safe (così come la esporta l’interfaccia di Safe) perché contiene {fields}',
	EnvelopeReadAsAuthorization:
		'nessuno: letta come autorizzazione EIP-7702 perché contiene {fields}',
	EnvelopeReadAsAuthorizationList:
		'nessuno: letta come lista di autorizzazioni EIP-7702 con un solo elemento perché contiene {fields}',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: 'non impostato',
	ByteCount: '{n} byte',
	ByteCountSelector: '{bytes} (selettore {selector})',
	BroadcastNotStated:
		'non indicato: un semplice oggetto transazione non dice se la transazione viene inviata o soltanto firmata',
	BroadcastYes: 'sì: firmata e inviata alla rete',
	BroadcastNo: 'no: soltanto firmata; chi la riceve può inviarla in seguito',
	ToNoRecipient: 'nessuno (manca il campo destinatario)',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: '{amount} della moneta nativa della rete (18 decimali)',
	TxTypeNotStated: 'Nessun tipo e nessun campo specifico di un tipo: decide il wallet.',
	TxTypeFromGasPrice: 'Ricavato da “type”, oppure da “gasPrice”.',
	TxTypeFromAccessList: 'Ricavato da “type”, oppure da “accessList”.',
	TxTypeFromFeeFields: 'Ricavato da “type”, oppure dai campi delle commissioni EIP-1559.',
	TxTypeFromBlobFields: 'Ricavato da “type”, oppure dai campi dei blob.',
	TxTypeFromAuthorizationList: 'Ricavato da “type”, oppure dalla lista di autorizzazioni.',
	CallSummary: 'destinatario {to} · valore {value} · dati della chiamata {calldata}',
	TypedDataFlatV1: 'un elenco semplice di valori tipizzati (v1)',
	SignerNotStated: 'non indicato',
	ContentUtf8Text: 'testo UTF-8',
	ContentBytesNotText: '{bytes} byte che non formano testo leggibile',
	TupleUnsigned: 'nessuno: la tupla deve ancora essere firmata',
	SignatureIsAnothers:
		'Dalla firma della tupla si recupera {who}, non l’account a cui è chiesto di firmarla: la tupla delega l’account di {who}.',
	SignedAuthorizationDoes:
		'Una volta firmata, questa tupla è un permesso che chiunque la possieda può includere in una transazione EIP-7702 (tipo 4), inviata da qualsiasi account: il protocollo imposta allora come codice dell’account del firmatario quello del delegato, e quel codice controlla tutto ciò che l’account possiede, finché un’altra autorizzazione non lo sostituisce.',
	WhatAcceptsSignature:
		'La firma di un messaggio viene controllata dal codice o dal servizio a cui viene consegnata; la richiesta non dice quale, quindi non è determinato per che cosa verrà accettata.',
	WhereSignatureUsed:
		'Niente lega la firma di un messaggio a un sito, a un contratto o a una rete, a meno che non lo faccia il suo testo; dove verrà usata non è determinato dalla richiesta.',
	SubmittedNotStated: 'non indicato: l’operazione è stata incollata da sola',
	SubmittedToBundler: 'eth_sendUserOperation (RPC del bundler)',
	SubmittedAsTypedData: 'una firma EIP-712 sull’operazione',
	TreatedAsUserOperation:
		'Il tipo primario {primary} è un formato di firma noto per le operazioni ERC-4337 (EntryPoint v0.8+, o il modulo 4337 di Safe), quindi la richiesta è classificata in base a ciò che farebbe l’operazione. Questo si basa solo sul nome e sui campi del tipo.',
	DeploysAccountYes: 'sì (initCode / factory è impostato)',
	DeploysAccountEip7702:
		'no: initCode è il marcatore EIP-7702 (EntryPoint v0.8+), quindi il mittente è un account EIP-7702',
	DeploysAccountNo: 'no',
	FactoryChoosesAccount:
		'L’EntryPoint chiama la factory e le richiede di creare esattamente il mittente indicato qui; se lo fa dipende dal codice della factory, che la simulazione qui sotto esegue.',
	EntryPointCanonical:
		'L’indirizzo corrisponde a un EntryPoint canonico. Che il contratto a questo indirizzo su questa rete sia proprio quel contratto non è stato controllato.',
	EntryPointUnrecognized:
		'{address} non è uno degli EntryPoint canonici (da v0.6 a v0.9). L’operazione verrebbe validata da un codice che qui nessuno ha identificato.',
	EntryPointNotStated: 'La richiesta non indica l’EntryPoint, quindi la sua versione non è nota.',
	AccountCallInterpretedByCode:
		'callData è interpretato dal codice dello smart account, che cambia da un’implementazione all’altra; qui sotto viene mostrato solo se il registro ERC-7730 descrive quell’account.',
	BadChecksum:
		'{addresses} {n|one:è scritto|many:sono scritti|other:sono scritti} con maiuscole e minuscole che non corrispondono {n|one:al suo|many:al loro|other:al loro} checksum EIP-55: può succedere per un refuso o una modifica a mano. {n|one:L’indirizzo viene letto in base alle sole cifre esadecimali; se sia quello voluto non è noto|many:Gli indirizzi vengono letti in base alle sole cifre esadecimali; se siano quelli voluti non è noto|other:Gli indirizzi vengono letti in base alle sole cifre esadecimali; se siano quelli voluti non è noto}.',
	DuplicateKeys:
		'{keys} {n|one:compare|many:compaiono|other:compaiono} due volte in uno stesso oggetto del JSON del messaggio strutturato. I parser ne tengono una delle due (quasi sempre l’ultima, come qui), quindi ciò che mostra una pagina e ciò che firma un wallet possono differire.',
	HiddenCharacters:
		'Il testo contiene {points}: caratteri invisibili o che invertono la direzione in cui viene mostrato il testo, quindi ciò che mostra uno schermo può differire da ciò che si firma.',
	NoteParamsSwapped:
		'L’indirizzo del firmatario e i dati sono invertiti rispetto alla specifica del metodo. I wallet accettano quest’ordine, anche se la specifica li mette al contrario.',
	NoteNoDomainSeparator:
		'eth_signTypedData v1 non lega la firma a nessuna app, a nessun contratto e a nessuna rete: qualunque cosa accetti questi campi accetterà questa firma.',
	NoteDomainWithoutChainId:
		'La firma non è legata a una sola rete e potrebbe essere riutilizzabile su altre.',
	NoteLooksLikeHash:
		'I 32 byte da firmare non sono leggibili. Se sono un hash, potrebbe essere l’hash di qualsiasi cosa, anche di una transazione.',
	NoteBlindSigning:
		'eth_sign chiede di firmare 32 byte di cui la richiesta non può mostrare il significato. La specifica JSON-RPC e geth antepongono "\\x19Ethereum Signed Message:\\n32" prima di firmare; alcuni wallet firmano i byte così come sono, e un hash grezzo firmato in questo modo può essere quello di una transazione. Quale dei due modi segua questo wallet non è determinato dalla richiesta, e nemmeno che cosa autorizzino i byte.',
	NoteDelegatesAccount:
		'La transazione contiene autorizzazioni EIP-7702: ognuna di quelle che il protocollo applica imposta come codice dell’account del suo firmatario il contratto indicato, che da quel momento controlla tutto ciò che quell’account possiede. Per ciascuna è indicato se si applica.',
	AuthorizationNWouldBeSkipped:
		'L’autorizzazione n. {n} verrebbe ignorata dal protocollo: {why}. Non ne deriva nessuna delega.',
	AuthorizationWouldBeSkipped:
		'L’autorizzazione verrebbe ignorata dal protocollo: {why}. Non ne deriva nessuna delega.',
	AuthorizationNUndetermined: 'Autorizzazione n. {n}: {why}.',
	AuthorizationUndetermined: '{why^}.',
	TupleParityNot01: 'la parità y è {parity}, non 0 o 1',
	TupleHighS:
		'il valore s è nella metà superiore dell’ordine della curva, che EIP-7702 rifiuta (EIP-2)',
	TupleRsOutOfRange: 'r o s è zero o non è inferiore all’ordine della curva',
	TupleParityInvalid: 'la parità y non è 0 o 1',
	TupleNoKey: 'dalla firma non si recupera nessuna chiave',
	TupleIncomplete: 'la firma è incompleta (servono r, s e yParity)',
	TupleRsTooLong: 'r o s non sta in 32 byte',
	TupleAddressInvalid: 'il campo address non è un indirizzo',
	TupleNoNonce:
		'la richiesta non indica il nonce della tupla, che la firma copre: non si può recuperare chi l’ha firmata',
	TupleNonceTooLarge: 'il nonce non sta in 64 bit',
	TupleNonceMax: 'il nonce è 2^64 − 1, che EIP-7702 rifiuta',
	TupleNoChainId:
		'la richiesta non indica il chainId della tupla, che la firma copre: non si può recuperare chi l’ha firmata',
	TupleOtherChain:
		'è firmata per la rete con chain ID {signed}, mentre la transazione è per la rete con chain ID {tx}',
	TupleChainUnnamed:
		'è firmata per la rete con chain ID {signed}, e la transazione non indica nessuna rete',
	AuthorizationDelegateOnEvery: 'delega a {address} su tutte le reti (chain ID 0)',
	AuthorizationDelegateOnChain: 'delega a {address} sulla rete con chain ID {id}',
	AuthorizationDelegateOnUnstated: 'delega a {address} su una rete non indicata',
	AuthorizationClearOnEvery:
		'rimozione della delega dell’account (l’indirizzo zero) su tutte le reti (chain ID 0)',
	AuthorizationClearOnChain:
		'rimozione della delega dell’account (l’indirizzo zero) sulla rete con chain ID {id}',
	AuthorizationClearOnUnstated:
		'rimozione della delega dell’account (l’indirizzo zero) su una rete non indicata',
	TupleNonceNotCurrent:
		'è firmata per il nonce {signed}, e il nonce dell’account al blocco {block} è {current}: {sender|true:è l’account stesso a inviare questa transazione, quindi la tupla deve portare {need}|false:la tupla deve portare {need}}',
	SiweAccountNotSigner:
		'Il messaggio indica {account} come l’account che accede, e la richiesta chiede a {signer} di firmarlo: la firma sarebbe di {signer}, su un messaggio che indica un altro account.',
	NoCodeSoNoGrant:
		'Al blocco {block} all’indirizzo chiamato non c’è codice, quindi la chiamata lì non esegue nulla e non autorizza né sposta nulla. Letta secondo la funzione che i suoi dati indicano, sarebbe: {reading}'
} satisfies Partial<Record<MsgKey, Template>>;
