/** Textos do painel do SignThis, português do Brasil (estrutura: ver en.ts). */
import type { SignThisStrings } from './en.ts';

export const signthisPtBr = {
	title: 'Uma solicitação de assinatura do SignThis',
	lede: 'O Elume leu esta solicitação como a página de assinatura do SignThis a lê, com o próprio código dessa página, neste navegador.',
	method: {
		get: 'Assina com uma chave de acesso (passkey) existente',
		create: 'Cria uma nova chave de acesso (passkey)'
	},
	challenge: {
		label: 'O desafio que o Elume calculou a partir da solicitação',
		compare:
			'Compare com a impressão digital que a página de assinatura mostra. Elas precisam ser iguais.',
		equal: 'É igual ao desafio que o solicitante calculou (expect).',
		differs: 'Não é o desafio que o solicitante calculou (expect), que é',
		differsMeans:
			'A página de assinatura responde “mismatch” a esta solicitação e não assina nada. O que está abaixo é o que a receita diz.',
		how: 'calculado aqui a partir da solicitação pelo próprio código do SignThis',
		copy: 'Copiar o desafio',
		fingerprint: 'Impressão digital',
		fingerprintSha256: 'A impressão digital é o início do SHA-256 deste desafio.'
	},
	stopped: {
		malformed:
			'A página de assinatura não consegue ler esta solicitação: a resposta é “malformed”.',
		unsupported: 'A página de assinatura não aceita esta solicitação: a resposta é “unsupported”.',
		refused: 'A página de assinatura não vai assinar esta solicitação: a resposta é “refused”.',
		reason: 'Motivo dado pelo código do SignThis',
		rule: 'Esta é uma regra do próprio SignThis, aplicada pelo seu próprio código. Nada é assinado, então o Elume não tem desafio para comparar nem nada para explicar.',
		why: {
			hash_of_signed_message:
				'Um hash sobre dados que começam com 0x19 precisa ser escrito como um passo EIP-712 ou EIP-191, para ser mostrado como o que é.',
			bad_operation: 'O operation de uma execução não é 0 (call) nem 1 (delegatecall).',
			delegatecall_target:
				'Um delegatecall para um endereço fora da lista do SignThis (MultiSend, MultiSendCallOnly): entrega a conta ao código desse endereço.',
			delegatecall_data:
				'Um delegatecall cujos dados não são um multiSend bem formado: a página precisa conseguir ler cada entrada.',
			delegatecall_in_batch: 'Uma entrada de lote que é ela mesma um delegatecall.',
			no_expiry: 'Um SafeOp com validUntil igual a 0: a assinatura valeria para sempre.',
			too_large: 'A solicitação tem mais de 1 MiB, o máximo que a página de assinatura lê.'
		} as Record<string, string>
	},
	rp: {
		label: 'rpId que o solicitante espera',
		note: 'Só a página de assinatura pode conferir isso; o Elume não confere.'
	},
	facts: {
		amount: 'Valor, nas unidades do token',
		noLimit: '(sem limite)',
		tokenHow:
			'deduzido pelo código do SignThis a partir da rede e do endereço do token assinados, com a tabela de tokens do próprio SignThis (não a lista de tokens do Elume, que o relatório abaixo usa)',
		coinHow: 'na moeda da própria rede, como a tabela do SignThis a nomeia',
		networkHow: 'nomeada a partir do chain id assinado pela tabela de redes do próprio SignThis'
	},
	differ: {
		says: (said: string, signed: string) =>
			`O solicitante diz ${said}. O que é assinado é ${signed}.`,
		title: 'Difere do que é assinado',
		how: 'encontrado pelo próprio código do SignThis, que só aponta uma diferença clara e nunca diz que uma afirmação é verdadeira'
	},
	read: {
		title: 'O que é assinado',
		forAccount: (kind: string) => `Assinado para a conta, como ${kind}`,
		chain: 'Rede',
		module: 'Módulo Safe 4337 (contrato verificador)',
		entryPoint: 'EntryPoint',
		multisig: 'Multisig cuja transação é aprovada',
		calls: 'O que a conta executa',
		message: 'A mensagem',
		messageHex: 'A mensagem, em bytes (não é texto imprimível)',
		typed: (type: string) => `Dados tipados: ${type}`,
		text: 'O desafio é este texto, assinado como está',
		values:
			'O SignThis não reconhece nenhuma estrutura nesta receita: todos os valores estão em “Todos os valores”.',
		send: (value: string) => `Envia ${value} wei`,
		to: 'Para',
		token: 'Contrato do token',
		value: 'Valor (wei)',
		unread: (bytes: number) =>
			`Uma chamada com ${bytes} bytes de dados que o SignThis não consegue ler`,
		opaque: 'opaco: pode esconder conteúdo',
		batch: (n: number) => (n === 1 ? 'Um lote de 1 chamada' : `Um lote de ${n} chamadas`),
		delegate: (name: string) => `executado por delegatecall para ${name}`,
		executes: 'Esta conta executa:',
		controls: 'Muda quem controla a conta',
		refund: 'Paga um reembolso de gas (gasPrice acima de 0)',
		fee: 'Taxa de rede máxima (wei)',
		feeNote:
			'Calculada com os limites de gas assinados e o maxFeePerGas: (verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas.',
		paymaster:
			'Um paymaster é indicado (paymasterAndData não está vazio): ele pode pagar a taxa no lugar da conta.',
		validUntil: 'Válido até',
		validAfter: 'Válido a partir de',
		deploys: (bytes: number) =>
			`initCode não está vazio (${bytes} bytes): a operação primeiro implanta a conta.`,
		byDelegatecall: 'por delegatecall',
		found: 'Encontradas pelo SignThis dentro dos valores que passam pelo hash.',
		sender: 'Remetente (a conta)',
		entryPointVersion: (v: string) => `EntryPoint (v${v})`,
		creation: {
			title: 'Primeiro cria a conta',
			factory: 'Fábrica',
			singleton: 'Implementação (singleton)',
			owners: 'Proprietários',
			threshold: 'Limite',
			fallbackHandler: 'Fallback handler',
			setup: 'depois o setup executa, por delegatecall:',
			payment: 'Pagamento pela criação'
		},
		claims: 'O que o solicitante diz (não é assinado)',
		name: 'Nome da nova chave de acesso',
		all: (values: number, opaque: number) =>
			opaque === 0
				? `Todos os valores (${values})`
				: `Todos os valores (${values}, ${opaque} opacos)`
	},
	source: {
		signed: 'assinado',
		signedMeans:
			'faz parte do que é assinado: um nome ou valor alterado gera uma assinatura que o contrato rejeita',
		page: 'deduzido',
		pageMeans: 'deduzido pelo código do SignThis a partir dos bytes assinados',
		requester: 'dito pelo solicitante',
		requesterMeans: 'é só o que o solicitante diz: não é assinado e não pode ser conferido'
	},
	derived: {
		title: 'O que o Elume explica abaixo',
		'safe-op': (n: number) =>
			n === 1
				? 'A chamada que a Safe faz quando esta operação é executada, enviada do endereço da Safe na sua rede.'
				: `As ${n} chamadas que a Safe faz, em ordem, quando esta operação é executada, enviadas do endereço da Safe na sua rede como um único lote indivisível.`,
		'safe-op-whole':
			'A operação inteira: o mecanismo lê o SafeOp como uma operação de usuário ERC-4337 desta conta.',
		'user-op': (n: number) =>
			n === 1
				? 'A chamada que a conta faz quando esta operação de usuário é executada, enviada do endereço da conta na sua rede.'
				: `As ${n} chamadas que a conta faz, em ordem, quando esta operação de usuário é executada, enviadas do endereço da conta na sua rede como um único lote indivisível.`,
		'user-op-whole':
			'A operação de usuário inteira: o mecanismo a lê como uma operação de usuário ERC-4337 desta conta.',
		creation:
			'Estes proprietários, limite, fábrica e setup são o que o initCode assinado codifica.',
		creationAddress:
			'Não é conferido aqui se a fábrica cria a conta no endereço da Safe do SafeOp.',
		creationSetup:
			'O que o delegatecall do setup faz com a nova conta não é executado nem explicado aqui.',
		attributed: (v: string) =>
			`O remetente e a rede são os valores que passam pelo hash nas posições onde o EntryPoint v${v} os coloca numa operação de usuário; nada mais na solicitação os nomeia.`,
		executesAccount:
			'Que a conta faça essas chamadas depende do que a sua função execute faz nas implementações usuais (Coinbase Smart Wallet, contas ERC-7579); o código da conta não é conferido aqui.',
		atomicAccount:
			'A função de lote da conta é tomada como uma que desfaz todas as chamadas se uma falhar; o mecanismo as recebe como um único lote indivisível. O código da conta não é conferido aqui.',
		runAccount:
			'O relatório executa as chamadas como se a conta as enviasse diretamente. Ele não executa o EntryPoint nem a validação da conta (a assinatura da chave de acesso, o nonce), então não diz se a operação será aceita.',
		'safe-tx':
			'A própria transação da Safe: o mecanismo a executa pelo execTransaction da própria Safe.',
		message: 'A mensagem que a Safe assina, lida como uma solicitação personal_sign da Safe.',
		'typed-data':
			'Os dados tipados que a Safe assina, lidos como uma solicitação eth_signTypedData_v4 da Safe.',
		approval:
			'A transação da multisig que esta assinatura aprova, lida como uma solicitação eth_signTypedData_v4 da conta membro.',
		checks:
			'Reconstruindo a solicitação a partir do que o mecanismo recebe, obtém-se o mesmo desafio: o mecanismo lê exatamente o que é assinado.',
		checksFailed:
			'Reconstruindo a solicitação a partir do que o mecanismo receberia, não se obtém o mesmo desafio, então o Elume não a explica.',
		checksHow: 'o desafio calculado de novo a partir da solicitação do mecanismo',
		executes:
			'Que a Safe faça essas chamadas depende do código do Safe4337Module: o executeUserOp faz a Safe executar a chamada, e um delegatecall para o MultiSend executa cada entrada como uma chamada da Safe. O módulo no contrato verificador não é conferido aqui.',
		erc1271:
			'Que isso conte como a assinatura da própria Safe (ERC-1271) depende do fallback handler da Safe (CompatibilityFallbackHandler), que não é conferido aqui.',
		approves:
			'Que isso conte como a aprovação do membro depende de a multisig verificar uma assinatura de contrato com o isValidSignature do membro sobre os dados desta transação, o que não é conferido aqui.',
		signer:
			'A solicitação não diz qual proprietário assina: o mecanismo recebe o endereço da própria Safe como signatário, então as aprovações que a execução precisa são supostas (o relatório diz quais).',
		atomic:
			'O MultiSend executa as entradas em ordem e desfaz todas se uma falhar; o mecanismo as recebe como um único lote indivisível.',
		limitsTitle: 'O que o relatório abaixo não consegue dizer',
		run: 'O relatório executa as chamadas como se a Safe as enviasse diretamente. Ele não executa o EntryPoint, o módulo nem a validação da conta (a assinatura da chave de acesso, o nonce), então não diz se a operação será aceita.',
		gas: 'Nenhum paymaster é indicado: pelo ERC-4337, a conta paga a taxa de rede, até a taxa máxima acima. A execução do relatório não a cobra.',
		gasPaymaster:
			'Um paymaster é indicado: ele pode pagar a taxa de rede no lugar da conta. O Elume não o lê nem o confere.',
		window:
			'O EntryPoint aceita a operação apenas dentro do período de validade assinado; a execução do relatório não aplica esse período.',
		undeployed:
			'A conta é implantada primeiro pelo initCode. A execução do relatório não a implanta: as chamadas saem do endereço como ele está agora na rede.',
		userOp: 'Explicar o SafeOp como uma operação de usuário',
		calls: 'Explicar as chamadas que a Safe faz',
		userOpAccount: 'Explicar como uma operação de usuário',
		callsAccount: 'Explicar as chamadas que a conta faz',
		request: 'A solicitação dada ao mecanismo',
		below:
			'Abaixo está o relatório habitual do Elume para essa solicitação. Cada afirmação tem o seu próprio rótulo.'
	},
	none: {
		text: 'Este desafio é um texto, como um nonce de login ou de prova. O Elume pode mostrar o que é assinado, mas não pode dizer o que um site ou contrato faz com ele.',
		create:
			'Uma nova chave de acesso. O autenticador registra este desafio ao atestar a chave; ele não autoriza nenhuma transação. O mecanismo do Elume não tem nada a explicar.',
		unattributed:
			'O SignThis encontrou chamadas dentro do que passa pelo hash, mas nada na solicitação diz com certeza qual conta as faz, nem em qual rede. O Elume mostra o que é assinado e não atribui essas chamadas a nenhuma conta.',
		other:
			'O Elume pode mostrar o que é assinado, mas não pode dizer o que um contrato faz com isso: o SignThis não reconhece nenhuma transação, mensagem ou dado tipado nesta receita.'
	},
	privacy:
		'Ler esta solicitação e calcular o seu desafio acontece nesta página: a solicitação não é enviada ao servidor do Elume (um link a leva depois de #, uma parte do endereço que o navegador nunca envia). Para explicar o que ela faz, o Elume lê a rede como em qualquer solicitação: a chamada e os seus endereços vão para um nó RPC (o relay do Elume, por padrão) e para registros públicos.',
	privacyLink: 'O que é enviado, e para onde'
} satisfies SignThisStrings;
