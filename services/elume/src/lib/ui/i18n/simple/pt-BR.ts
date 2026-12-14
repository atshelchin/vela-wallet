/**
 * Modo simples em português do Brasil: as legendas em volta do desenho, o seletor de redes, as
 * telas de erro e as ferramentas. As frases em si vêm do resumo do núcleo
 * (src/lib/brief/words.pt-BR.ts). Os termos do glossário (permissão de gasto, assinatura,
 * simulação, contrato…) são os mesmos de glossary/pt-BR.ts, para o sublinhado encontrá-los.
 */
import { sayIn } from '#lib/locale/text/say.ts';
import type { SimpleMessages } from './types.ts';
import { pluralFor } from '../format.ts';

const p = pluralFor('pt-BR');
/** Em pt-BR, 0 cai em "one": cada contagem que pode ser 0 tem sua frase própria. */
const many = (n: number, one: string, other: string) => `${p.number(n)} ${n === 1 ? one : other}`;

export const simplePtBr: SimpleMessages = {
	code: 'pt-BR',
	mode: { label: 'Modo', simple: 'Simples', pro: 'Pro' },
	// Depois de um número: "0,5 ETH (moeda nativa desta rede)"; sem rede, "0,5 em moeda nativa".
	native: (s) => (s ? `${s} (moeda nativa desta rede)` : 'em moeda nativa'),
	nativeAlone: 'moeda nativa',
	/** An array argument by its length ("3 items"). */
	arrayItems: (n) => sayIn('pt-BR', '{n} {n|one:item|many:itens|other:itens}', { n }),
	tokenPending: 'um token (lendo o nome)',
	kindPlain: {
		Transaction: 'Transação',
		'Typed data (EIP-712)': 'Mensagem para assinar',
		'Message (personal_sign)': 'Mensagem para assinar',
		'Raw signature (eth_sign)': 'Mensagem para assinar',
		'ERC-4337 user operation': 'Operação de conta inteligente',
		'Batch of calls (EIP-5792)': 'Lote de chamadas',
		'EIP-7702 authorization': 'Autorização EIP-7702'
	},
	backToSimple: 'Voltar ao modo simples',
	safeLater: {
		revoke:
			'Assinar, por si só, não muda nada; quando o Safe executar a transação, a permissão é revogada.',
		grant:
			'Assinar, por si só, não muda nada; a permissão passa a valer quando o Safe executar a transação.',
		control:
			'Assinar, por si só, não muda nada; o controle é transferido quando o Safe executar a transação.',
		moves:
			'Assinar, por si só, não muda nada; os ativos se movimentam quando o Safe executar a transação.'
	},
	safe: 'Safe ',
	standing: {
		expired: (d) =>
			`Esta assinatura expirou${d ? ` (prazo: ${d})` : ''}: no estado atual da blockchain, ela não pode mais ser usada.`,
		nonceUsed:
			'O nonce desta assinatura já foi usado: no estado atual da blockchain, ela não pode mais ser usada.',
		// O motivo do núcleo é técnico: ele aparece em "O que observar", em palavras simples.
		notYet: (why) =>
			why
				? `Esta assinatura ainda não tem efeito: ${why}.`
				: 'Esta assinatura ainda não tem efeito.',
		ignored: () => 'A rede ignoraria esta delegação: ela não tem efeito (o motivo está abaixo).',
		reasons: {
			NoApprovalToPermit2: 'o signatário ainda não aprovou o Permit2 para este token',
			NoApprovalToConduit: 'o que ela entrega não está aprovado para o Seaport (ou o conduit dele)',
			NotOwner: 'o signatário não é o dono desses itens',
			EarlierNonce: 'uma assinatura com um nonce anterior ainda não foi usada'
		},
		was: ' O que ela diz: ',
		ifEffective: ' Se tivesse efeito: ',
		caption: {
			Expired: 'expirada: não pode mais ser usada',
			NonceUsed: 'nonce usado: não pode mais ser usada',
			NotYetEffective: 'ainda sem efeito',
			Ignored: 'ignorada pela rede'
		}
	},
	skipped: (w) =>
		({
			simulated: 'Nesta análise, nenhuma simulação foi feita (o motivo está no modo Pro).',
			read: 'Nesta análise, nada foi lido da blockchain (o motivo está no modo Pro).',
			checked: 'Nesta análise, o contrato não foi conferido (o motivo está no modo Pro).',
			rendered: 'Nesta análise, nenhum descritor de carteira foi usado (o motivo está no modo Pro).'
		})[w],
	moreItems: (n) =>
		n === 1 ? 'Mais 1 item nesta solicitação' : `Mais ${p.number(n)} itens nesta solicitação`,
	fewer: 'Mostrar menos',
	watch: 'O que observar',
	moreArgs: (n) => (n === 1 ? 'Mais 1 argumento' : `Mais ${p.number(n)} argumentos`),
	watchMore: (n) => `mais ${p.number(n)}`,
	means: 'O que isso significa',
	unsure: (n) =>
		n === 1
			? 'Uma coisa que o Elume não conseguiu determinar'
			: `${p.number(n)} coisas que o Elume não conseguiu determinar`,
	checking: 'Ainda conferindo: isto pode mudar.',
	howKnown: 'Como o Elume sabe disso?',
	failsCaption: 'Falha na simulação',
	unglossedUnknown: (n) =>
		n === 1
			? 'Um deles ainda não tem explicação em palavras simples: veja no modo Pro'
			: `${p.number(n)} deles ainda não têm explicação em palavras simples: veja no modo Pro`,
	signingMovesNothing: 'assinar isto, por si só, não movimenta nenhum ativo',
	noBrief:
		'Esta gravação não tem leitura em palavras simples: o mecanismo ainda não gerava essa leitura quando a gravação foi feita.',
	unglossed: (n) =>
		n === 1
			? 'Mais uma constatação que o Elume ainda não explica em palavras simples'
			: `Mais ${many(n, 'constatação', 'constatações')} que o Elume ainda não explica em palavras simples`,
	raw: {
		raw: 'Solicitação original',
		reading: 'Leitura do Elume',
		label: 'Mostrar',
		formatted: 'Como foi colada, organizada para leitura',
		expand: 'Expandir',
		collapse: 'Recolher',
		copy: 'Copiar solicitação',
		typed: 'Mensagem estruturada, expandida',
		typedNote:
			'A mesma mensagem, só com outro recuo para facilitar a leitura: o texto da mensagem estruturada em params, lido e reformatado.',
		copyTyped: 'Copiar mensagem estruturada'
	},
	legend: {
		solid: 'linha cheia: acontece quando a transação é incluída num bloco',
		dashed: 'tracejada: pode acontecer depois'
	},
	flow: {
		label: 'Quem recebe o quê',
		you: 'Você',
		yourAccount: 'Sua conta',
		yourAsset: (s) => `Seu saldo de ${s}`,
		ownedAsset: (o, s) => `${s} da conta ${o}`,
		someone: 'Alguém',
		anyone: 'Quem executar a ordem',
		newContract: 'Novo contrato',
		canUse: 'pode gastar',
		unlimited: 'sem limite',
		upTo: (a) => `até ${a}`,
		forever: 'sem data de validade',
		until: (d) => `válida até ${d}`,
		once: 'uma vez',
		control: 'controle',
		signIn: 'login',
		signature: 'assinatura',
		call: 'chamada',
		deploy: 'implantação',
		revoke: 'acesso revogado',
		about: 'cerca de',
		atLeast: 'pelo menos',
		nothingMoves: 'Nada sai da sua carteira quando você assina.',
		nothingMovesAccount: 'Nada sai daquela conta quando a transação é executada.',
		hookBefore: 'antes da troca',
		hookAfter: 'depois da troca',
		runsCode: 'executa esse código como a própria conta',
		items: (n, k) =>
			`${many(n, 'item', 'itens')}${k ? ` (${many(k, 'coleção', 'coleções')})` : ''}`,
		knownCaption: {
			listed: 'código igual ao registrado',
			differs: 'código diferente do registrado',
			source: 'nome tirado do código-fonte',
			unnamed: 'o Elume não conhece este endereço'
		}
	},
	network: {
		ask: 'Esta solicitação não indica a rede: escolha uma para simular',
		anyChain:
			'Esta autorização tem ID da rede 0: vale em qualquer rede em que o nonce da conta corresponda. Escolha a rede em que ela vai ser simulada',
		more: 'Mais',
		fewer: 'Menos',
		other: 'Outra',
		chainId: 'ID da rede',
		rpc: 'URL do RPC (opcional)',
		run: 'Simular',
		last: (name) => `Usada por último: ${name}`,
		useLast: (name) => `Simular na rede ${name}`,
		change: 'Trocar',
		chosen: (name) => `Rede escolhida por você: ${name}`,
		linked: (name) => `Rede definida pelo link que você abriu: ${name}`,
		recorded: (name) => `Rede da gravação: ${name}`,
		badChain: 'O ID da rede precisa ser um número',
		search: 'Busque uma rede pelo nome ou pelo ID',
		noMatch: 'Nenhuma rede com esse nome; informe o ID da rede abaixo',
		notListed:
			'Não está na lista? Informe o ID da rede (ele aparece nas configurações de rede da sua carteira).',
		loading:
			'Carregando a lista completa de redes; as redes do próprio Elume já podem ser buscadas.',
		unreachable:
			'Não foi possível carregar a lista completa de redes, então a busca cobre só as redes do próprio Elume. Para qualquer outra, informe o ID da rede abaixo.',
		closest: 'Nenhuma rede com exatamente esse nome; as mais parecidas:',
		testnet: 'rede de teste',
		notRuled: (name) =>
			`O Elume não tem regras próprias para a rede ${name}: a simulação usa as regras atuais do Ethereum e avisa isso.`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: 'Esta solicitação está cortada ou danificada',
				body: 'Ela começa como uma solicitação copiada de uma carteira, mas não dá para ler até o fim. Copie de novo, por inteiro.',
				whole: false
			},
			'Not a request': {
				title: 'Isso não é uma solicitação',
				body: 'O Elume lê uma transação ou uma solicitação de assinatura copiada da carteira (um trecho de JSON).',
				whole: false
			},
			'Not a signature request': {
				title: 'Este método não pede assinatura',
				body: 'Ele não pede que você assine nem envie nada. O Elume lê transações, assinaturas de mensagens estruturadas, mensagens e operações de usuário.'
			},
			'Malformed parameters': {
				title: 'Os parâmetros não podem ser usados',
				body: 'O método foi reconhecido, mas os parâmetros estão incompletos ou no formato errado.'
			},
			'Not a request Elume reads': {
				title: 'O Elume não reconhece este objeto',
				body: 'Ele não tem "method" e não parece uma transação, um lote de chamadas (wallet_sendCalls), uma mensagem estruturada EIP-712, uma operação de usuário nem uma transação exportada do Safe.',
				whole: false
			},
			'This batch of calls cannot be read': {
				title: 'Não foi possível ler este lote de chamadas',
				body: 'Parece um lote de chamadas de carteira (wallet_sendCalls), mas uma parte dele está errada.',
				whole: true
			},
			'More than one way to read it': {
				title: 'Este objeto pode ser lido de mais de um jeito',
				body: 'Ele não diz que tipo de solicitação é e se encaixa em vários formatos, então o Elume não tenta adivinhar. Cole a solicitação inteira, com o "method".'
			},
			'Calldata only': {
				title: 'Isso são só os dados da chamada',
				body: 'Falta o contrato de destino. Informe esse endereço e o Elume lê como uma transação; para simular, informe também o signatário.',
				whole: false
			},
			'A raw transaction': {
				title: 'Isso é uma transação bruta já assinada',
				body: 'Ainda não é possível ler transações brutas assinadas. Cole os dados da transação copiados da carteira (JSON).'
			}
		},
		original: 'Os detalhes, nas palavras do Elume',
		to: 'Destino (endereço do contrato)',
		from: 'Signatário (opcional, para simular)',
		wrap: 'Ler como transação',
		badAddress: 'Um endereço é 0x seguido de 40 dígitos hexadecimais',
		example: 'Ver um exemplo',
		selector: (s) => `Começa com o seletor de função ${s}.`,
		arg: (n) => `argumento ${p.number(n)}`,
		decoded: (sig, from) =>
			`Segundo ${from}, a chamada corresponde a ${sig} (sem o contrato de destino, não se sabe o que ela faz de fato):`,
		standing: {
			Reproduced: 'o código-fonte do contrato reproduzido aqui',
			Channel: 'a interface publicada do contrato',
			Database:
				'um banco de dados de assinaturas de função (o mesmo seletor pode corresponder a outra função)',
			ListedCode: 'o código de um protocolo que o Elume lista'
		},
		notRequest: {
			address: {
				title: 'Isto é um endereço, não uma solicitação',
				body: 'Um endereço sozinho não tem nada para assinar, então não há nada para ler aqui.'
			},
			key: {
				title: 'Isto parece uma chave privada',
				body: 'São 64 dígitos hexadecimais sem 0x, o formato em que uma chave privada aparece. Se for uma chave privada, não cole em lugar nenhum, nem aqui: quem tem a chave controla a conta. O Elume nunca pede uma, e não enviou isto para lugar nenhum.',
				lookup: 'É um hash de transação: consultar'
			},
			oddHex: {
				title: 'Este hexadecimal está cortado',
				body: 'Ele tem um número ímpar de dígitos hexadecimais, e cada byte ocupa dois: falta uma parte. Copie de novo, por inteiro.'
			},
			text: {
				title: 'Isto é texto, não uma solicitação copiada de uma carteira',
				body: 'Se um site pedir para você assinar este texto como mensagem, o Elume pode lê-lo como essa mensagem.',
				signer: 'A conta a quem se pede a assinatura (o seu endereço)',
				signerNamed:
					'O texto cita este endereço; troque-o se a assinatura for pedida a outra conta.',
				inspect: 'Analisar como mensagem a assinar',
				developers:
					'Para desenvolvedores: não é JSON, nem hexadecimal, nem um hash de transação, nem um link de explorador.'
			},
			reads:
				'O Elume lê uma solicitação copiada de uma carteira, um hash de transação (0x e 64 dígitos hexadecimais) ou o link de uma transação num explorador de blocos.'
		}
	},
	glossary: { close: 'Fechar', terms: 'Termos usados aqui:' },
	copyJson: 'Copiar JSON do relatório',
	block: (n) => `Estado depois do bloco ${n}`,
	blockBefore: (b, i, p2) =>
		i === 0
			? `Estado logo antes da primeira transação do bloco ${b}${p2 ? `; bloco anterior ${p2}` : ''}`
			: `Estado logo antes da transação ${p.number(i + 1)} (índice ${p.number(i)}) do bloco ${b}${p2 ? `; bloco anterior ${p2}` : ''}`,
	jsonCopied: 'Copiado',
	jsonWhat: 'o JSON do relatório'
};
