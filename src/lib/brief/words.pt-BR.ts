/**
 * O modo simples em português do Brasil: cada frase, legenda e condição é um modelo
 * (src/lib/locale/text/template.ts) que `variants.ts` escolhe e preenche. O seletor de perspectiva
 * (`{@who|signer:…|observer:…}`) fala com quem vai assinar ou fala de uma transação já enviada.
 *
 * Como as frases se encaixam. `variants.ts` põe umas frases desta tabela dentro de outras (ativo,
 * conta, contraparte), e nenhum valor recebe artigo ou contração do modelo:
 * - contraparte (nome, endereço, "você", "o remetente", "um endereço que…"): fica onde o português
 *   não pede artigo: depois de "que", de um verbo, de "para", de "via", como sujeito, ou num
 *   rótulo entre parênteses ("(origem: {from})");
 * - conta ("a sua conta", "o Safe 0x…", "essa conta", um endereço): traz o próprio artigo e entra
 *   como sujeito, como objeto direto ("representar {whose}", "deixa {account}"), depois de "sobre",
 *   "para", "que" ("os USDT que {owner} tem");
 * - ativo ("USDT", "tokens", "token no endereço 0x…"): sem artigo, depois de "de", de "os" plural
 *   ("todos os {symbol}") ou de um número;
 * - de quem é o ativo vem depois dele: "da sua conta", "do remetente", "que {owner} tem".
 * "Sem limite" é sempre de valor, nunca de prazo; "até" antes de uma data é o fim da validade.
 */
export const BRIEF_PT_BR = {
	w: {
		noone: 'um endereço que esta linha não informa (veja a etapa ①)',
		tokens: 'tokens',
		you: '{@who|signer:você|observer:o remetente}',
		yourAccount: '{@who|signer:a sua conta|observer:a conta do remetente}',
		balanceAt:
			'{@who|signer:{all|true:todo o saldo|false:o saldo} que {owned|true:{owner} tem|false:você tem} do token no endereço {at}|observer:{all|true:todo o saldo|false:o saldo} que {owned|true:{owner} tem|false:o remetente tem} do token no endereço {at}}',
		assets: 'ativos',
		thisAccount: '{safe|true:o Safe|false:essa conta}',
		nativeNote: 'moeda nativa: a moeda própria desta rede (nenhuma rede escolhida)',
		prose: '{text}',
		sep: ' · ',
		contains: 'O que ela contém (nada disso acontece):',
		notHappening: 'o que a solicitação tenta fazer; nesta simulação, isso não acontece',
		customError: 'erro personalizado {name}',
		near: '{hasDiff|true:{near} ({diff})|false:{near}}',
		nearDiff: '{units} {wei|true:wei|false:unidades brutas} {less|true:a menos|false:a mais}',
		callIndex: 'chamada {n}',
		verbatim: '{text} (texto do próprio Elume)',
		owned: '{asset} que {owner} tem',
		yours: '{@who|signer:{asset} da sua conta|observer:{asset} do remetente}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{digits} {hasAsset|true:unidades brutas de {asset}|false:unidades brutas}',
		unlimited: 'sem limite',
		safe: 'o Safe {address}',
		tokenPending: 'token (lendo o nome)',
		tokenAt: 'token no endereço {address}',
		tokensAt: 'token no endereço {address}',
		describedBy:
			'segundo o descritor ERC-7730 publicado por {hasOwner|true:{owner}|false:um publicador que ele não identifica}{via|true: para a implementação que este proxy executa|false:} · {attested|true:atestado|false:não atestado}',
		field: '{label}: {value}',
		unresolved: 'unidades não determinadas (valor bruto {raw})',
		undisplayed: 'argumentos que o descritor não mostra: {names}',
		notEffective: 'não tem efeito agora',
		controlAny: 'a configuração de controle',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:DELEGATECALL para {target}{named|true:, {name}|false:}|named:chamada de {name} no contrato {target}|selector:chamada para {target}, lida pelo seletor como {name}|other:chamada para {target}}',
		payment: '{amount} para {to}',
		payments: '{list}{hasMore|true:; e mais {more}|false:}',
		giveMany: '{asset} ×{n}',
		gives:
			'{list}{more|=0:|one:, e mais {more} grupo|many:, e mais {more} grupos|other:, e mais {more} grupos}',
		proceed: '{amount} para {to}{hasShare|true: ({share})|false:}',
		itemsAbove: 'os itens acima',
		aSource: 'uma fonte',
		explorerName: '{name} (nome dado por um explorador de blocos)',
		tagged: ' {tag}',
		sentence: '{x^}'
	},
	join: {
		writes: {
			sep: '; ',
			last: '{head}; e {last}'
		},
		changes: ', ',
		split: ', ',
		subjects: ', ',
		times: '; ',
		args: ', ',
		allowances: '; ',
		names: ', ',
		payments: '; ',
		gives: ', ',
		proceeds: '; ',
		lead: '; ',
		syms: ', ',
		each: ', '
	},
	allow: {
		unlimitedCapped:
			'{@who|signer:Você permite que {whom|address:o endereço {whom}|other:{whom}} gaste sem limite na prática: até {amount} {owned|true:que {owner} tem|false:da sua conta}.|observer:Esta transação permite que {whom|address:o endereço {whom}|other:{whom}} gaste sem limite na prática: até {amount} {owned|true:que {owner} tem|false:do remetente}.}',
		upToCapped:
			'{@who|signer:Você permite que {whom|address:o endereço {whom}|other:{whom}} gaste até {amount} {owned|true:que {owner} tem|false:da sua conta}.|observer:Esta transação permite que {whom|address:o endereço {whom}|other:{whom}} gaste até {amount} {owned|true:que {owner} tem|false:do remetente}.}',
		unlimitedAll:
			'{@who|signer:Você permite que {whom|address:o endereço {whom}|other:{whom}} gaste {unnamed|true:{balance}|false:todo o saldo de {asset}}, sem limite de valor.|observer:Esta transação permite que {whom|address:o endereço {whom}|other:{whom}} gaste {unnamed|true:{balance}|false:todo o saldo de {asset}}, sem limite de valor.}',
		upToAll:
			'{@who|signer:Você permite que {whom|address:o endereço {whom}|other:{whom}} gaste {unnamed|true:{balance}|false:{hasAmount|true:todo o saldo de {asset}|false:{asset}}}.|observer:Esta transação permite que {whom|address:o endereço {whom}|other:{whom}} gaste {unnamed|true:{balance}|false:{hasAmount|true:todo o saldo de {asset}|false:{asset}}}.}',
		allNote: 'valor: {amount}',
		all: '{@who|signer:Você permite que {whom|address:o endereço {whom}|other:{whom}} movimente {unnamed|true:{balance}|false:todos os {asset}}.|observer:Esta transação permite que {whom|address:o endereço {whom}|other:{whom}} movimente {unnamed|true:{balance}|false:todos os {asset}}.}',
		onceAny:
			'{@who|signer:Você permite que {whom|address:o endereço {whom}|other:{whom}} retire qualquer valor de {asset}, uma única vez.|observer:Esta transação permite que {whom|address:o endereço {whom}|other:{whom}} retire qualquer valor de {asset}, uma única vez.}',
		onceUpTo:
			'{@who|signer:Você permite que {whom|address:o endereço {whom}|other:{whom}} retire até {amount} {owned|true:que {owner} tem|false:da sua conta}, uma única vez.|observer:Esta transação permite que {whom|address:o endereço {whom}|other:{whom}} retire até {amount} {owned|true:que {owner} tem|false:do remetente}, uma única vez.}',
		once: '{@who|signer:Você permite que {whom|address:o endereço {whom}|other:{whom}} retire {asset}, uma única vez.|observer:Esta transação permite que {whom|address:o endereço {whom}|other:{whom}} retire {asset}, uma única vez.}',
		revokeNote: 'permissão de gasto definida em {amount}',
		revoke:
			'{@who|signer:Você revoga a permissão de gasto de {asset} que {whom} tem.|observer:Esta transação revoga a permissão de gasto de {asset} que {whom} tinha.}'
	},
	run: {
		unread: 'saldo do token {token} não lido',
		balances: 'saldos: {list}',
		changesInAll: '{n|one:{n} alteração|many:{n} alterações|other:{n} alterações} no total',
		changesIn: 'as alterações afetam {owner}',
		controlAny: 'muda qual código uma conta executa, ou quem a administra',
		grants:
			'{n|one:{n} permissão de gasto|many:{n} permissões de gasto|other:{n} permissões de gasto}',
		grant:
			'Permissão de gasto em vigor{hasSpender|true: para {spender}|false:}{unlimited|true:: {unnamed|true:{symbol}, sem limite de valor|false:{hasSymbol|true:{symbol}|false:tokens}, sem limite de valor}|false:{hasAmount|true:: {amount}|false:{hasSymbol|true:: {symbol}|false:}}}',
		readBack: 'permissão de gasto lida depois da execução: {amount}',
		revocations: '{n|one:{n} revogação|many:{n} revogações|other:{n} revogações} no total',
		revoked:
			'Permissão de gasto revogada: {hasSpender|true:{spender}|false:o endereço autorizado} não pode mais gastar {hasSymbol|true:{symbol}|false:o token}',
		nonce:
			'nonce da autorização {n}: {used|yes:já usado (esta assinatura não pode ser usada)|no:ainda não usado|other:não foi determinado se já foi usado}'
	},
	order: {
		toYou: '{@who|signer:{n} para você|observer:{n} para o remetente}',
		toOthers: '{n} para outros endereços',
		pays: 'quem executar a ordem paga {n|=0:nenhum item|one:{n} item|many:{n} itens|other:{n} itens}{hasSplit|true:: {split}|false:}',
		paysSplit: 'quem executar a ordem paga: {split}'
	},
	limits: {
		inlineReason: 40
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:{owner^} envia|false:Você envia} {what} para {to}.|observer:{owned|true:{owner^} envia|false:Esta transação envia} {what} para {to}.}',
		ReceiveAsset:
			'{@who|signer:Você recebe {what}{hasFrom|true: (origem: {from})|false:}.|observer:Com esta transação, o remetente recebe {what}{hasFrom|true: (origem: {from})|false:}.}',
		SwapOther: 'outro token',
		SwapVia: 'via {via}',
		Swap: '{@who|signer:Você troca {give} por {get}.|observer:Esta transação troca {give} por {get}.}',
		Order:
			'{@who|signer:Você cria uma ordem: vender {give}{hasGet|true:, receber {get}|false:}.|observer:Esta transação cria uma ordem: vender {give}{hasGet|true:, receber {get}|false:}.}',
		OrderManyItemsFrom:
			'{items|one:{items} item|many:{items} itens|other:{items} itens} de {kinds|one:{kinds} coleção|many:{kinds} coleções|other:{kinds} coleções}',
		OrderManyItems: '{items|one:{items} item|many:{items} itens|other:{items} itens}',
		OrderManyAmong: 'entre eles, {asset}',
		OrderMany:
			'{@who|signer:Você cria uma ordem: vender {what} de uma vez{hasGet|true:, recebendo {get} no total|false:}.|observer:Esta transação cria uma ordem: vender {what} de uma vez{hasGet|true:, recebendo {get} no total|false:}.}',
		HandControl:
			'{@who|signer:Você entrega o controle {hasWhose|true:sobre {whose}|false:da conta} para {to}.|observer:Esta transação entrega o controle {hasWhose|true:sobre {whose}|false:da conta} para {to}.}',
		NameDelegate:
			'{@who|signer:Você permite que {controller} represente {hasWhose|true:{whose}|false:você} {hasScope|true:no contrato {scope}|false:em um contrato}{hasAmount|true:, até o limite de {amount}|false:}.|observer:Esta transação permite que {controller} represente {hasWhose|true:{whose}|false:o remetente} {hasScope|true:no contrato {scope}|false:em um contrato}{hasAmount|true:, até o limite de {amount}|false:}.}',
		DelegateAccountThis: 'esta conta',
		DelegateAccount:
			'{@who|signer:Você entrega o controle sobre {whose} ao código no endereço {delegate}{hasN|true: (em {n|one:{n} autorização|many:{n} autorizações|other:{n} autorizações})|false:}{hasBefore|true:, que substitui o código atual (endereço {before})|false:}.|observer:Esta transação entrega o controle sobre {whose} ao código no endereço {delegate}{hasN|true: (em {n|one:{n} autorização|many:{n} autorizações|other:{n} autorizações})|false:}{hasBefore|true:, que substitui o código usado até então (endereço {before})|false:}.}',
		AuthorizeTransfer:
			'{@who|signer:Você assina uma autorização de transferência{hasGive|true: de {give}|false:}{hasOwner|true: (origem: {owner})|false:} para {to}, de uso único{ends|true:, válida só antes de {until}|false:, sem data de expiração}{hasBy|true:, que só {by} pode enviar à rede|false:} (EIP-3009).|observer:O signatário assina uma autorização de transferência{hasGive|true: de {give}|false:}{hasOwner|true: (origem: {owner})|false:} para {to}, de uso único{ends|true:, válida só antes de {until}|false:, sem data de expiração}{hasBy|true:, que só {by} pode enviar à rede|false:} (EIP-3009).}',
		CancelAuthorization:
			'{@who|signer:Você assina o cancelamento de uma autorização de transferência ainda não usada (EIP-3009): depois de cancelada, ela não pode mais ser usada.|observer:O signatário assina o cancelamento de uma autorização de transferência ainda não usada (EIP-3009): depois de cancelada, ela não pode mais ser usada.}',
		SignForContract:
			'Esta é uma assinatura para {hasVerifier|true:{verifier}|false:um contrato}{hasType|true: (tipo: {type})|false:}; o que esse contrato faz com a assinatura depois de recebê-la não é lido aqui.',
		ApproveSafeMessage:
			'{named|true:O Safe {safe}|false:O Safe} vai tratar esta mensagem {hasType|true:{type} |false:}como assinada{hasThreshold|true: (quórum: {threshold}{hasOwners|true: de {owners|one:{owners} proprietário|many:{owners} proprietários|other:{owners} proprietários}|false:})|false:}.',
		DescribedMessageUnread:
			'{@who|signer:Você assina uma mensagem{hasType|true: {type}|false:}{hasVerifier|true: para {verifier}|false:}; o Elume não sabe dizer quem a aceita nem o que acontece depois.|observer:O signatário assina uma mensagem{hasType|true: {type}|false:}{hasVerifier|true: para {verifier}|false:}; o Elume não sabe dizer quem a aceita nem o que acontece depois.}',
		PrimaryTypeNote: 'tipo principal {type}',
		DescribedMessage:
			'O descritor lê esta assinatura como “{title}”{hasVerifier|true:, para {verifier}|false:}.',
		ValueWord: 'valor',
		ValueToPrecompile:
			'{@who|signer:Você envia {what} para o pré-compilado {precompile}: nesse endereço roda um código nativo da rede, nada pode ser implantado nele, e o que for enviado para ele não pode ser recuperado.|observer:Esta transação envia {what} para o pré-compilado {precompile}: nesse endereço roda um código nativo da rede, nada pode ser implantado nele, e o que for enviado para ele não pode ser recuperado.}',
		Precompile:
			'A contraparte é o pré-compilado {precompile}: nesse endereço roda um código nativo da rede, nada pode ser implantado nele, e o valor enviado para ele não pode ser recuperado.',
		RunCodeAsWithNote: '',
		RunCodeAs:
			'{@who|signer:Você permite que o código no endereço {code} seja executado como se fosse {hasWhose|true:{whose}|false:a sua conta}{hasGive|true:, com {give}|false:}.|observer:Esta transação permite que o código no endereço {code} seja executado como se fosse {hasWhose|true:{whose}|false:a conta do remetente}{hasGive|true:, com {give}|false:}.}',
		CallAs:
			'{@who|signer:{hasWhose|true:Você faz {whose} chamar|false:Você chama} {to}{hasGive|true:, enviando {give}|false:}.|observer:{hasWhose|true:Esta transação faz {whose} chamar|false:Esta transação chama} {to}{hasGive|true:, enviando {give}|false:}.}',
		CallUnknown:
			'{@who|signer:Você chama {to}; o Elume não conseguiu identificar o que isso faz.|observer:Esta transação chama {to}; o Elume não conseguiu identificar o que isso faz.}',
		CallFunction:
			'{@who|signer:{hasFn|true:Você chama a função {fn} no contrato {to}.|false:Você chama {to}.}|observer:{hasFn|true:Esta transação chama a função {fn} no contrato {to}.|false:Esta transação chama {to}.}}',
		Deploy:
			'{@who|signer:Você implanta um novo contrato{hasTarget|true:: {target}|false:}.|observer:Esta transação implanta um novo contrato{hasTarget|true:: {target}|false:}.}',
		SignInSite: 'um site',
		SignIn:
			'{@who|signer:{hasHost|true:Você faz login em {site}, mas a URI da mensagem é de {host}: a sessão é de {host}.|false:Você faz login em {site}.}|observer:{hasHost|true:O signatário faz login em {site}, mas a URI da mensagem é de {host}: a sessão é de {host}.|false:O signatário faz login em {site}.}}',
		SignMessageNote: 'quem aceita esta assinatura, e o que faz com ela, o Elume não sabe dizer',
		SignMessage:
			'{@who|signer:Você assina uma mensagem{hasVerifier|true: para {verifier}|false:}.|observer:O signatário assina uma mensagem{hasVerifier|true: para {verifier}|false:}.}',
		SignRawHashNote:
			'pode ser o hash de uma transação ou de uma transação do Safe: assiná-lo pode aprovar essa transação',
		SignRawHash:
			'{@who|signer:Você assina 32 bytes de dados brutos.|observer:O signatário assina 32 bytes de dados brutos.}',
		Hook: 'Quando a ordem for executada, uma chamada para {target} também será executada.',
		NothingMoves:
			'{@who|signer:Nenhum ativo deixa {hasAccount|true:{account}|false:a sua carteira}.|observer:Nenhum ativo deixa {hasAccount|true:{account}|false:a carteira do remetente}.}',
		RevertsCall: 'a chamada {n} falha',
		Reverts:
			'Na simulação com o estado atual da blockchain, esta transação falha{short|true:: {why}|false:}.',
		Refused: 'No estado atual da blockchain, o EntryPoint recusa esta operação.',
		SkippedAuthorization:
			'A rede ignora esta autorização{hasBy|true: (signatário: {by})|false:}: ela não tem efeito{hasReason|true: ({reason})|false:}.',
		ExpiredNote: 'expirou em {time}',
		Expired: 'Esta assinatura expirou e não pode ser usada.',
		DomainMismatch:
			'Este token não vai aceitar esta assinatura: o separador de domínio dele não é o que foi assinado.',
		NonceUsed:
			'O nonce desta assinatura já foi usado: no estado atual da blockchain, a assinatura não pode ser usada.',
		NotYetEffective: 'Esta assinatura ainda não tem efeito{hasReason|true:: {reason}|false:}.',
		CanMoveOnlyAsNote: 'limite de gastos: {amount}',
		CanMoveOnlyAs:
			'{@who|signer:{spender^} {hasRole|true:{role}|false:não movimenta, por conta própria, os ativos da sua conta}.|observer:{spender^} {hasRole|true:{role}|false:não movimenta, por conta própria, os ativos do remetente}.}',
		CanTakeAllUntilRevokedAt:
			'{spender^} pode retirar {balance} a qualquer momento{sig|true:: revogar a permissão não cancela esta assinatura antes de ela ser usada; ela só deixa de valer quando expira ou quando o nonce dela é usado|false:, até a permissão ser revogada}.',
		CanTakeAllUntilRevoked:
			'{@who|signer:{spender^} pode retirar todos os {symbol} {owned|true:que {owner} tem|false:da sua conta} a qualquer momento{sig|true:: revogar a permissão não cancela esta assinatura antes de ela ser usada; ela só deixa de valer quando expira ou quando o nonce dela é usado|false:, até a permissão ser revogada}.|observer:{spender^} pode retirar todos os {symbol} {owned|true:que {owner} tem|false:do remetente} a qualquer momento{sig|true:: revogar a permissão não cancela esta assinatura antes de ela ser usada; ela só deixa de valer quando expira ou quando o nonce dela é usado|false:, até a permissão ser revogada}.}',
		CanTakeUpToUntil:
			'{@who|signer:{spender^} pode retirar até {what} {owned|true:que {owner} tem|false:da sua conta} enquanto a permissão estiver em vigor.|observer:{spender^} pode retirar até {what} {owned|true:que {owner} tem|false:do remetente} enquanto a permissão estiver em vigor.}',
		RevokedCannotMoveAt: 'Depois da revogação, {whom} não pode mais movimentar {balance}.',
		RevokedCannotMove:
			'{@who|signer:Depois da revogação, {whom} não pode mais movimentar os {symbol} {owned|true:que {owner} tem|false:da sua conta}.|observer:Depois da revogação, {whom} não pode mais movimentar os {symbol} {owned|true:que {owner} tem|false:do remetente}.}',
		CounterpartyUnnamed:
			'O Elume não conhece {subject}: nenhuma das fontes consultadas dá nome a esse endereço.',
		NoCodeNowMany:
			'{n|one:{n} endereço não tem|many:{n} endereços não têm|other:{n} endereços não têm} código de contrato neste bloco; ainda é possível implantar código neles depois, e o Elume não tem como saber qual será.',
		NoCodeNow:
			'{subject^} não tem código de contrato neste bloco; ainda é possível implantar código ali depois, e o Elume não tem como saber qual será.',
		FirstSeenAt: 'visto pela primeira vez em {time}',
		BlockReadAt: 'este bloco: {time}',
		NewUnlistedSeen:
			'A contraparte, {subject}, não está em nenhuma das listas consultadas; foi vista pela primeira vez {blocks|=0:neste mesmo bloco|one:{blocks} bloco antes deste|many:{blocks} blocos antes deste|other:{blocks} blocos antes deste}{hasAbout|true: (cerca de {about})|false:}, e a criação dela não foi encontrada.',
		NewUnlisted:
			'A contraparte, {subject}, foi implantada {age|unknown:pouco antes deste bloco|zero:menos de um dia antes deste bloco|other:{days|one:{days} dia|many:{days} dias|other:{days} dias} antes deste bloco} e não está em nenhuma das listas consultadas.',
		DelegatedAccountOther: 'outro endereço',
		DelegatedAccount: '{subject^} é uma conta delegada: ela executa o código que está em {to}.'
	},
	role: {
		'Amount.Give': 'entrega: {v}',
		'Amount.Get': 'recebe: {v}',
		'Amount.Permitted': 'limite de gastos: {v}',
		'Amount.Min': 'pelo menos {v} (valor mínimo a receber, segundo o argumento do contrato)',
		'Amount.Max': 'pagamento de no máximo {v}',
		'Amount.Quoted': 'cotação: {v}',
		'Amount.Total': '{v} no total',
		'Asset.Give': 'entrega: {v}',
		'Asset.Get': 'recebe: {v}',
		'Asset.Permitted': 'token: {v}',
		'Party.Spender': 'autorizado: {v}',
		'Party.Recipient': 'destinatário: {v}',
		'Party.Sender': 'remetente: {v}',
		'Party.Operator': 'operador: {v}',
		'Party.Delegate': 'delegado: {v}',
		'Party.Controller': 'passa a ter o controle: {v}',
		'Party.Target': 'chamada para {v}',
		'Party.Via': 'via {v}',
		'Party.Verifier': 'verificador: {v}',
		'Party.Site': 'site: {v}',
		'Party.Scope': 'no contrato {v}',
		'Party.Subject': 'sobre {v}',
		'Party.PreviousDelegate': 'substituindo o delegado atual, {v}',
		'Account.Owner': 'conta: {v}',
		'Account.Signer': 'signatário: {v}',
		'Time.Expires': 'expira em {v}',
		'Time.UsableUntil': 'assinatura válida até {v}',
		'Time.ReadAt': 'lido em {v}',
		'Time.FirstSeen': 'visto pela primeira vez em {v}',
		'Time.BlockRead': 'este bloco: {v}',
		'Count.Members': '{v} no total',
		'Count.Items': '{v|one:{v} item|many:{v} itens|other:{v} itens}',
		'Count.Collections': '{v|one:{v} coleção|many:{v} coleções|other:{v} coleções}',
		'Text.Reason': 'motivo: {v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': 'delegada para {v}',
		'Text.EventAmount': 'o evento registra {v}',
		'Count.CallIndex': 'chamada {v}',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: 'argumentos: {v}',
		NotRun: 'não simulada: {v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args':
			'{v|=0:nenhum argumento|one:{v} argumento|many:{v} argumentos|other:{v} argumentos}',
		'Count.Changes':
			'{v|=0:nenhuma alteração|one:{v} alteração|many:{v} alterações|other:{v} alterações}',
		'Count.CodeRead': 'código lido de {v|one:{v} contrato|many:{v} contratos|other:{v} contratos}',
		'Count.Calls': '{v|=0:nenhuma chamada|one:{v} chamada|many:{v} chamadas|other:{v} chamadas}',
		'Count.Statements':
			'{v|=0:nenhuma afirmação|one:{v} afirmação|many:{v} afirmações|other:{v} afirmações}',
		'Count.Descriptors':
			'{v|=0:nenhum descritor ERC-7730|one:{v} descritor ERC-7730|many:{v} descritores ERC-7730|other:{v} descritores ERC-7730}',
		'Count.Generic':
			'{v|=0:nenhuma ressalva que vale para qualquer execução|one:{v} ressalva que vale para qualquer execução|many:{v} ressalvas que valem para qualquer execução|other:{v} ressalvas que valem para qualquer execução}',
		'Count.Others':
			'{v|one:{v} outra ação|many:{v} outras ações|other:{v} outras ações}, nas etapas abaixo',
		Proceeds: 'valor recebido: {v}',
		'Text.Function': 'função {v}',
		'Text.Change': 'alteração {v}',
		'Text.Selector': 'seletor {v}',
		Abi: '{v}',
		'Count.TokenClaims':
			'{v|one:{v} descrição feita pelo próprio token|many:{v} descrições feitas pelos próprios tokens|other:{v} descrições feitas pelos próprios tokens}',
		'Count.Consideration':
			'{v|one:{v} item pedido como pagamento|many:{v} itens pedidos como pagamento|other:{v} itens pedidos como pagamento}',
		'Count.ConsiderationToOfferer':
			'{@who|signer:{v} deles para você|observer:{v} deles para o remetente}',
		'Count.ConsiderationToOthers': '{v} deles para outros endereços',
		'Count.FirstSeenBlocks':
			'visto pela primeira vez {v|=0:neste mesmo bloco|one:{v} bloco antes|many:{v} blocos antes|other:{v} blocos antes}; criação não encontrada',
		'Text.PrimaryType': 'tipo principal {v}',
		InnerCall: 'transação do Safe: {v}',
		SafeVersion: '{v}',
		Balance: 'alteração de saldo: {v}',
		BalanceUnread: 'não foi possível ler o saldo de {v}',
		'Count.AgeDays':
			'implantado {v|=0:menos de um dia|one:{v} dia|many:{v} dias|other:{v} dias} antes deste bloco',
		Payments: 'pagamentos: {v}',
		Gives: 'entrega: {v}',
		Control: 'controle sobre {v}',
		ControlWrite: '{v}',
		Allowances: 'cada um: {v}',
		Described: 'segundo o descritor: {v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: '{v} não tem código neste bloco',
		CurrentNonce: 'o Safe está no nonce {v}',
		AuthorizationNonce: 'nonce da autorização {v}',
		'Party.Caller': 'só {v} pode enviá-la',
		'Time.UsableFrom': 'pode ser usada a partir de {v}',
		'Count.Contracts': '{v|one:{v} contrato|many:{v} contratos|other:{v} contratos}',
		Precompile: 'pré-compilado {v}',
		'Text.UriHost': 'a URI dela está em {v}',
		'Count.Threshold':
			'{v|one:{v} assinatura necessária|many:{v} assinaturas necessárias|other:{v} assinaturas necessárias}',
		'Count.Owners': '{v|one:{v} proprietário|many:{v} proprietários|other:{v} proprietários}',
		'Count.Specific':
			'{v|=0:nenhuma incerteza específica desta solicitação|one:{v} incerteza específica desta solicitação|many:{v} incertezas específicas desta solicitação|other:{v} incertezas específicas desta solicitação}',
		'Count.Cited':
			'{v|=0:nenhuma delas citada no resumo|one:{v} delas citada no resumo|many:{v} delas citadas no resumo|other:{v} delas citadas no resumo}'
	},
	notRun: {
		NoNetwork: 'nenhuma rede escolhida',
		Pending: 'ainda em execução',
		Failed: 'não foi possível executá-la (uma leitura falhou ou uma verificação foi interrompida)',
		NotRunnable: 'esta não é uma chamada que possa ser executada',
		Inconclusive: 'não foi possível estabelecer o resultado'
	},
	namedBy: {
		ElumeTable: 'função e argumentos lidos com a tabela do Elume',
		SignatureDatabase: 'nome da função deduzido de um banco público de assinaturas de função',
		ChannelAbi: 'função e argumentos lidos com a ABI que uma fonte fornece',
		ReproducedAbi: 'função e argumentos lidos com o código-fonte reproduzido aqui',
		ListedCode: 'função e argumentos lidos com um contrato que o Elume lista'
	},
	validation: {
		InsufficientFunds: 'o remetente não tem como pagar por ela',
		Nonce: 'o nonce dela não bate',
		GasLimit: 'o limite de gás dela é baixo demais',
		Other: 'a rede a recusa antes de executá-la'
	},
	skip: {
		BadSignature: 'a assinatura dela não corresponde a nenhuma chave',
		WrongNonce: 'o nonce dela não bate',
		WrongChain: 'a rede dela não bate',
		NonceOrCode: 'o nonce dela não bate, ou a conta que assina já tem outro código',
		NotDetermined: 'o motivo não foi determinado',
		Other: 'veja o motivo no modo Pro'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:você ainda não aprovou o Permit2 para este token|observer:o remetente ainda não aprovou o Permit2 para este token}',
		NoApprovalToConduit:
			'o que é vendido ainda não está aprovado para o Seaport (ou o conduit dele)',
		NotOwner: 'o endereço que assina não é o proprietário destes itens',
		EarlierNonce: 'uma assinatura com um nonce anterior ainda não foi usada'
	},
	outcome: {
		NonceUsed: 'o nonce dela já foi usado',
		Expired: 'a assinatura expirou',
		Skipped: 'a autorização é ignorada',
		DomainMismatch: 'o separador de domínio dela não é o que foi assinado',
		NotYetEffective: 'ela ainda não tem efeito',
		Refused: 'o EntryPoint a recusa',
		Reverts: 'ela falha'
	},
	control: {
		Implementation: 'o código que ele executa',
		Owner: 'a propriedade',
		Owners: 'os proprietários',
		Threshold: 'o quórum de assinaturas',
		Module: 'os módulos',
		Guard: 'o guard',
		FallbackHandler: 'o fallback handler',
		Delegate: 'os direitos de um delegado',
		Admin: 'os direitos de administrador',
		Role: 'um papel',
		Assets: 'os ativos',
		Settings: 'as configurações'
	},
	controlSlot: {
		SafeImplementation: 'a implementação',
		Eip1967Implementation: 'a implementação',
		Eip1967Admin: 'o administrador',
		Eip1967Beacon: 'o beacon'
	},
	controlEvent: {
		OwnershipTransferred: 'a propriedade',
		OwnershipTransferStarted: 'o proprietário pendente',
		AdminChanged: 'o administrador',
		Upgraded: 'a implementação',
		BeaconUpgraded: 'o beacon',
		RoleGranted: 'o papel',
		RoleRevoked: 'o papel',
		AddedOwner: 'os proprietários',
		RemovedOwner: 'os proprietários',
		ChangedThreshold: 'o quórum',
		ChangedMasterCopy: 'a implementação',
		EnabledModule: 'os módulos',
		DisabledModule: 'os módulos',
		ChangedGuard: 'o guard',
		ChangedFallbackHandler: 'o fallback handler'
	},
	condition: {
		InThisSimulation: 'nesta simulação',
		NotOnThisState: 'não acontece no estado atual da blockchain',
		IfUnitIsReceivedToken:
			'o mínimo é lido nas unidades do token recebido: isso só vale se o parâmetro do contrato estiver nessas unidades',
		AssetsBelongTo:
			'{@who|signer:o proprietário destes ativos é {hasAccount|true:{account}|false:outra conta}, não você|observer:o proprietário destes ativos é {hasAccount|true:{account}|false:outra conta}, não o remetente}',
		OnlyOnceExecuted:
			'assinar não muda nada por si só; só tem efeito depois que a conta{hasKind|true: {kind}|false:} a executar',
		AsOfBlock: 'no bloco {block}',
		NoCodeAtThisBlock: 'ainda é possível implantar código ali depois',
		RawUnits: 'unidades brutas: as casas decimais do token não são aplicadas',
		PerElumeList:
			'nome e casas decimais da lista de tokens do Elume; o próprio token ainda não foi lido',
		OnlyWithZoneApproval:
			'só o ofertante, ou alguém que {hasZone|true:{zone}|false:a zona} aprove, pode executá-la',
		NotStatedWhetherSent: 'o objeto colado não diz se ela é enviada ou só assinada',
		UsableUntil: '{never|true:a assinatura nunca expira|false:assinatura válida até {time}}',
		AmountsDiffer: 'o que sai é um pouco diferente do valor pedido',
		OnlyIfItBecomesEffective:
			'só quando a assinatura passar a ter efeito{hasReason|true: (agora: {reason})|false:}',
		AcceptsAnyAmount:
			'o mínimo que ela aceita receber é zero: qualquer valor serve, inclusive nada',
		FeesAside: 'sem contar as taxas',
		PerChannelAbi: 'lido com a ABI que {hasChannel|true:{channel}|false:uma fonte} fornece',
		PerChainDirectory: 'o nome e a moeda da rede são o que diz um diretório de redes',
		DelegationStays:
			'a chamada falha, mas a delegação tem efeito mesmo assim: a partir daí, a conta executa o código {hasDelegate|true:do endereço {delegate}|false:do delegado}',
		AlreadyExpired:
			'esta permissão de gasto já expirou{hasAt|true: ({at})|false:}: não pode ser usada',
		AmountIsWholeBalance:
			'{@who|signer:é o saldo inteiro {you|true:da sua conta|false:de quem paga} naquele momento{hasBlock|true: (bloco {block})|false:}|observer:é o saldo inteiro {you|true:do remetente|false:de quem paga} naquele momento{hasBlock|true: (bloco {block})|false:}}',
		PerTokenEvent:
			'segundo o evento do próprio token{hasToken|true: {token}|false:}, não uma leitura do estado dele',
		SignInNoExpiration:
			'a mensagem não indica horário de expiração: a sessão não tem um fim indicado',
		SignInDomainNotChecked:
			'o site que ela indica é só o que a mensagem diz: só a carteira vê qual site está pedindo',
		SignInAccountNotSigner:
			'{@who|signer:a mensagem indica {account} como a conta que faz login, não você|observer:a mensagem indica {account} como a conta que faz login, não o remetente}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:O Permit2 é um contrato de aprovação que muitos apps compartilham: ele só movimenta os {asset} da sua conta para um app dentro do limite de uma permissão de gasto ou de um permit assinado que você deu a esse app, inclusive os que você deu antes.|observer:O Permit2 é um contrato de aprovação que muitos apps compartilham: ele só movimenta os {asset} do remetente para um app dentro do limite de uma permissão de gasto ou de um permit assinado que o remetente deu a esse app, inclusive os que ele deu antes.}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:O Universal Router é o roteador de trocas da Uniswap: ele só pode gastar os seus tokens dentro de uma troca que você enviar, e só o que essa troca pedir.|observer:O Universal Router é o roteador de trocas da Uniswap: ele só pode gastar os tokens do remetente dentro de uma troca que o remetente enviar, e só o que essa troca pedir.}',
		MultiSendCallOnlyCallsOnly:
			'O MultiSendCallOnly é a ferramenta de lote do Safe: ele só faz estas chamadas, em ordem, e não executa nenhum outro código como o Safe.',
		CowRelayerOnlyForSettlement:
			'{@who|signer:Este é o vault relayer do CoW Protocol: ele só movimenta os {asset} da sua conta quando o CoW liquida uma ordem que você assinou.|observer:Este é o vault relayer do CoW Protocol: ele só movimenta os {asset} do remetente quando o CoW liquida uma ordem que o remetente assinou.}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:não retira os {asset} da sua conta por si só: só os movimenta para um app que você também aprove dentro do Permit2 (uma permissão de gasto ou um permit assinado), e até o que você aprovar ali|observer:não retira os {asset} do remetente por si só: só os movimenta para um app que o remetente também aprove dentro do Permit2 (uma permissão de gasto ou um permit assinado), e até o que o remetente aprovar ali}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:só pode gastar os seus tokens dentro de uma troca que você enviar, e só o que essa troca pedir|observer:só pode gastar os tokens do remetente dentro de uma troca que o remetente enviar, e só o que essa troca pedir}',
		MultiSendCallOnlyCallsOnly:
			'só faz estas chamadas, em ordem, e não executa nenhum outro código como o Safe',
		CowRelayerOnlyForSettlement:
			'{@who|signer:só movimenta os {asset} da sua conta quando o CoW liquida uma ordem que você assinou|observer:só movimenta os {asset} do remetente quando o CoW liquida uma ordem que o remetente assinou}'
	},
	revertKind: {
		ErrorString: 'o motivo dado pelo contrato: {t}',
		CustomError: 'o contrato reverte com o erro personalizado {t}',
		Panic: 'o contrato dispara um panic ({t})',
		Halt: 'a execução é interrompida ({t})',
		NoData: 'o contrato reverte sem informar o motivo',
		Validation: '{t}',
		Other: '{t}'
	},
	codeRead: {
		Verified: 'código conferido: igual ao que este protocolo publicou',
		Rpc: 'código lido da blockchain',
		Claim: 'código segundo o que um terceiro declara'
	},
	known: {
		matches: 'A contraparte é {name} · código igual ao publicado',
		differs:
			'O Elume lista este endereço como {name}, mas o código lido aqui é diferente do que está registrado.',
		notRead:
			'A contraparte é {name}, segundo a lista do Elume · o código não foi conferido desta vez',
		noHash:
			'A contraparte é {name}, segundo a lista do Elume · não há código registrado para comparar',
		source:
			'A contraparte se chama {name} · nome tirado do código-fonte dela ({reproduced|true:reproduzido aqui|false:segundo o Sourcify})',
		onList:
			'A contraparte é {name} · nome dado {lists|=0:por uma lista|one:pela lista {names}|many:pelas listas {names}|other:pelas listas {names}}, declaração de {hasPubs|true:{pubs}|false:quem publicou a lista}'
	},
	tag: {
		Listed: '{matches|true:[protocolo listado]|false:[listado, código diferente]}',
		NamedBySource: '[nome tirado do código-fonte]',
		OnList: '[nome dado por uma lista]',
		Unnamed: '[desconhecido para o Elume]'
	},
	tagNote: {
		Listed:
			'{matches|true:contraparte: um protocolo que o Elume lista|false:contraparte: listada, mas o código é diferente}',
		NamedBySource: 'contraparte: nome tirado do código-fonte',
		OnList:
			'contraparte: nome dado por {hasLists|true:{lists}|false:uma lista} (declaração de quem publicou a lista)',
		Unnamed: 'contraparte: um endereço que o Elume não conhece'
	},
	namedByChannel: 'função e argumentos lidos com a ABI que {channel} fornece',
	source:
		'{standing|Reproduced:código-fonte obtido via {channel}, reproduzido aqui|ChannelSays:código-fonte obtido via {channel}|NotFound:nenhum código-fonte encontrado|other:código-fonte não conferido}',
	allowance: {
		token: '{unnamed|true:token no endereço {at}|false:{symbol}}',
		expired: 'expirou ({time})',
		never: 'nunca expira',
		until: 'até {time}'
	},
	compared: {
		same: 'Inferência: a execução entregou {received}; se {argument} estiver nas unidades desse token, o mínimo pedido é {least}{scaled|true: (o valor {rawLeast} em {argument} é o mesmo número, contado nas menores unidades do token)|false:}{hasShort|true:, ou seja, faltariam {short}|false:}',
		other:
			'a execução recebeu {received}: {hasShort|true:{short} abaixo do mínimo de {least}|false:menos que o mínimo de {least}} que a solicitação pede{scaled|true: (o valor {rawLeast} em {argument} é o mesmo número, contado nas menores unidades do token)|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:pelo evento que o contrato emitiu: |false:}',
		of: '{@who|signer:{yours|true:na sua conta|false:para {account}}, {slot}|observer:{yours|true:na conta do remetente|false:para {account}}, {slot}}',
		add: '{lead}{hasV|true:{account} passa a ter {v} entre {slot}|false:{of} ganham um membro}',
		remove: '{lead}{hasV|true:{account} deixa de ter {v} entre {slot}|false:{of} perdem um membro}',
		transfer:
			'{lead}{of} {state|both:passa de {before} para {after}|after:passa para {after}|before:deixa de ser de {before}|other:muda de mãos}',
		grant: '{lead}{account} concede {role}{hasV|true: para {v}|false:}',
		revoke: '{lead}{account} revoga {role}{hasV|true: de {v}|false:}',
		change:
			'{lead}{of} {state|both:muda de {before} para {after}|after:passa a ser {after}|before:deixa de ser {before}|other:muda}',
		role: '{hasRole|true:o papel {role}|false:um papel}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:um descritor ERC-7730 atestado descreve a chamada|false:um descritor ERC-7730 do registro, não atestado, descreve a chamada}',
		descriptorTemplate: 'o modelo ERC-20 lê a chamada pelo seletor',
		descriptorListedToken: 'uma lista de tokens identifica o token, e o modelo ERC-20 lê a chamada',
		descriptorNone: 'não há descritor ERC-7730 registrado para ele',
		descriptorNotRead: 'nenhum descritor ERC-7730 foi lido',
		descriptor: 'um descritor ERC-7730',
		sourceReproduced: 'o código-fonte dele, obtido via {channel}, é reproduzido aqui',
		sourceChannel: '{channel} fornece o código-fonte dele',
		sourceNotFound: 'não há código-fonte publicado para ele',
		sourceNotChecked: 'o código-fonte dele não foi conferido',
		source: 'o código-fonte dele',
		name: {
			ContractName: 'o código-fonte dele o chama de {name}',
			SelfDeclared: 'ele se chama {name}',
			Ens: 'o nome ENS dele é {name}',
			KnownProtocol: 'o nome dele é {name}',
			ExplorerName:
				'um explorador de blocos o chama de {name} (declaração do explorador, não conferida)'
		},
		nameOther: 'o nome dele é {name}',
		listsBlocked:
			'{n|one:a lista {names} (lista de bloqueio) o inclui|many:as listas {names} (listas de bloqueio) o incluem|other:as listas {names} (listas de bloqueio) o incluem}',
		listsOn:
			'{n|one:a lista {names} o identifica|many:as listas {names} o identificam|other:as listas {names} o identificam}',
		coverage: {
			OnNoList: 'nenhuma lista o identifica',
			NotOnLoadedLists: 'as listas carregadas não o identificam',
			NoListEnabled: 'nenhuma lista está ativada',
			Listed: 'uma lista o identifica'
		},
		coverageOther: 'uma lista o identifica',
		tokensNameThemselves:
			'{n|one:o nome de um token vem só do próprio token|many:os nomes de {n} tokens vêm só dos próprios tokens|other:os nomes de {n} tokens vêm só dos próprios tokens}',
		explorerProfiles:
			'um explorador de blocos tem o perfil de {n|one:um endereço|many:{n} endereços|other:{n} endereços}',
		claims:
			'{n|one:uma declaração de terceiro|many:{n} declarações de terceiros|other:{n} declarações de terceiros}',
		other: 'terceiros fazem declarações sobre ele',
		namedReproduced:
			'o código-fonte dele, obtido via {channel} e reproduzido aqui, o chama de {name}',
		namedChannel: '{channel} fornece o código-fonte dele, que o chama de {name}',
		namedOther: '{clause}; o código-fonte dele o chama de {name}'
	},
	inference: {
		which: '{hasCall|true:a chamada {call}|false:a chamada}',
		callNamed: {
			ElumeTable: '{which} é lida como {name}, com a tabela de funções do Elume',
			SignatureDatabase:
				'{which} é tomada como {name}, uma suposição tirada de um banco público de assinaturas de função',
			ChannelAbi: '{which} é lida como {name}, com a ABI que {channel} fornece',
			ReproducedAbi: '{which} é lida como {name}, com o código-fonte reproduzido aqui',
			ListedCode: '{which} é lida como {name}, com a ABI de um contrato que o Elume lista'
		},
		callNamedOther: '{which} é lida como {name}',
		aChannel: 'um serviço de código-fonte',
		selectorUnderDelegatecall:
			'o seletor é o mesmo de {signature}; o código executado de fato é o do endereço de destino',
		readFromSelector: 'o que a chamada faz é lido pelo seletor de 4 bytes dela',
		requestKind: 'o tipo da solicitação é lido pelos campos dela',
		runReading: 'os eventos e as alterações da execução são lidos por regras práticas',
		other: '{n|one:{n} outra inferência|many:{n} outras inferências|other:{n} outras inferências}',
		own: 'a leitura que o próprio Elume faz da solicitação'
	},
	head: {
		CallsFunction: '{hasFn|true:Chama {fn}{hasTo|true: em {to}|false:}|false:Chama {to}}',
		CallsUnnamed:
			'Chama uma função sem nome{hasSel|true: {sel}|false:}{hasTo|true: em {to}|false:}',
		SendsValue: 'Envia a moeda nativa para {to}',
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:Você assina uma mensagem estruturada{hasType|true: {type}|false:}{hasVerifier|true: para {verifier}|false:}{hasInner|true:; transação do Safe: {inner}|false:}|observer:O signatário assina uma mensagem estruturada{hasType|true: {type}|false:}{hasVerifier|true: para {verifier}|false:}{hasInner|true:; transação do Safe: {inner}|false:}}',
		SignsMessage:
			'{@who|signer:Você assina uma mensagem|observer:O signatário assina uma mensagem}',
		SignsRawHash:
			'{@who|signer:Você assina um hash bruto de 32 bytes|observer:O signatário assina um hash bruto de 32 bytes}',
		FactsOnly: 'O que a solicitação informa, lido ou calculado',
		RunReverts: 'Falha{hasWhy|true:: {why}|false:}',
		RunSucceedsPays:
			'ela paga {n|one:{n} outra parte|many:{n} outras partes|other:{n} outras partes}',
		RunSucceedsNone:
			'{power|true:Esta transação, em si, não movimenta nenhum ativo; o que ela permite mais tarde aparece em “Depois”, no cartão|false:{@who|signer:Bem-sucedida; nenhuma alteração nos saldos {other|true:que {owner} tem|false:da sua conta}|observer:Bem-sucedida; nenhuma alteração nos saldos {other|true:que {owner} tem|false:do remetente}}}',
		RunSucceedsOther: 'Bem-sucedida; {owner}: {list}',
		RunSucceedsList: 'Bem-sucedida: {list}',
		RunNotRun: '{stopped|true:Parou no meio|false:Não executada}{hasWhy|true:: {why}|false:}',
		NoRunForSignature: 'Assinaturas não são simuladas',
		NotEffectiveNow: '{full|true:Não tem efeito agora: {why}|false:{x^}}',
		DeclaredDefault: 'terceiros fazem declarações sobre ele',
		NothingDeclared: 'Nenhuma das fontes consultadas declara nada sobre ele',
		NothingInferred: 'O Elume não infere nada aqui',
		SpecificNote:
			'{n|one:{n} incerteza específica desta solicitação|many:{n} incertezas específicas desta solicitação|other:{n} incertezas específicas desta solicitação}',
		GenericNote:
			'{n|one:{n} ressalva que vale para qualquer execução|many:{n} ressalvas que valem para qualquer execução|other:{n} ressalvas que valem para qualquer execução}',
		SpecificUnknowns: 'Parte do que esta solicitação faz não foi determinada',
		NothingSpecific: 'Não há nada específico desta solicitação que tenha ficado sem determinar',
		NothingUnknown: 'Nada ficou sem determinar'
	},
	overview: {
		each: 'cada um: {list}',
		manyMore: '{first} e mais {more}',
		manyOf:
			'{@who|signer:{at|true:o saldo de {list} {owned|true:que {owner} tem|false:da sua conta}|false:{hasList|true:os {list}|false:os tokens} {owned|true:que {owner} tem|false:da sua conta}}|observer:{at|true:o saldo de {list} {owned|true:que {owner} tem|false:do remetente}|false:{hasList|true:os {list}|false:os tokens} {owned|true:que {owner} tem|false:do remetente}}}',
		many: '{@who|signer:{unlimited|true:Você permite que {whom|address:o endereço {whom}|other:{whom}} gaste {at|true:todo |false:todos }{of}, sem limite de valor.|false:Você permite que {whom|address:o endereço {whom}|other:{whom}} gaste {of}.}|observer:{unlimited|true:Esta transação permite que {whom|address:o endereço {whom}|other:{whom}} gaste {at|true:todo |false:todos }{of}, sem limite de valor.|false:Esta transação permite que {whom|address:o endereço {whom}|other:{whom}} gaste {of}.}}',
		changesInAll: '{n|one:{n} alteração|many:{n} alterações|other:{n} alterações} no total',
		SendManyPays: '{pays}',
		SendManyEach: 'cada um: {list}',
		SendMany:
			'{@who|signer:Você envia {hasTotal|true:{total}|false:{asset}}{hasN|true: em {n|one:{n} pagamento|many:{n} pagamentos|other:{n} pagamentos}|false:}{hasTo|true: para {to}|false:}.|observer:Esta transação envia {hasTotal|true:{total}|false:{asset}}{hasN|true: em {n|one:{n} pagamento|many:{n} pagamentos|other:{n} pagamentos}|false:}{hasTo|true: para {to}|false:}.}',
		HandControl:
			'{@who|signer:{by|none:Você entrega|yours:Da sua conta, você entrega|other:Você faz {whose} entregar} o controle sobre {target} para {to}{hasControl|true:: {control}|false:}.|observer:{by|none:Esta transação entrega|yours:O remetente, da própria conta, entrega|other:Esta transação faz {whose} entregar} o controle sobre {target} para {to}{hasControl|true:: {control}|false:}.}',
		RunEmitsApproval:
			'{@who|signer:Na execução, o evento do próprio token{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:} registra a permissão de gasto{size|unlimited: sem limite de valor|amount: de {amount}|other:} que você deu para {spender}.|observer:Na execução, o evento do próprio token{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:} registra a permissão de gasto{size|unlimited: sem limite de valor|amount: de {amount}|other:} que o remetente deu para {spender}.}',
		Unclear: 'Nada nesta solicitação diz o que ela faz.',
		Batch:
			'{hasN|true:{n|one:{n} chamada|many:{n} chamadas|other:{n} chamadas}|false:Várias chamadas}, nesta ordem:',
		DescribedCall:
			'O descritor lê esta chamada como “{title}”{hasFn|true: ({fn})|false:}{hasTo|true:, uma chamada para {to}|false:}.',
		RunSucceeds:
			'{@who|signer:{state|count:Sua carteira: {n|one:{n} alteração|many:{n} alterações|other:{n} alterações}|list:Sua carteira: {list}|power:Esta transação, em si, não movimenta nenhum ativo; o que ela permite mais tarde aparece em “Depois”.|other:Bem-sucedida; nenhuma alteração nos seus saldos.}|observer:{state|count:Carteira do remetente: {n|one:{n} alteração|many:{n} alterações|other:{n} alterações}|list:Carteira do remetente: {list}|power:Esta transação, em si, não movimenta nenhum ativo; o que ela permite mais tarde aparece em “Depois”.|other:Bem-sucedida; nenhuma alteração nos saldos do remetente.}}',
		WhenExecuted:
			'{state|count:Quando for executada: {n|one:{n} alteração|many:{n} alterações|other:{n} alterações}|list:Quando for executada: {list}|power:Quando for executada, esta transação, em si, não movimenta nenhum ativo; o que ela permite mais tarde aparece em “Depois”.|other:Quando for executada, nenhuma alteração de saldo é lida.}',
		Reverts: '{hasWhy|true:Falha: {why}|false:Falha: o contrato reverte}',
		OffChainSignature:
			'{@who|signer:{hasSpender|true:Uma assinatura não é executada nem enviada à blockchain quando você assina; {spender} pode usá-la mais tarde (veja “Depois”).|false:Uma assinatura não é executada nem enviada à blockchain quando você assina.}|observer:{hasSpender|true:Uma assinatura não é executada nem enviada à blockchain quando é assinada; {spender} pode usá-la mais tarde (veja “Depois”).|false:Uma assinatura não é executada nem enviada à blockchain quando é assinada.}}',
		Sentence: '{x^}.',
		NotSimulated:
			'{state|Pending:Simulando…|Inconclusive:A execução parou no meio: {why}|other:Não simulada: {why}}',
		MaySpendAllAbove:
			'{@who|signer:{spender^} pode retirar, a qualquer momento, todo o saldo {owned|true:que {owner} tem|false:da sua conta} de cada um dos {above} tokens acima{sig|true:: revogar a permissão não cancela esta assinatura antes de ela ser usada; ela só deixa de valer quando expira ou quando o nonce dela é usado|false:, até a permissão ser revogada}.|observer:{spender^} pode retirar, a qualquer momento, todo o saldo {owned|true:que {owner} tem|false:do remetente} de cada um dos {above} tokens acima{sig|true:: revogar a permissão não cancela esta assinatura antes de ela ser usada; ela só deixa de valer quando expira ou quando o nonce dela é usado|false:, até a permissão ser revogada}.}',
		MaySpendAllMore: '{first} e outros ({total} tokens no total)',
		MaySpendAllUntilRevoked:
			'{@who|signer:{spender^} pode retirar {at|true:todo o saldo de {list}|false:todos os {list}} {owned|true:que {owner} tem|false:da sua conta} a qualquer momento{sig|true:: revogar a permissão não cancela esta assinatura antes de ela ser usada; ela só deixa de valer quando expira ou quando o nonce dela é usado|false:, até a permissão ser revogada}.|observer:{spender^} pode retirar {at|true:todo o saldo de {list}|false:todos os {list}} {owned|true:que {owner} tem|false:do remetente} a qualquer momento{sig|true:: revogar a permissão não cancela esta assinatura antes de ela ser usada; ela só deixa de valer quando expira ou quando o nonce dela é usado|false:, até a permissão ser revogada}.}',
		MaySpendUpToAbove:
			'{@who|signer:{spender^} pode retirar {owned|true:do saldo que {owner} tem|false:da sua conta}, de cada um dos {above} tokens acima, até o limite de gastos daquele token.|observer:{spender^} pode retirar {owned|true:do saldo que {owner} tem|false:da conta do remetente}, de cada um dos {above} tokens acima, até o limite de gastos daquele token.}',
		MayControl:
			'{@who|signer:{hasOwner|true:Quando {owner} entregar o controle, {controller} pode, a partir daí, controlar {hasT|true:{t}|false:a sua conta}{hasControl|true:: {control}|false:}.|false:{controller^} pode, a partir daí, controlar {hasT|true:{t}|false:a sua conta}{hasControl|true:: {control}|false:}.}|observer:{hasOwner|true:Quando {owner} entregar o controle, {controller} pode, a partir daí, controlar {hasT|true:{t}|false:a conta do remetente}{hasControl|true:: {control}|false:}.|false:{controller^} pode, a partir daí, controlar {hasT|true:{t}|false:a conta do remetente}{hasControl|true:: {control}|false:}.}}',
		MayActAsDelegate:
			'{@who|signer:{controller^} pode, a partir daí, representar {hasWhose|true:{whose}|false:você}{hasWhere|true: no contrato {where}|false:}.|observer:{controller^} pode, a partir daí, representar {hasWhose|true:{whose}|false:o remetente}{hasWhere|true: no contrato {where}|false:}.}',
		MayRunAsAccount:
			'{@who|signer:{called|true:Na execução, o código no endereço {code} roda como se fosse {hasOwner|true:{owner}|false:a sua conta}: ele pode fazer tudo o que essa conta pode, inclusive transferir tudo o que ela tem.|false:O código no endereço {code} pode rodar como se fosse {hasOwner|true:{owner}|false:a sua conta}: ele pode fazer tudo o que essa conta pode, inclusive transferir tudo o que ela tem.}|observer:{called|true:Na execução, o código no endereço {code} roda como se fosse {hasOwner|true:{owner}|false:a conta do remetente}: ele pode fazer tudo o que essa conta pode, inclusive transferir tudo o que ela tem.|false:O código no endereço {code} pode rodar como se fosse {hasOwner|true:{owner}|false:a conta do remetente}: ele pode fazer tudo o que essa conta pode, inclusive transferir tudo o que ela tem.}}',
		MayFill:
			'{hasUntil|true:Válida até {until}: esta ordem|false:Esta ordem} pode ser executada{hasVia|true: via {via}|false:}{hasGives|true:; ao ser executada, ela retira {gives} de quem a assinou|false:}.',
		MayUseSignature:
			'{@who|signer:{hasSigner|true:A assinatura (signatário: {signer})|false:A sua assinatura} pode ser usada depois.|observer:{hasSigner|true:A assinatura (signatário: {signer})|false:A assinatura do remetente} pode ser usada depois.}',
		MayMoveEveryToken:
			'{@who|signer:{operator^} pode mover cada token de {collection} que {hasOwner|true:{owner} tenha|false:sua conta tenha}, inclusive os recebidos depois, até a aprovação ser revogada.|observer:{operator^} pode mover cada token de {collection} que {hasOwner|true:{owner} tenha|false:a conta do remetente tenha}, inclusive os recebidos depois, até a aprovação ser revogada.}',
		MayTransferWithSignature:
			'{by|payee:Só o beneficiário, {caller}, pode enviá-la, movimentando|caller:Só {caller} pode enviá-la, movimentando|other:Quem tiver esta assinatura pode movimentar} {hasWhat|true:{what}|false:os tokens}{hasOwner|true: (origem: {owner})|false:} para {to}{hasFrom|true: depois de {from}|false:}{never|true:|false: antes de {until}}, uma única vez{never|true: (ela nunca expira)|false:}.'
	},
	listNames: {
		'OFAC sanctions': 'Sanções da OFAC',
		'Safe deployments': 'Implantações do Safe',
		'Uniswap deployments': 'Implantações da Uniswap'
	}
};
