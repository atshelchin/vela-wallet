/**
 * Português do Brasil. As chaves são as mesmas de en.ts (o tipo `Messages` confere). Tratamento
 * por "você", implícito sempre que o verbo já diz quem é; botões no infinitivo ou no imperativo
 * de "você". Nenhum julgamento nem conselho: o Elume diz o que foi lido e como isso é sabido, nunca
 * se é para assinar. Números, datas e plurais vêm de `Intl` (`format.ts`); em pt, 0 é "one" no
 * CLDR, então toda contagem que pode ser zero tem a sua própria forma ("nenhum ponto").
 * Tabela de texto puro: as aspas “ ” e os espaços são escritos aqui mesmo.
 * As afirmações do núcleo (títulos, detalhes, fundamentos) não são traduzidas aqui.
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import type { Messages, TemplateWords } from './en.ts';
import { dateFor, pluralFor, type PluralForms } from './format.ts';

const p = pluralFor('pt-BR');
const d = dateFor('pt-BR');

/** Uma contagem com o seu substantivo; zero tem frase própria ("nenhum fato", não "0 fato"). */
const n0 = (n: number, forms: PluralForms, zero: string) => (n === 0 ? zero : p.count(n, forms));
/** "1 ponto", "2 pontos", "1.000.000 pontos"; zero: "nenhum ponto". */
const pts = (n: number) => n0(n, { one: 'ponto', many: 'pontos', other: 'pontos' }, 'nenhum ponto');
/** "mais 1 ponto", "mais 3 pontos". */
const morePts = (n: number) => `mais ${pts(n)}`;

type Template = (item: GistItem, w: TemplateWords) => TicketLine[];

type Leg = { amount: GistItem['amount']; asset: GistItem['asset'] };
/** Um valor e o seu ativo, como o núcleo os dá; os qualificadores, em palavras. */
const value = (leg: Leg, w: TemplateWords, lead: string[] = []): GistPart[] => {
	const a = leg.amount;
	return [
		...lead.map((text) => ({ t: 'word' as const, text })),
		...(a?.at_least && !lead.length ? [{ t: 'word' as const, text: 'no mínimo' }] : []),
		...(a?.at_most && !lead.length ? [{ t: 'word' as const, text: 'até' }] : []),
		...(a?.increase ? [{ t: 'word' as const, text: '+' }] : []),
		...(a ? [{ t: 'amount' as const, amount: a, text: w.amount(a) }] : []),
		...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
		...(a?.raw && !a.unlimited ? [{ t: 'note' as const, text: 'unidades brutas' }] : [])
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
/** `sign`: uma alteração de saldo se lê como uma só ("− 1 ETH", "+ 207,48 USDC"). */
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

/** Um lado da troca como linha rótulo–valor: o valor e o ativo, sem palavra inicial (o rótulo diz). */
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
							? [{ t: 'note' as const, text: 'unidades brutas' }]
							: [])
					]
				}
			]
		: [];

/** O limite de uma troca (mínimo recebido, cotação) como linha; `*` quando a unidade é suposta. */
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
	Send: simple('Enviar', '−'),
	Receive: simple('Receber', '+'),
	Allow: simple('Aprovar'),
	AllowOnce: simple('Aprovar uma vez'),
	AllowAll: simple('Aprovar tudo'),
	Revoke: simple('Revogar'),
	Order: (i, w) => [
		action('Ordem de troca'),
		...rowLine(i.amount?.at_most ? 'Entregar no máximo' : 'Entregar', i, w),
		...(i.counter
			? rowLine(
					`${i.counter_for_all ? 'No total, receber' : 'Receber'}${i.counter.amount?.at_least ? ' no mínimo' : ''}`,
					i.counter,
					w
				)
			: []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	],
	Delegate: simple('Entregar o controle da conta'),
	Control: (i, w) => [
		...viaLine(i, w),
		action('Entregar o controle'),
		...accountLine(i, w, 'da conta'),
		...partyLine(i.party, w),
		...untilLine(i, w)
	],
	Execute: simple('Executar'),
	Deploy: simple('Implantar um contrato'),
	SignMessage: simple('Assinar mensagem'),
	SignIn: (i, w) => simple('Entrar')(signInUntil(i), w),
	Call: simple('Chamar contrato'),
	NoMovement: simple('Nada é movimentado'),
	Hook: simple('Executar uma chamada'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('Trocar'),
		...rowLine('Pagar', i, w),
		...(i.counter ? rowLine('Receber', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [
					{
						line: 'caption' as const,
						parts: [{ t: 'note' as const, text: 'conforme a simulação no estado atual' }]
					}
				]
			: []),
		...boundRow(i, i.counter_min, 'No mínimo', w),
		...boundRow(i, i.counter_quoted, 'Cotação', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [
							{
								t: 'note' as const,
								text: `* supondo que o valor esteja em unidades do token ${i.counter?.asset?.symbol ?? ''}`
							}
						]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

/**
 * A palavra antes da outra parte. O valor (endereço, nome) nunca recebe artigo: ou vem depois de
 * uma preposição que não contrai ("para", "de", "via"), ou depois de um substantivo ("no contrato").
 */
const roles: Record<GistRole, string> = {
	Recipient: 'para',
	Sender: 'de',
	Spender: 'para',
	Operator: 'para',
	Delegate: 'para',
	Verifier: 'no contrato',
	Target: 'no contrato',
	Site: 'no site',
	Controller: 'para',
	Via: 'via'
};

export const PT_BR: Messages = {
	meta: {
		originalShort: 'Original',
		original: 'Original em inglês',
		language: 'Idioma',
		offer: 'Ler esta página em português',
		offerDismiss: 'Não, obrigado'
	},
	common: {
		copy: (what: string) => `Copiar ${what}`,
		copied: (what: string) => `Copiado: ${what}`,
		copyFailed: 'Não foi possível copiar: o navegador negou acesso à área de transferência',
		value: 'valor',
		address: 'endereço',
		token: 'token',
		account: 'conta',
		callData: 'dados da chamada',
		hookTarget: 'destino do hook',
		slot: 'slot',
		code: 'código',
		link: 'Link',
		none: 'Nada.',
		enlargeIcon: 'Ampliar o ícone',
		close: 'Fechar',
		whole: 'ver tudo',
		less: 'ver menos',
		escapes: 'caracteres invisíveis mostrados como sequências de escape',
		/** Uma sequência de linhas vazias ou espaços no texto de terceiros, recolhida nesta marca (u23 F4). */
		blankLines: (n: number) =>
			`[${p.count(n, { one: 'linha vazia recolhida', many: 'linhas vazias recolhidas', other: 'linhas vazias recolhidas' })}]`,
		blankSpaces: (n: number) =>
			`[${p.count(n, { one: 'espaço recolhido', many: 'espaços recolhidos', other: 'espaços recolhidos' })}]`,
		/** Respostas brutas dos nós, recolhidas numa frase (u23 D8): a frase e o botão que as abre. */
		foldedAttempts: 'nenhum dos nós consultados conseguiu',
		foldedDetail: 'detalhe técnico',
		you: 'você'
	},
	nav: {
		skip: 'Pular para o conteúdo',
		home: 'Elume, página inicial',
		main: 'Principal',
		inspect: 'Analisar',
		docs: 'Desenvolvedores',
		account: 'Conta',
		accountOf: 'Conta:',
		theme: (which: 'system' | 'light' | 'dark') =>
			`Tema: ${which === 'system' ? 'o do sistema' : which === 'light' ? 'claro' : 'escuro'}. Mudar o tema`,
		footer: 'Rodapé',
		principle: 'Explicamos o que você assina e mostramos o que isso faz.'
	},
	basis: {
		tag: {
			Verified: 'conferido',
			Rpc: 'RPC, sem comprovação',
			Claim: 'declaração',
			Simulated: 'simulação',
			Inference: 'inferência',
			Inconclusive: 'inconclusivo'
		},
		short: {
			Inconclusive: 'inconclusivo'
		},
		meaning: {
			Verified:
				'Calculado ou conferido aqui, a partir da própria solicitação ou de dados já conferidos (um hash, uma decodificação, uma compilação).',
			Rpc: 'O que um nó respondeu sobre a blockchain. Sem comprovação: um nó pode errar, ou mentir.',
			Claim:
				'O que um terceiro afirma: um serviço de código-fonte (Sourcify, Blockscout), um registro de descritores, o próprio evento de um token. Vale pela palavra de quem diz.',
			Simulated:
				'Observado ao executar a solicitação no revm, sobre o estado de um bloco informado. Um resultado nessas condições, não uma promessa.',
			Inference:
				'Leitura do Elume, pela forma, pelo seletor ou por convenção. Incerta por natureza, e apresentada como tal.',
			Inconclusive:
				'Não pôde ser determinado aqui; o motivo vem junto. Nunca é o mesmo que “nenhum”.'
		}
	},
	kind: {
		Transaction: 'Transação',
		'Batch of calls (EIP-5792)': 'Lote de chamadas',
		'Typed data (EIP-712)': 'Mensagem estruturada',
		'Message (personal_sign)': 'Mensagem',
		'Raw signature (eth_sign)': 'Assinatura sem formatação',
		'ERC-4337 user operation': 'Operação de usuário',
		'EIP-7702 authorization': 'Autorização EIP-7702'
	} as Record<string, string>,
	chain: (id: string) => `rede ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `×${p.number(n)}`,
		unlimited: 'Ilimitado',
		never: 'Não expira',
		usable: (when: string) => `pode ser usada até ${when}`,
		until: (when: string) => `válida até ${when}`,
		native: 'moeda nativa',
		fromAccount: 'da conta',
		hook: (phase: string): string =>
			phase === 'pre'
				? 'Por um hook, antes da troca'
				: phase === 'post'
					? 'Por um hook, depois da troca'
					: 'Por um hook'
	},
	ticket: {
		notReduced: 'O Elume não conseguiu resumir isto a uma ação simples',
		editRequest: 'Editar a solicitação',
		copyAddress: (address: string) => `Copiar o endereço ${address}`
	},
	amount: {
		what: 'valor',
		copy: (value: string) => `Copiar ${value}`
	},
	identity: {
		KnownProtocol: 'Endereço que o Elume lista com este nome',
		ContractName: 'O nome do próprio contrato, tirado do código-fonte verificado',
		Ens: 'Um nome ENS que corresponde a este endereço',
		SelfDeclared: 'Um nome que ele mesmo se dá: qualquer um pode usar qualquer nome',
		ExplorerName:
			'O nome que um explorador de blocos dá a ele: declaração do explorador, não conferida aqui',
		unnamed: 'sem nome'
	},
	details: {
		compare: 'Compare com a sua carteira',
		compareLede:
			'A tela de confirmação da carteira deve mostrar exatamente estes valores. Um site pode mostrar uma solicitação ao Elume e enviar outra à carteira: um valor diferente denuncia isso.',
		compareTechnical:
			'Se a carteira também mostra os campos técnicos (uma visão avançada, como os detalhes avançados da MetaMask ou o “View Raw” da Rabby, ou a tela de uma carteira de hardware), eles também precisam ser iguais:',
		compareKey: {
			network: 'Rede',
			from: 'Signatário',
			to: 'Para',
			value: 'Valor',
			calldata: 'Dados da chamada',
			selector: 'Seletor da função',
			verifying: 'Contrato verificador',
			domain: 'Nome do domínio',
			primaryType: 'Tipo principal',
			separator: 'Separador de domínio',
			messageHash: 'Hash da mensagem',
			digest: 'Digest da assinatura',
			digestPrefixed: 'Digest, se a carteira adicionar o prefixo de mensagem',
			digestRaw: 'Digest, se a carteira assinar os bytes como estão',
			entryPoint: 'EntryPoint',
			nonce: 'Nonce',
			data: 'Dados assinados',
			callTo: 'Para',
			callValue: 'Valor'
		},
		compareCall: (n: number) => `Chamada ${p.number(n)}`,
		compareUpgrade:
			'Se a sua carteira avisar que vai transformar a sua conta em conta inteligente, é assim que ela executa este lote: uma mudança à parte na sua conta, que não faz parte desta solicitação.',
		notSet: 'não definido'
	},
	report: {
		stale:
			'A solicitação ou as configurações mudaram depois que este resultado foi gerado. Analise de novo para atualizar.',
		classification: 'Classificação',
		classificationPrefix: 'Classificação: ',
		copyLink: 'Copiar link',
		linkCopied: 'Link copiado',
		atBlock: (n: string) => `Simulado no bloco histórico ${p.number(Number(n))}`,
		atTx: (hash: string) =>
			`Simulado logo antes da transação ${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash}`,
		atClear: 'Limpar o bloco histórico e executar de novo no estado mais recente',
		sections: 'Seções do relatório',
		part: {
			signing: 'O que você está assinando',
			sent: 'O que foi enviado',
			now: 'O que isso faz agora',
			later: 'O que isso permite que outros façam depois',
			unknown: 'O que ainda não se sabe',
			evidence: 'Evidências'
		},
		nextShare: (n: number) => (n === 1 ? 'O seguinte:' : `Os ${p.number(n)} seguintes:`),
		stillChecking: (sections: string[]) =>
			`Ainda conferindo: ${sections.join(' · ')}. As seções vão sendo preenchidas conforme as respostas chegam.`,
		factsFromRequest: 'Fatos lidos na solicitação',
		whatIsSigned: 'O que é assinado',
		notComputed: 'Não calculado (veja abaixo).',
		descriptorSays: 'O que diz o descritor ERC-7730',
		noRendering: 'Nenhuma exibição gerada pelo descritor.',
		seeWhy: 'Veja o motivo nas evidências',
		inferences: 'Inferências (incertas)',
		effects: 'Efeitos (o que a solicitação faz)',
		simulation: 'Simulação',
		nowEmpty:
			'Este relatório não lista nenhum efeito e não tem simulação para esta solicitação. Isso não significa que ela não faça nada: veja o que ainda não se sabe.',
		permissions: 'Permissões concedidas',
		noneInterpreted:
			'O Elume não interpretou nenhuma permissão: veja abaixo o que não pôde ser determinado.',
		chainShows: 'O que a blockchain mostra sobre esta assinatura',
		hooks: 'Hooks indicados no app data da ordem',
		hookBefore: 'Antes das trocas:',
		hookAfter: 'Depois das trocas:',
		hookLine: (gas: string) => `Limite de gás ${gas}; dados da chamada`,
		hookFrom: (dapp: string) => `; de ${dapp}`,
		risks: 'Riscos potenciais',
		noRisks: 'Nenhum encontrado nesta etapa. Isso não significa que a solicitação seja segura.',
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'Nenhum risco potencial listado até agora.',
				notFinished.length ? `Ainda não terminado: ${notFinished.join('; ')}.` : '',
				notChecked.length ? `Não conferido: ${notChecked.join('; ')}.` : '',
				'Isso não significa que a solicitação seja segura.'
			]
				.filter(Boolean)
				.join(' '),
		unknownLede:
			'Tudo o que o relatório não conseguiu estabelecer, reunido de todas as seções. Cada item continua também no seu lugar nas evidências.',
		notFinished: 'Ainda não terminado',
		notCheckedHeading: 'Não conferido',
		undetermined: 'Não determinado, inconclusivo ou não modelado',
		nothingUnknown:
			'Nenhuma seção deste relatório marca algo como não determinado ou inconclusivo. Isso não significa que tudo seja conhecido: leia o escopo.',
		evidenceLede:
			'Cada seção do relatório por inteiro, como o mecanismo de análise a gerou. Cada afirmação acima vem de uma delas.',
		expandAll: 'Expandir tudo',
		collapseAll: 'Recolher tudo',
		request: 'A solicitação',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				n0(facts, { one: 'fato', other: 'fatos' }, 'nenhum fato'),
				risks > 0 ? p.count(risks, { one: 'risco potencial', other: 'riscos potenciais' }) : '',
				effects > 0 ? p.count(effects, { one: 'efeito', other: 'efeitos' }) : '',
				n0(inferences, { one: 'inferência', other: 'inferências' }, 'nenhuma inferência')
			]
				.filter(Boolean)
				.join(' · '),
		showInEvidence: 'Mostrar nas evidências: ',
		notRun: {
			noChainChecked: 'Não conferido: a solicitação não indica a rede.',
			noChainRendered: 'Não exibido: a solicitação não indica a rede.',
			noChainSimulated: 'Não simulado: a solicitação não indica a rede.',
			noChainRead: 'Não lido: a solicitação não indica a rede.',
			skippedSimulation: (why: string) => `Não simulado: ${why}.`,
			skippedChain: (why: string) => `Não lido: ${why}.`,
			hint: 'Informe um ID de rede acima e analise de novo.',
			hintEmbed: 'Envie um ID de rede junto com a solicitação.'
		},
		panel: {
			signature: 'O que esta assinatura permite',
			simulation: 'Simulação',
			chain: 'Lido da blockchain',
			appData: 'O app data da ordem',
			readable: (title: string) => `ERC-7730 · ${title}`
		}
	},
	findings: {
		risks: 'Riscos potenciais',
		noRisks: 'Nenhum encontrado nesta etapa. Isso não significa que a solicitação seja segura.',
		effects: 'Efeitos (o que a solicitação faz)',
		inferences: 'Inferências (incertas)',
		factsContract: 'Fatos estabelecidos sobre este contrato',
		factsDescriptor: 'Fatos sobre o descritor',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				n0(facts, { one: 'fato', other: 'fatos' }, 'nenhum fato'),
				risks > 0 ? p.count(risks, { one: 'risco potencial', other: 'riscos potenciais' }) : '',
				inferences > 0 ? p.count(inferences, { one: 'inferência', other: 'inferências' }) : ''
			].filter(Boolean),
		notCheckedContract:
			'Não conferido: a solicitação não indica a rede. Informe um ID de rede acima e analise de novo.',
		notRenderedReadable:
			'Não exibido: a solicitação não indica a rede. Informe um ID de rede acima e analise de novo.',
		readableMeta: (intent: string) => `“${intent}” · versão de quem escreveu o descritor`,
		noRendering: 'Nenhuma exibição gerada pelo descritor'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'O que é assinado',
				grants > 0 ? p.count(grants, { one: 'permissão', other: 'permissões' }) : '',
				chain ? 'lido da blockchain' : '',
				appData ? 'o app data da ordem' : '',
				unknowns ? 'o que não pode ser determinado' : ''
			].filter(Boolean),
		signed: 'O que é assinado',
		notComputed: 'Não calculado (veja abaixo).',
		grants: 'Permissões concedidas',
		noneInterpreted:
			'O Elume não interpretou nenhuma permissão: veja abaixo o que não pôde ser determinado.',
		risks: 'Riscos potenciais (lidos na mensagem)',
		noRisks: 'Nenhum encontrado na mensagem. Isso não significa que assiná-la seja seguro.',
		chain: 'Lido da blockchain (sem comprovação)',
		notRead: (why: string) => `Não lido: ${why}.`,
		chainFindings: 'O que a blockchain mostra sobre esta assinatura',
		nothingStops: 'Nada que impeça o uso dela.',
		appData: 'O app data da ordem (o que o hash appData assinado indica)',
		askedOutside: 'Consultado fora daqui',
		before: 'Antes das trocas',
		after: 'Depois das trocas',
		appRisks: 'Riscos potenciais (lidos no app data)',
		undetermined: 'Não determinado',
		effects: 'Efeitos da chamada aprovada (o que ela faz, não um risco por si só)',
		unknowns: 'O que não pode ser determinado aqui',
		nothingListed: 'Nada listado.'
	},
	simulation: {
		notSimulated: 'Não simulado',
		notSimulatedNoChain: 'Não simulado: sem rede',
		skipped: (why: string) => `Não simulado: ${why}.`,
		noChain:
			'Não simulado: a solicitação não indica a rede. Informe um ID de rede acima e analise de novo.',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'Como foi a execução',
				n0(
					observed,
					{ one: 'alteração de saldo', other: 'alterações de saldo' },
					'nenhuma alteração de saldo'
				),
				n0(
					movements,
					{ one: 'evento de token', other: 'eventos de token' },
					'nenhum evento de token'
				),
				storage > 0
					? p.count(storage, {
							one: 'alteração de armazenamento',
							other: 'alterações de armazenamento'
						})
					: '',
				created > 0 ? p.count(created, { one: 'contrato criado', other: 'contratos criados' }) : ''
			]
				.filter(Boolean)
				.join(' · '),
		howItRan: 'Como foi a execução',
		problems: 'Problemas observados',
		noProblems: 'Nenhum observado nesta execução.',
		observed: 'Alterações de saldo (observadas no estado simulado)',
		noObserved: 'Nenhuma alteração de saldo observada.',
		movements: 'Movimentações de tokens (como os eventos dos próprios tokens as registram)',
		noMovements: 'Nenhum evento padrão de token.',
		storage: 'Alterações de armazenamento (no estado simulado)',
		created: 'Contratos criados (como a simulação os executou)',
		heuristics: 'Heurísticas (padrões que merecem um olhar, não constatações)',
		noHeuristics: 'Nenhum padrão encontrado. Isso não significa que a solicitação seja segura.',
		unsupported: 'Não simulado, ou aproximado',
		noUnsupported: 'Nada além dos limites indicados abaixo.',
		inferences: 'Premissas, e o que uma simulação não pode prometer',
		col: {
			account: 'Conta',
			asset: 'Ativo',
			change: 'Alteração',
			readFrom: 'Lido em',
			event: 'Evento',
			from: 'De',
			to: 'Para',
			amount: 'Quantidade',
			slot: 'Slot',
			before: 'Antes',
			after: 'Depois',
			holds: 'O que contém',
			address: 'Endereço',
			how: 'Como',
			result: 'Resultado'
		},
		you: '(você)',
		notKnown: 'desconhecido',
		notDerived: 'não derivado',
		token: 'token',
		from: 'de',
		to: 'para',
		more: 'Alterações de armazenamento e contratos criados, nas evidências da simulação'
	},
	args: {
		standing: {
			Reproduced: {
				label: 'Argumentos, decodificados com a ABI reproduzida aqui',
				note: 'Os bytes lidos com os tipos do próprio contrato. O que a chamada faz depende do código.'
			},
			Channel: {
				label:
					'Argumentos, decodificados com a ABI do serviço de código-fonte (não reproduzida aqui)',
				note: 'Os tipos e os nomes são declaração do serviço de código-fonte.'
			},
			Database: {
				label:
					'Argumentos, supondo que a função seja a assinatura encontrada no banco de dados 4byte',
				note: 'Vêm do 4byte, sem nomes: o seletor pode pertencer a outra assinatura de função.'
			},
			ListedCode: {
				label:
					'Argumentos, decodificados com a interface do protocolo que o Elume lista neste endereço',
				note: 'O código aqui é o registrado para esse protocolo, então a interface dele se aplica.'
			}
		},
		none: 'Sem argumentos.',
		name: 'Nome',
		type: 'Tipo',
		value: 'Valor'
	},
	rendering: {
		standing: {
			Attested: {
				label: 'Versão do descritor, atestada por um auditor em que você confia',
				note: 'A atestação vale para o descritor, não para esta solicitação nem para o resultado dela.'
			},
			Unattested: {
				label: 'Prévia: versão do descritor, sem atestação de um auditor em que você confia',
				note: 'Qualquer pessoa pode enviar um descritor ao registro. Leia como uma declaração.'
			},
			Template: {
				label: 'Inferência: modelo ERC-20 do Elume, escolhido pelo seletor da função',
				note: 'Não foi confirmado que o contrato se comporte como um token padrão.'
			}
		}
	},
	form: {
		request:
			'Uma transação, uma solicitação de assinatura ou uma autorização EIP-7702 copiada da carteira',
		placeholder:
			'Cole o que a sua carteira pede para você assinar (uma transação, uma solicitação de assinatura, uma autorização EIP-7702), ou o hash ou o link de uma transação num explorador de blocos',
		local:
			'Sem conectar a carteira, sem chaves. Analisar envia os endereços e a chamada da solicitação aos serviços listados',
		examplesLink: 'Ver exemplos →',
		guide: {
			ask: 'Como copio a solicitação da minha carteira?',
			sent: 'Já enviou? Cole o hash da transação ou a página dela num explorador de blocos (Etherscan, Blockscout, OKLink…): o Elume lê a transação na blockchain e a explica como estava logo antes de entrar num bloco, ou como se fosse enviada agora.',
			hide: 'Ocultar',
			pick: 'Sua carteira',
			transaction: 'Uma transação',
			signature: 'Uma assinatura',
			missing: 'O que a cópia não traz:',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'Clique no ícone de controles deslizantes no canto superior direito (“Show advanced details”); ele fica ativado nas próximas confirmações.',
						'Role até a seção “Data”.',
						'Clique no ícone de copiar da linha “Data”: ele copia todos os dados da chamada (uma chamada que a MetaMask não consegue decodificar aparece em “Hex”). Cole aqui.',
						'O endereço de destino: em “Interacting with”, clique no endereço e depois em “Copy address to clipboard”.'
					],
					sig: [
						'Clique no ícone de copiar da linha “Message” (ele aparece mesmo com a linha recolhida).',
						'Mensagem estruturada: ele copia o objeto EIP-712 inteiro (domain, types, primaryType, message). Cole aqui.',
						'Uma mensagem simples (personal_sign): ele copia o texto decodificado, com os caracteres invisíveis escritos como \\uXXXX, por isso nem sempre são os bytes exatos. Uma “Sign-in request” copia os campos já interpretados (JSON), não o texto original.'
					],
					missing:
						'A cópia de uma transação traz só os dados da chamada. O endereço de destino e a rede não estão nela: o Elume pede o endereço (o passo 4 mostra como copiá-lo) e depois a rede. A quantia de moeda nativa enviada junto também não está nela, e não há campo para ela aqui: veja esse valor na tela da carteira. Uma transação em lote (EIP-7702) não tem “Data” no nível principal: cada chamada tem o seu.'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: [
						'Toque na linha “Advanced details”.',
						'Na janela “Advanced details”, toque no ícone de copiar da linha “Data”. Cole aqui.'
					],
					sig: [
						'Toque na linha “Message”.',
						'Toque no ícone de copiar no topo da janela “Message”: a mensagem estruturada é copiada como o site a enviou. Cole aqui.'
					],
					missing:
						'A cópia de uma transação traz só os dados da chamada: o Elume pede o endereço de destino e a rede; a quantia de moeda nativa enviada junto não está nela, e não há campo para ela aqui. Uma transação EIP-7702 não tem a linha “Data”; um lote mostra o “Data” de cada chamada.'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'Clique em “View Raw >” no canto superior direito do cartão da ação.',
						'A aba DATA é a transação inteira (chainId, from, to, value, data, e o nonce e o gás definidos pela Rabby); HEX traz só os dados da chamada.',
						'Não há botão de copiar na janela: selecione o texto de DATA, copie e cole aqui.'
					],
					sig: [
						'Mensagem estruturada: clique no ícone de copiar ao lado do título “Sign Typed Data”; ele copia exatamente o que o site enviou.',
						'Texto: o ícone de copiar ao lado de “Sign Text” copia o texto decodificado; “View Raw >” → DATA mostra o parâmetro bruto (em geral, hex).',
						'Cole aqui.'
					],
					missing:
						'DATA não deixa nada de fora (o nonce e o gás são os que a Rabby definiu). HEX sozinho traz só os dados da chamada: aí o Elume pede o endereço de destino e a rede, e a quantia de moeda nativa não está neles.'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: [
						'Toque em “View Raw”.',
						'Toque no ícone de copiar de DATA (a transação inteira; HEX traz só os dados da chamada) e cole aqui.'
					],
					sig: [
						'A solicitação tem o título “Sign Typed Data” ou “Sign Text”.',
						'Toque em “View Raw”, depois no ícone de copiar de DATA, e cole aqui.'
					],
					missing:
						'DATA não deixa nada de fora (o nonce e o gás são os que a Rabby definiu). HEX sozinho traz só os dados da chamada: aí o Elume pede o endereço de destino e a rede, e a quantia de moeda nativa não está neles.'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'Abra a transação na fila (ou em “Review details”) e expanda “Transaction details”.',
						'A aba “JSON” tem os campos do SafeTx com um botão de copiar: copie e cole aqui.',
						'A aba “Data” lista To, Value, Data (com botão de copiar), Operation (“0 (call)” / “1 (delegate call)”) e Nonce.',
						'A aba “Hashes” tem “Domain hash”, “Message hash” e “safeTxHash”, cada um copiável: compare-os na etapa ⑤.'
					],
					sig: [
						'Mensagem fora da blockchain (off-chain): clique no botão de copiar ao lado de “Message:”. Cole aqui.',
						'“SafeMessage details” mostra “SafeMessage hash”, “Domain hash” e “Message hash”: compare-os na etapa ⑤.'
					],
					missing: 'O JSON traz só os campos do SafeTx: o endereço do Safe e a rede não estão nele.'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'Abra a aba “Data” (de “Overview / Details / Data”).',
						'Clique em “Copy”: ele copia os dados da chamada. Cole aqui.'
					],
					sig: [
						'Extensão: clique no botão de copiar em “Overview”.',
						'Celular: o cartão “Message” tem “Copy”. Cole aqui.'
					],
					missing:
						'A cópia de uma transação traz só os dados da chamada: o Elume pede o endereço de destino e a rede; a quantia de moeda nativa enviada junto não está nela, e não há campo para ela aqui. O Rainbow no celular não mostra os dados da chamada das transações.'
				}
			},
			other: {
				name: 'Outra carteira',
				says: [
					'Este guia só cobre as carteiras acima, cujos botões de copiar foram conferidos no próprio código delas. Se a sua carteira não oferece nenhum jeito de copiar uma solicitação, o Elume não consegue lê-la antes de você assinar.',
					'O que ainda funciona: depois que a transação for enviada, cole aqui o hash dela ou a página dela num explorador de blocos.',
					'Nunca cole código no console do navegador porque um site ou uma pessoa mandou: é assim que muitos roubos de carteiras começam.'
				],
				docs: 'Para desenvolvedores: capturar uma solicitação na sua própria máquina'
			}
		},
		advanced: 'Configurações avançadas',
		set: {
			chain: (id: string) => `rede ${id}`,
			at: 'estado num ponto definido',
			rpc: 'seu RPC',
			trust: 'confia na verificação do Sourcify ou do Blockscout',
			auditors: 'auditores em que você confia',
			appData: 'app data da ordem'
		},
		contractChecks: 'Conferência dos contratos',
		at: 'Estado num bloco, ou logo antes de uma transação (opcional; vazio: o mais recente)',
		atPlaceholder: 'latest, um número de bloco ou o hash de uma transação',
		atByMoment:
			'Não se aplica a uma transação informada pelo hash: o momento escolhido acima do relatório dela define o estado.',
		rpc: 'Seu RPC para a rede da solicitação (opcional)',
		verify: 'Conferir o código-fonte',
		verifyBrowser: 'sim, compilando neste navegador',
		verifyTrust: 'não: confiar na verificação do Sourcify ou do Blockscout',
		descriptors: 'Descritores ERC-7730',
		auditors: 'Auditores em que você confia (endereços, opcional; ERC-8176)',
		auditorsHint:
			'Por padrão, você não confia em nenhum auditor. Sem um auditor, todo descritor aparece como prévia.',
		appDataLegend: 'O app data de uma ordem da CoW (o documento que ela carrega)',
		appData: 'O documento de app data, se a página que pede a assinatura o mostrar (opcional)',
		appDataHint:
			'Usado só se o keccak256 dele for o appData assinado na ordem. Caso contrário, a API da CoW é consultada apenas com esse hash, e a resposta só é usada se gerar o mesmo hash.',
		inspect: 'Analisar',
		clear: 'Limpar'
	},
	inspect: {
		title: 'Analisar uma solicitação de assinatura',
		metaTitle: 'Analisar uma solicitação de assinatura · Elume',
		badLink:
			'Não foi possível ler a solicitação deste link: a parte depois de #r= está danificada ou cortada. Cole a própria solicitação.',
		description:
			'Cole uma solicitação de assinatura e veja o que ela faz, o que ela permite que outros façam e o que ainda não se sabe, com cada afirmação marcada pelo grau de evidência.'
	},
	privacy: {
		metaTitle: 'Para onde vão os seus dados · Elume',
		title: 'Para onde vão os seus dados',
		description:
			'O que fica no seu navegador quando você analisa uma solicitação, e cada serviço que a página ou o servidor contata, com exatamente o que é enviado.',
		lede: 'O Elume nunca se conecta à sua carteira e nunca precisa das suas chaves. O que você cola fica nesta página até você clicar em Analisar; aí, o que a solicitação menciona é enviado para ler a blockchain, os contratos e as listas. Quem recebe o quê:',
		summary: (data: string) => [
			'Antes de Analisar, as estatísticas de páginas do Elume (tj.appsdata.org): uma visualização para cada página que você abre (o endereço sem a parte depois do #, título, página de origem, idioma, tamanho da tela), nunca o que você cola. A opção para desligar fica abaixo.',
			'Ao Analisar, o relay do Elume (este site, que repassa para a Alchemy): as leituras da blockchain dos endereços envolvidos e a transação inteira (from, to, value, dados da chamada) para a simulação; no caso de um hash de transação, o hash.',
			'Ao Analisar, Sourcify e Blockscout: os endereços envolvidos (código-fonte dos contratos, nomes, perfis de endereço); GoPlus: no máximo quatro endereços citados no relatório, enquanto a opção dela estiver ligada.',
			`Ao Analisar, ${data}: o ID da rede e os endereços dos tokens (nomes, logos); as listas que você mantém ligadas (GitHub, Uniswap) são baixadas inteiras, no máximo uma vez por dia, sem nada da solicitação.`,
			'Só quando você pede: a explicação por IA (openrouter.ai, pelo servidor do Elume) e o login (sub3.dev). A lista completa de hosts está no fim desta página.'
		],
		analytics:
			'As estatísticas (Rybbit, em `tj.appsdata.org`) só carregam no elume.dev, nunca em `/embed`, e estão configuradas para contar apenas visualizações de página: o Elume confere essa configuração antes de carregá-las e, se ela não estiver assim, não as carrega. A gravação de sessão está desativada na tag do script e bloqueada pela política de segurança de conteúdo da página. O script guarda um identificador aleatório de visitante neste navegador (localStorage `rybbit-visitor-id`). Nada é carregado quando o seu navegador envia Global Privacy Control ou Do Not Track; para recusar as estatísticas neste navegador em qualquer outro caso, desligue a opção abaixo.',
		countViews:
			'Contar as minhas visualizações de página nas estatísticas do Elume (este navegador)',
		countViewsOff:
			'Desligado: a partir de agora, este navegador não envia visualizações de página.',
		staysTitle: 'O que fica na página',
		stays: [
			'O relatório é montado neste navegador. O que você cola fica guardado só nesta aba (continua lá se você recarregar, não se fechar a aba).',
			'Um link de relatório (`/inspect#r=…`) leva a solicitação depois do `#`: os navegadores nunca enviam essa parte a um servidor.',
			'O Elume nunca precisa da sua chave privada nem da sua frase de recuperação secreta, e a análise não pede nada à sua carteira. Para entrar com a carteira (opcional), você assina uma única mensagem.',
			'Este navegador guarda o seu fuso horário num cookie (`elume.tz`, só o nome dele, como `America/Sao_Paulo`), enviado a cada página pedida para que os horários que o servidor escreve fiquem no seu fuso. Um idioma que você escolher fica no localStorage (`elume.lang`), só para que o site pare de oferecer outro.'
		],
		rpcTitle: 'A leitura da blockchain',
		rpc: 'Para ler a blockchain, a página envia a chamada (remetente, destinatário, valor, dados da chamada) a um nó RPC: o relay do Elume, por padrão. Se você definir o seu próprio nó em Configurações avançadas, ele é consultado primeiro; se falhar, são consultados o relay do Elume e depois nós públicos.',
		ownRpc: 'Consultar primeiro o seu próprio nó RPC',
		listsTitle: 'Listas de endereços e GoPlus',
		listsLede:
			'Estas opções valem para todas as análises neste navegador e ficam guardadas nele (localStorage). Cada lista é baixada inteira, no máximo uma vez por dia: quem a hospeda vê o seu endereço IP, e nada sobre a solicitação; uma lista desativada não é baixada, e o relatório não confere endereços com ela.',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: 'Lista de tokens, da Uniswap Labs: dá nome aos tokens (símbolo, casas decimais). Vem de tokens.uniswap.org.'
			},
			'safe-deployments': {
				name: 'Safe deployments',
				what: 'Lista de endereços conhecidos, do Safe: os endereços dos contratos do próprio Safe. Vem do GitHub.'
			},
			'uniswap-deployments': {
				name: 'Uniswap deployments',
				what: 'Lista de endereços conhecidos, da Uniswap Labs: os contratos da Uniswap em cada rede. Vem do GitHub, com o ID da rede no nome do arquivo.'
			},
			ofac: {
				name: 'OFAC sanctions',
				what: 'Lista de bloqueio, de 0xB10C: endereços sancionados, gerada toda noite a partir da lista do Tesouro dos EUA. Vem do GitHub.'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: 'Lista de bloqueio, da ScamSniffer: endereços denunciados à ScamSniffer; o arquivo não muda desde fevereiro de 2024. Vem do GitHub.'
			}
		} as Record<string, { name: string; what: string }>,
		goplus: {
			name: 'GoPlus Address Security (serviço da GoPlus)',
			what: 'Serviço de código fechado que responde sem chave de API; a resposta aparece como declaração da GoPlus. Ativado por padrão.',
			sent: 'Enquanto ativado, cada endereço com perfil é enviado à GoPlus em api.gopluslabs.io, junto com o ID da rede: os endereços citados no resumo do relatório e a zona de uma ordem restrita do Seaport, no máximo quatro por análise; nunca a conta do próprio signatário, nem quem implantou um contrato.'
		},
		tokenList: {
			label: 'Sua própria lista de tokens',
			hint: 'Uma URL https de uma lista no formato Uniswap Token Lists. O seu navegador a baixa no máximo uma vez por dia; o host dela vê o seu endereço IP, nada sobre a solicitação.',
			invalid: 'Não foi salva: a URL precisa começar com https:// e indicar um host.',
			save: 'Salvar',
			remove: 'Remover'
		},
		profiles:
			'Não dá para desligar os perfis de endereço: cada endereço com perfil vai para a instância do Blockscout da rede, e cada contrato com perfil vai para o Sourcify (veja a tabela abaixo).',
		saved: 'Salvo. Vale a partir da próxima análise.',
		hostsTitle: 'Todos os serviços que o site ou uma análise podem contatar',
		hosts:
			'A mesma lista que o servidor publica em `/api/v1/config`: mantida num só lugar do código e comparada, em testes, com os hosts que o mecanismo de fato contata.',
		cols: { host: 'Host', use: 'Para quê', sends: 'O que é enviado', when: 'Quando, e de onde' },
		side: {
			browser: 'o seu navegador',
			server: 'o servidor do Elume',
			both: 'o seu navegador ou o servidor do Elume'
		} as Record<string, string>,
		aiTitle: '“Explicar em linguagem simples”',
		ai: (provider: string, writer: string, verifier: string) =>
			`“Explicar em linguagem simples” envia o relatório, que inclui o seu endereço e os dados da chamada, ao servidor do Elume, que o repassa via ${provider} ao modelo que escreve a explicação (${writer}) e ao modelo que a confere (${verifier}).`,
		aiOff: 'Este servidor não oferece explicações em linguagem simples.',
		aiUnknown:
			'Não foi possível obter as configurações do servidor, então esta página não sabe dizer quais modelos o “Explicar em linguagem simples” usa.',
		aiCache:
			'As linhas de explicação conferidas ficam em cache no servidor por até 7 dias, identificadas por um hash das evidências, sem nenhum dado de conta.',
		csp: 'A política de segurança de conteúdo da página não restringe as conexões a estes hosts: isto diz o que a página faz, não o que ela está impedida de fazer.'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: 'Aprovação de token sem limite',
				blurb:
					'A aprovação (approve) de USDC assinada durante o sequestro do front-end da Curve (agosto de 2022), simulada no estado atual da blockchain.'
			},
			'permit2-approve': {
				title: 'Aprovação via Permit2 para um endereço desconhecido',
				blurb:
					'Permit2.approve de USDC: o maior valor possível, sem expiração, para um endereço de teste.'
			},
			'uniswapx-order': {
				title: 'Ordem da UniswapX',
				blurb:
					'Uma ordem real da UniswapX no formato Dutch V2 (leilão holandês), assinada via Permit2 e executada na rede principal do Ethereum.'
			},
			'cow-hooks': {
				title: 'Ordem da CoW com hooks',
				blurb:
					'Uma ordem real do CoW Protocol cujo app data indica hooks; o documento é buscado pelo hash.'
			},
			eip7702: {
				title: 'Delegação EIP-7702',
				blurb:
					'Uma conta delegando o seu código a um contrato de 29 bytes, simulada na posição da própria transação.'
			},
			userop: {
				title: 'Operação de usuário ERC-4337',
				blurb:
					'Uma conta inteligente enviando USDC, com uma assinatura que a própria conta não aceita.'
			},
			'safe-multisend': {
				title: 'Transação do Safe',
				blurb:
					'Um lote real do Safe{Wallet} (MultiSend) como um proprietário o assina, reconstruído a partir da execução na mainnet.'
			},
			'personal-sign': {
				title: 'Entrar com Ethereum',
				blurb: 'Uma mensagem de login via personal_sign (formato EIP-4361).'
			}
		}
	},
	landing: {
		metaTitle: 'Elume · Entenda o que você assina',
		description:
			'O Elume explica solicitações de assinatura do Ethereum com afirmações marcadas pelo grau de evidência: o que você assina, o que isso permite que outros façam e o que ainda não se sabe. O Elume não diz se você deve assinar.',
		title: 'Entenda o que você assina.'
	},
	ai: {
		auto: 'Explicar automaticamente',
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? 'Explicado automaticamente' : 'A explicação da IA foi gerada automaticamente'}${billed && n ? `; cada explicação gerada usa ${pts(n)}` : ''}`,
		askEachTime: 'Perguntar toda vez',
		dismiss: 'Continuar explicando automaticamente (ocultar este aviso)',
		no: 'Não',
		gate: {
			line: (n: number | null) =>
				n
					? `A explicação da IA exige entrar com a carteira · ${pts(n)} por solicitação`
					: 'A explicação da IA exige entrar com a carteira',
			go: 'Entrar e explicar',
			details: 'Detalhes',
			points: [
				'Você assina uma mensagem de login no sub3.dev com a sua carteira; não custa nada',
				'Este relatório (com o seu endereço) é enviado ao Elume e aos modelos de IA',
				'Todo o resto no navegador é gratuito, sem login'
			],
			privacy: 'Para onde vão os seus dados'
		},
		costTag: (n: number) => pts(n),
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) =>
			`O que é enviado: este relatório, que contém o seu endereço e os dados da chamada (nunca as suas chaves). Ele vai para o servidor do Elume, que o repassa ${ai?.provider ? `via ${ai.provider} ` : ''}${ai?.writer ? `ao modelo que escreve a explicação (${ai.writer})` : 'ao modelo que escreve a explicação'} e ${ai?.verifier ? `ao modelo que a confere (${ai.verifier})` : 'ao modelo que a confere'}.`,
		sendGo: 'Enviar e explicar',
		signin: {
			what: 'O login é feito pelo sub3.dev, o serviço de login e pagamento que o Elume usa: sua carteira mostra uma mensagem de login para assinar (uma assinatura que você pode colar aqui e analisar antes). Entrar não custa nada.',
			window:
				'O botão abre uma nova janela no sub3.dev. Depois de entrar, você volta para cá e a explicação começa.',
			cost: (n: number) =>
				`Uma explicação em linguagem simples de uma solicitação usa ${pts(n)} (os pontos vêm com o plano); se nenhuma explicação for gerada, nenhum ponto é usado.`,
			free: 'Analisar no navegador é gratuito e não exige login.',
			go: 'Entrar com o sub3 e explicar',
			back: 'Login feito com o sub3: explicando agora.'
		},
		cancel: 'Cancelar',
		waiting: 'Aguardando o relatório terminar…',
		noPoints:
			'Seus pontos acabaram. Compre um pacote de pontos ou aguarde o próximo ciclo do seu plano.',
		noPlan: (frozen: number) =>
			`Você não tem um plano ativo, e os pontos só podem ser usados com um plano. Contrate um primeiro.${frozen > 0 ? ` Assim, ${frozen === 1 ? 'o ponto que você tem volta a ficar disponível' : `os ${p.number(frozen)} pontos que você tem voltam a ficar disponíveis`}.` : ''}`,
		subscribe: (price: string) => `Contratar plano · ${price} por mês`,
		buy: (price: string) => `Comprar pacote de pontos · ${price}`,
		yourAccount: 'Sua conta',
		tooMany: (seconds?: number) =>
			seconds
				? `Solicitações demais. Tente de novo em ${p.number(seconds)} s.`
				: 'Solicitações demais. Tente de novo daqui a pouco.',
		notConfigured:
			'As explicações em linguagem simples não estão disponíveis neste servidor agora.',
		noAnswer:
			'O servidor do Elume não respondeu. Veja se a sua internet está funcionando e tente de novo.',
		retry: 'Tentar de novo',
		ownWording: 'texto do próprio relatório',
		recorded: 'Esta explicação da IA foi gravada junto com o caso',
		cost: (n: number) =>
			`A explicação de uma solicitação usa ${pts(n)}; se nenhuma explicação for gerada, nenhum ponto é usado. Abrir a mesma solicitação de novo no mesmo dia mostra o último resultado e não usa nenhum ponto.`,
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? 'Esta solicitação já foi contada nas últimas 24 horas: nenhum ponto usado.'
				: c.kind === 'plan' || c.kind === 'pack'
					? `${c.points === 0 ? 'Nenhum ponto usado' : c.points === 1 ? 'Foi usado 1 ponto' : `Foram usados ${pts(c.points)}`}${c.kind === 'plan' ? ' do seu plano' : ' de um pacote de pontos'}${typeof c.left === 'number' ? `; ${c.left === 0 ? 'não sobrou nenhum' : c.left === 1 ? 'resta 1' : `restam ${p.number(c.left)}`}` : ''}.`
					: ''
	},
	sandbox: {
		badge: 'Sandbox — dinheiro de teste',
		hint: 'A cobrança usa o sandbox do sub3: USDC de teste na Arc Testnet'
	},
	account: {
		metaTitle: 'Conta · Elume',
		title: 'Conta',
		lede: 'Analisar no navegador é gratuito e não exige conta: colar uma solicitação, o relatório completo, a simulação, as evidências, os links diretos e o embed. A conta serve só para a explicação em linguagem simples e para a API HTTP.',
		yours: 'Sua conta',
		unavailableTitle: 'Não disponível aqui',
		unavailable:
			'As contas não estão configuradas neste servidor. Para analisar, você não precisa de uma:',
		inspectLink: 'analise uma solicitação',
		offTitle: 'A cobrança está desligada neste servidor',
		off: 'Um ambiente de desenvolvimento local: a API e as explicações estão abertas, com uma identidade fixa de desenvolvimento.',
		signInTitle: 'Entrar',
		signInText:
			'O sub3 é o serviço de login e pagamento que o Elume usa. Entrar por ele já é uma assinatura: sua carteira mostra uma mensagem de login, que você pode colar aqui e analisar antes. Sem transação, sem custo, e o Elume nunca vê uma chave. A sessão fica guardada neste navegador por até sete dias.',
		signIn: 'Entrar com o sub3',
		freeNote:
			'Analisar no seu navegador é gratuito e não exige login; a explicação da IA e as análises pela API usam pontos.',
		signedIn: 'Conectado',
		confirming: 'Confirmando o endereço com o servidor…',
		validUntil: (when: number) => `Sessão válida até ${d.time(when)}.`,
		refresh: 'Atualizar',
		signOut: 'Sair',
		plan: 'Plano e pontos',
		activeUntil: (end: number) => `ativo até ${d.day(end)}`,
		ended: (end: number) => `encerrado em ${d.day(end)}`,
		noPlan: 'Nenhum plano.',
		balance: (n: number) =>
			n === 0
				? 'Nenhum ponto restante'
				: n === 1
					? 'Resta 1 ponto'
					: `Restam ${p.number(n)} pontos`,
		planPart: (n: number, end: number | null) =>
			n === 1
				? `Desses, 1 é do plano deste ciclo e expira ${end ? `em ${d.day(end)}` : 'com o ciclo'}.`
				: `Desses, ${p.number(n)} são do plano deste ciclo e expiram ${end ? `em ${d.day(end)}` : 'com o ciclo'}.`,
		frozen: (n: number) =>
			n === 1
				? 'Você tem mais 1 ponto, que só pode ser usado com um plano ativo.'
				: `Você tem mais ${p.number(n)} pontos, que só podem ser usados com um plano ativo.`,
		rule: (n: number) =>
			`Analisar no seu navegador não usa pontos. Uma explicação da IA de uma solicitação usa ${pts(n)}, e o mesmo vale para analisar uma solicitação pela API. Abrir a mesma solicitação de novo no mesmo dia mostra o último resultado e não usa nenhum ponto; gerar o resultado de novo usa ${morePts(n)}. Se der erro, nenhum ponto é usado.`,
		autoExplain: (n: number) =>
			`Explicar automaticamente com IA quando um relatório abrir (${pts(n)} por solicitação)`,
		pending: 'Um pagamento ainda está sendo confirmado.',
		buyTitle: 'Plano e pacotes de pontos',
		buyText: (sandbox: boolean) =>
			`Pago em USDC pelo checkout hospedado do sub3${sandbox ? ', numa rede de teste com USDC de teste' : ''}. O Elume adiciona os pontos assim que o pagamento é confirmado na blockchain.`,
		planEyebrow: 'Plano',
		planPoints: (n: number) => `${pts(n)} por ciclo`,
		packEyebrow: 'Pacote de pontos',
		perMonth: 'por mês',
		packTitle: (n: string) => (n === '1' ? '1 ponto' : `${n} pontos`),
		packNeedsPlan: 'Os pacotes de pontos complementam um plano: contrate um plano primeiro.',
		renew: 'Renovar',
		subscribe: 'Contratar',
		buy: 'Comprar',
		freeTitle: 'Grátis, sem conta',
		free: [
			'O relatório completo de qualquer solicitação: classificação, contratos e código-fonte, argumentos, descritores ERC-7730, leituras da blockchain, a simulação e tudo o que não pôde ser determinado.',
			'Links diretos para um relatório (`/inspect#r=…`) e o relatório incorporável (`/embed`) para carteiras e dapps.',
			'O relatório é montado no seu navegador, que lê a blockchain por um nó RPC. A API está descrita na documentação.'
		],
		docsLink: 'a documentação para desenvolvedores',
		apiError: {
			invalid_request: 'O servidor não aceitou a solicitação.',
			sign_in: 'Entre de novo.',
			payment_required: 'Você precisa de pontos para isso.',
			not_found: 'Não disponível neste servidor.',
			too_large: 'O relatório é grande demais para enviar.',
			rate_limited: 'Solicitações demais. Tente de novo daqui a pouco.',
			not_configured: 'Não disponível neste servidor.',
			upstream: 'Um serviço do qual o servidor depende não respondeu. Tente de novo daqui a pouco.',
			network: 'O servidor não respondeu.',
			other: (status: number) => `O servidor respondeu com um erro (HTTP ${status}).`,
			saidBy: { server: 'texto do próprio servidor', browser: 'texto do próprio navegador' }
		},
		notice: {
			expired: 'Sua sessão expirou ou não é mais válida. Entre de novo.',
			explainExpired: 'Sua sessão expirou. Entre de novo para pedir a explicação.',
			invalid: 'Sessão inválida. Entre de novo.',
			mismatch: 'Não foi possível confirmar o login para este endereço. Entre de novo.',
			notConfigured: 'O login não está configurado neste servidor.',
			wrongSite: 'Esse link não leva ao site do sub3 deste servidor.',
			confirmed: 'Pagamento confirmado.',
			confirming: 'Pagamento recebido, aguardando confirmação…',
			stillConfirming:
				'Ainda em confirmação. Atualize daqui a um minuto: o pagamento aparece aqui assim que for confirmado.',
			closed: 'A janela do sub3 foi fechada antes de terminar.',
			cancelled: 'Cancelado.',
			ignored:
				'Esta página ignorou um resultado de login ou de pagamento que ela não tinha pedido.',
			sub3: 'O sub3 parou antes de terminar.',
			sub3By: 'texto do próprio sub3',
			audience: (origin: string, audience: string) =>
				`O login deste site não é feito neste endereço (${origin}). Para entrar, abra o site em ${audience}.`
		}
	},
	embed: {
		metaTitle: 'Relatório do Elume',
		open: 'Abrir no Elume',
		waiting: 'Aguardando uma solicitação.',
		waitingHint:
			"Envie uma no fragmento da URL (`#r=…`) ou com `postMessage({ type: 'elume:inspect', request })`.",
		foot: 'Explicamos o que você assina e mostramos o que isso faz.'
	},
	docs: {
		metaTitle: 'Desenvolvedores · Elume',
		description:
			'O Elume para agentes e desenvolvedores de apps: a API HTTP, os pacotes de pontos via x402, o relatório incorporável, os links diretos e o modelo de evidências.',
		eyebrow: 'Para agentes e desenvolvedores de apps',
		title: 'Desenvolvedores',
		lede: 'Um só mecanismo, duas formas de acesso: o relatório gratuito no navegador (também como embed e por link direto) e uma API HTTP para agentes e backends, que usa pontos. Os agentes podem ler tudo o que está abaixo numa só requisição em `/llms.txt`, e o esquema legível por máquina em `/api/v1/openapi.json`.',
		shortcut: 'Na página Analisar, pressione ⌘/Ctrl + Enter para analisar.',
		server: 'Este servidor',
		billing: 'cobrança',
		billingMode: {
			live: 'em produção',
			sandbox: 'sandbox',
			off: 'desligada',
			unconfigured: 'não configurada'
		},
		colon: ': ',
		sentenceGap: ' ',
		aiAvailable: 'Explicação da IA',
		available: 'disponível',
		notConfigured: 'não configurada',
		prices: (n: number) => `preço: ${pts(n)} por solicitação`,
		notAvailable: 'API paga não disponível aqui: ',
		onPage: 'Nesta página',
		toc: {
			evidence: 'O modelo de evidências',
			deepLink: 'Links diretos',
			capture: 'Capturar uma solicitação (desenvolvedores)',
			embed: 'Incorporar o relatório',
			api: 'API HTTP',
			x402: 'Pagamento por agentes (x402)',
			errors: 'Erros'
		},
		evidenceText:
			'Um relatório é um conjunto de afirmações: fatos (um rótulo e um valor) e constatações (um título e um detalhe), classificados como fatos, efeitos, riscos potenciais, inferências e itens não determinados. Cada uma traz um `basis`: o grau de evidência, ou seja, de onde vem o que ela afirma. Nenhum campo dá um veredito sobre a solicitação; não deduza um a partir deles.',
		evidencePoints: [
			'Da mais forte para a mais fraca: Verified, Rpc, Claim, Simulated, Inference, Inconclusive. Uma afirmação apoiada em várias vale tanto quanto a mais fraca.',
			'Uma seção ainda em execução está pendente; partes pendentes, puladas ou não conferidas são não determinadas, nunca “nenhum”.',
			'Todo relatório traz também um `gist`: a lista curta, gerada pelo próprio mecanismo, do que a solicitação faz e permite; cada item repete uma afirmação do relatório, com o grau de evidência dela.',
			'E um `brief`: a leitura simples em forma de dados, cada linha um id com slots marcados por papel e condições. Mostre todas as condições de uma linha, ou não mostre a linha. Os slots e as condições de cada id: `/api/v1/brief-table.json`.',
			'A explicação da IA é uma reformulação: cada frase cita ids de evidência (`E1`, `E2`, …, de `evidence`), traz o fundamento mais fraco entre eles e é descartada se não citar nada ou se der um veredito.'
		],
		deepLinkText:
			'Crie um link direto para um relatório: `/inspect#r=<JSON em base64url>`, com `{ request, chain?, at?, appData? }`. O fragmento em si nunca é enviado a um servidor; o navegador de quem abre o link monta o relatório e, para ler a blockchain, envia a chamada e os endereços a um nó RPC (o relay do Elume, por padrão) e a registros públicos. Comece o caminho com o prefixo de um idioma para escolhê-lo (`/zh-hans/inspect#r=…` para chinês simplificado). O botão “Copiar link” de um relatório cria um.',
		deepLinkCode: 'Montar um link direto',
		captureText:
			'Para desenvolvedores que testam o próprio site na própria máquina, com uma carteira que não copia solicitações: no console de desenvolvedor dessa página, antes de clicar no botão do site, execute a linha abaixo. Cada solicitação que o site faz à carteira passa a aparecer no log como JSON; cole no Elume a linha com eth_sendTransaction, wallet_sendCalls, eth_signTypedData_v4 ou personal_sign. Faça isso só num site que você controla, e nunca execute código que outra pessoa mandar.',
		captureCode: 'Registrar o que uma página pede à carteira',
		captureCaveats: [
			'Isso mostra o que o site enviou, não o que a carteira vai assinar: a carteira pode mudar o nonce e o gás.',
			'Se nada aparecer no log, o site pode estar usando outro objeto de provedor (EIP-6963).',
			'A aba Network não mostra as solicitações à carteira (elas passam por mensagens dentro da página): um eth_estimateGas ou eth_call ali é só a estimativa do próprio site.'
		],
		embedText:
			'`/embed` é o relatório sem o site em volta, para um iframe numa carteira ou num dapp. Ele monta o relatório no navegador do usuário final (lendo a blockchain por um nó RPC, o relay do Elume por padrão) e é gratuito. Envie a solicitação pelo fragmento (como acima, `/embed#r=…`) ou por mensagem:',
		embedCode: 'Incorporar e se comunicar com ele',
		embedTable: {
			message: 'Mensagem',
			direction: 'Direção',
			body: 'Conteúdo',
			toFrame: 'para o frame',
			fromFrame: 'do frame',
			inspect: '`request` (objeto ou texto exato), `chain?`, `at?`, `appData?`, `lang?`',
			ready: 'está ouvindo',
			report: '`report`: o resultado do mecanismo em JSON simples, quando todas as seções terminam',
			resize: '`height` em pixels CSS'
		},
		embedNote:
			'Só as mensagens da janela que incorpora são lidas; a primeira fixa a origem dela, e `elume:report` e `elume:resize` vão só para essa origem. Uma solicitação enviada só pelo fragmento é mostrada, mas nenhum relatório é postado. Adicione `?theme=light` ou `?theme=dark` para fixar o tema, e `?lang=zh` (por exemplo) para o idioma.',
		apiText:
			'JSON na entrada e na saída, CORS aberto, inteiros grandes como strings decimais. O servidor roda o mesmo mecanismo do navegador, com duas diferenças que ele informa em `meta`: roda no servidor (`ranOn`) e nunca compila código-fonte de contratos, então vale a verificação do serviço de código-fonte (`sources: "trusted-channel"`).',
		configNoteStrong: 'Depende da configuração do servidor.',
		configNote:
			'Os endpoints pagos precisam da cobrança do sub3 configurada (em produção ou sandbox); sem ela, respondem `503 not_configured`. Com a cobrança desligada (só em desenvolvimento local), ficam abertos. A explicação também precisa de um modelo de linguagem configurado (`ai` em `/api/v1/config`).',
		endpoints: {
			endpoint: 'Endpoint',
			auth: 'Autenticação',
			what: 'O que faz',
			public: 'público',
			bearerOrX402: 'Bearer (pacotes de pontos via x402)',
			bearer: 'Bearer',
			config: 'Modo de cobrança, site e produto do sub3, se a IA está disponível, preços.',
			inspect:
				'Um relatório para uma solicitação; com `explain: true`, também uma explicação, sem custo adicional.',
			explain:
				'Uma explicação de um relatório (vindo do navegador ou do inspect). As evidências são recalculadas no servidor.',
			account: 'Plano, pontos e links de compra.',
			openapi: 'O esquema.'
		},
		inspectTitle: 'Inspect',
		inspectText:
			'Campos opcionais: `chain` (se a solicitação não indicar a rede), `at` (`"latest"`, um número de bloco ou o hash de uma transação: o estado logo antes dela), `rpc` (só https), `appData` (o documento de uma ordem da CoW, bytes exatos), `auditors` (endereços de auditores ERC-8176), `explain`, `locale`.',
		request: 'Solicitação',
		deadline:
			'Se o tempo limite interromper a execução, a resposta ainda é 200, com `meta.complete: false` e as seções não terminadas em `meta.pending`: elas não foram determinadas, o que é diferente de estarem ausentes.',
		explainTitle: 'Explain',
		signInTitle: 'Login',
		signInText:
			'A identidade é um token de sessão do sub3 (um JWT EdDSA cujo audience, `aud`, é esta origem), enviado como `Authorization: Bearer`. Pessoas obtêm um no login hospedado do sub3 (a página da conta faz isso); agentes que só têm a chave de uma carteira seguem o login sem interface descrito em `/llms.txt`.',
		x402Cost: (n: number) =>
			`Custo: ${pts(n)} por solicitação (inspect, com ou sem \`explain\`; ou explain). Os pontos do plano são usados primeiro, depois os dos pacotes de pontos, que complementam um plano e só podem ser usados enquanto houver um plano ativo. Uma execução que falha ou não gera resultado não usa pontos. A mesma solicitação enviada de novo no mesmo dia devolve o resultado guardado da última vez (\`meta.stored\`) e não usa nenhum ponto; para gerar de novo, envie \`fresh: true\`, por ${morePts(n)}.`,
		x402Steps: [
			'Chame a API. Sem pontos, ela responde `402 payment_required`: com `reason: "no_points"`, links de `purchase` (os recursos x402 do sub3 para pacotes de pontos) e um `checkout` hospedado; ou, sem plano ativo, com `reason: "no_plan"` e a página hospedada `subscribe` do plano, para uma pessoa.',
			'Se `pending` > 0, há um pagamento ainda em confirmação: espere e tente de novo; não pague outra vez.',
			'Caso contrário, faça GET em uma `purchase[].url` com um cliente x402 (esquema `exact`). O sub3 liquida o pagamento e responde com o pedido.',
			'Repita a mesma solicitação (uma `Idempotency-Key` garante uma única cobrança). O Elume lê o pedido no sub3 e adiciona os pontos dele exatamente uma vez.'
		],
		x402More: 'Os passos exatos, os cabeçalhos e as regras de nova tentativa estão em `/llms.txt`.',
		errorsShape: '`{ "error": "<para pessoas>", "code": "<para programas>" }`',
		errorCols: { status: 'Status', code: 'Código', meaning: 'Significado' },
		errors: {
			invalid_request: 'O corpo da requisição não é uma solicitação que esta API consiga ler.',
			sign_in: 'O token está ausente, expirou ou é de outra origem.',
			payment_required:
				'Não há pontos para usar: acabaram (`no_points`) ou não há plano ativo (`no_plan`); a resposta diz o que comprar.',
			too_large: 'O corpo é grande demais.',
			conflict:
				'A mesma solicitação já está em execução para esta conta; tente de novo quando ela terminar.',
			rate_limited:
				'Solicitações demais desta conta ou deste endereço em pouco tempo (inspect e explain contam igual); espere os segundos indicados em `Retry-After`.',
			unfaithful:
				'Nenhuma explicação passou pela conferência com as evidências. Nenhum ponto usado.',
			not_configured:
				'Não configurado aqui, ou o sub3 / o modelo não respondeu: não se sabe, e nunca significa “não pago”.'
		}
	},
	error: {
		notFoundTitle: 'Página não encontrada',
		notFound: 'Não há nenhuma página neste endereço.',
		noCase: 'Não há nenhum caso neste endereço.',
		failedTitle: 'Não foi possível mostrar esta página',
		failed: 'Algo deu errado ao mostrá-la. Recarregar a página pode resolver.',
		status: (code: number) => `Erro ${code}`,
		metaTitle: (title: string) => `${title} · Elume`,
		inspect: 'Analisar uma solicitação',
		cases: 'Ver os casos'
	}
};
