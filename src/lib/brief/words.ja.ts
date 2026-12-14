/**
 * シンプル表示の日本語：文、キャプション、条件をすべてテンプレート（src/lib/locale/text/template.ts）
 * として持ち、`variants.ts` が選んで値を入れます。視点の選択（`{@who|signer:…|observer:…}`）で、
 * これから署名する人に向けた言い方（主語を省く）と、送信済みのトランザクションについての言い方
 * （「送信者」、過去形）を分けます。値は名詞句として差し込まれ、助詞はテンプレート側が付けます。
 * 文は「です・ます」、ラベルとキャプションは体言止め、理由の位置に入る語句は普通体です。
 */
import type { BriefTemplates } from './templates.ts';

export const BRIEF_JA = {
	w: {
		noone: 'この行では示されていないアドレス（ステップ①を参照）',
		tokens: 'トークン',
		you: '{@who|signer:このアカウント|observer:送信者}',
		yourAccount: '{@who|signer:このアカウント|observer:送信者のアカウント}',
		balanceAt:
			'{@who|signer:アドレス{at}のトークンのうち、{owned|true:{owner}|false:このアカウント}の保有分{all|true:すべて|false:}|observer:アドレス{at}のトークンのうち、{owned|true:{owner}|false:送信者}の保有分{all|true:すべて|false:}}',
		assets: '資産',
		thisAccount: '{safe|true:このSafe|false:そのアカウント}',
		nativeNote: 'ネイティブコイン：そのチェーン固有のコイン（ネットワークは未指定）',
		prose: '{text}（英語の原文）',
		sep: '・',
		contains: '含まれる内容（いずれも実行されません）：',
		notHappening: 'リクエストが行おうとしている内容で、今回のシミュレーションでは起きません',
		customError: 'カスタムエラー{name}',
		near: '{hasDiff|true:{near}（{diff}）|false:{near}}',
		nearDiff: '{wei|true:{units} wei|false:最小単位で{units}}{less|true:少ない|false:多い}',
		callIndex: '呼び出し{n}',
		verbatim: '{text}（Elumeの英語表記のまま）',
		owned: '{owner}の{asset}',
		yours: '{@who|signer:このアカウントの{asset}|observer:送信者の{asset}}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{digits}{hasAsset|true:（{asset}の最小単位）|false:（最小単位）}',
		unlimited: '無制限',
		safe: 'Safe {address}',
		tokenPending: 'トークン（名前を読み込み中）',
		tokenAt: 'アドレス{address}のトークン',
		tokensAt: 'アドレス{address}のトークン',
		describedBy:
			'出典：{via|true:このプロキシが実行する実装コントラクト向けの|false:}表示定義ファイル（ERC-7730、{hasOwner|true:作成者：{owner}|false:作成者の記載なし}）・{attested|true:裏付けあり|false:裏付けなし}',
		field: '{label}：{value}',
		unresolved: '単位は判定できません（最小単位での値：{raw}）',
		undisplayed: '表示定義ファイルが表示しない引数：{names}',
		notEffective: '現時点では有効ではありません',
		controlAny: '管理設定',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:{target}へのDELEGATECALL{named|true:（{name}）|false:}|named:{target}の{name}を呼び出し|selector:{target}を呼び出し（セレクタからは{name}と解釈）|other:{target}を呼び出し}',
		payment: '{to}へ{amount}',
		payments: '{list}{hasMore|true:／ほか{more}件|false:}',
		giveMany: '{asset} ×{n}',
		gives: '{list}{more|=0:|other:、ほか{more}種類}',
		proceed: '{to}へ{amount}{hasShare|true:（{share}）|false:}',
		itemsAbove: '上記の資産',
		aSource: '取得元',
		explorerName: '{name}（ブロックエクスプローラーでの名前）',
		tagged: '{tag}',
		sentence: '{x}'
	},
	join: {
		writes: {
			sep: '。',
			last: '{head}。{last}'
		},
		changes: '、',
		split: '、',
		subjects: '、',
		times: '／',
		args: '、',
		allowances: '／',
		names: '、',
		payments: '／',
		gives: '、',
		proceeds: '／',
		lead: '。',
		syms: '、',
		each: '、'
	},
	allow: {
		unlimitedCapped:
			'{@who|signer:{whom}が{owned|true:{owner}|false:このアカウント}から事実上無制限の額（最大{amount}）を使えるよう承認します。|observer:このトランザクションで、{whom}が{owned|true:{owner}|false:送信者}から事実上無制限の額（最大{amount}）を使えるよう承認しました。}',
		upToCapped:
			'{@who|signer:{whom}が{owned|true:{owner}|false:このアカウント}から最大{amount}を使えるよう承認します。|observer:このトランザクションで、{whom}が{owned|true:{owner}|false:送信者}から最大{amount}を使えるよう承認しました。}',
		unlimitedAll:
			'{@who|signer:{whom}が{unnamed|true:{balance}|false:{asset}}を無制限に使えるよう承認します。|observer:このトランザクションで、{whom}が{unnamed|true:{balance}|false:{asset}}を無制限に使えるよう承認しました。}',
		upToAll:
			'{@who|signer:{whom}が{unnamed|true:{balance}|false:{asset}}を{hasAmount|true:無制限に|false:}使えるよう承認します。|observer:このトランザクションで、{whom}が{unnamed|true:{balance}|false:{asset}}を{hasAmount|true:無制限に|false:}使えるよう承認しました。}',
		allNote: '数量：{amount}',
		all: '{@who|signer:{whom}が{unnamed|true:{balance}を|false:{asset}をすべて}動かせるよう承認します。|observer:このトランザクションで、{whom}が{unnamed|true:{balance}を|false:{asset}をすべて}動かせるよう承認しました。}',
		onceAny:
			'{@who|signer:{whom}が{asset}を1回限り、額の上限なく引き出せるようにします。|observer:このトランザクションで、{whom}が{asset}を1回限り、額の上限なく引き出せるようにしました。}',
		onceUpTo:
			'{@who|signer:{whom}が{owned|true:{owner}|false:このアカウント}から最大{amount}を1回限り引き出せるようにします。|observer:このトランザクションで、{whom}が{owned|true:{owner}|false:送信者}から最大{amount}を1回限り引き出せるようにしました。}',
		once: '{@who|signer:{whom}が{asset}を1回限り引き出せるようにします。|observer:このトランザクションで、{whom}が{asset}を1回限り引き出せるようにしました。}',
		revokeNote: '承認額を{amount}に設定',
		revoke:
			'{@who|signer:{asset}について、{whom}への承認を取り消します。|observer:このトランザクションで、{asset}について{whom}への承認を取り消しました。}'
	},
	run: {
		unread: '{token}の残高（読み取れず）',
		balances: '残高：{list}',
		changesInAll: '変化は合計{n}件',
		changesIn: '変化の対象：{owner}',
		controlAny: 'アカウントが実行するコード、またはアカウントの管理者を変更します',
		grants: '承認{n}件',
		grant:
			'{unlimited|true:有効な承認：{unnamed|true:{symbol}|false:{hasSymbol|true:{symbol}|false:トークン}}（無制限）|false:{hasAmount|true:有効な承認：{amount}|false:{hasSymbol|true:有効な承認：{symbol}|false:有効な承認あり}}}{hasSpender|true:（承認先：{spender}）|false:}',
		readBack: '再読み取りした承認額：{amount}',
		revocations: '取り消しは合計{n}件',
		revoked:
			'承認を取り消し：{hasSpender|true:{spender}|false:承認先}は{hasSymbol|true:{symbol}|false:このトークン}を使えなくなります',
		nonce:
			'署名のナンス{n}：{used|yes:使用済み（この署名は使えません）|no:未使用|other:使用済みかどうかは判定できません}'
	},
	order: {
		toYou: '{@who|signer:このアカウントへ{n}件|observer:送信者へ{n}件}',
		toOthers: 'ほかのアドレスへ{n}件',
		pays: '注文に応じる相手が支払うもの：{n}件{hasSplit|true:（{split}）|false:}',
		paysSplit: '注文に応じる相手が支払うもの：{split}'
	},
	limits: {
		inlineReason: 24
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:{owner}から{to}へ{what}を送付します。|false:{to}へ{what}を送付します。}|observer:{owned|true:このトランザクションで、{owner}から{to}へ{what}が送付されました。|false:このトランザクションで、{to}へ{what}が送付されました。}}',
		ReceiveAsset:
			'{@who|signer:{hasFrom|true:{from}から|false:}{what}を受け取ります。|observer:このトランザクションで、送信者は{hasFrom|true:{from}から|false:}{what}を受け取りました。}',
		SwapOther: '別のトークン',
		SwapVia: '{via}経由',
		Swap: '{@who|signer:{give}を{get}にスワップします。|observer:このトランザクションで、{give}を{get}にスワップしました。}',
		Order:
			'{@who|signer:{give}を売る注文を出します{hasGet|true:（受け取るもの：{get}）|false:}。|observer:このトランザクションで、{give}を売る注文を出しました{hasGet|true:（受け取るもの：{get}）|false:}。}',
		OrderManyItemsFrom: '{kinds}件のコレクションにまたがる{items}個のアイテム',
		OrderManyItems: '{items}個のアイテム',
		OrderManyAmong: '含まれるもの：{asset}',
		OrderMany:
			'{@who|signer:{what}をまとめて売る注文を出します{hasGet|true:（受け取るもの：合計{get}）|false:}。|observer:このトランザクションで、{what}をまとめて売る注文を出しました{hasGet|true:（受け取るもの：合計{get}）|false:}。}',
		HandControl:
			'{@who|signer:{hasWhose|true:{whose}|false:アカウント}の管理権限を{to}に渡します。|observer:このトランザクションで、{hasWhose|true:{whose}|false:アカウント}の管理権限を{to}に渡しました。}',
		NameDelegate:
			'{@who|signer:{controller}が{hasWhose|true:{whose}|false:このアカウント}に代わって{hasScope|true:{scope}|false:あるコントラクト}で操作できるようにします{hasAmount|true:（最大{amount}）|false:}。|observer:このトランザクションで、{controller}が{hasWhose|true:{whose}|false:送信者}に代わって{hasScope|true:{scope}|false:あるコントラクト}で操作できるようにしました{hasAmount|true:（最大{amount}）|false:}。}',
		DelegateAccountThis: 'このアカウント',
		DelegateAccount:
			'{@who|signer:{hasBefore|true:現在実行している{before}のコードに代えて、|false:}{whose}の管理を{delegate}のコードに委任します{hasN|true:（認可{n}件）|false:}。|observer:このトランザクションで、{hasBefore|true:それまで実行していた{before}のコードに代えて、|false:}{whose}の管理を{delegate}のコードに委任しました{hasN|true:（認可{n}件）|false:}。}',
		AuthorizeTransfer:
			'{@who|signer:{hasOwner|true:{owner}から|false:}{to}への{hasGive|true:{give}の|false:}送付を認可する内容に署名します（EIP-3009）。使えるのは1回だけで、{ends|true:{until}より前に限り有効です|false:有効期限はありません}{hasBy|true:。実行できるのは{by}だけです|false:}。|observer:署名者は、{hasOwner|true:{owner}から|false:}{to}への{hasGive|true:{give}の|false:}送付を認可する内容に署名します（EIP-3009）。使えるのは1回だけで、{ends|true:{until}より前に限り有効です|false:有効期限はありません}{hasBy|true:。実行できるのは{by}だけです|false:}。}',
		CancelAuthorization:
			'{@who|signer:まだ使われていない送付の認可（EIP-3009）を取り消す署名をします。取り消した認可は、その後は使えません。|observer:署名者は、まだ使われていない送付の認可（EIP-3009）を取り消す署名をします。取り消した認可は、その後は使えません。}',
		SignForContract:
			'{hasVerifier|true:{verifier}|false:あるコントラクト}向けの{hasType|true:{type}の|false:}署名です。そのコントラクトが署名を受け取った後に何をするかは、ここでは読み取っていません。',
		ApproveSafeMessage:
			'{named|true:Safe {safe}|false:Safe}は、この{hasType|true:{type}の|false:}メッセージを署名済みとして扱います{hasThreshold|true:（{hasOwners|true:所有者{owners}人中|false:}{threshold}人の署名が必要）|false:}。',
		DescribedMessageUnread:
			'{@who|signer:{hasVerifier|true:{verifier}向けの|false:}{hasType|true:{type}の|false:}メッセージに署名します。誰がこの署名を受け付け、その後に何が起きるかは、Elumeにはわかりません。|observer:署名者は、{hasVerifier|true:{verifier}向けの|false:}{hasType|true:{type}の|false:}メッセージに署名します。誰がこの署名を受け付け、その後に何が起きるかは、Elumeにはわかりません。}',
		PrimaryTypeNote: 'プライマリタイプ：{type}',
		DescribedMessage:
			'表示定義ファイルでは、この署名は「{title}」と表示されます{hasVerifier|true:（対象：{verifier}）|false:}。',
		ValueWord: 'ネイティブコイン',
		ValueToPrecompile:
			'{@who|signer:プリコンパイル{precompile}に{what}を送付します。このアドレスではチェーンに組み込まれたコードが動作しており、ほかのコードはデプロイできません。送付したものは取り戻せません。|observer:このトランザクションで、プリコンパイル{precompile}に{what}が送付されました。このアドレスではチェーンに組み込まれたコードが動作しており、ほかのコードはデプロイできません。送付したものは取り戻せません。}',
		Precompile:
			'相手はプリコンパイル{precompile}です。このアドレスではチェーンに組み込まれたコードが動作しており、ほかのコードはデプロイできません。このアドレスへ送ったコインは取り戻せません。',
		RunCodeAsWithNote: '',
		RunCodeAs:
			'{@who|signer:{code}のコードを、{hasWhose|true:{whose}|false:このアカウント}の権限で実行させます{hasGive|true:（{give}を付けて）|false:}。|observer:このトランザクションで、{code}のコードを{hasWhose|true:{whose}|false:送信者のアカウント}の権限で実行させました{hasGive|true:（{give}を付けて）|false:}。}',
		CallAs:
			'{@who|signer:{hasWhose|true:{whose}から|false:}{to}を呼び出します{hasGive|true:（{give}を付けて）|false:}。|observer:このトランザクションで、{hasWhose|true:{whose}から|false:}{to}を呼び出しました{hasGive|true:（{give}を付けて）|false:}。}',
		CallUnknown:
			'{@who|signer:{to}を呼び出します。何をする呼び出しなのかは、Elumeでは判定できませんでした。|observer:このトランザクションで、{to}を呼び出しました。何をする呼び出しなのかは、Elumeでは判定できませんでした。}',
		CallFunction:
			'{@who|signer:{hasFn|true:{to}の{fn}を呼び出します。|false:{to}を呼び出します。}|observer:{hasFn|true:このトランザクションで、{to}の{fn}を呼び出しました。|false:このトランザクションで、{to}を呼び出しました。}}',
		Deploy:
			'{@who|signer:新しいコントラクト{hasTarget|true:（{target}）|false:}をデプロイします。|observer:このトランザクションで、新しいコントラクト{hasTarget|true:（{target}）|false:}をデプロイしました。}',
		SignInSite: 'あるサイト',
		SignIn:
			'{@who|signer:{hasHost|true:{site}にサインインします。ただし、メッセージに記載されたURIのホストは{host}で、セッションは{host}に対して発行されます。|false:{site}にサインインします。}|observer:{hasHost|true:署名者は{site}にサインインします。ただし、メッセージに記載されたURIのホストは{host}で、セッションは{host}に対して発行されます。|false:署名者は{site}にサインインします。}}',
		SignMessageNote: 'この署名を誰が受け付け、どう使うかは、Elumeにはわかりません',
		SignMessage:
			'{@who|signer:{hasVerifier|true:{verifier}向けの|false:}メッセージに署名します。|observer:署名者は、{hasVerifier|true:{verifier}向けの|false:}メッセージに署名します。}',
		SignRawHashNote:
			'トランザクションまたはSafeトランザクションのハッシュである可能性があり、署名するとそのトランザクションに同意したことになる場合があります',
		SignRawHash:
			'{@who|signer:32バイトの生データに署名します。|observer:署名者は、32バイトの生データに署名します。}',
		Hook: '約定時には、{target}の呼び出しもあわせて実行されます。',
		NothingMoves:
			'{@who|signer:{hasAccount|true:{account}|false:このアカウント}から出ていく資産はありません。|observer:{hasAccount|true:{account}|false:送信者のアカウント}から出ていった資産はありません。}',
		RevertsCall: '呼び出し{n}が失敗',
		Reverts:
			'現在のチェーンの状態でシミュレーションすると、このトランザクションは失敗します{short|true:（{why}）|false:}。',
		Refused: '現在のチェーンの状態では、EntryPointはこのオペレーションを拒否します。',
		SkippedAuthorization:
			'ネットワークはこの委任の認可{hasBy|true:（署名者：{by}）|false:}を適用しないため、反映されません{hasReason|true:（理由：{reason}）|false:}。',
		ExpiredNote: '{time}に期限切れ',
		Expired: 'この署名は有効期限が切れているため、使えません。',
		DomainMismatch:
			'このトークンはこの署名を受け付けません。トークンのドメインセパレーターが、署名したものと一致しません。',
		NonceUsed:
			'この署名のナンスはすでに使われているため、現在のチェーンの状態ではこの署名は使えません。',
		NotYetEffective: 'この署名はまだ有効ではありません{hasReason|true:（{reason}）|false:}。',
		CanMoveOnlyAsNote: '承認額：{amount}',
		CanMoveOnlyAs:
			'{@who|signer:{spender}は、{hasRole|true:{role}|false:このアカウントの資産を単独では動かしません}。|observer:{spender}は、{hasRole|true:{role}|false:送信者の資産を単独では動かしません}。}',
		CanTakeAllUntilRevokedAt:
			'{spender}は、{sig|true:|false:承認が取り消されるまで、}いつでも{balance}を引き出せます。{sig|true:承認を取り消しても、使われる前のこの署名は無効になりません。無効になるのは、期限が切れたときか、そのナンスが使われたときだけです。|false:}',
		CanTakeAllUntilRevoked:
			'{@who|signer:{spender}は、{sig|true:|false:承認が取り消されるまで、}{owned|true:{owner}|false:このアカウント}の{symbol}をいつでもすべて引き出せます。{sig|true:承認を取り消しても、使われる前のこの署名は無効になりません。無効になるのは、期限が切れたときか、そのナンスが使われたときだけです。|false:}|observer:{spender}は、{sig|true:|false:承認が取り消されるまで、}{owned|true:{owner}|false:送信者}の{symbol}をいつでもすべて引き出せます。{sig|true:承認を取り消しても、使われる前のこの署名は無効になりません。無効になるのは、期限が切れたときか、そのナンスが使われたときだけです。|false:}}',
		CanTakeUpToUntil:
			'{@who|signer:この承認が有効な間、{spender}は{owned|true:{owner}|false:このアカウント}から最大{what}を引き出せます。|observer:この承認が有効な間、{spender}は{owned|true:{owner}|false:送信者}から最大{what}を引き出せます。}',
		RevokedCannotMoveAt: '取り消し後は、{whom}は{balance}を動かせなくなります。',
		RevokedCannotMove:
			'{@who|signer:取り消し後は、{whom}は{owned|true:{owner}|false:このアカウント}の{symbol}を動かせなくなります。|observer:取り消し後は、{whom}は{owned|true:{owner}|false:送信者}の{symbol}を動かせなくなります。}',
		CounterpartyUnnamed: 'Elumeは{subject}を把握していません。名前の情報もありません。',
		NoCodeNowMany:
			'{n}件のアドレスには、このブロック時点でコントラクトのコードがありません。今後そこにコードがデプロイされる可能性はあり、それがどのようなコードになるかはElumeにはわかりません。',
		NoCodeNow:
			'{subject}には、このブロック時点でコントラクトのコードがありません。今後そこにコードがデプロイされる可能性はあり、それがどのようなコードになるかはElumeにはわかりません。',
		FirstSeenAt: '初めて確認：{time}',
		BlockReadAt: 'このブロック：{time}',
		NewUnlistedSeen:
			'相手の{subject}は、どのリストにも載っていません。初めて確認されたのはこのブロックの{blocks}ブロック前{hasAbout|true:（約{about}）|false:}で、作成の記録は見つかりませんでした。',
		NewUnlisted:
			'相手の{subject}は、{age|unknown:このブロックの少し前に|zero:このブロックの1日足らず前に|other:このブロックの{days}日前に}デプロイされたもので、どのリストにも載っていません。',
		DelegatedAccountOther: '別のアドレス',
		DelegatedAccount: '{subject}は、コードを{to}に委任しているアカウントです。'
	},
	role: {
		'Amount.Give': '渡すもの：{v}',
		'Amount.Get': '受け取るもの：{v}',
		'Amount.Permitted': '承認額：{v}',
		'Amount.Min': '最低受取額：{v}（コントラクトの引数）',
		'Amount.Max': '支払いは最大{v}',
		'Amount.Quoted': '見積もり：{v}',
		'Amount.Total': '合計{v}',
		'Asset.Give': '渡すもの：{v}',
		'Asset.Get': '受け取るもの：{v}',
		'Asset.Permitted': '対象：{v}',
		'Party.Spender': '承認先：{v}',
		'Party.Recipient': '受取人：{v}',
		'Party.Sender': '送付元：{v}',
		'Party.Operator': 'オペレーター：{v}',
		'Party.Delegate': '委任先：{v}',
		'Party.Controller': '管理権限を得る相手：{v}',
		'Party.Target': '呼び出し先：{v}',
		'Party.Via': '経由：{v}',
		'Party.Verifier': '検証コントラクト：{v}',
		'Party.Site': 'サイト：{v}',
		'Party.Scope': '対象範囲：{v}',
		'Party.Subject': '対象：{v}',
		'Party.PreviousDelegate': '置き換えられる現在の委任先：{v}',
		'Account.Owner': 'アカウント：{v}',
		'Account.Signer': '署名者：{v}',
		'Time.Expires': '有効期限：{v}',
		'Time.UsableUntil': '署名を使えるのは{v}まで',
		'Time.ReadAt': '読み取り日時：{v}',
		'Time.FirstSeen': '初めて確認：{v}',
		'Time.BlockRead': 'このブロック：{v}',
		'Count.Members': '計{v}件',
		'Count.Items': 'アイテム{v}個',
		'Count.Collections': 'コレクション{v}件',
		'Text.Reason': '理由：{v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': '委任先：{v}',
		'Text.EventAmount': 'イベントに記録された額：{v}',
		'Count.CallIndex': '呼び出し{v}',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: '引数：{v}',
		NotRun: 'シミュレーションしていない理由：{v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '引数{v}個',
		'Count.Changes': '変化{v}件',
		'Count.CodeRead': 'コードを読み取ったコントラクト：{v}件',
		'Count.Calls': '呼び出し{v}件',
		'Count.Statements': '項目{v}件',
		'Count.Descriptors': '表示定義ファイル（ERC-7730）{v}件',
		'Count.Generic': 'どのシミュレーションにも共通する制約{v}件',
		'Count.Others': 'ほかの操作{v}件（下のステップに記載）',
		Proceeds: '支払い先：{v}',
		'Text.Function': '関数：{v}',
		'Text.Change': '変化：{v}',
		'Text.Selector': 'セレクタ：{v}',
		Abi: '{v}',
		'Count.TokenClaims': 'トークン自身による記載{v}件',
		'Count.Consideration': '支払いを求められているもの{v}件',
		'Count.ConsiderationToOfferer':
			'{@who|signer:うち{v}件はこのアカウントへ|observer:うち{v}件は送信者へ}',
		'Count.ConsiderationToOthers': 'うち{v}件はほかのアドレスへ',
		'Count.FirstSeenBlocks':
			'初めて確認されたのは{v}ブロック前（作成の記録は見つかりませんでした）',
		'Text.PrimaryType': 'プライマリタイプ：{v}',
		InnerCall: 'Safeトランザクション：{v}',
		SafeVersion: '{v}',
		Balance: '残高の変化：{v}',
		BalanceUnread: '{v}の残高（読み取れず）',
		'Count.AgeDays': 'このブロックの{v}日前にデプロイ',
		Payments: '支払い：{v}',
		Gives: '渡すもの：{v}',
		Control: '管理権限の対象：{v}',
		ControlWrite: '{v}',
		Allowances: '内訳：{v}',
		Described: '表示定義ファイルの記載：{v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: '{v}には、このブロック時点でコードがありません',
		CurrentNonce: 'Safeの現在のナンス：{v}',
		AuthorizationNonce: '署名のナンス：{v}',
		'Party.Caller': '実行できるのは{v}だけ',
		'Time.UsableFrom': '{v}以降に使用可能',
		'Count.Contracts': 'コントラクト{v}件',
		Precompile: 'プリコンパイル：{v}',
		'Text.UriHost': 'URIのホスト：{v}',
		'Count.Threshold': '必要署名数：{v}',
		'Count.Owners': '所有者{v}人',
		'Count.Specific':
			'{v|=0:このリクエスト固有の不明点はありません|other:このリクエスト固有の不明点{v}件}',
		'Count.Cited': '{v|=0:概要で取り上げたものはありません|other:うち{v}件を概要で取り上げています}'
	},
	notRun: {
		NoNetwork: 'ネットワーク未選択',
		Pending: '実行中',
		Failed: '実行できなかった（読み取りの失敗、または確認の打ち切り）',
		NotRunnable: '実行できる呼び出しではない',
		Inconclusive: '結果を確定できなかった'
	},
	namedBy: {
		ElumeTable: '関数と引数はElumeの関数表で解釈',
		SignatureDatabase: '関数名は公開の関数シグネチャのデータベースからの推定',
		ChannelAbi: '関数と引数は取得元が提供するABIで解釈',
		ReproducedAbi: '関数と引数はElumeで再現したソースコードで解釈',
		ListedCode: '関数と引数はElumeが掲載するコントラクトで解釈'
	},
	validation: {
		InsufficientFunds: '送信するアカウントの残高が足りない',
		Nonce: 'ナンスが一致しない',
		GasLimit: 'ガス上限が低すぎる',
		Other: '実行前にネットワークが拒否する'
	},
	skip: {
		BadSignature: '署名から署名者のアドレスを復元できない',
		WrongNonce: 'ナンスが一致しない',
		WrongChain: 'チェーンが一致しない',
		NonceOrCode: 'ナンスが一致しないか、署名したアカウントにすでに別のコードがある',
		NotDetermined: '理由は判定できなかった',
		Other: '理由は詳細表示を参照'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:このトークンをPermit2が使えるよう、まだ承認していない|observer:このトークンをPermit2が使えるよう、送信者がまだ承認していない}',
		NoApprovalToConduit:
			'売却する資産をSeaport（またはそのconduit）が使えるよう、まだ承認していない',
		NotOwner: '署名したアドレスがこれらの所有者ではない',
		EarlierNonce: 'より前のナンスの署名がまだ使われていない'
	},
	outcome: {
		NonceUsed: 'ナンスがすでに使われている',
		Expired: '署名の有効期限が切れている',
		Skipped: '委任が適用されない',
		DomainMismatch: 'ドメインセパレーターが署名したものと一致しない',
		NotYetEffective: 'まだ有効ではない',
		Refused: 'EntryPointが拒否する',
		Reverts: '失敗する'
	},
	control: {
		Implementation: '実行するコード（実装コントラクト）',
		Owner: '所有権',
		Owners: '所有者の一覧',
		Threshold: '必要署名数',
		Module: 'モジュール',
		Guard: 'ガード',
		FallbackHandler: 'フォールバックハンドラー',
		Delegate: '委任先の権限',
		Admin: '管理者権限',
		Role: 'ロール',
		Assets: '資産',
		Settings: '設定'
	},
	controlSlot: {
		SafeImplementation: '実装コントラクト',
		Eip1967Implementation: '実装コントラクト',
		Eip1967Admin: '管理者',
		Eip1967Beacon: 'ビーコン'
	},
	controlEvent: {
		OwnershipTransferred: '所有権',
		OwnershipTransferStarted: '引き継ぎ待ちの所有者',
		AdminChanged: '管理者',
		Upgraded: '実装コントラクト',
		BeaconUpgraded: 'ビーコン',
		RoleGranted: 'ロール',
		RoleRevoked: 'ロール',
		AddedOwner: '所有者の一覧',
		RemovedOwner: '所有者の一覧',
		ChangedThreshold: '必要署名数',
		ChangedMasterCopy: '実装コントラクト',
		EnabledModule: 'モジュール',
		DisabledModule: 'モジュール',
		ChangedGuard: 'ガード',
		ChangedFallbackHandler: 'フォールバックハンドラー'
	},
	condition: {
		InThisSimulation: '今回のシミュレーションでの結果',
		NotOnThisState: '現在のチェーンの状態では起きない',
		IfUnitIsReceivedToken:
			'最低受取額は受け取るトークンの単位として解釈しています。コントラクトのこの引数がその単位である場合に限り成り立ちます',
		AssetsBelongTo:
			'{@who|signer:これらの資産は{hasAccount|true:{account}|false:別のアカウント}のもので、このアカウントのものではありません|observer:これらの資産は{hasAccount|true:{account}|false:別のアカウント}のもので、送信者のものではありません}',
		OnlyOnceExecuted:
			'署名するだけでは何も変わりません。{hasKind|true:{kind}|false:アカウント}が実行した時点で反映されます',
		AsOfBlock: 'ブロック{block}時点',
		NoCodeAtThisBlock: '今後そこにコードがデプロイされる可能性があります',
		RawUnits: '最小単位：トークンの小数点以下の桁数を適用していません',
		PerElumeList:
			'名前と小数点以下の桁数はElumeのトークンリストによるもので、トークン自体はまだ読み取っていません',
		OnlyWithZoneApproval:
			'約定できるのは、注文者本人か、{hasZone|true:{zone}|false:ゾーン}が認めた相手だけです',
		NotStatedWhetherSent: '貼り付けた内容からは、送信するものか署名だけのものかがわかりません',
		UsableUntil: '{never|true:この署名に有効期限はありません|false:署名を使えるのは{time}まで}',
		AmountsDiffer: '出ていく額が、求められた額とわずかに異なります',
		OnlyIfItBecomesEffective:
			'署名が有効になった後に限ります{hasReason|true:（現在：{reason}）|false:}',
		AcceptsAnyAmount: '最低受取額はゼロで、受取額がいくらであっても受け入れます',
		FeesAside: '手数料を除く',
		PerChannelAbi: '{hasChannel|true:{channel}|false:取得元}が提供するABIで解釈',
		PerChainDirectory:
			'ネットワーク名とコインは、チェーン一覧（チェーンディレクトリ）の記載によります',
		DelegationStays:
			'呼び出しは失敗しますが、委任は反映されます。以後、このアカウントは{hasDelegate|true:{delegate}|false:委任先}のコードを実行します',
		AlreadyExpired: 'この承認はすでに期限切れで{hasAt|true:（{at}）|false:}、使えません',
		AmountIsWholeBalance:
			'{@who|signer:これは、その時点での{you|true:このアカウント|false:支払う側}の残高全額です{hasBlock|true:（ブロック{block}）|false:}|observer:これは、その時点での{you|true:送信者|false:支払う側}の残高全額です{hasBlock|true:（ブロック{block}）|false:}}',
		PerTokenEvent:
			'トークン{hasToken|true:{token}|false:}自身のイベントによるもので、状態を読み取ったものではありません',
		SignInNoExpiration:
			'メッセージに有効期限の記載がなく、セッションがいつ終わるかは書かれていません',
		SignInDomainNotChecked:
			'メッセージに書かれたサイトは、メッセージ自身の主張にすぎません：実際にどのサイトが求めているかは、ウォレットにしか分かりません',
		SignInAccountNotSigner:
			'{@who|signer:メッセージがサインインするアカウントとして挙げているのは{account}で、署名するこのアカウントではありません|observer:メッセージがサインインするアカウントとして挙げているのは{account}で、送信者ではありません}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2は多くのアプリが共通で使う承認用のコントラクトです。アプリのためにこのアカウントの{asset}を動かすのは、このアカウントがそのアプリに与えた承認または署名（以前のものを含む）の範囲内に限られます。|observer:Permit2は多くのアプリが共通で使う承認用のコントラクトです。アプリのために送信者の{asset}を動かすのは、送信者がそのアプリに与えた承認または署名（以前のものを含む）の範囲内に限られます。}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:Universal RouterはUniswapの取引用ルーターです。このアカウントのトークンを使えるのは、このアカウントが送信するトランザクションの中だけで、そのトランザクションが求める分に限られます。|observer:Universal RouterはUniswapの取引用ルーターです。送信者のトークンを使えるのは、送信者が送信するトランザクションの中だけで、そのトランザクションが求める分に限られます。}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnlyはSafeの一括実行ツールです。これらの呼び出しを順番に行うだけで、Safeとしてほかのコードは実行しません。',
		CowRelayerOnlyForSettlement:
			'{@who|signer:これはCoW Protocolの資金移動用コントラクト（Vault Relayer）です。このアカウントの{asset}を動かすのは、このアカウントが署名した注文をCoWが決済するときだけです。|observer:これはCoW Protocolの資金移動用コントラクト（Vault Relayer）です。送信者の{asset}を動かすのは、送信者が署名した注文をCoWが決済するときだけです。}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:このアカウントの{asset}を自分から引き出すことはなく、このアカウントがPermit2の中で別途承認したアプリ（承認額または署名による許可）のためにだけ、そこで承認した範囲まで動かします|observer:送信者の{asset}を自分から引き出すことはなく、送信者がPermit2の中で別途承認したアプリ（承認額または署名による許可）のためにだけ、そこで承認した範囲まで動かします}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:このアカウントが送信するトランザクションの中でのみ、そのトランザクションが求める分だけこのアカウントのトークンを使えます|observer:送信者が送信するトランザクションの中でのみ、そのトランザクションが求める分だけ送信者のトークンを使えます}',
		MultiSendCallOnlyCallsOnly:
			'これらの呼び出しを順番に行うだけで、Safeとしてほかのコードは実行しません',
		CowRelayerOnlyForSettlement:
			'{@who|signer:このアカウントが署名した注文をCoWが決済するときだけ、このアカウントの{asset}を動かします|observer:送信者が署名した注文をCoWが決済するときだけ、送信者の{asset}を動かします}'
	},
	revertKind: {
		ErrorString: 'コントラクトが示した理由{t}',
		CustomError: 'コントラクトがカスタムエラー{t}で失敗',
		Panic: 'コントラクトのパニック（{t}）',
		Halt: '実行が停止（{t}）',
		NoData: 'コントラクトが理由を示さずに失敗',
		Validation: '{t}',
		Other: '{t}'
	},
	codeRead: {
		Verified: 'コードを確認済み：このプロトコルが公開したものと一致',
		Rpc: 'コードはチェーンから読み取り',
		Claim: 'コードは第三者の主張によるもの'
	},
	known: {
		matches: '相手は{name}・コードは公開されたものと一致',
		differs:
			'Elumeはこのアドレスを{name}として掲載していますが、Elumeが読み取ったコードは記録と異なります。',
		notRead: '相手はElumeのリストにある{name}・今回はコードを確認していません',
		noHash: '相手はElumeのリストにある{name}・比較できるコードの記録がありません',
		source:
			'相手は{name}（自称）・名前の出典はソースコード（{reproduced|true:Elumeで再現済み|false:Sourcify}）',
		onList:
			'相手は{name}・名前は{lists|=0:あるリスト|other:{named|true:{names}|false:リスト{names}}}によるもので、{hasPubs|true:{pubs}|false:リストの発行元}の主張です'
	},
	tag: {
		Listed: '{matches|true:〔掲載済みのプロトコル〕|false:〔掲載済み・コードが異なる〕}',
		NamedBySource: '〔ソースコード上の名前〕',
		OnList: '〔リストによる名前〕',
		Unnamed: '〔Elumeが把握していない相手〕'
	},
	tagNote: {
		Listed:
			'{matches|true:相手：Elumeが掲載しているプロトコル|false:相手：掲載済みですが、コードが異なります}',
		NamedBySource: '相手：名前はソースコードによる',
		OnList:
			'相手：{hasLists|true:{named|true:{lists}|false:リスト{lists}}|false:あるリスト}による名前（発行元の主張）',
		Unnamed: '相手：Elumeが把握していないアドレス'
	},
	namedByChannel: '関数と引数は{channel}が提供するABIで解釈',
	source:
		'{standing|Reproduced:{channel}のソースコード（Elumeで再現済み）|ChannelSays:{channel}のソースコード|NotFound:ソースコードは見つかりませんでした|other:ソースコードは確認していません}',
	allowance: {
		token: '{unnamed|true:アドレス{at}のトークン|false:{symbol}}',
		expired: '期限切れ（{time}）',
		never: '有効期限なし',
		until: '{time}まで'
	},
	compared: {
		same: '推定：シミュレーションで受け取ったのは{received}です。{argument}がこのトークンの単位であれば、求められているのは{least}以上です{scaled|true:（{argument}の{rawLeast}は、同じ数をトークンの最小単位で表したものです）|false:}{hasShort|true:。その場合、{short}足りません|false:}',
		other:
			'シミュレーションで受け取ったのは{received}で、リクエストが求める最低額{least}に{hasShort|true:{short}足りません|false:届きません}{scaled|true:（{argument}の{rawLeast}は、同じ数をトークンの最小単位で表したものです）|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:コントラクトが発行したイベントによると、|false:}',
		of: '{@who|signer:{yours|true:このアカウント|false:{account}}の{slot}|observer:{yours|true:送信者のアカウント|false:{account}}の{slot}}',
		add: '{lead}{hasV|true:{account}の{slot}に{v}が加わります|false:{of}に追加があります}',
		remove: '{lead}{hasV|true:{account}の{slot}から{v}が外れます|false:{of}から削除があります}',
		transfer:
			'{lead}{of}{state|both:が{before}から{after}に移ります|after:が{after}に移ります|before:は{before}のものではなくなります|other:が移転されます}',
		grant: '{lead}{account}が{hasV|true:{v}に|false:}{role}を付与します',
		revoke: '{lead}{account}が{hasV|true:{v}から|false:}{role}を取り消します',
		change:
			'{lead}{of}{state|both:が{before}から{after}に変わります|after:が{after}になります|before:は{before}ではなくなります|other:が変わります}',
		role: '{hasRole|true:ロール{role}|false:あるロール}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:裏付けのある表示定義ファイル（ERC-7730）がこの呼び出しを説明しています|false:レジストリにある表示定義ファイル（ERC-7730）がこの呼び出しを説明しています（裏付けなし）}',
		descriptorTemplate: 'ERC-20テンプレートが、セレクタからこの呼び出しを解釈しています',
		descriptorListedToken:
			'トークンリストがトークンの名前を示し、ERC-20テンプレートが呼び出しを解釈しています',
		descriptorNone: 'この呼び出しに登録された表示定義ファイル（ERC-7730）は見つかりませんでした',
		descriptorNotRead: '表示定義ファイル（ERC-7730）は読み取っていません',
		descriptor: '表示定義ファイル（ERC-7730）があります',
		sourceReproduced: '{channel}のソースコードを、Elumeで再現しています',
		sourceChannel: '{channel}がソースコードを提供しています',
		sourceNotFound: '公開されたソースコードは見つかりませんでした',
		sourceNotChecked: 'ソースコードは確認していません',
		source: 'ソースコード',
		name: {
			ContractName: 'ソースコード上の名前は{name}です',
			SelfDeclared: '{name}と名乗っています',
			Ens: 'ENS名は{name}です',
			KnownProtocol: '名前は{name}です',
			ExplorerName:
				'ブロックエクスプローラーでは{name}と呼ばれています（エクスプローラー側の主張で、未確認）'
		},
		nameOther: '名前は{name}です',
		listsBlocked: 'ブロックリストに掲載されています：{names}',
		listsOn: '次のリストに掲載されています：{names}',
		coverage: {
			OnNoList: 'どのリストにも掲載されていません',
			NotOnLoadedLists: '読み込んだリストには掲載されていません',
			NoListEnabled: '有効なリストがありません',
			Listed: 'リストに掲載されています'
		},
		coverageOther: 'リストに掲載されています',
		tokensNameThemselves: '{n}個のトークンは、名前の根拠がトークン自身の記載しかありません',
		explorerProfiles: 'ブロックエクスプローラーに{n}件のアドレスのプロフィールがあります',
		claims: '第三者による主張が{n}件あります',
		other: '第三者による主張があります',
		namedReproduced: '{channel}のソースコードをElumeで再現しており、コントラクト名は{name}です',
		namedChannel: '{channel}がソースコードを提供しており、コントラクト名は{name}です',
		namedOther: '{clause}。ソースコード上の名前は{name}です'
	},
	inference: {
		which: '{hasCall|true:呼び出し{call}|false:この呼び出し}',
		callNamed: {
			ElumeTable: 'Elumeの関数表から、{which}を{name}と解釈しています',
			SignatureDatabase: '公開の関数シグネチャのデータベースから、{which}を{name}と推定しています',
			ChannelAbi: '{channel}が提供するABIから、{which}を{name}と解釈しています',
			ReproducedAbi: 'Elumeで再現したソースコードから、{which}を{name}と解釈しています',
			ListedCode: 'Elumeが掲載するコントラクトのABIから、{which}を{name}と解釈しています'
		},
		callNamedOther: '{which}を{name}と解釈しています',
		aChannel: '取得元',
		selectorUnderDelegatecall:
			'セレクタは{signature}と同じですが、実際に実行されるのは対象アドレスのコードです',
		readFromSelector: '呼び出しの内容は、4バイトのセレクタから読み取っています',
		requestKind: 'リクエストの種類は、フィールドから読み取っています',
		runReading: 'シミュレーションのイベントと変化は、経験則に基づいて読み取っています',
		other: 'ほかに{n}件の推定があります',
		own: 'Elume自身による、リクエストの解釈です'
	},
	head: {
		CallsFunction:
			'{hasFn|true:{hasTo|true:{to}の|false:}{fn}を呼び出します|false:{to}を呼び出します}',
		CallsUnnamed:
			'{hasTo|true:{to}の|false:}名前不明の関数{hasSel|true:（{sel}）|false:}を呼び出します',
		SendsValue: '{to}にネイティブコインを送付します',
		SignsTypedDataInner: '{what}・{inner}',
		SignsTypedData:
			'{@who|signer:{hasVerifier|true:{verifier}向けの|false:}構造化データ{hasType|true:（{type}）|false:}に署名します{hasInner|true:（Safeトランザクション：{inner}）|false:}|observer:署名者は、{hasVerifier|true:{verifier}向けの|false:}構造化データ{hasType|true:（{type}）|false:}に署名します{hasInner|true:（Safeトランザクション：{inner}）|false:}}',
		SignsMessage: '{@who|signer:メッセージに署名します|observer:署名者はメッセージに署名します}',
		SignsRawHash:
			'{@who|signer:32バイトの生のハッシュに署名します|observer:署名者は32バイトの生のハッシュに署名します}',
		FactsOnly: 'リクエストに書かれている内容（読み取り・計算による）',
		RunReverts: '失敗します{hasWhy|true:：{why}|false:}',
		RunSucceedsPays: 'ほかの{n}件のアドレスに支払います',
		RunSucceedsNone:
			'{power|true:{@who|signer:このトランザクション自体では資産は動きません|observer:このトランザクション自体では資産は動きませんでした}。これによって後から可能になることは、カードの「その後」の欄にあります|false:{@who|signer:成功します。{other|true:{owner}|false:このアカウント}の残高に変化はありません|observer:成功しました。{other|true:{owner}|false:送信者}の残高に変化はありませんでした}}',
		RunSucceedsOther: '成功します。{owner}：{list}',
		RunSucceedsList: '成功します：{list}',
		RunNotRun:
			'{stopped|true:途中で止まりました|false:実行していません}{hasWhy|true:：{why}|false:}',
		NoRunForSignature: '署名はシミュレーションしません',
		NotEffectiveNow: '{full|true:現時点では有効ではありません（{why}）|false:{x}}',
		DeclaredDefault: '第三者による主張があります',
		NothingDeclared: '第三者による主張はありません',
		NothingInferred: 'ここでElumeが推定したことはありません',
		SpecificNote: 'このリクエスト固有の不明点{n}件',
		GenericNote: 'どのシミュレーションにも共通する制約{n}件',
		SpecificUnknowns: 'このリクエストには、判定できていない部分があります',
		NothingSpecific: 'このリクエスト固有の不明点はありません',
		NothingUnknown: '不明点はありません'
	},
	overview: {
		each: '内訳：{list}',
		manyMore: '{first}ほか{more}種類',
		manyOf:
			'{@who|signer:{at|true:{list}のうち、{owned|true:{owner}|false:このアカウント}の保有分|false:{owned|true:{owner}|false:このアカウント}の{hasList|true:{list}|false:トークン}}|observer:{at|true:{list}のうち、{owned|true:{owner}|false:送信者}の保有分|false:{owned|true:{owner}|false:送信者}の{hasList|true:{list}|false:トークン}}}',
		many: '{@who|signer:{unlimited|true:{whom}が{of}を無制限に使えるよう承認します。|false:{whom}が{of}を使えるよう承認します。}|observer:{unlimited|true:このトランザクションで、{whom}が{of}を無制限に使えるよう承認しました。|false:このトランザクションで、{whom}が{of}を使えるよう承認しました。}}',
		changesInAll: '変化は合計{n}件',
		SendManyPays: '{pays}',
		SendManyEach: '内訳：{list}',
		SendMany:
			'{@who|signer:{hasTo|true:{to}へ|false:}{hasTotal|true:{total}|false:{asset}}を{hasN|true:{n}件に分けて|false:}送付します。|observer:このトランザクションで、{hasTo|true:{to}へ|false:}{hasTotal|true:{total}|false:{asset}}が{hasN|true:{n}件に分けて|false:}送付されました。}',
		HandControl:
			'{@who|signer:{by|none:|yours:{whose}から、|other:{whose}から、}{target}の{hasControl|true:{control}|false:管理権限}を{to}に渡します。|observer:このトランザクションで、{by|none:|yours:{whose}から、|other:{whose}から、}{target}の{hasControl|true:{control}|false:管理権限}を{to}に渡しました。}',
		RunEmitsApproval:
			'{@who|signer:シミュレーションでは、トークン{hasSymbol|true:{symbol}|false:}{hasTarget|true:（{target}）|false:}自身のイベントに、このアカウントから{spender}への{size|unlimited:無制限の|amount:{amount}の|other:}承認が記録されています。|observer:シミュレーションでは、トークン{hasSymbol|true:{symbol}|false:}{hasTarget|true:（{target}）|false:}自身のイベントに、送信者から{spender}への{size|unlimited:無制限の|amount:{amount}の|other:}承認が記録されています。}',
		Unclear: 'このリクエストには、何をするのかを示す記述がありません。',
		Batch: '{hasN|true:{n}件の呼び出し|false:複数の呼び出し}を、次の順に実行します：',
		DescribedCall:
			'表示定義ファイルでは「{title}」と表示されます{hasFn|true:（{fn}）|false:}{hasTo|true:。呼び出し先は{to}です|false:}。',
		RunSucceeds:
			'{@who|signer:{state|count:このアカウント：変化{n}件|list:このアカウント：{list}|power:このトランザクション自体では資産は動きません。これによって後から可能になることは、「その後」の欄にあります。|other:成功します。このアカウントの残高に変化はありません。}|observer:{state|count:送信者のアカウント：変化{n}件|list:送信者のアカウント：{list}|power:このトランザクション自体では資産は動きませんでした。これによって後から可能になることは、「その後」の欄にあります。|other:成功しました。送信者の残高に変化はありませんでした。}}',
		WhenExecuted:
			'{state|count:実行後：変化{n}件|list:実行後：{list}|power:実行後：このトランザクション自体では資産は動きません。これによって後から可能になることは、「その後」の欄にあります。|other:実行後：読み取れた残高の変化はありません。}',
		Reverts: '{hasWhy|true:失敗します：{why}|false:失敗します：コントラクトが処理を中止します}',
		OffChainSignature:
			'{hasSpender|true:署名した時点では、署名は実行されず、チェーンにも送られません。この署名は後から{spender}が使えます（「その後」を参照）。|false:署名した時点では、署名は実行されず、チェーンにも送られません。}',
		Sentence: '{x}。',
		NotSimulated:
			'{state|Pending:シミュレーション中…|Inconclusive:シミュレーションは途中で止まりました：{why}|other:シミュレーションしていません：{why}}',
		MaySpendAllAbove:
			'{@who|signer:{spender}は、{sig|true:|false:承認が取り消されるまで、}{owned|true:{owner}|false:このアカウント}が持つ上記{above}種類のトークンの残高を、いつでもすべて引き出せます。{sig|true:承認を取り消しても、使われる前のこの署名は無効になりません。無効になるのは、期限が切れたときか、そのナンスが使われたときだけです。|false:}|observer:{spender}は、{sig|true:|false:承認が取り消されるまで、}{owned|true:{owner}|false:送信者}が持つ上記{above}種類のトークンの残高を、いつでもすべて引き出せます。{sig|true:承認を取り消しても、使われる前のこの署名は無効になりません。無効になるのは、期限が切れたときか、そのナンスが使われたときだけです。|false:}}',
		MaySpendAllMore: '{first}など（合計{total}種類のトークン）',
		MaySpendAllUntilRevoked:
			'{@who|signer:{spender}は、{sig|true:|false:承認が取り消されるまで、}{owned|true:{owner}|false:このアカウント}{at|true:が持つ|false:の}{list}をいつでもすべて引き出せます。{sig|true:承認を取り消しても、使われる前のこの署名は無効になりません。無効になるのは、期限が切れたときか、そのナンスが使われたときだけです。|false:}|observer:{spender}は、{sig|true:|false:承認が取り消されるまで、}{owned|true:{owner}|false:送信者}{at|true:が持つ|false:の}{list}をいつでもすべて引き出せます。{sig|true:承認を取り消しても、使われる前のこの署名は無効になりません。無効になるのは、期限が切れたときか、そのナンスが使われたときだけです。|false:}}',
		MaySpendUpToAbove:
			'{@who|signer:{spender}は、{owned|true:{owner}|false:このアカウント}から、上記の各承認額（{above}種類のトークン）まで引き出せます。|observer:{spender}は、{owned|true:{owner}|false:送信者}から、上記の各承認額（{above}種類のトークン）まで引き出せます。}',
		MayControl:
			'{@who|signer:{hasOwner|true:{owner}が引き渡すと、|false:}以後、{controller}が{hasT|true:{t}|false:このアカウント}を管理できるようになります{hasControl|true:（{control}）|false:}。|observer:{hasOwner|true:{owner}が引き渡すと、|false:}以後、{controller}が{hasT|true:{t}|false:送信者のアカウント}を管理できるようになります{hasControl|true:（{control}）|false:}。}',
		MayActAsDelegate:
			'{@who|signer:以後、{controller}が{hasWhose|true:{whose}|false:このアカウント}に代わって{hasWhere|true:{where}で|false:}操作できるようになります。|observer:以後、{controller}が{hasWhose|true:{whose}|false:送信者}に代わって{hasWhere|true:{where}で|false:}操作できるようになります。}',
		MayRunAsAccount:
			'{@who|signer:{called|true:実行されると、{code}のコードが{hasOwner|true:{owner}|false:このアカウント}の権限で実行されます。そのアカウントにできることは何でもでき、保有する資産をすべて移すこともできます。|false:以後、{code}のコードが{hasOwner|true:{owner}|false:このアカウント}のコードとして実行されるようになります。そのアカウントにできることは何でもでき、保有する資産をすべて移すこともできます。}|observer:{called|true:実行されると、{code}のコードが{hasOwner|true:{owner}|false:送信者のアカウント}の権限で実行されます。そのアカウントにできることは何でもでき、保有する資産をすべて移すこともできます。|false:以後、{code}のコードが{hasOwner|true:{owner}|false:送信者のアカウント}のコードとして実行されるようになります。そのアカウントにできることは何でもでき、保有する資産をすべて移すこともできます。}}',
		MayFill:
			'{hasUntil|true:{until}まで有効：|false:}この注文は{hasVia|true:{via}経由で|false:}約定できます{hasGives|true:。約定すると、{gives}が相手に渡ります|false:}。',
		MayUseSignature:
			'{@who|signer:{hasSigner|true:{signer}|false:このアカウント}の署名は、後から使われる可能性があります。|observer:{hasSigner|true:{signer}|false:送信者}の署名は、後から使われる可能性があります。}',
		MayMoveEveryToken:
			'{@who|signer:{operator}は、{hasOwner|true:{owner}|false:このアカウント}が保有する{collection}のトークンを、後から受け取るものも含めてすべて、承認が取り消されるまで動かせます。|observer:{operator}は、{hasOwner|true:{owner}|false:送信者のアカウント}が保有する{collection}のトークンを、後から受け取るものも含めてすべて、承認が取り消されるまで動かせます。}',
		MayTransferWithSignature:
			'{by|payee:受取人である{caller}だけがこの署名を使え、|caller:{caller}だけがこの署名を使え、|other:この署名を持っていれば誰でも、}{hasFrom|true:{from}より後、|false:}{never|true:|false:{until}より前に、}{hasOwner|true:{owner}から|false:}{to}へ{hasWhat|true:{what}|false:トークン}を1回だけ送付できます{never|true:（有効期限なし）|false:}。'
	},
	listNames: {
		'OFAC sanctions': 'OFACの制裁リスト',
		'Safe deployments': 'Safeのデプロイ一覧',
		'Uniswap deployments': 'Uniswapのデプロイ一覧'
	}
} satisfies BriefTemplates;
