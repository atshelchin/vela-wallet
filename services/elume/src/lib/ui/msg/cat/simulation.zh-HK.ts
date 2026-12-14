/**
 * 核心訊息（simulation）：每個 id 的繁體中文（香港）範本，併入 `ZH_HK`（`../zh-HK.ts`）。
 * 本檔案只由繁體中文（香港）的作者編輯（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_HK_SIMULATION = {
	RunOutcomeReverts: '回滾：{reason}',
	RunOutcomeHalts: '中止（{reason}），並耗盡所有 Gas',
	RunOutcomeRefused: '執行前已被拒絕：{reason}',
	RunOutcomeApproximated: '{outcome}（在近似模擬中）',
	ThroughEntryPointSucceeds:
		'在模擬中，handleOps 執行了這個操作：驗證通過（帳戶的驗證，以及任何代付服務的驗證，都使用這個操作本身的簽名），而帳戶的調用成功',
	ThroughEntryPointReverts: '在模擬中，handleOps 執行了這個操作：驗證通過，但帳戶的調用回滾',
	ThroughEntryPointRevertsBecause:
		'在模擬中，handleOps 執行了這個操作：驗證通過，但帳戶的調用回滾，原因：{reason}',
	OperationCallFails:
		'在模擬中，EntryPoint 驗證通過這個操作，因此這個操作會被納入區塊並須支付費用；但帳戶的調用回滾，調用的效果全部撤銷。',
	OperationCallFailsBecause:
		'在模擬中，EntryPoint 驗證通過這個操作，因此這個操作會被納入區塊並須支付費用；但帳戶的調用回滾（{reason}），調用的效果全部撤銷。',
	ValidationFailsHere:
		'在這裡未能通過：{why}。下面帳戶的調用在略過驗證的情況下執行，只屬近似模擬（驗證在這裡失敗，可能是因為缺少 Bundler 實際會提供的條件：代付服務、資金、聚合器）',
	CallArgs: '{signature}：{args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:空|other:{n}項}',
	SimBlockUnread: '未能讀取區塊{block}：{why}',
	SimLatestBlockUnread: '未能讀取最新區塊：{why}',
	SimTheBlockUnread: '未能讀取這個區塊：{why}',
	SimParentBlockUnread: '未能讀取父區塊：{why}',
	SimNotRun: '沒有執行',
	SimTooManyRounds:
		'讀取了{n}輪狀態後仍需要更多狀態，因此模擬並不完整；這些調用涉及的狀態太多，這裡無法模擬',
	SimTooManyReads: '這次模擬需要讀取超過{n}次狀態，因此並不完整；涉及的狀態太多，這裡無法模擬',
	RpcAnsweredNotJson: '{method}傳回的內容不是 JSON',
	RpcAnsweredNull: '{method}傳回 null：節點沒有這項數據',
	FieldNotHexQuantity: '{what}不是十六進制數值',
	FieldTooLarge: '{what}太大',
	FieldNotNBytes: '{what}不是{n}字節',
	SimCodeNotHex: '程式碼不是十六進制',
	SimStorageWordTooLong: '有一個儲存值長於 32 字節',
	SimBlockHashOutOfRange: '區塊{block}超出了 BLOCKHASH 能讀取的 256 個區塊範圍',
	SimAncestorNotChained: '某個祖先區塊無法與固定的區塊銜接',
	TraceNotAddress: '追蹤數據中的{key}不是地址',
	TraceNotHex: '追蹤數據中的{v}不是十六進制',
	TraceLongerThanWord: '追蹤數據中的{v}超過一個字長',
	TraceNonceNotCount: '追蹤數據中有一個 Nonce 不是有效的整數',
	TraceCodeNotHex: '追蹤數據中的程式碼不是十六進制',
	TraceStorageNotString: '追蹤數據中有一個儲存值不是字串',
	TraceTxIndex: '索引為{k}的交易',
	TraceTxIndexHash: '索引為{k}的交易（{hash}）',
	TraceTxNotTraced: '節點未能追蹤{tx}：{err}',
	TraceNotPrestateDiff: '{tx}的追蹤數據不是 prestate 差異',
	TraceInconsistentAccount: '追蹤數據前後不一致：{tx}開始時帳戶{key}的狀態，與之前的交易留下的不同',
	TraceInconsistentSlot:
		'追蹤數據前後不一致：{tx}開始時{key}的儲存槽{slot}的值，與之前的交易留下的不同',
	TraceNodeDidNotTrace: '節點沒有追蹤這個區塊（{why}）',
	TraceNotList: '區塊的追蹤數據不是列表',
	TraceIndexTooLarge: '索引太大',
	TraceTooShort: '區塊的追蹤數據只有{n}筆交易，索引{index}上沒有交易',
	TraceOtherTxAtIndex: '區塊的追蹤數據在索引{index}上是{hash}，而不是這筆交易',
	PosTxOnOtherChain: '交易{hash}在鏈{chain}上，而不是鏈{asked}',
	PosTxUnread: '未能在鏈{chain}上讀取交易{hash}：{why}',
	PosTxBlockHashNot32: '這筆交易的區塊哈希不是 32 字節',
	PosTxNotInBlockYet: '交易{hash}尚未納入任何區塊',
	PosTxBlockUnread: '未能讀取這筆交易所在的區塊：{why}',
	PosTxBlockNotRead: '這筆交易所在的區塊，並非所讀取的區塊',
	PosTxBlockNumberMismatch: '這筆交易記錄的區塊編號，與它所在區塊的編號不符',
	PositionJustBefore:
		'緊接交易{tx}之前，即區塊{block}的第{nth}筆交易（索引{index}）：區塊{parent}之後的狀態，再套用本區塊中較早的交易',
	PositionJustBeforeOnChain:
		'緊接交易{tx}之前，即鏈{chain}上區塊{block}的第{nth}筆交易（索引{index}）：區塊{parent}之後的狀態，再套用本區塊中較早的交易',
	PositionBlockStart:
		'區塊{parent}之後的狀態，而不是緊接交易{tx}（區塊{block}的第{nth}筆交易，索引{index}）之前：不包括該區塊中排在它之前的{index}筆交易',
	PositionBlockStartOnChain:
		'鏈{chain}上區塊{parent}之後的狀態，而不是緊接交易{tx}（區塊{block}的第{nth}筆交易，索引{index}）之前：不包括該區塊中排在它之前的{index}筆交易',
	StateReadAtPosition:
		'{heading}；區塊{block}的狀態（哈希{hash}），由{rpc}傳回（未經證明）；每次讀取都固定於這個哈希',
	StateReadAtBlock: '區塊{block}（哈希{hash}），由{rpc}傳回（未經證明）；每次讀取都固定於這個哈希',
	EarlierApplied:
		'在它之前的{n}筆交易所作的改動（{accounts}個帳戶、{slots}個儲存槽），疊加在這個狀態之上：取自節點本身對區塊{block}的追蹤（debug_traceBlockByHash，prestateTracer），每筆交易的起始狀態都已與之前的交易留下的狀態核對；這裡沒有重新執行這些交易',
	RoundsPlain: '經過{n}輪讀取（共{reads}項狀態）',
	RoundsListed:
		'經過{n}輪讀取（共{reads}項狀態，其中{listed}項因這些調用的存取列表列出而預先讀取；為此只把這些調用發送給{by}，從不發送給公共 RPC）',
	RoundsHinted: '經過{n}輪讀取（共{reads}項狀態，其中{hinted}項因請求提及而預先讀取）',
	RoundsListedHinted:
		'經過{n}輪讀取（共{reads}項狀態：其中{listed}項因這些調用的存取列表列出而預先讀取，為此只把這些調用發送給{by}，從不發送給公共 RPC；另有{hinted}項因請求提及而預先讀取）',
	YourRpcOrElumes: '你的 RPC 或 Elume 的 RPC',
	RunInBlock: '在區塊{run}中執行，所用狀態為區塊{state}之後的狀態（{time}），{rounds}',
	RunInBlockHeader:
		'在區塊{run}中執行，使用該區塊本身的區塊頭（時間、Gas 上限、手續費接收方），所用狀態為{state}，{rounds}',
	TimeSameSecond: '時間假設與那個區塊同一秒',
	TimeSecondsAfter: '時間假設為那個區塊之後{n}秒',
	StateEarlierApplied: '已套用本區塊中較早交易的狀態',
	StateEarlierNotApplied: '區塊{block}之後的狀態，未套用本區塊中較早的交易',
	AnRpc: '某個 RPC',
	ChainNotRead: '{reason}。寧可不顯示任何內容，也不提供不完整的答案。',
	InconclusiveNoEffects: '{reason}。無法顯示成功或失敗，因此不顯示任何效果。',
	InconclusiveUserOpCallFails:
		'帳戶的調用在這次近似模擬中失敗，但帳戶的驗證（validateUserOp）沒有執行，而帳戶可能依賴驗證時寫入的狀態：在抽樣的主網操作中，這類帳戶在這裡失敗，但其真實操作卻成功了',
	InconclusiveFactoryCallFails:
		'工廠合約的調用在這次近似模擬中失敗（真實的 EntryPoint 會拒絕這個操作，AA13），但這次執行沒有受操作的驗證 Gas 上限限制，而且是在任何驗證之前執行，所以這並不表示操作會失敗',
	FactoryReturnedNoAddress:
		'工廠合約沒有傳回地址，而 EntryPoint 預期的是發送方{sender}（如工廠合約在鏈上的行為相同，鏈上會出現 AA13 或 AA14）',
	FactoryReturnedOther:
		'工廠合約傳回的是{returned}，而不是發送方{sender}：如工廠合約在鏈上的行為相同，真實的 EntryPoint 會拒絕（AA14）',
	FactoryCreatedNone:
		'在這次模擬中，工廠合約沒有在發送方地址{sender}建立帳戶：這個帳戶可能已經存在（那樣真實的 EntryPoint 會拒絕這個操作，AA10），或工廠合約以其他方式部署它',
	FactoryCreatedNoCode: '工廠合約建立的發送方{sender}沒有程式碼：真實的 EntryPoint 會拒絕（AA15）',
	NonceNotCurrent:
		'請求的 Nonce {n}並非發送方目前的 Nonce（以 RPC 所報為準）：這筆交易只能在發送方的其他交易之後執行；如 Nonce {n}已被使用，則永遠不會執行。因此，這次模擬所用的並非它實際會遇到的狀態',
	AtSenderCurrentNonce: '{address}（按發送方目前的 Nonce）',
	CallDoesNotSucceed: '第{n}個調用沒有成功（見事實部分）。',
	RequestDoesNotSucceed: '這項請求沒有成功（見事實部分）。',
	BatchAtomicRevertsWhole: '這批調用須一次過執行，因此會整體回滾：其中沒有任何調用生效',
	BatchTakenAsAtomic: '按一次過執行處理，因此不顯示任何生效的內容（請求沒有說明）',
	BatchAtomicityNotStatedRun:
		'請求沒有說明這批調用是否須一次過執行。如不是一次過執行，失敗調用之前的調用會生效，之後的調用亦可能照樣送出。',
	BatchNotAtomicCallsAfter:
		'這批調用不須一次過執行：第{n}個調用之前的調用會生效（已顯示），至於之後的調用，是否送出由錢包決定，這些調用亦沒有模擬。',
	SafeExecutionRevertsWhole:
		'Safe 的執行整體回滾（safeTxGas 和 gasPrice 為 0，按 Safe 1.3.0 和 1.4.1 的規則：GS013；較舊的 Safe 可能不同）：什麼都不會發生，Nonce 亦不會被使用',
	SafeMarksFailed:
		'Safe 把這筆交易標記為失敗（ExecutionFailure）：調用的效果會撤銷，但 Nonce 會被使用，而任何 Gas 退款仍會支付',
	SimulationCannotPromise:
		'在請求上鏈之前，鏈上狀態可能改變（餘額、價格、授權額度，或其他交易先執行），因此即使以上每個數字對模擬所用的狀態都準確，結果仍可能不同。',
	EventsAreTokensOwn:
		'代幣事件由代幣合約自行決定發出，而 balanceOf、symbol() 和 decimals() 亦由合約自己的程式碼回應：合約可以發出或傳回任何內容。原生代幣的變化則來自模擬狀態本身。',
	BalancesUnchanged:
		'{account}沒有變化：在這次模擬中，它的原生代幣餘額和所讀取的任何代幣餘額（即模擬中事件提及的每種代幣）都沒有改變',
	EventsDifferByRounding:
		'{token}：事件顯示{holder}的變動為{reported}，而它的 balanceOf 變動為{read}（相差{diff}，即{units}個基本單位）：這是以份額記帳的代幣的捨入差異。',
	EventsDisagreeWithBalance:
		'{token}：事件顯示{holder}的變動為{reported}，但它的 balanceOf 變動為{read}。轉帳收費和自動調整餘額（rebasing）的代幣會這樣；發出事件卻不照做的合約亦會這樣。觀察到的變化以 balanceOf 為準。',
	BalanceOfUnanswered:
		'{token}對{holder}的 balanceOf 傳回的不是恰好一個字（32 字節），因此無法以其狀態核對事件；這個代幣只顯示事件。',
	KnownByAllowanceRead: '調用之後讀取 allowance() 所得',
	KnownByApprovalEventOnly: '僅憑 Approval 事件：allowance() 沒有回應',
	KnownByOperatorRead: '調用之後讀取 isApprovedForAll() 所得',
	KnownByOperatorEventOnly: '僅憑 ApprovalForAll 事件',
	KnownByPermit2Read: '調用之後讀取 Permit2 的 allowance() 所得',
	KnownByPermit2EventOnly: '僅憑 Permit2 的事件：它的 allowance() 沒有回應',
	MayTransferNft: '{approved}可轉移合約{token}的代幣 #{id}（Approval 事件）。',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: '無上限（uint256 的最大值）',
	MoveUnlimitedUint160: '無上限（uint160 的最大值）',
	MoveUnlimitedInEffect: '{amount}：實際上無上限（2^128 個原始單位或以上）',
	MoveNftToken: '代幣 #{id}',
	MoveMultiOf: '{n}個 #{id}',
	MovePermit2Until: '{amount}{until|TimeNeverLargest:；到期時間：{until}|other:，有效至{until}}',
	MoveAllGranted: '全部代幣：已授權',
	MoveAllRevoked: '全部代幣：已撤銷',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: '合約{token}的代幣',
	MoveAssetNftOf: '合約{token}的 NFT',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: '{emitter}發出的{event}',
	RowControlEventBefore: '{emitter}發出的{event}，之前為{before}',
	RowControlEventAfter: '{emitter}發出的{event}，之後為{after}',
	RowControlEventBeforeAfter: '{emitter}發出的{event}，之前為{before}，之後為{after}',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: '區塊{block}（{hash}）的狀態，由{rpc}傳回',
	StateOfBlockAsReturned: '區塊{block}的狀態（{hash}），由{rpc}傳回',
	StateJustBeforeFirst: '緊接交易{tx}之前的狀態（該交易是區塊{block}的第一筆交易）：{base}',
	StateJustBeforeApplied:
		'區塊{block}中緊接交易{tx}之前的狀態：{base}，再加上它之前{n}筆交易所作的改動，取自節點對這個區塊的追蹤',
	StateAtBlockStart:
		'區塊{block}開始時的狀態，而不是緊接交易{tx}之前：{base}，不包括它之前的{n}筆交易',
	SafeHashDiffers:
		'Safe 為這筆交易計算出的哈希是{computed}；所簽署的卻是{signed}。對後者的簽名，在這個 Safe 上不能用來確認這筆交易（簽名域、鏈或版本不同）。',
	SafeNonceUsed:
		'Safe 目前的 Nonce 是{nonce}；這筆交易的 Nonce {tx_nonce}已被使用，因此它永遠不能執行。',
	SafeTooFewOwners: 'Safe 需要{threshold}個擁有人確認，但只有{owners}個擁有人。',
	OwnersThreshold: '{owners}個擁有人中須有{threshold}個確認：{list}',
	OwnersThresholdVersion: '{owners}個擁有人中須有{threshold}個確認（Safe {version}）：{list}',
	ExecutorIsOwner:
		'{executor}，即簽署人，在這裡充當實際執行交易的人；它是擁有人，所以發送交易本身即計為它的確認',
	ExecutorNotOwner: '{executor}，即簽署人，在這裡充當實際執行交易的人；它不是這個 Safe 的擁有人',
	SignerNotAnOwner:
		'{executor}不在 Safe 的擁有人之列，因此它的簽名不計入門檻。下面的模擬改為假設有{n}個擁有人確認。',
	NoOtherApprovalNeeded: '毋須其他擁有人確認：門檻為 1，而簽署人是擁有人',
	ApprovalsAssumed:
		'這次模擬假設{owners}確認這筆確切的交易（其哈希值，即簽署摘要）：為此寫入 Safe 的 approvedHashes，Safe 的其他狀態都沒有改變（如 Safe 在使用確認時會將其清除，這裡亦會照做；這些寫入不會顯示為變化）。確認不足時，Safe 根本不會執行這筆交易。由哪些擁有人確認並不影響交易的作用，除非有 Guard 核對他們的身份。',
	SafeNonceNext: '{nonce}，即 Safe 的下一個 Nonce：就 Nonce 而言，現在就可以執行',
	EarlierSafeTxsAssumed:
		'Safe 目前的 Nonce 是{nonce}；這筆交易的 Nonce 比它大{n}，因此排在它之前的{n}筆交易必須先執行。這次模擬把 Safe 的 Nonce 設為這筆交易的 Nonce，此外不作任何假設：那些交易會改變什麼，並沒有模擬。',
	GuardNoneByVersion: '沒有：這個 Safe 版本沒有 Guard',
	GuardRuns: '{guard}：它在調用前後的檢查，都會在這次模擬中執行',
	GuardNoneSet: '沒有設定',
	GuardNotRead: '未有讀取（getStorageAt 沒有回應）；如有 Guard，它在這次模擬中仍會執行',
	SafeExecutesCallFails:
		'Safe 把這筆交易標記為失敗（ExecutionFailure）：調用的效果會撤銷，但 Nonce 會被使用，而任何 Gas 退款仍會支付（見下文）。',
	SafeRevertMeaning: '{revert}：{meaning}',
	SafeRevertNotOwnError: '{revert}（並非 Safe 本身的錯誤：可能是它的 Guard 或調用本身拒絕了）',
	SafeWouldNotExecute:
		'execTransaction 回滾：{why}。什麼都不會發生，Nonce 亦不會被使用；不顯示任何效果。',
	SafeExecutionFailsHere:
		'execTransaction 回滾：{why}。這是在這裡執行的結果：由簽署人執行、沒有附帶 ETH（execTransaction 可接收 ETH，執行交易的人附帶的 ETH 會在這次調用中歸 Safe 使用），並以這個狀態為準。換另一個人執行、附帶 ETH、提供更多 Gas 或在較後的狀態下，都可能令它成功；這裡不顯示任何會發生的效果。',
	SafeRefusedNothingSimulated: '{why}這裡沒有模擬，亦不顯示任何效果。',
	NothingSimulated: '這裡沒有模擬，亦不顯示任何效果。',
	RevocationAssumed:
		'請求沒有附帶已簽署的委託授權，因此這次模擬假設發送方以帳戶的下一個 Nonce、為這條鏈簽署這項授權：指向零地址的委託授權會清除帳戶的委託，此後帳戶不再執行任何程式碼。如 Nonce 或鏈不正確，帳戶的委託會維持原狀。',
	SafeRefundAtZeroGasPrice:
		'這筆交易設定了 Gas 價格，因此 Safe 要支付 Gas 退款，相關程式碼會在這裡執行。但在這次模擬中，GASPRICE 讀出的值為 0：以 ETH 支付的退款（按所簽署的 Gas 價格與交易 Gas 價格兩者中較低者計算）在這裡為零，顯示的金額偏低；以 Gas 代幣支付的退款則與鏈上相同。',
	DelegatecallEmulated:
		'目標的程式碼會以 Safe 的身份（它的地址、儲存內容和餘額）執行：在這一個調用中，以這段程式碼取代 Safe 本身的程式碼來調用 Safe。與真實執行的分別：程式碼看到的調用方是簽署人，在這裡充當實際執行交易的人；在調用內部讀取的 Safe 本身程式碼（對自身地址的 EXTCODESIZE、EXTCODECOPY），在這裡是目標的程式碼，在鏈上則是 Safe 代理合約的程式碼；Safe 在調用前後的檢查、Guard 和退款都沒有執行。',
	SafeRefundNotSimulated:
		'這筆交易設定了 Gas 價格，因此執行時 Safe 亦會支付 Gas 退款（最低金額和接收方見上方的簽名部分）；這筆款項不在這裡顯示的變化之中。',
	AccountDeploymentApproximated:
		'{caller}以工廠數據調用工廠合約；這個地址被視為 EntryPoint 的 SenderCreator（EntryPoint 建立的第一個合約；只在以太坊主網上就標準 EntryPoint 核對過，其他鏈沒有核對），因此 tx.origin 是那個合約，亦不適用驗證 Gas 上限。EntryPoint 本身對結果的檢查照樣套用（發送方之前必須尚未存在，而工廠合約必須建立它並傳回其地址）；違反其中任何一項的模擬結果列為未能確定，而非失敗。',
	AccountDeploymentApproximatedUnnamed:
		'某個合約以工廠數據調用工廠合約；這個合約被視為 EntryPoint 的 SenderCreator（EntryPoint 建立的第一個合約；只在以太坊主網上就標準 EntryPoint 核對過，其他鏈沒有核對），因此 tx.origin 是那個合約，亦不適用驗證 Gas 上限。EntryPoint 本身對結果的檢查照樣套用（發送方之前必須尚未存在，而工廠合約必須建立它並傳回其地址）；違反其中任何一項的模擬結果列為未能確定，而非失敗。',
	ExecuteUserOpCalled:
		'callData 以 executeUserOp 開頭，因此調用帳戶時會附上整個操作及其哈希值（在這裡按 EntryPoint 的方法計算）；其簽名欄位用的是請求中的簽名（尚待簽署的操作則為空）。',
	ValidationNotRun:
		'帳戶的 validateUserOp（簽名、Nonce）和它向 EntryPoint 支付的預付款都沒有執行，任何代付服務亦沒有執行：預付款是一項沒有顯示的餘額變化，而未能通過驗證的操作根本不會執行。',
	BalancesTruncated:
		'有變動的代幣持有人數目，超過一次模擬可做的{n}次 balanceOf 讀取；其餘持有人只按事件顯示。',
	AddressPublishedOf: '{address}（{name}公開發布的地址）',
	OwnersAdded: '新增{owners}',
	OwnersRemoved: '移除{owners}',
	OwnersCountChanges: '擁有人由{from}個變為{to}個',
	ThresholdChanges: '所需擁有人確認由{from}個變為{to}個',
	ModulesEnabled: '啟用{modules}：模組毋須擁有人確認，即可從 Safe 執行任何交易',
	ModulesDisabled: '停用{modules}',
	ModulesDuringRun:
		'啟用{modules}，並在結束前再次停用（Safe 的 EnabledModule 和 DisabledModule 事件）：在這筆交易執行期間，這{n}個模組毋須擁有人確認即可代表 Safe 行事；之後則不能',
	GuardChanges: '由{from}變為{to}：Guard 會在擁有人執行的每筆交易前後作檢查，並可拒絕該交易',
	FallbackHandlerChanges:
		'由{from}變為{to}：這個合約負責回應 Safe 本身沒有實現的調用（包括 EIP-1271 簽名核對）',
	SingletonAtPublished: '{address}（{name}，位於其公開發布的地址）',
	SafeImplementationToSingleton:
		'由{from}變為{to}：按哈希值，新地址的程式碼是{name}的程式碼。此後 Safe 執行那個版本的 Safe 程式碼；Safe 的擁有人、門檻和模組維持儲存內容所記錄的狀態。',
	SafeImplementationChanges:
		'Safe 代理合約存放實現合約地址的槽位 0，由{from}變為{to}：此後 Safe 執行那個地址的程式碼，而那段程式碼決定誰控制 Safe 以及 Safe 持有的資產。{what}',
	NewCodeNotSingleton:
		'新地址的程式碼是{name}的程式碼，並非 Safe 單例合約：Safe 將不再以 Safe 的方式運作。',
	NewCodeNone: '那個地址沒有程式碼：此後 Safe 不會執行任何程式碼，對 Safe 的調用亦不會有任何作用。',
	NewCodeUnknown:
		'新地址的程式碼（{bytes}字節）不是 Safe 公開發布的任何單例合約（按 safe-deployments 的程式碼哈希）。',
	NewCodeUnread: '未能讀取新地址的程式碼（{why}）。',
	NewCodeNotRead: '沒有讀取新地址的程式碼。',
	SafeStateUnread:
		'未能讀取 Safe 的狀態，因此沒有執行 Safe 本身的 execTransaction：{reason}。改為模擬重現這個調用（見下文）：當中不包括 Safe 的檢查。',
	NotRunAsSafe:
		'{account}沒有以 Safe 的方式執行：這個帳戶{check|SafeCheckOwners:沒有像 Safe 一樣傳回擁有人（getOwners）|SafeCheckThreshold:沒有像 Safe 一樣傳回門檻（getThreshold）|SafeCheckNonce:沒有像 Safe 一樣傳回 Nonce（nonce）|SafeCheckHash:沒有像 Safe 一樣計算交易哈希（getTransactionHash）}。改為模擬重現這個調用（見下文）。',
	AccountNotASafe:
		'{account}{check|SafeCheckOwners:沒有像 Safe 一樣傳回擁有人（getOwners）|SafeCheckThreshold:沒有像 Safe 一樣傳回門檻（getThreshold）|SafeCheckNonce:沒有像 Safe 一樣傳回 Nonce（nonce）|SafeCheckHash:沒有像 Safe 一樣計算交易哈希（getTransactionHash）}。為這個帳戶簽署的 Safe 交易，只有在這個帳戶是 Safe 或以 Safe 的方式運作時才會執行：以下效果是假設由 Safe 發出這個調用而模擬重現的結果，並不表示這些效果會發生。',
	SimulationIncomplete: '{reason}。寧可不顯示任何內容，也不提供不完整的結果。',
	EarlierNotApplied:
		'未套用：區塊{block}中排在它之前的{n}筆交易不在這個狀態之內（{reason}）；無論它們改變了什麼，這裡都看不到',
	HandleOpsRunIncomplete: '執行沒有完成（{why}）',
	HandleOpsNoUserOperationEvent: 'handleOps 沒有為這個操作發出 UserOperationEvent',
	EntryPointRefuses: 'EntryPoint 拒絕了這個操作：{reason}',
	EntryPointRefusesWithRevert: 'EntryPoint 拒絕了這個操作：{reason}（{inner}）',
	EntryPointRefusesBundlerNotAllowed:
		'EntryPoint 拒絕了這個操作：{reason}（BundlerNotAllowed：這個代付服務只接受它所允許的 Bundler 提交的操作，而模擬中代為提交的 Bundler 並不在其中）',
	HandleOpsReverts: 'handleOps 回滾（{reason}）',
	HandleOpsDidNotComplete: 'handleOps 沒有完成（{outcome}）',
	HandleOpsDidNotRun: 'handleOps 沒有執行',
	RevertDecodedChannel:
		'回滾：自訂錯誤{signature}（{selector}，按源代碼來源所提供合約{contract}的 ABI 定義）',
	RevertDecodedChannelArgs:
		'回滾：自訂錯誤{signature}（{selector}，按源代碼來源所提供合約{contract}的 ABI 定義）：{args}',
	RevertDecodedReproduced:
		'回滾：自訂錯誤{signature}（{selector}，按合約{contract}已重現源代碼的 ABI 定義）',
	RevertDecodedReproducedArgs:
		'回滾：自訂錯誤{signature}（{selector}，按合約{contract}已重現源代碼的 ABI 定義）：{args}',
	DecodedCustomError: '{signature}：合約{contract}的自訂錯誤，按其 ABI 定義',
	DecodedCustomErrorArgs: '{signature}（{args}）：合約{contract}的自訂錯誤，按其 ABI 定義',
	RevertedIn: '{address}，調用深度{depth}（1：被調用的合約本身）',
	RevertedInRunning: '{address}（執行{code}的程式碼），調用深度{depth}（1：被調用的合約本身）',
	RevertNoReason: '沒有提供原因',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code})：{what}',
	RevertKnownCustom: '自訂錯誤{error}（{selector}，屬於{whose}），{bytes}字節',
	RevertCustom: '自訂錯誤{selector}（{bytes}字節）',
	RevertNotAnError: '{bytes}字節，並非錯誤數據',
	CreatedNoCode: '已建立，沒有程式碼',
	CreatedWithCode: '已建立：{bytes}字節程式碼',
	CreatedThenDestroyed: '已銷毀：建立後在同一筆交易中被它本身的 SELFDESTRUCT 移除',
	CreatedThenUndone: '已撤回：建立後，上層某個調用回滾',
	NotCreatedReverts: '沒有建立：初始化程式碼回滾',
	NotCreatedHalts: '沒有建立：初始化程式碼中止（{reason}）',
	NotCreatedCollision: '沒有建立：這個地址已有程式碼或 Nonce（地址衝突）',
	NotCreatedNeverRuns: '沒有建立：它根本沒有執行（{reason}）',
	NotEveryCreationListed: '這些調用嘗試了{n}次建立；只列出首{max}次。',
	AccountCreatedWithImplementation:
		'這個帳戶在這次模擬中建立，其 EIP-1967 實現合約槽設為{implementation}（由無到有：這是首次初始化，並非控制權變更）',
	AccountImplementationChanges:
		'帳戶的 EIP-1967 實現合約槽由{from}變為{to}：此後帳戶執行那個地址的程式碼，而那段程式碼決定誰控制這個帳戶以及帳戶持有的資產。',
	ModuleBecomesValidator:
		'{module}成為驗證器（ERC-7579）：它可以像擁有人的密鑰一樣，代帳戶認可操作。',
	ModuleBecomesExecutor:
		'{module}成為執行器（ERC-7579）：它可以毋須擁有人參與，令帳戶調用任何地址。',
	ModuleInstalledFallback: '{module}，fallback handler（ERC-7579）：它回應帳戶本身沒有實現的調用',
	ModuleInstalledHook: '{module}，Hook（ERC-7579）：它在帳戶的調用前後執行，並可拒絕這些調用',
	ModuleInstalledOther:
		'{module}，模組（ERC-7579）：它可以做什麼取決於它的類型，而這個類型並非 ERC-7579 所定義的',
	ModuleRemovedValidator: '{module}，驗證器（ERC-7579）',
	ModuleRemovedExecutor: '{module}，執行器（ERC-7579）',
	ModuleRemovedFallback: '{module}，fallback handler（ERC-7579）',
	ModuleRemovedHook: '{module}，Hook（ERC-7579）',
	ModuleRemovedOther: '{module}，模組（ERC-7579）',
	AccountOwnerChanges:
		'帳戶報告其擁有人由{from}變為{to}（OwnershipTransferred）：新擁有人控制這個帳戶。',
	AuthorizationAppliedCleared:
		'已生效：{who}的委託已清除（該帳戶在這個區塊的 Nonce 和程式碼容許這樣做）',
	AuthorizationApplied:
		'已生效：此後{who}執行{to}的程式碼（該帳戶在這個區塊的 Nonce 和程式碼容許這樣做）',
	AuthorizationNonceSender:
		'這項委託授權的 Nonce 是{nonce}，而{who}（發送方）在這個區塊的 Nonce 是{n}，在委託授權生效前已被它本身的交易提高至{next}，因此只接受 Nonce {next}',
	AuthorizationNonceOther: '這項委託授權的 Nonce 是{nonce}，而{who}在這個區塊的 Nonce 是{n}',
	AuthorizationNonceUnread:
		'這項委託授權的 Nonce（{nonce}）不是{who}在這個區塊的 Nonce，或{who}持有的並非委託，而是其他程式碼（模擬中沒有套用任何委託；這裡沒有讀出那個帳戶的 Nonce）',
	AuthorizationSkipped:
		'由{who}簽署、指向{to}的委託授權，在這次模擬中被協議略過：{why}。帳戶沒有因此獲得委託，模擬結果亦如此顯示。',
	MaySpend:
		'{whose|AccountYours:這項請求執行後|other:執行後}，{spender}可隨時動用{whose|AccountYours:你|AccountTheSenders:發送方|other:Safe}的{token}，{unlimited|true:{largest|true:額度無上限（uint{bits}的最大值）|false:額度實際上無上限（額度為{amount}，達 2^128 個原始單位或以上）}|false:最多{amount}}，直至{whose|AccountYours:你|AccountTheSenders:發送方|other:Safe}撤銷授權（{known}）。',
	BecomesOperator:
		'{whose|AccountYours:這項請求執行後|other:執行後}，{operator}會成為{whose|AccountYours:你|AccountTheSenders:發送方|other:Safe}在合約{token}中所持全部代幣的操作方，包括{whose|AccountYours:你|AccountTheSenders:發送方|other:Safe}日後持有的（{known}）。',
	MayMoveThroughPermit2:
		'{whose|AccountYours:這項請求執行後|other:執行後}，{spender}可透過 Permit2 轉移{whose|AccountYours:你|AccountTheSenders:發送方|other:Safe}的{token}，{unlimited|true:{largest|true:額度無上限（uint{bits}的最大值）|false:額度實際上無上限（額度為{amount}，達 2^128 個原始單位或以上）}|false:最多{amount}}{until|TimeNeverLargest:（到期時間：{until}），直至|other:，直至{until}，或直至}{whose|AccountYours:你|AccountTheSenders:發送方|other:Safe}撤銷授權（{known}）。只有在{whose|AccountYours:你的帳戶|AccountTheSenders:發送方的帳戶|other:Safe}已就某個代幣授權 Permit2 時，Permit2 才會轉移這個代幣。',
	StorageSafeSingleton: 'Safe 代理合約的實現合約（masterCopy），按已公布的源代碼是其第一個儲存變數',
	StorageSafeNonce: 'Safe 的 Nonce（Safe 1.1.1 至 1.4.1 把它存放在儲存槽 5）'
} satisfies Partial<Record<MsgKey, Template>>;
