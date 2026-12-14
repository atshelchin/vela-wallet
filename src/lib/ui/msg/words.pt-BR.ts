/**
 * Palavras dos conjuntos fechados do núcleo (`MsgWord`), atribuições de citações (`QuoteBy`) e
 * separadores (`MsgSep`), em português do Brasil.
 *
 * As palavras são strings (o portão de forma compara cada folha com a string do inglês), então
 * nenhum modelo pede gênero nem forma a elas. Por isso cada família é escrita para o lugar em que
 * os modelos a põem, e o modelo nunca escreve artigo ou contração colados nela:
 * - com artigo, como sujeito ou depois de preposição que não contrai ("para", "que", "é"):
 *   Spender* ("o endereço autorizado"), Subject* ("o Permit2"), Account* ("a sua conta"),
 *   Field* ("o número do bloco"), Builtin* ("um dos pré-compilados…");
 * - sem artigo, depois de dois-pontos, entre parênteses ou numa lista: Panic*, SafeGs*, Gap*,
 *   Unconfirmed*, Trace*, Gas*, Format*, Proxy*, Template*, SignIn* (com `^` no início de título);
 * - Status* e Run*Word são predicados de "a transação" e "a reexecução" (feminino);
 * - Message e Call: "mensagem" e "chamada", ambas femininas, como rótulo ("Mensagem: …");
 * - Net*: nomes próprios, como são ("na rede {network}").
 */
import type { LocaleWords } from './words.ts';

export const WORDS_PT_BR = {
	words: {
		SpenderTheSpender: 'o endereço autorizado',
		Spender1inchRouter: 'o roteador da 1inch',
		SpenderNotCanonicalPermit2:
			'o contrato verificador (que não está no endereço oficial do Permit2)',
		SignInUri: 'URI',
		SignInVersion: 'versão',
		SignInChainId: 'ID da rede',
		SignInNonce: 'nonce',
		SignInIssuedAt: 'data de emissão',
		SignInExpirationTime: 'data de expiração',
		SignInNotBefore: 'início da validade',
		SignInRequestId: 'ID da solicitação',
		NotSet: 'não definido',
		FormatEip2612: 'Permit EIP-2612 (permissão de gasto de um token)',
		FormatDai: 'Permit no estilo do DAI (permissão de gasto de um token)',
		FormatPermit2Single: 'Permissão de gasto via Permit2 (PermitSingle)',
		FormatPermit2Batch: 'Permissões de gasto via Permit2 (PermitBatch)',
		FormatPermit2Transfer: 'Transferência única via Permit2 (PermitTransferFrom)',
		FormatPermit2BatchTransfer: 'Transferências únicas via Permit2 (PermitBatchTransferFrom)',
		FormatPermit2Witness:
			'Transferência única via Permit2 com dados adicionais (PermitWitnessTransferFrom)',
		FormatUniswapXExclusive: 'Ordem da UniswapX (ExclusiveDutchOrder, assinada via Permit2)',
		FormatUniswapXV2: 'Ordem da UniswapX (V2DutchOrder, assinada via Permit2)',
		FormatUniswapXV3: 'Ordem da UniswapX (V3DutchOrder, assinada via Permit2)',
		FormatSafeTx: 'Transação do Safe (SafeTx, Safe 1.1.1 ou posterior)',
		FormatSeaport: 'Ordem do Seaport (OrderComponents)',
		FormatCow: 'Ordem do CoW Protocol',
		FormatOneInch: 'Ordem limitada da 1inch (v4)',
		FormatTransferAuthorization: 'Transferência assinada (EIP-3009 TransferWithAuthorization)',
		FormatReceiveAuthorization:
			'Transferência assinada para o beneficiário (EIP-3009 ReceiveWithAuthorization)',
		FormatCancelAuthorization:
			'Cancelamento de uma transferência assinada (EIP-3009 CancelAuthorization)',
		FormatSafeMessage: 'Mensagem do Safe (SafeMessage, ERC-1271 pelo fallback handler do Safe)',
		FormatCometAuthorization: 'Autorização de gestor no Compound III (Comet allowBySig)',
		FormatMorphoAuthorization: 'Autorização no Morpho Blue (setAuthorizationWithSig)',
		FormatAaveDelegation: 'Delegação de crédito no Aave V3 (DelegationWithSig)',
		SubjectPermit2: 'o Permit2',
		SubjectVerifyingContract: 'o contrato verificador',
		FieldBlockNumber: 'o número do bloco',
		FieldBlockHash: 'o hash do bloco',
		FieldParentHash: 'o hash do bloco anterior',
		FieldTimestamp: 'o timestamp do bloco',
		FieldGasLimit: 'o limite de gás do bloco',
		FieldMiner: 'o minerador do bloco',
		FieldMixHash: 'o mixHash do bloco',
		FieldBaseFee: 'a taxa base',
		FieldDifficulty: 'a dificuldade do bloco',
		FieldExcessBlobGas: 'o excesso de gás de blob',
		FieldBlobGasUsed: 'o gás de blob usado',
		FieldL1BlockNumber: 'o número do bloco da L1',
		FieldBalance: 'um saldo',
		FieldNonce: 'um nonce',
		FieldStorageWord: 'uma palavra de armazenamento',
		FieldTraceNonce: 'um nonce no trace',
		FieldTraceBalance: 'um saldo no trace',
		FieldTxIndex: 'o índice da transação',
		FieldTxBlockNumber: 'o número do bloco da transação',
		PanicAssert: 'uma asserção falhou',
		PanicOverflow: 'estouro aritmético (overflow ou underflow)',
		PanicDivisionByZero: 'divisão ou módulo por zero',
		PanicInvalidEnum: 'valor de enum inválido',
		PanicCorruptStorage: 'array de bytes corrompido no armazenamento',
		PanicPopEmpty: 'pop em um array vazio',
		PanicOutOfBounds: 'índice de array fora dos limites',
		PanicTooMuchMemory: 'memória demais alocada',
		PanicUninitializedFunction: 'chamada a uma função não inicializada',
		PanicUnknown: 'código de panic desconhecido',
		SafeGs010: 'gás insuficiente para a transação do Safe (o safeTxGas dela)',
		SafeGs011: 'o reembolso de gás não pôde ser pago em ETH',
		SafeGs012: 'o reembolso de gás não pôde ser pago no token de gás',
		SafeGs013:
			'a chamada falhou e, com safeTxGas e gasPrice iguais a 0, a execução inteira é revertida',
		SafeGs020: 'as assinaturas são curtas demais para o quórum',
		SafeGs021: 'a assinatura de um proprietário que é contrato não é válida',
		SafeGs025: 'falta a aprovação deste hash por um proprietário',
		SafeGs026: 'um signatário não é proprietário, ou os signatários não estão em ordem crescente',
		SafeGs001: 'o Safe não tem quórum definido',
		ProxyEip1167: 'proxy mínimo EIP-1167',
		ProxyEip7511: 'proxy mínimo EIP-7511',
		ProxyEip1967: 'proxy EIP-1967',
		ProxyEip1822: 'proxy EIP-1822 (UUPS)',
		ProxyZeppelinOs: 'proxy ZeppelinOS',
		ProxyEip2535: 'diamond EIP-2535',
		ProxySafe: 'proxy do Safe',
		ProxyEip897: 'proxy EIP-897',
		ProxyCompoundUnitroller: 'Unitroller no estilo do Compound (comptrollerImplementation)',
		Message: 'mensagem',
		Call: 'chamada',
		TemplateSend: 'Enviar',
		TemplateSendFrom: 'Enviar a partir de',
		TemplateApprove: 'Aprovar',
		TemplateIncreaseAllowance: 'Aumentar o limite de gastos',
		TemplateDecreaseAllowance: 'Reduzir o limite de gastos',
		NetEthereum: 'Ethereum',
		NetSepolia: 'Sepolia',
		NetHoodi: 'Hoodi',
		NetBnbChain: 'BNB Chain',
		NetPolygon: 'Polygon',
		NetAvalanche: 'Avalanche C-Chain',
		NetGnosis: 'Gnosis',
		NetArbitrumOne: 'Arbitrum One',
		NetArbitrumNova: 'Arbitrum Nova',
		NetRobinhood: 'Robinhood Chain',
		NetOptimism: 'OP Mainnet',
		NetBase: 'Base',
		NetWorldChain: 'World Chain',
		NetUnichain: 'Unichain',
		NetInk: 'Ink',
		NetSoneium: 'Soneium',
		NetMantle: 'Mantle',
		NetCelo: 'Celo',
		NetXLayer: 'X Layer',
		NetArc: 'Arc',
		NetArcTestnet: 'Arc Testnet',
		NetTempo: 'Tempo',
		NetTempoModerato: 'Tempo Moderato',
		NetMonad: 'Monad',
		NetKaia: 'Kaia',
		NetKaiaKairos: 'Kaia Kairos',
		GapL1DataFee: 'a taxa de dados da L1, cobrada além do gás',
		GapOperatorFee: 'a taxa do operador',
		GapArbitrumL1Gas:
			'o gás cobrado pelos dados da L1, que conta dentro do limite de gás (aqui, a execução recebe o limite inteiro)',
		GapFeeRecipient: 'para onde a rede envia as taxas (o Ethereum queima a taxa base)',
		GapSystemTransactions: 'as transações de sistema da própria rede',
		GapNoRefunds: 'a ausência de reembolso de gás na rede (o valor de gás aqui é menor)',
		GapHalfLimitCharged: 'a cobrança, pela rede, de pelo menos metade do limite de gás',
		GapGasLimitCharged: 'a cobrança, pela rede, do limite de gás inteiro',
		GapPip88Gas:
			'os custos de gás da PIP-88 da Polygon para armazenamento e alguns pré-compilados (o valor de gás aqui é menor; um limite de gás apertado pode se esgotar na rede)',
		GapMonadGas:
			'os custos de gás próprios da Monad para acesso a frio, armazenamento, memória e pré-compilados (um limite de gás apertado pode se esgotar na rede)',
		GapTempoGas:
			'o gás da Tempo para criar estado, 250.000 por novo slot de armazenamento ou nova conta (um limite de gás apertado pode se esgotar na rede)',
		GapMantleTokenRatio: 'o ajuste de gás da Mantle pela razão do token dela, antes da Arsia',
		GapKaiaComputationCost:
			'o limite de custo computacional da Kaia, que pode interromper uma transação que ainda tem gás',
		GapFeeToken: 'as taxas pagas em um token, em vez da moeda nativa',
		GapArcTransferLogs: 'o log Transfer que a Arc grava a cada movimentação de USDC nativo',
		GapSubsecondBlocks:
			'o segundo registrado no próximo bloco: a Base produz um bloco a cada 200 ms e marca cinco com o mesmo segundo, então a execução usa o segundo do bloco mais recente, e o próximo bloco pode estar um segundo à frente',
		GapMonadDelegatedLimits: 'o que a Monad recusa a uma conta delegada pela EIP-7702',
		UnconfirmedTxGasCap: 'o limite de gás por transação',
		UnconfirmedCodeSize: 'os limites de tamanho de contrato',
		UnconfirmedPrecompileLimits: 'os limites de entrada dos pré-compilados',
		UnconfirmedP256Price: 'o preço em gás do P256VERIFY',
		UnconfirmedCalldataFloor: 'se o piso de calldata da EIP-7623 se aplica',
		UnconfirmedGenesisRules: 'com quais regras do Ethereum a rede começou',
		UnconfirmedRevmAmsterdam: 'se as regras Amsterdam do revm cobrem todas as da rede',
		AccountYours: 'a sua conta',
		AccountTheSenders: 'a conta do remetente',
		AccountTheSafe: 'o Safe',
		BuiltinArbitrumPrecompile: 'um dos pré-compilados da Arbitrum (ArbSys e similares)',
		BuiltinArbitrumNodeInterface: 'o NodeInterface da Arbitrum, que só um nó responde',
		BuiltinArbOs: 'a conta própria do ArbOS',
		BuiltinStylusProgram: 'um programa Stylus (WebAssembly)',
		BuiltinBnbPrecompile: 'um dos pré-compilados próprios da BNB Chain',
		BuiltinCas20Token: 'um token CAS20 (os tokens nativos da BNB Chain, BEP-702)',
		BuiltinCas20System: 'a fábrica do CAS20 ou um dos registros dele',
		BuiltinB20Token: 'um token B20 (os tokens nativos da Base)',
		BuiltinBaseSystem:
			'um dos pré-compilados de sistema da Base (a fábrica e os registros do B20, o contexto da transação, o gerenciador de nonce)',
		BuiltinCeloTransfer: 'o pré-compilado de transferência da Celo, usado pelo token CELO',
		BuiltinAvalancheNativeAsset: 'um dos pré-compilados de ativo nativo da Avalanche',
		BuiltinAvalancheWarp: 'o sistema de mensagens Warp da Avalanche',
		BuiltinArcNativeCoin: 'um dos pré-compilados da moeda nativa da Arc (o USDC como moeda do gás)',
		BuiltinTip20Token: 'um token TIP-20 (as stablecoins da Tempo)',
		BuiltinTempoSystem:
			'um dos pré-compilados de sistema da Tempo (taxas, câmbio, registros, chaves)',
		BuiltinMonadStaking: 'o pré-compilado de staking da Monad',
		BuiltinMonadReserve: 'o pré-compilado de saldo de reserva da Monad',
		BuiltinKaiaPrecompile: 'um dos pré-compilados próprios da Kaia',
		BuiltinKaiaLegacyPrecompile:
			'um endereço que é pré-compilado próprio da Kaia para contratos implantados antes do fork Istanbul dela',
		StatusSucceeded: 'foi bem-sucedida',
		StatusFailed: 'falhou',
		RunSucceedsWord: 'é bem-sucedida',
		RunFailsWord: 'falha',
		TraceRefused: 'os RPCs consultados não forneceram o trace do bloco',
		TraceTooLarge: 'o trace do bloco era grande demais para ser baixado',
		TraceInconsistent: 'o trace do bloco era contraditório, então nada dele foi usado',
		TraceOther: 'o trace do bloco não pôde ser usado',
		GasNetworkRules:
			'as regras de gás desta rede não estão modeladas aqui, então os valores não são comparáveis',
		GasArbitrumNoL1: 'o recibo não diz quanto do gás foi para os dados da L1',
		GasRunInconclusive: 'a reexecução não chegou ao fim',
		SpenderPermit2: 'o Permit2',
		NetEthereumMainnet: 'Ethereum (rede principal)',
		HookPre: 'pré-hook',
		HookPost: 'pós-hook',
		SafeCheckOwners: 'getOwners',
		SafeCheckThreshold: 'getThreshold',
		SafeCheckNonce: 'nonce',
		SafeCheckHash: 'getTransactionHash',
		SignInStatement: 'declaração',
		SignInResources: 'recursos'
	},
	/** De quem é o texto de uma citação (`QuoteBy`), como o título da citação diz. */
	quoteBy: {
		Node: 'texto do nó',
		Contract: 'texto do contrato',
		Channel: 'texto do serviço de código-fonte',
		Descriptor: 'texto de quem publicou o descritor',
		List: 'texto da lista de tokens',
		Provider: 'texto do provedor',
		Request: 'texto da própria solicitação',
		Tool: 'texto da ferramenta',
		Template: 'modelo ERC-20 do Elume',
		Transport: 'texto da própria requisição de rede'
	},
	/**
	 * Como se junta uma lista que não é de substantivos (orações, frases, rótulos e valores); uma
	 * lista de substantivos (`AndBare`) é juntada por `Intl.ListFormat`.
	 */
	seps: {
		Comma: ', ',
		Semicolon: '; ',
		Dot: ' · ',
		And: ' e ',
		Colon: ': ',
		Space: ' '
	},
	/**
	 * Posição numa ordem: só o número. O ordinal português concorda em gênero ("168º", "168ª") e
	 * pediria artigo antes do valor, então os modelos escrevem "transação nº {nth}".
	 */
	ordinal: (n: number, intl: string) => n.toLocaleString(intl)
} satisfies LocaleWords;
