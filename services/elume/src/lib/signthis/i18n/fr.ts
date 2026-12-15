/** Textes du panneau SignThis, français (structure : voir en.ts). Espaces typographiques écrits ici. */
import type { SignThisStrings } from './en.ts';

export const signthisFr = {
	title: 'Une demande de signature SignThis',
	lede: 'Elume a lu cette demande comme la lit la page de signature SignThis, avec le code même de cette page, dans ce navigateur.',
	method: {
		get: 'Signe avec une clé d’accès (passkey) existante',
		create: 'Crée une nouvelle clé d’accès (passkey)'
	},
	challenge: {
		label: 'Le défi qu’Elume a calculé à partir de la demande',
		compare:
			'Comparez-la avec l’empreinte affichée par la page de signature. Elles doivent être identiques.',
		equal: 'Il est identique au défi calculé par le demandeur (expect).',
		differs: 'Ce n’est pas le défi calculé par le demandeur (expect), qui est',
		differsMeans:
			'La page de signature répond «\u202fmismatch\u202f» à cette demande et ne signe rien. Ce qui suit est ce que dit la recette.',
		how: 'calculé ici à partir de la demande par le code de SignThis',
		copy: 'Copier le défi',
		fingerprint: 'Empreinte',
		fingerprintSha256: 'L’empreinte est le début du SHA-256 de ce défi.'
	},
	stopped: {
		malformed:
			'La page de signature ne peut pas lire cette demande\u00a0: elle répond «\u202fmalformed\u202f».',
		unsupported:
			'La page de signature ne prend pas en charge cette demande\u00a0: elle répond «\u202funsupported\u202f».',
		refused:
			'La page de signature ne signera pas cette demande\u00a0: elle répond «\u202frefused\u202f».',
		reason: 'Motif donné par le code de SignThis',
		rule: 'C’est une règle de SignThis, appliquée par son propre code. Rien n’est signé, donc Elume n’a ni défi à comparer ni rien à expliquer.',
		why: {
			hash_of_signed_message:
				'Un hachage de données qui commencent par 0x19 doit être écrit comme une étape EIP-712 ou EIP-191, pour être affiché comme ce qu’il est.',
			bad_operation: 'L’operation d’une exécution n’est ni 0 (call) ni 1 (delegatecall).',
			delegatecall_target:
				'Un delegatecall vers une adresse hors de la liste de SignThis (MultiSend, MultiSendCallOnly)\u00a0: il confierait le compte au code de cette adresse.',
			delegatecall_data:
				'Un delegatecall dont les données ne sont pas un multiSend bien formé\u00a0: la page doit pouvoir lire chaque entrée.',
			delegatecall_in_batch: 'Une entrée de lot qui est elle-même un delegatecall.',
			no_expiry:
				'Un SafeOp dont validUntil vaut 0\u00a0: sa signature serait valable pour toujours.',
			too_large: 'La demande dépasse 1\u00a0Mio, le maximum que lit la page de signature.'
		} as Record<string, string>
	},
	rp: {
		label: 'rpId attendu par le demandeur',
		note: 'Seule la page de signature peut le vérifier\u00a0; Elume ne le vérifie pas.'
	},
	facts: {
		amount: 'Montant, en unités du jeton',
		noLimit: '(sans limite)',
		tokenHow:
			'déduit par le code de SignThis du réseau et de l’adresse du jeton signés, avec la table de jetons propre à SignThis (pas la liste de jetons d’Elume, qu’utilise le rapport ci-dessous)',
		coinHow: 'dans la monnaie propre au réseau, telle que la nomme la table de SignThis',
		networkHow: 'nommé d’après le chain id signé par la table de réseaux propre à SignThis'
	},
	differ: {
		says: (said: string, signed: string) =>
			`Le demandeur dit ${said}. Ce qui est signé, c’est ${signed}.`,
		title: 'Diffère de ce qui est signé',
		how: 'relevé par le code de SignThis, qui signale seulement une différence nette et ne dit jamais qu’une affirmation est vraie'
	},
	read: {
		title: 'Ce qui est signé',
		forAccount: (kind: string) => `Signé pour le compte, sous forme de ${kind}`,
		chain: 'Réseau',
		module: 'Module Safe 4337 (contrat vérificateur)',
		entryPoint: 'EntryPoint',
		multisig: 'Multisig dont la transaction est approuvée',
		calls: 'Ce que le compte exécute',
		message: 'Le message',
		messageHex: 'Le message, en octets (ce n’est pas du texte imprimable)',
		typed: (type: string) => `Données typées\u00a0: ${type}`,
		text: 'Le défi est ce texte, signé tel quel',
		values:
			'SignThis ne reconnaît aucune structure dans cette recette\u00a0: toutes les valeurs sont sous «\u202fToutes les valeurs\u202f».',
		send: (value: string) => `Envoie ${value} wei`,
		to: 'Destinataire',
		token: 'Contrat du jeton',
		value: 'Valeur (wei)',
		unread: (bytes: number) =>
			`Un appel avec ${bytes} octets de données que SignThis ne sait pas lire`,
		opaque: 'opaque\u00a0: peut cacher du contenu',
		batch: (n: number) => (n === 1 ? 'Un lot de 1 appel' : `Un lot de ${n} appels`),
		delegate: (name: string) => `exécuté par delegatecall vers ${name}`,
		executes: 'Ce compte exécute\u00a0:',
		controls: 'Change qui contrôle le compte',
		refund: 'Paie un remboursement de gas (gasPrice supérieur à 0)',
		fee: 'Frais de réseau maximum (wei)',
		feeNote:
			'Calculés à partir des limites de gas signées et de maxFeePerGas\u00a0: (verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas.',
		paymaster:
			'Un paymaster est indiqué (paymasterAndData n’est pas vide)\u00a0: il peut payer les frais à la place.',
		validUntil: 'Valable jusqu’au',
		validAfter: 'Valable à partir du',
		deploys: (bytes: number) =>
			`initCode n’est pas vide (${bytes} octets)\u00a0: l’opération déploie d’abord le compte.`,
		byDelegatecall: 'par delegatecall',
		found: 'Trouvés par SignThis dans les valeurs hachées.',
		sender: 'Expéditeur (le compte)',
		entryPointVersion: (v: string) => `EntryPoint (v${v})`,
		creation: {
			title: 'Crée d’abord le compte',
			factory: 'Fabrique',
			singleton: 'Implémentation (singleton)',
			owners: 'Propriétaires',
			threshold: 'Seuil',
			fallbackHandler: 'Fallback handler',
			setup: 'puis setup exécute, par delegatecall\u00a0:',
			payment: 'Paiement de la création'
		},
		claims: 'Ce que dit le demandeur (non signé)',
		name: 'Nom de la nouvelle clé d’accès',
		all: (values: number, opaque: number) =>
			opaque === 0
				? `Toutes les valeurs (${values})`
				: `Toutes les valeurs (${values}, dont ${opaque} opaques)`
	},
	source: {
		signed: 'signé',
		signedMeans:
			'fait partie de ce qui est signé\u00a0: un nom ou une valeur modifiés donnent une signature que le contrat rejette',
		page: 'déduit',
		pageMeans: 'déduit par le code de SignThis des octets signés',
		requester: 'dit par le demandeur',
		requesterMeans: 'le demandeur le dit\u00a0; ce n’est pas signé et cela ne peut pas être vérifié'
	},
	derived: {
		title: 'Ce qu’Elume explique ci-dessous',
		'safe-op': (n: number) =>
			n === 1
				? 'L’appel que fait la Safe quand cette opération est exécutée, envoyé depuis l’adresse de la Safe sur son réseau.'
				: `Les ${n} appels que fait la Safe, dans l’ordre, quand cette opération est exécutée, envoyés depuis l’adresse de la Safe sur son réseau comme un seul lot indivisible.`,
		'safe-op-whole':
			'L’opération entière\u00a0: le moteur lit le SafeOp comme une opération utilisateur ERC-4337 de ce compte.',
		'user-op': (n: number) =>
			n === 1
				? 'L’appel que fait le compte quand cette opération utilisateur est exécutée, envoyé depuis l’adresse du compte sur son réseau.'
				: `Les ${n} appels que fait le compte, dans l’ordre, quand cette opération utilisateur est exécutée, envoyés depuis l’adresse du compte sur son réseau comme un seul lot indivisible.`,
		'user-op-whole':
			'L’opération utilisateur entière\u00a0: le moteur la lit comme une opération utilisateur ERC-4337 de ce compte.',
		creation:
			'Ces propriétaires, ce seuil, cette fabrique et ce setup sont ce qu’encode l’initCode signé.',
		creationAddress:
			'Que la fabrique crée le compte à l’adresse de la Safe du SafeOp n’est pas vérifié ici.',
		creationSetup:
			'Ce que le delegatecall de setup fait au nouveau compte n’est ni exécuté ni expliqué ici.',
		attributed: (v: string) =>
			`L’expéditeur et le réseau sont les valeurs hachées aux positions où EntryPoint v${v} les place dans une opération utilisateur\u00a0; rien d’autre dans la demande ne les nomme.`,
		executesAccount:
			'Que le compte fasse ces appels repose sur ce que fait sa fonction execute dans les implémentations courantes (Coinbase Smart Wallet, comptes ERC-7579)\u00a0; le code du compte n’est pas vérifié ici.',
		atomicAccount:
			'La fonction de lot du compte est supposée annuler tous les appels si l’un échoue\u00a0; le moteur les reçoit comme un seul lot indivisible. Le code du compte n’est pas vérifié ici.',
		runAccount:
			'Le rapport exécute les appels comme si le compte les envoyait directement. Il n’exécute ni l’EntryPoint ni la validation du compte (la signature de la clé d’accès, le nonce)\u00a0: il ne dit donc pas si l’opération sera acceptée.',
		'safe-tx':
			'La transaction Safe elle-même\u00a0: le moteur l’exécute par l’execTransaction de la Safe.',
		message: 'Le message que signe la Safe, lu comme une demande personal_sign de la Safe.',
		'typed-data':
			'Les données typées que signe la Safe, lues comme une demande eth_signTypedData_v4 de la Safe.',
		approval:
			'La transaction de la multisig que cette signature approuve, lue comme une demande eth_signTypedData_v4 du compte membre.',
		checks:
			'En reconstruisant la demande à partir de ce que reçoit le moteur, on obtient le même défi\u00a0: le moteur lit exactement ce qui est signé.',
		checksFailed:
			'En reconstruisant la demande à partir de ce que recevrait le moteur, on n’obtient pas le même défi\u00a0; Elume ne l’explique donc pas.',
		checksHow: 'le défi recalculé à partir de la demande donnée au moteur',
		executes:
			'Que la Safe fasse ces appels repose sur le code de Safe4337Module\u00a0: executeUserOp fait exécuter l’appel par la Safe, et un delegatecall vers MultiSend exécute chaque entrée comme un appel de la Safe. Le module du contrat vérificateur n’est pas vérifié ici.',
		erc1271:
			'Que cela compte comme la signature de la Safe elle-même (ERC-1271) repose sur le fallback handler de la Safe (CompatibilityFallbackHandler), qui n’est pas vérifié ici.',
		approves:
			'Que cela compte comme l’approbation du membre repose sur la vérification, par la multisig, d’une signature de contrat avec l’isValidSignature du membre sur les données de cette transaction, ce qui n’est pas vérifié ici.',
		signer:
			'La demande ne dit pas quel propriétaire signe\u00a0: le moteur reçoit l’adresse de la Safe elle-même comme signataire, donc les approbations nécessaires à son exécution sont supposées (le rapport dit lesquelles).',
		atomic:
			'MultiSend exécute les entrées dans l’ordre et les annule toutes si l’une échoue\u00a0; le moteur les reçoit comme un seul lot indivisible.',
		limitsTitle: 'Ce que le rapport ci-dessous ne peut pas dire',
		run: 'Le rapport exécute les appels comme si la Safe les envoyait directement. Il n’exécute ni l’EntryPoint, ni le module, ni la validation du compte (la signature de la clé d’accès, le nonce)\u00a0: il ne dit donc pas si l’opération sera acceptée.',
		gas: 'Aucun paymaster n’est indiqué\u00a0: selon l’ERC-4337, le compte paie les frais de réseau, au plus les frais maximum ci-dessus. L’exécution du rapport ne les prélève pas.',
		gasPaymaster:
			'Un paymaster est indiqué\u00a0: il peut payer les frais de réseau à la place du compte. Elume ne le lit pas et ne le vérifie pas.',
		window:
			'L’EntryPoint n’accepte l’opération que pendant sa période de validité signée\u00a0; l’exécution du rapport n’applique pas cette période.',
		undeployed:
			'Le compte est d’abord déployé par initCode. L’exécution du rapport ne le déploie pas\u00a0: les appels partent de l’adresse telle que le réseau la contient maintenant.',
		userOp: 'Expliquer plutôt le SafeOp comme une opération utilisateur',
		calls: 'Expliquer plutôt les appels que fait la Safe',
		userOpAccount: 'Expliquer plutôt comme une opération utilisateur',
		callsAccount: 'Expliquer plutôt les appels que fait le compte',
		request: 'La demande donnée au moteur',
		below:
			'Ci-dessous, le rapport habituel d’Elume sur cette demande. Chacune de ses affirmations porte sa propre étiquette.'
	},
	none: {
		text: 'Ce défi est un texte, comme un nonce de connexion ou de preuve. Elume peut montrer ce qui est signé, mais ne peut pas dire ce qu’un site ou un contrat en fait.',
		create:
			'Une nouvelle clé d’accès. L’authentificateur enregistre ce défi quand il atteste la clé\u00a0; il n’autorise aucune transaction. Le moteur d’Elume n’a rien à expliquer.',
		unattributed:
			'SignThis a trouvé des appels dans ce qui est haché, mais rien dans la demande ne dit avec certitude quel compte les fait, ni sur quel réseau. Elume montre ce qui est signé et n’attribue ces appels à aucun compte.',
		other:
			'Elume peut montrer ce qui est signé, mais ne peut pas dire ce qu’un contrat en fait\u00a0: SignThis ne reconnaît dans cette recette ni transaction, ni message, ni données typées.'
	},
	privacy:
		'La lecture de cette demande et le calcul de son défi se font dans cette page\u00a0: la demande n’est pas envoyée au serveur d’Elume (un lien la place après #, une partie de l’adresse que le navigateur n’envoie jamais). Pour expliquer ce qu’elle fait, Elume lit le réseau comme pour toute demande\u00a0: l’appel et ses adresses vont à un nœud RPC (le relais d’Elume par défaut) et à des registres publics.',
	privacyLink: 'Ce qui est envoyé, et où'
} satisfies SignThisStrings;
