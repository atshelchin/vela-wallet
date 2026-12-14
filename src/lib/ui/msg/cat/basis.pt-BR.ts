/**
 * Mensagens do núcleo, base (como cada afirmação é sabida), em português do Brasil: trechos em
 * minúscula que aparecem sob cada fato. Mesmo sentido do modelo do núcleo, mesmos slots; nenhum
 * artigo colado num valor ("na rede {chain}", "no bloco {block}"). Os valores {on} são frases do
 * próprio núcleo que começam por "o estado …" (fields.pt-BR.ts, StateOfBlockReturned), por isso
 * vêm depois de "sobre". Espalhado em `PT_BR` (`../pt-BR.ts`).
 */
import type { MsgKey, Template } from '../types.ts';

export const PT_BR_BASIS = {
	BasisReadFromRequest: 'lido na solicitação',
	BasisSimulatedOn: '{how} (simulação sobre {on})',
	BasisByContractEvent:
		'simulação sobre {on}; pelo evento que o contrato emitiu (a declaração do próprio contrato sobre si)',
	BasisByApprovalEvent:
		'simulação sobre {on}; pelo próprio evento Approval do token (o que o próprio token declara sobre uma permissão concedida)',
	ReadOnChainAt: '{what}: leitura na rede {chain}, {at}, segundo {rpc}',
	AtBlockN: 'no bloco {block}',
	AtLatestBlock: 'no bloco mais recente',
	TheRpc: 'o RPC',
	ProfileReadCode: 'o código',
	ProfileReadNonce: 'o nonce (eth_getTransactionCount)',
	ProfileReadBalance: 'o saldo (eth_getBalance)',
	ProfileReadCodeNonce: 'o código e o nonce',
	ProfileReadCreationTx: 'a transação de criação (eth_getTransactionByHash)',
	ProfileReadTimes: 'os horários do bloco de criação e deste bloco',
	BlockscoutAnswerFor: 'a resposta do Blockscout para o endereço ({url})',
	RpcTraceOfBlock: '{rpc^}: trace do bloco {block}',
	BasisDecodedWithTheABIOfSourcesCompiled:
		'decodificado com a ABI do código-fonte compilado aqui e conferido com o código na rede',
	BasisDecodedWithThePublishedSignatureOfThe:
		'decodificado com a assinatura de função publicada para o código listado, que é o código executado aqui',
	BasisTheTokenSOwnTransferEventIn:
		'o próprio evento Transfer do token, com o endereço autorizado como chamador na execução; a permissão de gasto lida depois das chamadas continua sem limite e não mudou',
	BasisTheAllowanceWasNotReadAfterThe: 'a permissão de gasto não foi lida depois das chamadas',
	BasisDecodedWithTheABIASourceChannel:
		'decodificado com a ABI que um serviço de código-fonte fornece, não reproduzida aqui',
	BasisTheABIASourceChannelServes: 'a ABI que um serviço de código-fonte fornece',
	BasisAListSPublisher: 'quem publica uma lista',
	BasisTheExplorerSNameForTheAddress:
		'o nome que o explorador de blocos (Blockscout) dá ao endereço, não conferido aqui',
	BasisTheReRunComparedWithTheReceipt: 'a reexecução, comparada com o recibo',
	BasisTheReRunDoesNotReproduceThe: 'a reexecução não reproduz o status do recibo',
	BasisTheGasIsNotCompared: 'o gás não é comparado',
	BasisStillLooking: 'ainda em busca',
	BasisDecodedStrictlyHereWithTheReproducedABI:
		'decodificado aqui de forma estrita, com a ABI reproduzida',
	BasisEachCandidateDecodedStrictlyHere: 'cada candidato decodificado aqui de forma estrita',
	BasisReadFromTheCalldataHere: 'lido aqui nos dados da chamada',
	BasisReadHereFromTheDecodedArgumentsBy:
		'lido aqui nos argumentos decodificados, pelo esquema de encaminhamento',
	BasisDecodedStrictlyHereFromTheRequestS:
		'decodificado aqui de forma estrita, a partir dos bytes da solicitação',
	BasisTheCodeSHashReadAtThe:
		'o hash do código, lido no bloco, é o registrado pelo Elume; a assinatura de função é a da própria Uniswap',
	BasisTheOfficialERC7730Registry: 'o registro oficial ERC-7730',
	BasisCheckedHereTheRequestAgainstTheDescriptor:
		'conferido aqui: a solicitação comparada com o descritor',
	BasisSignatureAndHashCheckedHereEASRevocation:
		'assinatura e hash conferidos aqui; revogação no EAS segundo a resposta de um RPC',
	BasisNoAuditorIsTrusted: 'nenhum auditor de confiança definido',
	BasisEachTrustedAuditorSAttestationCheckedHere:
		'a atestação de cada auditor de confiança, conferida aqui',
	BasisCrossCheckedHereAgainstAStrictDecoding:
		'conferido aqui com uma decodificação estrita da solicitação',
	BasisTheTokenSOwnUNDERLYINGASSETADDRESS:
		'as respostas do próprio token a UNDERLYING_ASSET_ADDRESS(), POOL() e borrowAllowance() depois das chamadas',
	BasisNotModelledByThisSimulation: 'não modelado por esta simulação',
	BasisTheAccountSAnswersToASafe: 'as respostas da conta às funções de leitura de um Safe',
	BasisThisSimulationSOwnSetting: 'configuração da própria simulação',
	SimHowReceiptStyleGasUsedRefundsApplied: 'gás usado como no recibo, com os reembolsos aplicados',
	SimHowTheEntryPointSUserOperationEventAndUserOperationRevert:
		'o UserOperationEvent e o UserOperationRevertReason do EntryPoint na execução',
	SimHowHandleOpsOnTheEntryPointFromAStand:
		'handleOps no EntryPoint, chamado por um bundler substituto, com a operação como foi assinada',
	SimHowThisCallSResultApproximatedTheAccount:
		'o resultado desta chamada, aproximado: a validação da conta não foi executada',
	SimHowThisCallSResult: 'o resultado desta chamada',
	BasisNotConfirmedAgainstTheNetworkSOwn: 'não confirmado com as fontes da própria rede',
	SimHowTheFailingCallAndAtomicRequiredAsThe:
		'a chamada que falha e o atomicRequired informado na solicitação',
	SimHowTheAccountSBalance: 'o saldo da conta',
	SimHowTheTokenSBalanceOfBeforeAndAfter:
		'o balanceOf do token, antes e depois (quem responde é o código do próprio token)',
	BasisTheTokenSOwnEvent: 'o próprio evento do token',
	SimHowTheAccountSBalanceAndBalanceOfFor:
		'o saldo da conta e o balanceOf de cada token citado por um evento da execução',
	SimHowTheTokenSBalanceOfAgainstItsEvents: 'o balanceOf do token comparado com os eventos dele',
	BasisBalanceOfDoesNotAnswerASingleWord:
		'o balanceOf não responde com uma única palavra de 32 bytes',
	BasisTheTokenSAllowanceDoesNotAnswer:
		'o allowance() do token não responde depois das chamadas, e a execução usou a permissão de gasto',
	SimHowAllowanceReadAfterTheCalls: 'allowance() lido depois das chamadas',
	BasisTheTokenSOwnApprovalEvent: 'o próprio evento Approval do token',
	SimHowIsApprovedForAllReadAfterTheCalls: 'isApprovedForAll() lido depois das chamadas',
	BasisTheTokenSOwnApprovalForAllEvent: 'o próprio evento ApprovalForAll do token',
	SimHowPermit2SAllowanceReadAfterTheCalls: 'allowance() do Permit2 lido depois das chamadas',
	BasisPermit2SOwnApprovalOrPermitEvent: 'o próprio evento Approval ou Permit do Permit2',
	SimHowCREATEAtTheSenderSCurrentNonce:
		'CREATE com o nonce atual do remetente, conforme o RPC informa; quem define o nonce é a carteira, e qualquer transação do remetente incluída antes leva o contrato para outro endereço',
	BasisTheEngineSAddressDiffersFromCREATE2:
		'o endereço calculado pelo motor de execução difere do definido pelo CREATE2, recalculado aqui a partir do criador, do salt e do hash do código de inicialização',
	SimHowThisCreationItsCREATE2AddressIsRecomputed:
		'esta criação; o endereço CREATE2 dela é recalculado aqui a partir do criador, do salt e do hash do código de inicialização, e não depende de nonce',
	SimHowThisCreationAtTheSenderSNonce:
		'esta criação, com o nonce do remetente que esta simulação usou (veja o fato do endereço do contrato)',
	SimHowTheSafeSStorageAfterTheCall: 'o armazenamento do Safe depois da chamada',
	SimHowTheAccountSStorageAfterTheCall: 'o armazenamento da conta depois da chamada',
	SimHowTheAccountSStorageAfterTheCalls: 'o armazenamento da conta depois das chamadas',
	SimHowTheAccountSOwnModuleInstalledModuleUninstalledEvent:
		'o próprio evento ModuleInstalled / ModuleUninstalled da conta na execução',
	SimHowTheAccountSOwnOwnershipTransferredEventIn:
		'o próprio evento OwnershipTransferred da conta na execução',
	SimHowTheSafeSStorageAfterTheCall2:
		'o armazenamento do Safe depois da chamada, lido com o layout de armazenamento que o Safe publica',
	SimHowTheSafeSOwnEventsInThe: 'os próprios eventos do Safe na execução',
	BasisTheGuardSlotCouldNotBeRead: 'não foi possível ler o slot do guard',
	SimHowExecTransactionSReturnValue: 'o valor de retorno do execTransaction',
	SimHowExecTransactionSResult: 'o resultado do execTransaction',
	SimHowTheAccountSCodeAndNonceAfter: 'o código e o nonce da conta depois da execução',
	BasisTheRequestDoesNotSayWhetherIt: 'a solicitação não diz se ela é enviada ou apenas assinada',
	BasisCREATESAddressFollowsFromTheSender:
		'o endereço do CREATE decorre do remetente e do nonce dele',
	BasisCREATESAddressFollowsFromTheSender2:
		'o endereço do CREATE decorre do nonce do remetente no momento em que a transação é incluída; a simulação abaixo o mostra com o nonce atual',
	BasisRecoveredHereFromTheTupleSSignature:
		'recuperado aqui a partir da assinatura da tupla sobre keccak(0x05 ‖ rlp([chain_id, address, nonce])), como a EIP-7702 define',
	BasisNotDeterminedFromTheRequest: 'não determinado a partir da solicitação',
	BasisEIP5792LeavesItToTheWallet: 'a EIP-5792 deixa isso a cargo da carteira e da conta',
	BasisComputedHereKeccak256X19EthereumSignedMessageN:
		'calculado aqui: keccak256("\\x19Ethereum Signed Message:\\n" ‖ comprimento ‖ mensagem), como o personal_sign define',
	BasisReadHereFromTheMessageSText: 'lido aqui no texto da mensagem',
	BasisReadFromTheMessageSOwnLines:
		'lido nas próprias linhas da mensagem, na disposição da EIP-4361',
	BasisTheMessageSOwnFirstLine: 'a primeira linha da própria mensagem',
	BasisComputedHereKeccak2560x05RlpChainId:
		'calculado aqui: keccak256(0x05 ‖ rlp([chain_id, address, nonce])), como a EIP-7702 define',
	BasisRecoveredHereFromTheTupleSSignature2:
		'recuperado aqui a partir da assinatura da tupla e da gêmea dela com o s invertido, sobre keccak(0x05 ‖ rlp([chain_id, address, nonce])), como a EIP-7702 define',
	BasisComputedHereKeccak256X19EthereumSignedMessageN2:
		'calculado aqui: keccak256("\\x19Ethereum Signed Message:\\n" ‖ comprimento ‖ bytes), como a EIP-191 e o geth definem',
	BasisThe32BytesThemselvesAsTheRequest: 'os próprios 32 bytes, como a solicitação os traz',
	BasisTheCaseOfEachLetterComparedHere:
		'a caixa (maiúscula ou minúscula) de cada letra, comparada aqui com o checksum EIP-55',
	BasisReadHereFromTheRequestSJSON: 'lido aqui no texto JSON da solicitação',
	BasisWhetherTheWalletPrependsTheMessagePrefix:
		'a solicitação não permite determinar se a carteira acrescenta o prefixo de mensagem',
	BasisTheAddressIsOneElumeSOwn:
		'o endereço consta, com este nome e nesta rede, na tabela do próprio Elume',
	BasisElumeSOwnDescriptionOfAListed:
		'descrição do próprio Elume de um contrato listado, a partir do código-fonte publicado',
	BasisTheContractNameInTheSourcesA:
		'o nome do contrato no código-fonte com o qual uma compilação local reproduziu o código na rede',
	BasisTheTokenSOwnSymbol: 'o próprio symbol() do token',
	BasisNotAsked: 'não consultado',
	BasisNotAnsweredYet: 'ainda sem resposta',
	BasisTheRevertDataDecodedWithTheError:
		'os dados da reversão, decodificados com as entradas de erro da ABI do código-fonte reproduzido',
	BasisTheRevertDataDecodedWithTheError2:
		'os dados da reversão, decodificados com as entradas de erro da ABI que um serviço de código-fonte fornece, não reproduzida aqui',
	BasisTheABIASourceChannelServesNot:
		'a ABI que um serviço de código-fonte fornece, não reproduzida aqui',
	BasisTheABIOfTheCodeSReproduced: 'a ABI do código-fonte reproduzido ou publicado desse código',
	BasisNoOutcomeFact: 'nenhum fato sobre o resultado',
	ChainDirectoryAt: 'o diretório de redes em {host}',
	BasisStillRunning: 'ainda em execução',
	BasisComputedHereFromTheRequestKeccak2560x1901:
		'calculado aqui a partir da solicitação: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message)), como a EIP-712 define',
	BasisComputedHereHashStructMessage: 'calculado aqui: hashStruct(message)',
	BasisComparedHereWithTheRequestSOwn: 'comparado aqui com os próprios tipos da solicitação',
	BasisReadFromTheSignedMessage: 'lido na mensagem assinada',
	BasisTheRequestSDomainTypeReadHere: 'o tipo do domínio da solicitação, lido aqui',
	BasisTheRequestSDomainComparedHereWith:
		'o domínio da solicitação, comparado aqui com o endereço oficial',
	BasisTheDomainNamesNone: 'o domínio não indica nenhum',
	BasisNamedByTheDomainButNotPart: 'indicado pelo domínio, mas fora do que é assinado',
	BasisTheRequestSSpenderAndChainCompared:
		'o endereço autorizado e a rede da solicitação, comparados aqui com a lista do Elume',
	BasisNotReducedToTheSummarySItems: 'não reduzido aos itens do resumo',
	BasisTheTokenSOwnSymbolAndDecimals: 'o próprio symbol() e decimals() do token, lidos na rede',
	BasisTheSafeSOwnVERSIONReadOn: 'o próprio VERSION() do Safe, lido na rede',
	BasisTheCodeSKeccak256ComputedHereEquals:
		'o keccak256 do código, calculado aqui, é igual ao hash que o safe-deployments publica para essa implantação (cada um conferido com o código dele na rede principal do Ethereum, em novembro de 2026)',
	BasisComputedHereFromTheSignedAmountsAnd:
		'calculado aqui a partir dos valores e horários assinados, como o _locateCurrentAmount do Seaport faz, no horário do bloco lido na blockchain',
	BasisTheSimulationDoesNotShowTheRequest: 'a simulação não mostra os efeitos da solicitação',
	BasisTheAppDataHasNotBeenRead: 'os dados do app (appData) ainda não foram lidos',
	BasisElumeSTokenList: 'a lista de tokens do Elume',
	BasisTheTokenSOwnSymbolComparedHere:
		'o próprio symbol() do token, comparado aqui com a lista de tokens do Elume',
	BasisDecodedWithTheABIOfTheCode:
		'decodificado com a ABI do código-fonte reproduzido ou publicado do próprio código',
	BasisElumeSTablesOrTheReportS: 'as tabelas do Elume ou os cartões do relatório',
	BasisComparedHereWithTheRequest: 'comparado aqui com a solicitação',
	BasisTheSignedAppDataIsZero: 'o appData assinado é zero',
	BasisKeccak256OfTheSuppliedTextComputedHere: 'keccak256 do texto fornecido, calculado aqui',
	BasisNoRequestWasMade: 'nenhuma consulta foi feita',
	BasisKeccak256OfTheReturnedBytesComputedHere: 'keccak256 dos bytes retornados, calculado aqui',
	BasisTheRequestMadeFromThisBrowserIt:
		'a consulta feita deste navegador: ela enviou o hash do appData assinado e nada mais (nenhum endereço, nenhuma ordem)',
	BasisNoVerifiedAppDataDocument: 'nenhum documento de dados do app conferido',
	BasisReadFromTheVerifiedDocument: 'lido no documento conferido',
	BasisTheDocumentIsNotJSON: 'o documento não é JSON',
	BasisTheAppSOwnNameForItself: 'o nome que o próprio app dá a si mesmo, no documento',
	BasisReadFromTheVerifiedDocumentNotInterpreted:
		'lido no documento conferido; não interpretado aqui',
	BasisAnAnomalousEncoding: 'uma codificação fora do padrão',
	BasisNotInCoWSHookFormat: 'fora do formato de hook da CoW',
	BasisReadFromTheVerifiedDocumentHowIt:
		'lido no documento conferido; a forma de cobrança segue uma regra da CoW fora da blockchain',
	BasisCompiledHereAndComparedWithTheCode:
		'compilado aqui e comparado com o código que o RPC retornou',
	BasisNoRPCReturnedTheCode: 'nenhum RPC retornou o código',
	BasisEachChannelSOwnAnswer: 'a resposta de cada serviço',
	BasisNotCheckedYet: 'ainda não conferido',
	BasisTheBlockThePositionNamesAsThe:
		'o bloco que a posição indica, como o nó o identificou; cada leitura abaixo fica fixada no hash dele',
	BasisTheLatestBlockAsTheNodeIdentified:
		'o bloco mais recente como o nó o identificou, aquele sobre o qual a simulação é executada; cada leitura abaixo fica fixada no hash dele',
	BasisScannedHereInTheCodeTheRPC: 'varrido aqui, no código que o RPC retornou',
	BasisHashedHereFromTheReproducedABI: 'hash calculado aqui a partir da ABI reproduzida',
	BasisFromSourcesCompiledHereThatReproduceThe:
		'de código-fonte compilado aqui que reproduz o código',
	BasisNoABIWasFound: 'nenhuma ABI encontrada nos serviços consultados',
	BasisNoReport: 'nenhum relatório',
	BasisTheERC7730DescriptorSRendering: 'a exibição feita pelo descritor ERC-7730',
	BasisNoItemStatesWhatTheRequestDoes: 'nenhum item diz o que a solicitação faz',
	BasisTheListsAsked: 'as listas consultadas',
	BasisTheCodeReadHasNoBasis: 'não há base para o código lido',
	BasisReadFromTheMessageSOwnLines2:
		'lido nas próprias linhas da mensagem, na disposição da EIP-4361, comparado com o horário do bloco que um RPC retornou',
	BasisTheSignerSNonceWasNotRead: 'o nonce do signatário não foi lido',
	BasisTheSignerOrItsNonceIsNot: 'o signatário ou o nonce dele não é conhecido',
	BasisComputedHereFromTheOperationSFields:
		'calculado aqui a partir dos campos da operação, como o getUserOpHash do EntryPoint dela define',
	BasisTheTokenSOwnSymbolAndDecimals2: 'o próprio symbol() e decimals() do token',
	BasisSourcifyAndBlockscout: 'Sourcify e Blockscout',
	BasisComputedHereFromTheRequestSOwn:
		'calculado aqui a partir dos próprios bytes da solicitação, como a ERC-8213 define',
	BasisGoPlusSAddressSecurityAPIAClosed:
		'a API de análise de endereços da GoPlus (um serviço fechado)',
	AnswerNotJson: 'a resposta não é JSON',
	SourcesNotCompiledBasis: 'não foi possível compilar aqui o código-fonte: {reason}',
	Capitalized: '{text^}',
	UnitsTokenAnswers: 'o próprio symbol() e decimals() do token, lidos na rede via RPC',
	NoAbiHasSelector: 'nenhuma ABI tem uma função com este seletor',
	NotDecoded: 'não decodificado',
	CalldataNoSelector: 'os dados da chamada não têm seletor',
	DescriptorAttestedRendering:
		'o descritor ERC-7730, atestado por um auditor de sua confiança (conferido aqui)',
	AbiChannelServes: 'a ABI que {channel} fornece',
	DebtTokenConfirmedByPool:
		'o getReserveData() do pool, depois das chamadas, aponta o token como o token de dívida da reserva',
	OnStateAnd: 'simulação sobre {on}; {what}',
	AllowanceFellByTransfer:
		'o Transfer do token a partir do proprietário, com o endereço autorizado como chamador, e o allowance() lido antes e depois das chamadas, que caiu exatamente no valor movimentado',
	Permit2AllowanceReadAfter: 'allowance() do Permit2 lido depois das chamadas',
	TokenAllowanceReadAfter: 'allowance() do token lido depois das chamadas',
	Permit2AllowanceNoAnswer:
		'o allowance() do Permit2 não respondeu com três palavras de 32 bytes válidas depois das chamadas',
	TokenAllowanceNoAnswer:
		'o allowance() do token não respondeu com uma única palavra de 32 bytes depois das chamadas',
	BasisChannel: '{channel}',
	CodeReadHashed: 'o código, lido na rede {chain} no bloco {block}, com hash calculado aqui',
	CodeReadAt: 'o código, lido na rede {chain} no bloco {block}',
	RegistryUnreadable: '{why^}. Sem o registro, nada aqui é exibido no formato de um descritor.',
	ProviderFailed: '{who}: {why}',
	TemplateBasis: '{named} e o significado de {signature} no padrão ERC-20',
	ListNamesAddressAs:
		'a lista {title}, publicada por {publisher}, que nomeia este endereço como {symbol}',
	ListNamesAddressAsS:
		'a lista {title}, publicada por {publisher}, que nomeia este endereço como {symbol}',
	ElumeListNamesAddressAs:
		'a lista de tokens do Elume ({issuer}), que nomeia este endereço como {symbol}',
	SimHowSafeStorageAnd: 'o armazenamento do Safe depois da chamada; {how}',
	NewImplementationFound:
		'o código da nova implementação, com hash calculado aqui e encontrado entre as implantações que o Safe publica (safe-deployments, cada uma conferida na rede principal)',
	NewImplementationCompared:
		'o código da nova implementação, comparado com as implantações que o Safe publica',
	ImplementationNameReproduced:
		'o nome do contrato de implementação, no código-fonte reproduzido aqui; o código-fonte do próprio proxy o chama de {proxy}',
	ImplementationNameChannel:
		'o nome do contrato de implementação, no código-fonte que um serviço fornece; o código-fonte do próprio proxy o chama de {proxy}',
	SafeReadRunOn: '{what}, numa execução sobre {on}',
	SafeReadOwnersThreshold: 'o getOwners e o getThreshold do Safe',
	SafeReadOwners: 'o getOwners do Safe',
	SafeReadNonce: 'o nonce() do Safe',
	SafeReadVersion: 'o VERSION() do Safe',
	SafeReadGuardSlot: 'o slot do guard do Safe',
	SafeReadViewFunctions: 'as próprias funções de leitura do Safe',
	SimHowYourObservedChanges: 'as mudanças de saldo observadas na sua conta',
	SimHowSendersObservedChanges: 'as mudanças de saldo observadas na conta do remetente',
	SimHowSafesObservedChanges: 'as mudanças de saldo observadas no Safe',
	DomainHashTyped: 'calculado aqui: hashStruct do domínio, com o tipo {ty}',
	VerifyingContractSigned: 'o contrato verificador do domínio, assinado: {role}',
	RoleTokenChecksPermit: 'o token que valida esta permissão',
	RoleTokenChecksAuthorization: 'o token que valida esta autorização',
	RoleTokenChecksCancellation: 'o token que valida este cancelamento',
	RoleContractChecksAuthorization: 'o contrato que valida esta autorização',
	RoleSafeOwnersSignMessage: 'o Safe cujos proprietários assinam esta mensagem',
	RoleSafeOwnersSign: 'o Safe cujos proprietários assinam',
	FormatCheckedPublished:
		'o tipo é exatamente o deste formato, como {source} define o typehash dele (lido em novembro de 2026; não conferido com o código implantado)',
	FormatCheckedUniswapX:
		'o tipo é exatamente o deste formato: o início fixo do Permit2 (encontrado no código implantado do Permit2) e, em seguida, o tipo witness que o contrato {reactor} da UniswapX passa ao Permit2; assinaturas de usuários sobre exatamente este tipo foram recuperadas de ordens que esse reactor executou na rede {on} (conferido em novembro de 2026)',
	FilledOnArbitrumOnly: 'Arbitrum (ele não executou nenhuma na rede principal do Ethereum)',
	FormatCheckedIn:
		'o tipo é exatamente o deste formato; esse typehash foi encontrado {place}, na rede principal do Ethereum (conferido em novembro de 2026)',
	CheckedInEip2612: 'no código implantado do USDC, do UNI e do AAVE',
	CheckedInDai: 'no código implantado do DAI',
	CheckedInPermit2: 'no código implantado do Permit2',
	CheckedInPermit2Witness:
		'no código implantado do Permit2 (o início fixo do tipo; o tipo witness é o do endereço autorizado)',
	CheckedInSafeTx: 'no código implantado dos singletons do Safe 1.1.1, 1.3.0 e 1.4.1',
	CheckedInSeaport: 'no código implantado do Seaport 1.1, 1.4, 1.5 e 1.6',
	CheckedInCow: 'no código implantado do contrato de liquidação do CoW Protocol',
	CheckedInOneInch: 'no código implantado do AggregationRouterV6 da 1inch',
	CheckedInFiatToken: 'no código implantado do FiatTokenV2_2 do USDC',
	CheckedInSafeMessage:
		'no código implantado do CompatibilityFallbackHandler 1.3.0 e 1.4.1 do Safe',
	CheckedInComet: 'no CometExt do Compound III',
	CheckedInMorpho: 'no Morpho Blue',
	CheckedInAave: 'nos tokens de dívida do Aave V3',
	ProbesRunOn:
		'sondagens executadas depois da solicitação, sobre {on}, supondo a delegação e o ETH de quem faz a sondagem',
	ChannelContractName:
		'{channel}: o nome do contrato no código-fonte que ele fornece, não reproduzido aqui',
	WellKnownDeployment:
		'o endereço consta, com este nome e nesta rede, na tabela de implantações conhecidas do próprio Elume, feita a partir das implantações que o protocolo publica ({url})',
	GapNoExplorerForChain: 'nenhuma instância do Blockscout que o Elume conhece cobre a rede {chain}',
	GapSignersOwnAccount:
		'não consultado: é a própria conta do signatário (só o estado dela na blockchain é lido)',
	GapBlockscoutUnknownAddress: 'o Blockscout não conhece o endereço',
	GapBlockscoutNoName: 'o Blockscout não dá nome a ele',
	GapIdentifiedByCodeHash:
		'não consultado: identificado pelo hash do código como {name} (o código lido aqui é o que o Elume tem registrado para ele)',
	GapSourcifyNotAnswered: 'o Sourcify ainda não respondeu',
	GapSourcifyNoRecord: 'o Sourcify não tem registro de implantação dele',
	GapBlockscoutNotAskedSigner: 'Blockscout não consultado (é a própria conta do signatário)',
	GapBlockscoutNoCreation: 'o Blockscout não indica transação de criação',
	GapBlockscoutUnknown: 'o Blockscout não o conhece',
	GapBoth: '{first}; {second}',
	GapGoPlusOff: 'a GoPlus está desativada nas configurações',
	GapBlockTimesNotRead: 'os horários dos blocos não foram lidos',
	ChainReadOnState:
		'leitura na rede {chain}, sobre {on}, com cada leitura fixada nesse hash; as chamadas rodam no revm como o eth_call faria; sem comprovação',
	ChainReadAtBlock:
		'leitura na rede {chain} no bloco {block} ({hash}), segundo {rpc}, com cada leitura fixada nesse hash; as chamadas rodam no revm como o eth_call faria; sem comprovação',
	BasisRpcAnswerAboutTx: '{rpc^}: resposta sobre a transação {hash}',
	BasisRpcHeaderOfBlock: '{rpc^}: cabeçalho do bloco {block}',
	BasisRpcTraceOfBlock: '{rpc^}: trace do bloco {block}',
	BasisTheRpcAsked: 'o RPC consultado'
} satisfies Partial<Record<MsgKey, Template>>;
