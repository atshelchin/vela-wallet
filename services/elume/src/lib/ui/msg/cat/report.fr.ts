/**
 * Les messages du cœur, rapport : la forme de la demande (enveloppe, type, destinataire, diffusion),
 * les signatures de message, les opérations utilisateur, les autorisations EIP-7702 et les
 * remarques sur l’encodage. Répartis dans `FR` (`../fr.ts`).
 */
import type { MsgKey, Template } from '../types.ts';

const TAKEN_FROM = 'Déduit de « type », ou';

export const FR_REPORT = {
	EnvelopeReadAsTransaction: 'aucune: lue comme une transaction, car elle contient {fields}',
	EnvelopeReadAsTypedData:
		'aucune: lue comme un message structuré EIP-712, car elle contient {fields}',
	EnvelopeReadAsUserOperation:
		'aucune: lue comme une opération utilisateur ERC-4337, car elle contient {fields}',
	EnvelopeReadAsSafeExport:
		'aucune: lue comme une transaction Safe (telle que l’interface de Safe l’exporte), car elle contient {fields}',
	EnvelopeReadAsAuthorization:
		'aucune: lue comme une autorisation EIP-7702, car elle contient {fields}',
	EnvelopeReadAsAuthorizationList:
		'aucune: lue comme une liste d’autorisations EIP-7702 à un seul élément, car elle contient {fields}',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: 'non défini',
	ByteCount: '{n|one:{n} octet|many:{n} d’octets|other:{n} octets}',
	ByteCountSelector: '{bytes} (sélecteur {selector})',
	BroadcastNotStated:
		'non indiqué: un objet de transaction seul ne dit pas s’il est envoyé ou seulement signé',
	BroadcastYes: 'oui: signée et envoyée au réseau',
	BroadcastNo: 'non: seulement signée; quiconque la reçoit peut l’envoyer plus tard',
	ToNoRecipient: 'aucun (pas de champ destinataire)',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: '{amount} en monnaie native de la chaîne (18 décimales)',
	TxTypeNotStated: 'Pas de type ni de champ propre à un type: le portefeuille décide.',
	TxTypeFromGasPrice: `${TAKEN_FROM} de « gasPrice ».`,
	TxTypeFromAccessList: `${TAKEN_FROM} de « accessList ».`,
	TxTypeFromFeeFields: `${TAKEN_FROM} des champs de frais EIP-1559.`,
	TxTypeFromBlobFields: `${TAKEN_FROM} des champs de blob.`,
	TxTypeFromAuthorizationList: `${TAKEN_FROM} de la liste d’autorisations.`,
	CallSummary: 'vers {to} · valeur {value} · données d’appel {calldata}',
	TypedDataFlatV1: 'une liste plate de valeurs typées (v1)',
	SignerNotStated: 'non indiqué',
	ContentUtf8Text: 'texte UTF-8',
	ContentBytesNotText: 'des octets qui ne forment pas un texte lisible, {bytes}',
	TupleUnsigned: 'aucune: le tuple reste à signer',
	SignatureIsAnothers:
		'La signature du tuple correspond à {who}, et non au compte invité à la signer: elle délègue le compte {who}.',
	SignedAuthorizationDoes:
		'Une fois signé, ce tuple est une permission que quiconque la détient peut inclure dans une transaction EIP-7702 (type 4), envoyée par n’importe quel compte: le protocole remplace alors le code du compte du signataire par celui du délégué, et ce code contrôle tout ce que détient le compte, jusqu’à ce qu’une autre autorisation le remplace.',
	WhatAcceptsSignature:
		'Une signature de message est vérifiée par le code ou le service, quel qu’il soit, auquel elle est remise; la demande ne dit pas lequel: ce à quoi elle donnera accès n’est donc pas déterminé.',
	WhereSignatureUsed:
		'Rien dans une signature de message ne la lie à un site, un contrat ou une chaîne, sauf si son texte le fait; l’endroit où elle sera utilisée n’est pas déterminé à partir de la demande.',
	SubmittedNotStated: 'non indiqué: l’opération a été collée seule',
	SubmittedToBundler: 'eth_sendUserOperation (RPC de bundler)',
	SubmittedAsTypedData: 'une signature EIP-712 portant sur l’opération',
	TreatedAsUserOperation:
		'Le type principal {primary} est un format de signature connu pour les opérations ERC-4337 (EntryPoint v0.8+, ou module 4337 de Safe): le message est donc classé selon ce que ferait l’opération. Ce classement ne repose que sur le nom et les champs du type.',
	DeploysAccountYes: 'oui (initCode / factory est renseigné)',
	DeploysAccountEip7702:
		'non: initCode est le marqueur EIP-7702 (EntryPoint v0.8+), l’expéditeur est donc un compte EIP-7702',
	DeploysAccountNo: 'non',
	FactoryChoosesAccount:
		'L’EntryPoint appelle la factory et exige qu’elle crée exactement l’expéditeur indiqué ici; qu’elle le fasse dépend de son code, que la simulation ci-dessous exécute.',
	EntryPointCanonical:
		'L’adresse correspond à un déploiement canonique de l’EntryPoint. Rien ne vérifie ici que le contrat à cette adresse sur cette chaîne soit bien ce déploiement.',
	EntryPointUnrecognized:
		'L’adresse {address} ne fait pas partie des déploiements canoniques de l’EntryPoint (v0.6 à v0.9). L’opération serait validée par un code que personne n’a identifié ici.',
	EntryPointNotStated: 'La demande n’indique pas l’EntryPoint: sa version est donc inconnue.',
	AccountCallInterpretedByCode:
		'callData est interprété par le code du compte intelligent, qui varie selon l’implémentation du compte; il n’est rendu ci-dessous que si le registre ERC-7730 décrit ce compte.',
	BadChecksum:
		'{addresses}: {n|one:écrite|many:écrites|other:écrites} avec une casse mixte qui ne correspond pas à {n|one:sa|many:leur|other:leur} somme de contrôle EIP-55, ce que peut produire une faute de frappe ou une modification manuelle. {n|one:L’adresse est lue d’après ses chiffres hexadécimaux; on ne sait pas si c’est celle qui était voulue|many:Chaque adresse est lue d’après ses chiffres hexadécimaux; on ne sait pas si ce sont celles qui étaient voulues|other:Chaque adresse est lue d’après ses chiffres hexadécimaux; on ne sait pas si ce sont celles qui étaient voulues}.',
	DuplicateKeys:
		'{keys}: {n|one:présente|many:présentes|other:présentes} deux fois dans un même objet du JSON du message structuré. Les analyseurs n’en gardent qu’une des deux (la plupart la dernière, comme ici): ce qu’affiche une page et ce que signe un portefeuille peuvent donc différer.',
	HiddenCharacters:
		'Son texte contient {points}: des caractères invisibles ou qui inversent le sens d’affichage du texte; ce qu’affiche un écran peut donc différer de ce qui est signé.',
	NoteParamsSwapped:
		'L’adresse du signataire et les données sont inversées par rapport à la spécification de la méthode. Les portefeuilles acceptent cet ordre, bien que la spécification les place dans l’autre sens.',
	NoteNoDomainSeparator:
		'eth_signTypedData v1 ne lie la signature à aucune application, aucun contrat ni aucune chaîne: tout ce qui accepte ces champs acceptera cette signature.',
	NoteDomainWithoutChainId:
		'La signature n’est pas liée à une seule chaîne et peut être rejouée sur d’autres.',
	NoteLooksLikeHash:
		'Les 32 octets à signer ne sont pas lisibles. S’il s’agit d’un hash, ce peut être le hash de n’importe quoi, y compris d’une transaction.',
	NoteBlindSigning:
		'eth_sign demande de signer 32 octets dont la demande ne peut pas montrer le sens. La spécification JSON-RPC et geth ajoutent "\\x19Ethereum Signed Message:\\n32" avant la signature; certains portefeuilles signent les octets tels quels, et un hash brut signé ainsi peut être celui d’une transaction. Lequel des deux fait ce portefeuille n’est pas déterminé à partir de la demande, pas plus que ce qu’autorisent ces octets.',
	NoteDelegatesAccount:
		'La transaction contient des autorisations EIP-7702: chacune de celles que le protocole applique remplace le code du compte de son signataire par le contrat indiqué, qui contrôle alors tout ce que détient ce compte. Pour chacune, il est indiqué si elle s’applique.',
	AuthorizationNWouldBeSkipped:
		'L’autorisation {n} serait ignorée par le protocole: {why}. Aucune délégation n’en découle.',
	AuthorizationWouldBeSkipped:
		'L’autorisation serait ignorée par le protocole: {why}. Aucune délégation n’en découle.',
	AuthorizationNUndetermined: 'Autorisation {n}: {why}.',
	AuthorizationUndetermined: '{why}.',
	TupleParityNot01: 'sa parité y vaut {parity}, et non 0 ou 1',
	TupleHighS:
		'sa valeur s est dans la moitié supérieure de l’ordre de la courbe, ce qu’EIP-7702 refuse (EIP-2)',
	TupleRsOutOfRange: 'son r ou son s est nul ou n’est pas inférieur à l’ordre de la courbe',
	TupleParityInvalid: 'sa parité y ne vaut ni 0 ni 1',
	TupleNoKey: 'sa signature ne correspond à aucune clé',
	TupleIncomplete: 'sa signature est incomplète (r, s et yParity sont tous nécessaires)',
	TupleRsTooLong: 'son r ou son s ne tient pas sur 32 octets',
	TupleAddressInvalid: 'son champ address ne contient pas une adresse valide',
	TupleNoNonce:
		'la demande n’indique pas son nonce, que couvre la signature: le signataire ne peut pas être retrouvé',
	TupleNonceTooLarge: 'son nonce ne tient pas sur 64 bits',
	TupleNonceMax: 'son nonce vaut 2^64 − 1, ce qu’EIP-7702 refuse',
	TupleNoChainId:
		'la demande n’indique pas son chainId, que couvre la signature: le signataire ne peut pas être retrouvé',
	TupleOtherChain:
		'elle est signée pour la chaîne {signed}, et la transaction est destinée à la chaîne {tx}',
	TupleChainUnnamed:
		'elle est signée pour la chaîne {signed}, et la transaction n’indique aucune chaîne',
	AuthorizationDelegateOnEvery:
		'déléguer à l’adresse {address} sur toutes les chaînes (ID de chaîne 0)',
	AuthorizationDelegateOnChain: 'déléguer à l’adresse {address} sur la chaîne {id}',
	AuthorizationDelegateOnUnstated: 'déléguer à l’adresse {address} sur une chaîne non indiquée',
	AuthorizationClearOnEvery:
		'supprimer la délégation du compte (l’adresse zéro) sur toutes les chaînes (ID de chaîne 0)',
	AuthorizationClearOnChain:
		'supprimer la délégation du compte (l’adresse zéro) sur la chaîne {id}',
	AuthorizationClearOnUnstated:
		'supprimer la délégation du compte (l’adresse zéro) sur une chaîne non indiquée',
	TupleNonceNotCurrent:
		'elle est signée pour le nonce {signed}, et le nonce du compte au bloc {block} est {current}: {sender|true:le compte envoie lui-même cette transaction, le tuple doit donc porter {need}|false:le tuple doit porter {need}}',
	SiweAccountNotSigner:
		'Le message désigne {account} comme le compte qui se connecte, et la requête demande à {signer} de le signer: la signature serait celle de {signer}, sur un message qui désigne un autre compte.',
	NoCodeSoNoGrant:
		'Au bloc {block}, l’adresse appelée n’a pas de code: l’appel n’y exécute donc rien et n’autorise ni ne déplace rien. Lu selon la fonction que nomment ses données, il serait: {reading}'
} satisfies Partial<Record<MsgKey, Template>>;
