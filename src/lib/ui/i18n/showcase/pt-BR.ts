/**
 * Os textos da vitrine em português do Brasil: a página inicial, /cases, /scan e a janela do Lumen
 * Code. As chaves são as mesmas de en.ts (showcase.spec.ts confere). Os fatos de cada incidente
 * (o que aconteceu, a perda, o nome) só reescrevem o texto do próprio registro do incidente
 * (fixture), sem acrescentar nem tirar nada; nada aqui julga uma solicitação.
 */
import { localTime } from '../../../format/time.ts';
import type { CaseWords, ShowcaseMessages } from './en.ts';

const num = (n: number) => new Intl.NumberFormat('pt-BR').format(n);
/** Uma só convenção de horário na página toda (#lib/format/time.ts): o fuso do leitor, com o deslocamento. */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'pt-BR');
const kib = (bytes: number) =>
	bytes < 1024
		? `${num(bytes)} ${bytes === 1 ? 'byte' : 'bytes'}`
		: `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(bytes / 1024)} KiB`;

export const showcasePtBr: ShowcaseMessages = {
	nav: { cases: 'Casos' },

	landing: {
		what: 'Veja em palavras simples o que a sua carteira está pedindo para você assinar.',
		scan: 'Escanear',
		scanHint: 'Receba uma solicitação exibida na tela de outro dispositivo',
		privacy:
			'Sem conectar a carteira, sem chaves; Analisar envia os endereços da solicitação para ler a blockchain',
		dataLink: 'Para onde vão os dados',
		howTitle: 'Como funciona',
		steps: ['Copie a solicitação na carteira', 'Cole ou escaneie', 'Veja o que ela faz'],
		principle:
			'Fatos, simulações, declarações e inferências, cada um separado; o Elume não diz se você deve assinar.',
		examplesTitle: 'Exemplos',
		examples: [
			['send-usdc', 'Enviar USDC'],
			['uniswap-swap', 'Trocar na Uniswap'],
			['bybit-2025', 'Bybit, 2025']
		] as [string, string][],
		allCases: 'Todos os casos',
		shelfIncidents: 'Incidentes passados',
		shelfEveryday: 'Operações do dia a dia'
	},

	cases: {
		metaTitle: 'Casos · Elume',
		description:
			'Incidentes de assinatura conhecidos e operações do dia a dia: a solicitação original ao lado da leitura do Elume, a partir de relatórios gravados.',
		title: 'Casos',
		lede: 'Solicitações de assinatura reais, cada uma com a leitura do Elume gravada. O que é inventado vem marcado como exemplo.',
		filters: 'Mostrar',
		filter: { everyday: 'Dia a dia', incident: 'Incidentes' },
		open: 'Abrir',
		example: 'Exemplo (inventado)',
		/** O nome acessível de um cartão: o título, o selo de exemplo, a linha e a data, separados. */
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? ` (${example})` : ''}: ${line}${when ? ` ${when}.` : ''}`,
		back: 'Todos os casos'
	},

	case: {
		metaTitle: (title: string) => `${title} · Casos do Elume`,
		recordingTitle: 'Esta gravação',
		rawTitle: 'A solicitação como foi assinada',
		rawSub:
			'Exatamente o que a carteira recebeu para assinar. Esta gravação não registra como uma carteira específica a exibiu.',
		rawVerbatim: 'Como foi assinada',
		rawUnfold: 'Mostrar a solicitação inteira',
		rawFold: 'Recolher de novo',
		rawUnfolded: 'Mensagem estruturada, expandida',
		rawUnfoldedNote:
			'A mesma mensagem, só com outro recuo para facilitar a leitura: params[1] lido e reformatado.',
		elumeTitle: 'O que o Elume mostra',
		elumeSub:
			'Gravado para abrir na hora; “Reexecutar no mesmo bloco” roda tudo de novo agora, lendo a blockchain neste momento.',
		mode: 'Modo',
		simple: 'Simples',
		pro: 'Pro',
		sourcesTitle: 'Fontes e detalhes',
		happenedTitle: 'O que aconteceu',
		usedForTitle: 'Serve para:',
		/** Depois de um rótulo em negrito que termina em dois-pontos. */
		labelGap: ' ',
		fields: {
			date: 'Data',
			who: 'Incidente',
			chain: 'Rede',
			loss: 'Perda',
			noLoss: 'Não informada no registro do incidente',
			sources: 'Fontes',
			tx: 'Transação',
			attribution: 'Ligada ao incidente por'
		},
		attribution: {
			published: 'uma fonte que publicou a transação, confirmada na blockchain',
			matched:
				'data, tokens e valores que batem com os do incidente; nenhuma fonte publicou esta transação',
			weak: 'só o mês, o token, o tipo e o tamanho aproximado; nenhuma fonte publicou esta transação'
		} as Record<string, string>,
		readingShows: 'A leitura do Elume mostra:',
		readingMissing: (titles: string[]) =>
			`Fora desta leitura gravada: ${titles.map((t) => `“${t}”`).join(', ')}.`,
		readingNote:
			'Estas linhas foram escolhidas depois do ocorrido. Um ataque novo pode se apoiar em outra coisa, e solicitações comuns podem mostrar as mesmas linhas: o Elume descreve, não julga.',
		devTitle: 'Para desenvolvedores: como esta solicitação foi reconstruída',
		rebuild: 'Conferência da reconstrução',
		signerNote: 'Signatário',
		notKnowable: 'O que a solicitação, sozinha, não permite saber',
		sourceOf: 'Origem',
		/** A linha de origem da gravação, nestas palavras (#lib/ui/showcase/source.ts). */
		source: {
			corpus: (name: string, entry: string | null) =>
				`corpus de testes do Elume (${name}${entry ? `, entrada ${entry}` : ''})`,
			examples: (note: string | null) => `exemplos do Elume${note ? ` (${note})` : ''}`,
			mined: (hash: string, block: number) =>
				`transação confirmada ${hash} (bloco ${num(block)}), reconstruída como o eth_sendTransaction que a carteira do remetente enviou`,
			permit2: (hash: string, block: number) =>
				`o comando PERMIT2_PERMIT da transação ${hash} do Universal Router (bloco ${num(block)}), reconstruído como a mensagem estruturada que o dono dos tokens assinou; a assinatura que ele traz não é conferida de novo aqui`,
			filled: (hash: string, block: number, file: string) =>
				`executada na transação ${hash} (bloco ${num(block)}), segundo ${file}`,
			join: (a: string, b: string) => `${a}; ${b}`
		},
		constructed: 'Um exemplo montado para o corpus, não uma solicitação vista na blockchain.',
		recorded: (when: string) => `Gravado em ${dateTime(when)}`,
		/** "Sobre esta gravação", em palavras simples: quando, em qual bloco, e que dá para reexecutar no mesmo bloco. */
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`Este relatório foi gravado em ${dateTime(when)}${block != null ? `, com a blockchain como estava ${tx ? 'logo antes desta transação, no' : 'no'} bloco ${num(block)}` : ''}. “Reexecutar no mesmo bloco” confere a mesma solicitação de novo, agora, nesse mesmo bloco.`,
		techTitle: 'Detalhes técnicos',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}, executado como no servidor (sem compilar o código-fonte aqui: vale a verificação do serviço de código-fonte); tempo limite de ${deadline} s, no máximo ${requests} requisições`,
		stateTx: (block: number, index: number) =>
			`estado logo antes desta transação (a de número ${num(index)} no bloco ${num(block)})`,
		stateBlock: (block: number, missing: number) =>
			missing
				? `estado no início do bloco ${num(block)}, sem ${missing === 1 ? 'a transação anterior a esta' : `as ${num(missing)} transações anteriores a esta`}`
				: `estado no início do bloco ${num(block)}`,
		stateAfter: (block: number) => `estado depois do bloco ${num(block)}`,
		stateNone: 'nenhum estado da blockchain foi lido',
		contractsNow:
			'Os detalhes dos contratos nesta leitura (nomes, código-fonte, qual código um proxy executa) foram lidos na blockchain como ela está hoje, não naquele bloco.',
		notIncidentPosition: 'não é a posição do próprio incidente',
		aboutRecording: 'Sobre esta gravação',
		whyNoTx: (method: string, chain: string) =>
			`O nó consultado pelo Elume respondeu ${method} com null para esta transação na rede ${chain}, então não foi possível ler o estado logo antes dela; o caso foi gravado com o estado do início do bloco.`,
		whyPartial: (n: number, hosts: string[]) =>
			`Os nós consultados não conseguiram gerar o trace deste bloco${hosts.length ? ` (${hosts.join(', ')})` : ''}, então ${n === 1 ? 'a transação anterior do bloco não está aplicada' : `as ${num(n)} transações anteriores do bloco não estão aplicadas`} a este estado.`,
		whyOther:
			'Não foi possível usar a posição do próprio incidente; o motivo informado pelo mecanismo está abaixo.',
		original: 'Nas palavras do mecanismo',
		engine: 'Mecanismo',
		runLive: 'Reexecutar no mesmo bloco',
		runLiveHint:
			'Simula a mesma solicitação de novo agora, lendo da blockchain, neste momento, o estado do mesmo bloco (logo antes da mesma transação), e não desta gravação.',
		showCode: 'Enviar para outro dispositivo',
		copyRequest: 'Copiar solicitação',
		copied: 'Copiado',
		notRecorded: 'Este caso ainda não tem relatório gravado.',
		failed: (why: string) => `Não foi possível ler o relatório gravado: ${why}`
	},

	scan: {
		metaTitle: 'Escanear uma solicitação · Elume',
		description:
			'Receba uma solicitação de assinatura de outra tela pelo Lumen Code e analise-a em seguida. A imagem da câmera nunca sai desta página.',
		title: 'Escanear uma solicitação',
		back: 'Voltar',
		lede: 'Aponte a câmera para o código que o outro dispositivo mostra. A imagem é lida só nesta página e nunca é enviada.',
		privacyTitle: 'Antes de abrir a câmera',
		privacy: [
			'O navegador vai pedir acesso à câmera. O Elume a usa só para ler o código na outra tela.',
			'Tudo é decodificado dentro desta página. Nenhuma imagem e nenhum byte da solicitação são enviados para lugar nenhum.',
			'O texto recebido aparece primeiro para você. Nada é analisado até você pedir.'
		],
		start: 'Abrir a câmera',
		fromFile: 'Usar um arquivo de vídeo',
		fromFileHint: 'Uma gravação de tela ou um vídeo de celular com um Lumen Code.',
		stop: 'Parar',
		again: 'Escanear de novo',
		starting: 'Abrindo a câmera…',
		aim: 'Aponte a câmera para o código. Mantenha o código inteiro no quadro; é melhor chegar mais perto do que inclinar o aparelho.',
		seen: 'Código encontrado: recebendo…',
		notSeen: 'Procurando um código…',
		progress: (got: number, need: number | null) =>
			need
				? `${num(got)} de cerca de ${num(need)} pacotes`
				: `${num(got)} ${got === 1 ? 'pacote' : 'pacotes'}, aguardando o tamanho`,
		percent: (p: number) => `${p}%`,
		restarted:
			'O arquivo não passou na conferência, então a transferência recomeçou sozinha (é raro).',
		stats: (frames: number, ms: number) =>
			`${num(frames)} ${frames === 1 ? 'quadro lido' : 'quadros lidos'} · ${ms} ms cada`,
		denied:
			'O acesso à câmera não foi permitido. Você pode liberar nas configurações do site no navegador ou usar um vídeo gravado.',
		noCamera: 'Nenhuma câmera foi encontrada. Você pode usar um vídeo gravado.',
		unsupported:
			'Este navegador não consegue abrir a câmera aqui (a página precisa estar em https ou em localhost). Você pode usar um vídeo gravado.',
		failedCamera: (why: string) => `Não foi possível abrir a câmera: ${why}`,
		receivedTitle: 'Recebido',
		receivedLede:
			'Isso é exatamente o que chegou. Veja se é a solicitação que você queria enviar e depois analise.',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method} · ${kib(bytes)}${name ? ` · enviado como “${name}”` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `rede ${chain}` : '', at ? `estado em ${at}` : ''].filter(Boolean).join(' · '),
		inspect: 'Analisar esta solicitação',
		refusedTitle: 'Não é uma solicitação de assinatura',
		problem: {
			empty: 'Nada foi recebido.',
			'too-large': (bytes: number) =>
				`O outro dispositivo anunciou ${kib(bytes)}; uma solicitação pode ter no máximo 1 MiB, então ela não foi recebida.`,
			'not-text': 'O que chegou não é texto UTF-8, então não é uma solicitação JSON-RPC.',
			'not-json': 'O que chegou é texto, mas não é JSON.',
			'not-request': 'O que chegou é JSON, mas não é uma solicitação JSON-RPC (não tem "method").',
			method: (method: string) =>
				`“${method}” não é um método de assinatura que o Elume lê (eth_sendTransaction, eth_signTypedData_v4, personal_sign, eth_sendUserOperation…).`,
			params: 'A solicitação não tem params para ler.'
		},
		helpTitle: 'Como enviar uma solicitação para cá',
		help: [
			'No outro dispositivo, abra um caso no Elume e escolha “Enviar para outro dispositivo”.',
			'Ou abra lumencode.link/send, cole o texto da solicitação e mostre o código.',
			'Do computador para o celular funciona do mesmo jeito: mostre o código no computador e abra esta página no celular.'
		],
		sendLink: 'lumencode.link/send',
		protocol:
			'O Lumen Code é um protocolo aberto (MIT); esta página usa o receptor de referência dele.'
	},

	show: {
		title: 'Mostrar como Lumen Code',
		lede: 'O Lumen Code passa dados de uma tela para uma câmera como uma grade animada de células coloridas. Abra elume.dev/scan em outro dispositivo e aponte a câmera para cá: a solicitação chega sem internet e sem conta.',
		close: 'Fechar',
		paused: 'Pausado',
		pause: 'Pausar',
		resume: 'Continuar',
		size: (bytes: number) => `Enviando ${kib(bytes)}`,
		reduced:
			'O código é animado: é assim que ele transporta os dados. Ele só roda enquanto esta janela está aberta.',
		failed: 'Esta solicitação é grande demais para ser mostrada aqui como código.'
	},

	items: {
		'bybit-2025': {
			title: 'Carteira fria da Bybit',
			verb: 'Transação do Safe',
			asset: 'o próprio Safe',
			line: 'Uma transação do Safe que faz DELEGATECALL para outro contrato: esse código passa a rodar como se fosse o Safe.',
			usedFor: null,
			happened:
				'Os signatários viram uma transferência comum numa interface do Safe{Wallet} comprometida e assinaram uma SafeTx que fazia DELEGATECALL para um contrato do atacante; a função transfer() desse contrato sobrescreveu a implementação do Safe, e a carteira foi esvaziada.',
			loss: 'cerca de US$ 1,4 a 1,5 bilhão',
			name: 'Carteira fria da Bybit',
			cardTitle: 'O código de um Safe é trocado · Bybit 2025',
			cardLine:
				'Os signatários achavam que estavam assinando uma transferência comum; a assinatura deixou outro código assumir a carteira multiassinatura inteira.'
		},
		'curve-dns-approve-2022': {
			title: 'Front-end da Curve sequestrado',
			verb: 'Aprovar',
			asset: 'USDC',
			line: 'Uma aprovação de USDC sem limite, pedida pelo site sequestrado do projeto.',
			usedFor: null,
			happened: 'Uma aprovação de USDC sem limite para o contrato do atacante.',
			loss: 'cerca de US$ 570 mil',
			name: 'Front-end da Curve sequestrado (aprovação sem limite)',
			cardTitle: 'Permissão sem limite de USDC para um desconhecido · Curve 2022',
			cardLine: 'Um site sequestrado pediu uma aprovação sem limite.'
		},
		'pepe-permit2-batch-2024': {
			title: 'Assinatura em lote do Permit2 (PEPE, APU)',
			verb: 'Assinar permissão',
			asset: 'PEPE, APU',
			line: 'Uma única assinatura fora da blockchain: permissões de gasto do Permit2 sem limite em dois tokens, sem data de validade.',
			usedFor: null,
			happened:
				'Um PermitBatch do Permit2 com os maiores valores e prazos possíveis, para o endereço do drainer. Esse endereço não tinha código antes do bloco 20957741 (o bloco da transação do incidente) e tem um contrato depois dele: no bloco anterior, o relatório não encontra código, e isso está correto para aquele estado.',
			loss: 'cerca de US$ 1,39 milhão',
			name: 'Phishing com PermitBatch do Permit2 (PEPE, APU)',
			cardTitle: 'Uma assinatura, dois tokens liberados para sempre · PEPE 2024',
			cardLine:
				'Uma assinatura fora da blockchain deixa outro endereço movimentar todo o saldo dos dois tokens, sem data de validade.'
		},
		'kevin-rose-seaport-2023': {
			title: 'Ordem do Seaport de Kevin Rose',
			verb: 'Assinar ordem',
			asset: '{n} itens',
			line: 'Uma única ordem do Seaport que entrega {n} itens por quase nada.',
			usedFor: null,
			happened:
				'Uma única ordem do Seaport 1.1 que oferecia 40 NFTs e WETH por 0,001 ETH no total.',
			loss: 'cerca de US$ 1,1 a 2 milhões em NFTs',
			name: 'Ordem do Seaport de Kevin Rose',
			cardTitle: '{n} itens por quase nada · Kevin Rose 2023',
			cardLine: 'Uma ordem de marketplace entrega os itens em troca de quase nada.'
		},
		'bayc-instagram-transfer-2022': {
			title: 'Phishing no Instagram do Bored Ape',
			verb: 'Enviar',
			asset: 'um NFT',
			line: 'Uma transferência comum de NFT, assinada num link de phishing (publicado na conta do projeto no Instagram).',
			usedFor: null,
			happened: 'As vítimas enviaram os próprios NFTs ao atacante (safeTransferFrom).',
			loss: 'cerca de US$ 2,8 milhões',
			name: 'Phishing no Instagram do Bored Ape',
			cardTitle: 'Um NFT enviado direto a um desconhecido · BAYC 2022',
			cardLine: 'Uma transferência comum, assinada num link de phishing.'
		},
		'eip7702-batch-approve-2025': {
			title: 'Aprovação em lote via EIP-7702',
			verb: 'Aprovar ×{n}',
			asset: '{n} tokens',
			line: 'Uma transação para a própria conta delegada do signatário, que executa {n} aprovações sem limite.',
			usedFor: null,
			happened:
				'Uma transação para a própria conta da vítima, delegada pela EIP-7702 (o delegator da MetaMask), executou um lote de 10 permissões de gasto sem limite para um drainer (nove chamadas approve e uma increaseAllowance, cada uma para um token diferente).',
			loss: 'cerca de US$ 146 mil',
			name: 'Phishing de aprovação em lote via EIP-7702',
			cardTitle: '{n} aprovações sem limite de uma vez · 2025',
			cardLine:
				'Uma transação para a própria conta do signatário deixa um desconhecido movimentar {n} tokens.'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital (Arbitrum)',
			verb: 'Transação do Safe',
			asset: 'um contrato do protocolo',
			line: 'Uma transação do Safe que transfere a propriedade do PoolAddressesProvider do pool de empréstimos.',
			usedFor: null,
			happened:
				'Um malware mostrou aos signatários uma transação de rotina enquanto as carteiras de hardware deles assinavam uma SafeTx que transferia a propriedade do PoolAddressesProvider do pool de empréstimos para um contrato do atacante, que depois atualizou o pool.',
			loss: 'cerca de US$ 50 milhões (somando a BNB Chain)',
			name: 'Radiant Capital (Arbitrum)',
			cardTitle: 'A propriedade de um protocolo é entregue · Radiant 2024',
			cardLine:
				'Assinada como uma transação de rotina do Safe, ela entrega um contrato a um novo proprietário.'
		},
		'venus-update-delegate-2025': {
			title: 'Usuário da Venus (updateDelegate)',
			verb: 'Delegar',
			asset: 'uma posição de empréstimo',
			line: 'Uma chamada que deixa outro endereço agir sobre a posição de empréstimo do signatário.',
			usedFor: null,
			happened:
				'Um cliente comprometido transformou um resgate (redeem) em updateDelegate(attacker, true), o que permitiu ao atacante tomar empréstimos usando a posição como colateral e esvaziá-la.',
			loss: 'cerca de US$ 13,5 milhões',
			name: 'Usuário da Venus (updateDelegate)',
			cardTitle: 'Um desconhecido pode agir sobre o seu empréstimo · Venus 2025',
			cardLine: 'Uma chamada deixa outro endereço agir por você num protocolo de empréstimos.'
		},
		'send-usdc': {
			title: 'Enviar USDC',
			verb: 'Enviar',
			asset: 'USDC',
			line: 'Uma transferência de stablecoin para outro endereço.',
			usedFor: 'pagar alguém ou levar stablecoins para uma corretora ou outra carteira.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'send-eth': {
			title: 'Enviar ETH',
			verb: 'Enviar',
			asset: 'ETH',
			line: 'Uma transferência simples de ETH, sem nenhum contrato envolvido.',
			usedFor: 'pagar alguém em ETH ou abastecer outra carteira.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: 'Aprovar USDT para a Uniswap',
			verb: 'Aprovar',
			asset: 'USDT',
			line: 'Deixa o contrato de aprovações da Uniswap movimentar seus USDT depois.',
			usedFor:
				'aprovar um token uma única vez, antes da primeira troca dele na Uniswap e em apps parecidos.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswap-swap': {
			title: 'Trocar na Uniswap',
			verb: 'Trocar',
			asset: 'USDC → USDT',
			line: 'Uma troca entre duas stablecoins na Uniswap.',
			usedFor: 'trocar um token por outro pelo preço de mercado.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'lido-stake': {
			title: 'Fazer staking de ETH na Lido',
			verb: 'Fazer staking',
			asset: 'ETH → stETH',
			line: 'Entrega ETH à Lido e recebe stETH de volta.',
			usedFor:
				'fazer staking de ETH na Lido e receber stETH, que representa esse ETH em staking. O Elume não tem um modelo próprio para esta chamada: o cartão tira o título do descritor ERC-7730 publicado pela Lido DAO, avisa isso e mostra a simulação ao lado.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'aave-borrow': {
			title: 'Pegar USDT emprestado no Aave',
			verb: 'Tomar empréstimo',
			asset: 'USDT',
			line: 'Pega USDT emprestado no Aave e registra quanto você deve.',
			usedFor:
				'pegar tokens emprestados usando como colateral ativos depositados no Aave. O Elume não tem um modelo próprio para esta chamada: o cartão tira o título do descritor ERC-7730 publicado pela Aave DAO, avisa isso e mostra a simulação ao lado.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'okx-swap-fails': {
			title: 'Uma troca que falharia (roteador da OKX)',
			verb: 'Trocar',
			asset: 'tokens',
			line: 'Ela devolveria menos do que o mínimo que você definiu, então a chamada inteira seria revertida.',
			usedFor:
				'trocar um token por outro por meio de um contrato de troca. A simulação mostra por que falha: a execução recebe menos do que o mínimo que a chamada pede.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'utb-swap-fails': {
			title: 'Uma troca que falharia (contrato UTB)',
			verb: 'Trocar',
			asset: 'tokens',
			line: 'Uma das chamadas a tokens falha, então a chamada inteira é revertida.',
			usedFor:
				'trocar um token por outro por meio de um contrato de troca. A execução falha numa transferência de token, cujo erro o cartão cita, e o Elume não determina por que essa transferência falha.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'permit2-signature': {
			title: 'Uma aprovação assinada para a Uniswap',
			verb: 'Assinar permissão',
			asset: 'um token',
			line: 'A assinatura fora da blockchain que a Uniswap pede antes de uma troca.',
			usedFor:
				'deixar a Uniswap gastar um token nesta troca sem uma transação de aprovação separada.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswapx-order': {
			title: 'Ordem da UniswapX',
			verb: 'Assinar ordem',
			asset: 'USDT → WETH',
			line: 'Uma ordem assinada que outra pessoa executa por você.',
			usedFor: 'trocar sem pagar você mesmo a taxa de rede: outros disputam para executar a ordem.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Pagamento em lote pelo Safe',
			verb: 'Transação do Safe',
			asset: 'ETH',
			line: 'A assinatura de um dos proprietários num lote de pagamentos a partir de uma conta Safe compartilhada.',
			usedFor:
				'pagar várias pessoas de uma vez a partir de uma conta compartilhada, como fazem equipes e DAOs.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: 'Entrar com Ethereum',
			verb: 'Entrar',
			asset: 'um site',
			line: 'Uma mensagem de login: nenhuma transação, nenhum token.',
			usedFor: 'entrar num site com a sua carteira em vez de uma senha.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-revoke': {
			title: 'Revogar a aprovação de um token',
			verb: 'Revogar',
			asset: 'LBTC',
			line: 'Um Safe zera a permissão de gasto que um app tinha sobre um token.',
			usedFor:
				'tirar de um app a permissão de movimentar os seus tokens, quando você não o usa mais.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		userop: {
			title: 'Pagamento por conta inteligente',
			verb: 'Enviar',
			asset: 'USDC',
			line: 'Um pagamento em USDC feito por uma conta inteligente.',
			usedFor:
				'enviar a partir de uma conta inteligente (passkeys, gás patrocinado): ela envia uma operação de usuário em vez de uma transação.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	} satisfies Record<string, CaseWords> as Record<string, CaseWords>
};
