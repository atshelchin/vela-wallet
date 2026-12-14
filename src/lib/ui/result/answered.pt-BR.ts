/**
 * Uma afirmação genérica respondida por um fato tipado, como a página em português do Brasil a diz.
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_PT_BR = {
	plainTransfer: {
		noCode:
			'Não há dados da chamada, então nenhuma função é indicada. O destinatário não tem código no bloco lido (é uma conta): nenhum código é executado quando ele recebe.',
		contract:
			'Não há dados da chamada, então nenhuma função é indicada. O destinatário é um contrato: mesmo assim, o código receive ou fallback dele é executado quando ele recebe; esse código não foi conferido.',
		unknown:
			'Não há dados da chamada, então nenhuma função é indicada. Se o destinatário for um contrato, mesmo assim o código receive ou fallback dele é executado; isso não foi conferido.'
	}
} satisfies AnsweredText;
