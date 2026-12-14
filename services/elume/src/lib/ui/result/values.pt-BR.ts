/**
 * As respostas fixas e os formatos de frase do núcleo, em português do Brasil: a chave é o inglês
 * do próprio núcleo (`{}` são os valores dele), e cada valor é o modelo que a página mostra
 * (`{v0}`, `{v1}`… os valores, na ordem).
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_PT_BR = {
	'yes: signed and sent to the network': 'sim: assinada e enviada à rede',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'não informado: um objeto de transação sozinho não diz se ela é enviada ou só assinada',
	succeeds: 'bem-sucedida',
	'reverts: Error("{}")': 'reverte: Error("{v0}")',
	none: 'nenhum',
	'{} bytes': '{v0} bytes',
	'{}': '{v0}',
	'not set': 'não definido',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'não: o código não tem DELEGATECALL, então só executa o próprio código',
	'EIP-1967 proxy: runs the code of {}': 'proxy EIP-1967: executa o código de {v0}',
	'Safe proxy: runs the code of {}': 'proxy do Safe: executa o código de {v0}',
	'every argument of the call is shown or marked hidden by the descriptor':
		'o descritor mostra cada argumento da chamada ou o marca como oculto',
	'every argument of the message is shown or marked hidden by the descriptor':
		'o descritor mostra cada argumento da mensagem ou o marca como oculto',
	'has code': 'tem código',
	'no code': 'sem código',
	'{}: has code': '{v0}: tem código',
	'{}: no code': '{v0}: sem código',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:sem alteração para a sua conta: nesta execução, nem o saldo nativo nem nenhum saldo de token lido (cada token citado por um evento da execução) muda|observer:sem alteração para a conta do remetente: nesta execução, nem o saldo nativo nem nenhum saldo de token lido (cada token citado por um evento da execução) muda}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'sem alteração para o Safe: nesta execução, nem o saldo nativo nem nenhum saldo de token lido (cada token citado por um evento da execução) muda',
	'none: read as a transaction because it has {}': 'nenhum: lida como transação porque tem {v0}',
	'none: read as an EIP-7702 authorization because it has {}':
		'nenhum: lida como autorização EIP-7702 porque tem {v0}',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0} Define em {v3} o limite de gastos de {v1} para os tokens do remetente no contrato {v2}, na prática sem limite ({v4} unidades brutas ou mais): a partir daí, {v1} pode transferi-los a qualquer momento, até a permissão de gasto ser usada por completo ou revogada. A função é identificada pelo seletor de {v5} bytes como {v6}; outra função poderia ter o mesmo seletor, e é o código do contrato que decide o que ela faz.',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'O Elume está configurado para aceitar a verificação do serviço em vez de compilar: a verificação ({v1}) e a ABI do serviço {v0} são aceitas com base só no que ele diz, sem reprodução aqui.',
	'not on any list': 'não está em nenhuma lista',
	'not checked: {} could not be loaded ({}: no list files here)':
		'não conferido: não foi possível carregar {v0} ({v1}: não há arquivos de lista aqui)',
	'{} serves verified sources': '{v0} fornece código-fonte verificado',
	'no verified sources found': 'nenhum código-fonte verificado encontrado',
	'as {} serves it, not reproduced ({} functions)':
		'como o serviço {v0} fornece, sem reprodução ({v1} funções)',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0} bytes, como o serviço de RPC do Elume retornou (sem comprovação)',
	"none, as returned by Elume's RPC service (not proven)":
		'nenhum, como o serviço de RPC do Elume retornou (sem comprovação)',
	'Deployer: {} sent the creation transaction': 'Implantador: {v0} enviou a transação de criação',
	'Age: created {} days ({} blocks) before block {}':
		'Idade: criado {v0} dias ({v1} blocos) antes do bloco {v2}',
	'Code: a contract ({} bytes of code)': 'Código: um contrato ({v0} bytes de código)',
	'Code: no code at this block: an account': 'Código: nenhum neste bloco (é uma conta)',
	'Nonce: {} transactions sent': 'Nonce: {v0} transações enviadas',
	'Native balance: {} wei': 'Saldo nativo: {v0} wei',
	'Name: {}': 'Nome: {v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus: a GoPlus não ativa nenhum dos indicadores para este endereço',
	'Name not known: Blockscout gives it no name':
		'Sem nome: o Blockscout não dá nome a este endereço',
	'Name not known: Blockscout: HTTP {}': 'Nome não determinado (o Blockscout respondeu HTTP {v0})',
	'Name not known: Blockscout: no answer in time':
		'Nome não determinado (o Blockscout não respondeu a tempo)',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'o implantador {v0}: sem nome no Blockscout',
	"Transactions: {} or more (Blockscout's first page)":
		'Transações: {v0} ou mais (primeira página do Blockscout)',
	'answered ({})': 'respondeu ({v0})',
	'Token holdings: no ERC-20 tokens':
		'Tokens do endereço: nenhum token ERC-20 listado pelo explorador',
	'First transaction: {} in block {} ({})': 'Primeira transação: {v0} no bloco {v1} ({v2})'
} satisfies ValueTemplates;
