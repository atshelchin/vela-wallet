/**
 * Mensagens do núcleo, assinaturas: o modelo em português do Brasil de cada id. Espalhado em
 * `PT_BR` (`../pt-BR.ts`), cujo `satisfies Templates` garante que todo id tenha texto. Este
 * arquivo é só do autor da localidade pt-BR (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const PT_BR_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: 'Não é um JSON válido.',
	SigWhoSignsIt:
		'A solicitação não indica quem assina, então não se determina aqui se o signatário é o proprietário dos tokens ou da ordem, nem se o que for recebido vai para ele.',
	SigNoPracticalDeadline:
		'A assinatura pode ser enviada a qualquer momento, enquanto o nonce dela não for usado.',
	SigWhichTokenThisIs:
		'O nome, o símbolo e as casas decimais do token não são lidos aqui; os valores estão em unidades brutas.',
	SigWhetherTheNonceIsCurrent:
		'A assinatura só pode ser usada enquanto o nonce do proprietário no token for igual ao assinado; isso não é lido aqui.',
	SigWhoTheSpenderIs:
		'Não se confere aqui se o endereço autorizado é um contrato conhecido ou a conta de alguém.',
	SigNoPracticalDeadline2:
		'A autorização pode ser enviada a qualquer momento, até ser usada ou cancelada.',
	SigWhetherTheTokenHonoursThis:
		'Não se confere aqui se o contrato no endereço verificador implementa a EIP-3009 como especificado; quem decide é o código dele.',
	SigDataMayBeAHash:
		'A mensagem interna tem 32 bytes: pode ser o hash de qualquer coisa (uma transação, outra mensagem), e a solicitação não mostra do quê.',
	SigWhatTheInnerMessageIs:
		'Os bytes aparecem acima; o significado deles é definido por quem fez a solicitação e não é interpretado aqui.',
	SigNoDeadline:
		'Expiração 0: a assinatura pode ser enviada a qualquer momento, enquanto o nonce dela não for usado.',
	SigWhichTokenThisIs2: 'O nome e o símbolo do token não são lidos aqui.',
	SigWhetherTheNonceIsCurrent2: 'O nonce do titular no token não é lido aqui.',
	SigWhetherPermit2MayMoveTheseTokens:
		'O Permit2 só consegue transferir um token se o signatário tiver aprovado o Permit2 nesse token (uma permissão de gasto ERC-20); isso não é lido aqui.',
	SigWhetherTheNoncesAreCurrent:
		'Cada nonce assinado precisa ser igual ao nonce atual do Permit2 para este proprietário, token e endereço autorizado; isso não é lido aqui.',
	SigWhichTokensTheseAre:
		'Nomes, símbolos e casas decimais não são lidos aqui; os valores estão em unidades brutas.',
	SigWhetherPermit2MayMoveTheseTokens2:
		'O Permit2 só consegue transferir um token se o signatário tiver aprovado o Permit2 nesse token; isso não é lido aqui.',
	SigWhetherTheNonceIsUnused:
		'Os nonces do Permit2 são de uso único, em qualquer ordem; este nonce não é lido aqui, então não se sabe se já foi usado.',
	SigNothingGuaranteedInReturn:
		'Toda saída destinada ao signatário tem mínimo 0: uma execução da ordem pode não pagar nada a ele.',
	SigWhetherPermit2MayMoveTheseTokens3:
		'O Permit2 só consegue transferir um token se quem faz a troca tiver aprovado o Permit2 nesse token; isso não é lido aqui.',
	SigWhoOwnsTheSafe:
		'Não são lidos aqui o quórum do Safe nem se o signatário está entre os proprietários.',
	SigWhetherTheNonceIsCurrent3:
		'O nonce atual do Safe não é lido aqui; uma transação com nonce futuro ainda pode ser executada depois.',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'O código executado por DELEGATECALL age como o próprio Safe. A simulação o executa uma vez, sobre o estado de um bloco; não se sabe o que esse código faz em outros estados, nem depois, em consequência do que ele alterou.',
	SigNothingComesBackToTheOfferer:
		'Nenhum item da contrapartida é pago ao ofertante: quem executar a ordem fica com os itens oferecidos, e qualquer pagamento vai para outros.',
	SigWhatTheItemsAreWorth:
		'Os preços não são conhecidos aqui: compare o que a ordem entrega com o que volta para o ofertante.',
	SigWhichTokenIdsACriteriaItemCovers:
		'Um item por critério aceita qualquer id sob uma raiz de Merkle (ou qualquer id, se a raiz for 0); quais ids, não se determina aqui.',
	SigWhetherTheCounterIsCurrent:
		'O contador do ofertante no Seaport não é lido aqui; aumentá-lo cancela a ordem.',
	SigWhetherTheItemsCanMove:
		'O Seaport (ou o conduit) precisa da aprovação do ofertante para cada token oferecido; isso não é lido aqui.',
	SigWhatTheAppDataSays:
		'Os dados do app (appData) são o hash de um documento guardado fora da blockchain; eles podem trazer hooks executados em torno da liquidação e uma taxa de parceiro. O conteúdo só é lido de um documento cujo hash, calculado aqui, seja o assinado (veja a seção Dados do app).',
	SigWhetherTheTokensCanMove:
		'A liquidação precisa da aprovação do proprietário para o token vendido (ao vault relayer do CoW Protocol); isso não é lido aqui.',
	SigTheOrderNeverExpires: 'As maker traits da ordem não definem expiração.',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'A ordem traz uma extensão ou chamadas de interação (vinculadas ao salt dela); o que elas fazem não é interpretado aqui.',
	SigWhetherTheTokensCanMove2:
		'O roteador precisa da aprovação do criador da ordem para o ativo que ele oferece; isso não é lido aqui.',
	UnlimitedPermit2Allowance:
		'{spender} poderia transferir todo o saldo do token {token} que o signatário tiver, até a permissão de gasto expirar.',
	AllowanceLastsUntil:
		'{until|TimeNeverLargest:A permissão de gasto do token {token} não expira. Expiração: {until}.|other:A permissão de gasto do token {token} vale até {until}.}',
	SpenderCouldTakeAllOwners:
		'{spender} poderia transferir todos os tokens do proprietário, os de agora e os que ele vier a ter.',
	SpenderCouldTakeAllHolders:
		'{spender} poderia transferir todos os tokens do titular, os de agora e os que ele vier a ter.',
	DelegatecallRunsAsSafe:
		'O código no endereço {to} seria executado como o próprio Safe, com controle total do armazenamento e dos ativos dele.',
	DelegatecallReadsAsTokenCall:
		'Os dados são {name}, que parece uma chamada comum de token, mas com DELEGATECALL o que é executado é o próprio código do endereço {to}, como se fosse o Safe: seja o que for que esse código faça com o nome {name}, ele pode reescrever o armazenamento do Safe (os proprietários, a implementação) ou movimentar os ativos dele.',
	ChangesTheSafeItself:
		'A transação chama a função {name} do próprio Safe: ela muda quem controla o Safe ou o que pode agir por ele.',
	OneOwnerAlone:
		'A chamada define o quórum do Safe como 1: a partir daí, qualquer proprietário pode executar sozinho qualquer coisa a partir do Safe.',
	OneOwnerAloneAdded:
		'A chamada define o quórum do Safe como 1: a partir daí, qualquer proprietário, inclusive o que ela adiciona ({added}), pode executar sozinho qualquer coisa a partir do Safe.',
	TokenSymbolDecimals: '{symbol}, casas decimais: {decimals}',
	TokenSymbolNoDecimals: '{symbol} (casas decimais não informadas)',
	TokenNoSymbolDecimals: 'símbolo não informado, casas decimais: {decimals}',
	TokenAnswersNeither: 'não responde nem a symbol() nem a decimals(): talvez não seja um token',
	AddressNamed: '{address} ({name})',
	FormatIs: '{format}',
	AmountUnlimited: 'sem limite',
	RawUnitsParen: '{n} (unidades brutas)',
	AmountAtBlock: '{amount} no bloco {block}',
	SignedIsWholeBalance:
		'o valor assinado é igual a todo o saldo que o pagador tem deste token no bloco {block}',
	BalanceUndetermined: 'não determinado: o token não responde a balanceOf',
	AuthorizationStateUnused:
		'não usada no bloco {block}: authorizationState é false, então o token a aceitaria uma vez',
	AuthorizationStateUsed:
		'authorizationState é true no bloco {block}: este nonce já foi usado ou cancelado, então o token não aceita mais esta assinatura.',
	AuthorizationStateUnanswered:
		'O contrato não responde a authorizationState(authorizer, nonce): não está determinado se esta autorização já foi usada, e talvez o contrato não implemente a EIP-3009.',
	TokenNonceCurrent: 'atual: {nonce} é o próximo nonce que o token espera',
	TokenNonceUsed:
		'O token espera o nonce {nonce}; o nonce desta assinatura, {signed}, já foi usado, então ela não pode mais ser enviada.',
	TokenNonceLater:
		'O token espera o nonce {nonce}; esta assinatura (nonce {signed}) só pode ser usada depois que as anteriores forem usadas.',
	TokenNonceUnanswered:
		'O contrato não responde a nonces(owner): talvez ele não implemente este permit.',
	DomainMatches:
		'corresponde ao valor de {getter} do próprio contrato: o domínio que a solicitação assina é o que este contrato valida (se ele fica preso a uma rede depende do próprio domínio, indicado acima)',
	DomainDiffers:
		'O valor de {getter} do contrato é {theirs}, não o valor {computed} calculado a partir da solicitação: uma assinatura sobre esta solicitação não seria válida lá (o nome, a versão, a rede ou o contrato são diferentes).',
	DomainUnanswered: 'O contrato não responde à chamada {getter}.',
	Permit2NotApproved:
		'O signatário não aprovou o Permit2 no token {token}: enquanto não for enviada uma aprovação do Permit2 nesse token, a assinatura não consegue movimentá-lo.',
	NonceCurrent: 'atual: {nonce}',
	NonceUnused: 'não usado',
	Permit2NonceUsed:
		'{who^} espera o nonce {nonce} para este token e este endereço autorizado; o nonce assinado, {signed}, não pode mais ser usado.',
	Permit2NonceLater:
		'{who^} espera o nonce {nonce}; o nonce assinado, {signed}, ainda não pode ser usado.',
	Permit2NonceMarkedUsed:
		'{who^} marcou o nonce desta assinatura como usado: ela não pode mais ser usada.',
	SignerNotSafeOwner:
		'{signer} não está entre os proprietários do Safe: o Safe não conta esta assinatura.',
	NoGetOwners: 'O contrato verificador não responde a getOwners().',
	SafeThresholdNeeded:
		'{n|one:{n} assinatura necessária|many:{n} assinaturas necessárias|other:{n} assinaturas necessárias}',
	SafeNonceCurrent: 'atual: {nonce}, a próxima transação a ser executada',
	SafeNonceAlreadyUsed:
		'O nonce do Safe é {nonce}: uma transação com nonce {signed} já foi executada, então esta não pode mais ser executada.',
	SafeNonceLater:
		'O nonce do Safe é {nonce}: esta transação (nonce {signed}) só pode ser executada depois das anteriores.',
	NftNotOfferers:
		'O item #{id} da coleção {collection} é de {owner}, não do ofertante: enquanto for assim, a ordem não pode ser executada.',
	OperatorMayMoveItems: '{operator} pode movimentar os itens desta coleção que são do ofertante',
	OperatorNotApproved:
		'O ofertante não aprovou {operator} na coleção {collection}: os itens oferecidos não podem ser movimentados até que ele aprove, então a ordem, como está, não pode ser executada.',
	OperatorUnanswered:
		'A coleção {collection} não responde a isApprovedForAll: não se sabe se os itens podem ser movimentados.',
	SeaportCancelled:
		'O contador do ofertante é {counter}, não o valor assinado, {signed}: o Seaport não aceita mais esta ordem.',
	NoGetCounter: 'O contrato verificador não responde a getCounter().',
	PartyNoCode: '{address}: sem código no bloco {block}',
	PartyNoCodeSigner: '{address}: sem código no bloco {block} (o signatário)',
	PartyDelegated: '{address}: conta delegada (EIP-7702) para {delegate}',
	PartyContract:
		'{address}: um contrato ({bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes} de código)',
	CodeIsPublishedHere:
		'{name}: o código é o da implantação publicada de {kind} ({address}), e este é esse endereço',
	CodeIsPublishedElsewhere:
		'{name}: o código é o da implantação publicada de {kind} ({address}), implantado de novo aqui',
	DeadlineInDays:
		'cerca de {days|one:{days} dia|many:{days} dias|other:{days} dias} depois do horário do bloco {block} ({time}), lido na rede',
	DeadlineUnderADay: 'menos de um dia depois do horário do bloco {block} ({time}), lido na rede',
	WhatIsSignedUndetermined:
		'Não determinado: a exportação não diz qual Safe nem em qual rede (não informado: {fields}), e o hash que os proprietários assinam é calculado sobre os dois.',
	FieldsNotSigned:
		'{n|one:O campo {fields} não é declarado por nenhum tipo, então não faz parte do que é assinado, embora uma página possa exibi-lo.|many:Os campos {fields} não são declarados por nenhum tipo, então não fazem parte do que é assinado, embora uma página possa exibi-los.|other:Os campos {fields} não são declarados por nenhum tipo, então não fazem parte do que é assinado, embora uma página possa exibi-los.}',
	FormatNotRecognized:
		'O que esta assinatura permite é decidido pelo código no endereço {contract}: os campos da mensagem aparecem acima, mas o significado deles não é interpretado aqui.',
	FormatNotRecognizedNoContract:
		'O que esta assinatura permite é decidido pelo código do contrato que a valida: os campos da mensagem aparecem acima, mas o significado deles não é interpretado aqui.',
	DomainNoChainId:
		'O domínio não tem chainId, então a mesma assinatura vale em todas as redes em que o contrato verificador aceitar este domínio.',
	DomainChainNotSigned:
		'O domínio indica uma rede, mas o tipo dele não inclui chainId, então a rede não é assinada: a mesma assinatura vale em todas as redes em que o contrato verificador aceitar este domínio.',
	OrderBuysPaidElsewhere: 'O que a ordem compra é pago para {receiver}, não para o signatário.',
	OrderReceivesPaidElsewhere: 'O que a ordem recebe é pago para {receiver}, não para o signatário.',
	LibraryMultiSendCallOnly:
		'O código do destino é {name} (o hash dele é o que o safe-deployments publica): uma biblioteca que o Safe publica para ser chamada por DELEGATECALL, que executa as chamadas do lote uma após a outra, cada uma a partir do Safe, e recusa o lote inteiro se alguma delas for um DELEGATECALL. Ela é executada como o Safe, então o que ela faz é feito pelo próprio Safe.',
	LibraryMultiSend:
		'O código do destino é {name} (o hash dele é o que o safe-deployments publica): uma biblioteca que o Safe publica para ser chamada por DELEGATECALL, que executa as chamadas do lote uma após a outra, cada uma a partir do Safe. Ela é executada como o Safe, então o que ela faz é feito pelo próprio Safe.',
	LibrarySignMessageLib:
		'O código do destino é {name} (o hash dele é o que o safe-deployments publica): uma biblioteca que o Safe publica para ser chamada por DELEGATECALL, que marca uma mensagem como assinada pelo Safe (para validações EIP-1271), no armazenamento do Safe. Ela é executada como o Safe, então o que ela faz é feito pelo próprio Safe.',
	LibraryCreateCall:
		'O código do destino é {name} (o hash dele é o que o safe-deployments publica): uma biblioteca que o Safe publica para ser chamada por DELEGATECALL, que implanta um contrato tendo o Safe como implantador. Ela é executada como o Safe, então o que ela faz é feito pelo próprio Safe.',
	LibrarySafeMigration:
		'O código do destino é {name} (o hash dele é o que o safe-deployments publica): uma biblioteca que o Safe publica para ser chamada por DELEGATECALL, que troca o Safe para outro singleton publicado do Safe e pode definir o fallback handler dele. Ela é executada como o Safe, então o que ela faz é feito pelo próprio Safe.',
	LibrarySafeToL2Migration:
		'O código do destino é {name} (o hash dele é o que o safe-deployments publica): uma biblioteca que o Safe publica para ser chamada por DELEGATECALL, que troca o singleton do Safe pela versão L2 dele. Ela é executada como o Safe, então o que ela faz é feito pelo próprio Safe.',
	LibraryWithBatch:
		'{library} O lote tem {n|one:{n} chamada, que não é DELEGATECALL; a simulação mostra o que ela faz.|many:{n} chamadas, nenhuma delas DELEGATECALL; a simulação mostra o que elas fazem.|other:{n} chamadas, nenhuma delas DELEGATECALL; a simulação mostra o que elas fazem.}',
	UnlimitedPermit2Expired:
		'A assinatura concede uma permissão de gasto sem limite do token {token}, mas essa permissão expirou em {at}, antes do bloco lido: ninguém consegue transferir nada com ela.',
	GrantHolds: '{meaning} Isso vale se {rests}.',
	GrantMeansPermit:
		'Quem tiver esta assinatura pode enviá-la ao contrato do token. Com isso, {spender} passa a ter uma permissão de gasto {unlimited|true:sem limite|false:de {amount} {amount|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas}} sobre os tokens de {owner} (no lugar de qualquer permissão atual) e pode transferir até esse valor a qualquer momento: a permissão em si não expira, e o prazo só limita até quando a assinatura pode ser enviada.',
	GrantMeansTransferAuth:
		'{receive|true:Só {to} (o beneficiário, como quem chama receiveWithAuthorization) pode enviar esta assinatura|false:Quem tiver esta assinatura pode enviá-la} ao contrato do token, que então transfere {unlimited|true:uma quantidade sem limite|false:{amount} {amount|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas}} desse token de {from} para {to}, uma única vez: depois disso, o nonce fica usado. Ela só pode ser enviada depois do horário de “Válida depois de” e antes do horário de “Válida antes de”.',
	GrantMeansSafeMessage:
		'Quando o número de proprietários do Safe no endereço {safe} que assinarem isto chegar ao quórum dele, o isValidSignature (ERC-1271) do Safe passa a reconhecer a mensagem interna como assinada pelo Safe: qualquer contrato que aceite a assinatura do Safe sobre essa mensagem age então com base nela. A própria mensagem interna não diz o que significa.',
	GrantMeansAuthority:
		'Quem tiver esta assinatura pode enviá-la ao contrato {at} ({function}), e com isso {who} passa a poder agir ali em nome {signer|true:do signatário|false:de {owner}}: {scope}',
	GrantMeansAuthorityRevoked:
		'Quem tiver esta assinatura pode enviá-la ao contrato {at} ({function}), e com isso {who} perde o direito de agir ali em nome {signer|true:do signatário|false:de {owner}}.',
	ScopeComet:
		'no Compound III (Comet; o allowBySig fica na extensão CometExt dele), um gestor pode retirar e transferir o ativo base e o colateral da conta, e tomar empréstimos em nome da conta (hasPermission do Comet).',
	ScopeMorpho:
		'no Morpho Blue, um endereço com autorização pode retirar ativos, tomar empréstimos e retirar colateral em nome da conta (_isSenderAuthorized do Morpho).',
	ScopeAave:
		'no Aave V3, o destinatário da delegação pode tomar empréstimos usando o crédito do delegante, até o valor assinado (delegação de crédito): a dívida fica com o delegante.',
	GrantMeansCancelAuth:
		'Quem tiver esta assinatura pode enviá-la ao contrato do token, que então marca como usada a autorização de {authorizer} com este nonce: ela não pode mais ser enviada.',
	GrantMeansDaiAllowed:
		'Quem tiver esta assinatura pode enviá-la ao contrato do token. Com isso, o limite de gastos de {spender} sobre os tokens de {holder} passa a ser o maior uint256 (sem limite), e o endereço autorizado pode usá-lo a qualquer momento.',
	GrantMeansDaiRevoked:
		'Quem tiver esta assinatura pode enviá-la para zerar o limite de gastos de {spender} sobre os tokens de {holder}.',
	GrantMeansPermit2Allowance:
		'Quem tiver esta assinatura pode enviá-la ao Permit2 até o prazo da assinatura. Com isso, o Permit2 permite que {spender} transfira, da conta do signatário e por meio do Permit2, {unlimited|true:uma quantidade sem limite|false:até {amount} {amount|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas}} do token {token}, até a permissão de gasto expirar; cada transferência reduz o limite{largest|true:, mas uma permissão sem limite nunca é reduzida|false:}.',
	GrantMeansPermit2Transfer:
		'Só {spender} pode usar esta assinatura, uma única vez e até o prazo, para transferir, da conta do signatário para um endereço à escolha dele, {unlimited|true:uma quantidade sem limite|false:até {amount} {amount|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas}} do token {token}: o destinatário não faz parte do que é assinado.',
	GrantMeansUniswapXRejected:
		'O reactor recusa esta ordem tal como foi assinada: {reasons}. Ele não consegue usar esta assinatura, então nada é transferido com ela.',
	GrantMeansUniswapX:
		'Até o prazo da ordem, um executor pode fazer o reactor executá-la, uma única vez: o reactor retira de {swapper}, por meio do Permit2, {unlimited|true:uma quantidade sem limite|false:até {amount} {amount|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas}} do token {token} e entrega ao executor, {pays|UniswapXPaysNothing:que não precisa pagar nada em troca (a ordem não tem saídas)|other:que precisa pagar, na mesma transação, {pays}}; se qualquer saída ficar abaixo do exigido, a execução inteira reverte. Dentro desses limites, os valores dependem de quando a ordem é executada{cosigner|true: e do cossignatário|false:}.',
	UniswapXPays:
		'{unlimited|true:uma quantidade sem limite|false:pelo menos {amount} {amount|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas}} do token {token} para {to}',
	UniswapXPaysNothing: 'nada (a ordem não tem saídas)',
	UxRejectInputAbove: 'o valor inicial da entrada é maior que o valor final (IncorrectAmounts)',
	UxRejectOutputBelow: 'o valor inicial de uma saída é menor que o valor final (IncorrectAmounts)',
	UxRejectBothDecay: 'tanto a entrada quanto uma saída têm decaimento (InputAndOutputDecay)',
	UxRejectEndBeforeStart: 'o decaimento termina antes de começar (OrderEndTimeBeforeStartTime)',
	UxRejectDeadlineBeforeEnd:
		'o prazo da ordem vence antes do fim do decaimento (DeadlineBeforeEndTime)',
	UxRejectCurve: 'uma curva de decaimento tem mais de 16 pontos (InvalidDecayCurve)',
	UxRejectReactor:
		'a ordem indica {reactor} como reactor, e não o endereço autorizado (InvalidReactor)',
	UxRejectToken:
		'a transferência assinada é do token {signed}, e não do token {input}, a entrada da ordem',
	UxRejectAmount:
		'a transferência assinada vale até {signed} {signed|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas}, e não a maior entrada da ordem ({input})',
	UxRejectNonce: 'o nonce assinado não é o da ordem',
	UxRejectDeadline: 'o prazo assinado não é o da ordem',
	UxRejectedNotFillable:
		'{reasons^}. O que a ordem mostra não é o que pode ser executado: o reactor monta a transferência a partir da ordem e a confere, então esta assinatura não pode ser usada para ela.',
	GrantMeansSafeTx:
		'Com esta assinatura, um proprietário aprova exatamente esta transação (este nonce). Quando proprietários suficientes a tiverem aprovado (o quórum do Safe), qualquer pessoa pode executá-la, e o Safe {delegate|true:faz um DELEGATECALL para o endereço {to}|false:chama o endereço {to}}{data|true: com os dados acima|false:}{paid|true: e depois paga um reembolso de gás para {receiver}: {refund}|false:}.',
	GrantMeansSeaportRestricted:
		'{offerer|true:O ofertante|false:A própria zona}, ou quem a zona {zone} aprovar, pode executar a ordem enquanto ela for válida (uma ordem restrita, como o Seaport define FULL_RESTRICTED e PARTIAL_RESTRICTED) e, com isso, recebe do ofertante todos os itens oferecidos, desde que cada item da contrapartida seja pago ao respectivo destinatário na mesma execução.',
	GrantMeansSeaportOpen:
		'Quem executar a ordem enquanto ela for válida (qualquer um: o tipo da ordem não restringe isso) recebe do ofertante todos os itens oferecidos, desde que cada item da contrapartida seja pago ao respectivo destinatário na mesma execução.',
	GrantMeansCowSell:
		'Até a ordem expirar, os solvers podem liquidá-la: vender até {sell_amount} {sell_amount|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas} do token {sell} (mais até {fee} de taxa) por pelo menos {buy_amount} {buy_amount|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas} do token {buy}, e o que for recebido vai {owner|true:para o proprietário da ordem|false:para {to}}.',
	GrantMeansCowBuy:
		'Até a ordem expirar, os solvers podem liquidá-la: comprar exatamente {buy_amount} {buy_amount|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas} do token {buy}, que vai {owner|true:para o proprietário da ordem|false:para {to}}, por no máximo {sell_amount} {sell_amount|=0:unidades brutas|one:unidade bruta|many:unidades brutas|other:unidades brutas} do token {sell} (mais até {fee} de taxa).',
	GrantMeansCowKindUnknown:
		'O tipo da ordem é {kind}, nem sell nem buy: o contrato de liquidação a recusa.',
	GrantMeansOneInchExtension:
		'Quem pode executar a ordem (veja acima) pode, até ela expirar, receber o ativo do criador da ordem em troca do ativo que a ordem pede; a ordem tem uma extensão, que pode mudar os valores, então a taxa de câmbio assinada não é um limite (veja abaixo).',
	GrantMeansOneInch:
		'Quem pode executar a ordem (veja acima) pode, até ela expirar, receber o ativo do criador da ordem em troca do ativo que a ordem pede, à taxa de câmbio assinada; uma execução parcial leva uma parte proporcional, a menos que a ordem proíba execuções parciais.',
	RestsEip2612: 'o token implementa a EIP-2612 como ela especifica',
	RestsEip3009: 'o token implementa a EIP-3009 como ela especifica',
	RestsSafeFallbackHandler:
		'o fallback handler do Safe é o CompatibilityFallbackHandler, tal como o Safe o publica',
	RestsPublishedSource: 'o contrato implementa isso como diz o código-fonte publicado dele',
	RestsDaiPermit:
		'o token implementa o permit do DAI (allowed: o maior uint256, senão 0; expiry 0: sem expiração)',
	RestsPermit2Allowance:
		'o contrato verificador é o Permit2, tal como publicado (AllowanceTransfer)',
	RestsPermit2Signature:
		'o contrato verificador é o Permit2, tal como publicado (SignatureTransfer)',
	RestsNotPermit2:
		'o contrato verificador se comporta como o Permit2, o que não é o caso aqui (veja os riscos)',
	RestsUniswapX:
		'o endereço autorizado é o contrato {reactor} da UniswapX, tal como publicado, no endereço que a UniswapX lista para a rede {chain} (lista do Elume; não se confere aqui se o código nesse endereço é esse reactor){canonical|true:|false:, e o contrato verificador se comporta como o Permit2, o que não é o caso aqui (veja os riscos)}',
	RestsSafeVersion:
		'o Safe no endereço verificador é um Safe 1.1.1 ou posterior, tal como publicado',
	RestsSeaport: 'o contrato verificador é o Seaport, tal como publicado',
	RestsNotSeaport:
		'o contrato verificador se comporta como o Seaport, o que não é o caso aqui (veja os riscos)',
	RestsCow:
		'o contrato verificador é o contrato de liquidação do CoW Protocol, tal como publicado (GPv2Order)',
	RestsNotCow:
		'o contrato verificador se comporta como o contrato de liquidação do CoW Protocol, o que não é o caso aqui (veja os riscos)',
	RestsOneInch:
		'o contrato verificador é o roteador da 1inch, e as maker traits dele seguem o layout descrito pelo MakerTraitsLib que o protocolo publica (lido do código-fonte, não conferido com o código implantado)',
	RestsNotOneInch:
		'o contrato verificador se comporta como o roteador da 1inch, o que não é o caso aqui (veja os riscos)',
	OrderPaysTheOfferer:
		'Em troca {n|one:do item|many:dos {n} itens|other:dos {n} itens} que entrega, a ordem paga a quem a criou {back}, conforme assinado. Os preços não são conhecidos aqui: compare quanto esses itens valem com esse valor.',
	SigDeadlineFarOff:
		'O prazo da assinatura é {time}: até lá, ela pode ser enviada a qualquer momento, enquanto seu nonce não for usado.',
	CancelPermitNonce:
		'Até ser enviada, esta assinatura pode ser usada até o prazo. Zerar a autorização não a cancela: isso deixa o nonce de permit do proprietário como está, e a assinatura ainda pode ser enviada depois. Só gastar esse nonce a cancela: enviar outro permit do proprietário com o mesmo nonce (nem o EIP-2612 nem o DAI definem uma função que cancele um permit).',
	CancelPermit2Allowance:
		'Até ser enviada, esta assinatura pode ser usada até o prazo. Revogar a autorização do Permit2 (approve para 0, ou lockdown) não a cancela: nenhum dos dois muda o nonce para o qual ela foi assinada, e enviá-la depois define a autorização de novo. A função {function} do Permit2, enviada da conta de quem assina, a cancela ao avançar esse nonce.',
	CancelPermit2Unordered:
		'Até ser usada, esta assinatura pode ser usada até o prazo, seja qual for a autorização revogada. A função {function} do Permit2, enviada da conta de quem assina, a cancela ao marcar o nonce dela como usado.',
	SafeModuleActsAlone:
		'A chamada ativa {module} como módulo do Safe: a partir daí, esse endereço pode executar qualquer transação a partir do Safe (execTransactionFromModule), movendo tudo o que ele guarda, sem a assinatura de nenhum proprietário, até o módulo ser desativado.',
	UxEveryOutputToOthers: 'Cada saída paga outro endereço, nenhuma a quem assina: {outputs}.',
	UxOutputTo: 'pelo menos {amount} do token {token} para {to}',
	FormatNotContractDetail:
		'A mensagem tem o formato de {what}, mas o domínio dela indica {at}, não o contrato canônico de {what}. Só o código em {at} decide o que esta assinatura faz lá.',
	RecipientNotSigned:
		'O spender ({spender}) decide para onde vão os tokens quando usa a assinatura.',
	WitnessSigned: 'tipo {kind}, mostrado na mensagem acima',
	WitnessNotInterpreted:
		'O witness ({kind}) é assinado junto com a transferência; o que ele compromete (uma ordem, as saídas dela, os destinatários) é decidido pelo código do spender e não é interpretado aqui.'
} satisfies Partial<Record<MsgKey, Template>>;
