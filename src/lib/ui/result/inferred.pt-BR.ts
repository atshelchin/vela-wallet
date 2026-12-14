/**
 * Um argumento lido como valor (etapa ① e o cartão), em português do Brasil: o valor em unidades
 * brutas, e por que ele é lido assim.
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_PT_BR = {
	raw: '{n}{at|true: do token no endereço {token}|false:}; as casas decimais dele não foram determinadas',
	because: {
		out: 'na execução, exatamente este valor desse token saiu {@who|signer:da sua conta|observer:da conta do remetente}',
		in: 'a execução movimentou exatamente este valor desse token para {@who|signer:a sua conta|observer:a conta do remetente}',
		least: 'comparado com o que a execução recebeu (o argumento de valor mínimo a receber)'
	}
} satisfies InferredText;
