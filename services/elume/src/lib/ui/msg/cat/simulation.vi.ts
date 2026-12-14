/**
 * Thông điệp của lõi, phần simulation: mẫu câu tiếng Việt của từng id. Gộp vào `VI` (`../vi.ts`),
 * nơi `satisfies Templates` buộc mỗi id đều có câu tiếng Việt. Chỉ người viết bản tiếng Việt sửa
 * tệp này (docs/locales.md).
 *
 * Kết quả mô phỏng được nói như điều lần chạy cho thấy, không như lời hứa. Giới hạn số lượng
 * (`{unlimited}`, `{largest}`, `{amount}`) đứng sau tài sản, giữa hai dấu phẩy: “chi tiêu USDT của bạn, tối đa 100 USDT, …”. `{until}` có
 * thể là “không bao giờ (…)”, nên đứng sau “hết hạn:”. “Emulate” (chạy lệnh gọi như thể do Safe
 * thực hiện) là “giả lập”, khác với “mô phỏng”.
 */
import type { MsgKey, Template } from '../types.ts';

export const VI_SIMULATION = {
	RunOutcomeReverts: 'thất bại: {reason}',
	RunOutcomeHalts: 'dừng lại ({reason}), dùng hết gas',
	RunOutcomeRefused: 'bị từ chối trước khi chạy: {reason}',
	RunOutcomeApproximated: '{outcome} (theo cách chạy gần đúng)',
	ThroughEntryPointSucceeds:
		'handleOps chạy thao tác này: bước kiểm tra hợp lệ (validation) thành công (của tài khoản, và của paymaster nếu có, với chính các chữ ký của thao tác) và lệnh gọi của tài khoản thành công',
	ThroughEntryPointReverts:
		'handleOps chạy thao tác này: bước kiểm tra hợp lệ thành công, nhưng lệnh gọi của tài khoản thất bại',
	ThroughEntryPointRevertsBecause:
		'handleOps chạy thao tác này: bước kiểm tra hợp lệ thành công, nhưng lệnh gọi của tài khoản thất bại: {reason}',
	OperationCallFails:
		'EntryPoint xác nhận thao tác này hợp lệ, nên thao tác được đưa vào khối và trả phí, nhưng lệnh gọi của tài khoản thất bại: mọi tác động của lệnh gọi đều được hoàn tác.',
	OperationCallFailsBecause:
		'EntryPoint xác nhận thao tác này hợp lệ, nên thao tác được đưa vào khối và trả phí, nhưng lệnh gọi của tài khoản thất bại ({reason}): mọi tác động của lệnh gọi đều được hoàn tác.',
	ValidationFailsHere:
		'không qua được tại đây: {why}. Lệnh gọi của tài khoản bên dưới chạy mà không có bước này, như một cách chạy gần đúng (bước kiểm tra hợp lệ có thể thất bại tại đây vì thiếu những gì bundler cung cấp: paymaster, tiền, aggregator)',
	CallArgs: '{signature}: {args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:rỗng|other:{n} mục}',
	SimBlockUnread: 'không đọc được khối {block}: {why}',
	SimLatestBlockUnread: 'không đọc được khối mới nhất: {why}',
	SimTheBlockUnread: 'không đọc được khối: {why}',
	SimParentBlockUnread: 'không đọc được khối cha: {why}',
	SimNotRun: 'chưa chạy',
	SimTooManyRounds:
		'sau {n} vòng đọc vẫn cần thêm trạng thái, nên kết quả chưa đầy đủ; các lệnh gọi chạm đến quá nhiều dữ liệu, vượt quá mức Elume mô phỏng được',
	SimTooManyReads:
		'cần hơn {n} lần đọc trạng thái, nên kết quả chưa đầy đủ; vượt quá mức Elume mô phỏng được',
	RpcAnsweredNotJson: 'phương thức {method} trả về dữ liệu không phải JSON',
	RpcAnsweredNull: 'phương thức {method} trả về null: node không có dữ liệu này',
	FieldNotHexQuantity: '{what^} không phải là một số hex',
	FieldTooLarge: '{what^} quá lớn',
	FieldNotNBytes: '{what^} không có độ dài {n} byte',
	SimCodeNotHex: 'mã không ở dạng hex',
	SimStorageWordTooLong: 'một giá trị trong bộ nhớ lưu trữ dài hơn 32 byte',
	SimBlockHashOutOfRange: 'khối {block} nằm ngoài phạm vi 256 khối mà BLOCKHASH đọc được',
	SimAncestorNotChained: 'một khối tổ tiên không nối được với khối đã cố định',
	TraceNotAddress: 'mục {key} trong bản ghi thực thi không phải là địa chỉ',
	TraceNotHex: 'giá trị {v} trong bản ghi thực thi không ở dạng hex',
	TraceLongerThanWord: 'giá trị {v} trong bản ghi thực thi dài hơn một word (32 byte)',
	TraceNonceNotCount: 'một nonce trong bản ghi thực thi không phải là số đếm',
	TraceCodeNotHex: 'mã trong bản ghi thực thi không ở dạng hex',
	TraceStorageNotString: 'một giá trị lưu trữ trong bản ghi thực thi không phải chuỗi ký tự',
	TraceTxIndex: 'giao dịch {k}',
	TraceTxIndexHash: 'giao dịch {k} ({hash})',
	TraceTxNotTraced: 'node không tạo được bản ghi thực thi cho {tx}: {err}',
	TraceNotPrestateDiff: 'bản ghi thực thi của {tx} không phải prestate diff',
	TraceInconsistentAccount:
		'bản ghi thực thi không nhất quán: ở {tx}, tài khoản {key} có trạng thái ban đầu khác với trạng thái mà các giao dịch trước để lại',
	TraceInconsistentSlot:
		'bản ghi thực thi không nhất quán: ở {tx}, ô lưu trữ {slot} của địa chỉ {key} có giá trị ban đầu khác với giá trị mà các giao dịch trước để lại',
	TraceNodeDidNotTrace: 'node không tạo bản ghi thực thi cho khối ({why})',
	TraceNotList: 'bản ghi thực thi của khối không phải một danh sách',
	TraceIndexTooLarge: 'chỉ số quá lớn',
	TraceTooShort:
		'bản ghi thực thi của khối có {n} giao dịch, không có giao dịch nào ở chỉ số {index}',
	TraceOtherTxAtIndex:
		'bản ghi thực thi của khối có giao dịch {hash} ở chỉ số {index}, không phải giao dịch này',
	PosTxOnOtherChain: 'giao dịch {hash} nằm trên mạng {chain}, không phải mạng {asked}',
	PosTxUnread: 'không đọc được giao dịch {hash} trên mạng {chain}: {why}',
	PosTxBlockHashNot32: 'mã băm khối của giao dịch không có độ dài 32 byte',
	PosTxNotInBlockYet: 'giao dịch {hash} chưa vào khối',
	PosTxBlockUnread: 'không đọc được khối của giao dịch: {why}',
	PosTxBlockNotRead: 'khối của giao dịch không phải khối đã đọc',
	PosTxBlockNumberMismatch: 'số khối của giao dịch không khớp với khối chứa nó',
	PositionJustBefore:
		'ngay trước giao dịch {tx}, giao dịch thứ {nth} (chỉ số {index}) của khối {block}: trạng thái sau khối {parent}, đã áp dụng các giao dịch đứng trước trong khối',
	PositionJustBeforeOnChain:
		'ngay trước giao dịch {tx}, giao dịch thứ {nth} (chỉ số {index}) của khối {block} trên mạng {chain}: trạng thái sau khối {parent}, đã áp dụng các giao dịch đứng trước trong khối',
	PositionBlockStart:
		'trạng thái sau khối {parent}, không phải ngay trước giao dịch {tx} (giao dịch thứ {nth}, chỉ số {index}, của khối {block}): chưa tính {index} giao dịch đứng trước nó trong khối đó',
	PositionBlockStartOnChain:
		'trạng thái sau khối {parent} trên mạng {chain}, không phải ngay trước giao dịch {tx} (giao dịch thứ {nth}, chỉ số {index}, của khối {block}): chưa tính {index} giao dịch đứng trước nó trong khối đó',
	StateReadAtPosition:
		'{heading}; trạng thái của khối {block} (mã băm {hash}), theo dữ liệu mà {rpc} trả về (chưa kiểm chứng); mọi lần đọc đều cố định theo mã băm đó',
	StateReadAtBlock:
		'khối {block} (mã băm {hash}), theo dữ liệu mà {rpc} trả về (chưa kiểm chứng); mọi lần đọc đều cố định theo mã băm đó',
	EarlierApplied:
		'những gì {n} giao dịch đứng trước đã thay đổi ({accounts} tài khoản, {slots} ô lưu trữ), áp lên trạng thái đó: lấy từ bản ghi thực thi của chính node cho khối {block} (debug_traceBlockByHash, prestateTracer), trạng thái khởi đầu của mỗi giao dịch được đối chiếu với những gì các giao dịch trước để lại; không chạy tại đây',
	RoundsPlain: 'sau {n} vòng đọc ({reads} mục trạng thái)',
	RoundsListed:
		'sau {n} vòng đọc ({reads} mục trạng thái, trong đó {listed} mục được đọc trước vì access list của các lệnh gọi có nêu chúng; để lấy access list, các lệnh gọi chỉ được gửi đến {by}, không bao giờ gửi đến RPC công khai)',
	RoundsHinted:
		'sau {n} vòng đọc ({reads} mục trạng thái, {hinted} mục được đọc trước vì yêu cầu có nêu chúng)',
	RoundsListedHinted:
		'sau {n} vòng đọc ({reads} mục trạng thái, trong đó {listed} mục được đọc trước vì access list của các lệnh gọi có nêu chúng, {hinted} mục được đọc trước vì yêu cầu có nêu chúng; để lấy access list, các lệnh gọi chỉ được gửi đến {by}, không bao giờ gửi đến RPC công khai)',
	YourRpcOrElumes: 'RPC của bạn hoặc RPC của Elume',
	RunInBlock: 'khối {run}, trên trạng thái sau khối {state} ({time}), {rounds}',
	RunInBlockHeader:
		'khối {run}, với header riêng (thời gian, giới hạn gas, người nhận phí), trên {state}, {rounds}',
	TimeSameSecond: 'thời gian của khối được giả định trùng giây với khối đó',
	TimeSecondsAfter: 'thời gian của khối được giả định muộn hơn khối đó {n} giây',
	StateEarlierApplied: 'trạng thái đã áp dụng các giao dịch đứng trước trong khối',
	StateEarlierNotApplied:
		'trạng thái sau khối {block}, chưa áp dụng các giao dịch đứng trước trong khối',
	AnRpc: 'một RPC',
	ChainNotRead: '{reason^}. Elume không hiển thị gì, thay vì đưa ra một câu trả lời thiếu.',
	InconclusiveNoEffects:
		'{reason^}. Elume không thể cho thấy lần chạy thành công hay thất bại, nên không hiển thị tác động nào.',
	InconclusiveUserOpCallFails:
		'lệnh gọi của tài khoản thất bại trong cách chạy gần đúng này, nhưng bước kiểm tra hợp lệ (validateUserOp) chưa được chạy, mà một tài khoản có thể phụ thuộc vào trạng thái do bước đó đặt: với các thao tác mẫu trên mainnet, những tài khoản như vậy thất bại tại đây dù thao tác thật của chúng thành công',
	InconclusiveFactoryCallFails:
		'lệnh gọi factory thất bại trong cách chạy gần đúng này (một EntryPoint thật sẽ từ chối thao tác, AA13), nhưng lệnh gọi này chạy không kèm giới hạn gas xác minh của thao tác và trước mọi bước kiểm tra hợp lệ, nên điều này không cho thấy thao tác thất bại',
	FactoryReturnedNoAddress:
		'factory không trả về địa chỉ nào, trong khi EntryPoint chờ địa chỉ người gửi {sender} (AA13 hoặc AA14 trên chuỗi, nếu factory hoạt động giống vậy ở đó)',
	FactoryReturnedOther:
		'factory trả về {returned}, không phải địa chỉ người gửi {sender}: một EntryPoint thật từ chối điều đó (AA14), nếu factory hoạt động giống vậy ở đó',
	FactoryCreatedNone:
		'trong lần chạy này, factory không tạo tài khoản nào tại địa chỉ người gửi {sender}: có thể tài khoản đã có sẵn từ trước (khi đó một EntryPoint thật từ chối thao tác, AA10), hoặc factory triển khai tài khoản theo cách khác',
	FactoryCreatedNoCode:
		'factory tạo tài khoản người gửi {sender} mà không có mã: một EntryPoint thật từ chối điều đó (AA15)',
	NonceNotCurrent:
		'nonce {n} của yêu cầu không phải nonce hiện tại của người gửi (theo RPC báo): giao dịch chỉ chạy được sau các giao dịch khác của người gửi, hoặc không bao giờ chạy được nếu nonce {n} đã được dùng, nên lần chạy này không diễn ra trên trạng thái mà giao dịch sẽ gặp',
	AtSenderCurrentNonce: '{address} (tại nonce hiện tại của người gửi)',
	CallDoesNotSucceed: 'Lệnh gọi {n} không thành công (xem phần dữ kiện).',
	RequestDoesNotSucceed: 'Yêu cầu không thành công (xem phần dữ kiện).',
	BatchAtomicRevertsWhole:
		'loạt lệnh gọi chạy cùng nhau (atomic), nên thất bại toàn bộ: không lệnh gọi nào có hiệu lực',
	BatchTakenAsAtomic:
		'được coi là chạy cùng nhau (atomic) vì yêu cầu không nói rõ, nên Elume không hiển thị lệnh gọi nào là có hiệu lực',
	BatchAtomicityNotStatedRun:
		'Yêu cầu không nói loạt lệnh gọi có bắt buộc chạy theo kiểu atomic (hoặc tất cả cùng có hiệu lực, hoặc không lệnh gọi nào có hiệu lực) hay không. Nếu không chạy theo kiểu atomic, các lệnh gọi trước lệnh gọi thất bại sẽ có hiệu lực, và các lệnh gọi sau đó vẫn có thể được gửi.',
	BatchNotAtomicCallsAfter:
		'Loạt lệnh gọi không chạy theo kiểu atomic: các lệnh gọi trước lệnh gọi {n} có hiệu lực (đã hiển thị), còn ví có gửi các lệnh gọi sau đó hay không là do ví quyết định; Elume không mô phỏng các lệnh gọi đó.',
	SafeExecutionRevertsWhole:
		'lần thực thi của Safe thất bại toàn bộ (safeTxGas và gasPrice bằng 0, theo quy tắc của Safe 1.3.0 và 1.4.1: GS013; Safe cũ hơn có thể khác): không có gì xảy ra, và nonce vẫn chưa được dùng',
	SafeMarksFailed:
		'Safe đánh dấu giao dịch là thất bại (ExecutionFailure): tác động của lệnh gọi được hoàn tác, nhưng nonce đã được dùng và khoản hoàn phí gas nếu có vẫn được trả',
	SimulationCannotPromise:
		'Trạng thái chuỗi có thể thay đổi trước khi yêu cầu được đưa vào khối (số dư, giá, hạn mức chi tiêu, các giao dịch khác chạy trước), nên kết quả có thể khác, kể cả khi mọi con số ở trên đều đúng với trạng thái đã dùng để chạy.',
	EventsAreTokensOwn:
		'Sự kiện token là những gì hợp đồng token chọn phát ra, và balanceOf, symbol(), decimals() cũng là mã của chính hợp đồng đó: một hợp đồng có thể phát ra hoặc trả lời bất cứ điều gì. Thay đổi về coin gốc lấy từ chính trạng thái được mô phỏng.',
	BalancesUnchanged:
		'không đổi với {account}: trong lần chạy này, cả số dư coin gốc lẫn mọi số dư token đã đọc (mỗi token mà một sự kiện trong lần chạy nêu tên) đều không thay đổi',
	EventsDifferByRounding:
		'Token {token}: các sự kiện báo {reported} cho {holder}, còn balanceOf thay đổi {read} (chênh {diff}, tức {units} đơn vị gốc): do làm tròn ở một token lưu số dư dưới dạng phần chia (shares).',
	EventsDisagreeWithBalance:
		'Token {token}: các sự kiện báo {reported} cho {holder}, còn balanceOf thay đổi {read}. Token thu phí khi chuyển và token rebase có hiện tượng này; một hợp đồng phát ra sự kiện về việc nó không làm cũng vậy. Các thay đổi hiển thị ở đây lấy theo balanceOf.',
	BalanceOfUnanswered:
		'balanceOf của token {token} cho {holder} không trả về đúng một word, nên không thể đối chiếu sự kiện với trạng thái; với token này chỉ hiển thị các sự kiện.',
	KnownByAllowanceRead: 'đọc allowance() sau các lệnh gọi',
	KnownByApprovalEventOnly: 'chỉ có sự kiện Approval: allowance() không trả về kết quả',
	KnownByOperatorRead: 'đọc isApprovedForAll() sau các lệnh gọi',
	KnownByOperatorEventOnly: 'chỉ có sự kiện ApprovalForAll',
	KnownByPermit2Read: 'đọc allowance() của Permit2 sau các lệnh gọi',
	KnownByPermit2EventOnly:
		'chỉ có sự kiện của Permit2: allowance() của Permit2 không trả về kết quả',
	MaySpend:
		'Sau đó, địa chỉ {spender} có thể chi tiêu {token} của {whose|AccountYours:bạn|AccountTheSenders:người gửi|other:ví Safe}, {unlimited|true:{largest|true:không giới hạn số lượng (giá trị uint{bits} lớn nhất)|false:trên thực tế là không giới hạn số lượng (tối đa {amount}: từ 2^128 đơn vị gốc trở lên)}|false:tối đa {amount}}, vào bất cứ lúc nào, cho đến khi {whose|AccountYours:bạn|AccountTheSenders:người gửi|other:Safe} thu hồi quyền (căn cứ: {known}).',
	BecomesOperator:
		'Địa chỉ {operator} trở thành bên điều hành đối với mọi token {whose|AccountYours:bạn|AccountTheSenders:người gửi|other:ví Safe} nắm giữ trong bộ sưu tập {token}, cả hiện tại lẫn về sau (căn cứ: {known}).',
	MayMoveThroughPermit2:
		'Sau đó, địa chỉ {spender} có thể chuyển {token} của {whose|AccountYours:bạn|AccountTheSenders:người gửi|other:ví Safe} qua Permit2, {unlimited|true:{largest|true:không giới hạn số lượng (giá trị uint{bits} lớn nhất)|false:trên thực tế là không giới hạn số lượng (tối đa {amount}: từ 2^128 đơn vị gốc trở lên)}|false:tối đa {amount}}, {until|TimeNeverLargest:thời hạn: {until}, nên dùng được cho đến khi|other:dùng được đến {until}, hoặc cho đến khi} {whose|AccountYours:bạn|AccountTheSenders:người gửi|other:Safe} thu hồi quyền (căn cứ: {known}). Permit2 chỉ chuyển được một token khi {whose|AccountYours:bạn|AccountTheSenders:người gửi|other:Safe} đã cấp quyền cho Permit2 trên token đó.',
	MayTransferNft:
		'Địa chỉ {approved} có thể chuyển token #{id} của bộ sưu tập {token} (theo sự kiện Approval).',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: 'không giới hạn (giá trị uint256 lớn nhất)',
	MoveUnlimitedUint160: 'không giới hạn (giá trị uint160 lớn nhất)',
	MoveUnlimitedInEffect: '{amount}: trên thực tế là không giới hạn (từ 2^128 đơn vị gốc trở lên)',
	MoveNftToken: 'token #{id}',
	MoveMultiOf: '{n} token #{id}',
	MovePermit2Until: '{amount}{until|TimeNeverLargest:; thời hạn: {until}|other:, hết hạn: {until}}',
	MoveAllGranted: 'mọi token: đã cấp quyền',
	MoveAllRevoked: 'mọi token: đã thu hồi quyền',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: 'token tại địa chỉ {token}',
	MoveAssetNftOf: 'NFT tại địa chỉ {token}',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: 'sự kiện {event} do {emitter} phát ra',
	RowControlEventBefore: 'sự kiện {event} do {emitter} phát ra, trước: {before}',
	RowControlEventAfter: 'sự kiện {event} do {emitter} phát ra, sau: {after}',
	RowControlEventBeforeAfter: 'sự kiện {event} do {emitter} phát ra, trước: {before}, sau: {after}',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: 'trạng thái của khối {block} ({hash}) theo dữ liệu mà {rpc} trả về',
	StateOfBlockAsReturned: 'trạng thái của khối {block} ({hash}) theo dữ liệu mà {rpc} trả về',
	StateJustBeforeFirst:
		'trạng thái ngay trước giao dịch {tx}, giao dịch đầu tiên trong khối {block}: {base}',
	StateJustBeforeApplied:
		'trạng thái ngay trước giao dịch {tx} trong khối {block}: {base}, cộng thêm những gì {n} giao dịch đứng trước đã thay đổi, lấy từ bản ghi thực thi của khối do node cung cấp',
	StateAtBlockStart:
		'trạng thái đầu khối {block}, không phải ngay trước giao dịch {tx}: {base}, chưa tính {n} giao dịch đứng trước nó',
	SafeHashDiffers:
		'Safe tính ra {computed} cho giao dịch này; nội dung đã ký là {signed}. Chữ ký trên nội dung đó không cho phép thực hiện giao dịch này trên Safe này (domain, chuỗi hoặc phiên bản khác nhau).',
	SafeNonceUsed:
		'Safe đang ở nonce {nonce}; nonce {tx_nonce} của giao dịch này đã được dùng, nên giao dịch không bao giờ thực thi được.',
	SafeTooFewOwners: 'Safe cần {threshold} xác nhận và có {owners} chủ sở hữu.',
	OwnersThreshold: 'cần {threshold} trong số {owners} chủ sở hữu xác nhận: {list}',
	OwnersThresholdVersion:
		'cần {threshold} trong số {owners} chủ sở hữu xác nhận (Safe {version}): {list}',
	ExecutorIsOwner:
		'địa chỉ {executor}, người ký, đứng thay cho bất kỳ ai thực thi giao dịch; địa chỉ này là chủ sở hữu, nên việc gửi giao dịch được tính là xác nhận của chính nó',
	ExecutorNotOwner:
		'địa chỉ {executor}, người ký, đứng thay cho bất kỳ ai thực thi giao dịch; địa chỉ này không phải chủ sở hữu của Safe này',
	SignerNotAnOwner:
		'Địa chỉ {executor} không có trong danh sách chủ sở hữu của Safe, nên chữ ký của địa chỉ này không được tính vào ngưỡng. Thay vào đó, lần chạy bên dưới giả định có {n} chủ sở hữu xác nhận.',
	NoOtherApprovalNeeded:
		'không cần xác nhận nào khác: ngưỡng chữ ký là 1 và người ký là chủ sở hữu',
	ApprovalsAssumed:
		'Lần chạy giả định {owners} xác nhận đúng giao dịch này (mã băm của giao dịch, tức digest để ký): xác nhận được ghi vào approvedHashes của Safe cho giao dịch này, ngoài ra không thay đổi gì khác của Safe (Safe nào xóa xác nhận khi dùng thì ở đây cũng xóa; những lần ghi đó không hiển thị là thay đổi). Không đủ xác nhận thì Safe hoàn toàn không thực thi giao dịch. Việc chủ sở hữu nào xác nhận không làm thay đổi những gì giao dịch làm, trừ khi có guard kiểm tra người xác nhận là ai.',
	SafeNonceNext: '{nonce}, nonce tiếp theo của Safe: có thể thực thi ngay',
	EarlierSafeTxsAssumed:
		'Safe đang ở nonce {nonce}; nonce của giao dịch này lớn hơn nonce đó {n} đơn vị, nên {n} giao dịch xếp hàng trước nó phải được thực thi trước. Lần chạy đặt nonce của Safe bằng nonce của giao dịch này và không giả định gì thêm: Elume không mô phỏng những gì các giao dịch đó thay đổi.',
	GuardNoneByVersion: 'không có: phiên bản Safe này không có guard',
	GuardRuns:
		'{guard}: các bước kiểm tra của guard trước và sau lệnh gọi đều chạy trong mô phỏng này',
	GuardNoneSet: 'chưa đặt',
	GuardNotRead:
		'chưa đọc (getStorageAt không trả về kết quả); nếu có guard, guard vẫn chạy trong mô phỏng này',
	SafeExecutesCallFails:
		'Safe đánh dấu giao dịch là thất bại (ExecutionFailure): tác động của lệnh gọi được hoàn tác, nhưng nonce đã được dùng và khoản hoàn phí gas nếu có vẫn được trả (hiển thị bên dưới).',
	SafeRevertMeaning: '{revert}: {meaning}',
	SafeRevertNotOwnError:
		'{revert} (không phải lỗi riêng của Safe: có thể guard hoặc chính lệnh gọi đã từ chối giao dịch)',
	SafeWouldNotExecute:
		'execTransaction thất bại ({why}). Không có gì xảy ra, nonce vẫn chưa được dùng; không hiển thị tác động nào.',
	SafeExecutionFailsHere:
		'execTransaction thất bại ({why}) theo cách chạy tại đây: người ký thực thi, không gửi kèm ETH (execTransaction là hàm payable, và ETH mà bên thực thi gửi kèm được chuyển vào Safe để dùng cho lệnh gọi), trên trạng thái này. Một bên thực thi khác, việc gửi kèm ETH, thêm gas hoặc một trạng thái muộn hơn có thể khiến giao dịch thành công; Elume không hiển thị điều gì như thể đã xảy ra.',
	SafeRefusedNothingSimulated: '{why} Elume không mô phỏng gì, và không hiển thị tác động nào.',
	NothingSimulated: ' Elume không mô phỏng gì, và không hiển thị tác động nào.',
	RevocationAssumed:
		'Yêu cầu không kèm bản ủy quyền (authorization) nào đã ký, nên lần chạy giả định người gửi ký một bản ủy quyền như vậy, cho chuỗi này, với nonce tiếp theo của tài khoản: một bản ủy quyền đến địa chỉ 0 xóa ủy quyền tài khoản, và từ đó tài khoản không chạy mã nào. Nếu nonce hoặc chuỗi sai, ủy quyền của tài khoản vẫn giữ nguyên.',
	SafeRefundAtZeroGasPrice:
		'Giao dịch này đặt giá gas, nên Safe trả một khoản hoàn phí gas, và mã của Safe cho việc đó chạy tại đây. Nhưng GASPRICE đọc ra 0 trong mô phỏng này: khoản hoàn bằng ETH (trả theo mức thấp hơn giữa giá gas đã ký và giá gas của giao dịch) ở đây không trả gì và hiển thị thấp hơn thực tế; khoản hoàn bằng gas token được trả như trên chuỗi.',
	DelegatecallEmulated:
		'Elume chạy mã của địa chỉ đích với tư cách Safe (địa chỉ, bộ nhớ lưu trữ và số dư của Safe): khi gọi Safe, Elume tạm thay mã của chính Safe bằng mã đó, chỉ cho lệnh gọi này. Những điểm khác với lần thực thi thật: bên gọi mà mã thấy là người ký, đứng thay cho bất kỳ ai thực thi giao dịch; mã của chính Safe, khi đọc từ bên trong lệnh gọi (EXTCODESIZE, EXTCODECOPY trên địa chỉ của chính Safe), ở đây là mã của địa chỉ đích, còn trên chuỗi là mã của proxy Safe; và các bước kiểm tra, guard và khoản hoàn phí của Safe quanh lệnh gọi đều không chạy.',
	SafeRefundNotSimulated:
		'Giao dịch này đặt giá gas, nên khi thực thi, Safe còn trả một khoản hoàn phí gas (mức tối thiểu và bên nhận nằm ở phần chữ ký phía trên); khoản thanh toán đó không nằm trong các thay đổi hiển thị ở đây.',
	AccountDeploymentApproximated:
		'Lần chạy gọi factory với dữ liệu của nó từ địa chỉ {caller}, coi địa chỉ này là SenderCreator của EntryPoint (hợp đồng đầu tiên EntryPoint tạo ra; đã kiểm tra trên Ethereum mainnet với các EntryPoint chuẩn, chưa kiểm tra trên mạng khác), nên tx.origin là hợp đồng đó và không áp dụng giới hạn gas xác minh. Kết quả được đối chiếu với các bước kiểm tra của chính EntryPoint (tài khoản người gửi phải chưa có trên chuỗi, và factory phải tạo ra người gửi và trả về địa chỉ của nó); lần chạy nào vi phạm một bước trong số đó thì chưa xác định được kết quả, không phải là thất bại.',
	AccountDeploymentApproximatedUnnamed:
		'Lần chạy gọi factory với dữ liệu của nó từ một hợp đồng, coi hợp đồng này là SenderCreator của EntryPoint (hợp đồng đầu tiên EntryPoint tạo ra; đã kiểm tra trên Ethereum mainnet với các EntryPoint chuẩn, chưa kiểm tra trên mạng khác), nên tx.origin là hợp đồng đó và không áp dụng giới hạn gas xác minh. Kết quả được đối chiếu với các bước kiểm tra của chính EntryPoint (tài khoản người gửi phải chưa có trên chuỗi, và factory phải tạo ra người gửi và trả về địa chỉ của nó); lần chạy nào vi phạm một bước trong số đó thì chưa xác định được kết quả, không phải là thất bại.',
	ExecuteUserOpCalled:
		'callData bắt đầu bằng executeUserOp, nên tài khoản được gọi với toàn bộ thao tác và mã băm của thao tác, tính tại đây giống như EntryPoint tính; trường chữ ký là của yêu cầu (rỗng nếu thao tác chưa được ký).',
	ValidationNotRun:
		'Lần chạy này bỏ qua hàm validateUserOp của tài khoản (chữ ký, nonce), khoản trả trước (prefund) cho EntryPoint và cả paymaster nếu có: khoản trả trước là một thay đổi số dư không hiển thị, và một thao tác không qua được bước kiểm tra hợp lệ thì EntryPoint hoàn toàn không thực thi.',
	BalancesTruncated:
		'Số địa chỉ có số dư token thay đổi vượt quá {n} lần đọc balanceOf mà một lần mô phỏng thực hiện; các địa chỉ còn lại chỉ hiển thị theo sự kiện.',
	AddressPublishedOf: '{address} (địa chỉ đã công bố của {name})',
	OwnersAdded: 'thêm {owners}',
	OwnersRemoved: 'gỡ {owners}',
	OwnersCountChanges: 'số chủ sở hữu đổi từ {from} thành {to}',
	ThresholdChanges: 'ngưỡng chữ ký đổi từ {from} thành {to}',
	ModulesEnabled:
		'bật {modules}: một module có thể thực hiện bất kỳ giao dịch nào từ Safe mà không cần chủ sở hữu xác nhận',
	ModulesDisabled: 'tắt {modules}',
	ModulesDuringRun:
		'bật {modules} rồi tắt lại trước khi kết thúc (sự kiện EnabledModule và DisabledModule của Safe): trong lúc giao dịch này chạy, {n|=1:module này|other:các module này} có thể hành động thay cho Safe mà không cần chủ sở hữu xác nhận; sau đó thì không',
	GuardChanges:
		'từ {from} thành {to}: guard kiểm tra mọi giao dịch mà các chủ sở hữu thực thi, trước và sau khi chạy, và có thể từ chối giao dịch',
	FallbackHandlerChanges:
		'từ {from} thành {to}: hợp đồng tiếp nhận những lệnh gọi mà Safe không tự xử lý (trong đó có kiểm tra chữ ký EIP-1271)',
	SingletonAtPublished: '{address} ({name}, tại địa chỉ đã công bố)',
	SafeImplementationToSingleton:
		'từ {from} thành {to}: theo mã băm, mã ở đó là của {name}. Từ đó, Safe chạy phiên bản mã Safe này; chủ sở hữu, ngưỡng chữ ký và module vẫn giữ nguyên như bộ nhớ lưu trữ của Safe đang ghi.',
	SafeImplementationChanges:
		'Ô lưu trữ 0 (slot 0), nơi proxy Safe lưu implementation, đổi từ {from} thành {to}: từ đó Safe chạy mã của địa chỉ này, và mã đó quyết định ai kiểm soát Safe và Safe nắm giữ gì. {what}',
	NewCodeNotSingleton:
		'Mã ở đó là của {name}, không phải một singleton Safe: từ đó Safe không còn hoạt động như một Safe.',
	NewCodeNone:
		'Địa chỉ đó không có mã: từ đó Safe không chạy mã nào, và các lệnh gọi đến Safe không làm gì cả.',
	NewCodeUnknown:
		'Mã ở đó ({bytes} byte) không trùng với singleton nào Safe đã công bố (safe-deployments, theo mã băm của mã).',
	NewCodeUnread: 'Không đọc được mã ở đó ({why}).',
	NewCodeNotRead: 'Chưa đọc mã ở đó.',
	SafeStateUnread:
		'Không đọc được trạng thái của Safe, nên Elume không chạy execTransaction của chính Safe: {reason}. Thay vào đó, Elume giả lập lệnh gọi (xem bên dưới): các bước kiểm tra của Safe không nằm trong đó.',
	NotRunAsSafe:
		'Elume không chạy địa chỉ {account} như một Safe vì địa chỉ này {check|SafeCheckOwners:không trả về danh sách chủ sở hữu như một Safe (getOwners)|SafeCheckThreshold:không trả về ngưỡng chữ ký như một Safe (getThreshold)|SafeCheckNonce:không trả về nonce như một Safe (nonce)|SafeCheckHash:không tính mã băm giao dịch như một Safe (getTransactionHash)}. Thay vào đó, Elume giả lập lệnh gọi (xem bên dưới).',
	AccountNotASafe:
		'Địa chỉ {account} {check|SafeCheckOwners:không trả về danh sách chủ sở hữu như một Safe (getOwners)|SafeCheckThreshold:không trả về ngưỡng chữ ký như một Safe (getThreshold)|SafeCheckNonce:không trả về nonce như một Safe (nonce)|SafeCheckHash:không tính mã băm giao dịch như một Safe (getTransactionHash)}. Một giao dịch Safe được ký cho địa chỉ này chỉ thực thi được nếu đó là một Safe, hoặc hoạt động giống Safe: các tác động bên dưới đến từ một lệnh gọi được giả lập như thể do một Safe thực hiện, chứ chưa cho thấy chúng thực sự xảy ra.',
	SimulationIncomplete: '{reason^}. Elume không hiển thị gì, thay vì đưa ra một kết quả thiếu.',
	EarlierNotApplied:
		'chưa áp dụng: trạng thái này thiếu {n} giao dịch đứng trước trong khối {block} ({reason}); những gì các giao dịch đó thay đổi, lần chạy này không thấy',
	HandleOpsRunIncomplete: 'lần chạy chưa hoàn tất ({why})',
	HandleOpsNoUserOperationEvent: 'handleOps không phát ra UserOperationEvent cho thao tác này',
	EntryPointRefuses: 'EntryPoint từ chối thao tác: {reason}',
	EntryPointRefusesWithRevert: 'EntryPoint từ chối thao tác: {reason} ({inner})',
	EntryPointRefusesBundlerNotAllowed:
		'EntryPoint từ chối thao tác: {reason} (BundlerNotAllowed: paymaster chỉ nhận thao tác từ những bundler nó cho phép, và bundler dùng thay tại đây không nằm trong số đó)',
	HandleOpsReverts: 'handleOps thất bại ({reason})',
	HandleOpsDidNotComplete: 'handleOps chưa hoàn tất ({outcome})',
	HandleOpsDidNotRun: 'handleOps không chạy',
	RevertDecodedChannel:
		'thất bại: lỗi tùy chỉnh {signature} ({selector}, theo ABI của hợp đồng {contract} do một kênh cung cấp mã nguồn đưa ra)',
	RevertDecodedChannelArgs:
		'thất bại: lỗi tùy chỉnh {signature} ({selector}, theo ABI của hợp đồng {contract} do một kênh cung cấp mã nguồn đưa ra): {args}',
	RevertDecodedReproduced:
		'thất bại: lỗi tùy chỉnh {signature} ({selector}, theo ABI của mã nguồn hợp đồng {contract}, đã biên dịch lại tại đây)',
	RevertDecodedReproducedArgs:
		'thất bại: lỗi tùy chỉnh {signature} ({selector}, theo ABI của mã nguồn hợp đồng {contract}, đã biên dịch lại tại đây): {args}',
	DecodedCustomError:
		'{signature}: một lỗi tùy chỉnh của hợp đồng {contract}, theo ABI của hợp đồng',
	DecodedCustomErrorArgs:
		'{signature} ({args}): một lỗi tùy chỉnh của hợp đồng {contract}, theo ABI của hợp đồng',
	RevertedIn: '{address}, ở độ sâu lệnh gọi {depth} (1: chính hợp đồng được gọi)',
	RevertedInRunning:
		'{address} đang chạy mã của {code}, ở độ sâu lệnh gọi {depth} (1: chính hợp đồng được gọi)',
	RevertNoReason: 'không nêu lý do',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code}): {what}',
	RevertKnownCustom: 'lỗi tùy chỉnh {error} ({selector}, của {whose}), {bytes} byte',
	RevertCustom: 'lỗi tùy chỉnh {selector} ({bytes} byte)',
	RevertNotAnError: '{bytes} byte không phải là một lỗi',
	CreatedNoCode: 'đã tạo, không có mã',
	CreatedWithCode: 'đã tạo: {bytes} byte mã',
	CreatedThenDestroyed:
		'đã hủy: được tạo rồi bị chính lệnh SELFDESTRUCT của nó xóa trong cùng giao dịch',
	CreatedThenUndone: 'đã hoàn tác: được tạo rồi bị hoàn tác vì một bên gọi thất bại (revert)',
	NotCreatedReverts: 'không được tạo: init code thất bại',
	NotCreatedHalts: 'không được tạo: init code dừng lại ({reason})',
	NotCreatedCollision: 'không được tạo: địa chỉ đã có mã hoặc nonce (trùng địa chỉ)',
	NotCreatedNeverRuns: 'không được tạo: init code không bao giờ chạy ({reason})',
	NotEveryCreationListed: 'Các lệnh gọi thử tạo {n} hợp đồng; chỉ liệt kê {max} hợp đồng đầu tiên.',
	AccountCreatedWithImplementation:
		'tài khoản được tạo trong lần chạy này, ô implementation EIP-1967 được đặt thành {implementation} (từ trống: đây là lần khởi tạo đầu tiên, không phải thay đổi quyền kiểm soát)',
	AccountImplementationChanges:
		'Ô implementation EIP-1967 của tài khoản đổi từ {from} thành {to}: từ đó tài khoản chạy mã của địa chỉ này, và mã đó quyết định ai kiểm soát tài khoản và tài khoản nắm giữ gì.',
	ModuleBecomesValidator:
		'Module {module} trở thành validator (ERC-7579): module này có thể cho phép các thao tác thay cho tài khoản, như khóa của chủ sở hữu.',
	ModuleBecomesExecutor:
		'Module {module} trở thành executor (ERC-7579): module này có thể khiến tài khoản gọi bất cứ thứ gì, không cần chủ sở hữu.',
	ModuleInstalledFallback:
		'{module}, một fallback handler (ERC-7579): tiếp nhận các lệnh gọi mà tài khoản không tự xử lý',
	ModuleInstalledHook:
		'{module}, một hook (ERC-7579): chạy trước và sau các lệnh gọi của tài khoản, và có thể từ chối chúng',
	ModuleInstalledOther:
		'{module}, một module (ERC-7579): việc nó được phép làm tùy theo loại của nó, mà loại này không nằm trong các loại ERC-7579 định nghĩa',
	ModuleRemovedValidator: '{module}, một validator (ERC-7579)',
	ModuleRemovedExecutor: '{module}, một executor (ERC-7579)',
	ModuleRemovedFallback: '{module}, một fallback handler (ERC-7579)',
	ModuleRemovedHook: '{module}, một hook (ERC-7579)',
	ModuleRemovedOther: '{module}, một module (ERC-7579)',
	AccountOwnerChanges:
		'Tài khoản báo chủ sở hữu của nó đổi từ {from} thành {to} (OwnershipTransferred): chủ sở hữu mới kiểm soát tài khoản.',
	AuthorizationAppliedCleared:
		'đã áp dụng: ủy quyền tài khoản của địa chỉ {who} được xóa (nonce và mã của tài khoản tại khối đó cho phép điều này)',
	AuthorizationApplied:
		'đã áp dụng: từ đó địa chỉ {who} chạy mã của địa chỉ {to} (nonce và mã của tài khoản tại khối đó cho phép điều này)',
	AuthorizationNonceSender:
		'nonce của bản ủy quyền là {nonce}, còn địa chỉ {who} (người gửi) có nonce {n} tại khối đó, tăng lên {next} do chính giao dịch của nó trước khi các bản ủy quyền được áp dụng, nên chỉ nonce {next} được chấp nhận',
	AuthorizationNonceOther:
		'nonce của bản ủy quyền là {nonce}, còn địa chỉ {who} có nonce {n} tại khối đó',
	AuthorizationNonceUnread:
		'nonce của bản ủy quyền ({nonce}) không phải nonce của địa chỉ {who} tại khối đó, hoặc địa chỉ {who} có mã khác với mã ủy quyền (lần chạy không cho thấy ủy quyền nào được áp dụng; Elume không đọc nonce của tài khoản đó)',
	AuthorizationSkipped:
		'Bản ủy quyền cho địa chỉ {to}, do địa chỉ {who} ký, bị giao thức bỏ qua trong lần chạy này: {why}. Bản này không ủy quyền tài khoản, và lần chạy cho thấy đúng như vậy.',
	StorageSafeSingleton:
		'implementation của proxy Safe (masterCopy), biến lưu trữ đầu tiên trong mã nguồn đã công bố',
	StorageSafeNonce: 'nonce của Safe (Safe từ 1.1.1 đến 1.4.1 lưu nó ở ô lưu trữ 5)'
} satisfies Partial<Record<MsgKey, Template>>;
