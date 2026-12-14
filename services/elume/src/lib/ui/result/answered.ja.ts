/**
 * 型付きの事実で答えられた一般的な記述を、日本語のページがどう言うか。
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_JA = {
	plainTransfer: {
		noCode:
			'コールデータがないため、関数は指定されていません。受取人には読み取ったブロックの時点でコードがありません（通常のアカウント）。受け取るときにコードは実行されません。',
		contract:
			'コールデータがないため、関数は指定されていません。受取人はコントラクトです。受け取るときにはそのreceiveまたはfallbackのコードが実行されますが、そのコードは確認していません。',
		unknown:
			'コールデータがないため、関数は指定されていません。受取人がコントラクトであれば、受け取るときにそのreceiveまたはfallbackのコードが実行されます。この点は確認していません。'
	}
} satisfies AnsweredText;
