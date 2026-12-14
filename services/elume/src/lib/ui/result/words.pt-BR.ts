/**
 * As palavras fixas do resumo em português do Brasil (modelos que `words.ts` liga). Os graus são
 * Fato, Simulação, Declaração e Inferência; a explicação da IA nunca diz se é para assinar.
 */
import type { OverviewTemplates } from './words.ts';

export const OVERVIEW_PT_BR = {
	what: '{@who|signer:O que você está assinando|observer:O que esta transação pedia}',
	now: '{@who|signer:Simulação|observer:Reexecução}',
	later: 'Depois',
	grade: {
		fact: 'Fato',
		simulation: 'Simulação',
		claim: 'Declaração',
		interpretation: 'Inferência'
	},
	offChain: 'Assinar, por si só, não muda nada na blockchain',
	ai: 'Explicação da IA',
	aiUnbacked: 'não há resultado de execução para conferir',
	aiRunning: 'Explicando…',
	aiRunningFor: 'Explicando… {s} s',
	aiEnglish: 'original em inglês',
	aiUnverified: 'Nenhuma explicação pôde ser conferida desta vez; nenhum ponto foi usado.',
	aiNothingToAdd:
		'O cartão e as etapas já dizem tudo; não há nada para a IA acrescentar aqui. Nenhum ponto foi usado.',
	aiNoCode:
		'Esta solicitação não chama nenhum contrato, então não há código para a IA ler nem nada a acrescentar. Nenhum ponto foi usado.',
	aiNoTopic:
		'O cartão e as etapas já dizem tudo; não há nada para a IA acrescentar aqui. Nenhum ponto foi usado.',
	aiNoSource:
		'O código-fonte do contrato {contract} não está disponível, então a IA não tem código para conferir e não acrescenta nada. Nenhum ponto foi usado.',
	aiPlain: 'Em palavras simples',
	aiFromSource: 'Pelo código-fonte',
	aiSupplementNone: {
		no_source:
			'O código-fonte do contrato {contract} não está disponível, então nada é acrescentado a partir dele.',
		nothing_new: 'A IA leu o código-fonte e não encontrou nada que o cartão já não diga.'
	},
	aiDisclaimer:
		'Explicação escrita por IA; pode conter erros. Em caso de divergência, vale o cartão.',
	aiBasis: 'Fontes',
	aiBasisKind: { card: 'Cartão', simulation: 'Simulação', source: 'Código-fonte' },
	aiBasisCall: 'Chamada {k}',
	aiBasisColon: ': ',
	aiBasisFoot:
		'Escrita por {model}; um segundo modelo e um conjunto de regras conferiram cada afirmação.',
	aiAgain:
		'{free|true:Explicar de novo|false:Explicar de novo · {n|=0:nenhum ponto|one:{n} ponto|many:{n} pontos|other:{n} pontos}}',
	aiAgainTitle:
		'Refaz a explicação e substitui esta pela nova; os pontos só são usados se uma nova explicação for gerada.',
	aiExhausted:
		'Não foi possível gerar uma explicação para esta solicitação hoje; você pode tentar de novo amanhã. Nenhum ponto foi usado.',
	aiConflict: 'O que a IA leu no código-fonte é diferente da interpretação do cartão.',
	aiConflictCard:
		'A linha acima é a leitura que a IA fez do código-fonte; a interpretação do cartão é:',
	aiNothingNew:
		'A IA leu e não encontrou nada a acrescentar além do cartão e das etapas. Nenhum ponto foi usado.',
	aiRejected:
		'O que o modelo escreveu não passou na conferência, por isso não é mostrado. Nenhum ponto foi usado.',
	aiNoService:
		'O serviço de IA não respondeu desta vez, então não há explicação. Nenhum ponto foi usado.',
	aiRefused:
		'O serviço de IA recusou o pedido por enquanto, então não há explicação. Nenhum ponto foi usado.',
	aiBroken: 'Não foi possível mostrar a explicação da IA; o relatório não é afetado.',
	explainLink: 'Explicar em linguagem simples',
	notHappening: 'o que a solicitação tenta fazer; nesta simulação, isso não acontece',
	same: 'bem-sucedida, como acima',
	recorded: 'gravado',
	example: 'exemplo',
	chainTag: { chosen: 'escolhida', link: 'do link', recorded: 'gravada' },
	changeNetwork: 'Trocar de rede',
	chainClaim: 'O nome da rede é o que diz um diretório de redes'
} satisfies OverviewTemplates;
