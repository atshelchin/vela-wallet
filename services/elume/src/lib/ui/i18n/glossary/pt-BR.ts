/**
 * Glossário do modo simples (português do Brasil): o termo aparece com sublinhado pontilhado no
 * modo simples, e um toque abre ali mesmo duas linhas sobre ele. `forms` são as formas em que ele
 * aparece no texto (as mais longas primeiro, palavra inteira, sem diferenciar maiúsculas); `say`
 * diz o que ele é e o que ele permite, nunca um julgamento nem um conselho.
 *
 * Os termos são os do glossário da localidade (docs/locales/style/pt-BR.md §3): permissão de
 * gasto, sem limite, assinatura, contrato, simulação, ordem, conta inteligente, taxa de rede…
 */
import type { Glossary } from './types.ts';

export const glossaryPtBr: Glossary = {
	allowance: {
		forms: [
			'permissão de gasto',
			'permissões de gasto',
			'limite de gastos',
			'permissão',
			'aprovação'
		],
		say: 'Deixa outro endereço movimentar um token seu sem pedir de novo. Vale até ser usada por completo, expirar ou ser revogada por você.'
	},
	unlimited: {
		forms: ['qualquer valor', 'sem limite'],
		say: 'A permissão não tem teto de valor: tudo o que você tiver desse token, agora ou depois, pode ser movimentado.'
	},
	permit2: {
		forms: ['Permit2'],
		say: 'Contrato da Uniswap que concentra as permissões de gasto num só lugar. Os apps pedem que você o aprove uma vez; depois, outros movimentam tokens por ele com uma assinatura.'
	},
	signature: {
		forms: ['assinatura', 'assinaturas', 'assinar'],
		say: 'Confirmação de um conteúdo feita com a sua chave. A assinatura não precisa ir para a blockchain, mas quem a tiver pode usá-la para fazer o que ela autoriza.'
	},
	contract: {
		forms: ['contrato inteligente', 'contrato', 'contratos'],
		say: 'Um programa na blockchain. O que ele faz é decidido pelo código; o nome é só o que ele diz de si mesmo.'
	},
	proxy: {
		forms: ['proxy'],
		say: 'Contrato que guarda o endereço de outro código e executa esse código a cada chamada. Quem o administra pode trocar esse endereço, então o comportamento pode mudar depois.'
	},
	hook: {
		forms: ['hook', 'hooks'],
		say: 'Chamada extra anexada a uma ordem da CoW, executada automaticamente antes ou depois da troca. O que ela faz depende do contrato chamado.'
	},
	simulation: {
		forms: ['simulação', 'simulada', 'simulado'],
		say: 'A solicitação executada antes numa cópia do estado atual da blockchain, para ver o que acontece. Quando ela for enviada, a blockchain já pode ter mudado.'
	},
	order: {
		forms: ['ordem', 'ordens'],
		say: 'Uma oferta de troca assinada: o que você entrega e o mínimo que recebe de volta. Outra pessoa pode executá-la até o prazo final.'
	},
	settlement: {
		forms: ['contrato de liquidação', 'liquidação'],
		say: 'O contrato que executa uma ordem: ele retira o que você entrega e paga o que você recebe.'
	},
	reactor: {
		forms: ['reactor'],
		say: 'O contrato por meio do qual a UniswapX executa as ordens. Ele calcula as transferências a partir da ordem e valida a sua assinatura.'
	},
	safe: {
		forms: ['Safe'],
		say: 'Carteira multiassinatura: os ativos ficam num contrato, e um número definido de proprietários precisa concordar antes de qualquer movimentação.'
	},
	smartAccount: {
		forms: ['conta inteligente', 'contas inteligentes'],
		say: 'Conta controlada por código de contrato. Como ela executa uma operação depende do código da própria conta.'
	},
	entryPoint: {
		forms: ['EntryPoint'],
		say: 'O contrato de entrada comum às contas inteligentes. Os bundlers entregam a ele operações de usuário; ele valida cada uma e depois a executa.'
	},
	delegatecall: {
		forms: ['DELEGATECALL'],
		say: 'Executa o código de outro contrato como o chamador, com os direitos e ativos dele. O Safe agrupa chamadas assim via MultiSend; apontada para outro código, dá a ele controle total do Safe.'
	},
	eip7702: {
		forms: ['EIP-7702'],
		say: 'Atualização da rede que permite a uma conta comum delegar a execução ao código de um contrato. Com a delegação ativa, esse código pode controlar tudo o que a conta tem.'
	},
	nonce: {
		forms: ['nonce'],
		say: 'Número de uso único em cada assinatura ou transação. Um número já usado não pode ser usado de novo, então a mesma assinatura não pode ser reaproveitada.'
	},
	deadline: {
		forms: ['data de validade', 'prazo final', 'prazo'],
		say: 'O último momento em que uma assinatura ou ordem pode ser usada. Depois disso, a blockchain a recusa.'
	},
	minimum: {
		forms: ['mínimo que aceita', 'mínimo'],
		say: 'O menor valor que você aceita receber numa troca. Se o preço mudar, a troca ainda acontece desde que você receba pelo menos esse valor.'
	},
	quote: {
		forms: ['cotação', 'cotado', 'cotada'],
		say: 'A estimativa do app sobre quanto a troca devolve, gravada na solicitação. Não é uma promessa.'
	},
	gas: {
		forms: ['taxa de rede', 'taxas', 'gás'],
		say: 'O que a rede cobra para executar uma transação, pago em ETH (ou na moeda nativa da rede).'
	},
	source: {
		forms: ['código-fonte', 'códigos-fonte'],
		say: 'O código de um contrato como as pessoas o escrevem. Só quando ele está publicado e corresponde ao código na blockchain dá para ler o que o contrato faz.'
	},
	descriptor: {
		forms: ['descritor', 'descritores'],
		say: 'Arquivo (ERC-7730) que diz como uma carteira deve mostrar uma chamada a um contrato. Diz o que quem o escreveu declara, não algo derivado do código.'
	},
	explorer: {
		forms: ['explorador de blocos', 'explorador'],
		say: 'Site que mostra endereços, transações e contratos na blockchain (Etherscan, Blockscout). O que ele mostra é o que ele declara.'
	},
	block: {
		forms: ['bloco', 'blocos'],
		say: 'Um conjunto de transações na blockchain, gerado a cada poucos segundos. Uma simulação lê o estado em um bloco.'
	},
	universalRouter: {
		forms: ['Universal Router'],
		say: 'O contrato por onde o app da Uniswap faz as trocas. Ele só retira de você o que pede a troca que você envia.'
	},
	implementation: {
		forms: ['contrato de implementação', 'implementação'],
		say: 'O código que uma conta proxy (um Safe, um contrato atualizável) executa. Quem o define decide o que a conta faz, com tudo o que ela guarda.'
	},
	delegate: {
		forms: ['do delegado', 'ao delegado', 'o delegado', 'um delegado', 'Delegado'],
		say: 'Endereço autorizado a agir por uma conta dentro de um protocolo (tomar empréstimo, resgatar, mover posições), até onde o código desse protocolo permite.'
	},
	attested: {
		forms: ['não atestado', 'atestado'],
		say: 'Atestado: um auditor em quem você confia assinou uma declaração que respalda o descritor (ERC-8176). Não atestado: qualquer um pode tê-lo publicado; leia como o que o autor afirma.'
	},
	selector: {
		forms: ['seletor de função', 'seletor'],
		say: 'Os 4 primeiros bytes de uma chamada, que indicam a função. Funções diferentes podem ter o mesmo, então um nome tirado só dele é uma suposição.'
	},
	sourcify: {
		forms: ['Sourcify'],
		say: 'Serviço público que guarda o código-fonte publicado de contratos, conferido com o código que está na blockchain.'
	},
	abi: {
		forms: ['ABI'],
		say: 'A lista das funções de um contrato e dos argumentos delas, usada para ler uma chamada. Vem junto com o código-fonte publicado.'
	}
};
