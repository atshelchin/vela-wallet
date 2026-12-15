/**
 * O texto em português do Brasil de cada id de mensagem do núcleo (core round 24): escrito para
 * quem usa carteira no Brasil, com os termos do glossário da localidade. O sentido é exatamente o
 * do modelo do núcleo: o que foi lido, o que não foi conferido, de quem é a declaração, o que não
 * foi determinado; nada mais forte nem mais fraco. Os espaços (lacunas) têm os mesmos nomes
 * (`msg.spec.ts` compara). Um valor citado nunca recebe artigo nem contração do modelo: um
 * substantivo português vem antes dele ("na rede {chain}", "o contrato {x}"). As aspas de uma
 * citação são postas pelo renderizador; o modelo não põe as suas.
 */
import type { Templates } from './types.ts';
import { PT_BR_CONTRACTS } from './cat/contracts.pt-BR.ts';
import { PT_BR_SIMULATION } from './cat/simulation.pt-BR.ts';
import { PT_BR_REPORT } from './cat/report.pt-BR.ts';
import { PT_BR_BASIS } from './cat/basis.pt-BR.ts';
import { PT_BR_TITLES } from './cat/titles.pt-BR.ts';
import { PT_BR_ROWS } from './cat/rows.pt-BR.ts';
import { PT_BR_SIGNATURE } from './cat/signature.pt-BR.ts';
import { PT_BR_FIELDS } from './cat/fields.pt-BR.ts';

export const PT_BR = {
	...PT_BR_CONTRACTS,
	...PT_BR_SIMULATION,
	...PT_BR_REPORT,
	...PT_BR_SIGNATURE,
	...PT_BR_ROWS,
	...PT_BR_BASIS,
	...PT_BR_TITLES,
	...PT_BR_FIELDS,
	// --- A solicitação ---
	MethodNotStated: 'não informado: a solicitação não tem envelope JSON-RPC',
	EnvelopeReadAsBatch:
		'nenhum: lida como os parâmetros de wallet_sendCalls (um lote de chamadas, EIP-5792), porque tem {fields}',
	UnknownObjectFields:
		'O objeto não tem "method" e não é uma transação ({{"to", "data", "value", …}}), nem um lote de chamadas (wallet_sendCalls: {{"calls", …}}), nem uma mensagem estruturada EIP-712 ({{"types", "primaryType", "domain", "message"}}), nem uma operação de usuário ERC-4337 ({{"sender", "nonce", "callData", …}}), nem uma transação do Safe no formato em que o Safe a exporta. Os campos dele: {fields}.',
	ChosenChainDiffers:
		'A solicitação indica a rede {request}; você escolheu a rede {chosen}. A leitura e a simulação são feitas na rede {request}, onde a carteira a enviaria.',
	// --- Lotes de chamadas (EIP-5792) ---
	BatchNoCalls: 'O lote não tem chamadas: “calls” está vazio.',
	BatchCallsNotList: '“calls” precisa ser uma lista de chamadas.',
	BatchCallNotObject: 'A chamada {call} não é um objeto com “to”, “data” ou “value”.',
	BatchCallEmpty:
		'A chamada {call} não tem destinatário (“to”) nem dados (“data”): não há nada a enviar.',
	BatchAtomicNotBool: '“atomicRequired” precisa ser true ou false.',
	BatchChainsDiffer:
		'As chamadas indicam redes diferentes ({first} e {second}); uma solicitação é enviada em uma única rede.',
	BatchUnknownField:
		'Tem “calls”, como um lote de chamadas (wallet_sendCalls), mas também “{field}”, que um lote não tem.',
	BatchPreparedCalls:
		'Tem “calls” e “key”: é o wallet_prepareCalls da ERC-7836, que prepara chamadas para serem assinadas depois; o Elume ainda não lê esse formato.',
	BatchAtomic:
		'A carteira precisa executar {n|one:a chamada|many:as {n} chamadas|other:as {n} chamadas} de uma vez: ou todas têm efeito, ou nenhuma tem, sem nada entre elas.',
	BatchNotAtomic:
		'A carteira pode enviar {n|one:a chamada|many:as {n} chamadas|other:as {n} chamadas} uma a uma: se uma falhar, as anteriores podem já ter tido efeito.',
	BatchAtomicityNotStated:
		'A solicitação não diz se as chamadas precisam ser executadas de uma vez.',
	BatchExecutionUndetermined:
		'Como a carteira executa o lote (como uma única transação, pelo código da própria conta, ou como várias transações) depende da carteira e da conta, não desta solicitação.',
	BatchVersionUnknown:
		'{version}: não é uma versão que o Elume conheça (1.0, 2.0.0); os campos são lidos como na 2.0.0',
	CapabilityPaymaster:
		'Outra pessoa pode pagar a taxa de rede: a solicitação pede que a carteira use o paymaster do serviço {host} (ERC-7677). Quem paga, e em que condições, é assunto entre a carteira e esse serviço; isso não é simulado.',
	CapabilityPaymasterNoHost:
		'Outra pessoa pode pagar a taxa de rede: a solicitação pede que a carteira use um paymaster (ERC-7677). Quem paga, e em que condições, é assunto entre a carteira e esse serviço; isso não é simulado.',
	CapabilityOptional:
		'A solicitação pede o recurso de carteira {name}, marcado como opcional: uma carteira sem ele pode ignorá-lo.',
	CapabilityRequired:
		'A solicitação exige o recurso de carteira {name}: uma carteira que não o suporte precisa recusar a solicitação inteira (EIP-5792). O que o recurso faz não é modelado aqui.',
	BatchRunInOrder: 'As chamadas são simuladas em ordem; cada uma vê o que as anteriores mudaram.',
	BatchRunAccountNoCode:
		'Executado como {n|one:{n} transação enviada|many:{n} transações enviadas|other:{n} transações enviadas} pela conta, em ordem; em cada chamada, o remetente (msg.sender) é a conta. Para executá-las de uma vez, a carteira precisa antes atualizar esta conta (EIP-7702); essa atualização não está nesta solicitação e não é simulada.',
	BatchRunAccountDelegated:
		'A conta executa código delegado ao endereço {delegate}. As chamadas são executadas como se a própria conta as enviasse diretamente; esse código, pelo qual a carteira as executaria, não é executado e pode acrescentar validações ou efeitos que não aparecem aqui.',
	BatchRunAccountContract:
		'A conta é um contrato (uma conta inteligente). As chamadas são executadas como se ela mesma enviasse cada uma; na prática, o código dela é que as executa e pode acrescentar validações, taxas ou efeitos que não aparecem aqui.',
	BatchRunAccountNotRead:
		'Cada chamada é executada como enviada pela própria conta, em ordem (msg.sender e tx.origin são a conta). O tipo da conta (comum, delegada ou contrato) não foi lido: uma conta inteligente, ou uma carteira que usa a EIP-7702, executa um lote por meio de código que pode acrescentar validações ou efeitos que não aparecem aqui.',
	BatchCapabilitiesNotRun:
		'Os recursos de carteira que a solicitação pede ({names}) não são executados.',
	RunStoppedInBuiltin:
		'A execução parou dentro do endereço {address}, cujo código nesta rede substitui uma função nativa que o Elume não executa. Não dá para mostrar sucesso nem falha, então nenhum efeito é mostrado.',
	RunStoppedInNamedBuiltin:
		'A execução parou dentro do endereço {address}, que nesta rede é {builtin}: uma função nativa que o Elume não executa. Não dá para mostrar sucesso nem falha, então nenhum efeito é mostrado.',
	RunStoppedAtReservedAddress:
		'A execução chamou o endereço {address}, que não tem código e não é um pré-compilado do Ethereum: nesta rede, pode ser uma função nativa, que o Elume não executa. Não dá para mostrar sucesso nem falha, então nenhum efeito é mostrado.',
	RunUsedAbsentOpcode:
		'A execução usou o opcode {opcode}, que esta rede não tem; o Elume o executou como o Ethereum faz. Não dá para mostrar sucesso nem falha, então nenhum efeito é mostrado.',
	RunReadUnknownValue:
		'A execução leu o opcode {opcode}, cujo valor nesta rede o Elume não conhece. Não dá para mostrar sucesso nem falha, então nenhum efeito é mostrado.',
	RunOutcomeInconclusive: 'inconclusivo: nem sucesso nem falha',
	RunOutcomeNotRun: 'não executada: uma chamada anterior não teve sucesso',
	RunOutcomeSucceeds: 'bem-sucedida',
	RunUsedOpcodeNotModelled:
		'A execução usou o opcode {opcode} com valor, que esta rede valida e registra do jeito dela; o Elume não modela isso. Não dá para mostrar sucesso nem falha, então nenhum efeito é mostrado.',
	RunReadL1BlockHash:
		'A execução leu BLOCKHASH, que nesta rede responde com os hashes de bloco do Ethereum como o ArbOS os guarda; o Elume não modela isso. Não dá para mostrar sucesso nem falha, então nenhum efeito é mostrado.',
	RunUsedMissingNativeCoin:
		'A execução movimenta ou lê moeda nativa, que esta rede não tem: ela recusa transferências de valor e lê todo saldo como 0. Não dá para mostrar sucesso nem falha, então nenhum efeito é mostrado.',
	RunPrecompileInputTooLarge:
		'A execução passou ao pré-compilado {address} uma entrada de {length} {length|one:byte|many:bytes|other:bytes}, mais do que esta rede aceita ali ({max} {max|one:byte|many:bytes|other:bytes}): na rede, pode falhar onde a execução do Elume não falha. Não dá para mostrar sucesso nem falha, então nenhum efeito é mostrado.',
	RunValueRefused:
		'A execução movimenta USDC nativo de ou para o endereço {address}, o que esta rede recusa (o endereço zero, ou uma conta na lista de bloqueio dela). Não dá para mostrar sucesso nem falha, então nenhum efeito é mostrado.',
	RunBelowReserve:
		'A execução deixa o endereço {address} com menos de 10 MON depois de gastar o MON dele, o que a regra de saldo de reserva da Monad pode reverter. Não dá para mostrar sucesso nem falha, então nenhum efeito é mostrado.',
	RunGasAboveUnconfirmedCap:
		'A solicitação fornece {gas} de gás, mais do que os {cap} que o Elume supõe que esta rede permite numa transação, um limite não conferido nas fontes da rede: não se sabe se a rede a recusa. Não dá para mostrar sucesso nem falha, então nenhum efeito é mostrado.',
	NetworkRules:
		'As regras próprias da rede {network} neste bloco, segundo a tabela do Elume: {fork}, sobre as regras {spec} do Ethereum. Não modelado aqui: {gaps}.',
	NetworkRulesComplete:
		'As regras próprias da rede {network} neste bloco, segundo a tabela do Elume: {fork}, sobre as regras {spec} do Ethereum. Nada do que a tabela lista como diferente ficou de fora.',
	NetworkRulesReplayed:
		'As regras próprias da rede {network} neste bloco, segundo a tabela do Elume: {fork}, sobre as regras {spec} do Ethereum. {n|one:{n} transação da rede, amostrada e reexecutada com os traces da própria rede (novembro de 2026), reproduziu|many:{n} transações da rede, amostradas e reexecutadas com os traces da própria rede (novembro de 2026), reproduziram cada uma|other:{n} transações da rede, amostradas e reexecutadas com os traces da própria rede (novembro de 2026), reproduziram cada uma} o status, o gás de execução, os logs e as mudanças de estado da rede, exceto as taxas de rede. Não modelado aqui: {gaps}.',
	NetworkRulesBuiltinsReplayed:
		'As regras próprias da rede {network} neste bloco, segundo a tabela do Elume: {fork}, sobre as regras {spec} do Ethereum, com as funções nativas da moeda nativa da rede executadas aqui. {n|one:{n} transação da rede (blocos inteiros, amostrados em novembro de 2026), reexecutada e comparada com os recibos da rede, reproduziu|many:{n} transações da rede (blocos inteiros, amostrados em novembro de 2026), reexecutadas e comparadas com os recibos da rede, reproduziram cada uma|other:{n} transações da rede (blocos inteiros, amostrados em novembro de 2026), reexecutadas e comparadas com os recibos da rede, reproduziram cada uma} o status, o gás usado e os logs da rede, e o saldo nativo de cada conta no fim do bloco correspondente bateu, exceto as taxas de rede. Não modelado aqui: {gaps}.',
	NetworkRulesBuiltinsUnreplayed:
		'As regras próprias da rede {network} neste bloco, segundo a tabela do Elume: {fork}, sobre as regras {spec} do Ethereum, com as funções nativas da moeda nativa da rede executadas aqui por um código comparado só com recibos da testnet, não com os desta rede. Não modelado aqui: {gaps}.',
	NetworkRulesUnknown:
		'As regras atuais do Ethereum ({fork}, sobre {spec}): o Elume não conhece as regras da rede {chain}, então, onde elas diferirem (custos de gás, taxas, funções nativas, o que os valores do bloco retornam), o resultado mostrado pode não ser o que essa rede faz.',
	NetworkRulesUnknownAtBlock:
		'As regras atuais do Ethereum ({fork}, sobre {spec}): a tabela do Elume só tem as regras da rede {network} a partir de um bloco posterior, então, onde elas diferirem, o resultado mostrado pode não ser o que essa rede fez.',
	RulesUnconfirmed:
		'Não conferido nas fontes da própria rede {network}, então a execução pode diferir da rede em: {items}.',
	// --- Peças que outras frases incluem ---
	InCode: '{ident}',
	// --- Exibição ERC-7730 ---
	DescriptorInRegistry: '{path} no registro oficial',
	DescriptorInRegistryViaImplementation:
		'{path} no registro oficial, vinculado à implementação do proxy (veja a conferência do contrato)',
	DescriptorNoneFoundNoReason: 'nenhum encontrado no registro consultado',
	DescriptorNoneForAddress:
		'nenhum encontrado: não há descritor para a rede {chain} e o endereço {address}',
	DescriptorNoneUnsupportedDomain:
		'não consultado: só se buscam descritores para mensagens EIP-712 cujo domínio tenha chainId e verifyingContract',
	RenderedWithErc20Template:
		'O registro não tem descritor para este contrato, mas o seletor da função é de ERC-20, então os argumentos são mostrados como uma chamada ERC-20. Um seletor tem só 4 bytes: não está confirmado que este contrato se comporte como um token padrão.',
	TemplateSaysWithFields:
		'“{intent}”, com os campos abaixo: os argumentos decodificados como a função ERC-20 que o seletor indica. É o código do contrato que decide o que a chamada faz de fato.',
	TemplateSays:
		'“{intent}”: os argumentos decodificados como a função ERC-20 que o seletor indica. É o código do contrato que decide o que a chamada faz de fato.',
	DescriptorSaysWithFieldsAttested:
		'“{intent}”, com os campos abaixo. É o que diz quem escreveu o descritor, aplicado aos argumentos da solicitação; não é derivado do código do contrato, embora um auditor em quem você confia tenha atestado o descritor.',
	DescriptorSaysAttested:
		'“{intent}”. É o que diz quem escreveu o descritor, aplicado aos argumentos da solicitação; não é derivado do código do contrato, embora um auditor em quem você confia tenha atestado o descritor.',
	DescriptorSaysWithFields:
		'“{intent}”, com os campos abaixo. É o que diz quem escreveu o descritor, aplicado aos argumentos da solicitação; não é derivado do código do contrato, e nenhum auditor em quem você confia atestou o descritor.',
	DescriptorSays:
		'“{intent}”. É o que diz quem escreveu o descritor, aplicado aos argumentos da solicitação; não é derivado do código do contrato, e nenhum auditor em quem você confia atestou o descritor.',
	NamesShownForAddresses:
		'Os nomes e símbolos dos tokens vêm dos próprios contratos dos tokens, e os nomes ENS, de registros reversos conferidos no sentido direto: um contrato pode se chamar do que quiser. O endereço aparece ao lado de cada nome.',
	DescriptorAttested:
		'{auditor} atestou este descritor (UID {uid}): a assinatura recupera o endereço do auditor, cobre o hash do descritor como ele é exibido aqui e não está revogada no EAS',
	NoTrustedAuditors:
		'Nenhum auditor está definido nas suas configurações, então não foi conferido se alguém respalda este descritor. Trate a exibição como uma prévia: adicione o endereço de um auditor para conferir as atestações dele.',
	DescriptorKeyDiffers:
		'A chave de formato dele é {key}, e a função da ABI verificada é {abi}: o mesmo seletor com outros tipos, então o descritor mostra estes bytes como algo que eles não são.',
	RenderingMisreads:
		'{path}: o mecanismo do descritor leu {shown}, e uma decodificação estrita lê {strict}.',
	UnshownArgumentsInMessage:
		'{n|one:O argumento {paths} está na mensagem, mas o descritor não o mostra nem o marca como oculto.|many:Os argumentos {paths} estão na mensagem, mas o descritor não os mostra nem os marca como ocultos.|other:Os argumentos {paths} estão na mensagem, mas o descritor não os mostra nem os marca como ocultos.}',
	UnshownArgumentsInCall:
		'{n|one:O argumento {paths} está na chamada, mas o descritor não o mostra nem o marca como oculto|many:Os argumentos {paths} estão na chamada, mas o descritor não os mostra nem os marca como ocultos|other:Os argumentos {paths} estão na chamada, mas o descritor não os mostra nem os marca como ocultos}; a conferência do contrato mostra todos os argumentos decodificados.',
	CoverageButTrailing:
		'{whole^}: o descritor mostra cada argumento ou o marca como oculto; {bytes|one:{bytes} byte depois deles não aparece|many:os {bytes} bytes depois deles não aparecem|other:os {bytes} bytes depois deles não aparecem} em nenhuma exibição',
	TrailingBytesNoRendering:
		'{bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes} dos dados da chamada {bytes|one:vem|many:vêm|other:vêm} depois de todos os argumentos que a exibição lê: o código no endereço pode lê-{bytes|one:lo|many:los|other:los}, e nada aqui mostra o que {bytes|one:ele contém|many:eles contêm|other:eles contêm}.',
	CoverageComplete: '{whole^}: o descritor mostra cada argumento ou o marca como oculto',
	HiddenOnPurpose:
		'{paths}: quem escreveu o descritor marcou como nunca visível, por julgar que não valia a pena mostrar.',
	// --- Cartões: código, código-fonte, nomes, perfis ---
	CardHasCode: '{address}: tem código',
	CardNoCode: '{address}: sem código',
	HasCode: 'tem código',
	NoCode: 'sem código',
	SourcesReproduced: 'código-fonte reproduzido aqui',
	ChannelServesSources: '{channel} fornece código-fonte verificado',
	NoVerifiedSources: 'código-fonte verificado não encontrado',
	SourcesNotCheckedNoCode: 'código-fonte não conferido: não há código no endereço',
	SourcesNotCheckedUnreadable: 'código-fonte não conferido: não foi possível ler o código',
	SourcesNotCheckedDelegated:
		'código-fonte não conferido: uma conta delegada ao endereço {delegate} (o código dela é o designador de delegação 0xef0100…): o código-fonte do delegado está no cartão dele',
	Name: '{name}',
	ProfileNotAskedNoExplorer:
		'não consultado: o Elume não conhece um explorador de blocos para esta rede',
	ProfileAskedNoAnswerYet: 'consultado ({url}), ainda sem resposta',
	ProfileAnswered: 'respondeu ({url})',
	ProfileAskedNoUsableAnswer: 'consultado ({url}), sem resposta válida',
	ProfileAskedHttp: 'consultado ({url}), sem resposta válida: HTTP {status}',
	// --- Listas ---
	OnBlockList:
		'este endereço está na lista {title}, uma lista de bloqueio publicada por {publisher} (a entrada dele: {entry})',
	TokenListNamesTokenWithDecimals:
		'a lista {title}, de {publisher}, identifica este endereço como o token {token} ({decimals|=0:sem casas decimais|one:{decimals} casa decimal|many:{decimals} casas decimais|other:{decimals} casas decimais})',
	TokenListNamesTokenWithDecimalsS:
		'a lista {title}, de {publisher}, identifica este endereço como o token {token} ({decimals|=0:sem casas decimais|one:{decimals} casa decimal|many:{decimals} casas decimais|other:{decimals} casas decimais})',
	TokenListNamesToken:
		'a lista {title}, de {publisher}, identifica este endereço como o token {token}',
	TokenListNamesTokenS:
		'a lista {title}, de {publisher}, identifica este endereço como o token {token}',
	AllowListNames: 'a lista {title}, de {publisher}, identifica este endereço como: {entry}',
	AllowListNamesS: 'a lista {title}, de {publisher}, identifica este endereço como: {entry}',
	OnNoList: 'não está em nenhuma das listas consultadas',
	ListNotLoaded: 'não conferido: não foi possível carregar a lista {title} ({why})',
	ListNotFetchedYet: 'ainda não baixada',
	ListNotFetchedForChain: 'não baixada para a rede {chain}',
	ListTooManyEntries: 'mais de {n} entradas',
	ListFileHttp: '{file}: HTTP {status}',
	ListFileTooLarge: '{file}: acima do tamanho máximo',
	ListFileNotJson: '{file}: não é JSON',
	ListFileFailed: '{file}: {reason}',
	// --- Digests ---
	DigestOf: '{digest} ({covers})',
	CoversCalldataTo:
		'os dados da chamada (para {to}), {bytes} {bytes|=0:bytes|one:byte|many:bytes|other:bytes}',
	CoversCalldataCreation:
		'os dados da chamada (a criação de um contrato), {bytes} {bytes|=0:bytes|one:byte|many:bytes|other:bytes}',
	CoversCallTo: 'chamada {n} (para {to}), {bytes} {bytes|=0:bytes|one:byte|many:bytes|other:bytes}',
	CoversCallCreation:
		'chamada {n} (a criação de um contrato), {bytes} {bytes|=0:bytes|one:byte|many:bytes|other:bytes}',
	CoversTypedData: 'a mensagem estruturada',
	CoversMessage: 'a mensagem, {bytes} {bytes|=0:bytes|one:byte|many:bytes|other:bytes}',
	// --- Horários ---
	TimeAt: '{time} ({unix})',
	TimeLargestDate: '{time} ({unix}, o maior uint{bits}: é uma data, não “nunca”)',
	TimeNeverLargest: 'nunca (o maior uint{bits})',
	TimeNeverInPractice: '{time} ({unix}): na prática, nunca',
	TimeBeyond9999: '{n}, depois do ano 9999: na prática, nunca',
	// --- O que uma chamada concede, pelo seletor ---
	RawUnitsUnlimitedInEffect: '{n}, na prática sem limite (2^128 unidades brutas ou mais)',
	RawUnits:
		'{n} {n|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas}',
	ExpiresEndOfBlock: 'o fim do bloco em que ela é definida (expiração 0)',
	Permit2At: 'Permit2 ({address})',
	NotPermit2At: '{address} (com as funções do Permit2, mas fora do endereço oficial do Permit2)',
	DelegateScopeComet:
		'no Compound III (Comet; allow fica na extensão CometExt dele), um gestor pode retirar e transferir o ativo-base e o colateral da conta, e tomar empréstimo em nome da conta (o hasPermission do Comet).',
	DelegateScopeMorpho:
		'no Morpho Blue, um endereço autorizado pode retirar ativos, tomar empréstimo e retirar colateral em nome da conta (o _isSenderAuthorized do Morpho).',
	DelegateScopeAave:
		'no Aave V3, o delegado pode tomar empréstimo usando o crédito de quem delegou, até o valor assinado (delegação de crédito): a dívida é de quem delegou.',
	DelegateScopeUnknown:
		'o que um delegado pode fazer ali (tomar empréstimo, resgatar, mover posições) depende do código.',
	SetsAllowance:
		'Define em {amount} a permissão de gasto de {spender} sobre os tokens do remetente no contrato {contract}: a partir daí, {spender} pode transferi-los a qualquer momento, até a permissão ser usada por completo ou revogada.',
	RaisesAllowance:
		'Aumenta em {amount} a permissão de gasto de {spender} sobre os tokens do remetente no contrato {contract}: a partir daí, {spender} pode transferi-los a qualquer momento, até a permissão ser usada por completo ou revogada.',
	ApprovesCollection:
		'Permite que {operator} transfira todos os tokens que o remetente tem no contrato {contract}, agora e depois, até a permissão ser revogada.',
	MakesOwner:
		'Torna {owner} proprietário do contrato {contract}: o que o proprietário pode fazer ali (atualizá-lo, definir parâmetros, movimentar o que ele guarda) depende do código.',
	PointsAtNewCode:
		'Aponta o contrato {contract} para um novo código, {code}: a partir daí, é esse código que decide o que o contrato {contract} faz.',
	MakesAdmin: 'Torna {admin} administrador do contrato {contract}, com poder de atualizá-lo.',
	CreditDelegation:
		'Permite que {delegatee} tome emprestado até {amount} do ativo deste token de dívida usando o crédito do remetente (delegação de crédito do Aave V3, approveDelegation no contrato {contract}, como o DebtTokenBase do Aave a define): a dívida é do remetente, e os ativos emprestados vão para o delegado.',
	SubmitsDelegateSignature:
		'Envia a assinatura do endereço {owner} que permite que {who} aja em nome dessa conta no contrato {contract} ({function}): {scope}',
	GrantsDelegate:
		'Permite que {who} aja em nome do remetente no contrato {contract} ({function}): {scope}',
	GrantsRole:
		'Dá o papel {role} no contrato {contract} para {who}: o que o papel permite depende do código.',
	SendsRawUnits:
		'Envia {n} {n|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas} do token no endereço {contract} para {recipient}.',
	SetsAllowanceByPermit:
		'Define em {amount} a permissão de gasto de {spender} sobre os tokens {senders|true:do remetente|false:do endereço {owner} (não do remetente)} no contrato {contract}, com um permit assinado pelo endereço {owner} ({usable}): a partir daí, {spender} pode transferi-los a qualquer momento, até a permissão ser usada por completo ou revogada.',
	SetsAllowanceByDaiPermit:
		'Define em {amount} a permissão de gasto de {spender} sobre os tokens {senders|true:do remetente|false:do endereço {owner} (não do remetente)} no contrato {contract}, com um permit assinado pelo endereço {owner} ({usable}; o permit “allowed” do DAI, sem limite): a partir daí, {spender} pode transferi-los a qualquer momento, até a permissão ser usada por completo ou revogada.',
	UsableAnyTimeDai:
		'pode ser usado a qualquer momento: no DAI, expiração 0 significa que o permit nunca expira',
	UsableUntil: 'pode ser usado até {time}',
	SelfPermit:
		'Faz o contrato {contract} enviar o permit assinado do remetente (selfPermit) ao token no endereço {token}: a permissão de gasto do contrato {contract} sobre os tokens do remetente ali passa a ser {amount}, até ser usada por completo ou revogada.',
	SelfPermitIfNecessary:
		'Faz o contrato {contract} enviar o permit assinado do remetente (selfPermit) ao token no endereço {token}: a permissão de gasto do contrato {contract} sobre os tokens do remetente ali passa a ser {amount}, até ser usada por completo ou revogada (IfNecessary: só se a permissão já estiver abaixo disso; caso contrário, nada é enviado e a permissão continua como está).',
	Permit2Approves:
		'Permite que {spender} movimente no máximo {amount} dos tokens do remetente no endereço {token} via {permit2}{until|TimeNeverLargest:; expiração: {until}|other:, até {until}}. O Permit2 só movimenta um token em que o remetente tenha aprovado o Permit2.',
	Permit2SubmitsPermit:
		'Envia para {permit2} um permit assinado pelo endereço {owner} ({deadline|TimeNeverLargest:expiração: {deadline}|other:que pode ser usado até {deadline}}): a partir daí, {spender} pode movimentar, dos tokens {senders|true:do remetente|false:do endereço {owner} (não do remetente)}, {allowances}. O Permit2 só movimenta um token se o proprietário desse token tiver aprovado o Permit2 nele.',
	UpToAtUntil:
		'no máximo {amount} do token no endereço {token}{until|TimeNeverLargest:; expiração: {until}|other:, até {until}}',
	Permit2MovesUnderAllowances:
		'Faz {permit2} movimentar {moves}, dentro das permissões de gasto que o Permit2 registra para quem chama.',
	Permit2MovesBySignature: 'Faz {permit2} movimentar {moves}, com uma assinatura do proprietário.',
	MovesFromSender: '{amount} do token no endereço {token}, do remetente para {to}',
	MovesFrom: '{amount} do token no endereço {token}, de {from} para {to}',
	MovesAt: 'Movimenta {what}, de {from} para {to}, no contrato {contract}.',
	AmountOfTokenId: '{n} do token de ID {id}',
	TokenId: 'token de ID {id}',
	RawUnitsOrTokenId: '{id} unidades brutas (ou o token de ID {id})',
	BySelector:
		'{what} A função é identificada pelo seletor de 4 bytes como {signature}; outra função poderia ter o mesmo seletor, e é o código do contrato que decide o que ela faz.',
	InCallsBySelector:
		'Em {path}: {what} A função é identificada pelo seletor de 4 bytes como {signature}; outra função poderia ter o mesmo seletor, e é o código do contrato que decide o que ela faz.',
	InnerCall: 'chamada interna {n} ({signature})',
	// --- O formato da solicitação ---
	AddressIfIncluded: '{address} (se a transação for incluída)',
	CreateAddressNoSender: 'desconhecido: a solicitação não indica o remetente',
	CreateAddressNoNonce:
		'desconhecido: depende do nonce, que a solicitação deixa a cargo da carteira',
	PlainTransferByShape:
		'Não há dados da chamada, então nenhuma função é indicada. Se o destinatário for um contrato, o código receive ou fallback dele ainda é executado; isso não foi conferido.',
	CallsFunctionOn:
		'Chama a função {selector} em {to}. A conferência do contrato abaixo identifica a função e decodifica os argumentos quando consegue; a seção ERC-7730 mostra como um descritor os descreve, quando existe um.',
	CallsFunctionOnRecipient:
		'Chama a função {selector} no destinatário. A conferência do contrato abaixo identifica a função e decodifica os argumentos quando consegue; a seção ERC-7730 mostra como um descritor os descreve, quando existe um.',
	CallWithoutSelector:
		'Os dados da chamada têm menos de 4 bytes, então não indicam nenhuma função; quem os receberia é o código fallback do destinatário.',
	DeploymentInitCode:
		'Não há destinatário, então os dados da chamada são usados como código de inicialização de um novo contrato. O que esse contrato faz não foi examinado.',
	// --- O resumo ---
	NotReducedToItems:
		'Não foi reduzido aos itens do resumo: o relatório completo abaixo diz o que se sabe a respeito.',
	ItemsFromRequestData:
		'A simulação não mostra isso, então os itens aqui são o que os dados da solicitação indicam, não o que a execução mostra.',
	BackNotSplitPerItem:
		'A ordem entrega {given} itens juntos em troca de um item pago ao ofertante: o que volta não é dividido entre o que é entregue, então aparece na ordem acima, não junto de cada item aqui.',
	// --- Assinaturas ---
	TokenHonoursPermitUnchecked:
		'Não foi conferido se o contrato no endereço verificador implementa a EIP-2612 como especificada; quem decide é o código dele.',
	// --- Permissões de gasto que uma execução usa ---
	OnlyLosesAssets:
		'No estado observado, {account} só perde ativos (sem contar o gás). É o que se vê num pagamento ou num presente, e também numa solicitação que os envia para onde o signatário não pretendia: confira para onde eles vão.',
	AllowanceLeftNotDetermined:
		'{owner} deu uma permissão de gasto sobre o token {token} para {spender} nesta execução, e {spender} movimentou esses tokens em seguida: o que resta da permissão não foi determinado, porque o allowance() do token não responde depois das chamadas.',
	// --- Conferência dos contratos ---
	SelectorNotInAbi:
		'O seletor {selector} não está na ABI acima. A chamada pode chegar a um código que esta conferência não identificou (um proxy personalizado ou uma função fallback).',
	NotAContract:
		'O RPC não retornou código neste endereço no bloco lido: nenhuma função é executada ali agora, e os dados da chamada são só dados; ainda é possível implantar código ali depois. Nada mais foi consultado.',
	// --- O que a simulação não modela ---
	SafeExecViaExecTransaction:
		'Executado como o signatário chamando o execTransaction do Safe, então o próprio código do Safe faz a chamada, como na rede (msg.sender é o Safe; um DELEGATECALL executa o código do alvo no contexto do próprio Safe). O signatário faz as vezes de quem a executa: aqui, tx.origin e quem chama o execTransaction são o signatário, e um guard que restringe quem executa pode decidir de outro modo para outra pessoa. Nenhum ETH é enviado junto: um executor que envie ETH aumenta o que o Safe tem para a chamada.',
	ApprovalsAsApprovedHashes:
		'As aprovações dos proprietários são fornecidas como assinaturas de hash aprovado do Safe (v = 1); a transação real leva as assinaturas deles. As validações do Safe tratam as duas do mesmo jeito; um guard que inspecione os bytes da assinatura vê bytes diferentes aqui.',
	SafeExecDirect:
		'Executado como o Safe chamando o alvo diretamente: msg.sender é o Safe, como na rede; aqui, tx.origin é o Safe, e não quem a executa. Não executado: as assinaturas dos proprietários e o quórum, a validação do nonce, as validações de um guard antes e depois da chamada e qualquer reembolso de gás (gasPrice). O código do próprio Safe também não é executado; a chamada é feita como o Safe 1.3.0 e o 1.4.1 a fazem (código-fonte publicado).',
	NewContractNotExamined:
		'O código aparece só pelo tamanho: o que ele faz, e se corresponde a algum código-fonte publicado, não é conferido aqui.',
	UserOpExecutionContext:
		'A conta é chamada pelo EntryPoint (msg.sender, como numa operação real), mas aqui tx.origin é o EntryPoint, e não o bundler, e o callGasLimit não é aplicado.',
	RunThroughEntryPoint:
		'Enviado como um bundler envia: handleOps com esta única operação, a partir de um bundler substituto que também é o beneficiário, então a validação do EntryPoint (assinatura, nonce, pré-financiamento, paymaster), a execução e o postOp acontecem como na rede. Aqui o gás é cobrado sem taxa base, então as taxas pagas são diferentes; as outras operações que um bundler põe no mesmo pacote não são executadas.',
	RefusedThenRunDirectly:
		'O EntryPoint recusou esta operação (veja a Validação): enviada como está, ela não seria executada, a não ser que o que falhou aqui seja algo que só um bundler fornece. O que aparece é a chamada da conta executada diretamente, sem validateUserOp, pré-financiamento nem paymaster: o que a chamada faria se fosse executada, não o efeito de enviar esta operação.',
	FailingOperationStillIncluded:
		'Quando a chamada da conta reverte, o EntryPoint inclui a operação mesmo assim, e a conta (ou o paymaster dela) paga as taxas de rede; só os efeitos da chamada são desfeitos.',
	// --- Uma transação informada pelo hash ou por um link ---
	RpcYours: 'o seu RPC ({host})',
	RpcRelay: 'o relay do Elume',
	RpcPublic: 'o RPC público {host}',
	NetworkById: 'rede {id}',
	LinkTestnet:
		'{host} é a rede {network}, uma rede de teste que o Elume não atende. As transações dela não são buscadas em nenhuma outra rede.',
	LinkUserOperation:
		'{host} aponta para uma operação de usuário ERC-4337: o hash dela não é o de uma transação, e o Elume ainda não busca operações de usuário. Para explicar o pacote que a levou, cole o hash dessa transação.',
	LinkSafeTransaction:
		'{host} aponta para uma transação do Safe: o hash dela é do próprio Safe, não de uma transação na rede, e o Elume ainda não busca esse tipo. Cole a solicitação de assinatura dela, ou o hash da transação que a executou.',
	LinkNetworkNotRun: '{host} indica a rede {chain}, que o Elume não atende.',
	LinkNotATransaction:
		'{host} é um explorador de blocos que o Elume conhece, mas esta página não é de uma transação: cole o link de uma transação (…/tx/0x…) ou o hash dela.',
	LinkHostUnknown: 'O Elume não conhece o site do link, {host}: a rede não é deduzida dele.',
	LinkNamesNoNetwork: 'O link ({host}) não indica nenhuma rede.',
	LinkUnknownNetwork:
		'O link ({host}) indica a rede {name}, que o Elume não conhece por esse nome: a rede não é deduzida dele.',
	TxProbing:
		'Buscando a transação {hash} pelo relay do Elume {n|one:na única rede atendida|many:nas {n} redes atendidas|other:nas {n} redes atendidas} ({answered|=0:nenhuma respondeu|one:{answered} respondeu|many:{answered} responderam|other:{answered} responderam} até agora)…',
	TxFetching: 'Buscando a transação {hash} na rede {network}…',
	TxNotFound:
		'Nenhuma transação com o hash {hash} na rede {network}: {rpc} respondeu que não tem nenhuma. Ela pode estar em outra rede, ainda não ter sido vista por este nó, ter sido descartada ou substituída (uma visão da mempool, que nenhum nó guarda como fato), ou nem ser o hash de uma transação: pode ser de uma operação de usuário, de uma transação do Safe, de uma mensagem ou de um bloco.',
	TxNotFoundMaybeUserOperation:
		'{host} também mostra operações de usuário ERC-4337 pelo hash nas páginas de transação: pode ser uma delas, e o Elume ainda não busca operações de usuário.',
	TxIsBlockHash: 'Este é o hash do bloco {block} na rede {network}, não de uma transação.',
	TxNotOnRelay:
		'O relay do Elume não encontrou nenhuma transação com este hash {n|one:na única rede atendida|many:nas {n} redes atendidas|other:nas {n} redes atendidas} ({networks}). Escolha a rede em que procurar: a consulta é feita lá, pelos RPCs dela.',
	TxRelayIncomplete:
		'O relay do Elume respondeu por {answered} das {n} redes atendidas e não encontrou nenhuma transação com este hash nelas; {unanswered|=0:todas responderam|one:{unanswered} não respondeu|many:{unanswered} não responderam|other:{unanswered} não responderam}. Escolha a rede em que procurar.',
	TxOnSeveral:
		'Há uma transação com este hash em {n} redes: {networks}. O mesmo hash pode, sim, estar em várias (uma transação assinada sem ID de rede e reenviada; uma implantação sem chave): escolha qual explicar.',
	TxLookupFailed: 'Não foi possível ler a transação {hash} na rede {network}: {why}',
	TxNotRequestDeposit:
		'Um depósito que a rede fez a partir da L1 (tipo {kind}): ninguém o assinou nesta rede, então não há solicitação a explicar. Só o recibo aparece.',
	TxNotRequestSystem:
		'Uma transação que a própria rede fez (tipo {kind}): ninguém a assinou, então não há solicitação a explicar. Só o recibo aparece.',
	TxNotRequestTempo:
		'Uma transação da Tempo (tipo 0x76: um lote de chamadas com regras de taxa próprias), que o Elume ainda não reconstrói: só o recibo aparece.',
	TxNotRequestUnknown:
		'Uma transação do tipo {kind}, que o Elume não reconstrói: só o recibo aparece.',
	TxNotRebuilt:
		'Não dá para reconstruir uma solicitação a partir da transação como {rpc} a retornou: {why}',
	MinedSucceeded: 'Bem-sucedida: no bloco {block}, transação {position} de {count}, em {time}.',
	MinedFailed:
		'Falhou (revertida): no bloco {block}, transação {position} de {count}, em {time}. Uma transação revertida não muda nada além do nonce e do saldo do remetente (a taxa de rede).',
	MinedReceiptUnread:
		'No bloco {block}, transação {position} de {count}, em {time}; não foi possível ler o recibo, então não se sabe se ela teve sucesso: {why}',
	MinedPending:
		'Ainda não está em um bloco, segundo a resposta de {rpc} (bloco mais recente: {head}). Ela é explicada como se fosse enviada agora.',
	MinedFee: 'Taxa de rede paga: {fee} ({gas} de gás, com preço de {price} por unidade de gás).',
	MinedFeeL1:
		'Taxa de rede paga: {fee} ({gas} de gás, com preço de {price} por unidade de gás, mais uma taxa de dados da L1 de {l1}).',
	MinedConfirmations:
		'{n|=0:Nenhum bloco depois dela|one:{n} bloco depois dela|many:{n} blocos depois dela|other:{n} blocos depois dela}, até o bloco {head}.',
	MinedFrom: 'Segundo a resposta de {rpc}: a transação e o recibo dela.',
	MinedSenderIsCoinbase:
		'O remetente, {sender}, também é quem recebe as taxas deste bloco (a coinbase dele), segundo o cabeçalho do bloco.',
	MinedPre155:
		'Assinada sem ID de rede (antes da EIP-155): é válida em qualquer rede que a aceite; esta é a rede em que ela foi encontrada.',
	MinedRebuilt:
		'A solicitação abaixo é reconstruída a partir da transação {hash} como {rpc} a retornou: remetente, destinatário, valor, dados, limite de gás e nonce, além da lista de acesso, dos hashes de blob e das autorizações, quando ela os tem.',
	MinedArbitrumGas:
		'O limite de gás reconstruído é o da transação ({limit}) menos os {l1} de gás que, segundo o recibo, foram para os dados da L1: ou seja, o gás que a execução teve disponível.',
	MinedBundle:
		'Esta transação é um pacote de {n} {n|one:operação de usuário|many:operações de usuário|other:operações de usuário} (handleOps da ERC-4337): o que é explicado abaixo é a chamada do bundler. Para explicar uma operação, é preciso a solicitação dela; buscar uma operação pelo hash ainda não é possível.',
	MinedFeeNotIncluded:
		'Os saldos da reexecução deixam a taxa de rede de fora: a taxa de rede paga é a do recibo.',
	MinedFeeNotIncludedBlob:
		'Os saldos da reexecução deixam de fora a taxa de gás (a taxa de rede paga é a do recibo), mas incluem a taxa de blob, que a execução cobra.',
	MinedLaterNotChecked:
		'O que ela deixou em vigor é o que a reexecução mostra, logo antes de ela ser confirmada; não é conferido aqui se isso continua em vigor hoje.',
	MomentBeforeApplied:
		'Reexecutada logo antes desta transação: o estado após o bloco {parent}, com {n|one:a transação anterior do bloco {block} aplicada|many:as {n} transações anteriores do bloco {block} aplicadas|other:as {n} transações anteriores do bloco {block} aplicadas}, a partir do trace do bloco fornecido por {rpc}.',
	MomentBeforeFirst:
		'Reexecutada logo antes desta transação, a primeira do bloco {block}: o estado após o bloco {parent}, sem nada antes dela a aplicar.',
	MomentBeforeNotApplied:
		'Reexecutada no início do bloco {block}, não logo antes desta transação: o que {n|one:a transação anterior|many:as {n} transações anteriores|other:as {n} transações anteriores} nesse bloco {n|one:mudou|many:mudaram|other:mudaram} não é aplicado ({why}).',
	MomentBeforeUnread: 'Não foi possível ler o estado logo antes desta transação: {why}',
	MomentNow:
		'Reexecutada no estado mais recente (bloco {block}), como se a mesma chamada fosse enviada agora.',
	NowPreface:
		'Esta transação já foi confirmada (bloco {block}; na rede, ela {status}). O nonce {nonce} dela já foi usado, então ela não pode ser enviada de novo como está; esta execução ignora o nonce e executa só a chamada. Uma chamada que funcionou uma vez pode falhar se repetida: uma ordem já executada, uma assinatura ou um nonce já usados, um prazo ou um horário de bloco já passados.',
	NowPrefaceNext:
		'Esta transação já foi confirmada (bloco {block}; na rede, ela {status}). O nonce {nonce} dela já foi usado (o próximo do remetente é {next}), então ela não pode ser enviada de novo como está; esta execução ignora o nonce e executa só a chamada. Uma chamada que funcionou uma vez pode falhar se repetida: uma ordem já executada, uma assinatura ou um nonce já usados, um prazo ou um horário de bloco já passados.',
	NowAuthorizations:
		'{n|one:A autorização dela foi assinada para um nonce que agora já está usado: o protocolo ignora autorizações assim, então a execução não a aplica, ao contrário da transação original, que a aplicou|many:As {n} autorizações dela foram assinadas para nonces que agora já estão usados: o protocolo ignora autorizações assim, então a execução não as aplica, ao contrário da transação original, que as aplicou|other:As {n} autorizações dela foram assinadas para nonces que agora já estão usados: o protocolo ignora autorizações assim, então a execução não as aplica, ao contrário da transação original, que as aplicou}.',
	MinedOriginal: 'A transação original {status} na rede (recibo).',
	RerunAgrees: 'A reexecução {status}, como a transação na rede (recibo).',
	RerunNotReproduced:
		'Na rede, a transação {chain}; aqui, a reexecução {run}: a reexecução não reproduz esta transação, então o que ela movimentou não aparece como o que aconteceu.',
	RerunGasSame: 'Gás: {gas}, o mesmo do recibo.',
	RerunGasDiffers:
		'O gás é diferente: {run} aqui, {chain} na rede. O estado ou as regras aqui não são exatamente os da rede, então a reexecução não é exata.',
	RerunGasNotCompared: 'O gás não é comparado com o do recibo: {why}.',
	NetworkByIdListed: 'rede de ID {id}',
	ListNoEntriesForChain: 'carregada, sem entradas para a rede {chain}: lá ela não verifica nada',
	DelegateScopeVenus:
		'no Venus, um delegado aprovado pode tomar empréstimo pela conta, com a dívida na conta e os recursos indo para o delegado (borrowBehalf), e resgatar os ativos que a conta depositou, pagos ao delegado (redeemBehalf, redeemUnderlyingBehalf): ele pode levar o colateral e deixar a dívida para a conta (o código dos mercados do Venus verifica comptroller.approvedDelegates).',
	GapRpcFailed: '{method}: {why}'
} satisfies Templates;
