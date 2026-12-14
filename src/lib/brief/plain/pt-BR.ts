/**
 * Os títulos das constatações do núcleo em palavras simples (português do Brasil): uma frase sobre
 * o que é e uma linha sobre o que significa (aparece ao tocar). Só o que é e o que permite; nunca
 * "seguro", "perigoso" ou "golpe", nunca conselho. "Não determinado" nunca vira "nenhum".
 * Títulos dinâmicos são indexados pelo padrão de CORE_TITLES (`{}`), com os valores em `v.args`;
 * um valor entra depois de um substantivo português ("a função {x}", "do contrato {x}") e nunca
 * recebe artigo que dependa do gênero dele.
 */
import type { Catalogue } from './types.ts';

const IMPL: Record<string, string> = {
	'No verified sources':
		'O código que este proxy executa de fato não tem código-fonte publicado que possa ser conferido.',
	'Partial match':
		'O código que este proxy executa de fato corresponde ao código-fonte publicado, embora não palavra por palavra.',
	Verified:
		'O código que este proxy executa de fato tem código-fonte publicado que pode ser conferido.',
	'Code on chain not read':
		'O código que este proxy executa de fato não foi lido na rede desta vez.',
	'The sources do not reproduce the code':
		'O código que este proxy executa de fato não corresponde ao que o código-fonte publicado gera ao ser compilado.',
	'Not verified locally':
		'O código que este proxy executa de fato não foi conferido de novo no seu navegador.',
	'Not compiled locally':
		'O código-fonte do contrato que este proxy executa de fato não foi recompilado no seu navegador para conferência.',
	'Sources could not be looked up':
		'O código-fonte do contrato que este proxy executa de fato não pôde ser consultado desta vez.'
};

/** O contrato de que se fala, quando o código o nomeia; senão, "este contrato". */
const it = (s: string | undefined) => s ?? 'Este contrato';

const TX_TYPE = 'O tipo define como as taxas e campos parecidos são preenchidos.';
const OUTFLOW =
	'É assim que um pagamento ou um presente aparece, e também a retirada de ativos por outra pessoa; a diferença está em para onde eles vão.';

export const plainPtBr: Catalogue = {
	'What the signed authorization does': {
		say: 'Ao assinar, você permite que o código do delegado seja executado como se fosse a sua conta, em qualquer transação que inclua esta autorização.',
		observer:
			'Esta autorização assinada permite que o código do delegado seja executado como se fosse a conta do remetente, em qualquer transação que a inclua.',
		means:
			'Quem tiver esta autorização assinada pode incluí-la em uma transação EIP-7702 enviada por qualquer conta; a partir daí, a conta executa o código do delegado, que controla tudo o que ela tem, até que outra autorização substitua esta.'
	},
	"The authorization's nonce is already used": {
		say: 'O nonce desta autorização já foi usado: ela não vai entrar em vigor.',
		means:
			'O nonce da conta já passou do que foi assinado; o protocolo ignora uma autorização cujo nonce não bate com o da conta.'
	},
	'The authorization is for a later nonce': {
		say: 'Esta autorização foi assinada para um nonce posterior ao atual da conta.',
		means:
			'Ela só pode entrar em vigor depois que a conta usar todos os nonces anteriores ao desta autorização.'
	},
	"Whether the authorization's nonce is current is not determined": {
		say: 'Não foi determinado se o nonce desta autorização é o atual.',
		means:
			'Uma autorização não assinada não informa a conta; sem ela, não foi possível ler o nonce, então não se sabe se o protocolo aplicaria a autorização.'
	},
	"The signature is another account's": {
		say: 'A assinatura corresponde a outra conta, não à indicada para assinar.',
		means:
			'A autorização foi assinada por outra chave: ela delegaria essa outra conta, não a indicada.'
	},
	"The order's zone has no code": {
		say: 'A ordem indica uma zona que não tem código no bloco lido.',
		means:
			'Uma ordem restrita só é executada pelo ofertante ou com a aprovação da zona; neste endereço não há código de contrato para dar essa aprovação.'
	},
	"The signature may be checked as a contract's": {
		observerMeans:
			'Um contrato que valida assinaturas pela ERC-1271 consulta o código que a conta do remetente executa (EIP-7702), e é esse código que decide o que aceitar.',
		say: 'A sua conta executa código delegado, então esta assinatura pode ser validada por esse código.',
		observer:
			'A conta do remetente executa código delegado, então esta assinatura pode ser validada por esse código.',
		means:
			'Um contrato que valida assinaturas pela ERC-1271 consulta o código que a sua conta executa (EIP-7702), e é esse código que decide o que aceitar.'
	},
	// Blind test 4 (core): a batch item's own expiry, another chain, a DELEGATECALL in a batch, sign-in.
	'An allowance has already expired': {
		say: 'Uma das permissões de gasto desta assinatura já expirou.',
		means:
			'Em um lote, cada token tem a própria data de expiração; a deste já passou, então só a permissão de gasto dele não pode mais ser usada. As dos outros tokens continuam valendo até as datas delas.'
	},
	'The typed data is for another chain': {
		say: 'A mensagem estruturada indica uma rede diferente da rede informada junto com a solicitação.',
		means:
			'Uma assinatura é validada na rede que o domínio dela indica, seja qual for a rede em que a carteira está.'
	},
	'A call in the batch is a DELEGATECALL': {
		say: 'Uma chamada do lote é uma DELEGATECALL.',
		means:
			'O código chamado é executado como se fosse o próprio Safe, com controle sobre o armazenamento e os ativos do Safe; a etapa ① informa o endereço desse código.'
	},
	'Data may be a hash': {
		say: 'A mensagem tem 32 bytes: pode ser o hash de qualquer coisa.',
		means:
			'Assinar um hash é assinar aquilo que ele representa (uma transação, uma transação do Safe, uma mensagem), e os 32 bytes não mostram o que é.'
	},
	'A key appears twice in the typed data': {
		say: 'Uma chave aparece duas vezes na mensagem estruturada.',
		means:
			'Programas diferentes podem ler valores diferentes para ela: o que a carteira mostra pode não ser o que o contrato valida.'
	},
	'The message holds hidden or direction-changing characters': {
		say: 'A mensagem contém caracteres ocultos ou que mudam a direção do texto.',
		means:
			'O texto na tela pode ser diferente do que é assinado; o Elume mostra esses caracteres como códigos de escape.'
	},
	'One owner can act alone': {
		say: 'Depois disto, a assinatura de um único proprietário basta para agir por este Safe.',
		means: 'O quórum é 1: qualquer proprietário, sozinho, pode usar tudo o que o Safe tem.'
	},
	'What the inner message is': {
		say: 'Não é possível determinar aqui o que é a mensagem interna.',
		means:
			'Os dados que a mensagem do Safe envolve não têm formato legível: o Elume informa o tamanho e os bytes.'
	},
	'The sign-in URI is on another host than its domain': {
		say: 'A URI da mensagem de login está em um host diferente do domínio que ela indica.',
		means:
			'A sessão em que você entra pertence ao host da URI, não ao domínio que a mensagem indica.'
	},
	'Sign-in resources on other hosts': {
		say: 'A mensagem de login também dá acesso a recursos em outros hosts.',
		means:
			'Além do próprio domínio, a mensagem lista recursos em outros sites; a etapa ① informa quais.'
	},
	'The sign-in has no expiration time': {
		say: 'A mensagem de login não informa data de expiração.',
		means: 'A mensagem não define quando termina a sessão em que você entra.'
	},
	'The sign-in expires far in the future': {
		say: 'O login pode continuar válido por um ano ou mais.',
		means: 'A data de expiração fica um ano ou mais depois da data de emissão.'
	},
	"The sign-in domain is the message's claim": {
		say: 'O site indicado na mensagem de login é só o que a mensagem diz.',
		means:
			'A carteira compara esse site com o que está de fato pedindo a assinatura; o Elume não vê esse site, então o domínio é uma declaração da mensagem.'
	},
	'Called function: no database name fits': {
		say: 'Nenhum nome do banco de assinaturas de função corresponde a esta chamada.',
		means:
			'O banco tem nomes para este seletor, mas nenhum com argumentos que caibam nos dados da chamada: a função não foi identificada.'
	},
	'On a block list': {
		say: 'A contraparte está numa lista de bloqueio.',
		means:
			'Quem publica a lista indica que este endereço deve ser recusado; isso é um fato sobre a lista, não uma avaliação do Elume. A etapa ① informa qual é a lista.'
	},
	"A token's events and its balance differ by rounding": {
		say: 'Os eventos do token e a mudança de saldo diferem por arredondamento.',
		means:
			'O valor que os eventos do token informam e o quanto o saldo mudou diferem em cerca de uma unidade, como acontece com um token que contabiliza cotas (shares) e arredonda.'
	},
	"A token's events and its balances disagree": {
		say: 'Os eventos do token e a mudança de saldo não batem.',
		means:
			'O valor que os próprios eventos do token informam não é o quanto os saldos mudaram de fato nesta execução (um token que contabiliza cotas pode diferir em uma unidade ao arredondar).'
	},
	'The request fails in simulation': {
		say: 'Nesta simulação, a solicitação falha: o contrato a interrompe, e nada do que ela faria acontece.',
		means:
			'A simulação executou a solicitação com base no estado lido da rede; nesse estado, a chamada reverte. A etapa ② mostra o motivo, como o contrato o informou.'
	},
	'The calldata is not encoded canonically': {
		say: 'Os dados da chamada têm bytes sobrando ou fora do lugar, que a função não lê.',
		means:
			'Uma carteira que os decodifica pode mostrar algo diferente do que o contrato executa; os bytes extras (preenchimento, dados no final) são ignorados pela função, mas também são assinados.'
	},
	"A router command's input is not encoded canonically": {
		say: 'Um dos comandos do roteador tem bytes a mais ou fora do lugar.',
		means:
			'O que uma carteira mostra para esse comando pode ser diferente do que o roteador executa.'
	},
	'The calldata does not fit the function': {
		say: 'Os dados da chamada não têm o formato que a função espera.',
		means:
			'O Elume não conseguiu ler os argumentos como a função os leria; o que ela faz não foi determinado.'
	},
	'No candidate signature fits the calldata': {
		say: 'Nenhuma das assinaturas de função conhecidas corresponde a estes bytes.',
		means: 'O Elume não conseguiu saber qual função é chamada nem com quais argumentos.'
	},
	'More than one signature fits these bytes': {
		say: 'Mais de uma função conhecida corresponde a estes bytes.',
		means: 'Só pelos bytes, não dá para saber qual função é esta.'
	},
	'The rendering rests on bytes that do not decode strictly': {
		say: 'A exibição se baseia em bytes que não seguem a codificação à risca.',
		means: 'O que ela mostra pode não ser exatamente o que o contrato lê.'
	},
	'The rendering shows a value the bytes do not hold': {
		say: 'A exibição mostra um valor que não está nos bytes assinados.',
		means:
			'Os valores que o Elume decodificou aqui foram lidos dos bytes da solicitação; a descrição é o que o autor dela afirma.'
	},
	// Allowances and signatures
	'Grants an allowance': {
		observerMeans:
			'Com uma permissão de gasto, o endereço autorizado pode movimentar os tokens do remetente, dentro do limite de gastos, sem pedir de novo ao remetente.',
		say: 'Isso permite que o endereço autorizado gaste os seus tokens até você revogar a permissão de gasto.',
		observer:
			'Isso permite que o endereço autorizado gaste os tokens do remetente até o remetente revogar a permissão de gasto.',
		means:
			'Com uma permissão de gasto, o endereço autorizado pode movimentar os seus tokens, dentro do limite de gastos, sem pedir de novo a você.'
	},
	'Grants a token allowance': {
		observerMeans:
			'Até a permissão de gasto ser usada por completo ou revogada pelo remetente, o endereço autorizado pode movimentar esses tokens a qualquer momento.',
		say: 'Isso permite que o endereço autorizado gaste os tokens da sua conta dentro de um limite de gastos definido.',
		observer:
			'Isso permite que o endereço autorizado gaste os tokens do remetente dentro de um limite de gastos definido.',
		means:
			'Até a permissão de gasto ser usada por completo ou revogada por você, o endereço autorizado pode movimentar esses tokens a qualquer momento.'
	},
	'Grants an unlimited token allowance': {
		observerMeans:
			'Uma permissão de gasto sem limite também vale para o que o remetente receber desse token depois, até ele revogá-la.',
		say: 'Isso permite que o endereço autorizado gaste qualquer valor que você tenha deste token.',
		observer:
			'Isso permite que o endereço autorizado gaste qualquer valor que o remetente tenha deste token.',
		means:
			'Uma permissão de gasto sem limite também vale para o que você receber desse token depois, até você revogá-la.'
	},
	'Grants an unlimited token allowance by permit': {
		say: 'Esta assinatura permite que o endereço autorizado gaste qualquer valor que você tenha deste token, sem que você envie nenhuma transação.',
		observer:
			'Esta assinatura permite que o endereço autorizado gaste qualquer valor que o remetente tenha deste token, sem que o remetente envie nenhuma transação.',
		means:
			'Qualquer pessoa pode enviar um permit desses; depois de enviado, ele funciona como uma permissão de gasto sem limite.'
	},
	'Grants a Permit2 allowance': {
		observerMeans:
			'Dentro do limite de gastos e do prazo definidos, o endereço autorizado pode movimentar os tokens do remetente pelo Permit2 sem pedir de novo ao remetente.',
		say: 'Isso permite que o endereço autorizado movimente os tokens da sua conta pelo Permit2.',
		observer:
			'Isso permite que o endereço autorizado movimente os tokens do remetente pelo Permit2.',
		means:
			'Dentro do limite de gastos e do prazo definidos, o endereço autorizado pode movimentar os seus tokens pelo Permit2 sem pedir de novo a você.'
	},
	'Grants an unlimited Permit2 allowance': {
		observerMeans:
			'Tudo o que o remetente tiver desse token pode ser movimentado pelo Permit2 até a permissão expirar ou ser revogada.',
		say: 'Isso permite que o endereço autorizado movimente este token pelo Permit2, sem limite de valor.',
		means:
			'Tudo o que você tiver desse token pode ser movimentado pelo Permit2 até a permissão expirar ou ser revogada.'
	},
	'Unlimited Permit2 allowance': {
		observerMeans:
			'Não há limite de valor: tudo o que houver desse token na carteira do remetente pode ser movimentado até a permissão de gasto expirar.',
		say: 'O endereço autorizado pode movimentar, pelo Permit2, tudo o que você tem deste token.',
		observer:
			'O endereço autorizado pode movimentar, pelo Permit2, tudo o que o remetente tem deste token.',
		means:
			'Não há limite de valor: tudo o que houver desse token na sua carteira pode ser movimentado até a permissão de gasto expirar.'
	},
	'Unlimited allowance': {
		observerMeans: 'Ela continua valendo até o remetente revogá-la.',
		say: 'O endereço autorizado pode movimentar tudo o que você tem deste token, agora e no futuro.',
		observer:
			'O endereço autorizado pode movimentar tudo o que o remetente tem deste token, agora e no futuro.',
		means: 'Ela continua valendo até você revogá-la.'
	},
	'The allowance never expires': {
		observerMeans: 'Ela vale até o remetente revogá-la ou até ser usada por completo.',
		say: 'Na prática, esta permissão de gasto não tem data de expiração.',
		means: 'Ela vale até você revogá-la ou até ser usada por completo.'
	},
	'No practical deadline': {
		say: 'Na prática, esta assinatura não tem prazo.',
		means: 'Enquanto não for usada, ela pode ser enviada a qualquer momento.'
	},
	'Already expired': {
		say: 'O prazo desta assinatura já passou.',
		means:
			'O prazo terminou antes do bloco mais recente, então a blockchain recusa a assinatura: ela não pode mais ser usada.'
	},
	'The nonce is already used': {
		say: 'O nonce desta assinatura já foi usado.',
		means:
			'Cada nonce só pode ser usado uma vez; este já foi usado, então a assinatura não tem mais efeito.'
	},
	'Permit2 cannot move this token yet': {
		say: 'Você ainda não aprovou o Permit2 para este token, então por enquanto a assinatura não consegue movimentá-lo.',
		observer:
			'O remetente ainda não aprovou o Permit2 para este token, então por enquanto a assinatura não consegue movimentá-lo.',
		means:
			'Esta assinatura só pode ser usada depois que o Permit2 for aprovado para este token, em uma transação à parte.'
	},
	'The recipient is not signed': {
		say: 'Para onde os tokens vão não faz parte do que você assina.',
		observer: 'Para onde os tokens vão não faz parte do que o remetente assina.',
		means: 'Quem usar a assinatura escolhe o destino.'
	},
	'The spender has no code': {
		say: 'O endereço autorizado não tem código de contrato.',
		means:
			'Pode ser uma conta controlada por uma chave, ou um contrato que não foi implantado nesta rede.'
	},
	'Who the spender is': {
		say: 'O Elume não consultou quem é o endereço autorizado.',
		means: 'Não foi conferido se é um contrato conhecido ou a conta de alguém.'
	},
	'What it lets someone do': {
		say: 'Depois que você entregar esta assinatura, quem a tiver pode usá-la para fazer o que ela diz.',
		observer:
			'Depois que o remetente entregar esta assinatura, quem a tiver pode usá-la para fazer o que ela diz.',
		means: 'Quem tiver a assinatura decide se e quando vai usá-la.'
	},
	'Grants a delegate': {
		say: 'Isso permite que outro endereço aja por você dentro de um contrato.',
		observer: 'Isso permite que outro endereço aja pelo remetente dentro de um contrato.',
		means:
			'O que um delegado pode fazer ali (tomar empréstimos, resgatar, mover posições) depende do código desse contrato.'
	},
	'Transfers ownership': {
		say: 'Isso passa a propriedade de um contrato para outro endereço.',
		means:
			'O que o novo proprietário pode fazer (atualizar o contrato, mudar configurações, movimentar o que ele guarda) depende do código.'
	},
	'Delegates the account (EIP-7702)': {
		say: 'Isso faz a sua conta executar o código de outro contrato (EIP-7702).',
		observer: 'Isso faz a conta do remetente executar o código de outro contrato (EIP-7702).',
		means: 'Depois de configurado, esse código pode controlar tudo o que a conta tem.'
	},
	'Delegation assumed': {
		observerMeans:
			'A solicitação não traz uma delegação assinada, então o Elume supõe uma para esta rede e para o próximo nonce do remetente; se a delegação for outra, o resultado muda.',
		say: 'Esta conferência supõe que você vai assinar a delegação.',
		observer: 'Esta conferência supõe que o remetente assinou a delegação.',
		means:
			'A solicitação não traz uma delegação assinada, então o Elume supõe uma para esta rede e para o próximo nonce da sua conta; se a delegação for outra, o resultado muda.'
	},
	'ETH sent to the account afterwards leaves it': {
		say: 'Na simulação, depois da delegação, o ETH enviado para a sua conta não fica nela: vai para outro endereço.',
		observer:
			'Na simulação, depois da delegação, o ETH enviado para a conta do remetente não fica nela: vai para outro endereço.',
		means: 'Foi o que a simulação mostrou: o novo código da conta repassa o ETH que recebe.'
	},
	'Checked through the delegate': {
		say: 'O que se confere aqui é o código para o qual a sua conta delega.',
		observer: 'O que se confere aqui é o código para o qual a conta do remetente delega.',
		means: 'A conta pode mudar a delegação depois; isto descreve como ela está agora.'
	},
	'Domain has no chain ID': {
		say: 'A solicitação assinada não indica uma rede.',
		means:
			'O domínio dela não tem chain ID. Se a assinatura também vale em outras redes depende do contrato que a valida: ele pode ou não acrescentar a rede por conta própria, e o Elume não determinou isso.'
	},
	'Not bound to a chain': {
		say: 'Esta assinatura também pode valer em outras redes.',
		means: 'Ela vale em qualquer outra rede em que o mesmo contrato a aceite.'
	},
	'Whether the token honours this': {
		say: 'O Elume não conferiu se este token trata essas assinaturas como o padrão define.',
		means: 'O que o token faz de verdade depende do código dele.'
	},
	'Looks like Sign-In with Ethereum (EIP-4361)': {
		say: 'Esta é uma mensagem para entrar num site com a sua carteira.',
		observer: 'Esta é uma mensagem para entrar num site com a carteira do remetente.',
		means: 'O Elume não conferiu se o site indicado é o mesmo que está pedindo a sua assinatura.',
		observerMeans:
			'O Elume não conferiu se o site indicado é o mesmo que pediu a assinatura ao remetente.'
	},

	// Orders
	'Part of the proceeds goes to another address': {
		say: 'Parte do que a ordem paga vai para outro endereço.',
		means: 'Além do que você recebe, a ordem prevê um pagamento a outra pessoa.',
		observerMeans: 'Além do que o remetente recebe, a ordem prevê um pagamento a outra pessoa.'
	},
	'Almost nothing comes back to the offerer': {
		say: 'Esta ordem entrega itens quase sem nada em troca.',
		means:
			'O total que a ordem paga ao ofertante é muito pequeno; quem executar a ordem fica com o que o ofertante entrega.'
	},
	'What comes back to the offerer': {
		say: 'Esta ordem diz o que você recebe de volta pelo que entrega; os preços não são conhecidos aqui.',
		observer:
			'Esta ordem diz o que o remetente recebe de volta pelo que entrega; os preços não são conhecidos aqui.',
		means: 'O Elume lê as quantidades, não quanto os itens valem: compare um lado com o outro você mesmo.'
	},
	'Nothing comes back to the signer': {
		say: 'Você entrega, e tudo o que esta ordem paga vai para outros endereços.',
		observer: 'O remetente entrega, e tudo o que esta ordem paga vai para outros endereços.',
		means: 'Quem executar a ordem fica com o que você entrega; nada do que ela paga chega a você.',
		observerMeans:
			'Quem executar a ordem fica com o que o remetente entrega; nada do que ela paga chega ao remetente.'
	},
	'Cancelling it before it is used': {
		say: 'Como cancelar esta assinatura antes que ela seja usada: pelo nonce dela, e não revogando uma permissão.',
		means: 'Revogar uma permissão deixa a assinatura utilizável; só consumir o nonce dela a cancela.'
	},
	'The sign-in account is not the signer': {
		say: 'A mensagem faz login com uma conta diferente da que deve assiná-la.',
		means: 'A assinatura seria sua, sobre uma mensagem que indica outra conta.',
		observerMeans: 'A assinatura seria do remetente, sobre uma mensagem que indica outra conta.'
	},
	'A module can act for the Safe alone': {
		say: 'Isto ativa um módulo: a partir daí, ele pode retirar qualquer coisa do Safe sem a assinatura de nenhum proprietário.',
		means: 'Até o módulo ser desativado, o quórum dos proprietários não vale para ele.'
	},
	"Another account's assets move": {
		say: 'Nesta execução, saem ativos de outra conta.',
		means: 'A reexecução mostra ativos saindo de uma conta que não é a do remetente.'
	},
	'The data reads as a grant, but the address has no code': {
		say: 'Os dados parecem uma aprovação, mas o endereço chamado não tem código, então nada é executado ali.',
		means: 'No bloco lido, a chamada não concede nem movimenta nada; ainda pode ser implantado código ali depois.'
	},
	'Nothing comes back to the offerer': {
		say: 'Esta ordem entrega itens e não paga nada a você.',
		observer: 'Esta ordem entrega itens e não paga nada ao remetente.',
		means:
			'Quem executar a ordem fica com o que o ofertante entrega; qualquer pagamento vai para outras pessoas.'
	},
	'Payments to others': {
		say: 'Há pagamentos nesta ordem que vão para endereços que não são o seu.',
		observer: 'Há pagamentos nesta ordem que vão para endereços que não são o do remetente.',
		means: 'Parte do que a ordem paga está definida para ir a outra pessoa.'
	},
	'What comes back for each item given': {
		say: 'Esta ordem vende vários itens juntos; ela não diz quanto cada um rende.',
		means: 'Só o total recebido em troca é informado, não a divisão por item.'
	},
	'What the items are worth': {
		say: 'O Elume não sabe quanto valem estes itens.',
		means: 'Não há preços aqui: só o que é entregue e o que volta.'
	},
	'Whether the items can move': {
		say: 'O Elume não conferiu se estes itens podem ser movimentados agora.',
		means:
			'Para a ordem ser executada, o Seaport (ou o conduit dele) precisa estar aprovado para movimentar esses itens; isso não foi lido.'
	},
	'Whether the tokens can move': {
		say: 'O Elume não conferiu se o token que você vende está aprovado para o contrato de liquidação.',
		observer:
			'O Elume não conferiu se o token que o remetente vende está aprovado para o contrato de liquidação.',
		means:
			'Uma troca no CoW Protocol exige que o vault relayer dele esteja aprovado para esse token; isso não foi lido.'
	},
	'The reactor cannot fill this order as signed': {
		say: 'A assinatura não bate com a ordem, então ela não pode ser executada do jeito que foi assinada.',
		means:
			'O reactor reconstrói a transferência a partir da ordem e valida a assinatura; se não baterem, a ordem é recusada.'
	},
	"UniswapX's order format, but not a reactor Elume lists": {
		say: 'A solicitação tem o formato de uma ordem da UniswapX, mas o endereço que recebe a assinatura não está entre os contratos da UniswapX que o Elume lista.',
		means:
			'As ordens da UniswapX normalmente vão para os contratos reactor publicados por ela; este endereço não está nessa lista.'
	},
	'What the witness means': {
		say: 'A ordem anexada à assinatura é interpretada pelo contrato da contraparte.',
		means: 'O Elume não interpretou exatamente a que ela obriga quem assina.'
	},
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer": {
		say: 'Um hook desta ordem dá acesso aos seus tokens, ou os envia, a um endereço que não é o vault relayer do CoW Protocol.',
		observer:
			'Um hook desta ordem dá acesso aos tokens do remetente, ou os envia, a um endereço que não é o vault relayer do CoW Protocol.',
		means:
			'Os hooks são executados automaticamente antes ou depois da troca; este usa a sua assinatura para dar a outro endereço acesso aos seus tokens.',
		observerMeans:
			'Os hooks são executados automaticamente antes ou depois da troca; este usa a assinatura do remetente para dar a outro endereço acesso aos tokens do remetente.'
	},

	// Swaps
	'Accepts less than this run returned': {
		observerMeans:
			'Se o preço mudar ou alguém negociar antes, o remetente pode receber bem menos do que esta simulação mostra.',
		say: (v) =>
			v.min && v.got
				? `O mínimo que esta troca aceita é ${v.min}${v.assumed ? ' (se esse valor estiver nas unidades do token recebido)' : ''}; esta simulação obteve ${v.got}.`
				: 'O mínimo que esta troca aceita está abaixo do que esta simulação obteve.',
		means:
			'Se o preço mudar ou alguém negociar antes, você pode receber bem menos do que esta simulação mostra.'
	},

	// Contracts
	'Upgradeable proxy': {
		say: (v) => `${it(v.subject)} pode ter o código substituído pelo administrador do proxy.`,
		means:
			'Ele guarda o endereço do código que executa: o que você vê é esse código agora, e quem controla o proxy pode apontá-lo para outro código a qualquer momento.'
	},
	'Proxy readings disagree': {
		say: (v) =>
			`Duas fontes não concordam sobre qual código ${v.subject ? v.subject.replace(/^(O|A|Os|As) /, (m) => m.toLowerCase()) : 'este contrato'} executa de fato.`,
		means: 'Um proxy repassa cada chamada a outro código; as fontes indicam códigos diferentes.'
	},
	'Not a recognized proxy': {
		say: (v) => `${it(v.subject)} chama outro código, mas não no formato comum de um proxy.`,
		means:
			'Pode ser um proxy personalizado ou um código que usa bibliotecas; não há certeza total sobre o que é executado.'
	},
	'No verified sources': {
		say: (v) => `${it(v.subject)} não tem código-fonte publicado que possa ser conferido.`,
		means: 'Sem o código-fonte, não dá para ler o que ele faz.'
	},
	'Implementation: {}': {
		say: (v) => IMPL[v.args[0]] ?? `O código que este proxy executa: ${v.args[0]}.`,
		means:
			'Um proxy repassa toda chamada a esse código, então é ele que decide o que o contrato faz.'
	},
	'Partial match': {
		say: (v) =>
			`${it(v.subject)} tem código-fonte publicado que corresponde ao código na blockchain, embora não palavra por palavra.`,
		means: 'O código é o mesmo; só comentários, nomes ou a organização dos arquivos podem mudar.'
	},
	'Function not in the ABI': {
		say: 'A função chamada não está na interface publicada deste contrato.',
		means:
			'A chamada pode chegar a um código que o Elume não identificou, como um proxy personalizado ou uma função de fallback.'
	},
	'Called function, probably {}': {
		say: (v) => `A função chamada provavelmente é ${v.args[0]}.`,
		means:
			'Ela foi procurada pelo seletor em um banco de dados público; funções diferentes podem ter o mesmo seletor.'
	},
	'Arguments, if the function is {}': {
		say: (v) => `Se a função for ${v.args[0]}, os argumentos são lidos assim.`,
		means: 'Sem a interface do próprio contrato, os argumentos seguem a função encontrada.'
	},
	'Not a contract': {
		say: 'Este endereço não tinha código de contrato quando foi lido (ainda é possível implantar código nele depois).',
		means:
			'Dados enviados para ele não executam nenhum código agora; o Elume não tem como saber o que pode ser implantado ali depois.'
	},
	'Address profile': {
		say: 'O Elume consultou um explorador de blocos sobre este endereço.',
		means:
			'Por exemplo: quem o criou, quando e quantas transações ele tem. São informações do explorador.'
	},
	'EntryPoint {}': {
		say: (v) => `Este é o endereço padrão do EntryPoint ${v.args[0]}.`,
		means:
			'O EntryPoint é o contrato de entrada comum às contas inteligentes; só o endereço dele foi conferido.'
	},
	'Names shown for addresses': {
		say: 'Os nomes nesta página são o que os tokens e os endereços dizem sobre si mesmos.',
		means:
			'Um contrato pode se chamar do que quiser, por isso o endereço aparece ao lado de cada nome.'
	},
	"Rendered with Elume's ERC-20 template": {
		say: 'Isso é mostrado como uma ação padrão de token.',
		means:
			'Nenhum descritor foi encontrado para este contrato; o seletor é o de uma função de token, então ela é lida como tal. O contrato pode não se comportar como um token padrão.'
	},
	'What the token list and the ERC-20 template say this does': {
		say: 'É assim que uma lista de tokens e o modelo padrão de token leem esta ação.',
		means:
			'A lista dá o nome do token e o padrão dá o nome da função; o que acontece de verdade é decidido pelo código do próprio token.'
	},
	'What the template says this does': {
		say: 'É assim que o modelo padrão de token lê esta ação.',
		means:
			'O modelo se guia pelo seletor da função; o que acontece de verdade é decidido pelo código do contrato.'
	},
	'What the descriptor says this does': {
		say: 'É assim que o descritor da carteira descreve esta ação.',
		means: 'Ela vem de quem escreveu o descritor, não do código do contrato.'
	},
	'Descriptor not attested': {
		say: 'Nenhum auditor de sua confiança atesta este descritor.',
		means: 'Por isso, o que ele mostra é só uma prévia.'
	},
	'Arguments the descriptor hides on purpose': {
		observerMeans: 'Eles continuam no que o remetente assinou; a carteira só não os mostra.',
		say: 'O descritor oculta alguns argumentos de propósito.',
		means: 'Eles continuam no que você assina; a carteira só não os mostra.'
	},
	'Arguments this rendering does not show': {
		say: 'Alguns argumentos estão no que você assina, mas esta exibição não os mostra.',
		observer: 'Alguns argumentos estão no que o remetente assina, mas esta exibição não os mostra.',
		means: 'O descritor nem os mostra nem os marca como ocultos.'
	},
	'The rendering is incomplete': {
		say: 'O descritor da carteira não conseguiu ler toda esta solicitação.',
		means: 'Parte dela não tem formato de exibição.'
	},
	'contract call': {
		say: 'Esta é uma chamada a um contrato.',
		means:
			'A transação chama uma função de um contrato; o que acontece depende do código do contrato.'
	},
	'plain transfer, by shape': {
		say: 'Isso parece uma transferência simples.',
		means:
			'Não há dados de chamada; se o destinatário for um contrato, o código dele ainda pode ser executado.'
	},
	'Transaction type: not stated': {
		say: 'A solicitação não informa o tipo de transação; quem decide é a carteira.',
		means: TX_TYPE
	},
	'Transaction type: set code (EIP-7702)': {
		observerMeans:
			'Uma transação desse tipo pode definir o código da conta do remetente como o código de um contrato.',
		say: 'Esta transação muda o código de uma conta (EIP-7702).',
		means:
			'Uma transação desse tipo pode definir o código da sua conta como o código de um contrato.'
	},
	'Transaction type: legacy': {
		say: 'Tipo de transação: legada (legacy).',
		means: TX_TYPE
	},
	'Transaction type: access list (EIP-2930)': {
		say: 'Tipo de transação: lista de acesso (EIP-2930).',
		means: TX_TYPE
	},
	'Transaction type: dynamic fee (EIP-1559)': {
		say: 'Tipo de transação: taxa dinâmica (EIP-1559).',
		means: TX_TYPE
	},
	'Transaction type: blob (EIP-4844)': {
		say: 'Tipo de transação: blob (EIP-4844).',
		means: TX_TYPE
	},
	"The account's own call is interpreted by its code": {
		say: 'O que a conta inteligente executa é interpretado pelo código da própria conta.',
		means:
			'As contas inteligentes são diferentes entre si; isso só é mostrado onde existe um descritor.'
	},
	'What the call forwards, by its signature': {
		say: 'Pelo nome da função, esta chamada repassa outras chamadas.',
		means:
			'Isso é lido a partir do nome; o que é executado de verdade depende do código do contrato.'
	},

	// Smart accounts and Safes
	'A failing operation is still included': {
		say: 'Mesmo que esta operação falhe, ela ainda é incluída na blockchain e as taxas são pagas.',
		means: 'Uma falha desfaz só os efeitos, não as taxas.'
	},
	'Refused by the EntryPoint, then run without it': {
		say: 'O EntryPoint recusou esta operação; o que vem a seguir é a operação executada diretamente, sem ele.',
		means:
			'Enviada como está, ela não seria executada, a menos que o que falhou seja algo que só um bundler fornece.'
	},
	Validation: {
		say: 'Esta operação não passa na validação do EntryPoint.',
		means:
			'Uma operação que não passa nessa validação não é executada; o Elume a executou sem a validação, como aproximação.'
	},
	'User operation execution context': {
		say: 'Esta simulação é executada de um jeito um pouco diferente de um bundle real.',
		means:
			'O chamador é o mesmo de um bundle real, mas o remetente da transação e o limite de gás são aproximados.'
	},
	'Safe execution context': {
		say: 'A simulação executou isto como o próprio Safe.',
		means: 'Como na blockchain, quem faz a chamada é o Safe.'
	},
	'Approvals assumed': {
		say: 'A simulação supõe que os outros proprietários aprovaram.',
		means:
			'Um Safe precisa da aprovação de proprietários suficientes; aqui isso é suposto, não conferido com assinaturas reais.'
	},
	'Approvals given as approved hashes': {
		say: 'A simulação fornece as aprovações dos proprietários de outra forma.',
		means:
			'Para o Safe, dá no mesmo; um guard que lê os bytes das assinaturas pode notar a diferença.'
	},
	DELEGATECALL: {
		say: 'Isso executa outro código como se fosse o seu próprio Safe.',
		observer: 'Isso executa outro código como se fosse o próprio Safe do remetente.',
		means: 'Esse código ganha controle total sobre o armazenamento e os ativos do Safe.'
	},
	'DELEGATECALL to {}': {
		say: (v) => `Isso executa o código do contrato ${v.args[0]} como se fosse o seu próprio Safe.`,
		observer: (v) =>
			`Isso executa o código do contrato ${v.args[0]} como se fosse o próprio Safe do remetente.`,
		means:
			'Uma DELEGATECALL executa o código de destino dentro do Safe, com as permissões do próprio Safe.'
	},
	'DELEGATECALL, emulated': {
		say: 'A simulação executa o código de destino como o Safe de forma aproximada, não exatamente como o Safe faria.',
		means:
			'Alguns detalhes podem ser diferentes da execução real: o chamador que esse código vê, o código do Safe lido de dentro da chamada e, em volta dela, as verificações, o guard e o reembolso do Safe.'
	},
	'A DELEGATECALL that reads as a token call': {
		say: 'Isso parece uma transferência de token, mas executa outro código como o próprio Safe.',
		means:
			'O nome da função é só um nome; o que é executado é o código de destino, e ele pode usar tudo o que o Safe tem.'
	},
	'The Safe would not execute it as signed': {
		say: 'O Safe não executaria esta transação do jeito que ela foi assinada.',
		means:
			'Por exemplo, o nonce dela já foi usado; por isso nada foi simulado e nenhum efeito é mostrado.'
	},
	"The Safe's implementation changes": {
		say: 'Isso substitui o código que o seu Safe executa.',
		observer: 'Isso substitui o código que o Safe do remetente executa.',
		means: 'A partir daí, o novo código decide tudo o que o Safe faz.'
	},
	"What the Safe's call does": {
		say: 'O Elume não conseguiu resumir esta transação do Safe em poucas ações claras.',
		means: 'O relatório completo no modo Pro lista o que se sabe sobre ela.'
	},
	'Whether the nonce is current': {
		say: 'O Elume não conferiu se o nonce desta transação do Safe é o atual.',
		means: 'Se for um nonce futuro, a assinatura ainda pode ser usada depois.'
	},
	'Who owns the Safe': {
		say: 'O Elume não conferiu se você é proprietário deste Safe nem quantos proprietários precisam assinar.',
		observer:
			'O Elume não conferiu se o remetente é proprietário deste Safe nem quantos proprietários precisam assinar.',
		means: 'Desta vez, isso não foi lido da blockchain.'
	},
	'What the delegatecall does beyond one run': {
		say: 'O que esse código faz em outras situações, esta simulação não tem como mostrar.',
		means: 'A simulação o executou uma vez, sobre o estado de um único bloco.'
	},
	'Who signs it': {
		say: 'A solicitação não diz quem a assina.',
		means:
			'Por isso, não dá para saber aqui se quem assina é dono dos ativos ou recebe o que a operação paga.'
	},
	"The verifying contract (not Permit2's canonical address)": {
		say: 'O contrato que valida esta assinatura não está no endereço oficial do Permit2.',
		means:
			'Ela usa o formato do Permit2, mas indica outro endereço para validá-la; o código desse endereço decide o que a assinatura pode fazer.'
	},
	'What is signed': {
		say: 'O Elume não conseguiu determinar exatamente o que é assinado.',
		means:
			'A exportação não informa qual é o Safe nem em qual rede ele está, e o resumo (digest) que os proprietários assinam depende dos dois.'
	},
	'Not compiled locally': {
		say: 'O código-fonte do contrato não foi recompilado no seu navegador para conferência.',
		means:
			'A verificação da própria plataforma de código-fonte é aceita aqui como ela informa, sem ser reproduzida.'
	},
	"Called function, per {}'s ABI": {
		say: (v) => `A função chamada, lida com a ABI fornecida por ${v.args[0]}.`,
		means: 'A interface vem dessa plataforma: é o que ela informa, sem reprodução aqui.'
	},
	"Arguments, per {}'s ABI": {
		say: (v) => `Os argumentos, lidos com a ABI fornecida por ${v.args[0]}.`,
		means: 'Os tipos e nomes deles vêm dessa plataforma: é o que ela informa.'
	},
	'Universal Router commands': {
		say: 'Uma lista de comandos do roteador da Uniswap, lida com a tabela de comandos publicada pela Uniswap.',
		means: 'Se o contrato executa os comandos como a tabela diz, isso depende do código dele.'
	},
	'V4 swap actions are listed by name only': {
		say: 'As ações de troca da V4 aparecem só pelo nome; os parâmetros delas não são lidos.',
		means: 'Quanto cada ação troca, e para quem, não é lido aqui.'
	},
	'Run through the EntryPoint': {
		say: 'Esta simulação executou a operação pelo EntryPoint, como um bundler faria.',
		means: 'Então as verificações do EntryPoint (assinatura, taxas) também foram executadas.'
	},
	'An authorization would be skipped': {
		say: 'A assinatura, o nonce ou a rede desta autorização não batem: a rede a ignora, e nada é delegado.',
		means:
			'A rede só aplica autorizações em que a assinatura, o nonce e a rede batem; qualquer outra é ignorada.'
	},
	'An authorization is skipped': {
		say: 'Na simulação, a rede ignorou esta autorização: a conta não foi delegada.',
		means: 'Uma autorização ignorada não muda o código da conta; o resto da transação é executado.'
	},
	'Whether an authorization applies is not determined': {
		say: 'O Elume não conseguiu determinar se esta autorização entra em vigor.',
		means:
			'Isso depende da assinatura, do nonce da conta no momento e da rede, e nem tudo foi conferido aqui.'
	},
	'An authorization valid on every chain': {
		say: 'Esta autorização vale em todas as redes.',
		means:
			'O chain ID dela é 0: em qualquer rede EVM em que o nonce da conta bata, a mesma assinatura delega a conta.'
	},
	'An address fails its checksum': {
		say: 'Um endereço da solicitação não passa na verificação de maiúsculas e minúsculas (checksum).',
		means:
			'Um erro de digitação ou uma edição manual pode causar isso; o endereço é lido como está escrito, mas não se sabe se é o pretendido.'
	},
	'The account does not answer as a Safe': {
		say: 'Esta conta não responde como um Safe.',
		means:
			'Uma transação do Safe assinada para ela só é executada se ela for um Safe (ou funcionar como um); os efeitos aqui são emulados como se fosse.'
	},
	'No approval answered': {
		say: 'O Elume não conseguiu ler se estes itens estão aprovados para o contrato que executa a ordem.',
		means:
			'O contrato não respondeu à consulta de aprovação, então não se sabe se os itens podem ser movimentados.'
	},
	'No code at a listed address': {
		say: 'Este endereço está na lista do Elume, mas não há código nele nesta rede.',
		means: 'Aqui ele não é o contrato listado, então nenhum nome é atribuído a ele.'
	},
	'Read at the latest block, not the position asked for': {
		say: 'Este contrato foi lido no bloco mais recente, não no bloco pedido.',
		means:
			'Não foi possível ler aquele bloco, então o código e o estado podem ser diferentes dos que a simulação usou.'
	},
	'The message mentions what a transaction would': {
		say: 'O texto da mensagem fala de coisas que só uma transação faz (uma transferência, uma aprovação).',
		means:
			'Assinar uma mensagem não movimenta nada por si só; não se sabe o que quem tiver a assinatura vai fazer com ela.'
	},
	'The order cannot be filled yet': {
		say: 'O que a ordem entrega não está aprovado para o Seaport (ou o conduit dele), então ela ainda não pode ser executada.',
		means:
			'Enquanto essa aprovação não for dada, os itens não podem ser movimentados, então a ordem não pode ser executada do jeito que as coisas estão.'
	},
	'What accepts this signature': {
		say: 'O Elume não tem como saber o que aceita esta assinatura.',
		means:
			'A assinatura de uma mensagem é validada por qualquer código ou serviço a que ela for entregue; a solicitação não diz qual.'
	},
	'Where this signature is used': {
		say: 'O Elume não tem como saber onde esta assinatura vai ser usada.',
		means:
			'A menos que o texto dela diga, a assinatura de uma mensagem não está presa a nenhum site, contrato ou rede.'
	},
	'The offerer does not own an offered item': {
		say: 'O signatário não é proprietário de um dos itens que esta ordem entrega.',
		means:
			'Enquanto isso não mudar, esse item não pode ser movimentado, então a ordem não pode ser executada do jeito que as coisas estão.'
	},
	ABI: {
		say: 'Nenhuma interface (ABI) foi encontrada para este contrato, então a chamada não pode ser lida item por item.',
		means:
			'Uma ABI lista as funções e os argumentos de um contrato; sem ela, só resta o seletor da função.'
	},
	// Simulation
	'Fees, nonce and block': {
		say: 'A simulação não cobra taxas e não confere o nonce.',
		means:
			'Uma transação real também paga gás; o horário do bloco e dados parecidos vêm do bloco em que o estado foi lido.'
	},
	'What a simulation cannot promise': {
		observerMeans:
			'Saldos, preços, permissões de gasto e transações que entrarem antes desta podem mudar o resultado.',
		say: 'A blockchain pode mudar antes de isto ser incluído, então o resultado pode ser outro.',
		means:
			'Saldos, preços, permissões de gasto e transações que entrarem antes da sua podem mudar o resultado.'
	},
	"Events are the tokens' own account": {
		say: 'As transferências de token mostradas são o que os contratos dos tokens informam.',
		means: 'Um contrato pode informar qualquer coisa; as mudanças de ETH vêm da própria simulação.'
	},
	'Other events': {
		say: 'A transação também deixa registros que não são eventos padrão de token.',
		means: 'O que eles possam informar não é mostrado aqui.'
	},
	'Assets leave your account and nothing comes back': {
		say: 'Ativos saem da sua conta e nada volta.',
		observer: 'Ativos saem da conta do remetente e nada volta.',
		means: OUTFLOW
	},
	"Assets leave the sender's account and nothing comes back": {
		say: 'Ativos saem da conta do remetente e nada volta.',
		means: OUTFLOW
	},
	'Assets leave the Safe and nothing comes back': {
		say: 'Ativos saem do Safe e nada volta.',
		means: OUTFLOW
	},
	'The simulation is incomplete': {
		say: 'A simulação não terminou, então nenhum resultado é mostrado.',
		means: 'O Elume prefere não mostrar nada a mostrar metade de um resultado.'
	},
	'The chain could not be read': {
		say: 'O Elume não conseguiu ler da blockchain o que precisava.',
		means: 'Por isso, nenhuma resposta parcial é mostrada.'
	},
	'Whether assets move: the simulation did not run': {
		say: 'Nenhuma simulação foi executada, então não se sabe se ativos se movimentam.',
		means: 'A solicitação não indica uma rede, e nenhuma foi escolhida.'
	},
	'What the request moves when it runs': {
		say: 'Isso é o que os dados da solicitação indicam, não o que a execução mostra.',
		means: 'A simulação não mostra isso, então só os dados da solicitação são lidos.'
	},
	'Sends tokens': {
		say: 'Isso envia tokens para outro endereço.',
		means: 'Foi reconhecido pelo seletor como uma transferência padrão de token.'
	},
	'Which tokens these are': {
		say: 'O Elume não leu os nomes nem as casas decimais destes tokens.',
		means: 'Por isso, os valores aparecem em unidades brutas (sem casas decimais).'
	}
};
