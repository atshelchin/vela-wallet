/**
 * 核心訊息（simulation）：每個 id 的繁體中文（台灣）範本。併入 `ZH_TW`（`../zh-TW.ts`），由其 `satisfies Templates`
 * 確保每個 id 都有對應文字。本檔只由繁體中文（台灣）的作者編輯（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_TW_SIMULATION = {
	RunOutcomeReverts: '回滾：{reason}',
	RunOutcomeHalts: '中止（{reason}），耗盡所有 Gas',
	RunOutcomeRefused: '在執行前就被拒絕：{reason}',
	RunOutcomeApproximated: '{outcome}（近似模擬）',
	ThroughEntryPointSucceeds:
		'handleOps 執行了這個操作：驗證通過（帳戶的驗證和可能有的代付服務驗證，都使用這個操作本身的簽名），帳戶的呼叫成功',
	ThroughEntryPointReverts: 'handleOps 執行了這個操作：驗證通過，但帳戶的呼叫回滾',
	ThroughEntryPointRevertsBecause: 'handleOps 執行了這個操作：驗證通過，但帳戶的呼叫回滾：{reason}',
	OperationCallFails:
		'EntryPoint 驗證通過，所以這個操作會上鏈並支付手續費，但帳戶的呼叫回滾：這個呼叫的效果全部還原。',
	OperationCallFailsBecause:
		'EntryPoint 驗證通過，所以這個操作會上鏈並支付手續費，但帳戶的呼叫回滾（{reason}）：這個呼叫的效果全部還原。',
	ValidationFailsHere:
		'模擬時沒有通過驗證：{why}。下方帳戶的呼叫是在沒有通過驗證的情況下執行的，屬於近似模擬（模擬時驗證可能失敗，是因為缺少 Bundler 會提供的項目：代付服務、資金、聚合器）',
	CallArgs: '{signature}：{args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:空|other:{n}項}',
	SimBlockUnread: '無法讀取區塊{block}：{why}',
	SimLatestBlockUnread: '無法讀取最新區塊：{why}',
	SimTheBlockUnread: '無法讀取這個區塊：{why}',
	SimParentBlockUnread: '無法讀取父區塊：{why}',
	SimNotRun: '沒有執行',
	SimTooManyRounds:
		'讀取{n}輪狀態之後仍需要更多狀態，所以模擬不完整；這些呼叫涉及的狀態太多，無法在這裡模擬',
	SimTooManyReads: '這次模擬需要超過{n}次狀態讀取，所以不完整；數量太多，無法在這裡模擬',
	RpcAnsweredNotJson: '{method}回傳的不是 JSON',
	RpcAnsweredNull: '{method}回傳 null：節點沒有這筆資料',
	FieldNotHexQuantity: '{what}不是十六進位數值',
	FieldTooLarge: '{what}太大',
	FieldNotNBytes: '{what}不是{n}位元組',
	SimCodeNotHex: '程式碼不是十六進位',
	SimStorageWordTooLong: '有一個儲存字組超過 32 位元組',
	SimBlockHashOutOfRange: '區塊{block}超出 BLOCKHASH 能讀取的 256 個區塊範圍',
	SimAncestorNotChained: '有一個祖先區塊無法串接到鎖定的區塊',
	TraceNotAddress: '追蹤資料中的{key}不是地址',
	TraceNotHex: '追蹤資料中的{v}不是十六進位',
	TraceLongerThanWord: '追蹤資料中的{v}超過一個字組的長度',
	TraceNonceNotCount: '追蹤資料中有一個 Nonce 不是計數值',
	TraceCodeNotHex: '追蹤資料中的程式碼不是十六進位',
	TraceStorageNotString: '追蹤資料中有一個儲存值不是字串',
	TraceTxIndex: '交易{k}',
	TraceTxIndexHash: '交易{k}（{hash}）',
	TraceTxNotTraced: '節點無法追蹤{tx}：{err}',
	TraceNotPrestateDiff: '{tx}的追蹤資料不是 prestate 差異',
	TraceInconsistentAccount: '追蹤資料前後不一致：{tx}開始時，帳戶{key}的狀態與前面交易留下的不同',
	TraceInconsistentSlot:
		'追蹤資料前後不一致：{tx}開始時，{key}的儲存槽{slot}的值與前面交易留下的不同',
	TraceNodeDidNotTrace: '節點沒有追蹤這個區塊（{why}）',
	TraceNotList: '區塊的追蹤資料不是清單',
	TraceIndexTooLarge: '索引太大',
	TraceTooShort: '區塊的追蹤資料只有{n}筆交易，索引{index}沒有交易',
	TraceOtherTxAtIndex: '區塊的追蹤資料在索引{index}是{hash}，不是這筆交易',
	PosTxOnOtherChain: '交易{hash}在鏈{chain}上，不是鏈{asked}',
	PosTxUnread: '無法在鏈{chain}上讀取交易{hash}：{why}',
	PosTxBlockHashNot32: '這筆交易的區塊雜湊不是 32 位元組',
	PosTxNotInBlockYet: '交易{hash}還沒有納入區塊',
	PosTxBlockUnread: '無法讀取這筆交易所在的區塊：{why}',
	PosTxBlockNotRead: '這筆交易所在的區塊，不是讀取的那個區塊',
	PosTxBlockNumberMismatch: '這筆交易記載的區塊編號，與交易所在區塊的編號不一致',
	PositionJustBefore:
		'交易{tx}之前的那一刻，這筆交易是區塊{block}的第{nth}筆交易（索引{index}）：區塊{parent}之後的狀態，再套用本區塊中更早的交易',
	PositionJustBeforeOnChain:
		'交易{tx}之前的那一刻，這筆交易是鏈{chain}上區塊{block}的第{nth}筆交易（索引{index}）：區塊{parent}之後的狀態，再套用本區塊中更早的交易',
	PositionBlockStart:
		'區塊{parent}之後的狀態，而不是交易{tx}（區塊{block}的第{nth}筆交易，索引{index}）之前的那一刻：不包含這個區塊中排在這筆交易前面的{index}筆交易',
	PositionBlockStartOnChain:
		'鏈{chain}上區塊{parent}之後的狀態，而不是交易{tx}（區塊{block}的第{nth}筆交易，索引{index}）之前的那一刻：不包含這個區塊中排在這筆交易前面的{index}筆交易',
	StateReadAtPosition:
		'{heading}；區塊{block}的狀態（雜湊{hash}），由{rpc}回傳（未經證實）；每次讀取都鎖定在這個雜湊',
	StateReadAtBlock: '區塊{block}（雜湊{hash}），由{rpc}回傳（未經證實）；每次讀取都鎖定在這個雜湊',
	EarlierApplied:
		'排在這筆交易前面的{n}筆交易所做的變更（{accounts}個帳戶、{slots}個儲存槽），疊加在這個狀態上：取自節點自己對區塊{block}的追蹤資料（debug_traceBlockByHash，prestateTracer），每筆交易的起始狀態都已和前面交易留下的狀態核對；這裡沒有重新執行這些交易',
	RoundsPlain: '經過{n}輪讀取（{reads}項狀態）',
	RoundsListed:
		'經過{n}輪讀取（{reads}項狀態，其中{listed}項因為這些呼叫的存取清單列出而優先讀取；為此，呼叫只送給{by}，從不送給公開 RPC）',
	RoundsHinted: '經過{n}輪讀取（{reads}項狀態，其中{hinted}項因為請求中提到而預先讀取）',
	RoundsListedHinted:
		'經過{n}輪讀取（{reads}項狀態，其中{listed}項因為這些呼叫的存取清單列出而優先讀取，為此呼叫只送給{by}，從不送給公開 RPC；另有{hinted}項因為請求中提到而預先讀取）',
	YourRpcOrElumes: '你的 RPC 或 Elume 的 RPC',
	RunInBlock: '區塊{run}，以區塊{state}之後的狀態為基礎（{time}），{rounds}',
	RunInBlockHeader:
		'區塊{run}，使用這個區塊自己的區塊標頭（時間、Gas 上限、手續費接收方），以{state}為基礎，{rounds}',
	TimeSameSecond: '時間假設與那個區塊在同一秒',
	TimeSecondsAfter: '時間假設在那個區塊之後{n}秒',
	StateEarlierApplied: '已套用本區塊中更早交易的狀態',
	StateEarlierNotApplied: '區塊{block}之後的狀態，沒有套用本區塊中更早的交易',
	AnRpc: '某個 RPC',
	ChainNotRead: '{reason}。為了不給出不完整的答案，這裡什麼都不顯示。',
	InconclusiveNoEffects: '{reason}。無法確定是成功還是失敗，所以不顯示任何效果。',
	InconclusiveUserOpCallFails:
		'在這次近似模擬中，帳戶的呼叫失敗了，但它的驗證（validateUserOp）沒有執行，而帳戶可能依賴驗證時寫入的狀態：在抽樣的主網操作中，這類帳戶在這裡失敗，實際的操作卻成功了',
	InconclusiveFactoryCallFails:
		'在這次近似模擬中，工廠合約的呼叫失敗了（真正的 EntryPoint 會拒絕這個操作，AA13），但這個呼叫執行時沒有套用操作的驗證 Gas 上限，而且是在任何驗證之前執行，所以這不代表這個操作會失敗',
	FactoryReturnedNoAddress:
		'工廠合約沒有回傳地址，而 EntryPoint 預期的是發送方{sender}（若工廠合約在鏈上的行為相同，鏈上會是 AA13 或 AA14）',
	FactoryReturnedOther:
		'工廠合約回傳的是{returned}，不是發送方{sender}：若工廠合約在鏈上的行為相同，真正的 EntryPoint 會拒絕（AA14）',
	FactoryCreatedNone:
		'在這次模擬中，工廠合約沒有在發送方{sender}建立帳戶：這個帳戶可能已經存在（那麼真正的 EntryPoint 會拒絕這個操作，AA10），也可能是工廠合約用其他方式部署這個帳戶',
	FactoryCreatedNoCode: '工廠合約建立的發送方{sender}沒有程式碼：真正的 EntryPoint 會拒絕（AA15）',
	NonceNotCurrent:
		'請求的 Nonce {n}不是發送方目前的 Nonce（依 RPC 的回報）：這筆交易只能在發送方的其他交易之後執行，若 Nonce {n}已經用過，就永遠不會執行；所以這次模擬所用的狀態，並不是這筆交易實際會遇到的狀態',
	AtSenderCurrentNonce: '{address}（使用發送方目前的 Nonce）',
	CallDoesNotSucceed: '第{n}個呼叫沒有成功（詳見事實）。',
	RequestDoesNotSucceed: '這筆請求沒有成功（詳見事實）。',
	BatchAtomicRevertsWhole: '這批呼叫必須一次全部執行，所以會整批回滾：其中任何一個呼叫都不會生效',
	BatchTakenAsAtomic: '視為必須一次全部執行，所以不顯示任何生效的內容（請求沒有說明）',
	BatchAtomicityNotStatedRun:
		'請求沒有說明這批呼叫是否必須一次全部執行。若不是一次全部執行，失敗的那個呼叫之前的呼叫會生效，之後的呼叫也可能照樣送出。',
	BatchNotAtomicCallsAfter:
		'這批呼叫不必一次全部執行：第{n}個呼叫之前的呼叫會生效（已顯示），之後的呼叫是否送出由錢包決定，這些之後的呼叫沒有模擬。',
	SafeExecutionRevertsWhole:
		'Safe 的執行整體回滾（safeTxGas 和 gasPrice 為 0，依 Safe 1.3.0 與 1.4.1 的規則：GS013；更早的 Safe 版本可能不同）：什麼都不會發生，Nonce 也不會用掉',
	SafeMarksFailed:
		'Safe 把這筆交易標記為失敗（ExecutionFailure）：呼叫的效果全部還原，但 Nonce 會用掉，Gas 退款（若有）仍會支付',
	SimulationCannotPromise:
		'請求上鏈之前，鏈上狀態可能改變（餘額、價格、授權額度，或其他交易先執行），所以即使上方每個數字對模擬所用的狀態都正確，實際結果仍可能不同。',
	EventsAreTokensOwn:
		'代幣事件是代幣合約自己選擇發出的，balanceOf、symbol() 和 decimals() 也都是它們自己的程式碼：合約可以發出或回傳任何內容。原生代幣的變化則直接來自模擬出的狀態。',
	BalancesUnchanged:
		'{account}沒有變化：在這次模擬中，這個帳戶的原生代幣餘額，以及讀取的任何代幣餘額（這次模擬的事件提到的每個代幣），都沒有改變',
	EventsDifferByRounding:
		'{token}：事件回報{holder}變動{reported}，balanceOf 讀到的變動是{read}（相差{diff}，即{units}個最小單位）：這是以份額記帳的代幣產生的捨入誤差。',
	EventsDisagreeWithBalance:
		'{token}：事件回報{holder}變動{reported}，balanceOf 讀到的變動卻是{read}。轉帳時收費的代幣和會自動調整餘額的代幣會這樣；發出事件卻沒有照做的合約也會這樣。觀察到的變化以 balanceOf 為準。',
	BalanceOfUnanswered:
		'{token}對{holder}的 balanceOf 沒有回傳單一字組，所以無法用這個代幣的狀態核對事件；這個代幣只顯示事件。',
	KnownByAllowanceRead: '呼叫結束後讀取的 allowance()',
	KnownByApprovalEventOnly: '只有 Approval 事件：allowance() 沒有回應',
	KnownByOperatorRead: '呼叫結束後讀取的 isApprovedForAll()',
	KnownByOperatorEventOnly: '只有 ApprovalForAll 事件',
	KnownByPermit2Read: '呼叫結束後讀取的 Permit2 allowance()',
	KnownByPermit2EventOnly: '只有 Permit2 的事件：Permit2 的 allowance() 沒有回應',
	MayTransferNft: '{approved}可以轉移合約{token}的代幣 #{id}（依據：Approval 事件）。',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: '無上限（uint256 的最大值）',
	MoveUnlimitedUint160: '無上限（uint160 的最大值）',
	MoveUnlimitedInEffect: '{amount}：實際上等於無上限（已達 2^128 個原始單位以上）',
	MoveNftToken: '代幣 #{id}',
	MoveMultiOf: '#{id}，共{n}個',
	MovePermit2Until: '{amount}{until|TimeNeverLargest:；到期時間：{until}|other:，有效到{until}}',
	MoveAllGranted: '所有代幣：已授權',
	MoveAllRevoked: '所有代幣：已撤銷',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: '代幣{token}',
	MoveAssetNftOf: '{token}的 NFT',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: '{emitter}發出的{event}',
	RowControlEventBefore: '{emitter}發出的{event}，變更前為{before}',
	RowControlEventAfter: '{emitter}發出的{event}，變更後為{after}',
	RowControlEventBeforeAfter: '{emitter}發出的{event}，變更前為{before}，變更後為{after}',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: '區塊{block}（{hash}）的狀態，由{rpc}回傳',
	StateOfBlockAsReturned: '區塊{block}的狀態（{hash}），由{rpc}回傳',
	StateJustBeforeFirst: '交易{tx}之前那一刻的狀態，這筆交易是區塊{block}的第一筆交易：{base}',
	StateJustBeforeApplied:
		'區塊{block}中交易{tx}之前那一刻的狀態：{base}，再加上排在這筆交易前面的{n}筆交易所做的變更，取自節點對這個區塊的追蹤資料',
	StateAtBlockStart:
		'區塊{block}開始時的狀態，而不是交易{tx}之前那一刻：{base}，不包含排在這筆交易前面的{n}筆交易',
	SafeHashDiffers:
		'Safe 為這筆交易算出的雜湊是{computed}；簽署的卻是{signed}。對簽署值的簽名，無法授權這個 Safe 上的這筆交易（簽名域、鏈或版本不同）。',
	SafeNonceUsed:
		'Safe 目前的 Nonce 是{nonce}；這筆交易的 Nonce {tx_nonce}已經用過，所以這筆交易永遠無法執行。',
	SafeTooFewOwners: 'Safe 需要{threshold}位擁有者同意，但只有{owners}位擁有者。',
	OwnersThreshold: '{owners}位擁有者中需要{threshold}位同意：{list}',
	OwnersThresholdVersion: '{owners}位擁有者中需要{threshold}位同意（Safe {version}）：{list}',
	ExecutorIsOwner:
		'{executor}，即簽署者，代表實際執行交易的人；簽署者是擁有者，所以送出交易本身就算簽署者同意',
	ExecutorNotOwner: '{executor}，即簽署者，代表實際執行交易的人；簽署者不是這個 Safe 的擁有者',
	SignerNotAnOwner:
		'{executor}不在 Safe 的擁有者之中，所以這個地址的簽名不計入門檻。下方的模擬改為假設有{n}位擁有者同意。',
	NoOtherApprovalNeeded: '不需要其他人同意：門檻是 1，而簽署者是擁有者',
	ApprovalsAssumed:
		'這次模擬假設{owners}同意的正是這筆交易（以它的雜湊，也就是簽署摘要為準）：為這筆交易寫入 Safe 的 approvedHashes，Safe 的其他部分都沒有改動（若 Safe 會在使用同意紀錄時將紀錄清除，這裡也照做；這些寫入不會顯示為變化）。同意數不足時，Safe 根本不會執行這筆交易。由哪些擁有者同意，不會改變這筆交易做的事，除非有 Guard 檢查他們是誰。',
	SafeNonceNext: '{nonce}，是 Safe 的下一個 Nonce：現在就可以執行',
	EarlierSafeTxsAssumed:
		'Safe 目前的 Nonce 是{nonce}；這筆交易的 Nonce 比目前的 Nonce 大{n}，所以排在前面的{n}筆交易必須先執行。這次模擬把 Safe 的 Nonce 設為這筆交易的 Nonce，其他一概不假設：那些交易會改變什麼，沒有模擬。',
	GuardNoneByVersion: '無：這個版本的 Safe 沒有 Guard 功能',
	GuardRuns: '{guard}：它在呼叫前後的檢查，都會在這次模擬中執行',
	GuardNoneSet: '沒有設定',
	GuardNotRead: '沒有讀取到（getStorageAt 沒有回應）；如果有 Guard，Guard 仍會在這次模擬中執行',
	SafeExecutesCallFails:
		'Safe 把這筆交易標記為失敗（ExecutionFailure）：呼叫的效果全部還原，但 Nonce 會用掉，Gas 退款（若有）仍會支付（見下方）。',
	SafeRevertMeaning: '{revert}：{meaning}',
	SafeRevertNotOwnError:
		'{revert}（不是 Safe 自己的錯誤：可能是 Safe 的 Guard 或呼叫本身拒絕了這筆交易）',
	SafeWouldNotExecute:
		'execTransaction 回滾：{why}。什麼都不會發生，Nonce 也不會用掉；不顯示任何效果。',
	SafeExecutionFailsHere:
		'execTransaction 回滾：{why}。這是在這裡執行的結果：由簽署者執行、沒有附帶 ETH（execTransaction 可以接收 ETH，執行者附帶的 ETH 會歸 Safe 在這次呼叫中使用），以這個狀態為基礎。換一個執行者、附帶 ETH、提供更多 Gas，或之後的狀態，都可能讓這筆交易成功；這裡不顯示任何發生的效果。',
	SafeRefusedNothingSimulated: '{why}沒有執行任何模擬，也不顯示任何效果。',
	NothingSimulated: '沒有執行任何模擬，也不顯示任何效果。',
	RevocationAssumed:
		'請求沒有附帶已簽署的授權，所以這次模擬假設發送方以帳戶的下一個 Nonce、為這條鏈簽署這項授權：指向零地址的授權會清除帳戶的委託，此後帳戶不再執行任何程式碼。Nonce 或鏈不對，委託就維持原樣。',
	SafeRefundAtZeroGasPrice:
		'這筆交易設定了 Gas 價格，所以 Safe 要支付 Gas 退款，相關程式碼會在這裡執行。但這次模擬中 GASPRICE 讀到的是 0：以 ETH 支付的退款（依簽署的 Gas 價格與交易的 Gas 價格中較低者計算）在這裡不會付出任何金額，顯示的數字偏低；以 Gas 代幣支付的退款，則和鏈上一樣照付。',
	DelegatecallEmulated:
		'目標的程式碼以 Safe 的身分（Safe 的地址、儲存空間和餘額）執行：在這一次呼叫中，用這段程式碼取代 Safe 自己的程式碼，再呼叫 Safe。和實際執行不同的地方：程式碼看到的呼叫者是簽署者，代表實際執行的人；從呼叫內部讀取的 Safe 自身程式碼（對自己地址的 EXTCODESIZE、EXTCODECOPY），在這裡是目標的程式碼，在鏈上則是 Safe 代理合約的程式碼；Safe 在這次呼叫前後的檢查、Guard 和退款都沒有執行。',
	SafeRefundNotSimulated:
		'這筆交易設定了 Gas 價格，所以執行這筆交易還會讓 Safe 支付 Gas 退款（最低金額和接收方見上方的簽名部分）；這筆付款不在這裡顯示的變化之中。',
	AccountDeploymentApproximated:
		'工廠合約由{caller}帶著工廠資料呼叫，這個呼叫者被視為 EntryPoint 的 SenderCreator（EntryPoint 建立的第一個合約；只在以太坊主網上針對標準 EntryPoint 核對過，其他鏈沒有），所以 tx.origin 是 SenderCreator，也不套用驗證 Gas 上限。EntryPoint 自己對結果的檢查照常套用（發送方此前必須不存在，工廠合約必須建立發送方並回傳發送方的地址）；違反其中任何一項的模擬，結果是無法確定，而不是失敗。',
	AccountDeploymentApproximatedUnnamed:
		'工廠合約由某個合約帶著工廠資料呼叫，這個合約被視為 EntryPoint 的 SenderCreator（EntryPoint 建立的第一個合約；只在以太坊主網上針對標準 EntryPoint 核對過，其他鏈沒有），所以 tx.origin 是 SenderCreator，也不套用驗證 Gas 上限。EntryPoint 自己對結果的檢查照常套用（發送方此前必須不存在，工廠合約必須建立發送方並回傳發送方的地址）；違反其中任何一項的模擬，結果是無法確定，而不是失敗。',
	ExecuteUserOpCalled:
		'callData 以 executeUserOp 開頭，所以呼叫帳戶時會帶上整個操作及操作的雜湊（這裡依 EntryPoint 的方式計算）；簽名欄位使用請求中的值（尚未簽署的操作則為空）。',
	ValidationNotRun:
		'帳戶的 validateUserOp（簽名、Nonce）和帳戶對 EntryPoint 的預付款都沒有執行，代付服務也沒有：預付款是一筆沒有顯示的餘額變化，而驗證失敗的操作根本不會執行。',
	BalancesTruncated:
		'餘額有變動的代幣持有者太多，超過一次模擬最多讀取的{n}次 balanceOf；其餘的只依事件顯示。',
	AddressPublishedOf: '{address}（{name}公開發布的地址）',
	OwnersAdded: '新增{owners}',
	OwnersRemoved: '移除{owners}',
	OwnersCountChanges: '擁有者從{from}位變為{to}位',
	ThresholdChanges: '從需要{from}位擁有者同意，變為{to}位',
	ModulesEnabled: '啟用{modules}：模組可以不經擁有者同意，從 Safe 執行任何交易',
	ModulesDisabled: '停用{modules}',
	ModulesDuringRun:
		'啟用{modules}，並在結束前再次停用（Safe 的 EnabledModule 與 DisabledModule 事件）：這筆交易執行期間，{n|=1:這個模組|other:這些模組}可以不經擁有者同意，代表 Safe 行事；交易結束後就不能了',
	GuardChanges: '從{from}變為{to}：Guard 會在擁有者執行每筆交易的前後檢查這筆交易，並且可以拒絕',
	FallbackHandlerChanges:
		'從{from}變為{to}：這個合約負責回應 Safe 本身沒有實作的呼叫（包括 EIP-1271 簽名檢查）',
	SingletonAtPublished: '{address}（{name}，位於公開發布的地址）',
	SafeImplementationToSingleton:
		'從{from}變為{to}：依雜湊值，新地址的程式碼是{name}的程式碼。此後 Safe 執行這個版本的 Safe 官方程式碼；Safe 的擁有者、門檻和模組，仍以儲存空間中的設定為準。',
	SafeImplementationChanges:
		'Safe 代理合約存放實作合約地址的儲存槽 0，從{from}變為{to}：此後 Safe 執行那個地址的程式碼，由這段程式碼決定誰控制 Safe，以及 Safe 持有的資產。{what}',
	NewCodeNotSingleton:
		'新地址的程式碼是{name}的程式碼，不是 Safe 單例合約：Safe 將不再以 Safe 的方式運作。',
	NewCodeNone: '新地址沒有程式碼：此後 Safe 什麼都不會執行，對 Safe 的呼叫也不會有任何作用。',
	NewCodeUnknown:
		'新地址的程式碼（{bytes}位元組）不屬於 Safe 公開發布的任何單例合約（依 safe-deployments 的程式碼雜湊比對）。',
	NewCodeUnread: '無法讀取新地址的程式碼（{why}）。',
	NewCodeNotRead: '沒有讀取新地址的程式碼。',
	SafeStateUnread:
		'無法讀取 Safe 的狀態，所以沒有執行 Safe 自己的 execTransaction：{reason}。改為模擬這次呼叫本身（見下方）：不包含 Safe 的檢查。',
	NotRunAsSafe:
		'{account}沒有以 Safe 的方式執行：這個帳戶{check|SafeCheckOwners:沒有像 Safe 那樣回傳擁有者（getOwners）|SafeCheckThreshold:沒有像 Safe 那樣回傳門檻（getThreshold）|SafeCheckNonce:沒有像 Safe 那樣回傳 Nonce（nonce）|SafeCheckHash:沒有像 Safe 那樣計算交易雜湊（getTransactionHash）}。改為模擬這次呼叫本身（見下方）。',
	AccountNotASafe:
		'{account}{check|SafeCheckOwners:沒有像 Safe 那樣回傳擁有者（getOwners）|SafeCheckThreshold:沒有像 Safe 那樣回傳門檻（getThreshold）|SafeCheckNonce:沒有像 Safe 那樣回傳 Nonce（nonce）|SafeCheckHash:沒有像 Safe 那樣計算交易雜湊（getTransactionHash）}。為這個帳戶簽署的 Safe 交易，只有在帳戶是 Safe 或運作方式和 Safe 相同時才會執行：下方的效果是把這次呼叫當作由 Safe 發出所模擬的結果，不代表實際會發生。',
	SimulationIncomplete: '{reason}。為了不給出不完整的結果，這裡什麼都不顯示。',
	EarlierNotApplied:
		'沒有套用：區塊{block}中排在這筆交易前面的{n}筆交易不在這個狀態中（{reason}）；那些交易改變了什麼，這裡都看不到',
	HandleOpsRunIncomplete: '執行沒有完成（{why}）',
	HandleOpsNoUserOperationEvent: 'handleOps 沒有為這個操作發出 UserOperationEvent',
	EntryPointRefuses: 'EntryPoint 拒絕了這個操作：{reason}',
	EntryPointRefusesWithRevert: 'EntryPoint 拒絕了這個操作：{reason}（{inner}）',
	EntryPointRefusesBundlerNotAllowed:
		'EntryPoint 拒絕了這個操作：{reason}（BundlerNotAllowed：這個代付服務只接受它允許的 Bundler 送來的操作，而這裡模擬用的 Bundler 不在其中）',
	HandleOpsReverts: 'handleOps 回滾（{reason}）',
	HandleOpsDidNotComplete: 'handleOps 沒有完成（{outcome}）',
	HandleOpsDidNotRun: 'handleOps 沒有執行',
	RevertDecodedChannel:
		'回滾：自訂錯誤{signature}（{selector}，依原始碼來源提供的{contract} ABI 定義）',
	RevertDecodedChannelArgs:
		'回滾：自訂錯誤{signature}（{selector}，依原始碼來源提供的{contract} ABI 定義）：{args}',
	RevertDecodedReproduced:
		'回滾：自訂錯誤{signature}（{selector}，依{contract}已重現原始碼的 ABI 定義）',
	RevertDecodedReproducedArgs:
		'回滾：自訂錯誤{signature}（{selector}，依{contract}已重現原始碼的 ABI 定義）：{args}',
	DecodedCustomError: '{signature}：{contract}的自訂錯誤，依它的 ABI 定義',
	DecodedCustomErrorArgs: '{signature}（{args}）：{contract}的自訂錯誤，依它的 ABI 定義',
	RevertedIn: '{address}，呼叫深度{depth}（1 表示被呼叫的合約本身）',
	RevertedInRunning: '{address}（執行{code}的程式碼），呼叫深度{depth}（1 表示被呼叫的合約本身）',
	RevertNoReason: '沒有提供原因',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code})：{what}',
	RevertKnownCustom: '自訂錯誤{error}（{selector}，{whose}的錯誤），{bytes}位元組',
	RevertCustom: '自訂錯誤{selector}（{bytes}位元組）',
	RevertNotAnError: '{bytes}位元組，不是錯誤',
	CreatedNoCode: '已建立，沒有程式碼',
	CreatedWithCode: '已建立：{bytes}位元組程式碼',
	CreatedThenDestroyed: '已銷毀：建立之後，在同一筆交易中被它自己的 SELFDESTRUCT 移除',
	CreatedThenUndone: '已還原：建立之後，被上層呼叫者回滾',
	NotCreatedReverts: '沒有建立：初始化程式碼回滾',
	NotCreatedHalts: '沒有建立：初始化程式碼中止（{reason}）',
	NotCreatedCollision: '沒有建立：這個地址已經有程式碼或 Nonce（地址衝突）',
	NotCreatedNeverRuns: '沒有建立：初始化程式碼根本沒有執行（{reason}）',
	NotEveryCreationListed: '這些呼叫嘗試建立{n}次；只列出前{max}次。',
	AccountCreatedWithImplementation:
		'這個帳戶在這次模擬中建立，它的 EIP-1967 實作槽設為{implementation}（從無到有：這是首次初始化，不是控制權變更）',
	AccountImplementationChanges:
		'這個帳戶的 EIP-1967 實作槽從{from}變為{to}：此後帳戶執行新地址的程式碼，由這段程式碼決定誰控制這個帳戶，以及帳戶持有的資產。',
	ModuleBecomesValidator:
		'{module}成為驗證器（ERC-7579）：它可以像擁有者的私鑰一樣，替帳戶授權操作。',
	ModuleBecomesExecutor: '{module}成為執行器（ERC-7579）：它可以不經擁有者，讓帳戶呼叫任何東西。',
	ModuleInstalledFallback: '{module}，後備處理器（ERC-7579）：它負責回應帳戶本身沒有實作的呼叫',
	ModuleInstalledHook: '{module}，Hook（ERC-7579）：它在帳戶的呼叫前後執行，並且可以拒絕這些呼叫',
	ModuleInstalledOther:
		'{module}，模組（ERC-7579）：它能做什麼取決於它的類型，而這個類型不是 ERC-7579 定義的類型',
	ModuleRemovedValidator: '{module}，驗證器（ERC-7579）',
	ModuleRemovedExecutor: '{module}，執行器（ERC-7579）',
	ModuleRemovedFallback: '{module}，後備處理器（ERC-7579）',
	ModuleRemovedHook: '{module}，Hook（ERC-7579）',
	ModuleRemovedOther: '{module}，模組（ERC-7579）',
	AccountOwnerChanges:
		'帳戶回報自己的擁有者從{from}變為{to}（OwnershipTransferred）：新的擁有者控制這個帳戶。',
	AuthorizationAppliedCleared:
		'已生效：{who}的委託已清除（這個帳戶在這個區塊的 Nonce 和程式碼允許這麼做）',
	AuthorizationApplied:
		'已生效：此後{who}執行{to}的程式碼（這個帳戶在這個區塊的 Nonce 和程式碼允許這麼做）',
	AuthorizationNonceSender:
		'這項授權的 Nonce 是{nonce}，而{who}（發送方）在這個區塊的 Nonce 是{n}，授權生效前會被發送方自己的交易加到{next}，所以只接受 Nonce {next}',
	AuthorizationNonceOther: '這項授權的 Nonce 是{nonce}，而{who}在這個區塊的 Nonce 是{n}',
	AuthorizationNonceUnread:
		'這項授權的 Nonce（{nonce}）不是{who}在這個區塊的 Nonce，或是{who}持有的程式碼不是委託（模擬結果顯示沒有套用任何委託；這裡沒有讀出那個帳戶的 Nonce）',
	AuthorizationSkipped:
		'由{who}簽署、委託給{to}的授權，在這次模擬中被協定略過：{why}。帳戶沒有因此被委託，模擬結果也是這樣顯示。',
	MaySpend:
		'此後{spender}隨時可以動用{whose|AccountYours:你|AccountTheSenders:發送方|other:Safe}的{token}，{unlimited|true:{largest|true:額度無上限（uint{bits} 的最大值）|false:額度實際上等於無上限（上限是{amount}，已達 2^128 個原始單位以上）}|false:額度最多{amount}}，直到{whose|AccountYours:你|AccountTheSenders:發送方|other:Safe}撤銷授權（依據：{known}）。',
	BecomesOperator:
		'{operator}成為{whose|AccountYours:你|AccountTheSenders:發送方|other:Safe}在合約{token}中所有代幣的操作方，現在持有的和之後取得的都包括在內（依據：{known}）。',
	MayMoveThroughPermit2:
		'此後{spender}可以透過 Permit2 轉移{whose|AccountYours:你|AccountTheSenders:發送方|other:Safe}的{token}，{unlimited|true:{largest|true:額度無上限（uint{bits} 的最大值）|false:額度實際上等於無上限（上限是{amount}，已達 2^128 個原始單位以上）}|false:額度最多{amount}}，{until|TimeNeverLargest:（到期時間：{until}），直到|other:直到{until}，或直到}{whose|AccountYours:你|AccountTheSenders:發送方|other:Safe}撤銷授權（依據：{known}）。前提是{whose|AccountYours:你的帳戶|AccountTheSenders:發送方的帳戶|other:Safe}已在這個代幣上授權 Permit2；否則 Permit2 無法轉移這個代幣。',
	StorageSafeSingleton:
		'Safe 代理合約的實作合約（masterCopy）；依公開的原始碼，這是它的第一個儲存變數',
	StorageSafeNonce: 'Safe 的 Nonce（Safe 1.1.1 到 1.4.1 把它存在儲存槽 5）'
} satisfies Partial<Record<MsgKey, Template>>;
