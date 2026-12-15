/**
 * コアのメッセージ（rows）：各IDの日本語テンプレート。`JA`（`../ja.ts`）に展開され、その
 * `satisfies Templates` によってすべてのIDに日本語があることが保証されます。
 */
import type { MsgKey, Template } from '../types.ts';

export const JA_ROWS = {
	ElumeTokenList: 'Elumeのトークンリスト（{issuer}）',
	TemplateUnlimitedInEffect: '事実上無制限（{amount}）',
	TemplateUsesOwn: '金額はトークン自身の小数桁数で表示しています。',
	TemplateUsesListed: '金額はリストの小数桁数で表示しています（トークン自身の小数桁数は不明です）',
	TemplateSymbolDiffers:
		'{per}ではトークンのシンボルは{listed}ですが、トークン自身のsymbol()は{own}と応答しています。どちらもそのまま示します。{uses}。',
	TemplateDecimalsDiffers:
		'{per}ではトークンの小数桁数は{listed}ですが、トークン自身のdecimals()は{own}と応答しています。どちらもそのまま示します。{uses}。',
	UnixTimeRaw: 'UNIX時間{n}',
	TemplateSend: '{to}に{amount}を送付',
	TemplateSendFrom: '{from}から{to}に{amount}を送付',
	TemplateAllow: '{spender}に{amount}の使用を承認',
	TemplateRaise: '{spender}の承認額を{amount}増やす',
	TemplateLower: '{spender}の承認額を{amount}減らす',
	TemplatePermit:
		'{owner}のPermit署名を提出し、{spender}に{amount}の使用を認める。{deadline|TimeNeverLargest:いつでも提出できる（有効期限：{deadline}）|other:提出できるのは{deadline}まで（その時刻を含む）}',
	TemplateSentence: '{per}によると、{action}',
	TokenTemplateSays:
		'{sentence}。どのトークンかはリストに、関数の意味はERC-20規格によります。この呼び出しが実際に何をするかは、トークンのコードで決まります。',
	TokenTemplateSaysDiffers:
		'{sentence}。どのトークンかはリストに、関数の意味はERC-20規格によります。この呼び出しが実際に何をするかは、トークンのコードで決まります。{disagreements}',
	CreatorDiffersCalled:
		'Sourcifyはデプロイ者（作成トランザクションの送信者）を{deployer}としています。Blockscoutは作成者（作成を実行したアドレスで、トランザクションが呼び出した先）を{creator}としています。',
	CreatorDiffersInside:
		'Sourcifyはデプロイ者（作成トランザクションの送信者）を{deployer}としています。Blockscoutは作成者（トランザクションの内部で作成を実行したアドレス）を{creator}としています。',
	ProfileOfDeployer: 'デプロイ者{address}：{says}',
	DecodedWithRouterSignature:
		'Uniswapが公開している{signature}でデコードしました。このアドレスのコードは、ElumeがUniversal Router {version}として記録しているコードと一致します。',
	NoCandidateSignatureFits:
		'このセレクタについてデータベースにある関数シグネチャはどれも、このバイト列をデコードできません。そのため引数を表示できません。',
	SeveralSignaturesFit:
		'{signatures}はいずれもこのコールデータをデコードできますが、結果はそれぞれ異なります。コントラクトがどれを持っているかは不明なため、最初のものを表示しています。',
	DecodedWithDatabaseSignature:
		'4byte.sourcify.devの関数シグネチャでデコードしました。このデータベースには引数名がありません。4バイトのセレクタは、同じバイト列を別の意味に読む別のシグネチャにも当てはまることがあります。',
	BytesAfterArguments:
		'引数の後ろに{n}バイトが続いています。デコードした引数には影響しませんが、呼び出し先のコントラクトはこのバイト列を読み取れます（アプリが紹介タグやERC-2771の送信者を付け加えることがよくあります）。',
	RouterCommandsV2:
		'検証済みソースコードがこのコントラクトをUniversalRouterと名付けているため、Uniswapのコマンド表で読み取りました。ABIからはv2以降のルーターと読めます。コードがUniswapと同じようにコマンドを処理するかどうかは、ここでは確認していません。',
	RouterCommandsUnknownVersion:
		'検証済みソースコードがこのコントラクトをUniversalRouterと名付けているため、Uniswapのコマンド表で読み取りました。ルーターのバージョンを特定できないため、全バージョンに共通するコマンドだけを読み取っています。コードがUniswapと同じようにコマンドを処理するかどうかは、ここでは確認していません。',
	ForwardingRestsOnSignature:
		'{schema}。これは、コントラクトが関数シグネチャのとおりに動くことを前提にしています。実際に何が実行されるかは、コードで決まります。',
	ForwardedDelegatecall:
		'呼び出し{n}は{target}をdelegatecallします。そのコードはこのコントラクトのストレージと資金を使って実行されるため、このコントラクトにできることは何でもできます。',
	ForwardedDelegatecallItself:
		'呼び出し{n}はコントラクト自身をdelegatecallします。そのコードはこのコントラクトのストレージと資金を使って実行されるため、このコントラクトにできることは何でもできます。',
	V4ActionsByNameOnly: '{number}. {name}：アクションの引数はここではデコードしていません。',
	RouterCommandByte: 'コマンド{byte}',
	SchemaMulticall: 'multicall：各項目はコントラクト自身への呼び出しです',
	SchemaMulticallDeadline: '期限付きのmulticall：各項目はコントラクト自身への呼び出しです。',
	SchemaMulticallBlockHash:
		'ブロックハッシュを確認するmulticall：各項目はコントラクト自身への呼び出しです',
	SchemaAggregate: 'Multicallのaggregate：各項目はそれぞれの呼び出し先への呼び出しです。',
	SchemaTryAggregate: 'MulticallのtryAggregate：各項目はそれぞれの呼び出し先への呼び出しです',
	SchemaAggregate3: 'Multicall3のaggregate3：各項目はそれぞれの呼び出し先への呼び出しです。',
	SchemaAggregate3Value:
		'Multicall3のaggregate3Value：各項目はそれぞれの呼び出し先への、送付額付きの呼び出しです',
	SchemaExecute: 'スマートアカウントのexecute：呼び出し先への送付額付きの呼び出し1件',
	SchemaExecuteBatch: 'スマートアカウントのexecuteBatch：呼び出し先ごとに呼び出し1件',
	SchemaExecuteBatchValue:
		'スマートアカウントのexecuteBatch：呼び出し先ごとに、送付額付きの呼び出し1件',
	SchemaExecuteBatchItems: 'スマートアカウントのexecuteBatch：項目ごとに、送付額付きの呼び出し1件',
	SchemaErc7579: 'ERC-7579 / ERC-7821のexecute：実行モードに従った呼び出し',
	SchemaSafeModule: 'Safeのモジュール実行：モジュールの権限で、Safeが呼び出しを1件実行します',
	SchemaMultiSend: 'SafeのMultiSend：まとめて格納された呼び出しを、順番に1件ずつ実行します。',
	SchemaSafeExec:
		'SafeのexecTransaction：所有者の署名の確認が通った後に、Safeが呼び出しを1件実行します',
	RequestText: '{text}',
	MessageMentions:
		'本文に{what}が含まれています。メッセージへの署名だけでは何も動きません。検証する側がこの署名を何に使うかは、リクエストからはわかりません。',
	MentionsAddress: 'アドレス',
	MentionsAmount: '金額',
	MentionsWording: '送付や承認を思わせる文言',
	SiweFieldsRead:
		'このメッセージはサインインの形式です。EIP-4361が定める順序に沿って各項目を読み取り、下に表示しています。メッセージに書かれたドメインは、署名を求めているサイトと照合していません（そのサイトを見られるのはウォレットだけです）。',
	SiweFieldsNotRead:
		'1行目はサインインの形式ですが、それ以降の行がEIP-4361の定める順序になっていません（2行目にアカウント、3行目が空行、4行目に「URI: 」。または1行の説明文と空行の後、6行目に「URI: 」）。そのため各項目は読み取っていません。メッセージに書かれたドメインは、署名を求めているサイトと照合していません。',
	SiweDomainIsClaim:
		'メッセージには、{domain}が署名を求めていると書かれています。ウォレットはこれを実際に署名を求めているサイトと照合します（EIP-4361）。Elumeにはそのサイトが見えないため、このドメインはメッセージ自身が述べているものにすぎません。',
	AppDataNoDocumentZero: 'なし：ハッシュがゼロになるアプリデータはありません。',
	AppDataZeroIsEmpty:
		'読み取るアプリデータはありません。CoWのサービスは独自の取り決めで、ゼロのappDataを空のアプリデータとして扱います（この注文の署名からわかることではありません）。',
	AppDataNotAtApi:
		'CoWのAPIではこのアプリデータが見つかりませんでした。注文のアプリデータは通常、署名の後に注文と一緒にAPIへ送られ、署名を求めているページが保持しています。上の欄（アプリデータ）に貼り付けると、ハッシュが署名されたappDataと一致すれば使用します。',
	AppDataNoneAvailable:
		'ハッシュが署名されたappDataと一致するアプリデータは見つかりませんでした。上の欄（アプリデータ）に貼り付けると、ハッシュが一致すれば使用します。',
	AppDataHooksUndetermined:
		'{why}ハッシュが署名されたappDataと一致するアプリデータを読み取るまでは、フック（決済の前後に実行される呼び出し）とパートナー手数料は判定できません。「ない」という意味ではありません。',
	AmountLargest: '無制限（uint{bits}の最大値）',
	AmountUnlimitedInEffect: '{n}：事実上無制限（最小単位で2^128以上）',
	AmountRawUnread: '{n}（最小単位。トークンの小数桁数はここでは読み取っていません）',
	AmountInTokenUnits:
		'{amount}（最小単位で{raw}。小数桁数{decimals}はトークンのコントラクトの応答によります）。',
	TokenPerList:
		'{symbol}、小数桁数{decimals}：トークンを読み取るまでは、Elumeのトークンリスト（{issuer}）によります',
	TokenSymbolDiffersFromList:
		'{address}はシンボルを{own}と応答しています。Elumeのトークンリスト（{issuer}）では、このチェーン上のこのアドレスのシンボルは{symbol}です。',
	AcceptsLessThanReturned:
		'{name}の値が受け取るトークンの単位だとすると、この呼び出しは受取額が{least}まで下がっても受け入れます。今回の実行で返された額は{returned}です。',
	GrantNotNamed: '指定なし',
	GrantFromTheStart: '最初から（validAfterが0）',
	GrantBytes: '{n}バイト',
	GrantTheSigner: '署名者',
	GrantYes: 'はい',
	GrantNoRevoked: 'いいえ：取り消し済み',
	GrantTrue: 'true',
	GrantFalse: 'false',
	GrantExpiryZero: 'なし：expiryが0のため有効期限がありません。',
	GrantExpirationZero: '承認が設定されるブロックの終了時まで（expirationが0）',
	GrantAddressTheSigner: '{address}（署名者）',
	GrantUniswapXReactor: '{address}（UniswapXの{reactor}）',
	GrantOfToken: 'トークン{token}の{amount}',
	GrantGivesAtFirstDecay:
		'最初は{n}。その後は減衰曲線と基本手数料に応じて変わり、上限額を超えることはありません',
	GrantGivesAtFirstRising: '最初は{n}。オークションが進むにつれて上限額まで上がります。',
	GrantOutput: 'トークン{token}を{amount}以上、{to}へ',
	GrantOutputStarting: 'トークン{token}を{amount}以上、{to}へ（開始時は{start}）',
	GrantAuction: '{from}から{to}まで',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:{filler}のみ（独占の終了：{until}）|other:{until}までは{filler}のみ}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler}（独占の終了：{until}）。ほかの相手が約定するには、すべての受取額を{bps}ベーシスポイント多く支払う必要があります|other:{until}までは{filler}。それまでにほかの相手が約定するには、すべての受取額を{bps}ベーシスポイント多く支払う必要があります}',
	GrantCosigner:
		'{cosigner}：注文の約定時に、オークションをいつ行うか、誰が優先して約定できるかを決め、金額をスワップ利用者に有利な方向に変えることもできます。いずれもここで署名する内容には含まれていません。',
	GrantGasAdjustment: '金額は基本手数料に応じて{wei} weiを基準に変わります（上の範囲内）',
	GrantValidationContract:
		'{address}：約定のたびに問い合わせを受けます。約定を拒否することはできますが、トークンを動かすことはできません。',
	GrantSignedTransfer: 'トークン{token}を最大{amount}',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector: '{n}バイト、関数セレクタ{selector}',
	SafeDataShort: '{n}バイト（セレクタより短い）',
	SafeOperationInvalid: '{n}：有効な操作ではありません（0はCALL、1はDELEGATECALL）',
	WhoeverExecutesIt: '実行者',
	RefundAtLeastEth:
		'最低でもbaseGas × ガス価格 = {wei} wei（実行者がこのガス価格を支払う場合。実行者のガス価格が上限）に、実行で使ったガス × ガス価格を加えた額をETHで',
	RefundAtLeastToken:
		'最低でもbaseGas × ガス価格 = トークン{token}の最小単位で{n}に、実行で使ったガス × ガス価格を加えた額（実行者のガス価格による上限はありません）',
	SafeRefundPaidTo: 'Safeから{receiver}に支払い：{refund}',
	SafePaysRefund:
		'実行すると、Safeの資金から{receiver}に{refund}が支払われます。呼び出しが失敗しても支払われます。',
	SafePaysRefundNamed:
		'実行すると、Safeの資金から{receiver}に{refund}が支払われます。呼び出しが失敗しても支払われます。受取人はトランザクションに書かれているため、誰が実行しても支払いは受取人に届きます。',
	PaymentsToOthers:
		'対価のうち{n}件は、注文者ではなく{to}に支払われます（手数料やロイヤリティはこの形になりますが、資産の流用も同じ形になります）。',
	RecipientOfItems: '{address}（{n}件）',
	BatchChangesSafe:
		'{n|other:一括実行には、Safe自身の{names}に対する呼び出しが含まれています。Safeを誰が管理するか、どのアドレスがSafeに代わって操作できるかが変わります。}',
	AllowanceEmptyReturn: '判定できません：{token}は承認額を返しませんでした（空の応答）',
	BatchCall: '{to}への{op}',
	BatchCallWithValue: '{to}への{op}、{amount}（{wei} wei）',
	BatchCallNoData: '{call}、データなし',
	BatchCallData: '{call}、{n}バイトのデータ（セレクタ{selector}）',
	BatchCallDelegate:
		'{call}、{n}バイトのデータ（セレクタ{selector}）：{to}のコードがSafeの権限で実行され（DELEGATECALL）、Safeのストレージと資産を完全に操作できます。このセレクタがトークンのABIで表す関数の意味は当てはまりません',
	BatchCallDataSays: '{call}、{n}バイトのデータ（セレクタ{selector}）：{effects}',
	SeaportFullOpen: '全量約定のみ、誰でも約定可能',
	SeaportPartialOpen: '部分約定可、誰でも約定可能',
	SeaportFullRestrictedOfferer:
		'全量約定のみ、制限付き：注文者自身が約定するか、ゾーンの許可が必要（ゾーンは誰にでも許可を与えられます）',
	SeaportPartialRestrictedOfferer:
		'部分約定可、制限付き：注文者自身が約定するか、ゾーンの許可が必要（ゾーンは誰にでも許可を与えられます）。',
	SeaportFullRestrictedZone:
		'全量約定のみ、制限付き：ゾーン自身が約定するか、ゾーンの許可が必要。注文者による約定も同様です（ゾーンは誰にでも許可を与えられます）',
	SeaportPartialRestrictedZone:
		'部分約定可、制限付き：ゾーン自身が約定するか、ゾーンの許可が必要。注文者による約定も同様です（ゾーンは誰にでも許可を与えられます）。',
	SeaportContractOrder: 'コントラクト注文',
	SeaportUnknownOrderType: '不明',
	SeaportNoConduit: 'なし：Seaport自身がアイテムを移動します',
	SeaportThroughConduit: '{key}：アイテムはこのコンジットを経由して移動します。',
	SeaportItemNative: 'ネイティブコイン（イーサリアムではETH）',
	SeaportItemCriteria: '{standard}、criteria rootに一致する任意のID',
	SeaportItemUnknown: '不明なアイテムの種類',
	SeaportWei: '{n} wei（{eth}）',
	SeaportAmountMoving: '開始時は{start}、終了時には{end}に変化',
	SeaportItem: '{kind}、トークン{token}、数量{amount}',
	SeaportItemId: '{kind}、トークン{token}、IDまたはcriteria {id}、数量{amount}',
	SeaportItemTo: '{kind}、トークン{token}、数量{amount}、{to}へ',
	SeaportItemIdTo: '{kind}、トークン{token}、IDまたはcriteria {id}、数量{amount}、{to}へ',
	CowSell: '売り',
	CowBuy: '買い',
	GrantQuoted: '{text}',
	CowProceedsOwner: '注文の所有者（receiverが0）',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{asset}の{amount}',
	OneInchProceedsMaker: '注文者（receiverが0）',
	OneInchNeverExpires: 'なし（expirationが0）',
	OneInchAnyoneFills: '誰でも',
	OneInchOnlySuffix: '末尾が{suffix}のアドレスのみ',
	GrantList: '{items}',
	OneInchNoPartialFills: '部分約定不可',
	OneInchMultipleFills: '複数回の約定可',
	OneInchPreInteraction: '約定前の呼び出し',
	OneInchPostInteraction: '約定後の呼び出し',
	OneInchEpochManager: 'エポックマネージャーによる確認',
	OneInchHasExtension: '拡張あり',
	OneInchUsesPermit2: 'Permit2を使用',
	OneInchUnwrapsWeth: 'WETHをアンラップ',
	DisplayRows: '{rows}',
	DisplayRow: '{label}：{value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label}：{value}',
	EthStaysInAccount:
		'アカウントに残る：別のアドレスから送られた1 ETHは、呼び出しの後もアカウントに残っています（試行で確認）',
	EthRefusedByAccount:
		'受け付けない：アカウントが委任先のコードを実行するようになると、アカウントへの1 ETHの通常の送金は失敗します（試行で確認）',
	EthForwardedGone:
		'アカウントが{delegate}のコードを実行するようになると、別のアドレスから送られた1 ETHはアカウントに残らず、なくなります。受け取った資産を別の場所へ流すスイーパーと同じ動きで、アカウントが受け取った資産は、その行き先を管理する者の手に渡ります（試行で確認）。',
	EthForwardedTo:
		'アカウントが{delegate}のコードを実行するようになると、別のアドレスから送られた1 ETHはアカウントに残らず、{to}に移ります。受け取った資産を別の場所へ流すスイーパーと同じ動きで、アカウントが受け取った資産は、その行き先を管理する者の手に渡ります（試行で確認）。',
	AddressGainedWei: '{address}（+{wei} wei）',
	AnotherAddress: '別のアドレス',
	TokensLeaveAccount:
		'アカウントがUSDC、USDT、WETHをいくらか保有していると仮定すると、{delegate}のコードを実行するアカウントを{callers}が呼び出したとき、{symbols}がアカウントから出ていきました。アカウントの鍵がなくても、保有資産を他者が持ち出せます（試行で確認）。',
	ControllerNamedByCode:
		'{delegate}のコードに記された{controller}が、アカウントの署名なしに、{through}を通じて、アカウントからETHを送金させました。アカウントが{delegate}のコードを実行するようになると、そのアドレスを管理する者が、アカウントの保有資産を管理できます（試行で確認）。',
	ControllerIsOwner:
		'アカウントが所有者として登録している{controller}が、アカウントの署名なしに、{through}を通じて、アカウントからETHを送金させました。アカウントが{delegate}のコードを実行するようになると、そのアドレスを管理する者が、アカウントの保有資産を管理できます（試行で確認）。',
	OrdersRefused:
		'拒否：アカウント以外のアドレスが{tried}を通じて1 weiの送付を求めても、アカウントは送付しません（試行で確認。ほかの関数や呼び出し元は試していません）',
	OrdersRefusedNamed:
		'拒否：アカウント以外のアドレスが{tried}を通じて1 weiの送付を求めても、アカウントは送付しません。委任先のコードに記された{n}件のアドレスから求めても同じです（試行で確認。ほかの関数や呼び出し元は試していません）。',
	AnyoneMakesSend:
		'アカウントではないアドレスが、鍵も署名もなしに、{through}を通じて、アカウントからETHを送金させました。{delegate}に委任すると、このアカウントの資産は誰でも持ち出せます（試行で確認）。'
} satisfies Partial<Record<MsgKey, Template>>;
