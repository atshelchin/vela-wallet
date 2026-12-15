/**
 * 核心訊息（signature）：每個 id 的繁體中文（香港）範本，併入 `ZH_HK`（`../zh-HK.ts`）。
 * 本檔案只由繁體中文（香港）的作者編輯（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_HK_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: '這不是有效的 JSON。',
	SigWhoSignsIt:
		'請求沒有指明簽署人，因此這裡未能確定簽署人是否就是這些代幣或這筆訂單的持有人，亦未能確定成交所得的資產是否歸簽署人。',
	SigNoPracticalDeadline: '這個簽名隨時都可以提交，直至它的 Nonce 被使用為止。',
	SigWhichTokenThisIs: '這裡沒有讀取代幣的名稱、符號和小數位數；金額以原始單位表示。',
	SigWhetherTheNonceIsCurrent:
		'只有當擁有人在這個代幣合約的 Nonce 等於所簽署的 Nonce，這個簽名才可使用；這裡沒有讀取。',
	SigWhoTheSpenderIs: '這裡沒有核對獲授權方是已知合約，還是某人的帳戶。',
	SigNoPracticalDeadline2: '這項授權在使用或取消之前，隨時都可以提交。',
	SigWhetherTheTokenHonoursThis: '驗證地址上的合約是否按規範實現 EIP-3009，由它的程式碼決定。',
	SigDataMayBeAHash:
		'內層訊息是 32 字節：它可能是任何內容的哈希值（一筆交易、另一則訊息），請求中看不出來。',
	SigWhatTheInnerMessageIs: '內層訊息的字節已在上方顯示；其含義由請求方決定，這裡不作解讀。',
	SigNoDeadline: 'expiry 為 0：這個簽名隨時都可以提交，直至它的 Nonce 被使用為止。',
	SigWhichTokenThisIs2: '這裡沒有讀取代幣的名稱和符號。',
	SigWhetherTheNonceIsCurrent2: '這裡沒有讀取持有人在這個代幣合約的 Nonce。',
	SigWhetherPermit2MayMoveTheseTokens:
		'只有在簽署人已就某個代幣授權 Permit2（一項 ERC-20 授權額度）時，Permit2 才能轉移這個代幣；這裡沒有讀取。',
	SigWhetherTheNoncesAreCurrent:
		'每個所簽署的 Nonce，都必須等於 Permit2 目前為這個擁有人、代幣和獲授權方記錄的 Nonce；這裡沒有讀取。',
	SigWhichTokensTheseAre: '這裡沒有讀取各代幣的名稱、符號和小數位數；金額以原始單位表示。',
	SigWhetherPermit2MayMoveTheseTokens2:
		'只有在簽署人已就某個代幣授權 Permit2 時，Permit2 才能轉移這個代幣；這裡沒有讀取。',
	SigWhetherTheNonceIsUnused:
		'Permit2 的 Nonce 只能使用一次，次序不限；這裡沒有讀取這個 Nonce 是否已被使用。',
	SigNothingGuaranteedInReturn:
		'付給簽署人的每項輸出，最低值都是 0：一次成交可能完全不付給簽署人任何資產。',
	SigWhetherPermit2MayMoveTheseTokens3:
		'只有在兌換方已就某個代幣授權 Permit2 時，Permit2 才能轉移這個代幣；這裡沒有讀取。',
	SigWhoOwnsTheSafe: '這裡沒有讀取簽署人是否為擁有人，亦沒有讀取這個 Safe 的門檻。',
	SigWhetherTheNonceIsCurrent3:
		'這裡沒有讀取 Safe 目前的 Nonce；如所簽署的 Nonce 大於目前的 Nonce，這筆交易日後仍可執行。',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'以 DELEGATECALL 執行的程式碼，就是以 Safe 本身的身份行事。模擬只在一個區塊的狀態上執行它一次；這段程式碼在其他狀態下會做什麼，或日後透過它所改動的內容會做什麼，都無法得知。',
	SigNothingComesBackToTheOfferer:
		'沒有任何對價項目付給掛單方：完成這筆訂單的一方會取得所提供的資產，而任何付款都歸其他人。',
	SigWhatTheItemsAreWorth: '這裡沒有價格資料：可自行對比訂單付出的資產與掛單方換回的資產。',
	SigWhichTokenIdsACriteriaItemCovers:
		'criteria 項目符合某個 Merkle 根之下的任何 id（根為 0 時則符合任何 id）；這裡未能確定涵蓋哪些 id。',
	SigWhetherTheCounterIsCurrent:
		'這裡沒有讀取掛單方在 Seaport 的計數器（counter）；提高計數器會取消這筆訂單。',
	SigWhetherTheItemsCanMove:
		'Seaport（或 conduit）需要掛單方為每種所提供的代幣授權；這裡沒有讀取。',
	SigWhatTheAppDataSays:
		'App data 是一份鏈下文件的哈希值；文件可以載有在結算前後執行的 Hook 和合作夥伴費用。只有當文件的哈希值（在這裡計算）與所簽署的相符，才會讀取其內容（見 app data 部分）。',
	SigWhetherTheTokensCanMove:
		'結算需要擁有人為賣出的代幣授權（授權給 CoW Protocol 的 vault relayer）；這裡沒有讀取。',
	SigTheOrderNeverExpires: '這筆訂單的 maker traits 沒有設定到期時間。',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'這筆訂單附有擴展或互動調用（記錄在它的 salt 中）；這裡不解讀它們的作用。',
	SigWhetherTheTokensCanMove2: '路由合約需要掛單方為 maker 資產授權；這裡沒有讀取。',
	UnlimitedPermit2Allowance: '{spender}可轉走簽署人持有的全部代幣{token}，直至這項授權額度到期。',
	AllowanceLastsUntil:
		'{until|TimeNeverLargest:代幣{token}的授權額度不會到期，到期時間：{until}。|other:代幣{token}的授權額度有效至{until}。}',
	SpenderCouldTakeAllOwners: '{spender}可轉走擁有人現在及日後持有的全部代幣。',
	SpenderCouldTakeAllHolders: '{spender}可轉走持有人現在及日後持有的全部代幣。',
	DelegatecallRunsAsSafe:
		'地址{to}上的程式碼會以 Safe 本身的身份運行，完全控制 Safe 的儲存內容和資產。',
	DelegatecallReadsAsTokenCall:
		'數據是{name}，看似普通的代幣調用；但以 DELEGATECALL 執行時，運行的是{to}本身的程式碼，並以 Safe 的身份運行：無論這段程式碼以{name}這個名稱做什麼，它都可以改寫 Safe 的儲存內容（擁有人、實現合約）或轉走 Safe 的資產。',
	ChangesTheSafeItself:
		'這筆交易調用 Safe 本身的{name}：它會改變誰控制這個 Safe，或什麼可以代表 Safe 行事。',
	OneOwnerAlone: '這個調用把 Safe 的門檻設為 1：此後任何一個擁有人都可以單獨從 Safe 執行任何操作。',
	OneOwnerAloneAdded:
		'這個調用把 Safe 的門檻設為 1：此後任何一個擁有人，包括這個調用新增的那一個（{added}），都可以單獨從 Safe 執行任何操作。',
	TokenSymbolDecimals: '{symbol}，{decimals}位小數',
	TokenSymbolNoDecimals: '{symbol}（合約沒有傳回小數位數）',
	TokenNoSymbolDecimals: '合約沒有傳回符號，{decimals}位小數',
	TokenAnswersNeither: 'symbol() 和 decimals() 都沒有回應：可能不是代幣',
	AddressNamed: '{address}（{name}）',
	FormatIs: '{format}',
	AmountUnlimited: '無上限',
	RawUnitsParen: '{n}（原始單位）',
	AmountAtBlock: '區塊{block}時為{amount}',
	SignedIsWholeBalance: '所簽署的金額，等於付款方在區塊{block}時持有這種代幣的全部餘額',
	BalanceUndetermined: '未能確定：這個代幣沒有回應 balanceOf',
	AuthorizationStateUnused:
		'在區塊{block}時未使用：authorizationState 為 false，因此代幣會接受它一次',
	AuthorizationStateUsed:
		'在區塊{block}時 authorizationState 為 true：這個 Nonce 已被使用或取消，因此代幣不會再接受這個簽名。',
	AuthorizationStateUnanswered:
		'合約沒有回應 authorizationState(authorizer, nonce)：未能確定這項授權是否已被使用，而合約亦可能沒有實現 EIP-3009。',
	TokenNonceCurrent: '目前：{nonce}，正是代幣預期的下一個 Nonce',
	TokenNonceUsed:
		'代幣預期的 Nonce 是{nonce}；這個簽名的 Nonce {signed}已經使用過，因此不能再提交。',
	TokenNonceLater:
		'代幣預期的 Nonce 是{nonce}；這個簽名（Nonce {signed}）要待之前的 Nonce 都用過後才可使用。',
	TokenNonceUnanswered: '合約沒有回應 nonces(owner)：它可能沒有實現這種 Permit。',
	DomainMatches:
		'與合約本身的{getter}相符：請求所簽署的簽名域，正是這個合約核對的簽名域（是否綁定某條鏈，取決於簽名域本身，見上文）',
	DomainDiffers:
		'合約的{getter}是{theirs}，而不是按請求計算出的{computed}：對這項請求的簽名，在那個合約上無法通過驗證（名稱、版本、鏈或合約不同）。',
	DomainUnanswered: '合約沒有回應{getter}。',
	Permit2NotApproved:
		'簽署人尚未就代幣{token}授權 Permit2：在就這種代幣授權 Permit2 的交易發出之前，這個簽名無法轉走這種代幣。',
	NonceCurrent: '目前：{nonce}',
	NonceUnused: '未使用',
	Permit2NonceUsed:
		'{who}對這個代幣和獲授權方預期的 Nonce 是{nonce}；所簽署的 Nonce {signed}已不能再使用。',
	Permit2NonceLater: '{who}預期的 Nonce 是{nonce}；所簽署的 Nonce {signed}暫時未能使用。',
	Permit2NonceMarkedUsed: '{who}已把這個簽名的 Nonce 標記為已使用：它不能再使用。',
	SignerNotSafeOwner: '{signer}不在 Safe 的擁有人之列：Safe 不會把這個簽名計入門檻。',
	NoGetOwners: '驗證合約沒有回應 getOwners()。',
	SafeThresholdNeeded: '需要{n}個簽名',
	SafeNonceCurrent: '目前：{nonce}，即下一筆要執行的交易',
	SafeNonceAlreadyUsed:
		'Safe 的 Nonce 是{nonce}：Nonce 為{signed}的交易已經執行，因此這筆交易不能再執行。',
	SafeNonceLater:
		'Safe 的 Nonce 是{nonce}：這筆交易（Nonce {signed}）要待之前的交易執行後才可執行。',
	NftNotOfferers:
		'{collection} #{id}屬於{owner}，而不是掛單方：在它仍屬於對方期間，這筆訂單無法成交。',
	OperatorMayMoveItems: '{operator}可以轉移掛單方在這個系列中的資產',
	OperatorNotApproved:
		'掛單方尚未就{collection}授權{operator}：在授權之前，所提供的資產無法轉移，因此這筆訂單按目前狀態無法成交。',
	OperatorUnanswered: '{collection}沒有回應 isApprovedForAll：無法得知資產能否轉移。',
	SeaportCancelled:
		'掛單方的計數器是{counter}，而不是所簽署的{signed}：Seaport 已不再接受這筆訂單。',
	NoGetCounter: '驗證合約沒有回應 getCounter()。',
	PartyNoCode: '{address}：區塊{block}時沒有程式碼',
	PartyNoCodeSigner: '{address}：區塊{block}時沒有程式碼（簽署人）',
	PartyDelegated: '{address}：已委託（EIP-7702）給{delegate}的帳戶',
	PartyContract: '{address}：合約（{bytes}字節程式碼）',
	CodeIsPublishedHere:
		'{name}：它的程式碼與公開發布的{kind}部署（{address}）相同，而這裡正是那個地址',
	CodeIsPublishedElsewhere:
		'{name}：它的程式碼與公開發布的{kind}部署（{address}）相同，並在這裡再次部署',
	DeadlineInDays: '在區塊{block}的時間（{time}，鏈上讀取）之後約{days}天',
	DeadlineUnderADay: '在區塊{block}的時間（{time}，鏈上讀取）之後不足一天',
	WhatIsSignedUndetermined:
		'未能確定：匯出的數據沒有說明是哪條鏈上的哪個 Safe（沒有提供{fields}），而擁有人簽署的摘要是按這兩者計算的。',
	FieldsNotSigned:
		'{fields}（共{n}個欄位）不在任何類型定義之中，因此不屬於所簽署的內容，但頁面仍可能顯示這些欄位。',
	FormatNotRecognized:
		'這個簽名允許做什麼，由合約{contract}的程式碼決定：訊息的欄位已在上方顯示，但這裡不解讀它們的含義。',
	FormatNotRecognizedNoContract:
		'這個簽名允許做什麼，由核對它的合約的程式碼決定：訊息的欄位已在上方顯示，但這裡不解讀它們的含義。',
	DomainNoChainId: '簽名域沒有 chainId，因此在驗證合約接受這個簽名域的每條鏈上，同一個簽名都有效。',
	DomainChainNotSigned:
		'簽名域寫明了一條鏈，但其類型不包含 chainId，因此這條鏈並未被簽署：在驗證合約接受這個簽名域的每條鏈上，同一個簽名都有效。',
	OrderBuysPaidElsewhere: '訂單買入的資產付給{receiver}，而不是簽署人。',
	OrderReceivesPaidElsewhere: '訂單收到的資產付給{receiver}，而不是簽署人。',
	LibraryMultiSendCallOnly:
		'目標的程式碼是{name}（其哈希值與 safe-deployments 公布的相符）：這是 Safe 發布、供 DELEGATECALL 調用的程式庫，會以 Safe 的身份逐一執行這批調用中的每個調用；只要其中任何一個是 DELEGATECALL，便拒絕整批調用。這個程式庫以 Safe 的身份運行，所以它做的事就是 Safe 本身做的事。',
	LibraryMultiSend:
		'目標的程式碼是{name}（其哈希值與 safe-deployments 公布的相符）：這是 Safe 發布、供 DELEGATECALL 調用的程式庫，會以 Safe 的身份逐一執行這批調用中的每個調用。這個程式庫以 Safe 的身份運行，所以它做的事就是 Safe 本身做的事。',
	LibrarySignMessageLib:
		'目標的程式碼是{name}（其哈希值與 safe-deployments 公布的相符）：這是 Safe 發布、供 DELEGATECALL 調用的程式庫，會在 Safe 的儲存內容中把一則訊息標記為已由 Safe 簽署（用於 EIP-1271 核對）。這個程式庫以 Safe 的身份運行，所以它做的事就是 Safe 本身做的事。',
	LibraryCreateCall:
		'目標的程式碼是{name}（其哈希值與 safe-deployments 公布的相符）：這是 Safe 發布、供 DELEGATECALL 調用的程式庫，會以 Safe 作為部署者部署一個合約。這個程式庫以 Safe 的身份運行，所以它做的事就是 Safe 本身做的事。',
	LibrarySafeMigration:
		'目標的程式碼是{name}（其哈希值與 safe-deployments 公布的相符）：這是 Safe 發布、供 DELEGATECALL 調用的程式庫，會把 Safe 切換到另一個公開發布的 Safe 單例合約（singleton），並可能設定它的 fallback handler。這個程式庫以 Safe 的身份運行，所以它做的事就是 Safe 本身做的事。',
	LibrarySafeToL2Migration:
		'目標的程式碼是{name}（其哈希值與 safe-deployments 公布的相符）：這是 Safe 發布、供 DELEGATECALL 調用的程式庫，會把 Safe 切換到其單例合約的 L2 版本。這個程式庫以 Safe 的身份運行，所以它做的事就是 Safe 本身做的事。',
	LibraryWithBatch: '{library}這批調用共有{n}個，當中沒有 DELEGATECALL；模擬會顯示它們的作用。',
	UnlimitedPermit2Expired:
		'這個簽名授出代幣{token}無上限的授權額度，但這項額度已於{at}到期，早於所讀取的區塊：任何人都不能再用它轉移任何資產。',
	GrantHolds: '{meaning}前提是{rests}。',
	GrantMeansPermit:
		'任何持有這個簽名的人，都可以把它提交給代幣合約。提交後，{owner}給予{spender}的代幣授權額度會設為{unlimited|true:無上限|false:{amount}個原始單位}（取代現有的授權額度），此後獲授權方隨時都可以轉走代幣，最多至這個額度：授權額度本身不會到期，截止時間只限制這個簽名可於何時提交。',
	GrantMeansTransferAuth:
		'{receive|true:只有{to}（接收方，即 receiveWithAuthorization 的調用方）|false:任何持有這個簽名的人}可以把這個簽名提交給代幣合約，代幣合約隨即把{unlimited|true:數量無上限的|false:{amount}個原始單位的}代幣由{from}轉給{to}，而且只會轉一次：之後這個 Nonce 便已用掉。這個簽名只可在「在此時間之後可用」所列的時間之後、「在此時間之前可用」所列的時間之前提交。',
	GrantMeansSafeMessage:
		'這個 Safe（地址：{safe}）的擁有人之中，簽署這則訊息的人數一旦達到門檻，Safe 便會在 ERC-1271 的 isValidSignature 中，把內層訊息視為由 Safe 簽署：任何接受 Safe 對這則訊息簽名的合約，都會據此行事。內層訊息本身並沒有說明其含義。',
	GrantMeansAuthority:
		'任何持有這個簽名的人，都可以把它提交給這個合約（地址：{at}；函數：{function}），之後{who}便可以在那裡代{signer|true:簽署人|false:{owner}}行事：{scope}',
	GrantMeansAuthorityRevoked:
		'任何持有這個簽名的人，都可以把它提交給這個合約（地址：{at}；函數：{function}），之後{who}在那裡代{signer|true:簽署人|false:{owner}}行事的權利便會被撤銷。',
	ScopeComet:
		'在 Compound III（Comet；allowBySig 位於其 CometExt 擴展合約）中，管理者可以提取和轉走這個帳戶的基礎資產和抵押品，並以這個帳戶借入（Comet 的 hasPermission）。',
	ScopeMorpho:
		'在 Morpho Blue 中，獲授權的地址可以代這個帳戶提取資產、借入及提取抵押品（Morpho 的 _isSenderAuthorized）。',
	ScopeAave:
		'在 Aave V3 中，獲委託方可以憑委託方的信用借入，最多至已簽署的數額（信用委託）：債務屬於委託方。',
	GrantMeansCancelAuth:
		'任何持有這個簽名的人，都可以把它提交給代幣合約，代幣合約隨即把{authorizer}以這個 Nonce 作出的授權標記為已使用：那項授權便不可再提交。',
	GrantMeansDaiAllowed:
		'任何持有這個簽名的人，都可以把它提交給代幣合約。提交後，{holder}給予{spender}的代幣授權額度會設為 uint256 的最大值（無上限），獲授權方隨時都可以動用。',
	GrantMeansDaiRevoked:
		'任何持有這個簽名的人，都可以提交它，把{holder}給予{spender}的代幣授權額度設為 0。',
	GrantMeansPermit2Allowance:
		'在簽名的截止時間之前，任何持有這個簽名的人都可以把它提交給 Permit2。之後 Permit2 會容許{spender}透過 Permit2 從簽署人那裡轉走代幣{token}，{unlimited|true:數量無上限|false:最多{amount}個原始單位}，直至這項授權額度到期；每次轉帳都會扣減額度{largest|true:，但無上限的額度永遠不會被扣減|false:}。',
	GrantMeansPermit2Transfer:
		'只有{spender}可以在截止時間之前使用這個簽名，而且只可使用一次：把代幣{token}由簽署人轉到它自行選擇的地址，{unlimited|true:數量無上限|false:最多{amount}個原始單位}。接收地址並不在簽署的內容之中。',
	GrantMeansUniswapXRejected:
		'撮合合約會拒絕按簽署的內容成交這筆訂單：{reasons}。撮合合約無法使用這個簽名，因此不會有任何資產透過它轉出。',
	GrantMeansUniswapX:
		'在訂單的截止時間之前，成交方可以讓撮合合約成交這筆訂單一次：撮合合約會透過 Permit2 從{swapper}那裡取走代幣{token}（{unlimited|true:數量無上限|false:最多{amount}個原始單位}）交給成交方，而成交方必須在同一筆交易中付出：{pays}；如任何一項輸出不足，整筆成交便會回滾。在這些範圍之內，實際數量視乎成交的時間{cosigner|true:及聯署方|false:}而定。',
	UniswapXPays: '{unlimited|true:數量無上限的|false:至少{amount}個原始單位的}代幣{token}，付給{to}',
	UniswapXPaysNothing: '無（訂單沒有任何輸出）',
	UxRejectInputAbove: '輸入的起始數量高於結束數量（IncorrectAmounts）',
	UxRejectOutputBelow: '有一項輸出的起始數量低於結束數量（IncorrectAmounts）',
	UxRejectBothDecay: '輸入和其中一項輸出都會衰減（InputAndOutputDecay）',
	UxRejectEndBeforeStart: '衰減的結束時間早於開始時間（OrderEndTimeBeforeStartTime）',
	UxRejectDeadlineBeforeEnd: '截止時間早於衰減結束的時間（DeadlineBeforeEndTime）',
	UxRejectCurve: '有一條衰減曲線超過 16 個點（InvalidDecayCurve）',
	UxRejectReactor: '訂單指明的撮合合約是{reactor}，而不是獲授權方（InvalidReactor）',
	UxRejectToken: '簽署的轉帳是代幣{signed}，而不是訂單的輸入代幣{input}',
	UxRejectAmount: '簽署的轉帳最多為{signed}個原始單位，與訂單的最大輸入（{input}個原始單位）不同',
	UxRejectNonce: '簽署的 Nonce 並非訂單的 Nonce',
	UxRejectDeadline: '簽署的截止時間並非訂單的截止時間',
	UxRejectedNotFillable:
		'{reasons}。訂單所顯示的，並不是能夠執行的內容：撮合合約會按訂單構建轉帳並加以檢查，因此這個簽名不能用於這筆訂單。',
	GrantMeansSafeTx:
		'這個簽名是一位擁有人對這筆交易（這個 Nonce）本身的確認。確認的擁有人一旦足夠（達到 Safe 的門檻），任何人都可以執行這筆交易，Safe 隨即會{delegate|true:以 DELEGATECALL 調用{to}|false:調用{to}}{data|true:，並附上上方的數據|false:}{paid|true:，然後付給{receiver}一筆 Gas 退款：{refund}|false:}。',
	GrantMeansSeaportRestricted:
		'{offerer|true:掛單方|false:zone 本身}，或 zone {zone}同意的任何人，都可以在訂單有效期內成交這筆訂單（這是受限訂單，即 Seaport 所定義的 FULL_RESTRICTED 和 PARTIAL_RESTRICTED），並從掛單方取得訂單所提供的每一項資產，前提是每一項對價都在同一次成交中付給其接收方。',
	GrantMeansSeaportOpen:
		'在訂單有效期內成交這筆訂單的人（任何人都可以：訂單類型並沒有規定由誰成交），會從掛單方取得訂單所提供的每一項資產，前提是每一項對價都在同一次成交中付給其接收方。',
	GrantMeansCowSell:
		'在訂單到期之前，Solver 都可以結算這筆訂單：賣出最多{sell_amount}個原始單位的代幣{sell}（另加最多{fee}個原始單位的手續費），換回至少{buy_amount}個原始單位的代幣{buy}，付給{owner|true:訂單擁有人|false:{to}}。',
	GrantMeansCowBuy:
		'在訂單到期之前，Solver 都可以結算這筆訂單：買入正好{buy_amount}個原始單位的代幣{buy}，付給{owner|true:訂單擁有人|false:{to}}，最多付出{sell_amount}個原始單位的代幣{sell}（另加最多{fee}個原始單位的手續費）。',
	GrantMeansCowKindUnknown: '訂單的類型是{kind}，既不是 sell 亦不是 buy：結算合約會拒絕這筆訂單。',
	GrantMeansOneInchExtension:
		'可以成交這筆訂單的人（見上文），在訂單到期之前都可以用吃單方的資產換取掛單方的資產；這筆訂單附有擴展，擴展可以改變數量，因此簽署的兌換比率並不構成限制（見下文）。',
	GrantMeansOneInch:
		'可以成交這筆訂單的人（見上文），在訂單到期之前都可以按簽署的兌換比率，用吃單方的資產換取掛單方的資產；除非訂單禁止部分成交，否則部分成交會按比例換取相應部分。',
	RestsEip2612: '代幣合約按 EIP-2612 的規範實現',
	RestsEip3009: '代幣合約按 EIP-3009 的規範實現',
	RestsSafeFallbackHandler:
		'這個 Safe 的 fallback handler 是 Safe 公開發布的 CompatibilityFallbackHandler',
	RestsPublishedSource: '合約的實現與其公開的源代碼一致',
	RestsDaiPermit:
		'代幣合約實現的是 DAI 的 permit（allowed：uint256 的最大值，否則為 0；expiry 為 0：永不到期）',
	RestsPermit2Allowance: '驗證合約就是公開發布的 Permit2（AllowanceTransfer）',
	RestsPermit2Signature: '驗證合約就是公開發布的 Permit2（SignatureTransfer）',
	RestsNotPermit2: '驗證合約的運作方式與 Permit2 相同，但這裡的情況並非如此（見「潛在風險」）',
	RestsUniswapX:
		'獲授權方就是公開發布的 UniswapX 撮合合約{reactor}，位於 UniswapX 為鏈{chain}列出的地址（Elume 的列表；那個地址上的程式碼是否就是這個撮合合約，這裡沒有核實）{canonical|true:|false:，而且驗證合約的運作方式與 Permit2 相同，但這裡的情況並非如此（見「潛在風險」）}',
	RestsSafeVersion: '驗證地址上的 Safe 是公開發布的 Safe 1.1.1 或更新版本',
	RestsSeaport: '驗證合約就是公開發布的 Seaport',
	RestsNotSeaport: '驗證合約的運作方式與 Seaport 相同，但這裡的情況並非如此（見「潛在風險」）',
	RestsCow: '驗證合約就是公開發布的 CoW Protocol 結算合約（GPv2Order）',
	RestsNotCow:
		'驗證合約的運作方式與 CoW Protocol 的結算合約相同，但這裡的情況並非如此（見「潛在風險」）',
	RestsOneInch:
		'驗證合約是 1inch 的路由合約，而且其 maker traits 按協議公開的 MakerTraitsLib 所述的方式排列（從源代碼讀出，未有與已部署的程式碼核對）',
	RestsNotOneInch:
		'驗證合約的運作方式與 1inch 的路由合約相同，但這裡的情況並非如此（見「潛在風險」）',
	OrderPaysTheOfferer:
		'訂單付出 {n} 項資產，按簽署內容，它付給掛單方的是 {back}。這裡沒有價格資料：請自行對比這些資產的價值與這個數額。',
	SigDeadlineFarOff:
		'這個簽名的截止時間是 {time}：在此之前，只要它的 Nonce 未被使用，隨時都可以提交。',
	CancelPermitNonce:
		'在提交之前，這個簽名在截止時間前都可以使用。把授權額度設為 0 並不會取消它：這樣不會改變擁有人的 permit Nonce，之後仍可提交這個簽名。只有用掉這個 Nonce 才能取消它：為同一個 Nonce 提交擁有人的另一份 permit（EIP-2612 和 DAI 均沒有定義取消 permit 的函數）。',
	CancelPermit2Allowance:
		'在提交之前，這個簽名在截止時間前都可以使用。撤銷 Permit2 授權（approve 為 0，或 lockdown）並不會取消它：兩者都不會改變它簽署時所用的 Nonce，之後提交它更會重新設定授權。由簽署人的帳戶調用 Permit2 的 {function}，把這個 Nonce 推前，才能取消它。',
	CancelPermit2Unordered:
		'在被使用之前，這個簽名在截止時間前都可以使用，撤銷任何授權都無法取消它。由簽署人的帳戶調用 Permit2 的 {function}，把它的 Nonce 標記為已使用，才能取消它。',
	SafeModuleActsAlone:
		'這個調用把 {module} 啟用為 Safe 的模組：此後這個地址毋須任何擁有人簽署，即可從 Safe 執行任何交易（execTransactionFromModule），轉走它持有的任何資產，直至這個模組被停用。',
	UxEveryOutputToOthers: '每一筆輸出都付給其他地址，沒有一筆付給簽署人：{outputs}。',
	UxOutputTo: '至少 {amount} 的代幣 {token} 付給 {to}',
	FormatNotContractDetail:
		'這則訊息是 {what} 的格式，但它的 domain 寫的是 {at}，並非 {what} 的標準合約。這個簽名在那裡會有什麼作用，只由 {at} 上的程式碼決定。',
	RecipientNotSigned: '使用這個簽名時，代幣轉到哪裡由獲授權方（{spender}）決定。',
	WitnessSigned: '一個 {kind}，見上方的訊息',
	WitnessNotInterpreted:
		'見證數據（{kind}）與這筆轉帳一併被簽署；它承諾了什麼（一張訂單、它的輸出、它的收款方）由獲授權方的程式碼決定，這裡不作解讀。'
} satisfies Partial<Record<MsgKey, Template>>;
