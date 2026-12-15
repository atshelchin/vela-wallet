/**
 * 概要（カード）の決まった言葉（日本語のテンプレート。`words.ts` が値を入れます）。
 */
import type { OverviewTemplates } from './words.ts';

export const OVERVIEW_JA = {
	what: '{@who|signer:署名する内容|observer:このトランザクションが求めた内容}',
	now: '{@who|signer:シミュレーション|observer:再実行}',
	later: 'その後',
	grade: { fact: '事実', simulation: 'シミュレーション', claim: '主張', interpretation: '推定' },
	offChain: '署名するだけでは、チェーン上では何も変わりません',
	ai: 'AIによる説明',
	aiUnbacked: '照らし合わせられる実行結果がありません',
	aiRunning: '説明を作成中…',
	aiRunningFor: '説明を作成中…{s}秒',
	aiEnglish: '原文（英語）',
	aiUnverified: '今回は確認の取れた説明を作成できませんでした。ポイントは消費していません。',
	aiNothingToAdd:
		'カードと各ステップですべて示しているため、AIが補足することはありません。ポイントは消費していません。',
	aiNoCode:
		'このリクエストはコントラクトを呼び出さないため、AIが読むコードがなく、補足することもありません。ポイントは消費していません。',
	aiNoTopic:
		'カードと各ステップですべて示しているため、AIが補足することはありません。ポイントは消費していません。',
	aiNoSource:
		'{contract}のソースコードを入手できないため、AIが確かめられるコードがなく、補足はありません。ポイントは消費していません。',
	aiPlain: 'ひとことで言うと',
	aiFromSource: 'ソースコードから',
	aiSupplementNone: {
		no_source: '{contract}のソースコードを入手できないため、ソースコードからの補足はありません。',
		nothing_new: 'AIはソースコードを読みましたが、カードにない内容は見つかりませんでした。'
	},
	aiDisclaimer: 'AIが書いた説明で、誤りを含むことがあります。カードの内容を優先してください。',
	aiBasis: '根拠',
	aiBasisKind: { card: 'カード', simulation: 'シミュレーション', source: 'ソースコード' },
	aiBasisCall: '呼び出し{k}',
	aiBasisColon: '：',
	aiBasisFoot: '{model}が作成し、別のモデルと所定のルールで、すべての記述を確認しています。',
	aiAgain: '{free|true:もう一度説明する|false:もう一度説明する・{n}ポイント}',
	aiAgainTitle:
		'説明をもう一度作成し、この説明を新しいものに置き換えます。ポイントは新しい説明ができた場合にだけ消費します。',
	aiExhausted:
		'本日はこのリクエストの説明を作成できませんでした。明日もう一度お試しください。ポイントは消費していません。',
	aiConflict: 'AIがソースコードから読み取った内容は、カードの推定と異なります。',
	aiConflictCard: '上の一文はAIによるソースコードの読み取りです。カードの推定は次のとおりです：',
	aiNothingNew:
		'AIが内容を読んだ結果、カードと各ステップの内容に補足することはありませんでした。ポイントは消費していません。',
	aiRejected:
		'モデルが書いた内容が確認を通らなかったため、表示していません。ポイントは消費していません。',
	aiNoService:
		'今回はAIサービスから応答がなかったため、説明はありません。ポイントは消費していません。',
	aiRefused:
		'AIサービスが現在このリクエストを受け付けていないため、説明はありません。ポイントは消費していません。',
	aiBroken: 'AIによる説明を表示できませんでした。レポートには影響ありません。',
	explainLink: 'わかりやすく説明する',
	notHappening: 'リクエストが行おうとしている内容で、今回のシミュレーションでは起きません',
	same: '成功（上記のとおり）',
	recorded: '記録済み',
	example: '例',
	chainTag: { chosen: '選択済み', link: 'リンクから', recorded: '記録済み' },
	changeNetwork: 'ネットワークを変更',
	chainClaim: 'ネットワーク名はチェーンディレクトリによる主張です'
} satisfies OverviewTemplates;
