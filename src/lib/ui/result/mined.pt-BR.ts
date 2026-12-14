/**
 * As palavras da própria página sobre uma transação já confirmada, em português do Brasil.
 */
import type { MinedWords } from './mined.ts';

export const MINED_PT_BR = {
	onChain: 'Na rede',
	moment: 'Momento',
	before: 'Logo antes da confirmação',
	now: 'Se enviada agora',
	switchLabel: 'Estado lido pela reexecução',
	lookup: 'Uma transação buscada pelo hash',
	choose: 'Escolha a rede em que procurar',
	switchExplain:
		'O Elume executa esta transação de novo para explicá-la: “Logo antes da confirmação” a reexecuta na blockchain como ela estava então; “Se enviada agora” a testa na blockchain como ela está hoje.',
	nextStep:
		'Para ver o que esta conta ainda permite hoje, ou para revogar uma permissão, procure o endereço dela na lista de aprovações da sua carteira ou na página de aprovações de tokens de um explorador de blocos.',
	recordedCase: 'O Elume tem um caso gravado, montado a partir desta transação.',
	openCase: 'Abrir o caso'
} satisfies MinedWords;
