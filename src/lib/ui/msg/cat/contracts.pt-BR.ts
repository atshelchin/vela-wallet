/**
 * Mensagens do núcleo, contratos (código, códigos-fonte, compilação, proxy, RPC), em português do
 * Brasil. Mesmo sentido do modelo do núcleo, mesmos slots. Os nomes de RPC (RpcName*) levam o
 * próprio artigo ("o seu RPC (…)"), e os modelos que os inserem usam "segundo {rpc}" ou "{rpc^}:".
 * Espalhado em `PT_BR` (`../pt-BR.ts`).
 */
import type { MsgKey, Template } from '../types.ts';

export const PT_BR_CONTRACTS = {
	ValueNone: 'nenhum',
	ValueUnknown: 'desconhecido',
	ItemList: '{items}',
	RpcNameUser: 'o seu RPC ({host})',
	RpcNamePrivate: 'o serviço de RPC do Elume',
	RpcNamePublic: 'o RPC público ({host})',
	RpcAttemptError: '{rpc^}: erro {code}: {message}',
	RpcAttemptFailed: '{rpc^}: {reason}',
	RpcNoneKnownForChain: 'nenhum RPC conhecido para a rede {chain}: adicione um',
	LatestBlockReadDropped: 'a leitura do bloco mais recente foi descartada',
	NoRpcAnswered: 'nenhum RPC respondeu',
	RpcAnswerUnreadable: '{error}',
	PinTxNotInBlock: 'a transação não está em um bloco',
	PinTxInGenesis: 'a transação está no bloco gênese',
	PinNoBlock: 'o nó não retornou nenhum bloco',
	RpcSaid: '{rpc^}: {what}',
	GetCodeNotString: 'o eth_getCode não retornou uma string',
	RpcAttempts: '{attempts}',
	HttpStatus: 'HTTP {status}',
	TransportSaid: '{reason}',
	BytecodeRead: '{bytes} bytes, segundo {rpc} (sem comprovação)',
	BytecodeNone: 'nenhum, segundo {rpc} (sem comprovação)',
	DelegationRunsCodeOf:
		'a conta executa o código do endereço {delegate}: {bytes} bytes, segundo {rpc} (sem comprovação)',
	CheckedThroughDelegate:
		'O código-fonte e a ABI abaixo são os do delegado. A conta pode mudar a delegação depois; o que aparece aqui é a delegação atual.',
	CodeNotReadByAnyRpc:
		'Nenhum RPC retornou o código ({attempts}), então não houve com o que comparar. Adicione um RPC desta rede para fazer a conferência.',
	LocalCompileExact:
		'o solc {version}, no navegador, reproduziu o código na rede: correspondência exata, metadados incluídos',
	LocalCompilePartial:
		'o solc {version}, no navegador, reproduziu o código na rede: correspondência, exceto nos metadados',
	FilledLibraryAddresses: 'endereços de bibliotecas: {addresses}',
	FilledImmutables:
		'{n|one:{n} valor imutável|many:{n} valores imutáveis|other:{n} valores imutáveis}',
	FilledMetadataSections:
		'{n|one:{n} seção de metadados|many:{n} seções de metadados|other:{n} seções de metadados}, localizadas por uma segunda compilação (o código incorpora outros contratos)',
	PartialMatchSourcesMayDiffer:
		'O código é o mesmo, mas o código-fonte pode diferir do que foi implantado em partes que não alteram o código: comentários, nomes, organização dos arquivos.',
	SourcesDoNotReproduce:
		'{channel} diz que este código-fonte é verificado, mas o solc {version}, no navegador, o compilou em outro código ({reason}). A ABI fornecida por {channel} é apenas uma declaração.',
	SourcesDoNotReproduceNoChannel:
		'O serviço diz que este código-fonte é verificado, mas o solc {version}, no navegador, o compilou em outro código ({reason}). A ABI do serviço é apenas uma declaração.',
	SourcesNotCompiled:
		'Não foi possível compilar aqui o código-fonte: {reason}. A ABI fornecida por {channel} é apenas uma declaração.',
	SourcesNotCompiledNoChannel:
		'Não foi possível compilar aqui o código-fonte: {reason}. A ABI do serviço é apenas uma declaração.',
	NotCompiledTakenOnWord:
		'{reason}: a verificação ({claim}) e a ABI fornecidas por {channel} são aceitas só com base no que {channel} diz; o Elume não as reproduziu.',
	AbiFromLocalCompile:
		'da compilação local ({n|=0:{n} funções|one:{n} função|many:{n} funções|other:{n} funções})',
	AbiAsChannelServes:
		'como {channel} a fornece, não reproduzida aqui ({n|=0:{n} funções|one:{n} função|many:{n} funções|other:{n} funções})',
	AbiAsTheChannelServes:
		'como o serviço a fornece, não reproduzida aqui ({n|=0:{n} funções|one:{n} função|many:{n} funções|other:{n} funções})',
	CompileUnavailable: 'o solc não pôde ser executado no navegador: {reason}',
	CompileSecondFailed:
		'a segunda compilação, que localiza os metadados incorporados, falhou: {reason}',
	CompileNoSources: 'a entrada JSON padrão não tem código-fonte',
	CompileInputNotObject: 'a entrada JSON padrão não é um objeto',
	CompileSettingsNotObject: 'as configurações da entrada JSON padrão não são um objeto',
	CompileOutputNotJson: 'a saída do compilador não é JSON',
	CompileOutputNotObject: 'a saída do compilador não é um objeto',
	CompileReportedErrors: 'o compilador informou erros: {errors}',
	CompileOutputNoContracts: 'a saída do compilador não tem contratos',
	CompileOutputNoContract: 'a saída do compilador não tem o contrato {name}',
	CompileNoDeployedBytecode: 'o contrato {name} não tem bytecode implantado na saída',
	CompileNoBytecodeObject: 'o contrato {name} não tem objeto de bytecode',
	CompileReferenceListUnreadable: 'uma lista de referências não pôde ser lida',
	CompileSourcesNotInput: 'o código-fonte do serviço não forma uma entrada para o compilador',
	CompileEditedOtherMetadata: 'a compilação editada tem outras seções de metadados',
	MismatchLength: 'o código recompilado tem {compiled} bytes; o código na rede, {on_chain}',
	MismatchBytes: 'o código recompilado difere do código na rede',
	MismatchBadOutput: 'a saída do compilador não pode ser usada: {reason}',
	BadOutputLibraryNot20: 'uma referência a biblioteca não tem 20 bytes',
	BadOutputOutsideCode: 'uma referência aponta para fora do código',
	BadOutputTruncatedPlaceholder: 'um marcador de biblioteca truncado',
	BadOutputNotHex: 'o bytecode não é hexadecimal',
	GetCodeNotHex: 'o eth_getCode não retornou bytes em hexadecimal',
	NotAttemptedTrustChannel:
		'O Elume está configurado para aceitar a verificação do serviço em vez de compilar',
	NotAttemptedNotSolidity: 'Só código-fonte em Solidity é compilado localmente',
	NotAttemptedNotRelease: 'O compilador não é uma versão de lançamento do Solidity',
	NotAttemptedNoCode: 'Não foi possível ler o código na rede, então não há com o que comparar',
	ProxyNoDelegatecall: 'não: o código não tem DELEGATECALL, então executa apenas o próprio código',
	ProxyUnrecognized:
		'O código pode delegar chamadas, mas nenhum dos layouts padrão de proxy correspondeu (EIP-1167, EIP-7511, EIP-1967, beacon EIP-1967, EIP-1822, ZeppelinOS, EIP-2535, Safe, EIP-897). Isso é típico de um proxy personalizado ou de um código que delega a bibliotecas. O destino dessas chamadas delegadas não é seguido aqui (uma simulação mostra as que a execução faz).',
	ProxyNotRead: 'Não foi possível determinar se isto é um proxy: {reason}.',
	ProxyRunsCodeOf: '{kind^}: executa o código de {implementation}',
	ProxyKindBeacon: 'proxy beacon EIP-1967 (beacon {beacon})',
	ProxyDiamondFacet: 'diamond EIP-2535: a faceta para o seletor {selector} é {implementation}',
	ProxyDiamondFacetThisCall: 'diamond EIP-2535: a faceta para esta chamada é {implementation}',
	ProxyEvidenceEmbedded: 'o endereço está embutido no código do proxy',
	ProxyEvidenceSlot: 'slot de armazenamento {name} ({value}…), segundo {rpc} (sem comprovação)',
	ProxyEvidenceBeacon: '{slot}; depois, implementation() no beacon {beacon}',
	ProxyEvidenceFacet: 'facetAddress({selector}) no diamond, segundo {rpc} (sem comprovação)',
	ProxyEvidenceGetter:
		'a resposta do próprio contrato à função {getter}, segundo {rpc} (sem comprovação)',
	ProxyBeaconNoImplementation: 'o beacon {beacon} não retornou implementation()',
	ProxyCodeNotRead: 'não foi possível ler o código na rede',
	UpgradeableProxyAtBlock:
		'O proxy guarda o endereço do código executado (a implementação), então quem controla o proxy pode apontá-lo para outro código a qualquer momento. Os dados abaixo descrevem o código como estava no bloco lido.',
	UpgradeableProxyNow:
		'O proxy guarda o endereço do código executado (a implementação), então quem controla o proxy pode apontá-lo para outro código a qualquer momento. Os dados abaixo descrevem o código como está agora.',
	ProxyDetectionAgrees: 'bate ({kind})',
	NoVerifiedSourcesFound:
		'Nenhum serviço que respondeu tem o código-fonte deste código, então não dá para ler o que ele faz.',
	NoVerifiedSourcesSomeNotAsked:
		'Nenhum serviço que respondeu tem o código-fonte deste código, então não dá para ler o que ele faz. Nem todos os serviços puderam ser consultados: {channels}.',
	ChannelNoAnswerBecause: '{channel} ({reason})',
	NoSourceChannelForChain: 'Nenhum serviço de código-fonte cobre esta rede.',
	NoChannelUsableAnswer:
		'Nenhum serviço deu uma resposta válida: {channels}. Não se sabe se existe código-fonte verificado.',
	ChannelRateLimited: 'limite de requisições atingido',
	ChannelAnswerUnreadable: 'uma resposta ilegível',
	ChannelInstanceRefused: 'a instância recusou a requisição',
	ChannelNoAnswer: 'sem resposta',
	CalledFunctionCandidates:
		'Do banco de assinaturas 4byte.sourcify.dev: {list}. Cada uma gera o seletor {selector} (conferido aqui), mas funções diferentes podem ter o mesmo seletor, e nada liga este contrato a nenhuma delas.',
	SignatureSeenVerified: '{signature} (vista em contratos verificados)',
	FourByteKnowsNone: 'o 4byte.sourcify.dev não conhece nenhuma assinatura para este seletor',
	FourByteNotAsked: 'não foi possível consultar o 4byte.sourcify.dev: {reason}',
	FunctionNoVerifiedSources: 'código-fonte verificado não encontrado',
	FunctionNoCodeAtAddress: 'não há código de contrato neste endereço',
	ReadAtLatestNotPosition:
		'Não foi possível ler o bloco da posição pedida ({reason}), então o código, os slots e as chamadas deste contrato foram lidos no bloco mais recente: podem diferir do estado sobre o qual a simulação é executada.',
	NoCodeAtListedAddress:
		'A tabela do Elume lista este endereço como {name}, mas não há código nele nesta rede: aqui ele não é esse contrato, e nenhum nome de protocolo é atribuído a ele.',
	CodeOnFile:
		'o código aqui é o código publicado de {name} (o hash dele, {hash}, é o registrado pelo Elume)',
	CodeNotTheOneOnFile:
		'A tabela do Elume lista este endereço como {name}, mas o código aqui tem o hash {hash}, e não {expected}: não é o código que o Elume tem registrado para esse contrato nesta rede.',
	ImplementationHasNoCode:
		'O proxy aponta para {implementation}, onde não há código: as chamadas ao proxy não fariam nada, ou seriam revertidas.',
	StepReadingCode: 'Lendo o código na rede…',
	StepAskingChannel: 'Consultando {channel} em busca do código-fonte verificado…',
	StepAskingChannelImplementation:
		'Consultando {channel} em busca do código-fonte verificado da implementação…',
	StepCompiling:
		'Compilando o contrato {contract}, com o código-fonte que {channel} fornece, no solc {version} do navegador…',
	StepCompilingImplementation:
		'Compilando o contrato {contract} da implementação, com o código-fonte que {channel} fornece, no solc {version} do navegador…',
	StepResolvingProxy: 'Conferindo se é um proxy…',
	StepReadingImplementation: 'Lendo o código da implementação…',
	StepLookingUpSignature: 'Procurando o seletor no 4byte.sourcify.dev…'
} satisfies Partial<Record<MsgKey, Template>>;
