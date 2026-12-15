/**
 * O detalhe de cada afirmação em português do Brasil (modelos: `details.ts` escolhe cada frase com
 * o mesmo código para toda localidade e a preenche). `fixed` traz, para cada título do núcleo (em
 * inglês, a chave), o detalhe fixo desta localidade. Um canal de código-fonte vem sempre depois de
 * "o canal" ("fornecida pelo canal {channel}"): o nome pode faltar ("não identificado").
 */
import type { DetailsText } from './details.ts';

export const DETAILS_PT_BR = {
	sep: { list: ', ', clause: '; ', comma: ', ', end: '.' },
	field: {
		Code: 'Código',
		Nonce: 'Nonce',
		Balance: 'Saldo nativo',
		Name: 'Nome',
		Creation: 'Criação',
		Age: 'Idade',
		Deployer: 'Implantador',
		Transactions: 'Transações',
		FirstTransaction: 'Primeira transação',
		Tokens: 'Tokens do endereço',
		ExplorerMark: 'Marcação no explorador',
		GoPlus: 'GoPlus'
	},
	rawUnits: '{n} {n|one:unidade bruta|many:unidades brutas|other:unidades brutas} do token {token}',
	channelToday: ' (como está hoje no serviço)',
	profile: {
		delegated: 'executa o código de {delegate} (delegação EIP-7702)',
		contract: 'um contrato ({bytes} {bytes|one:byte|many:bytes|other:bytes} de código)',
		account: 'sem código neste bloco: é uma conta',
		nonceContract: '{n} (em contrato, o nonce é o número de contratos que ele criou mais um)',
		nonceAccount:
			'{n|=0:nenhuma transação enviada|one:{n} transação enviada|many:{n} transações enviadas|other:{n} transações enviadas}',
		creationTx: 'na transação {hash}',
		creationBlock: 'bloco {block}',
		creationCalled: 'uma transação para {address}',
		age: '{blocks|=0:criado no próprio bloco {block}|one:criado {days|=0:menos de um dia|one:{days} dia|many:{days} dias|other:{days} dias} ({blocks} bloco) antes do bloco {block}|many:criado {days|=0:menos de um dia|one:{days} dia|many:{days} dias|other:{days} dias} ({blocks} blocos) antes do bloco {block}|other:criado {days|=0:menos de um dia|one:{days} dia|many:{days} dias|other:{days} dias} ({blocks} blocos) antes do bloco {block}}',
		deployer: '{address} enviou a transação de criação',
		transactionsAtLeast: '{n} ou mais (primeira página do Blockscout)',
		noFirstTransaction: 'nenhuma listada',
		firstTransaction: '{hash}{inBlock|true: no bloco {block}|false:}{dated|true: ({time})|false:}',
		noTokens: 'nenhum token ERC-20 listado pelo explorador',
		moreTokens: ', e outros',
		goplusSource: ' (data_source: {sources})',
		goplusNoFlag:
			'a resposta da GoPlus não ativa nenhum dos indicadores para este endereço; a GoPlus só marca endereços dos quais tem registro',
		goplusFlag: '{field}: {answer}',
		goplus: 'a GoPlus responde {flags}{source}',
		row: '{whose}{name}: {value}',
		gap: '{whose}{name}: sem informação ({why})',
		deployerOf: 'o implantador {address}: '
	},
	refusal: {
		UsageLimit: 'limite de uso atingido',
		MethodNotOffered: 'não oferece o método',
		StatePruned: 'estado podado (pruned)',
		AnswerTooLarge: 'resposta grande demais',
		Timeout: 'tempo esgotado',
		Other: 'recusado'
	},
	refusalOf: '{endpoint}: {refusal}',
	more: '{endpoint} respondeu{coded|true: (código de erro {code})|false:} (texto original): “{message}”',
	SignInUriHost:
		'A mensagem indica {domain} como o site, mas a URI dela, {uri}, está em {host}: o login vale para {host}, não para {domain}.',
	SignInResourceHosts: 'Além do domínio {domain}, a mensagem concede recursos em {hosts}.',
	SignInNoExpiry:
		'A mensagem não informa Expiration Time, então a sessão que ela abre não tem fim declarado.',
	SignInLongExpiryFromBlock:
		'A mensagem não informa Issued At; contando a partir do bloco lido, {block}{dated|true: ({time})|false:}, ela expira em {expires}: o login pode continuar válido por um ano ou mais.',
	SignInLongExpiry:
		'Emitida em {issued}, ela expira em {expires}: o login pode continuar válido por um ano ou mais.',
	TypedDataOtherChain:
		'A solicitação indica a rede {request} junto da mensagem estruturada; o domínio dela indica a rede {domain}. A assinatura é validada na rede {domain}, qualquer que seja a rede em que a carteira estiver.',
	PastDeadline:
		'{forToken|true:Para o token {token}, o horário|false:O horário} {deadline} é anterior ao do bloco {block} ({blockTime}).',
	DelegatecallTargets:
		'O lote faz DELEGATECALL para {targets}: esse código é executado como o próprio Safe, com controle sobre o armazenamento e os ativos dele.',
	InitCode:
		'O código de inicialização da criação do contrato, {bytes} {bytes|one:byte|many:bytes|other:bytes}.',
	NoDatabaseNameFits:
		'{n|one:O banco de assinaturas de função tem {n} nome para {selector}, mas os argumentos dele não cabem no tamanho dos dados da chamada|many:O banco de assinaturas de função tem {n} nomes para {selector}, mas nenhum cujos argumentos caibam no tamanho dos dados da chamada|other:O banco de assinaturas de função tem {n} nomes para {selector}, mas nenhum cujos argumentos caibam no tamanho dos dados da chamada}: a função não foi identificada.',
	ZoneWithoutCode: 'A zona {zone} da ordem não tem código no bloco {block}.',
	ZoneSeaport11:
		'{head} Pelo código publicado do Seaport 1.1, a zona de uma ordem restrita precisa aprovar qualquer executor que não seja o ofertante nem a própria zona; uma conta sem código não aprova ninguém, então só o ofertante ou quem tiver a chave da zona pode executá-la (até que um código seja implantado ali).',
	ZoneSeaport:
		'{head} Pelo código publicado do Seaport {version}, a zona de uma ordem restrita precisa aprovar toda execução que ela mesma não envie, inclusive a do ofertante; uma conta sem código não aprova nenhuma, então só quem tiver a chave da zona, enviando como a zona, pode executá-la (até que um código seja implantado ali).',
	AllowanceAtBlock:
		'No bloco {block}, o limite de gastos de {spender} no token {token} é de {amount} unidades brutas{expires|true:, com expiração em {time}|false:}.',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock: 'O serviço respondeu hoje; o Elume leu o bloco pedido.',
		BothNow: 'As duas são leituras do momento atual.',
		Unknown: ''
	},
	proxyNone: 'nenhuma',
	ProxyReadingsDisagree:
		'{channel} diz que é do tipo {kind}, com implementação {implementations}; o Elume leu {own}{atBlock|true: (bloco {block})|false:}. {when}',
	earlierWhat:
		' ({accounts} {accounts|one:conta|many:contas|other:contas}, {slots|=0:nenhum slot de armazenamento|one:{slots} slot de armazenamento|many:{slots} slots de armazenamento|other:{slots} slots de armazenamento})',
	EarlierApplied:
		'{n|one:A transação anterior a ela no bloco {block} é aplicada|many:As {n} transações anteriores a ela no bloco {block} são aplicadas|other:As {n} transações anteriores a ela no bloco {block} são aplicadas}{what}.',
	EarlierNotApplied:
		'{n|one:A transação anterior a ela no bloco {block} não é aplicada|many:As {n} transações anteriores a ela no bloco {block} não são aplicadas|other:As {n} transações anteriores a ela no bloco {block} não são aplicadas}.{why|refused: {refused}|node: Os nós responderam (texto original): “{node}”|other:}',
	AuthorizationAllChains:
		'O chainId desta autorização é 0: ela vale em todas as redes e, em qualquer uma delas, delega a conta ao código de {delegate}.',
	nonceAt: ' (bloco {block})',
	nonceOnChain:
		' Isso vale na rede {chain}; a autorização vale em todas as redes, e em outra rede a situação pode ser diferente.',
	nonceStanding: {
		AlreadyUsed:
			'O nonce dela é {signed}; o nonce da conta{atBlock|true:{at}|false:} é {current}: como já foi usado, ela não vai ter efeito.',
		UsableNow:
			'O nonce dela é {signed}, igual ao nonce da conta{atBlock|true:{at}|false:}: ela pode ter efeito agora, se outra pessoa a enviar.',
		UsableInOwnTransaction:
			'O nonce dela é {signed}, um a mais que o nonce da conta{at}, {current}: ela pode ter efeito numa transação que a própria conta enviar.',
		LaterNonce:
			'O nonce dela é {signed}, posterior ao nonce da conta{at}, {current}: ela só pode ter efeito depois que os nonces anteriores forem usados.',
		NotDetermined:
			'O nonce dela é {signed}; o nonce da conta não foi determinado (o signatário não é conhecido, ou o nonce não foi lido), então não se sabe se ela pode ter efeito.'
	},
	DelegationAssumed:
		'A solicitação é lida como se a conta executasse o código de {delegate} (suposição, não leitura).',
	OtherEvents:
		'{n|one:{n} log não é evento padrão de token; o que ele pode informar não é mostrado|many:{n} logs não são eventos padrão de token; o que eles podem informar não é mostrado|other:{n} logs não são eventos padrão de token; o que eles podem informar não é mostrado}.',
	RegistryUnread:
		'Não foi possível ler o registro ERC-7730 ({reason}): nada aqui é exibido segundo um descritor.',
	envOwnHeader: 'o horário, a coinbase e a aleatoriedade do bloco são os do próprio cabeçalho dele',
	envShifted:
		'o horário do bloco (+{seconds} s), a coinbase e a aleatoriedade vêm do bloco em que o estado foi lido',
	envEthereums: ' (as do Ethereum; as da rede {chain} podem ser diferentes)',
	RunEnvironment:
		'A execução não cobra gás (GASPRICE e BASEFEE leem 0); na rede, a solicitação real paga a taxa de rede; o nonce da conta do remetente não é conferido; {header}. Regras: {rules}{other}.',
	ordersNamed:
		'; nem para {n|one:o endereço que o código do delegado indica|many:os {n} endereços que o código do delegado indica|other:os {n} endereços que o código do delegado indica}',
	OrdersRefused:
		'Recusado: quando um endereço que não é a conta pede, por {tried}, que ela envie 1 wei, a conta não envia{named} (testado aqui; outras funções e outros chamadores não são testados).',
	Precompile:
		'{address} é um pré-compilado ({name}): ali roda um código nativo da rede, nada pode ser implantado ali, e o valor enviado para ele não pode ser recuperado.',
	NoCodeAt: '{role^}: {address} não tem código no bloco {block}.',
	signerIsSender: ', o remetente',
	signerNotSender:
		', que não é o remetente: ela delega a conta desse signatário, não a do remetente',
	signerForm: {
		YParity: '',
		LegacyV: ' (fornecida com o v legado = {v}, lido como paridade v − 27)',
		HighS:
			' (o s dela está na metade superior: recusada como está escrita, válida quando o s é trocado pela forma baixa)'
	},
	AuthorizationSigner: '{signer}{who}{form}.',
	AuthorizationHighS:
		'A autorização {index} é assinada com um s alto. O protocolo a recusa como está escrita (EIP-2), mas qualquer pessoa que a tenha pode trocar o s pela forma baixa, e o resultado é uma autorização válida de {signer}: a delegação ainda pode acontecer.{given|true: Nesta transação, ela vem como foi escrita, por isso é ignorada.|false:}',
	SafeSignsMessage:
		'Quando executada, esta transação faz o Safe {safe} marcar como assinada {bytes|=0:uma mensagem vazia|one:uma mensagem de {bytes} byte|many:uma mensagem de {bytes} bytes|other:uma mensagem de {bytes} bytes} (hash SafeMessage {hash}): a partir daí, a validação ERC-1271 dele aceita essa mensagem como assinatura do Safe, sem que nenhum proprietário assine de novo.{mayBeHash|true: A mensagem tem 32 bytes: pode ser o hash de qualquer coisa, então não dá para saber, por ela, o que o Safe aceita.|false:}',
	TrailingBytes:
		'{bytes|one:{bytes} byte dos dados da chamada vem|many:{bytes} bytes dos dados da chamada vêm|other:{bytes} bytes dos dados da chamada vêm} depois de todos os argumentos mostrados: o código no endereço pode lê-{bytes|one:lo|many:los|other:los}, e nada aqui mostra o que {bytes|one:ele contém|many:eles contêm|other:eles contêm}.',
	DutchAuctionAt:
		'{now} no horário do bloco {block}{dated|true: ({time})|false:}; passa de {startAmount} em {start} para {endAmount} em {end}{zero|true:, ou seja, chega a zero|false:}.',
	DutchAuction:
		'O item de contrapartida {item} cai de {startAmount} para {endAmount} entre {start} e {end}{zero|true:: se a ordem for executada perto do fim, quase nada é pago por esse item|false:}.',
	proceedsNone:
		'{@who|signer:você não recebe nada disso|observer:o remetente não recebe nada disso}',
	proceedsSome:
		'{@who|signer:você recebe pelo menos {amount}|observer:o remetente recebe pelo menos {amount}}',
	proceedsEach:
		'pelo menos {other} vai para {recipient}, {share} do que a ordem paga nesse token ({mine})',
	ProceedsMaterial: '{list^}.',
	ProceedsFee:
		'{list^}: 1% ou menos, e o resto é pago para {@who|signer:você|observer:o remetente}, então é uma taxa, não uma parte do valor recebido.',
	SignerDelegated:
		'{account} executa o código de {delegate}{atBlock|true: no bloco {block}|false:}.',
	readHash: ' ({hash})',
	readChain: ' na rede {chain}',
	ReadAtFirst:
		'Bloco {block}{h}{chain}, o anterior ao bloco da transação {tx}: o estado de onde a simulação parte (a transação é a primeira do bloco).',
	ReadAtApplied:
		'Logo antes da transação {tx} (índice {position} do bloco {next}){chain}: o estado após o bloco {block}, com as transações anteriores do bloco aplicadas.',
	ReadAtNotApplied:
		'O estado após o bloco {block}{h}{chain}, não logo antes da transação {tx} (índice {position} do bloco {next}): {indexed|true:{index|one:a transação anterior a ela nesse bloco não é aplicada|many:as {index} transações anteriores a ela nesse bloco não são aplicadas|other:as {index} transações anteriores a ela nesse bloco não são aplicadas}|false:as transações anteriores a ela nesse bloco não são aplicadas}.',
	ReadAt: 'bloco {block}{h}{chain}{latest|true:, o mais recente quando a análise começou|false:}',
	channel: {
		SaysVerified: 'diz que está verificado{said|true: ({text})|false:}',
		NotVerified: 'não verificado',
		NoAnswer: 'sem resposta válida{said|true: ({text})|false:}',
		NotForThisChain: 'não cobre esta rede',
		NotAsked: 'não consultado'
	},
	channelOf: '{channel}: {what}',
	SourcesFound: '{contract} no serviço {channel}, {language}, compilador {compiler}{today}',
	calledWhose: { implementation: 'da implementação', contract: 'do contrato' },
	channelUnnamed: 'não identificado',
	CalledReproduced: '{signature} (hash calculado aqui a partir da ABI reproduzida {whose})',
	CalledFunction:
		'{signature}, da ABI {whose}. A assinatura da função de fato gera o seletor {selector}, mas a ABI de onde ela vem é uma declaração do serviço {channel}, não reproduzida aqui.',
	DecodedReproduced:
		'decodificado aqui com a ABI do código-fonte que reproduz o código na rede (nomes desse código-fonte)',
	Decoded:
		'Decodificado aqui com a ABI fornecida pelo serviço {channel}, que não foi reproduzida aqui: os tipos e os nomes dos parâmetros são declaração desse serviço.',
	fixed: {
		'No verified sources':
			'Nenhum serviço que respondeu tem o código-fonte deste código, então não dá para ler o que ele faz.',
		'What a simulation cannot promise':
			'O estado da blockchain pode mudar antes de a solicitação ser incluída num bloco (saldos, preços, permissões de gasto, outras transações na frente), então o resultado pode ser diferente mesmo que cada número acima esteja correto para o estado simulado.',
		"Events are the tokens' own account":
			'Os eventos de token são o que os contratos dos tokens escolheram emitir, e balanceOf, symbol() e decimals() também são código deles: um contrato pode emitir ou responder qualquer coisa. As alterações de moeda nativa vêm do próprio estado simulado.',
		'Upgradeable proxy':
			'O proxy guarda o endereço do código executado (a implementação), então quem controla o proxy pode apontá-lo para outro código a qualquer momento. O que vem a seguir descreve o código atual.',
		'Delegates the account (EIP-7702)':
			'A transação traz autorizações EIP-7702: cada uma que o protocolo aplica define o código da conta do signatário como o do contrato indicado, que passa a controlar tudo o que essa conta tem. Junto de cada uma está dito se ela é aplicada.',
		'What the signed authorization does':
			'Assinada, esta tupla é uma autorização que qualquer pessoa que a tenha pode incluir numa transação EIP-7702 (tipo 4), enviada por qualquer conta: o protocolo então define o código da conta do signatário como o do delegado, e esse código controla tudo o que a conta tem, até outra autorização substituí-lo.',
		'Transaction type: not stated':
			'Sem tipo e sem campos específicos de tipo: quem decide é a carteira.',
		'Names shown for addresses':
			'Os nomes e símbolos dos tokens vêm dos próprios contratos dos tokens; os nomes ENS vêm de registros reversos, conferidos também na resolução direta. Um contrato pode se chamar do que quiser, por isso o endereço aparece ao lado de cada nome.',
		'What the items are worth':
			'Os preços não são conhecidos aqui: compare o que a ordem entrega com o que volta para o ofertante.',
		'Who the spender is':
			'Não é conferido aqui se o endereço autorizado é um contrato conhecido ou a conta de alguém.',
		'What accepts this signature':
			'Uma assinatura de mensagem é validada pelo código ou pelo serviço que a recebe; a solicitação não diz qual, então não foi determinado como ela é aceita.',
		'Where this signature is used':
			'Nada numa assinatura de mensagem a vincula a um site, contrato ou rede, a não ser o próprio texto dela; onde ela será usada não foi determinado a partir da solicitação.',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'A primeira linha tem o formato de login com Ethereum. O domínio que ela indica não foi conferido com o site que pede a assinatura, e o resto da mensagem não foi analisado.'
	}
} satisfies DetailsText;
