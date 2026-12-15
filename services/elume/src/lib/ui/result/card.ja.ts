/**
 * カードの言葉（日本語のテンプレート。`card.ts` が値を入れます）。行ラベルは 内容／相手／シミュレーション
 * （確定済みなら再実行）／その後。`change` は「{whose}」の直後に続く部分で、助詞から始まります
 * （「このアカウントの所有者の一覧に0x…を追加」）。
 */
import type { CardTemplates } from './card.ts';

export const CARD_JA = {
	titleAs: {
		RunCodeAs: '{safe|true:Safeとしてコードを実行|false:別のアカウントとしてコードを実行}',
		CallAs: '{safe|true:Safeに代わって呼び出し|false:別のアカウントに代わって呼び出し}'
	},
	payments: '{n}件の支払い',
	total: '合計',
	gives: '{some|true:渡すもの（{n}個）：|false:渡すもの：}',
	gets: '受け取るもの',
	moreGroups: '{tokens|true:ほか{n}件|false:ほか{n}件のコレクション}',
	details: '内訳',
	less: '閉じる',
	whose:
		'{whose|safe:Safeの{slot}|you:{@who|signer:このアカウントの{slot}|observer:送信者のアカウントの{slot}}|other:{short}の{slot}}',
	byEvent: 'コントラクトが発行したイベントによると、',
	agrees: '上の「内容」と同じ',
	agreesLead:
		'{@who|signer:シミュレーション|observer:再実行}の結果は、1行目に書かれているとおりです',
	deadlinePassed: 'その時刻はすでに過ぎています',
	signInNoExpiry:
		'メッセージに有効期限の記載がなく、このサインインを終わらせるものはメッセージの中にありません',
	otherLoses: '再実行で{account}が失うもの：',
	notExecuted: '判定できません：この呼び出しは実行されていません（ステップ②を参照）',
	cannotSend:
		'このままでは、ノードが実行前にこのトランザクションを拒否します。送信できず、手数料もかかりません。',
	walletAmount: '金額',
	walletToken: 'トークンコントラクト',
	messageFrame: '署名するメッセージ（リクエストに書かれたままで、Elumeの言葉ではありません）：',
	hiddenChars:
		'このメッセージには、見えない文字や文字の向きを変える文字が含まれています。以下では\\u…のエスケープ表記で示しています。',
	signInDomain:
		'サイト名はメッセージに書かれているだけです。どのサイトが要求しているかはElumeからは見えません（ウォレットからは見えます）',
	failsReason: '失敗：コントラクトが示した理由',
	argCount: '引数{n}個 ›',
	change: {
		add: 'に{value}を追加',
		remove: 'から{value}を削除',
		grant: 'を{value}に付与',
		revoke: 'を{value}から取り消し',
		change: {
			both: 'を{before}から{after}に変更',
			after: 'を{after}に変更',
			before: 'を{before}から変更',
			none: 'を変更'
		},
		transfer: {
			both: 'を{before}から{after}へ移転',
			after: 'を{after}へ移転',
			before: 'を{before}から移転',
			none: 'を移転'
		}
	},
	delegate: '委任先',
	moreTokens: 'ほか{n}個のトークン',
	moreMembers: 'ほか{n}件',
	balanceUnread: '{token}の残高を読み取れませんでした',
	notObserved: 'シミュレーションでは確認されませんでした',
	observed: 'シミュレーションでは{amount}',
	firstSeen: '最初の記録は{n}ブロック前（作成の記録は見つかりませんでした）',
	title: {
		AuthorizeTransfer: '送付の認可',
		CancelAuthorization: '送付の認可の取り消し',
		SignForContract: 'コントラクト向けの署名',
		ApproveSafeMessage: 'Safeメッセージへの署名',
		AllowUnlimited: '承認',
		AllowUpTo: '承認',
		AllowAll: 'すべてを承認',
		AllowOnce: '1回限りの承認',
		AllowMany: '承認',
		AllowManyUnlimited: '承認',
		Revoke: '承認の取り消し',
		SendAsset: '送付',
		SendMany: '送付',
		ReceiveAsset: '受取',
		Swap: 'スワップ',
		Order: '注文',
		OrderMany: '注文',
		HandControl: '管理権限の引き渡し',
		NameDelegate: '委任先の指定',
		DelegateAccount: 'アカウントの委任',
		RunCodeAs:
			'{@who|signer:このアカウントとしてコードを実行|observer:送信者のアカウントとしてコードを実行}',
		CallAs: '{@who|signer:このアカウントに代わって呼び出し|observer:送信者に代わって呼び出し}',
		CallFunction: 'コントラクトの呼び出し',
		CallUnknown: 'コントラクトの呼び出し',
		Deploy: 'コントラクトのデプロイ',
		SignIn: 'サインイン',
		SignMessage: 'メッセージへの署名',
		SignRawHash: 'ハッシュ値そのものへの署名',
		Hook: 'フック',
		Unclear: '未分類',
		DescribedCall: 'コントラクトの呼び出し'
	},
	unlimited: '無制限',
	labels: {
		content: '内容',
		party: '相手',
		sim: '{@who|signer:シミュレーション|observer:再実行}',
		later: 'その後'
	},
	role: {
		Spender: '承認先',
		Operator: 'オペレーター',
		Recipient: '受取人',
		Via: '経由',
		Site: 'サイト',
		contract: 'コントラクト',
		to: '宛先'
	},
	sender: { signer: '{@who|signer:署名者|observer:送信者}', smartAccount: 'スマートアカウント' },
	noSender: {
		signer:
			'{@who|signer:リクエストに署名者の記載がありません|observer:リクエストに送信者の記載がありません}',
		smartAccount: 'リクエストにスマートアカウントの記載がありません'
	},
	unknownCall: '識別できなかった関数',
	identifying: '識別中…',
	call: '{fn}の呼び出し',
	batchTitle: '{n}件の呼び出しを順に実行',
	callN: '呼び出し{n}',
	you: '{@who|signer:このアカウント|observer:送信者}',
	expired: '期限切れ（{time}）',
	neverExpires: '有効期限なし',
	until: '{time}まで',
	delegationStays: [
		'呼び出しは失敗しますが、委任は反映されます。以後、このアカウントは次のアドレスのコードを実行します：',
		'',
		'呼び出しは失敗しますが、委任は反映されます。以後、このアカウントは委任先のアドレスのコードを実行します'
	],
	callPlain: '呼び出し',
	authored: '表示定義ファイルの作成者による文言（原文のまま）',
	callAccount: '{named|true:スマートアカウントの{fn}を呼び出し|false:スマートアカウントの呼び出し}',
	claimMark: '自己申告',
	claimTitle: 'トークン自身が名乗るシンボル（symbol()の値）で、リストによるものではありません',
	claimSay:
		'自己申告：このシンボルはトークンコントラクト自身が名乗っているもの（symbol()の値）で、照会したどのリストにもこのアドレスは載っていません。どのコントラクトでも同じシンボルを名乗れます。',
	implementationPoint:
		'実行されると、{account}は実装コントラクトを{implementation}に切り替えます。以後はそのコードがこのアカウントとして実行され、アカウントとその保有資産すべてを制御します。',
	signerDelegated: [
		'{@who|signer:このアカウントは現在|observer:送信者のアカウントは現在}',
		'のコードを実行しています（EIP-7702の委任）'
	],
	failFee:
		'{@who|signer:それでも送信した場合、失敗してもガス代はかかります|observer:同じ呼び出しで新しいトランザクションを送ると失敗しますが、ガス代はかかります}',
	lowBitsYou:
		'{@who|signer:このアカウント（この数値の末尾20バイトがこのアカウントのアドレスです）|observer:送信者（この数値の末尾20バイトが送信者のアドレスです）}',
	amountPending: '金額は未確定：どのトークンかはネットワークによって決まります',
	refusedUndetermined:
		'判定できません：シミュレーションでこのリクエストは拒否されたため、拒否された時点より後の処理は結果に含めていません',
	precompile:
		'{address}はプリコンパイル（{name}）です。そこで実行されるのは組み込みのコードで、ほかのコードはデプロイできません',
	laterNoCodeAt:
		'には、読み取ったブロックの時点でこのチェーン上にコードがありません。コードのないアカウントでも、誰かがその秘密鍵を持っていればこの承認を使えます。また、今後そこにコードがデプロイされる可能性もあります',
	unresolved: '単位は判定できません・最小単位で{raw}',
	fieldWarning:
		'{kind|Other:表示定義ファイルの注記：{code}|UnknownAddress:アドレスの名前を解決できませんでした|UnknownToken:トークンを識別できませんでした|UnknownChain:チェーンを識別できませんでした|UnknownEncoding:エンコーディングを識別できませんでした|UnknownNftCollection:NFTコレクションを識別できませんでした|UnknownBlock:ブロックを識別できませんでした|other:{raw}}',
	laterNoCode:
		'この承認に含まれるアドレスには、読み取ったブロックの時点でこのチェーン上にコードがありません。コードのないアカウントでも、誰かがその秘密鍵を持っていればこの承認を使えます。また、今後そこにコードがデプロイされる可能性もあります',
	cleaning: {
		removed: '非表示の文字や表示方向を変える文字を削除しました：{chars}',
		cut: '長すぎるため短縮しました（元は{n}文字）',
		charSep: '、',
		sep: '／'
	}
} satisfies CardTemplates;
