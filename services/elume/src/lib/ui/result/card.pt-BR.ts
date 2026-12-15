/**
 * As palavras do cartão em português do Brasil (modelos que `card.ts` liga). Os rótulos são os do
 * glossário: Conteúdo · Com quem · Simulação (já enviada: Reexecução) · Depois; Autorizado para
 * quem pode gastar. Nenhum valor recebe artigo do modelo ("do endereço {short}", "da conta
 * {account}").
 */
import type { CardTemplates } from './card.ts';

export const CARD_PT_BR = {
	titleAs: {
		RunCodeAs: '{safe|true:Executar código como o Safe|false:Executar código como essa conta}',
		CallAs: '{safe|true:Chamar como o Safe|false:Chamar como essa conta}'
	},
	payments: '{n} {n|one:pagamento|many:pagamentos|other:pagamentos}',
	total: 'total',
	gives: '{some|true:Entrega {n} {n|one:item|many:itens|other:itens}:|false:Entrega:}',
	gets: 'Recebe',
	moreGroups:
		'{tokens|true:+{n} {n|one:outro|many:outros|other:outros}|false:+{n} {n|one:outra coleção|many:outras coleções|other:outras coleções}}',
	details: 'cada um',
	less: 'Mostrar menos',
	whose:
		'{whose|safe:{slot^} do Safe|you:{@who|signer:{slot^} da sua conta|observer:{slot^} da conta do remetente}|other:{slot^} do endereço {short}}',
	byEvent: 'Pelo evento que o contrato emitiu: ',
	agrees: 'Igual ao “Conteúdo” acima',
	agreesLead: 'A execução mostra o que a primeira linha diz',
	deadlinePassed: 'essa data já passou',
	signInNoExpiry: 'a mensagem não informa quando expira: nada nela encerra este login',
	otherLoses: 'Na reexecução, {account} perde:',
	notExecuted: 'Não determinado: esta chamada não foi executada (veja a etapa ②)',
	cannotSend:
		'Do jeito que está, um nó recusa esta transação antes de executá-la: ela não pode ser enviada e não custa nenhuma taxa.',
	walletAmount: 'Valor',
	walletToken: 'Contrato do token',
	messageFrame: 'A mensagem a assinar, como a solicitação a escreveu (não são palavras do Elume):',
	hiddenChars:
		'Esta mensagem tem caracteres ocultos ou que mudam a direção do texto, mostrados abaixo como sequências de escape \\u….',
	signInDomain:
		'o nome do site é só o que a mensagem diz: o Elume não consegue ver qual site está pedindo (a sua carteira consegue)',
	failsReason: 'Falha: o motivo dado pelo contrato',
	argCount:
		'{n|=0:sem argumentos ›|one:{n} argumento ›|many:{n} argumentos ›|other:{n} argumentos ›}',
	// Com espaço inicial: a alteração se lê como um só texto, com os valores dentro.
	change: {
		add: ' passam a incluir {value}',
		remove: ' deixam de incluir {value}',
		grant: ' concedido para {value}',
		revoke: ' revogado de {value}',
		change: {
			both: ' muda de {before} para {after}',
			after: ' passa a ser {after}',
			before: ' deixa de ser {before}',
			none: ' muda'
		},
		transfer: {
			both: ' passa de {before} para {after}',
			after: ' passa para {after}',
			before: ' deixa de ser de {before}',
			none: ' muda de mãos'
		}
	},
	delegate: 'Delegado',
	moreTokens: '{n|one:+{n} outro token|many:+{n} outros tokens|other:+{n} outros tokens}',
	moreMembers: 'mais {n}',
	balanceUnread: 'não foi possível ler o saldo do token {token}',
	notObserved: 'não aparece na execução',
	observed: 'a execução mostra {amount}',
	firstSeen:
		'{n|=0:visto pela primeira vez neste mesmo bloco|one:visto pela primeira vez {n} bloco antes|many:visto pela primeira vez {n} blocos antes|other:visto pela primeira vez {n} blocos antes} · criação não encontrada',
	title: {
		AuthorizeTransfer: 'Autorizar uma transferência',
		CancelAuthorization: 'Cancelar uma autorização de transferência',
		SignForContract: 'Assinar para um contrato',
		ApproveSafeMessage: 'Aprovar uma mensagem do Safe',
		AllowUnlimited: 'Aprovar',
		AllowUpTo: 'Aprovar',
		AllowAll: 'Aprovar a coleção inteira',
		AllowOnce: 'Aprovar uma vez',
		AllowMany: 'Aprovar',
		AllowManyUnlimited: 'Aprovar',
		Revoke: 'Revogar',
		SendAsset: 'Enviar',
		SendMany: 'Enviar',
		ReceiveAsset: 'Receber',
		Swap: 'Trocar',
		Order: 'Ordem',
		OrderMany: 'Ordem',
		HandControl: 'Entregar o controle da conta',
		NameDelegate: 'Nomear um delegado',
		DelegateAccount: 'Delegar a conta',
		RunCodeAs: '{@who|signer:Executar código como você|observer:Executar código como o remetente}',
		CallAs: '{@who|signer:Chamar em seu nome|observer:Chamar em nome do remetente}',
		CallFunction: 'Chamada de contrato',
		CallUnknown: 'Chamada de contrato',
		Deploy: 'Implantar contrato',
		SignIn: 'Fazer login',
		SignMessage: 'Assinar uma mensagem',
		SignRawHash: 'Assinar um hash bruto',
		Hook: 'Hook',
		Unclear: 'Sem classificação',
		DescribedCall: 'Chamada de contrato'
	},
	unlimited: 'sem limite',
	labels: {
		content: 'Conteúdo',
		party: 'Com quem',
		sim: '{@who|signer:Simulação|observer:Reexecução}',
		later: 'Depois'
	},
	role: {
		Spender: 'Autorizado',
		Operator: 'Operador',
		Recipient: 'Destinatário',
		Via: 'Via',
		Site: 'Site',
		contract: 'Contrato',
		to: 'Para'
	},
	sender: {
		signer: '{@who|signer:Signatário|observer:Remetente}',
		smartAccount: 'Conta inteligente'
	},
	noSender: {
		signer:
			'{@who|signer:A solicitação não indica o signatário|observer:A transação não indica o remetente}',
		smartAccount: 'A solicitação não indica a conta inteligente'
	},
	unknownCall: 'uma função não reconhecida',
	identifying: 'Identificando…',
	call: 'Chamar {fn}',
	batchTitle: '{n|one:{n} chamada|many:{n} chamadas|other:{n} chamadas}, nesta ordem',
	callN: 'Chamada {n}',
	you: '{@who|signer:você|observer:o remetente}',
	expired: 'expirou ({time})',
	neverExpires: 'nunca expira',
	until: 'válida até {time}',
	delegationStays: [
		'A chamada falha, mas a delegação tem efeito mesmo assim: a conta passa a executar o código do endereço',
		'',
		'A chamada falha, mas a delegação tem efeito mesmo assim: a conta passa a executar o código do endereço delegado'
	],
	callPlain: 'Chamada',
	authored: 'texto do próprio publicador do descritor',
	callAccount:
		'{named|true:Chamar a função {fn} da conta inteligente|false:Chamar a conta inteligente}',
	claimMark: 'declaração própria',
	claimTitle: 'o símbolo que o próprio token declara (o symbol() dele), não o de uma lista',
	claimSay:
		'Declaração própria: o próprio contrato do token declara este símbolo (o symbol() dele); nenhuma das listas consultadas tem este endereço. Qualquer contrato pode se chamar assim.',
	implementationPoint:
		'Quando executada, esta transação troca a implementação da conta {account} para {implementation}: a partir daí, esse código roda como a conta e a controla, com tudo o que ela tem.',
	signerDelegated: [
		'{@who|signer:No momento, a sua conta executa o código de|observer:No momento, a conta do remetente executa o código de}',
		'(delegação EIP-7702)'
	],
	failFee:
		'{@who|signer:Se for enviada mesmo assim, ela falha e a taxa de rede é cobrada do mesmo jeito|observer:Uma nova transação com esta chamada falharia, e a taxa de rede seria cobrada do mesmo jeito}',
	lowBitsYou:
		'{@who|signer:você (os últimos 20 bytes deste número são o seu endereço)|observer:o remetente (os últimos 20 bytes deste número são o endereço dele)}',
	amountPending: 'valor ainda indefinido: o token depende da rede escolhida',
	refusedUndetermined:
		'Não determinado: a execução recusou esta solicitação, e o que rodou depois da recusa não conta',
	precompile:
		'{address} é o pré-compilado {name}: o código desse endereço é nativo da rede, e nenhum outro código pode ser implantado nele',
	laterNoCodeAt:
		'não tem código nesta rede no bloco lido. Uma conta sem código ainda pode usar esta permissão se alguém tiver a chave privada dela, e alguém pode implantar código ali depois',
	unresolved: 'casas decimais não determinadas · valor bruto {raw}',
	fieldWarning:
		'{kind|Other:observação do descritor: {code}|UnknownAddress:o nome do endereço não foi resolvido|UnknownToken:o token não foi reconhecido|UnknownChain:a rede não foi reconhecida|UnknownEncoding:a codificação não foi reconhecida|UnknownNftCollection:a coleção de NFT não foi reconhecida|UnknownBlock:o bloco não foi reconhecido|other:{raw}}',
	laterNoCode:
		'Um endereço citado nesta permissão de gasto não tem código nesta rede no bloco lido. Uma conta sem código ainda pode usar esta permissão se alguém tiver a chave privada dela, e alguém pode implantar código ali depois',
	cleaning: {
		removed: 'caracteres ocultos ou que mudam a direção do texto foram removidos: {chars}',
		cut: 'cortado (tinha {n} caracteres)',
		charSep: ', ',
		sep: '; '
	}
} satisfies CardTemplates;
