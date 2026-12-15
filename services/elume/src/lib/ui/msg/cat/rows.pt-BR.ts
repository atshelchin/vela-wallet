/**
 * Mensagens do núcleo, linhas: o modelo em português do Brasil de cada id. Espalhado em `PT_BR`
 * (`../pt-BR.ts`), cujo `satisfies Templates` garante que todo id tenha texto. Este arquivo é só
 * do autor da localidade pt-BR (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const PT_BR_ROWS = {
	ElumeTokenList: 'lista de tokens do Elume ({issuer})',
	TemplateUnlimitedInEffect: 'na prática, sem limite ({amount})',
	TemplateUsesOwn: 'os valores usam as casas decimais do próprio token',
	TemplateUsesListed:
		'os valores usam as casas decimais da lista (as do próprio token não são conhecidas)',
	TemplateSymbolDiffers:
		'Segundo {per}, o símbolo do token é {listed}; o symbol() do próprio token responde {own}. Os dois valores ficam registrados; {uses}.',
	TemplateDecimalsDiffers:
		'Segundo {per}, as casas decimais do token são {listed}; o decimals() do próprio token responde {own}. Os dois valores ficam registrados; {uses}.',
	UnixTimeRaw: 'timestamp unix {n}',
	TemplateSend: 'enviar {amount} para {to}',
	TemplateSendFrom: 'enviar {amount} de {from} para {to}',
	TemplateAllow: 'permitir que {spender} gaste {amount}',
	TemplateRaise: 'aumentar em {amount} o limite de gastos de {spender}',
	TemplateLower: 'reduzir em {amount} o limite de gastos de {spender}',
	TemplatePermit:
		'enviar o permit assinado por {owner}, que permite que {spender} gaste {amount} ({deadline|TimeNeverLargest:o permit pode ser enviado a qualquer momento; prazo: {deadline}|other:o permit pode ser enviado até {deadline}, inclusive})',
	TemplateSentence: 'segundo {per}: {action}',
	TokenTemplateSays:
		'{sentence^}. A lista dá o nome do token; o padrão ERC-20 dá o nome da função. É o código do token que decide o que a chamada faz de fato.',
	TokenTemplateSaysDiffers:
		'{sentence^}. A lista dá o nome do token; o padrão ERC-20 dá o nome da função. É o código do token que decide o que a chamada faz de fato; {disagreements}',
	CreatorDiffersCalled:
		'O Sourcify aponta {deployer} como quem implantou (o remetente da transação de criação); o Blockscout aponta {creator} como criador (o endereço que executou a criação, chamado pela transação)',
	CreatorDiffersInside:
		'O Sourcify aponta {deployer} como quem implantou (o remetente da transação de criação); o Blockscout aponta {creator} como criador (o endereço que executou a criação, dentro da transação)',
	ProfileOfDeployer: 'implantador {address}: {says}',
	DecodedWithRouterSignature:
		'decodificado com a assinatura de função {signature} publicada pela Uniswap: o código aqui é o do Universal Router {version} que o Elume tem registrado para este endereço',
	NoCandidateSignatureFits:
		'Nenhuma das assinaturas de função do banco de dados para este seletor lê estes bytes, então os argumentos não podem ser mostrados.',
	SeveralSignaturesFit:
		'As assinaturas {signatures} decodificam estes dados da chamada, cada uma de um jeito. Não se sabe qual delas o contrato tem; a mostrada é a primeira.',
	DecodedWithDatabaseSignature:
		'Decodificado com uma assinatura de função do 4byte.sourcify.dev, que não tem nomes de parâmetros. Um seletor de 4 bytes pode pertencer a outras assinaturas, que leem os mesmos bytes de outro jeito.',
	BytesAfterArguments:
		'{n|one:{n} byte vem|many:{n} bytes vêm|other:{n} bytes vêm} depois dos argumentos: não mudam nenhum argumento decodificado, e o contrato chamado pode lê-los (interfaces costumam acrescentar uma tag de indicação ou um remetente ERC-2771)',
	RouterCommandsV2:
		'Lido com a tabela de comandos da Uniswap porque, no código-fonte verificado, o contrato se chama UniversalRouter; a ABI dele indica o roteador v2 ou posterior. O Elume não confere aqui se o código dele trata os comandos como o da Uniswap.',
	RouterCommandsUnknownVersion:
		'Lido com a tabela de comandos da Uniswap porque, no código-fonte verificado, o contrato se chama UniversalRouter; a versão do roteador não está estabelecida, então só são lidos os comandos comuns a todas as versões. O Elume não confere aqui se o código dele trata os comandos como o da Uniswap.',
	ForwardingRestsOnSignature:
		'{schema^}. Isso supõe que o contrato faça o que a assinatura de função diz: é o código dele que decide o que realmente é executado.',
	ForwardedDelegatecall:
		'A chamada {n} faz DELEGATECALL para {target}: esse código é executado com o armazenamento e os fundos deste contrato, então pode fazer tudo o que este contrato pode.',
	ForwardedDelegatecallItself:
		'A chamada {n} faz DELEGATECALL para o próprio contrato: esse código é executado com o armazenamento e os fundos deste contrato, então pode fazer tudo o que este contrato pode.',
	V4ActionsByNameOnly: '{number}. {name}: os parâmetros das ações não são decodificados aqui.',
	RouterCommandByte: 'comando {byte}',
	SchemaMulticall: 'multicall: cada item é uma chamada ao próprio contrato',
	SchemaMulticallDeadline: 'multicall com prazo: cada item é uma chamada ao próprio contrato',
	SchemaMulticallBlockHash:
		'multicall com validação do hash de bloco: cada item é uma chamada ao próprio contrato',
	SchemaAggregate: 'aggregate do Multicall: cada item é uma chamada ao respectivo destino',
	SchemaTryAggregate: 'tryAggregate do Multicall: cada item é uma chamada ao respectivo destino',
	SchemaAggregate3: 'aggregate3 do Multicall3: cada item é uma chamada ao respectivo destino',
	SchemaAggregate3Value:
		'aggregate3Value do Multicall3: cada item é uma chamada ao respectivo destino, com valor',
	SchemaExecute: 'execute de conta inteligente: uma chamada ao destino, com valor',
	SchemaExecuteBatch: 'executeBatch de conta inteligente: uma chamada por destino',
	SchemaExecuteBatchValue: 'executeBatch de conta inteligente: uma chamada por destino, com valor',
	SchemaExecuteBatchItems: 'executeBatch de conta inteligente: uma chamada por item, com valor',
	SchemaErc7579: 'execute ERC-7579 / ERC-7821: chamadas conforme o modo de execução',
	SchemaSafeModule:
		'execução por módulo do Safe: uma chamada feita pelo Safe, com a autoridade de um módulo',
	SchemaMultiSend: 'MultiSend do Safe: chamadas compactadas, executadas uma após a outra',
	SchemaSafeExec:
		'execTransaction do Safe: uma chamada feita pelo Safe, quando as assinaturas dos proprietários são válidas',
	RequestText: '{text}',
	MessageMentions:
		'O texto menciona {what}. Uma assinatura de mensagem não movimenta nada por si só; o que um verificador faz com ela não dá para saber pela solicitação.',
	MentionsAddress: 'um endereço',
	MentionsAmount: 'um valor',
	MentionsWording: 'termos de transferência ou de aprovação',
	SiweFieldsRead:
		'A mensagem está no formato de login; os campos aparecem abaixo, na ordem definida pela EIP-4361. O domínio que ela indica não foi conferido com o site que pede a assinatura (só a carteira vê esse site).',
	SiweFieldsNotRead:
		'A primeira linha está no formato de login, mas as linhas seguintes não estão na ordem definida pela EIP-4361 (a conta na linha 2, a linha 3 em branco e depois “URI: ” na linha 4 ou, se houver uma declaração de uma linha e uma linha em branco, na linha 6), então os campos não são lidos. O domínio que ela indica não foi conferido com o site que pede a assinatura.',
	SiweDomainIsClaim:
		'A mensagem diz que {domain} pede a assinatura. A carteira compara isso com o site que de fato está pedindo (EIP-4361); o Elume não vê esse site, então o domínio é só o que a mensagem afirma.',
	AppDataNoDocumentZero: 'nenhum: nenhum documento tem hash zero',
	AppDataZeroIsEmpty:
		'Não há documento para ler: os serviços da CoW tratam um appData zero como documento vazio, por uma convenção própria (não é algo que a assinatura desta ordem mostre).',
	AppDataNotAtApi:
		'A API da CoW não tem este documento. O app data de uma ordem costuma chegar à API junto com a ordem, depois de assinada; quem o tem é a página que pede a assinatura. Você pode colá-lo acima (no campo de app data); ele será usado se o hash dele corresponder ao appData assinado.',
	AppDataNoneAvailable:
		'Nenhum documento com hash igual ao appData assinado estava disponível. Você pode colá-lo acima (no campo de app data); ele será usado se o hash dele corresponder ao appData assinado.',
	AppDataHooksUndetermined:
		'{why} Enquanto não for lido um documento cujo hash corresponda ao appData assinado, os hooks (chamadas executadas em torno da liquidação) e uma eventual taxa de parceiro ficam não determinados, o que não é o mesmo que ausentes.',
	AmountLargest: 'sem limite (o maior uint{bits})',
	AmountUnlimitedInEffect: '{n}: na prática, sem limite (2^128 unidades brutas ou mais)',
	AmountRawUnread: '{n} (unidades brutas; as casas decimais do token não são lidas aqui)',
	AmountInTokenUnits:
		'{amount} ({raw} {raw|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas}; casas decimais: {decimals}, segundo o contrato do token)',
	TokenPerList:
		'{symbol}, casas decimais: {decimals}, segundo a lista de tokens do Elume ({issuer}), enquanto o próprio token não é lido',
	TokenSymbolDiffersFromList:
		'O endereço {address} responde {own} como símbolo; a lista de tokens do Elume ({issuer}) tem {symbol} para este endereço nesta rede.',
	AcceptsLessThanReturned:
		'O parâmetro {name} da chamada define o mínimo a receber: {least}, se esse parâmetro estiver nas unidades do token recebido; esta execução devolveu {returned}.',
	GrantNotNamed: 'não informado',
	GrantFromTheStart: 'desde o início (validAfter 0)',
	GrantBytes: '{n|one:{n} byte|many:{n} bytes|other:{n} bytes}',
	GrantTheSigner: 'o signatário',
	GrantYes: 'sim',
	GrantNoRevoked: 'não: revogada',
	GrantTrue: 'true',
	GrantFalse: 'false',
	GrantExpiryZero: 'nunca: expiry 0 significa sem expiração',
	GrantExpirationZero: 'no fim do bloco em que for definida (expiration 0)',
	GrantAddressTheSigner: '{address} (o signatário)',
	GrantUniswapXReactor: '{address} ({reactor} da UniswapX)',
	GrantOfToken: '{amount} do token {token}',
	GrantGivesAtFirstDecay:
		'{n} no início, depois variando conforme a curva de decaimento e a taxa base, nunca acima do máximo',
	GrantGivesAtFirstRising: '{n} no início, subindo até o máximo durante o leilão',
	GrantOutput: 'pelo menos {amount} do token {token} para {to}',
	GrantOutputStarting: 'pelo menos {amount} do token {token} para {to} (começando em {start})',
	GrantAuction: 'de {from} até {to}',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:{filler}, com exclusividade; fim da exclusividade: {until}|other:{filler}, com exclusividade, até {until}}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler}, com exclusividade; fim da exclusividade: {until}; outros só podem executar a ordem pagando cada saída {bps|one:{bps} ponto-base|many:{bps} pontos-base|other:{bps} pontos-base} a mais|other:{filler} até {until}; antes disso, outros só podem executar a ordem pagando cada saída {bps|one:{bps} ponto-base|many:{bps} pontos-base|other:{bps} pontos-base} a mais}',
	GrantCosigner:
		'{cosigner}: quando a ordem é executada, define quando o leilão acontece e quem pode executar primeiro, e pode melhorar os valores; nada disso é assinado aqui',
	GrantGasAdjustment:
		'os valores variam com a taxa base, a partir de {wei} wei, dentro dos limites acima',
	GrantValidationContract:
		'{address}, consultado antes de cada execução: pode recusar uma execução, mas não movimentar tokens',
	GrantSignedTransfer: 'até {amount} do token {token}',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector: '{n|one:{n} byte|many:{n} bytes|other:{n} bytes}, seletor de função {selector}',
	SafeDataShort:
		'{n|=0:nenhum byte|one:{n} byte|many:{n} bytes|other:{n} bytes} (menos que um seletor)',
	SafeOperationInvalid: '{n}: operação inválida (0 é CALL, 1 é DELEGATECALL)',
	WhoeverExecutesIt: 'quem vier a executá-la',
	RefundAtLeastEth:
		'pelo menos baseGas × preço do gás = {wei} wei (se quem executa pagar esse preço do gás; o preço usado no reembolso fica limitado ao que quem executa paga), mais o gás usado na execução × preço do gás, em ETH',
	RefundAtLeastToken:
		'pelo menos baseGas × preço do gás = {n|=0:{n} unidades brutas|one:{n} unidade bruta|many:{n} unidades brutas|other:{n} unidades brutas} do token {token}, mais o gás usado na execução × preço do gás (sem limite pelo preço do gás de quem executa)',
	SafeRefundPaidTo: 'pago pelo Safe para {receiver}: {refund}',
	SafePaysRefund:
		'Executá-la faz o Safe pagar, com os próprios fundos, {refund} para {receiver}; o pagamento acontece mesmo se a chamada falhar.',
	SafePaysRefundNamed:
		'Executá-la faz o Safe pagar, com os próprios fundos, {refund} para {receiver}; o pagamento acontece mesmo se a chamada falhar. O destinatário está definido na transação, então o pagamento vai para ele, seja quem for que a execute.',
	PaymentsToOthers:
		'{n|one:{n} item da contrapartida vai|many:{n} itens da contrapartida vão|other:{n} itens da contrapartida vão} para {to}, e não para o ofertante (taxas e royalties têm essa forma; um desvio também).',
	RecipientOfItems: '{address} ({n|one:{n} item|many:{n} itens|other:{n} itens})',
	AllowanceEmptyReturn:
		'não determinado: o token {token} não devolve o valor da permissão de gasto (retorno vazio)',
	BatchCall: '{op} para {to}',
	BatchCallWithValue: '{op} para {to}, {amount} ({wei} wei)',
	BatchCallNoData: '{call}, sem dados',
	BatchCallData:
		'{call}, {n|one:{n} byte|many:{n} bytes|other:{n} bytes} de dados (seletor {selector})',
	BatchCallDelegate:
		'{call}, {n|one:{n} byte|many:{n} bytes|other:{n} bytes} de dados (seletor {selector}): o código no endereço {to} é executado como o próprio Safe (DELEGATECALL), com controle total do armazenamento e dos ativos dele; o que o seletor significa na ABI de um token não vale aqui',
	BatchCallDataSays:
		'{call}, {n|one:{n} byte|many:{n} bytes|other:{n} bytes} de dados (seletor {selector}): {effects}',
	SeaportFullOpen: 'só execução completa, qualquer um pode executar',
	SeaportPartialOpen: 'execução parcial permitida, qualquer um pode executar',
	SeaportFullRestrictedOfferer:
		'só execução completa, restrita: executada pelo ofertante, ou com a aprovação da zona (uma zona pode aprovar qualquer um)',
	SeaportPartialRestrictedOfferer:
		'execução parcial permitida, restrita: executada pelo ofertante, ou com a aprovação da zona (uma zona pode aprovar qualquer um)',
	SeaportFullRestrictedZone:
		'só execução completa, restrita: executada pela própria zona, ou com a aprovação dela, inclusive as execuções do ofertante (uma zona pode aprovar qualquer um)',
	SeaportPartialRestrictedZone:
		'execução parcial permitida, restrita: executada pela própria zona, ou com a aprovação dela, inclusive as execuções do ofertante (uma zona pode aprovar qualquer um)',
	SeaportContractOrder: 'ordem de contrato',
	SeaportUnknownOrderType: 'desconhecido',
	SeaportNoConduit: 'nenhum: o próprio Seaport transfere os itens',
	SeaportThroughConduit: '{key}: os itens passam por esse conduit',
	SeaportItemNative: 'moeda nativa (ETH no Ethereum)',
	SeaportItemCriteria: '{standard}, qualquer id que corresponda a uma raiz de critérios',
	SeaportItemUnknown: 'um tipo de item desconhecido',
	SeaportWei: '{n} wei ({eth})',
	SeaportAmountMoving: '{start} no início, mudando até {end} no fim',
	SeaportItem: '{kind}, token {token}, quantidade {amount}',
	SeaportItemId: '{kind}, token {token}, id ou critério {id}, quantidade {amount}',
	SeaportItemTo: '{kind}, token {token}, quantidade {amount}, para {to}',
	SeaportItemIdTo: '{kind}, token {token}, id ou critério {id}, quantidade {amount}, para {to}',
	CowSell: 'venda',
	CowBuy: 'compra',
	GrantQuoted: '{text}',
	CowProceedsOwner: 'o proprietário da ordem (receiver 0)',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{amount} de {asset}',
	OneInchProceedsMaker: 'o criador da ordem (receiver 0)',
	OneInchNeverExpires: 'nunca (expiration 0)',
	OneInchAnyoneFills: 'qualquer um',
	OneInchOnlySuffix: 'só um endereço terminado em {suffix}',
	GrantList: '{items}',
	OneInchNoPartialFills: 'sem execução parcial',
	OneInchMultipleFills: 'várias execuções permitidas',
	OneInchPreInteraction: 'chamada de pré-interação',
	OneInchPostInteraction: 'chamada de pós-interação',
	OneInchEpochManager: 'validação do epoch manager',
	OneInchHasExtension: 'tem uma extensão',
	OneInchUsesPermit2: 'usa o Permit2',
	OneInchUnwrapsWeth: 'converte WETH em ETH',
	DisplayRows: '{rows}',
	DisplayRow: '{label} {value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label} {value}',
	EthStaysInAccount:
		'fica na conta: 1 ETH enviado a ela por outro endereço continua lá depois da chamada (testado aqui)',
	EthRefusedByAccount:
		'é recusado: uma transferência simples de 1 ETH para a conta falha depois que ela passa a executar o código do delegado (testado aqui)',
	EthForwardedGone:
		'1 ETH enviado à conta por outro endereço, depois que ela passa a executar o código no endereço {delegate}, não fica: some da conta. É o que um sweeper faz; quem controla o destino recebe o que a conta receber (testado aqui).',
	EthForwardedTo:
		'1 ETH enviado à conta por outro endereço, depois que ela passa a executar o código no endereço {delegate}, não fica: vai para {to}. É o que um sweeper faz; quem controla o destino recebe o que a conta receber (testado aqui).',
	AddressGainedWei: '{address} (+{wei} wei)',
	AnotherAddress: 'outro endereço',
	TokensLeaveAccount:
		'Supondo que a conta tenha algum USDC, USDT e WETH e já execute o código no endereço {delegate}, chamadas feitas por {callers} tiraram dela: {symbols}. O que ela tem pode ser levado sem a chave dela (testado aqui).',
	ControllerNamedByCode:
		'{controller}, que o código no endereço {delegate} indica, fez a conta enviar ETH por meio de {through}, sem assinatura da conta: depois que ela passa a executar o código no endereço {delegate}, quem controla aquele endereço controla o que a conta tem (testado aqui).',
	ControllerIsOwner:
		'{controller}, que a conta indica como proprietário dela, fez a conta enviar ETH por meio de {through}, sem assinatura da conta: depois que ela passa a executar o código no endereço {delegate}, quem controla aquele endereço controla o que a conta tem (testado aqui).',
	OrdersRefused:
		'recusado: quando um endereço que não é a conta pede, por meio de {tried}, que ela lhe envie 1 wei, a conta não envia (testado aqui; outras funções e outros chamadores não são testados)',
	OrdersRefusedNamed:
		'recusado: quando um endereço que não é a conta pede, por meio de {tried}, que ela lhe envie 1 wei, a conta não envia; nem para endereços que o código do delegado indica ({n|one:{n} endereço|many:{n} endereços|other:{n} endereços}) (testado aqui; outras funções e outros chamadores não são testados)',
	AnyoneMakesSend:
		'Um endereço que não é a conta, sem chave nem assinatura, fez a conta enviar ETH por meio de {through}: depois de delegada para {delegate}, os ativos dela podem ser levados por qualquer um (testado aqui).',
	BatchChangesSafe:
		'{n|one:Há no lote uma chamada à função {names} do próprio Safe: ela muda quem controla o Safe ou o que pode agir por ele.|many:Há no lote chamadas às funções {names} do próprio Safe: elas mudam quem controla o Safe ou o que pode agir por ele.|other:Há no lote chamadas às funções {names} do próprio Safe: elas mudam quem controla o Safe ou o que pode agir por ele.}'
} satisfies Partial<Record<MsgKey, Template>>;
