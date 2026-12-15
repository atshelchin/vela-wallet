/**
 * 核心訊息（signature）：每個 id 的繁體中文（台灣）範本。併入 `ZH_TW`（`../zh-TW.ts`），由其 `satisfies Templates`
 * 確保每個 id 都有對應文字。本檔只由繁體中文（台灣）的作者編輯（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_TW_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: '這段結構化資料不是有效的 JSON。',
	SigWhoSignsIt:
		'請求沒有寫明簽署者，所以無法確定簽署者是不是這些代幣或這筆訂單的擁有者，也無法確定收益是否歸簽署者。',
	SigNoPracticalDeadline: '在 Nonce 用掉之前，這個簽名隨時都可以提交。',
	SigWhichTokenThisIs: '這裡沒有讀取這個代幣的名稱、符號和小數位數；金額以原始單位表示。',
	SigWhetherTheNonceIsCurrent:
		'只有擁有者在這個代幣上的 Nonce 等於簽署的 Nonce 時，這個簽名才能使用；這裡沒有讀取。',
	SigWhoTheSpenderIs: '這裡沒有查核被授權方是已知的合約，還是某人的帳戶。',
	SigNoPracticalDeadline2: '在這項授權被使用或被取消之前，隨時都可以提交。',
	SigWhetherTheTokenHonoursThis:
		'驗證地址上的合約是否依規範實作 EIP-3009，由這個合約的程式碼決定。',
	SigDataMayBeAHash:
		'內層訊息是 32 位元組：它可能是任何東西的雜湊值（一筆交易、另一則訊息），請求中看不出來。',
	SigWhatTheInnerMessageIs: '內層訊息的位元組顯示在上方；意義由請求方決定，這裡不加以解讀。',
	SigNoDeadline: '到期時間為 0：在 Nonce 用掉之前，這個簽名隨時都可以提交。',
	SigWhichTokenThisIs2: '這裡沒有讀取這個代幣的名稱和符號。',
	SigWhetherTheNonceIsCurrent2: '這裡沒有讀取持有者在這個代幣上的 Nonce。',
	SigWhetherPermit2MayMoveTheseTokens:
		'Permit2 只能轉移簽署者已授權給 Permit2 的代幣（每個代幣各需一筆 ERC-20 授權額度）；這裡沒有讀取這些授權。',
	SigWhetherTheNoncesAreCurrent:
		'每個簽署的 Nonce，都必須等於 Permit2 目前為這個擁有者、代幣和被授權方記錄的 Nonce；這裡沒有讀取。',
	SigWhichTokensTheseAre: '這裡沒有讀取名稱、符號和小數位數；金額以原始單位表示。',
	SigWhetherPermit2MayMoveTheseTokens2:
		'Permit2 只能轉移簽署者已授權給 Permit2 的代幣；這裡沒有讀取這些授權。',
	SigWhetherTheNonceIsUnused:
		'Permit2 的 Nonce 只能使用一次，順序不限；這裡沒有讀取這一個是否已經用過。',
	SigNothingGuaranteedInReturn:
		'給簽署者的每項輸出，最低都是 0：成交時可能完全不付給簽署者任何東西。',
	SigWhetherPermit2MayMoveTheseTokens3:
		'Permit2 只能轉移兌換方已授權給 Permit2 的代幣；這裡沒有讀取這些授權。',
	SigWhoOwnsTheSafe: '這裡沒有讀取簽署者是不是擁有者，以及這個 Safe 的門檻。',
	SigWhetherTheNonceIsCurrent3: '這裡沒有讀取 Safe 目前的 Nonce；未來的 Nonce 之後仍然可以使用。',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'透過 DELEGATECALL 執行的程式碼，就是以 Safe 本身的身分行事。模擬只在一個區塊的狀態上執行這段程式碼一次；這段程式碼在其他狀態下會做什麼，或之後透過它改動的內容會做什麼，無從得知。',
	SigNothingComesBackToTheOfferer:
		'沒有任何對價項目付給掛單方：成交的人會拿走掛單方提供的項目，任何付款都給了別人。',
	SigWhatTheItemsAreWorth:
		'Elume 不知道這些資產的價格：你可以自行比較訂單付出的內容，和回到掛單方手上的內容。',
	SigWhichTokenIdsACriteriaItemCovers:
		'criteria 項目符合某個 Merkle 根下的任一 id（根為 0 時符合任何 id）；這裡無法確定是哪些 id。',
	SigWhetherTheCounterIsCurrent:
		'這裡沒有讀取掛單方在 Seaport 的計數器；調高計數器會取消這筆訂單。',
	SigWhetherTheItemsCanMove:
		'Seaport（或 conduit）需要掛單方為每個要轉出的代幣授權；這裡沒有讀取。',
	SigWhatTheAppDataSays:
		'App data 是一份鏈下文件的雜湊值；文件可以附帶在結算前後執行的 Hook，以及合作夥伴費用。App data 的內容，只會從雜湊值（在這裡計算）等於簽署值的文件讀取（見 app data 一節）。',
	SigWhetherTheTokensCanMove:
		'結算需要擁有者為賣出的代幣授權（給 CoW Protocol 的 vault relayer）；這裡沒有讀取。',
	SigTheOrderNeverExpires: '這筆訂單的 maker traits 沒有設定到期時間。',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'這筆訂單帶有擴充功能或互動呼叫（記錄在訂單的 salt 中）；這裡不解讀它們做什麼。',
	SigWhetherTheTokensCanMove2: '路由合約需要掛單方為 makerAsset 授權；這裡沒有讀取。',
	UnlimitedPermit2Allowance: '{spender}可以轉走簽署者持有的所有代幣{token}，直到授權額度到期。',
	AllowanceLastsUntil:
		'{until|TimeNeverLargest:代幣{token}的授權額度不會到期，到期時間：{until}。|other:代幣{token}的授權額度有效到{until}。}',
	SpenderCouldTakeAllOwners:
		'{spender}可以轉走擁有者全部的代幣，現在持有的和之後取得的都包括在內。',
	SpenderCouldTakeAllHolders:
		'{spender}可以轉走持有者全部的代幣，現在持有的和之後取得的都包括在內。',
	DelegatecallRunsAsSafe: '{to}的程式碼會以 Safe 本身的身分執行，完全掌控 Safe 的儲存空間與資產。',
	DelegatecallReadsAsTokenCall:
		'資料是{name}，看起來像一般的代幣呼叫，但透過 DELEGATECALL，實際執行的是{to}自己的程式碼，而且是以 Safe 的身分執行：不論那段程式碼拿{name}這個名稱做什麼，它都可以改寫 Safe 的儲存空間（擁有者、實作合約），或轉走 Safe 的資產。',
	ChangesTheSafeItself:
		'這筆交易呼叫 Safe 自己的{name}：這個呼叫會改變誰控制 Safe，或什麼可以代表 Safe 行事。',
	OneOwnerAlone:
		'這個呼叫把 Safe 的門檻設為 1：此後任何一位擁有者，都可以單獨用 Safe 執行任何操作。',
	OneOwnerAloneAdded:
		'這個呼叫把 Safe 的門檻設為 1：此後任何一位擁有者，包括這個呼叫新增的那位（{added}），都可以單獨用 Safe 執行任何操作。',
	TokenSymbolDecimals: '{symbol}，小數位數{decimals}',
	TokenSymbolNoDecimals: '{symbol}（沒有回報小數位數）',
	TokenNoSymbolDecimals: '沒有回報符號，小數位數{decimals}',
	TokenAnswersNeither: 'symbol() 和 decimals() 都沒有回應：可能不是代幣',
	AddressNamed: '{address}（{name}）',
	FormatIs: '{format}',
	AmountUnlimited: '無上限',
	RawUnitsParen: '{n}（原始單位）',
	AmountAtBlock: '區塊{block}時為{amount}',
	SignedIsWholeBalance: '簽署的金額，等於付款方在區塊{block}時持有這個代幣的全部餘額',
	BalanceUndetermined: '無法確定：這個代幣沒有回應 balanceOf',
	AuthorizationStateUnused:
		'在區塊{block}時尚未使用：authorizationState 為 false，所以代幣會接受這項授權一次',
	AuthorizationStateUsed:
		'在區塊{block}時 authorizationState 為 true：這個 Nonce 已被使用或取消，所以代幣不會再接受這個簽名。',
	AuthorizationStateUnanswered:
		'合約沒有回應 authorizationState(authorizer, nonce)：無法確定這項授權是否已經使用，合約也可能沒有實作 EIP-3009。',
	TokenNonceCurrent: '目前：{nonce}，正是代幣預期的下一個 Nonce',
	TokenNonceUsed: '代幣預期的 Nonce 是{nonce}；這個簽名的 Nonce {signed}已經用過，所以不能再提交。',
	TokenNonceLater:
		'代幣預期的 Nonce 是{nonce}；這個簽名（Nonce {signed}）要等前面的 Nonce 都用掉之後才能使用。',
	TokenNonceUnanswered: '合約沒有回應 nonces(owner)：這個合約可能沒有實作這種 Permit。',
	DomainMatches:
		'和合約自己的{getter}一致：請求簽署的簽名域，就是這個合約檢查的簽名域（是否綁定某條鏈，取決於上方列出的簽名域本身）',
	DomainDiffers:
		'合約的{getter}是{theirs}，而不是從請求算出的{computed}：這筆請求的簽名在這個合約上無法通過驗證（名稱、版本、鏈或合約不同）。',
	DomainUnanswered: '合約沒有回應{getter}。',
	Permit2NotApproved:
		'簽署者沒有在{token}上授權 Permit2：在為這個代幣授權 Permit2 的交易送出之前，這個簽名轉不走它。',
	NonceCurrent: '目前：{nonce}',
	NonceUnused: '尚未使用',
	Permit2NonceUsed:
		'{who}對這個代幣和被授權方預期的 Nonce 是{nonce}；簽署的 Nonce {signed}已經不能再使用。',
	Permit2NonceLater: '{who}預期的 Nonce 是{nonce}；簽署的 Nonce {signed}目前還不能使用。',
	Permit2NonceMarkedUsed: '{who}已把這個簽名的 Nonce 標記為已使用：這個簽名不能再使用。',
	SignerNotSafeOwner: '{signer}不在 Safe 的擁有者之中：Safe 不會計入這個簽名。',
	NoGetOwners: '驗證合約沒有回應 getOwners()。',
	SafeThresholdNeeded: '需要{n}個簽名',
	SafeNonceCurrent: '目前：{nonce}，也就是下一筆要執行的交易',
	SafeNonceAlreadyUsed:
		'Safe 的 Nonce 是{nonce}：Nonce 為{signed}的交易已經執行過，所以這一筆不能再執行。',
	SafeNonceLater:
		'Safe 的 Nonce 是{nonce}：這筆交易（Nonce {signed}）要等前面的交易執行之後才能執行。',
	NftNotOfferers:
		'{collection} #{id}屬於{owner}，不是掛單方：只要這個 NFT 還屬於對方，這筆訂單就無法成交。',
	OperatorMayMoveItems: '{operator}可以轉移掛單方在這個系列中的項目',
	OperatorNotApproved:
		'掛單方沒有在{collection}上授權{operator}：授權之前，掛單方提供的項目無法轉移，所以這筆訂單目前無法成交。',
	OperatorUnanswered: '{collection}沒有回應 isApprovedForAll：無從得知這些項目能否轉移。',
	SeaportCancelled: '掛單方的計數器是{counter}，不是簽署的{signed}：Seaport 不再接受這筆訂單。',
	NoGetCounter: '驗證合約沒有回應 getCounter()。',
	PartyNoCode: '{address}：在區塊{block}時沒有程式碼',
	PartyNoCodeSigner: '{address}：在區塊{block}時沒有程式碼（簽署者）',
	PartyDelegated: '{address}：已委託（EIP-7702）給{delegate}的帳戶',
	PartyContract: '{address}：合約（{bytes}位元組程式碼）',
	CodeIsPublishedHere:
		'{name}：程式碼和公開發布的{kind}部署（{address}）相同，而且這裡就是那個部署地址',
	CodeIsPublishedElsewhere:
		'{name}：程式碼和公開發布的{kind}部署（{address}）相同，這個地址是另外部署的一份',
	DeadlineInDays: '在區塊{block}的時間（{time}，鏈上讀取）之後約{days}天',
	DeadlineUnderADay: '在區塊{block}的時間（{time}，鏈上讀取）之後不到一天',
	WhatIsSignedUndetermined:
		'無法確定：匯出的資料沒有說明是哪條鏈上的哪個 Safe（沒有提供{fields}），而擁有者簽署的摘要是依這兩者計算的。',
	FieldsNotSigned:
		'{fields}沒有出現在任何型別宣告中，所以不屬於簽署的內容，但頁面仍可能把{n|=1:它|other:它們}顯示出來。',
	FormatNotRecognized:
		'這個簽名允許做什麼，由{contract}的程式碼決定：訊息的欄位已顯示在上方，但這裡不解讀它們的意義。',
	FormatNotRecognizedNoContract:
		'這個簽名允許做什麼，由負責檢查這個簽名的合約程式碼決定：訊息的欄位已顯示在上方，但這裡不解讀它們的意義。',
	DomainNoChainId:
		'簽名域中沒有 chainId，所以只要驗證合約接受這個簽名域，同一個簽名在每條鏈上都有效。',
	DomainChainNotSigned:
		'簽名域寫了一條鏈，但簽名域的型別不包含 chainId，所以這條鏈不在簽署的內容中：只要驗證合約接受這個簽名域，同一個簽名在每條鏈上都有效。',
	OrderBuysPaidElsewhere: '訂單買到的東西付給{receiver}，而不是簽署者。',
	OrderReceivesPaidElsewhere: '訂單收到的東西付給{receiver}，而不是簽署者。',
	LibraryMultiSendCallOnly:
		'目標的程式碼是{name}（雜湊值與 safe-deployments 公布的相符）：這是 Safe 發布、供 DELEGATECALL 使用的函式庫，會以 Safe 的身分依序執行這批呼叫中的每一個，只要其中任何一個是 DELEGATECALL，就拒絕整批呼叫。這個函式庫以 Safe 的身分執行，所以它做的事，就是 Safe 自己做的事。',
	LibraryMultiSend:
		'目標的程式碼是{name}（雜湊值與 safe-deployments 公布的相符）：這是 Safe 發布、供 DELEGATECALL 使用的函式庫，會以 Safe 的身分依序執行這批呼叫中的每一個。這個函式庫以 Safe 的身分執行，所以它做的事，就是 Safe 自己做的事。',
	LibrarySignMessageLib:
		'目標的程式碼是{name}（雜湊值與 safe-deployments 公布的相符）：這是 Safe 發布、供 DELEGATECALL 使用的函式庫，會在 Safe 的儲存空間中，把一則訊息標記為 Safe 已簽署（供 EIP-1271 檢查使用）。這個函式庫以 Safe 的身分執行，所以它做的事，就是 Safe 自己做的事。',
	LibraryCreateCall:
		'目標的程式碼是{name}（雜湊值與 safe-deployments 公布的相符）：這是 Safe 發布、供 DELEGATECALL 使用的函式庫，會以 Safe 為部署者，部署一個合約。這個函式庫以 Safe 的身分執行，所以它做的事，就是 Safe 自己做的事。',
	LibrarySafeMigration:
		'目標的程式碼是{name}（雜湊值與 safe-deployments 公布的相符）：這是 Safe 發布、供 DELEGATECALL 使用的函式庫，會把 Safe 切換到另一個公開發布的 Safe 單例合約，並可能設定 Safe 的後備處理器。這個函式庫以 Safe 的身分執行，所以它做的事，就是 Safe 自己做的事。',
	LibrarySafeToL2Migration:
		'目標的程式碼是{name}（雜湊值與 safe-deployments 公布的相符）：這是 Safe 發布、供 DELEGATECALL 使用的函式庫，會把 Safe 切換到 Safe 單例合約的 L2 版本。這個函式庫以 Safe 的身分執行，所以它做的事，就是 Safe 自己做的事。',
	LibraryWithBatch: '{library}這批共有{n}個呼叫，沒有一個是 DELEGATECALL；模擬會顯示它們做了什麼。',
	UnlimitedPermit2Expired:
		'這個簽名授予代幣{token}無上限的授權額度，但這筆額度已在{at}到期，早於讀取的區塊：任何人都無法再用這筆額度轉走任何東西。',
	GrantHolds: '{meaning}前提是{rests}。',
	GrantMeansPermit:
		'任何持有這個簽名的人，都可以把它提交給代幣合約。提交後，{owner}授權給{spender}的代幣額度會設為{unlimited|true:無上限|false:{amount}個原始單位}（取代目前的授權額度），之後被授權方隨時都可以轉走代幣，最多到這個額度：授權額度本身不會到期，截止時間只限制這個簽名可以在什麼時候提交。',
	GrantMeansTransferAuth:
		'{receive|true:只有{to}（收款方，以 receiveWithAuthorization 呼叫者的身分）|false:任何持有這個簽名的人}可以把這個簽名提交給代幣合約，代幣合約接著會把{unlimited|true:數量無上限的|false:{amount}個原始單位的}代幣從{from}轉給{to}，而且只轉一次：之後這個 Nonce 就用掉了。只能在「在此之後可用」的時間之後、「在此之前可用」的時間之前提交。',
	GrantMeansSafeMessage:
		'這個 Safe（地址：{safe}）的擁有者中，簽署這則訊息的人數一旦達到門檻，Safe 就會在 ERC-1271 的 isValidSignature 中，把內層訊息當作 Safe 簽署過的訊息：任何接受 Safe 對這則訊息簽名的合約，都會依此行事。內層訊息本身沒有說明它的意義。',
	GrantMeansAuthority:
		'任何持有這個簽名的人，都可以把它提交給這個合約（地址：{at}；函式：{function}），之後{who}就可以在那裡代表{signer|true:簽署者|false:{owner}}操作：{scope}',
	GrantMeansAuthorityRevoked:
		'任何持有這個簽名的人，都可以把它提交給這個合約（地址：{at}；函式：{function}），之後{who}在那裡代表{signer|true:簽署者|false:{owner}}操作的權利就會被撤銷。',
	ScopeComet:
		'在 Compound III（Comet；allowBySig 位於它的 CometExt 擴充合約）中，管理者可以提領和轉出這個帳戶的基礎資產與抵押品，也能以這個帳戶借款（Comet 的 hasPermission）。',
	ScopeMorpho:
		'在 Morpho Blue 中，獲得授權的地址可以替這個帳戶提領、借款和提領抵押品（Morpho 的 _isSenderAuthorized）。',
	ScopeAave:
		'在 Aave V3 中，被委託方可以用委託方的信用借款，最多到簽署的數額（信用委託）：債務屬於委託方。',
	GrantMeansCancelAuth:
		'任何持有這個簽名的人，都可以把它提交給代幣合約，代幣合約接著會把{authorizer}以這個 Nonce 簽署的授權標記為已使用：之後就不能再提交那項授權。',
	GrantMeansDaiAllowed:
		'任何持有這個簽名的人，都可以把它提交給代幣合約。提交後，{holder}授權給{spender}的代幣額度會設為 uint256 的最大值（無上限），被授權方隨時都可以動用。',
	GrantMeansDaiRevoked:
		'任何持有這個簽名的人，都可以提交它，把{holder}授權給{spender}的代幣額度設為 0。',
	GrantMeansPermit2Allowance:
		'在簽名的截止時間之前，任何持有這個簽名的人都可以把它提交給 Permit2。之後 Permit2 會讓{spender}透過 Permit2 從簽署者那裡轉走代幣{token}，{unlimited|true:數量無上限|false:最多{amount}個原始單位}，直到這筆授權額度到期；每次轉帳都會扣減額度{largest|true:，但無上限的額度永遠不會被扣減|false:}。',
	GrantMeansPermit2Transfer:
		'只有{spender}可以在截止時間之前使用這個簽名，而且只能用一次：從簽署者那裡把代幣{token}轉到它自己選擇的地址，{unlimited|true:數量無上限|false:最多{amount}個原始單位}。收款地址不在簽署的內容中。',
	GrantMeansUniswapXRejected:
		'撮合合約會拒絕依簽署的內容成交這筆訂單：{reasons}。撮合合約無法使用這個簽名，所以不會有任何東西透過它轉出。',
	GrantMeansUniswapX:
		'在訂單的截止時間之前，成交方可以讓撮合合約成交這筆訂單一次：撮合合約會透過 Permit2 從{swapper}那裡取走代幣{token}（{unlimited|true:數量無上限|false:最多{amount}個原始單位}）交給成交方，而成交方必須在同一筆交易中付出：{pays}；只要有任何一項輸出不足，整筆成交就會回滾。在這些範圍內，實際數量取決於成交的時間{cosigner|true:和共同簽署方|false:}。',
	UniswapXPays: '{unlimited|true:數量無上限的|false:至少{amount}個原始單位的}代幣{token}，付給{to}',
	UniswapXPaysNothing: '無（訂單沒有任何輸出）',
	UxRejectInputAbove: '輸入的起始數量高於結束數量（IncorrectAmounts）',
	UxRejectOutputBelow: '有一項輸出的起始數量低於結束數量（IncorrectAmounts）',
	UxRejectBothDecay: '輸入和某一項輸出都會衰減（InputAndOutputDecay）',
	UxRejectEndBeforeStart: '衰減的結束時間早於開始時間（OrderEndTimeBeforeStartTime）',
	UxRejectDeadlineBeforeEnd: '截止時間早於衰減結束的時間（DeadlineBeforeEndTime）',
	UxRejectCurve: '有一條衰減曲線超過 16 個點（InvalidDecayCurve）',
	UxRejectReactor: '訂單寫明的撮合合約是{reactor}，不是被授權方（InvalidReactor）',
	UxRejectToken: '簽署的轉帳是代幣{signed}，不是訂單的輸入代幣{input}',
	UxRejectAmount: '簽署的轉帳最多{signed}個原始單位，不等於訂單的最大輸入（{input}個原始單位）',
	UxRejectNonce: '簽署的 Nonce 不是訂單的 Nonce',
	UxRejectDeadline: '簽署的截止時間不是訂單的截止時間',
	UxRejectedNotFillable:
		'{reasons}。訂單顯示的內容，並不是能執行的內容：撮合合約會依訂單建立轉帳並加以檢查，所以這個簽名無法用於這筆訂單。',
	GrantMeansSafeTx:
		'這個簽名是一位擁有者對這筆交易（這個 Nonce）本身的確認。確認的擁有者一旦夠多（達到 Safe 的門檻），任何人都可以執行這筆交易，Safe 接著會{delegate|true:以 DELEGATECALL 呼叫{to}|false:呼叫{to}}{data|true:，並帶上上方的資料|false:}{paid|true:，然後付給{receiver}一筆 Gas 退款：{refund}|false:}。',
	GrantMeansSeaportRestricted:
		'{offerer|true:掛單方|false:zone 本身}，或 zone {zone}同意的任何人，都可以在訂單有效期間成交這筆訂單（這是受限訂單，即 Seaport 定義的 FULL_RESTRICTED 和 PARTIAL_RESTRICTED），並從掛單方那裡收到訂單提供的每一個項目，前提是每一個對價項目都在同一次成交中付給它的接收方。',
	GrantMeansSeaportOpen:
		'在訂單有效期間成交這筆訂單的人（任何人都可以：訂單類型沒有限制誰能成交），會從掛單方那裡收到訂單提供的每一個項目，前提是每一個對價項目都在同一次成交中付給它的接收方。',
	GrantMeansCowSell:
		'在訂單到期之前，Solver 都可以結算這筆訂單：賣出最多{sell_amount}個原始單位的代幣{sell}（另加最多{fee}個原始單位的手續費），換回至少{buy_amount}個原始單位的代幣{buy}，付給{owner|true:訂單擁有者|false:{to}}。',
	GrantMeansCowBuy:
		'在訂單到期之前，Solver 都可以結算這筆訂單：買入恰好{buy_amount}個原始單位的代幣{buy}，付給{owner|true:訂單擁有者|false:{to}}，最多付出{sell_amount}個原始單位的代幣{sell}（另加最多{fee}個原始單位的手續費）。',
	GrantMeansCowKindUnknown: '訂單的類型是{kind}，既不是 sell 也不是 buy：結算合約會拒絕這筆訂單。',
	GrantMeansOneInchExtension:
		'可以成交這筆訂單的人（見上方），在訂單到期之前都可以用吃單方的資產換走掛單方的資產；這筆訂單帶有擴充功能，擴充功能可以改變數量，所以簽署的兌換比例並不構成限制（見下方）。',
	GrantMeansOneInch:
		'可以成交這筆訂單的人（見上方），在訂單到期之前都可以依簽署的兌換比例，用吃單方的資產換走掛單方的資產；除非訂單禁止部分成交，否則部分成交會依比例換走相應的部分。',
	RestsEip2612: '代幣合約依 EIP-2612 的規範實作',
	RestsEip3009: '代幣合約依 EIP-3009 的規範實作',
	RestsSafeFallbackHandler: '這個 Safe 的後備處理器是 Safe 公開發布的 CompatibilityFallbackHandler',
	RestsPublishedSource: '合約的實作和它公開的原始碼一致',
	RestsDaiPermit:
		'代幣合約實作的是 DAI 的 permit（allowed：uint256 的最大值，否則為 0；expiry 為 0：沒有到期時間）',
	RestsPermit2Allowance: '驗證合約就是公開發布的 Permit2（AllowanceTransfer）',
	RestsPermit2Signature: '驗證合約就是公開發布的 Permit2（SignatureTransfer）',
	RestsNotPermit2: '驗證合約的行為和 Permit2 相同，但這裡的情況並非如此（見「潛在風險」）',
	RestsUniswapX:
		'被授權方就是公開發布的 UniswapX 撮合合約{reactor}，位於 UniswapX 為鏈{chain}列出的地址（Elume 的清單；那個地址上的程式碼是否就是這個撮合合約，這裡沒有查核）{canonical|true:|false:，而且驗證合約的行為和 Permit2 相同，但這裡的情況並非如此（見「潛在風險」）}',
	RestsSafeVersion: '驗證地址上的 Safe 是公開發布的 Safe 1.1.1 或更新的版本',
	RestsSeaport: '驗證合約就是公開發布的 Seaport',
	RestsNotSeaport: '驗證合約的行為和 Seaport 相同，但這裡的情況並非如此（見「潛在風險」）',
	RestsCow: '驗證合約就是公開發布的 CoW Protocol 結算合約（GPv2Order）',
	RestsNotCow:
		'驗證合約的行為和 CoW Protocol 的結算合約相同，但這裡的情況並非如此（見「潛在風險」）',
	RestsOneInch:
		'驗證合約是 1inch 的路由合約，而且它的 maker traits 依協定公開的 MakerTraitsLib 所說的方式排列（從原始碼讀出，沒有和已部署的程式碼核對）',
	RestsNotOneInch: '驗證合約的行為和 1inch 的路由合約相同，但這裡的情況並非如此（見「潛在風險」）',
	OrderPaysTheOfferer:
		'訂單付出 {n} 項資產，依簽署內容，它付給掛單方的是 {back}。這裡不知道價格：請自行把這些資產的價值和這個數額比較看看。',
	SigDeadlineFarOff:
		'這個簽名的截止時間是 {time}：在那之前，只要它的 Nonce 還沒用掉，隨時都可以提交。',
	CancelPermitNonce:
		'在提交之前，這個簽名在截止時間前都可以使用。把授權額度設為 0 並不會取消它：那樣不會改變擁有者的 permit Nonce，之後仍然可以提交這個簽名。只有用掉這個 Nonce 才能取消它：為同一個 Nonce 提交擁有者的另一份 permit（EIP-2612 和 DAI 都沒有定義取消 permit 的函式）。',
	CancelPermit2Allowance:
		'在提交之前，這個簽名在截止時間前都可以使用。撤銷 Permit2 授權（approve 為 0，或 lockdown）並不會取消它：兩者都不會改變它簽署時用的 Nonce，之後提交它還會重新設定授權。從簽署者的帳戶呼叫 Permit2 的 {function}，把這個 Nonce 往前推，才能取消它。',
	CancelPermit2Unordered:
		'在被使用之前，這個簽名在截止時間前都可以使用，撤銷哪一項授權都取消不了它。從簽署者的帳戶呼叫 Permit2 的 {function}，把它的 Nonce 標記為已使用，才能取消它。',
	SafeModuleActsAlone:
		'這個呼叫把 {module} 啟用為 Safe 的模組：從此這個地址不需要任何擁有者簽署，就能從 Safe 執行任何交易（execTransactionFromModule），轉走它持有的任何資產，直到這個模組被停用。',
	UxEveryOutputToOthers: '每一筆輸出都付給別的地址，沒有一筆付給簽署者：{outputs}。',
	UxOutputTo: '至少 {amount} 的代幣 {token} 付給 {to}',
	FormatNotContractDetail:
		'這則訊息是 {what} 的格式，但它的 domain 寫的是 {at}，不是 {what} 的標準合約。這個簽名在那裡會有什麼作用，只由 {at} 上的程式碼決定。',
	RecipientNotSigned: '使用這個簽名時，代幣轉到哪裡由被授權方（{spender}）決定。',
	WitnessSigned: '一個 {kind}，見上方的訊息',
	WitnessNotInterpreted:
		'見證資料（{kind}）和這筆轉帳一起被簽署；它承諾了什麼（一張訂單、它的輸出、它的收款方）由被授權方的程式碼決定，這裡不作解讀。'
} satisfies Partial<Record<MsgKey, Template>>;
