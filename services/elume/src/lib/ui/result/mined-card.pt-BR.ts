/**
 * As palavras do cartão para uma transação já confirmada, em português do Brasil (modelos que
 * `mined-card.ts` liga). `{status|…}` é a palavra de status em minúsculas, no meio da frase.
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_PT_BR = {
	status: {
		Succeeded: 'Bem-sucedida',
		Failed: 'Falhou',
		Pending: 'Ainda não confirmada',
		NotRead: 'Recibo não lido'
	},
	fee: 'taxa de rede: {fee}',
	moment: {
		before: 'no estado logo antes da confirmação',
		blockStart:
			'no estado do início do bloco {block} (sem aplicar {n|one:a transação anterior|many:as {n} transações anteriores|other:as {n} transações anteriores})',
		unread: 'não foi possível ler o estado logo antes da confirmação',
		now: 'no estado mais recente (bloco {block})'
	},
	preface:
		'Já confirmada no bloco {block} ({status|Succeeded:bem-sucedida|Failed:falhou|Pending:ainda não confirmada|NotRead:recibo não lido}); o nonce {nonce} já foi usado, então ela não pode ser enviada de novo como está, e repetir a chamada pode falhar.',
	rerun: {
		matches: 'igual ao resultado na rede',
		matchesGasNotCompared: 'mesmo resultado que na rede (gás não comparado)',
		notReproduced:
			'A reexecução não reproduz o resultado da rede: as alterações acima são as da reexecução e podem ser diferentes do que aconteceu',
		gasDiffers:
			'O gás é diferente do da rede: {run} aqui, {chain} na rede; a reexecução não é exata',
		blockStart:
			'Não executada no estado logo antes da confirmação: o resultado pode ser diferente do da rede',
		notCompared: 'Não comparado com o resultado da rede',
		original:
			'resultado da transação original na rede: {status|Succeeded:bem-sucedida|Failed:falhou|Pending:ainda não confirmada|NotRead:recibo não lido}'
	},
	receiptDetails: 'Detalhes do recibo'
} satisfies MinedCardTemplates;
