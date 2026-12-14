/**
 * 記述の詳細（日本語のテンプレート。`details.ts` がどの言語でも同じコードで文を選び、値を入れます）。
 * `fixed` はコアの英語のタイトルごとの決まった詳細文です。チェーンの番号は「チェーンID {x}」と書きます。
 */
import type { DetailsText } from './details.ts';

export const DETAILS_JA = {
	sep: { list: '、', clause: '／', comma: '、', end: '。' },
	field: {
		Code: 'コード',
		Nonce: 'ナンス',
		Balance: 'ネイティブコインの残高',
		Name: '名前',
		Creation: '作成',
		Age: '経過期間',
		Deployer: 'デプロイ元',
		Transactions: 'トランザクション数',
		FirstTransaction: '最初のトランザクション',
		Tokens: '保有トークン',
		ExplorerMark: 'エクスプローラーのマーク',
		GoPlus: 'GoPlus'
	},
	rawUnits: 'トークン{token}の最小単位で{n}',
	channelToday: '（取得元の現時点の情報）',
	profile: {
		delegated: '{delegate}のコードを実行（EIP-7702の委任）',
		contract: 'コントラクト（コード{bytes}バイト）',
		account: 'このブロックの時点でコードなし（通常のアカウント）',
		nonceContract: '{n}（コントラクトの場合、作成したコントラクトの数に1を加えた値）',
		nonceAccount: '送信済みトランザクション{n}件',
		creationTx: 'トランザクション{hash}で作成',
		creationBlock: 'ブロック{block}',
		creationCalled: '{address}宛てのトランザクション',
		age: 'ブロック{block}の{days}日前（{blocks}ブロック前）に作成',
		deployer: '{address}が作成トランザクションを送信',
		transactionsAtLeast: '{n}件以上（Blockscoutの最初のページ）',
		noFirstTransaction: '記載なし',
		firstTransaction: '{inBlock|true:ブロック{block}の|false:}{hash}{dated|true:（{time}）|false:}',
		noTokens: 'ERC-20トークンなし',
		moreTokens: '、ほかにもあり',
		goplusSource: '（data_source：{sources}）',
		goplusNoFlag:
			'GoPlusの応答では、このアドレスにどのフラグ項目も設定されていません。GoPlusがフラグを付けるのは、記録のあるアドレスだけです',
		goplusFlag: '{field}：{answer}',
		goplus: 'GoPlusの応答：{flags}{source}',
		row: '{whose}{name}：{value}',
		gap: '{whose}{name}は不明：{why}',
		deployerOf: 'デプロイ元{address}の'
	},
	refusal: {
		UsageLimit: '利用上限に到達',
		MethodNotOffered: 'このメソッドに非対応',
		StatePruned: '状態が削除済み（プルーニング）',
		AnswerTooLarge: '応答サイズが上限を超過',
		Timeout: 'タイムアウト',
		Other: '拒否'
	},
	refusalOf: '{endpoint}：{refusal}',
	more: '{endpoint}の応答{coded|true:（エラーコード{code}）|false:}（原文）：「{message}」',
	SignInUriHost:
		'メッセージはサイトとして{domain}を示していますが、URI {uri}は{host}上にあります。サインインで開始されるセッションは{domain}ではなく{host}のものです。',
	SignInResourceHosts:
		'メッセージは、ドメイン{domain}のほかに、{hosts}上のリソースへのアクセスも許可します。',
	SignInNoExpiry:
		'メッセージに有効期限（Expiration Time）の記載がないため、開始されるセッションには終了時刻が示されていません。',
	SignInLongExpiryFromBlock:
		'メッセージに発行日時（Issued At）の記載がありません。読み取ったブロック{block}{dated|true:（{time}）|false:}から数えると、有効期限は{expires}です。サインインで開始されるセッションは1年以上有効なままになる場合があります。',
	SignInLongExpiry:
		'発行日時は{issued}、有効期限は{expires}です。サインインで開始されるセッションは1年以上有効なままになる場合があります。',
	TypedDataOtherChain:
		'リクエストは構造化データとあわせてチェーンID {request}を示していますが、ドメインにはチェーンID {domain}が記載されています。ウォレットがどのチェーンに接続していても、署名はチェーンID {domain}で検証されます。',
	PastDeadline:
		'{forToken|true:トークン{token}の|false:}期限{deadline}は、ブロック{block}の時刻（{blockTime}）より前です。',
	DelegatecallTargets:
		'この一括実行は{targets}をDELEGATECALLで呼び出します。そのコードはSafeの権限で実行され、Safeのストレージと資産を操作できます。',
	InitCode: 'コントラクト作成の初期化コード（{bytes}バイト）です。',
	NoDatabaseNameFits:
		'関数シグネチャのデータベースには{selector}の名前が{n}件ありますが、引数がコールデータの長さに合うものはありません。関数は識別できていません。',
	ZoneWithoutCode: '注文のゾーン{zone}には、ブロック{block}の時点でコードがありません。',
	ZoneSeaport11:
		'{head}Seaport 1.1の公開コードでは、制限付き注文のゾーンは、注文者とゾーン自身以外のすべての約定者を承認する必要があります。コードのないアカウントは何も承認しないため、この注文を約定できるのは注文者か、ゾーンの鍵を持つ人だけです（そこにコードがデプロイされるまで）。',
	ZoneSeaport:
		'{head}Seaport {version}の公開コードでは、制限付き注文のゾーンは、ゾーン自身が送信するもの以外のすべての約定を承認する必要があり、注文者による約定も例外ではありません。コードのないアカウントは何も承認しないため、この注文を約定できるのは、ゾーンの鍵を持ちゾーンとして送信する人だけです（そこにコードがデプロイされるまで）。',
	AllowanceAtBlock:
		'ブロック{block}の時点で、トークン{token}についての{spender}の承認額は最小単位で{amount}です{expires|true:（有効期限：{time}）|false:}。',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock:
			'取得元の応答は本日のもので、Elumeは指定されたブロックを読み取りました。',
		BothNow: 'どちらも現時点の読み取りです。',
		Unknown: ''
	},
	proxyNone: 'なし',
	ProxyReadingsDisagree:
		'{channel}によると、これは{kind}で、実装コントラクトは{implementations}です。Elumeの読み取りでは{own}{atBlock|true:（ブロック{block}）|false:}でした。{when}',
	earlierWhat: '（アカウント{accounts}件、ストレージスロット{slots}件）',
	EarlierApplied:
		'ブロック{block}内でこのトランザクションより前にある{n}件のトランザクションを反映しています{what}。',
	EarlierNotApplied:
		'ブロック{block}内でこのトランザクションより前にある{n}件のトランザクションは反映していません。{why|refused:{refused}|node:ノードの応答（原文）：「{node}」|other:}',
	AuthorizationAllChains:
		'この委任の認可のchainIdは0です。すべてのチェーンで有効で、どのチェーンでもアカウントを{delegate}のコードに委任します。',
	nonceAt: '（ブロック{block}）',
	nonceOnChain:
		'これはチェーンID {chain}での状況です。この認可はすべてのチェーンで有効なため、ほかのチェーンでは状況が異なる場合があります。',
	nonceStanding: {
		AlreadyUsed:
			'認可のナンスは{signed}、アカウントのナンス{atBlock|true:{at}|false:}は{current}です。すでに使用済みのため、反映されません。',
		UsableNow:
			'認可のナンスは{signed}で、アカウントのナンス{atBlock|true:{at}|false:}と同じです。ほかの人が送信すれば、今すぐ反映されます。',
		UsableInOwnTransaction:
			'認可のナンスは{signed}で、アカウントのナンス{at}{current}より1大きい値です。アカウント自身が送信するトランザクションの中で反映されます。',
		LaterNonce:
			'認可のナンスは{signed}で、アカウントのナンス{at}{current}より後の値です。それより前のナンスが使われてはじめて反映されます。',
		NotDetermined:
			'認可のナンスは{signed}です。アカウントのナンスは判定できていない（署名者が不明か、ナンスを読み取れていない）ため、反映されるかどうかはわかりません。'
	},
	DelegationAssumed:
		'このリクエストは、アカウントが{delegate}のコードを実行していると仮定して読んでいます（読み取った値ではなく仮定です）。',
	OtherEvents:
		'標準のトークンイベントではないログが{n}件あります。その内容はここには表示していません。',
	RegistryUnread:
		'ERC-7730レジストリを読み取れませんでした（{reason}）。ここでは、表示定義ファイルに従った表示はしていません。',
	envOwnHeader: 'ブロックの時刻、coinbase、乱数はそのブロック自身のヘッダーの値です',
	envShifted: 'ブロックの時刻（+{seconds}秒）、coinbase、乱数は、状態を読み取ったブロックの値です',
	envEthereums: '（イーサリアムのルール。チェーンID {chain}独自のルールとは異なる場合があります）',
	RunEnvironment:
		'ガス代は課金していない（GASPRICEとBASEFEEは0として読み取り）ため、実際のリクエストではさらにガス代がかかります。送信者のアカウントのナンスは確認していません。{header}。ルール：{rules}{other}。',
	ordersNamed: '。委任先のコードが示す{n}件のアドレスに対しても同様です',
	OrdersRefused:
		'拒否されました：アカウント以外のアドレスから、{tried}を通じて、そのアドレスへ1 weiを送るよう求めましたが、アカウントは応じませんでした{named}（試行で確認。ほかの関数や呼び出し元は試していません）。',
	Precompile:
		'{address}はプリコンパイル（{name}）です。そこでは組み込みのコードが実行され、何もデプロイできず、送った資産は取り戻せません。',
	NoCodeAt: '{role}{address}には、ブロック{block}の時点でコードがありません。',
	signerIsSender: '（送信者本人）',
	signerNotSender:
		'（送信者ではありません。委任されるのは署名者のアカウントで、送信者のアカウントではありません）',
	signerForm: {
		YParity: '',
		LegacyV: '（従来形式のv = {v}で与えられており、パリティv − 27として読んでいます）',
		HighS:
			'（sが上半分の値です。このままでは拒否されますが、sを下半分の形に変えれば有効になります）'
	},
	AuthorizationSigner: '署名者：{signer}{who}{form}',
	AuthorizationHighS:
		'認可{index}は上半分のsで署名されています。プロトコルはこのままの形では拒否します（EIP-2）が、これを手にした人は誰でもsを下半分の形に変えられ、そうすれば{signer}の有効な認可になります。委任が反映される可能性は残ります。{given|true:このトランザクションではこのままの形で与えられているため、この認可はスキップされます。|false:}',
	SafeSignsMessage:
		'実行されると、Safe {safe}は{bytes}バイトのメッセージ（SafeMessageハッシュ{hash}）を署名済みとして記録します。以後、ERC-1271の検証ではこのメッセージをSafeの署名として受け入れ、所有者が改めて署名する必要はありません。{mayBeHash|true:メッセージは32バイトで、何かのハッシュである可能性があるため、Safeが何を受け入れるのかはメッセージからは読み取れません。|false:}',
	TrailingBytes:
		'表示しているすべての引数の後に、コールデータが{bytes}バイト続いています。そのアドレスのコードはこれを読み取れますが、中身はここでは示していません。',
	DutchAuctionAt:
		'ブロック{block}の時刻{dated|true:（{time}）|false:}では{now}です。{start}の{startAmount}から、{end}の{endAmount}へと変わります{zero|true:（その時点で0）|false:}。',
	DutchAuction:
		'対価の項目{item}は、{start}から{end}にかけて{startAmount}から{endAmount}へと下がります{zero|true:。終了間際に約定すると、支払いは（ほぼ）ゼロになります|false:}。',
	proceedsNone:
		'{@who|signer:このアカウントへの支払いはまったくありません|observer:送信者への支払いはまったくありません}',
	proceedsSome:
		'{@who|signer:このアカウントが受け取るのは{amount}以上|observer:送信者が受け取るのは{amount}以上}',
	proceedsEach:
		'{other}以上が{recipient}へ支払われ、この注文がそのトークンで支払う額の{share}にあたります（{mine}）',
	ProceedsMaterial: '{list}。',
	ProceedsFee:
		'{list}：1%以下で、残りは{@who|signer:このアカウント|observer:送信者}に支払われるため、代金の分配ではなく、手数料にあたります。',
	SignerDelegated:
		'{account}は{delegate}のコードを実行しています{atBlock|true:（ブロック{block}）|false:}。',
	readHash: '（{hash}）',
	readChain: '、チェーンID {chain}',
	ReadAtFirst:
		'ブロック{block}{h}{chain}。トランザクション{tx}を含むブロックの親ブロックで、シミュレーションはこのブロックの状態から始まります（このトランザクションはブロック内で最初のものです）。',
	ReadAtApplied:
		'トランザクション{tx}の直前（ブロック{next}の{position:nth}番目）{chain}：ブロック{block}の後の状態に、同じブロック内でこれより前のトランザクションを反映したものです。',
	ReadAtNotApplied:
		'ブロック{block}の後の状態{h}{chain}で、トランザクション{tx}の直前（ブロック{next}の{position:nth}番目）ではありません。同じブロック内でこれより前にある{indexed|true:{index}件の|false:}トランザクションは反映していません。',
	ReadAt: 'ブロック{block}{h}{chain}{latest|true:（確認を開始した時点の最新ブロック）|false:}',
	channel: {
		SaysVerified: '検証済みとしています{said|true:（{text}）|false:}',
		NotVerified: '検証されていません',
		NoAnswer: '使える応答がありません{said|true:（{text}）|false:}',
		NotForThisChain: 'このチェーンは対象外',
		NotAsked: '照会していません'
	},
	channelOf: '{channel}：{what}',
	SourcesFound: '{channel}上の{contract}、{language}、コンパイラ{compiler}{today}',
	calledWhose: { implementation: '実装コントラクトの', contract: 'コントラクトの' },
	channelUnnamed: '取得元',
	CalledReproduced: '{signature}（Elumeで再現した{whose}ABIからハッシュを計算）',
	CalledFunction:
		'{signature}（{whose}ABIによる）。このシグネチャのハッシュは確かに{selector}になりますが、元になったABIは{channel}の主張で、ここでは再現していません。',
	DecodedReproduced:
		'チェーン上のコードを再現したソースコードのABIで、Elumeでデコードしました（名前はそのソースコードによります）',
	Decoded:
		'{channel}が提供するABIでElumeがデコードしました。このABIはここでは再現していないため、引数の型と名前は{channel}の主張です。',
	fixed: {
		'No verified sources':
			'応答した取得元のどれにも、このコードのソースコードがないため、何をするかは読み取れません。',
		'What a simulation cannot promise':
			'リクエストがブロックに取り込まれる前にチェーンの状態が変わることがあります（残高、価格、承認額、先に実行されるほかのトランザクションなど）。そのため、上の数値がすべて実行時の状態に対して正確でも、結果は異なる場合があります。',
		"Events are the tokens' own account":
			'トークンのイベントはトークンコントラクトが自ら発行したもので、balanceOf、symbol()、decimals()もそのコントラクト自身のコードです。コントラクトはどんなイベントでも発行でき、どんな値でも返せます。ネイティブコインの変化は、シミュレーションした状態そのものから得ています。',
		'Upgradeable proxy':
			'実行するコード（実装コントラクト）のアドレスはプロキシに保存されているため、プロキシを管理する人はいつでも別のコードに切り替えられます。以下は現時点の内容です。',
		'Delegates the account (EIP-7702)':
			'このトランザクションにはEIP-7702の委任の認可が含まれています。プロトコルが適用する認可ごとに、署名者のアカウントのコードが記載のコントラクトに設定され、以後はそのコントラクトがアカウントの資産すべてを管理します。それぞれが適用されるかどうかは、各認可に記載しています。',
		'What the signed authorization does':
			'署名すると、このタプルは、手にした人なら誰でもEIP-7702トランザクション（タイプ4）に含められる許可になり、どのアカウントからでも送信できます。プロトコルは署名者のアカウントのコードを委任先のコードに設定し、別の認可で置き換えられるまで、そのコードがアカウントの資産すべてを管理します。',
		'Transaction type: not stated':
			'タイプもタイプ固有のフィールドも記載がないため、ウォレットが決めます。',
		'Names shown for addresses':
			'トークンの名前とシンボルはトークンのコントラクト自身によるもので、ENS名は逆引きレコードを正引きで確認したものです。コントラクトはどんな名前でも名乗れます。各名前の横にアドレスを表示しています。',
		'What the items are worth':
			'ここでは価格はわかりません。注文で渡すものと、注文者に戻ってくるものを比べてください。',
		'Who the spender is':
			'承認先が知られたコントラクトか、誰かのアカウントかは、ここでは確認していません。',
		'What accepts this signature':
			'メッセージの署名は、渡された先のコードやサービスが検証します。リクエストにはそれがどこかの記載がないため、何として受け入れられるかは判定できません。',
		'Where this signature is used':
			'メッセージの署名は、本文に書かれていない限り、サイト、コントラクト、チェーンのいずれにも結び付きません。どこで使われるかは、リクエストからは判定できません。',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'1行目がサインインの形式です。記載されたドメインは署名を求めているサイトと照合しておらず、メッセージのほかの部分も解析していません。'
	}
} satisfies DetailsText;
