/**
 * As palavras das partes na etapa ①, das visões da chamada e dos digests da etapa ⑤, em português
 * do Brasil (modelos; `party-words.ts` escolhe cada frase com o mesmo código para toda localidade).
 * Os indicadores da GoPlus são palavras da GoPlus, sempre depois de "A GoPlus informa:".
 * "Allow list" é "lista de endereços conhecidos": "lista de permissões" se confundiria com a
 * permissão de gasto.
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

export const PARTY_PT_BR = {
	tag: {
		ListedProtocol: 'citado na tabela do Elume como {name}{hasCode|true: · {code}|false:}',
		OnBlockList: 'na lista de bloqueio {list}',
		OnAllowList: 'citado na lista {list} como {label}',
		OnTokenList: 'na lista de tokens {list}{sym|true:, como {symbol}|false:}',
		OnNoList:
			'{any|false:em nenhuma lista|true:{n|one:fora da única lista conferida: {lists}|many:em nenhuma das {n} listas conferidas: {lists}|other:em nenhuma das {n} listas conferidas: {lists}}}',
		ProviderFlag: '{provider}{day}: {flag}',
		Contract: 'contrato',
		NoCodeAtBlock: 'sem código no bloco',
		DelegatedAccount: 'conta delegada (EIP-7702)',
		DeployedDaysBefore:
			'implantado {days|=0:menos de um dia|one:{days} dia|many:{days} dias|other:{days} dias} {pinned|true:antes deste bloco|false:atrás}',
		SourceReproduced: 'código-fonte reproduzido aqui',
		SourceByChannel: 'código-fonte de {channel}',
		SourceNotFound: 'nenhum código-fonte encontrado'
	},
	cardTag: {
		ListedProtocol: 'citado na tabela do Elume{hasCode|true: · {code}|false:}',
		OnAllowList: 'citado na lista {list}'
	},
	tagTitle: {
		OnBlockList: 'uma lista de bloqueio publicada por {publisher}: um fato sobre a lista',
		DeployedDaysBefore: 'antes do bloco {block}, em que o perfil foi lido',
		OnNoList: 'em nenhuma das listas ativadas',
		ListedProtocol:
			'A tabela do Elume registra este endereço com este nome nesta rede, e a conferência do código compara o código dele com o registrado: isso diz qual contrato é, não o que ele vai fazer com o que você assina.',
		OnAllowList:
			'A lista que um protocolo publica dos próprios contratos: diz qual contrato é este, não o que ele vai fazer com o que você assina.'
	},
	code: {
		Matches: 'código igual ao registrado',
		Differs: 'código diferente',
		NotRead: 'código não lido',
		NoHashOnFile: 'nenhum hash registrado'
	},
	listName: (title) => title,
	listSep: ', ',
	flagRecorded: ' (respondido na gravação{dated|true:, {day}|false:})',
	flagAnswered: ' (respondido {dated|true:em {day}|false:hoje})',
	atBlock: 'lido no bloco {block}',
	claimBy:
		'{by|GoPlus:segundo a GoPlus ({hasHost|true:{host}, |false:}um serviço de código fechado)|other:segundo o Blockscout{hasHost|true: ({host})|false:}}',
	bytes: '{n} {n|one:byte|many:bytes|other:bytes}',
	days: '{d|=0:menos de um dia|one:{d} dia|many:{d} dias|other:{d} dias} {pinned|true:antes deste bloco|false:atrás}',
	daysTitle: 'antes do bloco {block}',
	block: 'bloco {n}',
	nonce: 'nonce {n}',
	txs: '{more|true:{n} ou mais transações|false:{n|=0:nenhuma transação|one:{n} transação|many:{n} transações|other:{n} transações}}',
	list: {
		BlockList: 'na lista de bloqueio {list} (publicada por {publisher})',
		AllowList: 'citado na lista {list}{hasLabel|true: como {label}|false:}',
		TokenList: 'na lista de tokens {list}{hasLabel|true:, como {label}|false:}'
	},
	notLoaded: 'não foi possível ler: {titles}',
	goplusCreated:
		'criou {n} {n|one:contrato malicioso|many:contratos maliciosos|other:contratos maliciosos}',
	from: {
		kind: {
			Descriptor: 'um descritor ERC-7730',
			TokenList: 'uma lista de tokens, com o modelo ERC-20',
			SelectorTemplate: 'o modelo ERC-20, pelo seletor',
			AbiReproduced: 'código-fonte reproduzido aqui{named|true: ({channel})|false:}',
			Reproduced: 'código-fonte reproduzido aqui{named|true: ({channel})|false:}',
			AbiByChannel:
				'a ABI que {named|true:{channel}|false:um serviço de código-fonte} fornece, não reproduzida aqui',
			ChannelWord:
				'a ABI que {named|true:{channel}|false:um serviço de código-fonte} fornece, não reproduzida aqui',
			ListedCode: 'a ABI de um contrato que o Elume lista',
			SignatureDatabase:
				'um banco público de assinaturas de função, pelo seletor: sem nomes de parâmetros, e outra função pode ter o mesmo seletor'
		},
		none: 'nada o identifica',
		via: '; via a implementação {via}'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		const when =
			d === 'recorded'
				? 'na gravação'
				: recorded
					? `na gravação (${d})`
					: d === 'today'
						? 'hoje'
						: `em ${d}`;
		return `respondido ${when}, não no bloco ${readable(a.after, intl).full}`;
	},
	unlisted:
		'{n|one:mais {n} token|many:mais {n} tokens|other:mais {n} tokens} fora de todas as listas',
	likeListed:
		'{kind|Same:mesmo símbolo que {symbol} na lista {list}, outro endereço|CaseDiffers:o símbolo só difere de {symbol} na lista {list} em maiúsculas e minúsculas, outro endereço|HiddenCharacters:sem os caracteres invisíveis, o símbolo vira {symbol}, como na lista {list}, outro endereço|LookAlike:o símbolo parece {symbol} na lista {list}, outro endereço|other:símbolo parecido com {symbol} na lista {list}, outro endereço}',
	disagree: 'Segundo {list}, {field} é {listed}; segundo a lista do Elume, é {elume}',
	gapReasons: {
		NotAnsweredYet: 'ainda sem resposta',
		NoAnswer: 'o provedor não respondeu',
		ErrorStatus: 'voltou um status de erro',
		RpcNull: 'o RPC não retornou nada',
		NoRecord: 'o provedor não tem registro dele',
		ChainNotCovered: 'esta rede está fora da cobertura do provedor',
		SwitchedOff: 'desativado nas configurações',
		SkippedForBudget: 'pulado para reduzir o número de requisições',
		NotRead: 'não lido',
		IdentifiedByCodeHash: 'não consultado (identificado pelo hash do código)',
		SignersOwnAccount: 'não consultado (é a própria conta do signatário)'
	},
	gapReason: ': {reason}',
	proxyNames: 'nome dado pela implementação: {impl} · o proxy se chama {proxy}',
	claimant: {
		Erc7730Descriptor: 'Descritor ERC-7730',
		Attestation: 'Atestação (ERC-8176)',
		SourceChannel: 'Serviço de código-fonte',
		TheToken: 'O próprio token',
		ExplorerProfile: 'Perfil no explorador de blocos',
		ElumeList: 'Listas do Elume',
		ChainDirectory: 'Diretório de redes',
		CowApi: 'API da CoW',
		ListPublisher: 'Publicador da lista',
		GoPlus: 'GoPlus',
		ElumeInference: 'Inferência do Elume',
		Other: 'Outras fontes'
	},
	profile: 'Perfil do endereço',
	deployerOf: 'Perfil de quem implantou',
	label: {
		kind: 'Tipo',
		age: 'Implantado',
		deployer: 'Implantador',
		activity: 'Atividade',
		balance: 'Saldo',
		holdings: 'Tokens do endereço',
		name: 'Nome no explorador',
		mark: 'Marcação no explorador',
		goplus: 'GoPlus',
		lists: 'Listas',
		differences: 'As duas fontes divergem'
	},
	word: {
		contract: 'contrato',
		noCode: 'sem código (uma conta)',
		noCodeAtBlock: 'sem código naquele bloco',
		deployerSender: 'implantador (remetente da transação de criação)',
		creatorInTx: 'criador (o endereço que executou a criação dentro da transação)',
		deployerPerSourcify: 'Sourcify: implantador (remetente da transação de criação)',
		creatorPerBlockscout: 'Blockscout: criador (o endereço que executou a criação)',
		delegatedTo: 'delegada para',
		goplusOff: 'desativado nas configurações',
		goplusPending: 'consultando…',
		goplusNoFlag: 'nenhum dos indicadores na resposta dela (ela só marca o que tem registrado)',
		goplusNoData: 'sem dados nesta rede',
		onNoList: 'em nenhuma das listas ativadas',
		notOnLoaded: 'em nenhuma das listas lidas',
		noListEnabled: 'nenhuma lista ativada',
		listsLoading: 'carregando as listas…',
		moreTokens: 'e outros',
		atLeast: 'ou mais'
	},
	noProfile: 'Sem perfil do endereço',
	gap: 'não determinado',
	firstSeen: 'primeira transação',
	why: 'por quê',
	copy: 'Copiar',
	goplusSays: 'A GoPlus informa: ',
	goplusFlag: {
		Cybercrime: 'envolvido em crimes cibernéticos',
		MoneyLaundering: 'envolvido em lavagem de dinheiro',
		FinancialCrime: 'envolvido em crimes financeiros',
		DarkwebTransactions: 'tem transações na dark web',
		PhishingActivities: 'envolvido em phishing',
		StealingAttack: 'envolvido em ataques de roubo',
		BlackmailActivities: 'envolvido em chantagem',
		Sanctioned: 'sob sanções',
		Mixer: 'um mixer',
		FakeKyc: 'envolvido em KYC falso',
		FakeToken: 'envolvido com tokens falsos',
		FakeStandardInterface: 'imita uma interface padrão',
		HoneypotRelatedAddress: 'ligado a honeypots (tokens que podem ser comprados, mas não vendidos)',
		MaliciousMiningActivities: 'envolvido em mineração maliciosa',
		GasAbuse: 'abusa do gás',
		Reinit: 'envolvido em reinicialização (reinit)',
		BlacklistDoubt: 'suspeito de comportamento malicioso'
	},
	views: {
		label: 'Três leituras dos mesmos dados da chamada',
		key: { descriptor: 'Descritor', abi: 'ABI', raw: 'Bruto' },
		absent: {
			descriptor: 'sem descritor',
			abi: 'sem ABI para decodificar',
			raw: 'sem dados da chamada'
		},
		noDescriptor: {
			NoneRegistered: 'não há descritor registrado para ele',
			NoCodeAtAddress: 'sem código neste endereço nesta rede: nenhum descritor se aplica'
		},
		provenance: 'Nomes vindos de: ',
		registry: 'registro ERC-7730',
		official: 'o registro oficial',
		attested: 'atestado',
		unattested: 'não atestado',
		template: 'por um modelo de seletor',
		listed: 'pela lista de tokens de {by} e o modelo ERC-20',
		selector: 'Seletor',
		length: 'Tamanho',
		hex: 'Dados',
		digest: 'Digest dos dados da chamada',
		showAll: 'Mostrar todos os {n} bytes'
	},
	compare: {
		title: 'Digests',
		term: {
			calldata: 'Calldata Digest (ERC-8213)',
			eip712: 'EIP-712 Digest',
			domain: 'Domain Hash',
			message: 'Message Hash',
			erc191: 'Digest de assinatura (EIP-191)',
			userOpHash: 'userOpHash',
			authorization: 'Hash da autorização EIP-7702'
		},
		hint: {
			calldata:
				'Uma carteira ou carteira de hardware compatível com a ERC-8213 mostra este digest dos dados da chamada na assinatura às cegas; ele precisa ser exatamente igual',
			eip712: 'O hash de fato assinado; uma carteira que mostre um único hash deve mostrar este',
			domain:
				'Carteiras de hardware que assinam mensagens estruturadas às cegas o mostram como “Domain hash”; ele precisa ser igual',
			message:
				'Carteiras de hardware que assinam mensagens estruturadas às cegas o mostram como “Message hash”; ele precisa ser igual',
			erc191:
				'O hash de fato assinado, com o prefixo da EIP-191; uma carteira que mostre um hash deve mostrar este',
			userOpHash:
				'O hash que o EntryPoint calcula para esta operação de usuário; uma carteira ou um bundler que mostre o userOpHash deve mostrar este',
			authorization:
				'O hash de fato assinado para esta autorização; uma carteira ou carteira de hardware que mostre um hash de autorização deve mostrar este'
		},
		call: 'chamada {n}',
		notComputed: 'não calculado',
		bytes: '{n} {n|one:byte|many:bytes|other:bytes}'
	},
	claimMark: 'declaração própria',
	claimTitle: 'o símbolo que o próprio token declara (o symbol() dele), não o de uma lista',
	listsLink: 'Listas e fontes'
} satisfies PartyText;
