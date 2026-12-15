/**
 * 確定済みのトランザクションのカードで使う言葉（日本語のテンプレート。`mined-card.ts` が値を入れます）。
 * 日本語には大文字・小文字がないため、`{status}` はそのままの形で文中に置きます。
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_JA = {
	status: {
		Succeeded: '成功',
		Failed: '失敗',
		Pending: '保留中',
		NotRead: 'レシート未取得'
	},
	fee: 'ガス代：{fee}',
	moment: {
		before: 'ブロックに取り込まれる直前の状態で実行',
		blockStart:
			'ブロック{block}の開始時点の状態で実行（それより前の{n}件のトランザクションは反映していません）',
		unread: '取り込まれる直前の状態を読み取れませんでした',
		now: '最新の状態（ブロック{block}）で実行'
	},
	preface:
		'このトランザクションはすでにブロック{block}に取り込まれています（{status}）。ナンス{nonce}は使用済みのため、このままでは再送信できません。同じ呼び出しを繰り返すと失敗する場合があります。',
	rerun: {
		matches: 'チェーン上の結果と一致',
		matchesGasNotCompared: 'チェーン上と同じ結果（ガスは比較していません）',
		notReproduced:
			'再実行はチェーン上の結果を再現していません。上の変化は再実行の結果で、実際に起きたこととは異なる場合があります',
		gasDiffers:
			'ガスがチェーン上と異なります（ここでは{run}、チェーン上では{chain}）。再実行は厳密ではありません',
		blockStart:
			'取り込まれる直前の状態では実行していません。結果がチェーン上と異なる場合があります',
		notCompared: 'チェーン上の結果とは比較していません',
		original: 'チェーン上での元のトランザクション：{status}'
	},
	receiptDetails: 'レシートの詳細'
} satisfies MinedCardTemplates;
