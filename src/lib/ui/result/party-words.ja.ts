/**
 * ステップ①の関係者、呼び出しの3つの読み方、ステップ⑤のダイジェストの言葉（日本語のテンプレート）。
 * GoPlusなど第三者のフラグ名は、その第三者の言葉として示すラベルで、Elumeの判定ではありません。
 * `listName` と `answered` はコードのまま。プロトコル名は `displayName` 経由で name.ja.ts の書き換え（「XのY」）になります。
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

export const PARTY_JA = {
	tag: {
		ListedProtocol: 'Elumeの表では{name}として記載{hasCode|true:・{code}|false:}',
		OnBlockList: '{list}のブロックリストに掲載',
		OnAllowList: '{list}のリストに{label}として記載',
		OnTokenList: '{list}のトークンリストに掲載{sym|true:（{symbol}）|false:}',
		OnNoList:
			'{any|false:どのリストにも掲載なし|true:確認した{n}件のリスト（{lists}）のどれにも掲載なし}',
		ProviderFlag: '{provider}{day}：{flag}',
		Contract: 'コントラクト',
		NoCodeAtBlock: 'このブロックの時点でコードなし',
		DelegatedAccount: '委任されたアカウント（EIP-7702）',
		DeployedDaysBefore:
			'{pinned|true:このブロックの{days}日前にデプロイ|false:{days}日前にデプロイ}',
		SourceReproduced: 'ソースコードをElumeで再現',
		SourceByChannel: '{channel}のソースコード',
		SourceNotFound: 'ソースコードは見つかりませんでした'
	},
	cardTag: {
		ListedProtocol: 'Elumeの表に記載{hasCode|true:・{code}|false:}',
		OnAllowList: '{list}のリストに記載'
	},
	tagTitle: {
		OnBlockList:
			'{publisher}が公開しているブロックリストです。示しているのは掲載されているという事実のみです',
		DeployedDaysBefore: 'プロフィールを読み取ったブロック{block}を基準にした日数',
		OnNoList: '有効にしたどのリストにも掲載なし',
		ListedProtocol:
			'Elumeの表は、このチェーン上のこのアドレスをこの名前で記録しています。コードの確認では、このアドレスのコードを記録済みのコードと比べます。ここからわかるのはどのコントラクトかということで、署名した内容をそれがどう使うかではありません。',
		OnAllowList:
			'プロトコルが自ら公開している、自身のコントラクトのリストです。わかるのはどのコントラクトかということで、署名した内容をそれがどう使うかではありません。'
	},
	code: {
		Matches: 'コードが記録どおり',
		Differs: 'コードが不一致',
		NotRead: 'コード未読み取り',
		NoHashOnFile: '照合用のハッシュなし'
	},
	listName: (title) => title,
	listSep: '、',
	flagRecorded: '（記録時の応答{dated|true:、{day}|false:}）',
	flagAnswered: '（{dated|true:{day}の応答|false:本日の応答}）',
	atBlock: 'ブロック{block}で読み取り',
	claimBy:
		'{by|GoPlus:GoPlusによる（{hasHost|true:{host}、|false:}クローズドソースのサービス）|other:Blockscoutによる{hasHost|true:（{host}）|false:}}',
	bytes: '{n}バイト',
	days: '{pinned|true:このブロックの{d}日前|false:{d}日前}',
	daysTitle: 'ブロック{block}を基準',
	block: 'ブロック{n}',
	nonce: 'ナンス{n}',
	txs: 'トランザクション{n}件{more|true:以上|false:}',
	list: {
		BlockList: '{list}のブロックリストに掲載（公開元：{publisher}）',
		AllowList: '{list}のリストに記載{hasLabel|true:（{label}として）|false:}',
		TokenList: '{list}のトークンリストに掲載{hasLabel|true:（{label}として）|false:}'
	},
	notLoaded: '{titles}を読み込めませんでした',
	goplusCreated: '悪意のあるコントラクトを{n}件作成',
	from: {
		kind: {
			Descriptor: 'ERC-7730の表示定義ファイル',
			TokenList: 'トークンリストとERC-20テンプレート',
			SelectorTemplate: 'セレクタによるERC-20テンプレート',
			AbiReproduced: 'Elumeで再現したソースコード{named|true:（{channel}）|false:}',
			Reproduced: 'Elumeで再現したソースコード{named|true:（{channel}）|false:}',
			AbiByChannel:
				'{named|true:{channel}|false:ソースコードの取得元}が提供するABI（ここではコンパイルしていません）',
			ChannelWord:
				'{named|true:{channel}|false:ソースコードの取得元}が提供するABI（ここではコンパイルしていません）',
			ListedCode: 'Elumeが掲載しているコントラクトのABI',
			SignatureDatabase:
				'セレクタに一致する公開の関数シグネチャデータベース：引数名はなく、同じセレクタを持つ別の関数もありえます'
		},
		none: '名前を示すものはありません',
		via: '／実装コントラクト{via}経由'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		// 記録の応答は記録時のもの（データに日付があればその日）で、「本日」とは言いません。
		const when =
			d === 'recorded' ? '記録時' : recorded ? `記録時（${d}）` : d === 'today' ? '本日' : d;
		return `${when}の応答で、ブロック${readable(a.after, intl).full}時点のものではありません`;
	},
	unlisted: 'どのリストにも掲載のないトークンがほか{n}個',
	likeListed:
		'{kind|Same:{list}のリストにある{symbol}と同じシンボルで、アドレスが別|CaseDiffers:{list}のリストにある{symbol}と大文字・小文字だけが違うシンボルで、アドレスが別|HiddenCharacters:見えない文字を除くと{list}のリストにある{symbol}と同じシンボルで、アドレスが別|LookAlike:{list}のリストにある{symbol}と似たシンボルで、アドレスが別|other:{list}のリストにある{symbol}に似たシンボルで、アドレスが別}',
	disagree: '{list}では{field}が{listed}、Elumeの一覧では{elume}',
	gapReasons: {
		NotAnsweredYet: 'まだ応答がありません',
		NoAnswer: 'プロバイダーから応答がありませんでした',
		ErrorStatus: 'エラーステータスが返されました',
		RpcNull: 'RPCが空の値（null）を返しました',
		NoRecord: 'プロバイダーに記録がありません',
		ChainNotCovered: 'このチェーンはプロバイダーの対象外です',
		SwitchedOff: '設定でオフにしています',
		SkippedForBudget: 'リクエスト数を抑えるためスキップしました',
		NotRead: '読み取っていません',
		IdentifiedByCodeHash: '照会していません（コードハッシュで識別済み）',
		SignersOwnAccount: '照会していません（署名者自身のアカウントです）'
	},
	gapReason: '：{reason}',
	proxyNames: '実装コントラクトによる名前：{impl}・プロキシ自身の名前：{proxy}',
	claimant: {
		Erc7730Descriptor: 'ERC-7730の表示定義ファイル',
		Attestation: '裏付け（ERC-8176）',
		SourceChannel: 'ソースコードの取得元',
		TheToken: 'トークン自身',
		ExplorerProfile: 'エクスプローラーのプロフィール',
		ElumeList: 'Elumeのリスト',
		ChainDirectory: 'チェーンディレクトリ',
		CowApi: 'CoWのAPI',
		ListPublisher: 'リストの公開元',
		GoPlus: 'GoPlus',
		ElumeInference: 'Elumeの推定',
		Other: 'その他の情報源'
	},
	profile: 'アドレスのプロフィール',
	deployerOf: 'デプロイ元のプロフィール',
	label: {
		kind: '種類',
		age: 'デプロイ時期',
		deployer: 'デプロイ元',
		activity: '利用状況',
		balance: '残高',
		holdings: '保有トークン',
		name: 'エクスプローラー上の名前',
		mark: 'エクスプローラーのマーク',
		goplus: 'GoPlus',
		lists: 'リスト',
		differences: '2つの情報源で異なる定義'
	},
	word: {
		contract: 'コントラクト',
		noCode: 'コードなし（通常のアカウント）',
		noCodeAtBlock: 'そのブロックの時点でコードなし',
		deployerSender: 'デプロイ元（作成トランザクションの送信者）',
		creatorInTx: '作成者（そのトランザクション内で作成を実行したアドレス）',
		deployerPerSourcify: 'Sourcify：デプロイ元（作成トランザクションの送信者）',
		creatorPerBlockscout: 'Blockscout：作成者（作成を実行したアドレス）',
		delegatedTo: '委任先',
		goplusOff: '設定でオフにしています',
		goplusPending: '照会中…',
		goplusNoFlag: '応答にフラグなし（GoPlusがフラグを付けるのは記録のあるものだけ）',
		goplusNoData: 'このチェーンのデータなし',
		onNoList: '有効にしたどのリストにも掲載なし',
		notOnLoaded: '読み込んだどのリストにも掲載なし',
		noListEnabled: '有効なリストなし',
		listsLoading: 'リストを読み込み中…',
		moreTokens: 'ほかにもあり',
		atLeast: '以上'
	},
	noProfile: 'アドレスのプロフィールなし',
	gap: '判定できません',
	firstSeen: '最初のトランザクション',
	why: '理由',
	copy: 'コピー',
	goplusSays: 'GoPlusによると：',
	goplusFlag: {
		Cybercrime: 'サイバー犯罪への関与',
		MoneyLaundering: 'マネーロンダリングへの関与',
		FinancialCrime: '金融犯罪への関与',
		DarkwebTransactions: 'ダークウェブでの取引あり',
		PhishingActivities: 'フィッシングへの関与',
		StealingAttack: '窃取攻撃への関与',
		BlackmailActivities: '恐喝への関与',
		Sanctioned: '制裁対象',
		Mixer: 'ミキサー',
		FakeKyc: '偽のKYCへの関与',
		FakeToken: '偽トークンへの関与',
		FakeStandardInterface: '標準インターフェースの偽装',
		HoneypotRelatedAddress: 'ハニーポット（購入はできても売却できないトークン）との関連',
		MaliciousMiningActivities: '悪意のあるマイニングへの関与',
		GasAbuse: 'ガスの濫用',
		Reinit: '再初期化（reinit）への関与',
		BlacklistDoubt: '悪意のある行為の疑い'
	},
	views: {
		label: '同じコールデータの3つの読み方',
		key: { descriptor: '表示定義ファイル', abi: 'ABI', raw: '生データ' },
		absent: {
			descriptor: '表示定義ファイルなし',
			abi: 'デコードに使えるABIなし',
			raw: 'コールデータなし'
		},
		noDescriptor: {
			NoneRegistered: '登録されている表示定義ファイルはありません',
			NoCodeAtAddress:
				'このチェーンのこのアドレスにはコードがないため、適用される表示定義ファイルはありません'
		},
		provenance: '名前の出どころ：',
		registry: 'ERC-7730レジストリ',
		official: '公式レジストリ',
		attested: '署名による裏付けあり',
		unattested: '署名による裏付けなし',
		template: 'セレクタのテンプレートによる',
		listed: '{by}のトークンリストとERC-20テンプレートによる',
		selector: 'セレクタ',
		length: '長さ',
		hex: 'データ',
		digest: 'コールデータのダイジェスト',
		showAll: '{n}バイトをすべて表示'
	},
	compare: {
		title: 'ダイジェスト',
		term: {
			calldata: 'コールデータダイジェスト（ERC-8213）',
			eip712: 'EIP-712ダイジェスト',
			domain: 'ドメインハッシュ',
			message: 'メッセージハッシュ',
			erc191: '署名ダイジェスト（EIP-191）',
			userOpHash: 'userOpHash',
			authorization: 'EIP-7702の認可ハッシュ'
		},
		hint: {
			calldata:
				'ERC-8213に対応したウォレットやハードウェアウォレットは、ブラインド署名の際にこのコールデータのダイジェストを表示します。完全に一致する必要があります',
			eip712:
				'実際に署名されるハッシュです。ハッシュを1つだけ表示するウォレットでは、この値が表示されるはずです',
			domain:
				'構造化データをブラインド署名するハードウェアウォレットでは「Domain hash」として表示されます。一致する必要があります',
			message:
				'構造化データをブラインド署名するハードウェアウォレットでは「Message hash」として表示されます。一致する必要があります',
			erc191:
				'EIP-191のプレフィックスを付けて実際に署名されるハッシュです。ハッシュを表示するウォレットでは、この値が表示されるはずです',
			userOpHash:
				'EntryPointがこのユーザーオペレーションについて計算するハッシュです。userOpHashを表示するウォレットやバンドラーでは、この値が表示されるはずです',
			authorization:
				'この委任の認可について実際に署名されるハッシュです。認可のハッシュを表示するウォレットやハードウェアウォレットでは、この値が表示されるはずです'
		},
		call: '呼び出し{n}',
		notComputed: '未計算',
		bytes: '{n}バイト'
	},
	claimMark: '自己申告',
	claimTitle: 'トークン自身が名乗るシンボル（symbol()の値）で、リストによるものではありません',
	listsLink: 'リストと情報源'
} satisfies PartyText;
