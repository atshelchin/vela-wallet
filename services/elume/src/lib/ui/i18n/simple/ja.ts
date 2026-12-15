/**
 * シンプル表示の日本語：図のまわりの短い言葉、ネットワークの選択、エラー画面、ツール。
 * 文そのものはコアのブリーフ（src/lib/brief/words.ja.ts）から作られます。
 */
import { sayIn } from '#lib/locale/text/say.ts';
import type { SimpleMessages } from './types.ts';

export const simpleJa: SimpleMessages = {
	code: 'ja',
	mode: { label: '表示', simple: 'シンプル', pro: '詳細' },
	native: (s) => (s ? `${s}（このチェーンのネイティブコイン）` : 'ネイティブコイン'),
	nativeAlone: 'ネイティブコイン',
	/** An array argument by its length ("3 items"). */
	arrayItems: (n) => sayIn('ja', '{n}項目', { n }),
	tokenPending: 'トークン（名前を読み込み中）',
	kindPlain: {
		Transaction: 'トランザクション',
		'Typed data (EIP-712)': '署名するメッセージ',
		'Message (personal_sign)': '署名するメッセージ',
		'Raw signature (eth_sign)': '署名するメッセージ',
		'ERC-4337 user operation': 'スマートアカウントの操作',
		'Batch of calls (EIP-5792)': '呼び出しの一括実行',
		'EIP-7702 authorization': 'EIP-7702の委任'
	},
	backToSimple: 'シンプル表示に戻る',
	safeLater: {
		revoke: '署名するだけでは何も変わりません。Safeが実行した時点で、権限が取り消されます。',
		grant: '署名するだけでは何も変わりません。Safeが実行した時点で、権限が有効になります。',
		control: '署名するだけでは何も変わりません。Safeが実行した時点で、管理権限が引き渡されます。',
		moves: '署名するだけでは何も変わりません。Safeが実行した時点で、資産が動きます。'
	},
	safe: 'Safe ',
	standing: {
		expired: (d) =>
			`この署名は有効期限が切れています${d ? `（期限：${d}）` : ''}。現在のチェーンの状態では、もう使えません。`,
		nonceUsed: 'この署名のナンスはすでに使われています。現在のチェーンの状態では、もう使えません。',
		// The core's reason is English: in Japanese it stays in Pro.
		notYet: (why) =>
			why
				? `この署名は、まだ有効ではありません（${why}）。`
				: 'この署名は、まだ有効ではありません。',
		ignored: () => 'この委任はネットワークに無視され、有効になりません（理由は下記）。',
		reasons: {
			NoApprovalToPermit2: '署名者は、このトークンの使用をPermit2にまだ承認していません',
			NoApprovalToConduit: '渡す資産の使用が、Seaport（またはそのconduit）にまだ承認されていません',
			NotOwner: 'このアカウントはこれらのアイテムを所有していません',
			EarlierNonce: 'それより前のナンスの署名が、まだ使われていません'
		},
		was: '署名の内容：',
		ifEffective: '有効になった場合：',
		caption: {
			Expired: '期限切れ：もう使えません',
			NonceUsed: 'ナンス使用済み：もう使えません',
			NotYetEffective: 'まだ有効ではありません',
			Ignored: 'ネットワークに無視されます'
		}
	},
	skipped: (w) =>
		({
			simulated: '今回はシミュレーションを実行していません（理由は詳細表示にあります）。',
			read: '今回はチェーンから何も読み取っていません（理由は詳細表示にあります）。',
			checked: '今回はコントラクトを確認していません（理由は詳細表示にあります）。',
			rendered: '今回は表示定義ファイルを使っていません（理由は詳細表示にあります）。'
		})[w],
	moreItems: (n) => `このリクエストには、ほかに${n}件の項目があります`,
	fewer: '閉じる',
	watch: '確認しておきたい点',
	moreArgs: (n) => `ほか${n}個の引数`,
	watchMore: (n) => `ほか${n}件`,
	means: 'どういうことか',
	unsure: (n) => `Elumeが判定できていないこと：${n}件`,
	checking: '確認中です。結果が変わる場合があります。',
	howKnown: 'この情報の根拠',
	failsCaption: '失敗します',
	unglossedUnknown: (n) =>
		n === 1
			? 'うち1件は、まだわかりやすい説明がありません。詳細表示でご覧ください'
			: `うち${n}件は、まだわかりやすい説明がありません。詳細表示でご覧ください`,
	signingMovesNothing: '署名するだけでは資産は動きません',
	noBrief:
		'この記録にはシンプル表示用の説明がありません。記録した時点のElumeは、まだこの説明を作っていませんでした。',
	unglossed: (n) =>
		n === 1
			? 'わかりやすい説明が用意されていない検出結果が、ほかに1件あります'
			: `わかりやすい説明が用意されていない検出結果が、ほかに${n}件あります`,
	raw: {
		raw: '元のリクエスト',
		reading: 'Elumeの読み取り',
		label: '表示',
		formatted: '貼り付けたままの内容を、読みやすく整形',
		expand: '展開',
		collapse: '折りたたむ',
		copy: 'リクエストをコピー',
		typed: '構造化データ（展開）',
		typedNote:
			'同じメッセージを、読みやすいようにインデントし直しただけです。params内の構造化データのテキストを解析し、出力し直しています。',
		copyTyped: '構造化データをコピー'
	},
	legend: {
		solid: '実線：トランザクションがブロックに取り込まれた時点で起きること',
		dashed: '破線：後から起こりうること'
	},
	flow: {
		label: '資産と権限の流れ',
		you: '署名者',
		yourAccount: 'このアカウント',
		yourAsset: (s) => `このアカウントの${s}`,
		ownedAsset: (o, s) => `${o}の${s}`,
		someone: '別のアドレス',
		anyone: '注文に応じる相手（誰でも）',
		newContract: '新しいコントラクト',
		canUse: '使用可能',
		unlimited: '無制限',
		upTo: (a) => `最大${a}`,
		forever: '期限なし',
		until: (d) => `${d}まで`,
		once: '1回限り',
		control: '管理権限',
		signIn: 'サインイン',
		signature: '署名',
		call: '呼び出し',
		deploy: 'デプロイ',
		revoke: '権限の取り消し',
		about: '約',
		atLeast: '最低',
		nothingMoves: '署名した時点では、このアカウントから何も出ていきません。',
		nothingMovesAccount: '実行した時点では、そのアカウントから何も出ていきません。',
		hookBefore: '取引の前',
		hookAfter: '取引の後',
		runsCode: '自身の権限でコードを実行',
		items: (n, k) => (k ? `${n}個（${k}コレクション）` : `${n}個`),
		knownCaption: {
			listed: '登録どおりのコード',
			differs: '登録とは異なるコード',
			source: 'ソースコード上の名前',
			unnamed: 'Elumeが把握していないアドレス'
		}
	},
	network: {
		ask: 'このリクエストにはネットワークの指定がありません。シミュレーションするネットワークを選んでください',
		anyChain:
			'この委任の認可はチェーンIDが0です。アカウントのナンスが一致するすべてのネットワークで有効です。シミュレーションするネットワークを選んでください',
		more: 'もっと見る',
		fewer: '閉じる',
		other: 'その他',
		chainId: 'チェーンID',
		rpc: 'RPC URL（任意）',
		run: 'シミュレーションする',
		last: (name) => `前回：${name}`,
		useLast: (name) => `${name}でシミュレーションする`,
		change: '変更',
		chosen: (name) => `選択したネットワーク：${name}`,
		linked: (name) => `開いたリンクで指定されたネットワーク：${name}`,
		recorded: (name) => `記録時のネットワーク：${name}`,
		badChain: 'チェーンIDは数字で入力してください',
		search: 'ネットワーク名またはチェーンIDで検索',
		noMatch: 'その名前のネットワークは見つかりませんでした。下にチェーンIDを入力してください',
		notListed:
			'一覧にない場合は、ネットワークのチェーンIDを入力してください（ウォレットのネットワーク設定で確認できます）。',
		loading:
			'ネットワークの一覧を読み込み中です。Elumeが対応しているネットワークはすでに検索できます。',
		unreachable:
			'ネットワークの一覧を読み込めなかったため、Elumeが対応しているネットワークだけを検索します。それ以外のネットワークは、下にチェーンIDを入力してください。',
		closest: '名前が完全に一致するネットワークは見つかりませんでした。最も近いもの：',
		testnet: 'テストネット',
		notRuled: (name) =>
			`Elumeには${name}独自のルールがないため、現在のイーサリアムのルールでシミュレーションし、その旨を表示します。`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: 'このリクエストは途中で切れているか、壊れています',
				body: 'ウォレットからコピーしたリクエストのように始まっていますが、最後まで読み取れません。もう一度、全体をコピーしてください。',
				whole: true
			},
			'Not a request': {
				title: 'リクエストではありません',
				body: 'Elumeが読み取るのは、ウォレットからコピーしたトランザクションまたは署名リクエスト1件（JSONのデータ）です。',
				whole: true
			},
			'Not a signature request': {
				title: 'このメソッドは署名を求めていません',
				body: '署名も送信も求めないメソッドです。Elumeが読み取るのは、トランザクション、構造化データの署名、メッセージ、ユーザーオペレーションです。'
			},
			'Malformed parameters': {
				title: 'パラメータを読み取れません',
				body: 'メソッドは認識できましたが、パラメータが不足しているか、形式が正しくありません。'
			},
			'Not a request Elume reads': {
				title: 'Elumeが認識できないオブジェクトです',
				body: '"method"がなく、トランザクション、呼び出しの一括実行（wallet_sendCalls）、EIP-712の構造化データ、ユーザーオペレーション、Safeトランザクションのエクスポートのいずれにも当てはまりません。',
				whole: true
			},
			'This batch of calls cannot be read': {
				title: 'この呼び出しの一括実行を読み取れません',
				body: 'ウォレットの呼び出しの一括実行（wallet_sendCalls）のようですが、一部に誤りがあります。',
				whole: true
			},
			'More than one way to read it': {
				title: 'このオブジェクトには複数の読み方があります',
				body: 'どの種類のリクエストかが書かれておらず、複数の形式に当てはまるため、Elumeは推測しません。"method"を含むリクエスト全体を貼り付けてください。'
			},
			'Calldata only': {
				title: 'コールデータだけです',
				body: '送り先のコントラクトアドレスが含まれていません。そのアドレスを加えるとトランザクションとして読み取れます。署名者も加えると、シミュレーションもできます。',
				whole: true
			},
			'A raw transaction': {
				title: '署名済みのrawトランザクションです',
				body: '署名済みのrawトランザクションは、まだ読み取れません。代わりに、ウォレットからコピーしたトランザクションのデータ（JSON）を貼り付けてください。'
			}
		},
		original: '詳しい理由（英語の原文）',
		to: '送り先（コントラクトアドレス）',
		from: '署名者（任意。シミュレーションに使います）',
		wrap: 'トランザクションとして読み取る',
		badAddress: 'アドレスは「0x」に続く16進数40桁で入力してください',
		example: '例を見る',
		selector: (s) => `関数番号${s}で始まっています。`,
		arg: (n) => `引数${n}`,
		decoded: (sig, from) =>
			`${from}によると、${sig}と読み取れます（送り先のコントラクトがわからないため、実際に何をするかはわかりません）：`,
		standing: {
			Reproduced: 'Elumeで再現したコントラクトのソースコード',
			Channel: '取得元が公開しているコントラクトのインターフェース',
			Database: '関数シグネチャのデータベース（同じ番号が別の関数を指す場合があります）',
			ListedCode: 'Elumeが登録しているプロトコルのコード'
		},
		notRequest: {
			address: {
				title: 'これはアドレスで、リクエストではありません',
				body: 'アドレスだけでは署名するものがないため、ここで読み取れる内容はありません。'
			},
			key: {
				title: '秘密鍵のように見えます',
				body: '0xの付かない16進数64桁で、秘密鍵が表示されるときの形式です。秘密鍵であれば、ここも含めてどこにも貼り付けないでください。秘密鍵を持つ人は、そのアカウントを操作できます。Elumeが秘密鍵を求めることはなく、この内容もどこにも送信していません。',
				lookup: 'トランザクションハッシュとして調べる'
			},
			oddHex: {
				title: 'この16進数は途中で切れています',
				body: '桁数が奇数です。1バイトは2桁なので、一部が欠けています。もう一度、全体をコピーしてください。'
			},
			text: {
				title: 'これはテキストで、ウォレットからコピーしたリクエストではありません',
				body: 'このテキストにメッセージとして署名するようサイトから求められている場合は、そのメッセージとしてElumeで読み取れます。',
				signer: '署名を求められているアカウント（自分のアドレス）',
				signerNamed:
					'テキストにこのアドレスが書かれています。別のアカウントで署名を求められている場合は変更してください。',
				inspect: '署名するメッセージとして確認する',
				developers:
					'開発者向け：JSON、16進数、トランザクションハッシュ、エクスプローラーのリンクのいずれでもありません。'
			},
			reads:
				'Elumeが読み取れるのは、ウォレットからコピーしたリクエスト、トランザクションハッシュ（0xと16進数64桁）、またはエクスプローラー上のトランザクションへのリンクです。'
		}
	},
	glossary: { close: '閉じる', terms: 'この画面の用語：' },
	copyJson: 'レポートのJSONをコピー',
	block: (n) => `ブロック${n}の後の状態`,
	blockBefore: (b, i, p) =>
		i === 0
			? `ブロック${b}の最初のトランザクションの直前の状態${p ? `（親ブロック${p}）` : ''}`
			: `ブロック${b}の${i + 1}番目のトランザクション（インデックス${i}）の直前の状態${p ? `（親ブロック${p}）` : ''}`,
	jsonCopied: 'コピーしました',
	jsonWhat: 'レポートのJSON'
};
