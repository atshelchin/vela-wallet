/**
 * Mensagens do núcleo, simulação: o modelo em português do Brasil de cada id. Espalhado em
 * `PT_BR` (`../pt-BR.ts`), cujo `satisfies Templates` garante que todo id tenha texto. Este
 * arquivo é só do autor da localidade pt-BR (docs/locales.md).
 *
 * "Execução" é a execução simulada (run); "reexecução", a de uma transação já confirmada.
 * Contagens têm seletor de plural (one, many, other); nenhum artigo vem colado num valor.
 */
import type { MsgKey, Template } from '../types.ts';

export const PT_BR_SIMULATION = {
	RunOutcomeReverts: 'reverte: {reason}',
	RunOutcomeHalts: 'interrompe a execução ({reason}) e consome todo o gás',
	RunOutcomeRefused: 'recusada antes da execução: {reason}',
	RunOutcomeApproximated: '{outcome} (na aproximação)',
	ThroughEntryPointSucceeds:
		'o handleOps a executa: a validação passa (a da conta e a do paymaster, se houver, com as assinaturas da própria operação) e a chamada da conta é bem-sucedida',
	ThroughEntryPointReverts:
		'o handleOps a executa: a validação passa, mas a chamada da conta reverte',
	ThroughEntryPointRevertsBecause:
		'o handleOps a executa: a validação passa, mas a chamada da conta reverte: {reason}',
	OperationCallFails:
		'O EntryPoint a valida, então ela é incluída e paga as taxas de rede, mas a chamada da conta reverte: os efeitos dela são desfeitos.',
	OperationCallFailsBecause:
		'O EntryPoint a valida, então ela é incluída e paga as taxas de rede, mas a chamada da conta reverte ({reason}): os efeitos dela são desfeitos.',
	ValidationFailsHere:
		'não passa aqui: {why}. A chamada da conta abaixo é executada sem ela, como aproximação (uma validação pode falhar aqui por falta do que o bundler fornece: um paymaster, fundos, um agregador)',
	CallArgs: '{signature}: {args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:vazio|one:{n} item|many:{n} itens|other:{n} itens}',
	SimBlockUnread: 'não foi possível ler o bloco {block}: {why}',
	SimLatestBlockUnread: 'não foi possível ler o bloco mais recente: {why}',
	SimTheBlockUnread: 'não foi possível ler o bloco: {why}',
	SimParentBlockUnread: 'não foi possível ler o bloco anterior: {why}',
	SimNotRun: 'não executada',
	SimTooManyRounds:
		'ainda faltava estado depois de {n|one:{n} rodada|many:{n} rodadas|other:{n} rodadas} de leitura, então ela está incompleta; as chamadas acessam estado demais para simular aqui',
	SimTooManyReads:
		'ela precisa de mais de {n|one:{n} leitura|many:{n} leituras|other:{n} leituras} de estado, então está incompleta; é demais para simular aqui',
	RpcAnsweredNotJson: '{method} respondeu algo que não é JSON',
	RpcAnsweredNull: '{method} respondeu null: o nó não tem esse dado',
	FieldNotHexQuantity: '{what^} não é uma quantidade hexadecimal',
	FieldTooLarge: '{what^} é grande demais',
	FieldNotNBytes: '{what^} não tem {n|one:{n} byte|many:{n} bytes|other:{n} bytes}',
	SimCodeNotHex: 'o código não está em hexadecimal',
	SimStorageWordTooLong: 'uma palavra de armazenamento tem mais de 32 bytes',
	SimBlockHashOutOfRange: 'o bloco {block} está fora dos 256 blocos que o BLOCKHASH consegue ler',
	SimAncestorNotChained: 'um bloco ancestral não se encadeia com o bloco fixado',
	TraceNotAddress: '{key} no trace não é um endereço',
	TraceNotHex: '{v} no trace não está em hexadecimal',
	TraceLongerThanWord: '{v} no trace tem mais de 32 bytes (uma palavra)',
	TraceNonceNotCount: 'um nonce no trace não é uma contagem',
	TraceCodeNotHex: 'um código no trace não está em hexadecimal',
	TraceStorageNotString: 'um valor de armazenamento no trace não é uma string',
	TraceTxIndex: 'a transação {k}',
	TraceTxIndexHash: 'a transação {k} ({hash})',
	TraceTxNotTraced: 'o nó não conseguiu gerar o trace para {tx}: {err}',
	TraceNotPrestateDiff: 'o trace para {tx} não é um prestate diff',
	TraceInconsistentAccount:
		'o trace é inconsistente: em {tx}, a conta {key} parte de um estado diferente do que as transações anteriores deixaram',
	TraceInconsistentSlot:
		'o trace é inconsistente: em {tx}, o slot {slot} da conta {key} parte de um valor diferente do que as transações anteriores deixaram',
	TraceNodeDidNotTrace: 'o nó não gerou o trace do bloco ({why})',
	TraceNotList: 'o trace do bloco não é uma lista',
	TraceIndexTooLarge: 'o índice é grande demais',
	TraceTooShort:
		'o trace do bloco {n|=0:não tem nenhuma transação|one:tem {n} transação, e nenhuma no índice {index}|many:tem {n} transações, e nenhuma no índice {index}|other:tem {n} transações, e nenhuma no índice {index}}',
	TraceOtherTxAtIndex:
		'o trace do bloco tem a transação {hash} no índice {index}, e não esta transação',
	PosTxOnOtherChain: 'a transação {hash} está na rede {chain}, e não na rede {asked}',
	PosTxUnread: 'não foi possível ler a transação {hash} na rede {chain}: {why}',
	PosTxBlockHashNot32: 'o hash do bloco da transação não tem 32 bytes',
	PosTxNotInBlockYet: 'a transação {hash} ainda não está em um bloco',
	PosTxBlockUnread: 'não foi possível ler o bloco da transação: {why}',
	PosTxBlockNotRead: 'o bloco da transação não é o bloco lido',
	PosTxBlockNumberMismatch: 'o número de bloco da transação não é o do bloco dela',
	PositionJustBefore:
		'logo antes da transação {tx}, a transação nº {nth} (índice {index}) do bloco {block}: o estado depois do bloco {parent}, com as transações anteriores do bloco aplicadas',
	PositionJustBeforeOnChain:
		'logo antes da transação {tx}, a transação nº {nth} (índice {index}) do bloco {block} na rede {chain}: o estado depois do bloco {parent}, com as transações anteriores do bloco aplicadas',
	PositionBlockStart:
		'o estado depois do bloco {parent}, e não logo antes da transação {tx} (a transação nº {nth}, índice {index}, do bloco {block}): sem as transações anteriores a ela nesse bloco ({index|=0:nenhuma|one:{index} transação|many:{index} transações|other:{index} transações})',
	PositionBlockStartOnChain:
		'o estado depois do bloco {parent} na rede {chain}, e não logo antes da transação {tx} (a transação nº {nth}, índice {index}, do bloco {block}): sem as transações anteriores a ela nesse bloco ({index|=0:nenhuma|one:{index} transação|many:{index} transações|other:{index} transações})',
	StateReadAtPosition:
		'{heading}; o estado do bloco {block} (hash {hash}), como {rpc} o retornou (sem comprovação); toda leitura fica fixada nesse hash',
	StateReadAtBlock:
		'bloco {block} (hash {hash}), como {rpc} o retornou (sem comprovação); toda leitura fica fixada nesse hash',
	EarlierApplied:
		'o que {n|one:a transação anterior a ela mudou|many:as transações anteriores a ela ({n}) mudaram|other:as transações anteriores a ela ({n}) mudaram} ({accounts|=0:nenhuma conta|one:{accounts} conta|many:{accounts} contas|other:{accounts} contas}, {slots|=0:nenhum slot de armazenamento|one:{slots} slot de armazenamento|many:{slots} slots de armazenamento|other:{slots} slots de armazenamento}), aplicado sobre esse estado: vem do trace do próprio nó para o bloco {block} (debug_traceBlockByHash, prestateTracer), com o estado inicial de cada transação conferido com o que as anteriores deixaram; não executado aqui',
	RoundsPlain:
		'depois de {n|one:{n} rodada|many:{n} rodadas|other:{n} rodadas} de leitura ({reads|one:{reads} item|many:{reads} itens|other:{reads} itens} de estado)',
	RoundsListed:
		'depois de {n|one:{n} rodada|many:{n} rodadas|other:{n} rodadas} de leitura ({reads|one:{reads} item|many:{reads} itens|other:{reads} itens} de estado; {listed|one:{listed} deles lido primeiro porque uma lista de acesso das chamadas o indicava|many:{listed} deles lidos primeiro porque uma lista de acesso das chamadas os indicava|other:{listed} deles lidos primeiro porque uma lista de acesso das chamadas os indicava}; para obtê-la, as chamadas foram enviadas só para {by}, nunca para um RPC público)',
	RoundsHinted:
		'depois de {n|one:{n} rodada|many:{n} rodadas|other:{n} rodadas} de leitura ({reads|one:{reads} item|many:{reads} itens|other:{reads} itens} de estado; {hinted|one:{hinted} lido antecipadamente porque a solicitação o indica|many:{hinted} lidos antecipadamente porque a solicitação os indica|other:{hinted} lidos antecipadamente porque a solicitação os indica})',
	RoundsListedHinted:
		'depois de {n|one:{n} rodada|many:{n} rodadas|other:{n} rodadas} de leitura ({reads|one:{reads} item|many:{reads} itens|other:{reads} itens} de estado; {listed|one:{listed} deles lido primeiro porque uma lista de acesso das chamadas o indicava|many:{listed} deles lidos primeiro porque uma lista de acesso das chamadas os indicava|other:{listed} deles lidos primeiro porque uma lista de acesso das chamadas os indicava}, e para obtê-la as chamadas foram enviadas só para {by}, nunca para um RPC público; {hinted|one:{hinted} lido antecipadamente porque a solicitação o indica|many:{hinted} lidos antecipadamente porque a solicitação os indica|other:{hinted} lidos antecipadamente porque a solicitação os indica})',
	YourRpcOrElumes: 'o seu RPC ou o do Elume',
	RunInBlock: 'bloco {run}, sobre o estado depois do bloco {state} ({time}), {rounds}',
	RunInBlockHeader:
		'bloco {run}, com o próprio cabeçalho (horário, limite de gás, destinatário das taxas), sobre {state}, {rounds}',
	TimeSameSecond: 'com o horário suposto no mesmo segundo daquele bloco',
	TimeSecondsAfter:
		'com o horário suposto {n|one:{n} segundo|many:{n} segundos|other:{n} segundos} depois daquele bloco',
	StateEarlierApplied: 'o estado com as transações anteriores do bloco aplicadas',
	StateEarlierNotApplied:
		'o estado depois do bloco {block}, sem as transações anteriores do bloco aplicadas',
	AnRpc: 'um RPC',
	ChainNotRead: '{reason^}. Para não mostrar uma resposta parcial, nada é exibido.',
	InconclusiveNoEffects:
		'{reason^}. Não dá para mostrar nem sucesso nem falha, então nenhum efeito é mostrado.',
	InconclusiveUserOpCallFails:
		'a chamada da conta falha nesta aproximação, mas a validação dela (validateUserOp) não foi executada, e uma conta pode depender de um estado que a validação define: em operações amostradas da rede principal do Ethereum, contas assim falharam aqui embora as operações reais tenham sido bem-sucedidas',
	InconclusiveFactoryCallFails:
		'a chamada da factory falha nesta aproximação (um EntryPoint real rejeitaria a operação, AA13), mas ela foi executada sem o limite de gás de validação da operação e antes de qualquer validação, então isso não mostra que a operação falha',
	FactoryReturnedNoAddress:
		'a factory não retornou nenhum endereço, quando o EntryPoint espera o remetente {sender} (AA13 ou AA14 na rede, se a factory se comportar da mesma forma lá)',
	FactoryReturnedOther:
		'a factory retornou {returned}, e não o remetente {sender}: um EntryPoint real rejeita isso (AA14), se a factory se comportar da mesma forma lá',
	FactoryCreatedNone:
		'a factory não criou nenhuma conta no endereço do remetente {sender} nesta execução: a conta pode já existir (nesse caso, um EntryPoint real rejeita a operação, AA10), ou a factory a implanta de outra forma',
	FactoryCreatedNoCode:
		'a factory criou o remetente {sender} sem código: um EntryPoint real rejeita isso (AA15)',
	NonceNotCurrent:
		'o nonce {n} da solicitação não é o nonce atual do remetente (segundo o RPC): a transação só pode ser executada depois das outras transações do remetente, ou nunca, se o nonce {n} já tiver sido usado; por isso ela não foi executada no estado que vai encontrar',
	AtSenderCurrentNonce: '{address} (no nonce atual do remetente)',
	CallDoesNotSucceed: 'A chamada {n} não é bem-sucedida (veja os fatos).',
	RequestDoesNotSucceed: 'A solicitação não é bem-sucedida (veja os fatos).',
	BatchAtomicRevertsWhole:
		'o lote é atômico, então reverte por inteiro: nenhuma das chamadas tem efeito',
	BatchTakenAsAtomic:
		'tratado como atômico, então nada aparece como efetivado (a solicitação não diz)',
	BatchAtomicityNotStatedRun:
		'A solicitação não diz se o lote precisa ser atômico. Numa execução não atômica, as chamadas anteriores à que falha teriam efeito, e as seguintes ainda poderiam ser enviadas.',
	BatchNotAtomicCallsAfter:
		'O lote não é atômico: as chamadas anteriores à chamada {n} têm efeito (mostrado), e enviar ou não as seguintes fica a critério da carteira; elas não são simuladas.',
	SafeExecutionRevertsWhole:
		'a execução do Safe reverte por inteiro (safeTxGas e gasPrice são 0, e é assim que o Safe 1.3.0 e o 1.4.1 tratam o caso: GS013; Safes mais antigos podem ser diferentes): nada acontece, e o nonce continua sem uso',
	SafeMarksFailed:
		'o Safe marca a transação como falha (ExecutionFailure): os efeitos da chamada são desfeitos, mas o nonce é usado e o eventual reembolso de gás é pago mesmo assim',
	SimulationCannotPromise:
		'O estado da blockchain pode mudar antes de a solicitação ser incluída (saldos, preços, permissões de gasto, outras transações na frente), então o resultado pode ser outro mesmo quando cada número acima está exato para o estado em que foi simulado.',
	EventsAreTokensOwn:
		'Os eventos de token são o que os contratos dos tokens escolheram emitir, e balanceOf, symbol() e decimals() também são código deles: um contrato pode emitir ou responder qualquer coisa. As mudanças de moeda nativa vêm do próprio estado simulado.',
	BalancesUnchanged:
		'sem alteração para {account}: nesta execução, não muda nem o saldo nativo nem nenhum saldo de token lido (cada token que um evento da execução cita)',
	EventsDifferByRounding:
		'{token}: os eventos informam {reported} para {holder}, e o balanceOf varia em {read} (diferença de {diff}, {units|one:{units} unidade bruta|many:{units} unidades brutas|other:{units} unidades brutas}): é o arredondamento de um token que guarda os saldos como cotas.',
	EventsDisagreeWithBalance:
		'{token}: os eventos informam {reported} para {holder}, e o balanceOf varia em {read}. Tokens com taxa na transferência e tokens com rebase fazem isso; um contrato cujos eventos não correspondem ao que ele de fato faz, também. As mudanças observadas usam o balanceOf.',
	BalanceOfUnanswered:
		'O balanceOf do token {token} para {holder} não responde com uma única palavra de 32 bytes, então os eventos dele não podem ser conferidos com o estado; para esse token, só os eventos são mostrados.',
	KnownByAllowanceRead: 'allowance() lido depois das chamadas',
	KnownByApprovalEventOnly: 'só o evento Approval: allowance() não respondeu',
	KnownByOperatorRead: 'isApprovedForAll() lido depois das chamadas',
	KnownByOperatorEventOnly: 'só o evento ApprovalForAll',
	KnownByPermit2Read: 'allowance() do Permit2 lido depois das chamadas',
	KnownByPermit2EventOnly: 'só o evento do Permit2: o allowance() dele não respondeu',
	MayTransferNft:
		'{approved} pode transferir o token #{id} da coleção {token} (segundo o evento Approval).',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: 'sem limite (o maior uint256)',
	MoveUnlimitedUint160: 'sem limite (o maior uint160)',
	MoveUnlimitedInEffect: '{amount}: na prática, sem limite (2^128 unidades brutas ou mais)',
	MoveNftToken: 'token #{id}',
	MoveMultiOf:
		'{n|=0:{n} unidades|one:{n} unidade|many:{n} unidades|other:{n} unidades} do token #{id}',
	MovePermit2Until: '{amount}{until|TimeNeverLargest:; expiração: {until}|other:, até {until}}',
	MoveAllGranted: 'todos os tokens: permissão concedida',
	MoveAllRevoked: 'todos os tokens: permissão revogada',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: 'tokens do contrato {token}',
	MoveAssetNftOf: 'NFT do contrato {token}',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: '{event} emitido por {emitter}',
	RowControlEventBefore: '{event} emitido por {emitter}; antes: {before}',
	RowControlEventAfter: '{event} emitido por {emitter}; depois: {after}',
	RowControlEventBeforeAfter: '{event} emitido por {emitter}; antes: {before}; depois: {after}',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: 'o estado do bloco {block} ({hash}), como {rpc} o retornou',
	StateOfBlockAsReturned: 'o estado do bloco {block} ({hash}), como {rpc} o retornou',
	StateJustBeforeFirst:
		'o estado logo antes da transação {tx}, a primeira do bloco {block}: {base}',
	StateJustBeforeApplied:
		'o estado logo antes da transação {tx} no bloco {block}: {base}, com o que {n|one:a transação anterior a ela mudou|many:as transações anteriores a ela ({n}) mudaram|other:as transações anteriores a ela ({n}) mudaram}, segundo o trace do bloco feito pelo nó',
	StateAtBlockStart:
		'o estado no início do bloco {block}, e não logo antes da transação {tx}: {base}, sem {n|one:a transação anterior a ela|many:as transações anteriores a ela ({n})|other:as transações anteriores a ela ({n})}',
	SafeHashDiffers:
		'O Safe calcula {computed} para esta transação; o que é assinado é {signed}. Uma assinatura sobre isso não autoriza esta transação neste Safe (o domínio, a rede ou a versão são diferentes).',
	SafeNonceUsed:
		'O Safe está no nonce {nonce}; o nonce desta transação, {tx_nonce}, já foi usado, então ela nunca poderá ser executada.',
	SafeTooFewOwners:
		'O Safe precisa de {threshold|one:{threshold} aprovação|many:{threshold} aprovações|other:{threshold} aprovações} e {owners|=0:não tem nenhum proprietário|one:tem {owners} proprietário|many:tem {owners} proprietários|other:tem {owners} proprietários}.',
	OwnersThreshold:
		'{threshold|one:{threshold} de {owners|one:{owners} proprietário|many:{owners} proprietários|other:{owners} proprietários} precisa aprovar|many:{threshold} de {owners|one:{owners} proprietário|many:{owners} proprietários|other:{owners} proprietários} precisam aprovar|other:{threshold} de {owners|one:{owners} proprietário|many:{owners} proprietários|other:{owners} proprietários} precisam aprovar}: {list}',
	OwnersThresholdVersion:
		'{threshold|one:{threshold} de {owners|one:{owners} proprietário|many:{owners} proprietários|other:{owners} proprietários} precisa aprovar|many:{threshold} de {owners|one:{owners} proprietário|many:{owners} proprietários|other:{owners} proprietários} precisam aprovar|other:{threshold} de {owners|one:{owners} proprietário|many:{owners} proprietários|other:{owners} proprietários} precisam aprovar} (Safe {version}): {list}',
	ExecutorIsOwner:
		'{executor}, o signatário, no lugar de quem vier a executá-la; é proprietário, então a aprovação dele conta pelo próprio envio da transação',
	ExecutorNotOwner:
		'{executor}, o signatário, no lugar de quem vier a executá-la; não é proprietário deste Safe',
	SignerNotAnOwner:
		'{executor} não está entre os proprietários do Safe, então uma assinatura dele não conta para o quórum. A execução abaixo supõe, em vez disso, que {n|one:{n} proprietário aprova|many:{n} proprietários aprovam|other:{n} proprietários aprovam}.',
	NoOtherApprovalNeeded:
		'nenhuma outra aprovação é necessária: o quórum é 1 e o signatário é proprietário',
	ApprovalsAssumed:
		'A execução supõe que esta transação exata (o hash dela, o digest de assinatura) foi aprovada por {owners}: isso é gravado no approvedHashes do Safe para ela, e nada mais no Safe muda (um Safe que apaga a aprovação ao usá-la faz isso aqui também; essas gravações não aparecem como mudanças). Sem aprovações suficientes, o Safe simplesmente não a executa. Quais proprietários aprovam não muda o que ela faz, a menos que um guard leve em conta quais são.',
	SafeNonceNext: '{nonce}, o próximo do Safe: ela pode ser executada agora',
	EarlierSafeTxsAssumed:
		'O Safe está no nonce {nonce}; o desta transação está {n} à frente, então {n|one:antes dela precisa ser executada {n} transação que está na fila|many:antes dela precisam ser executadas {n} transações que estão na fila|other:antes dela precisam ser executadas {n} transações que estão na fila}. A execução define o nonce do Safe como o desta e não supõe mais nada: o que essas transações mudam não é simulado.',
	GuardNoneByVersion: 'nenhum: esta versão do Safe não tem guards',
	GuardRuns:
		'{guard}: as validações dele, antes e depois da chamada, são executadas nesta simulação',
	GuardNoneSet: 'nenhum definido',
	GuardNotRead:
		'não lido (getStorageAt não respondeu); se houver um guard, ele é executado mesmo assim nesta simulação',
	SafeExecutesCallFails:
		'O Safe marca a transação como falha (ExecutionFailure): os efeitos da chamada são desfeitos, mas o nonce é usado e o eventual reembolso de gás é pago mesmo assim (mostrado abaixo).',
	SafeRevertMeaning: '{revert}: {meaning}',
	SafeRevertNotOwnError:
		'{revert} (não é um dos erros do próprio Safe: o guard dele, ou a própria chamada, pode ter recusado)',
	SafeWouldNotExecute:
		'O execTransaction reverte com {why}. Nada acontece, e o nonce continua sem uso; nenhum efeito é mostrado.',
	SafeExecutionFailsHere:
		'O execTransaction reverte com {why}, do jeito que foi executado aqui: pelo signatário, sem envio de ETH junto (o execTransaction é payable, e o ETH que quem executa envia fica com o Safe para a chamada), neste estado. Outro executor, ETH enviado junto, mais gás ou um estado posterior podem fazê-lo ser bem-sucedido; nada é mostrado como se tivesse acontecido.',
	SafeRefusedNothingSimulated: '{why} Nada foi simulado, e nenhum efeito é mostrado.',
	NothingSimulated: ' Nada foi simulado, e nenhum efeito é mostrado.',
	RevocationAssumed:
		'A solicitação não traz uma autorização assinada, então a execução supõe que o remetente a assina, para esta rede, com o próximo nonce da conta: uma autorização para o endereço zero remove a delegação da conta, que a partir daí não executa código nenhum. Um nonce ou uma rede errados deixam a delegação como estava.',
	SafeRefundAtZeroGasPrice:
		'Esta transação define um preço de gás, então o Safe paga um reembolso de gás, e o código dele para isso é executado aqui. Mas o GASPRICE vale 0 nesta simulação: um reembolso em ETH (pago pelo menor valor entre o preço de gás assinado e o da transação) não paga nada aqui e aparece baixo demais; um reembolso num token de gás é pago como na blockchain.',
	DelegatecallEmulated:
		'O código do destino é executado como o Safe (com o endereço, o armazenamento e o saldo dele), chamando o Safe com esse código no lugar do próprio, só para esta chamada. Diferenças em relação à execução real: o chamador que o código vê é o signatário, no lugar de quem vier a executá-la; o código do próprio Safe, lido de dentro da chamada (EXTCODESIZE, EXTCODECOPY do próprio endereço), aqui é o do destino e, na blockchain, o do proxy do Safe; e as validações, o guard e o reembolso do Safe em volta dela não são executados.',
	SafeRefundNotSimulated:
		'Esta transação define um preço de gás, então executá-la também faz o Safe pagar um reembolso de gás (o mínimo e o destinatário estão na seção de assinatura acima); esse pagamento não está entre as mudanças mostradas aqui.',
	AccountDeploymentApproximated:
		'A factory é chamada com os dados dela por {caller}, tomado como o SenderCreator do EntryPoint (o primeiro contrato dele; conferido na rede principal do Ethereum para os EntryPoints oficiais, não em outras redes), então o tx.origin é esse contrato e nenhum limite de gás de validação se aplica. As validações do próprio EntryPoint são aplicadas ao resultado (o remetente ainda não pode existir, e a factory precisa criá-lo e retornar o endereço dele); uma execução que descumpra alguma delas é inconclusiva, não uma falha.',
	AccountDeploymentApproximatedUnnamed:
		'A factory é chamada com os dados dela por um contrato, tomado como o SenderCreator do EntryPoint (o primeiro contrato dele; conferido na rede principal do Ethereum para os EntryPoints oficiais, não em outras redes), então o tx.origin é esse contrato e nenhum limite de gás de validação se aplica. As validações do próprio EntryPoint são aplicadas ao resultado (o remetente ainda não pode existir, e a factory precisa criá-lo e retornar o endereço dele); uma execução que descumpra alguma delas é inconclusiva, não uma falha.',
	ExecuteUserOpCalled:
		'O callData começa com executeUserOp, então a conta é chamada com a operação inteira e o hash dela, calculado aqui como o EntryPoint calcula; o campo de assinatura é o da solicitação (vazio numa operação que ainda vai ser assinada).',
	ValidationNotRun:
		'O validateUserOp da conta (assinatura, nonce) e o pré-pagamento dela ao EntryPoint não são executados, nem nenhum paymaster: o pré-pagamento é uma mudança de saldo que não aparece, e uma operação que falha na validação nem chega a ser executada.',
	BalancesTruncated:
		'Houve movimentação para mais titulares de tokens do que o número de leituras de balanceOf que uma simulação faz ({n}); os demais aparecem só pelos eventos.',
	AddressPublishedOf: '{address} (o endereço publicado de {name})',
	OwnersAdded: 'adiciona {owners}',
	OwnersRemoved: 'remove {owners}',
	OwnersCountChanges:
		'de {from} para {to|one:{to} proprietário|many:{to} proprietários|other:{to} proprietários}',
	ThresholdChanges:
		'de {from} para {to|one:{to} aprovação|many:{to} aprovações|other:{to} aprovações} de proprietários',
	ModulesEnabled:
		'ativa {modules}: um módulo pode executar qualquer transação a partir do Safe sem a aprovação dos proprietários',
	ModulesDisabled: 'desativa {modules}',
	ModulesDuringRun:
		'ativa {modules} e {n|one:o desativa|many:os desativa|other:os desativa} de novo antes do fim (eventos EnabledModule e DisabledModule do Safe): enquanto esta transação é executada, {n|one:ele pode|many:eles podem|other:eles podem} agir pelo Safe sem a aprovação dos proprietários; depois, não',
	GuardChanges:
		'de {from} para {to}: um guard valida toda transação que os proprietários executam, antes e depois, e pode recusá-la',
	FallbackHandlerChanges:
		'de {from} para {to}: o contrato que responde às chamadas que o próprio Safe não implementa (entre elas, as validações de assinatura EIP-1271)',
	SingletonAtPublished: '{address} ({name}, no endereço publicado)',
	SafeImplementationToSingleton:
		'de {from} para {to}: pelo hash, o código é o de {name}. A partir daí, o Safe executa essa versão do código do próprio Safe; os proprietários, o quórum e os módulos continuam como o armazenamento dele diz.',
	SafeImplementationChanges:
		'O slot 0, onde o proxy de um Safe guarda a implementação, vai de {from} para {to}: a partir daí o Safe executa o código desse endereço, que decide quem controla o Safe e o que ele tem. {what}',
	NewCodeNotSingleton:
		'O código dele é o de {name}, que não é um singleton do Safe: o Safe deixaria de funcionar como Safe.',
	NewCodeNone:
		'Esse endereço não tem código: a partir daí o Safe não executaria nada, e as chamadas a ele não fariam nada.',
	NewCodeUnknown:
		'O código dele ({bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes}) não é nenhum dos singletons publicados do Safe (safe-deployments, pelo hash do código).',
	NewCodeUnread: 'Não foi possível ler o código dele ({why}).',
	NewCodeNotRead: 'O código dele não foi lido.',
	SafeStateUnread:
		'Não foi possível ler o estado do Safe, então o execTransaction dele não foi executado: {reason}. Em vez disso, a chamada é emulada (veja abaixo): as validações do Safe não fazem parte dela.',
	NotRunAsSafe:
		'O endereço {account} não é executado como Safe: ele {check|SafeCheckOwners:não retorna os proprietários como um Safe retorna (getOwners)|SafeCheckThreshold:não retorna um quórum como um Safe retorna (getThreshold)|SafeCheckNonce:não retorna um nonce como um Safe retorna (nonce)|SafeCheckHash:não calcula o hash de uma transação como um Safe calcula (getTransactionHash)}. Em vez disso, a chamada é emulada (veja abaixo).',
	AccountNotASafe:
		'O endereço {account} {check|SafeCheckOwners:não retorna os proprietários como um Safe retorna (getOwners)|SafeCheckThreshold:não retorna um quórum como um Safe retorna (getThreshold)|SafeCheckNonce:não retorna um nonce como um Safe retorna (nonce)|SafeCheckHash:não calcula o hash de uma transação como um Safe calcula (getTransactionHash)}. Uma transação do Safe assinada para ele só é executada se ele for um Safe, ou funcionar como um: os efeitos abaixo são a chamada emulada como se um Safe a fizesse, e não algo que a simulação mostre acontecer de fato.',
	SimulationIncomplete: '{reason^}. Para não mostrar um resultado parcial, nada é exibido.',
	EarlierNotApplied:
		'não aplicado: neste estado faltam as transações anteriores a ela no bloco {block} ({n|=0:nenhuma|one:{n} transação|many:{n} transações|other:{n} transações}; {reason}); o que quer que elas tenham mudado, este estado não vê',
	HandleOpsRunIncomplete: 'a execução não terminou ({why})',
	HandleOpsNoUserOperationEvent: 'o handleOps não emitiu nenhum UserOperationEvent para a operação',
	EntryPointRefuses: 'o EntryPoint a recusa: {reason}',
	EntryPointRefusesWithRevert: 'o EntryPoint a recusa: {reason} ({inner})',
	EntryPointRefusesBundlerNotAllowed:
		'o EntryPoint a recusa: {reason} (BundlerNotAllowed: o paymaster só aceita operações dos bundlers que ele permite, e o bundler substituto usado aqui não é um deles)',
	HandleOpsReverts: 'o handleOps reverte ({reason})',
	HandleOpsDidNotComplete: 'o handleOps não terminou ({outcome})',
	HandleOpsDidNotRun: 'o handleOps não foi executado',
	RevertDecodedChannel:
		'reverte: erro personalizado {signature} ({selector}, como o define a ABI do contrato {contract} fornecida por um serviço de código-fonte)',
	RevertDecodedChannelArgs:
		'reverte: erro personalizado {signature} ({selector}, como o define a ABI do contrato {contract} fornecida por um serviço de código-fonte): {args}',
	RevertDecodedReproduced:
		'reverte: erro personalizado {signature} ({selector}, como o define a ABI do código-fonte reproduzido do contrato {contract})',
	RevertDecodedReproducedArgs:
		'reverte: erro personalizado {signature} ({selector}, como o define a ABI do código-fonte reproduzido do contrato {contract}): {args}',
	DecodedCustomError:
		'{signature}: um erro personalizado do contrato {contract}, como a ABI dele o define',
	DecodedCustomErrorArgs:
		'{signature} ({args}): um erro personalizado do contrato {contract}, como a ABI dele o define',
	RevertedIn: '{address}, na profundidade de chamada {depth} (1: o próprio contrato chamado)',
	RevertedInRunning:
		'{address} executando o código do endereço {code}, na profundidade de chamada {depth} (1: o próprio contrato chamado)',
	RevertNoReason: 'nenhum motivo informado',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code}): {what}',
	RevertKnownCustom:
		'erro personalizado {error} ({selector}; quem o define: {whose}), {bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes}',
	RevertCustom:
		'erro personalizado {selector} ({bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes})',
	RevertNotAnError:
		'{bytes|one:{bytes} byte que não é um erro|many:{bytes} bytes que não são um erro|other:{bytes} bytes que não são um erro}',
	CreatedNoCode: 'criado, sem código',
	CreatedWithCode:
		'criado: {bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes} de código',
	CreatedThenDestroyed:
		'destruído: criado e depois removido pelo próprio SELFDESTRUCT na mesma transação',
	CreatedThenUndone: 'desfeito: criado e depois revertido por um chamador',
	NotCreatedReverts: 'não criado: o código de inicialização reverte',
	NotCreatedHalts: 'não criado: o código de inicialização interrompe a execução ({reason})',
	NotCreatedCollision: 'não criado: o endereço já tem código ou nonce (uma colisão)',
	NotCreatedNeverRuns: 'não criado: nunca chega a ser executado ({reason})',
	NotEveryCreationListed:
		'As chamadas tentam {n|one:{n} criação|many:{n} criações|other:{n} criações}; só as primeiras {max} estão listadas.',
	AccountCreatedWithImplementation:
		'a conta é criada nesta execução, com o slot de implementação EIP-1967 definido como {implementation} (a partir do zero: é a primeira inicialização, não uma mudança de controle)',
	AccountImplementationChanges:
		'O slot de implementação EIP-1967 dela vai de {from} para {to}: a partir daí, a conta executa o código desse endereço, que decide quem controla a conta e o que ela tem.',
	ModuleBecomesValidator:
		'{module} passa a ser validador (ERC-7579): pode autorizar operações pela conta, como a chave do proprietário faz.',
	ModuleBecomesExecutor:
		'{module} passa a ser executor (ERC-7579): pode fazer a conta chamar qualquer coisa, sem o proprietário.',
	ModuleInstalledFallback:
		'{module}, um fallback handler (ERC-7579): responde às chamadas que a conta não implementa',
	ModuleInstalledHook:
		'{module}, um hook (ERC-7579): é executado antes e depois das chamadas da conta e pode recusá-las',
	ModuleInstalledOther:
		'{module}, um módulo (ERC-7579): o que ele pode fazer depende do tipo dele, que não é um dos que a ERC-7579 define',
	ModuleRemovedValidator: '{module}, um validador (ERC-7579)',
	ModuleRemovedExecutor: '{module}, um executor (ERC-7579)',
	ModuleRemovedFallback: '{module}, um fallback handler (ERC-7579)',
	ModuleRemovedHook: '{module}, um hook (ERC-7579)',
	ModuleRemovedOther: '{module}, um módulo (ERC-7579)',
	AccountOwnerChanges:
		'A conta informa que o proprietário dela muda de {from} para {to} (OwnershipTransferred): o novo proprietário passa a controlá-la.',
	AuthorizationAppliedCleared:
		'aplicada: a delegação de {who} é removida (o nonce e o código dessa conta permitiam isso no bloco)',
	AuthorizationApplied:
		'aplicada: {who} passa a executar o código do endereço {to} (o nonce e o código dessa conta permitiam isso no bloco)',
	AuthorizationNonceSender:
		'o nonce dela é {nonce}, e {who} (o remetente) tem nonce {n} no bloco, que a própria transação eleva para {next} antes de as autorizações serem aplicadas, então só o nonce {next} é aceito',
	AuthorizationNonceOther: 'o nonce dela é {nonce}, e {who} tem nonce {n} no bloco',
	AuthorizationNonceUnread:
		'o nonce dela ({nonce}) não é o nonce de {who} no bloco, ou {who} tem um código que não é uma delegação (a execução não mostra nenhuma delegação aplicada; o nonce dessa conta não é lido aqui)',
	AuthorizationSkipped:
		'A autorização para {to}, assinada por {who}, é ignorada pelo protocolo nesta execução: {why}. A conta não fica delegada por ela, e a execução mostra isso.',
	MaySpend:
		'{spender} pode então gastar {token} {whose|AccountYours:da sua conta|AccountTheSenders:da conta do remetente|other:do Safe} {unlimited|true:{largest|true:sem limite (o valor máximo de uint{bits})|false:sem limite na prática (até {amount}: 2^128 unidades brutas ou mais)}|false:até o limite de {amount}}, a qualquer momento, até {whose|AccountYours:você revogar|AccountTheSenders:o remetente revogar|other:o Safe revogar} a permissão ({known}).',
	BecomesOperator:
		'{operator} passa a ser operador de todos os tokens da coleção {token} que {whose|AccountYours:você tiver|AccountTheSenders:o remetente tiver|other:o Safe tiver}, agora e no futuro ({known}).',
	MayMoveThroughPermit2:
		'{spender} pode então movimentar via Permit2 {token} {whose|AccountYours:da sua conta|AccountTheSenders:da conta do remetente|other:do Safe} {unlimited|true:{largest|true:sem limite (o valor máximo de uint{bits})|false:sem limite na prática (até {amount}: 2^128 unidades brutas ou mais)}|false:até o limite de {amount}}; {until|TimeNeverLargest:isso não expira (expiração: {until}) e vale até|other:isso vale até {until} ou até} {whose|AccountYours:você revogar|AccountTheSenders:o remetente revogar|other:o Safe revogar} a permissão ({known}). O Permit2 só movimenta um token se {whose|AccountYours:a sua conta tiver|AccountTheSenders:a conta do remetente tiver|other:o Safe tiver} aprovado o Permit2 nele.',
	StorageSafeSingleton:
		'a implementação do proxy do Safe (masterCopy), a primeira variável de armazenamento no código-fonte publicado',
	StorageSafeNonce: 'o nonce do Safe (as versões 1.1.1 a 1.4.1 do Safe o guardam no slot 5)'
} satisfies Partial<Record<MsgKey, Template>>;
