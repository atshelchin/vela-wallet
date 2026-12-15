/**
 * 金額として読んだ引数（ステップ①とカード）の日本語：最小単位での金額と、そう読んだ理由。
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_JA = {
	raw: '{at|true:トークン{token}：|false:}{n}、小数点以下の桁数（decimals）は判定できません',
	because: {
		out: 'シミュレーションで、このトークンがちょうどこの額、{@who|signer:このアカウント|observer:送信者のアカウント}から出ていきました',
		in: 'シミュレーションで、このトークンがちょうどこの額、{@who|signer:このアカウント|observer:送信者のアカウント}に入りました',
		least: 'シミュレーションで受け取った額と照らし合わせて読んでいます（最低受取額の引数）'
	}
} satisfies InferredText;
