/**
 * 確定済みのトランザクションについて、ページ自身が使う言葉（日本語）。
 */
import type { MinedWords } from './mined.ts';

export const MINED_JA = {
	onChain: 'チェーン上',
	moment: '時点',
	before: 'ブロックに取り込まれる直前',
	now: '今送信した場合',
	switchLabel: '再実行で読み取る時点',
	lookup: 'ハッシュで照会したトランザクション',
	choose: '照会するネットワークを選択',
	switchExplain:
		'Elumeはこのトランザクションを再実行して説明します。「ブロックに取り込まれる直前」は当時のチェーンの状態で再現し、「今送信した場合」は現在のチェーンの状態で試します。',
	nextStep:
		'このアカウントが今も与えている承認を確認したり、承認を取り消したりするには、ウォレットの承認一覧か、ブロックエクスプローラーのトークン承認ページでこのアドレスを調べてください。',
	recordedCase: 'Elumeには、このトランザクションをもとに作った記録済みの事例があります。',
	openCase: '事例を開く'
} satisfies MinedWords;
