/** Textes du panneau AirKeys, français (structure : voir en.ts). Espaces typographiques écrits ici. */
import type { AirKeysStrings } from './en.ts';

export const airkeysFr = {
	title: 'Une demande de signature AirKeys',
	digits: {
		label: 'Comparez avec votre téléphone',
		compare:
			'Le téléphone affiche les premiers chiffres de ce qu’il signe. Ils doivent être identiques.',
		how: 'calculé ici par Elume à partir de la demande'
	},
	what: {
		safeTx: 'Une transaction Safe',
		typed: (type: string) => `Données typées\u00a0: ${type}`,
		message: 'Un message (personal_sign)',
		messageHex: 'Un message, en octets (ce n’est pas du texte imprimable)',
		safe: 'Safe',
		contract: 'Contrat vérificateur',
		chain: 'Réseau',
		chainHow: 'nommé d’après le chainId signé',
		safeTxHash: 'Le condensat est le safeTxHash de cette transaction.',
		safeTxHashHow:
			'le hachage propre à Safe d’une transaction\u00a0; repose sur le fait que le contrat est une Safe (v1.3.0 ou ultérieure), ce qui n’est pas vérifié ici'
	},
	signer: {
		label: (index: number) => `Signe avec le compte AirKeys #${index}`,
		eoa: 'un compte ordinaire (EOA)',
		how: 'la demande le désigne\u00a0; le téléphone ne signe que s’il s’agit de son propre compte à ce numéro'
	},
	proves: {
		title: 'Ce que prouvent les mêmes chiffres',
		yes: 'Le téléphone s’apprête à signer les données qu’Elume a lues ici.',
		no: 'Elume ne peut pas voir le téléphone, il ne peut donc pas savoir si le téléphone a filmé ce même code. Huit chiffres sont une vérification courte\u00a0: une personne déterminée pourrait produire d’autres données qui commencent par eux.',
		not: 'Les chiffres ne disent rien de ce que font les données. Le rapport ci-dessous l’explique.'
	},
	details: {
		title: 'Le condensat et ce qu’Elume explique',
		digest: 'Le condensat complet',
		typedHow: 'EIP-712\u00a0: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191\u00a0: keccak256("\\x19Ethereum Signed Message:\\n" ‖ longueur ‖ message)',
		copy: 'Copier le condensat',
		id: 'Identifiant de la demande',
		checks: (method: string) =>
			`Elume l’explique ci-dessous comme ${method} depuis ce compte. Reconstruit à partir de cette demande, le condensat est le même.`,
		checksHow: 'le condensat recalculé à partir de la demande donnée au moteur',
		checksFailed:
			'Reconstruit à partir de la demande qu’Elume donnerait à son moteur, le condensat n’est pas le même\u00a0; Elume ne l’explique donc pas.',
		threshold:
			'La signature d’un seul propriétaire ne l’exécute pas. La Safe l’exécute une fois que suffisamment de propriétaires (son seuil) ont signé. Le rapport ci-dessous lit sur le réseau les propriétaires, le seuil et le nonce quand il le peut.',
		request: 'La demande donnée au moteur',
		below:
			'Ci-dessous, le rapport habituel d’Elume sur cette demande. Chacune de ses affirmations porte sa propre étiquette.'
	},
	stopped: {
		head: 'C’est une demande AirKeys, mais elle n’est pas valide. Le téléphone la refuse.',
		reason: 'Motif',
		rule: 'Vérifié ici par Elume, selon les règles du protocole AirKeys. Rien n’est signé, donc il n’y a pas de chiffres à comparer.',
		why: {
			too_large: 'La demande dépasse 1\u00a0Mio.',
			not_json: 'La demande n’est pas un seul objet JSON en UTF-8.',
			member_twice: 'Un objet a deux fois le même membre.',
			bad_number:
				'Un nombre JSON qui n’est pas un entier jusqu’à 2^53 − 1 (écrivez-en un plus grand comme chaîne).',
			lone_surrogate:
				'Un texte contient un échappement de demi-code (surrogate) isolé, qui n’est pas un caractère.',
			null_field: 'Un champ vaut null.',
			version: 'Seule la version 1 du protocole ("airkeys": 1) est lue.',
			type: 'Elume ne lit que les demandes AirKeys "evm-sign".',
			unknown_field: 'Un champ que le protocole ne définit pas.',
			missing_field: 'Un champ exigé par le protocole est absent.',
			bad_id: 'L’id doit compter de 1 à 64 lettres, chiffres, "_" ou "-".',
			bad_from: '"from" doit être un objet avec "index" et "address".',
			bad_index: 'Le numéro de compte doit être un entier de 0 à 2147483647.',
			bad_address: 'L’adresse n’est pas 0x suivi de 40 chiffres hexadécimaux.',
			bad_checksum:
				'Les majuscules et minuscules de l’adresse ne correspondent pas à sa somme de contrôle EIP-55.',
			both_payloads:
				'À la fois "typedData" et "message"\u00a0: une demande en porte exactement un.',
			no_payload: 'Ni "typedData" ni "message"\u00a0: il n’y a rien à signer.',
			bad_message:
				'Le message doit être 0x suivi d’hexadécimal en minuscules, deux chiffres par octet, au moins un octet.',
			bad_typed_data:
				'Ces données typées ne peuvent pas être hachées comme eth_signTypedData_v4 les hache.'
		} as Record<string, string>
	},
	privacy:
		'La lecture de cette demande et le calcul de son condensat se font dans cette page\u00a0: la demande n’est pas envoyée au serveur d’Elume. Pour expliquer ce qu’elle fait, Elume lit le réseau comme pour toute demande.',
	privacyLink: 'Ce qui est envoyé, et où'
} satisfies AirKeysStrings;
