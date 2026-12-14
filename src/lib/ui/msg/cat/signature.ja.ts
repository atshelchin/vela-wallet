/**
 * コアのメッセージ（signature）：各IDの日本語テンプレート。`JA`（`../ja.ts`）に展開され、その
 * `satisfies Templates` によってすべてのIDに日本語があることが保証されます。
 */
import type { MsgKey, Template } from '../types.ts';

export const JA_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: '有効なJSONではありません。',
	SigWhoSignsIt:
		'リクエストに署名者が書かれていないため、署名者がこのトークンや注文の持ち主本人かどうか、受け取る資産が署名者に届くかどうかは、ここでは判定できません。',
	SigNoPracticalDeadline: 'この署名は、ナンスが使われるまでいつでも提出できます。',
	SigWhichTokenThisIs:
		'トークンの名前、シンボル、小数桁数はここでは読み取っていません。金額は最小単位で表示しています。',
	SigWhetherTheNonceIsCurrent:
		'この署名を使えるのは、トークン側にある所有者のナンスが署名されたナンスと一致している間だけです。ここではそのナンスを読み取っていません。',
	SigWhoTheSpenderIs:
		'承認先が既知のコントラクトなのか、誰かのアカウントなのかは、ここでは確認していません。',
	SigNoPracticalDeadline2: 'この認可は、使われるか取り消されるまで、いつでも提出できます。',
	SigWhetherTheTokenHonoursThis:
		'検証コントラクトがEIP-3009を仕様どおりに実装しているかどうかは、そのコード次第です。',
	SigDataMayBeAHash:
		'内側のメッセージは32バイトです。何かのハッシュ（トランザクションや別のメッセージなど）である可能性があり、その元の内容はリクエストからはわかりません。',
	SigWhatTheInnerMessageIs:
		'バイト列は上に表示しています。その意味は署名を求めている側が決めるもので、ここでは解釈していません。',
	SigNoDeadline: 'expiryが0のため、この署名はナンスが使われるまでいつでも提出できます。',
	SigWhichTokenThisIs2: 'トークンの名前とシンボルはここでは読み取っていません。',
	SigWhetherTheNonceIsCurrent2: 'トークン側にある保有者のナンスは、ここでは読み取っていません。',
	SigWhetherPermit2MayMoveTheseTokens:
		'Permit2がトークンを送付できるのは、署名者がそのトークンでPermit2を承認している（ERC-20の承認がある）場合だけです。ここではその承認を読み取っていません。',
	SigWhetherTheNoncesAreCurrent:
		'署名された各ナンスは、この所有者・トークン・承認先についてのPermit2の現在のナンスと一致している必要があります。ここでは読み取っていません。',
	SigWhichTokensTheseAre:
		'名前、シンボル、小数桁数はここでは読み取っていません。金額は最小単位で表示しています。',
	SigWhetherPermit2MayMoveTheseTokens2:
		'Permit2がトークンを送付できるのは、署名者がそのトークンでPermit2を承認している場合だけです。ここでは読み取っていません。',
	SigWhetherTheNonceIsUnused:
		'Permit2のナンスは1回限りで、使う順番は問いません。このナンスが使用済みかどうかは、ここでは読み取っていません。',
	SigNothingGuaranteedInReturn:
		'署名者が受け取る分の最低額はすべて0です。約定しても、署名者が何も受け取れない場合があります。',
	SigWhetherPermit2MayMoveTheseTokens3:
		'Permit2がトークンを送付できるのは、スワップ利用者がそのトークンでPermit2を承認している場合だけです。ここでは読み取っていません。',
	SigWhoOwnsTheSafe:
		'署名者がSafeの所有者かどうか、Safeの必要署名数は、ここでは読み取っていません。',
	SigWhetherTheNonceIsCurrent3:
		'Safeの現在のナンスはここでは読み取っていません。現在より後の番号のナンスであれば、それより前のナンスが使われた後に使えるようになります。',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'DELEGATECALLで実行されるコードは、Safeの権限で実行されます。シミュレーションでは、あるブロック時点の状態で1回だけ実行しています。ほかの状態でそのコードが何をするか、変更した内容を通じて後で何が起きるかはわかりません。',
	SigNothingComesBackToTheOfferer:
		'注文者に支払われる対価はありません。注文に応じた相手が提供アイテムを受け取り、支払いがあればすべてほかの相手に渡ります。',
	SigWhatTheItemsAreWorth:
		'価格はここではわかりません。注文で渡すものと、注文者に戻ってくるものを比べてください。',
	SigWhichTokenIdsACriteriaItemCovers:
		'criteriaアイテムは、Merkleルートが表すIDの集合のいずれか（ルートが0ならすべてのID）に一致します。どのIDが対象かは、ここでは判定できません。',
	SigWhetherTheCounterIsCurrent:
		'Seaportにある注文者のカウンターは、ここでは読み取っていません。注文者がカウンターを上げると、この注文は無効になります。',
	SigWhetherTheItemsCanMove:
		'Seaport（またはコンジット）が提供アイテムを動かすには、トークンごとに注文者の承認が必要です。ここでは読み取っていません。',
	SigWhatTheAppDataSays:
		'署名されるappDataは、チェーンの外に保管されたアプリデータのハッシュです。アプリデータには、決済の前後に実行されるフックやパートナー手数料が含まれることがあります。その内容は、Elumeで計算したハッシュが署名されたものと一致するアプリデータからだけ読み取ります（アプリデータの項目を参照）。',
	SigWhetherTheTokensCanMove:
		'決済には、売るトークンについての所有者の承認（CoW Protocolのvault relayerへの承認）が必要です。ここでは読み取っていません。',
	SigTheOrderNeverExpires: 'maker traitsに有効期限が設定されていません。',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'この注文には拡張またはインタラクションの呼び出しが含まれています（saltに組み込まれています）。それらが何をするかは、ここでは解釈していません。',
	SigWhetherTheTokensCanMove2:
		'ルーターが注文者の渡す資産を動かすには、注文者の承認が必要です。ここでは読み取っていません。',
	UnlimitedPermit2Allowance:
		'承認の有効期限が切れるまで、{spender}は署名者が保有するトークン{token}をすべて送付できるようになります。',
	AllowanceLastsUntil:
		'{until|TimeNeverLargest:トークン{token}の承認に有効期限はありません。有効期限：{until}。|other:トークン{token}の承認は{until}まで有効です。}',
	SpenderCouldTakeAllOwners:
		'{spender}は、所有者のトークンを、今ある分もこれから受け取る分もすべて送付できるようになります。',
	SpenderCouldTakeAllHolders:
		'{spender}は、保有者のトークンを、今ある分もこれから受け取る分もすべて送付できるようになります。',
	DelegatecallRunsAsSafe:
		'{to}のコードがSafeの権限で実行され、Safeのストレージと資産を完全に操作できます。',
	DelegatecallReadsAsTokenCall:
		'データは{name}で、通常のトークンの呼び出しのように見えます。しかしDELEGATECALLでは、{to}自身のコードがSafeの権限で実行されます。そのコードが{name}という名前で何をするにせよ、Safeのストレージ（所有者や実装コントラクト）を書き換えることも、資産を動かすこともできます。',
	ChangesTheSafeItself:
		'このトランザクションはSafe自身の{name}を呼び出します。Safeを誰が管理するか、どのアドレスがSafeに代わって操作できるかが変わります。',
	OneOwnerAlone:
		'この呼び出しはSafeの必要署名数を1にします。それ以降は、所有者のうち誰か1人だけで、Safeから何でも実行できます。',
	OneOwnerAloneAdded:
		'この呼び出しはSafeの必要署名数を1にします。それ以降は、追加される所有者（{added}）を含め、所有者のうち誰か1人だけで、Safeから何でも実行できます。',
	TokenSymbolDecimals: '{symbol}、小数桁数{decimals}',
	TokenSymbolNoDecimals: '{symbol}（小数桁数の応答なし）',
	TokenNoSymbolDecimals: 'シンボルの応答なし、小数桁数{decimals}',
	TokenAnswersNeither: 'symbol()にもdecimals()にも応答しません。トークンではない可能性があります。',
	AddressNamed: '{address}（{name}）',
	FormatIs: '{format}',
	AmountUnlimited: '無制限',
	RawUnitsParen: '{n}（最小単位）',
	AmountAtBlock: 'ブロック{block}時点で{amount}',
	SignedIsWholeBalance:
		'署名された金額は、ブロック{block}時点で支払う側が保有するこのトークンの残高全額と同じです。',
	BalanceUndetermined: '判定できません：トークンがbalanceOfに応答しません。',
	AuthorizationStateUnused:
		'ブロック{block}時点で未使用：authorizationStateがfalseのため、トークンはこの署名を1回だけ受け付けます',
	AuthorizationStateUsed:
		'ブロック{block}時点でauthorizationStateがtrueです。このナンスは使用済みか取り消し済みのため、トークンはこの署名をもう受け付けません。',
	AuthorizationStateUnanswered:
		'コントラクトがauthorizationState(authorizer, nonce)に応答しません。この認可が使用済みかどうかは判定できず、コントラクトがEIP-3009を実装していない可能性もあります。',
	TokenNonceCurrent: '現在のナンス：{nonce}（トークンが次に受け付ける番号）',
	TokenNonceUsed:
		'トークンが受け付けるナンスは{nonce}です。この署名のナンス{signed}はすでに使われているため、もう提出できません。',
	TokenNonceLater:
		'トークンが受け付けるナンスは{nonce}です。この署名（ナンス{signed}）は、それより前の番号が使われた後でなければ使えません。',
	TokenNonceUnanswered:
		'コントラクトがnonces(owner)に応答しません。このコントラクトは、この形式のPermit署名に対応していない可能性があります。',
	DomainMatches:
		'コントラクト自身の{getter}と一致します。リクエストが署名するドメインは、このコントラクトが検証するドメインです（チェーンを限定するかどうかは、上に示したドメイン自体の内容によります）。',
	DomainDiffers:
		'コントラクトの{getter}は{theirs}で、リクエストから計算した{computed}ではありません。このリクエストへの署名は、このコントラクトでは検証を通りません（名前、バージョン、チェーン、コントラクトのいずれかが異なります）。',
	DomainUnanswered: 'コントラクトが{getter}に応答しません。',
	Permit2NotApproved:
		'署名者は{token}でPermit2を承認していません。このトークンでPermit2を承認するトランザクションが送信されるまで、この署名ではこのトークンを動かせません。',
	NonceCurrent: '現在のナンス：{nonce}',
	NonceUnused: '未使用',
	Permit2NonceUsed:
		'このトークンと承認先について{who}が受け付けるナンスは{nonce}です。署名されたナンス{signed}はもう使えません。',
	Permit2NonceLater:
		'{who}が受け付けるナンスは{nonce}です。署名されたナンス{signed}はまだ使えません。',
	Permit2NonceMarkedUsed:
		'{who}はこの署名のナンスを使用済みにしています。この署名はもう使えません。',
	SignerNotSafeOwner: '{signer}はSafeの所有者に含まれていません。Safeはこの署名を数に入れません。',
	NoGetOwners: '検証コントラクトがgetOwners()に応答しません。',
	SafeThresholdNeeded: '必要な署名：{n}件',
	SafeNonceCurrent: '現在のナンス：{nonce}（次に実行されるトランザクション）',
	SafeNonceAlreadyUsed:
		'Safeのナンスは{nonce}です。ナンス{signed}のトランザクションはすでに実行されているため、このトランザクションはもう実行できません。',
	SafeNonceLater:
		'Safeのナンスは{nonce}です。このトランザクション（ナンス{signed}）は、それより前のトランザクションが実行された後でなければ実行できません。',
	NftNotOfferers:
		'{collection} #{id}の所有者は注文者ではなく{owner}です。この状態のままでは、注文は約定できません。',
	OperatorMayMoveItems: '{operator}は、このコレクションで注文者が保有するアイテムを動かせます。',
	OperatorNotApproved:
		'注文者は{collection}で{operator}を承認していません。承認するまで提供アイテムは動かせないため、今のままでは注文は約定できません。',
	OperatorUnanswered:
		'{collection}がisApprovedForAllに応答しません。アイテムを動かせるかどうかはわかりません。',
	SeaportCancelled:
		'注文者のカウンターは{counter}で、署名された{signed}ではありません。Seaportはこの注文をもう受け付けません。',
	NoGetCounter: '検証コントラクトがgetCounter()に応答しません。',
	PartyNoCode: '{address}：ブロック{block}時点でコードなし',
	PartyNoCodeSigner: '{address}：ブロック{block}時点でコードなし（署名者）',
	PartyDelegated: '{address}：{delegate}に委任（EIP-7702）しているアカウント',
	PartyContract: '{address}：コントラクト（コード{bytes}バイト）',
	CodeIsPublishedHere:
		'{name}：コードは公開されている{kind}のデプロイ（{address}）と同じで、このアドレスがそのデプロイです',
	CodeIsPublishedElsewhere:
		'{name}：コードは公開されている{kind}のデプロイ（{address}）と同じで、ここに改めてデプロイされたものです。',
	DeadlineInDays: 'チェーン上で読み取ったブロック{block}の時刻（{time}）から約{days}日後',
	DeadlineUnderADay: 'チェーン上で読み取ったブロック{block}の時刻（{time}）から1日未満',
	WhatIsSignedUndetermined:
		'判定できません。書き出したデータにはどのチェーンのどのSafeかが書かれておらず（{fields}がありません）、所有者が署名するダイジェストはその両方をもとに計算されます。',
	FieldsNotSigned:
		'{fields}（{n}件）はどの型にも宣言されていない項目のため、署名される内容には含まれません。ただし、ページ上に表示されることはあります。',
	FormatNotRecognized:
		'この署名で何が認められるかは、{contract}のコードで決まります。メッセージの各項目は上に表示していますが、その意味はここでは解釈していません。',
	FormatNotRecognizedNoContract:
		'この署名で何が認められるかは、署名を検証するコントラクトのコードで決まります。メッセージの各項目は上に表示していますが、その意味はここでは解釈していません。',
	DomainNoChainId:
		'ドメインにchainIdがないため、検証コントラクトがこのドメインを受け付けるチェーンであれば、どのチェーンでも同じ署名が有効です。',
	DomainChainNotSigned:
		'ドメインにチェーンは書かれていますが、型にchainIdが含まれていないため、チェーンは署名の対象に含まれません。検証コントラクトがこのドメインを受け付けるチェーンであれば、どのチェーンでも同じ署名が有効です。',
	OrderBuysPaidElsewhere: 'この注文で買うものは、署名者ではなく{receiver}に渡ります。',
	OrderReceivesPaidElsewhere: 'この注文で受け取るものは、署名者ではなく{receiver}に渡ります。',
	LibraryMultiSendCallOnly:
		'呼び出し先のコードは{name}です（ハッシュはsafe-deploymentsが公開しているものと一致します）。SafeがDELEGATECALLで使うために公開しているライブラリで、一括実行の呼び出しをSafeから1件ずつ順に実行し、その中にDELEGATECALLが1件でもあれば一括実行全体を拒否します。Safeの権限で実行されるため、その動作はすべてSafe自身の動作になります。',
	LibraryMultiSend:
		'呼び出し先のコードは{name}です（ハッシュはsafe-deploymentsが公開しているものと一致します）。SafeがDELEGATECALLで使うために公開しているライブラリで、一括実行の呼び出しをSafeから1件ずつ順に実行します。Safeの権限で実行されるため、その動作はすべてSafe自身の動作になります。',
	LibrarySignMessageLib:
		'呼び出し先のコードは{name}です（ハッシュはsafe-deploymentsが公開しているものと一致します）。SafeがDELEGATECALLで使うために公開しているライブラリで、メッセージをSafeが署名したものとして（EIP-1271の検証用に）Safeのストレージに記録します。Safeの権限で実行されるため、その動作はすべてSafe自身の動作になります。',
	LibraryCreateCall:
		'呼び出し先のコードは{name}です（ハッシュはsafe-deploymentsが公開しているものと一致します）。SafeがDELEGATECALLで使うために公開しているライブラリで、Safeをデプロイ者としてコントラクトをデプロイします。Safeの権限で実行されるため、その動作はすべてSafe自身の動作になります。',
	LibrarySafeMigration:
		'呼び出し先のコードは{name}です（ハッシュはsafe-deploymentsが公開しているものと一致します）。SafeがDELEGATECALLで使うために公開しているライブラリで、Safeを公開されている別のSafeシングルトンに切り替え、フォールバックハンドラーを設定することもあります。Safeの権限で実行されるため、その動作はすべてSafe自身の動作になります。',
	LibrarySafeToL2Migration:
		'呼び出し先のコードは{name}です（ハッシュはsafe-deploymentsが公開しているものと一致します）。SafeがDELEGATECALLで使うために公開しているライブラリで、SafeをそのシングルトンのL2版に切り替えます。Safeの権限で実行されるため、その動作はすべてSafe自身の動作になります。',
	LibraryWithBatch:
		'{library}一括実行には{n}件の呼び出しがあり、DELEGATECALLは含まれていません。それらが何をするかはシミュレーションに示しています。',
	UnlimitedPermit2Expired:
		'この署名はトークン{token}の無制限の承認を与えるものですが、その承認は読み取ったブロックより前の{at}に有効期限が切れています。この承認では誰も何も送付できません。',
	GrantHolds: '{meaning}これは、{rests}を前提としています。',
	GrantMeansPermit:
		'この署名を持っている人なら誰でも、これをトークンのコントラクトに提出できます。提出すると、{owner}のトークンに対する{spender}の承認額が{unlimited|true:無制限|false:{amount}（最小単位）}に設定され（現在の承認額は置き換えられます）、承認先はその額まで、いつでも送付できるようになります。承認そのものは期限切れになりません。署名の有効期限が制限するのは、署名を提出できる期間だけです。',
	GrantMeansTransferAuth:
		'{receive|true:{to}（受取人。receiveWithAuthorizationの呼び出し元として）だけが|false:この署名を持っている人なら誰でも}この署名をトークンのコントラクトに提出でき、提出するとトークンのコントラクトは{unlimited|true:無制限の量の|false:{amount}（最小単位）の}トークンを{from}から{to}へ1回だけ送付します。その後、このナンスは使用済みになります。提出できるのは、「使用可能（この時刻より後）」の時刻より後で、かつ「使用可能（この時刻より前）」の時刻より前の間だけです。',
	GrantMeansSafeMessage:
		'Safe（アドレス：{safe}）の所有者のうち、必要署名数に達する人数がこれに署名すると、そのSafeはERC-1271のisValidSignatureに対して、内側のメッセージをSafeが署名したものとして応答します。そのメッセージへのSafeの署名を受け入れるコントラクトは、それに基づいて動作します。内側のメッセージが何を意味するかは、このメッセージには書かれていません。',
	GrantMeansAuthority:
		'この署名を持っている人なら誰でも、これをコントラクト（アドレス：{at}、関数：{function}）に提出できます。提出すると、{who}がそこで{signer|true:署名者|false:{owner}}に代わって操作できるようになります：{scope}',
	GrantMeansAuthorityRevoked:
		'この署名を持っている人なら誰でも、これをコントラクト（アドレス：{at}、関数：{function}）に提出できます。提出すると、{who}がそこで{signer|true:署名者|false:{owner}}に代わって操作する権限は取り消されます。',
	ScopeComet:
		'Compound III（Comet。allowBySigはその拡張であるCometExtにあります）では、マネージャーはこのアカウントのベース資産と担保を引き出し・送付でき、このアカウントを担保に借り入れもできます（CometのhasPermission）。',
	ScopeMorpho:
		'Morpho Blueでは、認可されたアドレスはこのアカウントに代わって引き出し、借り入れ、担保の引き出しができます（Morphoの_isSenderAuthorized）。',
	ScopeAave:
		'Aave V3では、委任を受けた側は委任した側の信用で、署名された額まで借り入れができます（信用委任）。債務は委任した側のものになります。',
	GrantMeansCancelAuth:
		'この署名を持っている人なら誰でも、これをトークンのコントラクトに提出できます。提出すると、トークンのコントラクトは{authorizer}がこのナンスで行った認可を使用済みにします。その認可はもう提出できません。',
	GrantMeansDaiAllowed:
		'この署名を持っている人なら誰でも、これをトークンのコントラクトに提出できます。提出すると、{holder}のトークンに対する{spender}の承認額がuint256の最大値（無制限）に設定され、承認先はいつでもそれを使えるようになります。',
	GrantMeansDaiRevoked:
		'この署名を持っている人なら誰でも、これを提出して、{holder}のトークンに対する{spender}の承認額を0にできます。',
	GrantMeansPermit2Allowance:
		'この署名を持っている人なら誰でも、署名の有効期限まで、これをPermit2に提出できます。提出すると、Permit2は、承認の有効期限が来るまで、{spender}が署名者のトークン{token}を{unlimited|true:無制限に|false:最大{amount}（最小単位）まで}Permit2経由で送付できるようにします。送付のたびに承認額は減ります{largest|true:（ただし、無制限の承認額は減りません）|false:}。',
	GrantMeansPermit2Transfer:
		'この署名を使えるのは{spender}だけです。有効期限までに1回だけ、署名者のトークン{token}を{unlimited|true:無制限に|false:最大{amount}（最小単位）まで}、自分で選んだアドレスへ送付できます。送付先は署名の内容に含まれていません。',
	GrantMeansUniswapXRejected:
		'リアクターは、署名されたとおりのこの注文を受け付けません：{reasons}。リアクターはこの署名を使えないため、この署名で送付されるものはありません。',
	GrantMeansUniswapX:
		'注文の期限まで、約定者はリアクターにこの注文を1回だけ約定させられます。リアクターはPermit2を通じて{swapper}からトークン{token}を{unlimited|true:無制限に|false:最大{amount}（最小単位）まで}受け取って約定者に渡し、約定者は同じトランザクションの中で次を支払う必要があります：{pays}。出力が1つでも不足すると、約定全体がリバートします。この範囲内で、金額は約定の時点{cosigner|true:と共同署名者|false:}によって変わります。',
	UniswapXPays: '{to}へトークン{token}を{unlimited|true:無制限の量|false:{amount}（最小単位）以上}',
	UniswapXPaysNothing: 'なし（注文に出力がありません）',
	UxRejectInputAbove: '入力の開始額が終了額を上回っている（IncorrectAmounts）',
	UxRejectOutputBelow: 'ある出力の開始額が終了額を下回っている（IncorrectAmounts）',
	UxRejectBothDecay: '入力とある出力の両方が減衰する（InputAndOutputDecay）',
	UxRejectEndBeforeStart: '減衰の終了が開始より前になっている（OrderEndTimeBeforeStartTime）',
	UxRejectDeadlineBeforeEnd: '期限が減衰の終了より前になっている（DeadlineBeforeEndTime）',
	UxRejectCurve: '点が16個を超える減衰曲線がある（InvalidDecayCurve）',
	UxRejectReactor:
		'注文がリアクターとして指定しているのは{reactor}で、承認先ではない（InvalidReactor）',
	UxRejectToken:
		'署名された送付はトークン{signed}のもので、注文の入力であるトークン{input}ではない',
	UxRejectAmount:
		'署名された送付は最大{signed}（最小単位）で、注文の最大入力{input}（最小単位）と異なる',
	UxRejectNonce: '署名されたナンスが注文のナンスと異なる',
	UxRejectDeadline: '署名された期限が注文の期限と異なる',
	UxRejectedNotFillable:
		'{reasons}。注文に表示されている内容は、実行できる内容ではありません。リアクターは注文から送付を組み立てて検証するため、この署名はこの注文には使えません。',
	GrantMeansSafeTx:
		'この署名は、このトランザクションそのもの（このナンス）に対する所有者1人分の承認です。承認した所有者が十分な数（Safeの必要署名数）に達すると、誰でもこれを実行でき、Safeは{to}を{data|true:上のデータを付けて|false:}{delegate|true:DELEGATECALLで呼び出し|false:呼び出し}{paid|true:、その後{receiver}にガス代を払い戻します：{refund}|false:ます}。',
	GrantMeansSeaportRestricted:
		'{offerer|true:注文者|false:ゾーン自体}、またはゾーン{zone}が認めた相手は、注文が有効な間この注文を約定でき（制限付き注文。SeaportでいうFULL_RESTRICTEDとPARTIAL_RESTRICTED）、注文者が渡すアイテムをすべて受け取ります。ただし、対価の各アイテムが同じ約定の中でそれぞれの受取人に支払われることが条件です。',
	GrantMeansSeaportOpen:
		'注文が有効な間にこの注文を約定させた人は（注文の種類による制限がないため、誰でも約定できます）、注文者が渡すアイテムをすべて受け取ります。ただし、対価の各アイテムが同じ約定の中でそれぞれの受取人に支払われることが条件です。',
	GrantMeansCowSell:
		'注文の有効期限まで、ソルバーはこの注文を決済できます。トークン{sell}を最大{sell_amount}（最小単位。ほかに手数料として最大{fee}）売却して、トークン{buy}を{buy_amount}（最小単位）以上得て、それを{owner|true:注文の所有者|false:{to}}に支払います。',
	GrantMeansCowBuy:
		'注文の有効期限まで、ソルバーはこの注文を決済できます。トークン{buy}をちょうど{buy_amount}（最小単位）購入して{owner|true:注文の所有者|false:{to}}に支払い、その代わりに売却するのはトークン{sell}の最大{sell_amount}（最小単位。ほかに手数料として最大{fee}）です。',
	GrantMeansCowKindUnknown:
		'注文の種類は{kind}で、sellでもbuyでもありません。決済コントラクトはこの注文を受け付けません。',
	GrantMeansOneInchExtension:
		'この注文を約定できる相手（上記参照）は、有効期限まで、約定者側の資産と引き換えに注文者の資産を受け取れます。この注文には拡張機能があり、拡張機能は金額を変えられるため、署名されたレートは上限にも下限にもなりません（下記参照）。',
	GrantMeansOneInch:
		'この注文を約定できる相手（上記参照）は、有効期限まで、署名されたレートで、約定者側の資産と引き換えに注文者の資産を受け取れます。注文が部分約定を禁止していない限り、部分約定ではそれに比例した分を受け取ります。',
	RestsEip2612: 'トークンがEIP-2612を仕様どおりに実装していること',
	RestsEip3009: 'トークンがEIP-3009を仕様どおりに実装していること',
	RestsSafeFallbackHandler:
		'SafeのフォールバックハンドラーがSafeの公開しているCompatibilityFallbackHandlerであること',
	RestsPublishedSource: 'コントラクトが公開されているソースコードのとおりにこれを実装していること',
	RestsDaiPermit:
		'トークンがDAIのpermitを実装していること（allowed：uint256の最大値か、それ以外は0。expiryが0：期限なし）',
	RestsPermit2Allowance: '検証コントラクトが公開されているPermit2（AllowanceTransfer）であること',
	RestsPermit2Signature: '検証コントラクトが公開されているPermit2（SignatureTransfer）であること',
	RestsNotPermit2:
		'検証コントラクトがPermit2と同じように動作すること（ここではそうなっていません。「潜在的なリスク」を参照）',
	RestsUniswapX:
		'承認先が公開されているUniswapXの{reactor}で、UniswapXがチェーン{chain}用に掲載しているアドレスにあること（Elumeのリスト。そのアドレスのコードがこのリアクターかどうかは、ここでは確認していません）{canonical|true:|false:、および検証コントラクトがPermit2と同じように動作すること（ここではそうなっていません。「潜在的なリスク」を参照）}',
	RestsSafeVersion: '検証アドレスのSafeが、公開されているSafe 1.1.1以降であること',
	RestsSeaport: '検証コントラクトが公開されているSeaportであること',
	RestsNotSeaport:
		'検証コントラクトがSeaportと同じように動作すること（ここではそうなっていません。「潜在的なリスク」を参照）',
	RestsCow: '検証コントラクトが公開されているCoW Protocolの決済コントラクト（GPv2Order）であること',
	RestsNotCow:
		'検証コントラクトがCoW Protocolの決済コントラクトと同じように動作すること（ここではそうなっていません。「潜在的なリスク」を参照）',
	RestsOneInch:
		'検証コントラクトが1inchのルーターで、そのmaker traitsがプロトコルの公開しているMakerTraitsLibのとおりに並んでいること（ソースコードから読み取ったもので、デプロイされたコードとは照合していません）',
	RestsNotOneInch:
		'検証コントラクトが1inchのルーターと同じように動作すること（ここではそうなっていません。「潜在的なリスク」を参照）',
	OrderPaysTheOfferer:
		'この注文は{n}点を渡し、署名どおりなら注文者に{back}を支払います。価格はここではわかりません。これらの価値とこの額を比べてください。',
	SigDeadlineFarOff:
		'この署名の期限は{time}です。それまでは、ナンスが使われない限りいつでも提出できます。',
	CancelPermitNonce:
		'提出されるまで、この署名は期限まで使えます。許可額を0にしても取り消せません。所有者のpermitナンスはそのままなので、その後もこの署名を提出できます。取り消せるのは、そのナンスを使い切ることだけです。同じナンスで所有者の別のpermitを提出します（EIP-2612にもDAIにも、permitを取り消す関数はありません）。',
	CancelPermit2Allowance:
		'提出されるまで、この署名は期限まで使えます。Permit2の許可を取り消しても（approveで0、またはlockdown）この署名は取り消せません。どちらも署名されたナンスを変えず、後で提出すれば許可が再び設定されます。署名者のアカウントからPermit2の{function}を送ると、そのナンスが進んで取り消されます。',
	CancelPermit2Unordered:
		'使われるまで、この署名は期限まで使えます。どの許可を取り消しても関係ありません。署名者のアカウントからPermit2の{function}を送ると、そのナンスが使用済みになり取り消されます。',
	SafeModuleActsAlone:
		'この呼び出しは{module}をSafeのモジュールとして有効にします。以後このアドレスは、所有者の署名なしにSafeから任意のトランザクションを実行でき（execTransactionFromModule）、Safeが保有するものを何でも動かせます。モジュールが無効にされるまで続きます。',
	UxEveryOutputToOthers:
		'すべての出力が署名者以外のアドレスに支払われ、署名者への出力はありません：{outputs}。',
	UxOutputTo: '{token}のトークンを少なくとも{amount}、{to}へ',
	FormatNotContractDetail:
		'このメッセージは{what}の形式ですが、ドメインが指すのは{at}で、{what}の標準のコントラクトではありません。この署名がそこで何をするかは、{at}のコードだけが決めます。',
	RecipientNotSigned: 'spender（{spender}）が、署名を使うときにトークンの行き先を決めます。',
	WitnessSigned: '{kind}（上のメッセージに表示）',
	WitnessNotInterpreted:
		'witness（{kind}）は送付と一緒に署名されます。それが何を約束するか（注文、その出力、受取人）はspenderのコードが決め、ここでは解釈しません。'
} satisfies Partial<Record<MsgKey, Template>>;
