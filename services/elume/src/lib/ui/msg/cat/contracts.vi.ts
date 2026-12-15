/**
 * Thông điệp của lõi, phần hợp đồng: RPC, mã trên chuỗi, biên dịch cục bộ, proxy, kênh mã nguồn,
 * selector. Gộp vào `VI` (`../vi.ts`). Tệp này chỉ người viết bản tiếng Việt sửa (docs/locales.md).
 *
 * “Not proven” của RPC là “chưa kiểm chứng”; một kênh (Sourcify, Blockscout) “cung cấp” mã nguồn.
 */
import type { MsgKey, Template } from '../types.ts';

export const VI_CONTRACTS = {
	ValueNone: 'không có',
	ValueUnknown: 'chưa biết',
	ItemList: '{items}',
	RpcNameUser: 'RPC của bạn ({host})',
	RpcNamePrivate: 'dịch vụ RPC của Elume',
	RpcNamePublic: 'RPC công khai ({host})',
	RpcAttemptError: '{rpc}: lỗi {code}: {message}',
	RpcAttemptFailed: '{rpc}: {reason}',
	RpcNoneKnownForChain: 'chưa biết RPC nào cho mạng có chain ID {chain}: hãy thêm một RPC',
	LatestBlockReadDropped: 'lần đọc khối mới nhất đã bị bỏ dở',
	NoRpcAnswered: 'không RPC nào trả lời',
	RpcAnswerUnreadable: '{error}',
	PinTxNotInBlock: 'giao dịch chưa nằm trong khối nào',
	PinTxInGenesis: 'giao dịch nằm trong khối genesis',
	PinNoBlock: 'node không trả về khối nào',
	RpcSaid: '{rpc}: {what}',
	GetCodeNotString: 'eth_getCode không trả về một chuỗi ký tự',
	RpcAttempts: '{attempts}',
	HttpStatus: 'HTTP {status}',
	TransportSaid: '{reason}',
	BytecodeRead: '{bytes} byte, theo {rpc} trả về (chưa kiểm chứng)',
	BytecodeNone: 'không có, theo {rpc} trả về (chưa kiểm chứng)',
	DelegationRunsCodeOf:
		'tài khoản chạy mã của hợp đồng {delegate}: {bytes} byte, theo {rpc} trả về (chưa kiểm chứng)',
	CheckedThroughDelegate:
		'Mã nguồn và ABI bên dưới là của bên được ủy quyền. Tài khoản có thể đổi ủy quyền về sau; phần này mô tả theo trạng thái hiện tại.',
	CodeNotReadByAnyRpc:
		'Không RPC nào trả về mã ({attempts}), nên không có gì để đối chiếu. Hãy thêm một RPC cho mạng này để kiểm tra.',
	LocalCompileExact:
		'solc {version} trong trình duyệt đã biên dịch ra đúng mã trên chuỗi: khớp hoàn toàn, kể cả metadata',
	LocalCompilePartial:
		'solc {version} trong trình duyệt đã biên dịch ra mã trên chuỗi: khớp, trừ phần metadata',
	FilledLibraryAddresses: 'địa chỉ thư viện {addresses}',
	FilledImmutables: '{n} giá trị immutable',
	FilledMetadataSections:
		'{n} phần metadata, được định vị bằng lần biên dịch thứ hai (mã có nhúng hợp đồng khác)',
	PartialMatchSourcesMayDiffer:
		'Mã giống nhau, nhưng mã nguồn có thể khác bản đã triển khai ở những phần không làm thay đổi mã: chú thích, tên gọi, cách sắp xếp tệp.',
	SourcesDoNotReproduce:
		'Kênh {channel} cho biết mã nguồn này đã được xác minh, nhưng solc {version} trong trình duyệt biên dịch ra mã khác ({reason}). ABI của nó chỉ là một tuyên bố.',
	SourcesDoNotReproduceNoChannel:
		'Kênh cung cấp mã nguồn cho biết mã nguồn này đã được xác minh, nhưng solc {version} trong trình duyệt biên dịch ra mã khác ({reason}). ABI của nó chỉ là một tuyên bố.',
	SourcesNotCompiled:
		'Không biên dịch được mã nguồn tại đây: {reason}. ABI do kênh {channel} cung cấp chỉ là một tuyên bố.',
	SourcesNotCompiledNoChannel:
		'Không biên dịch được mã nguồn tại đây: {reason}. ABI do kênh cung cấp chỉ là một tuyên bố.',
	NotCompiledTakenOnWord:
		'Chưa biên dịch lại tại đây ({reason}): Elume dựa theo lời của kênh {channel} về kết quả xác minh ({claim}) và về ABI.',
	AbiFromLocalCompile: 'từ lần biên dịch cục bộ ({n} hàm)',
	AbiAsChannelServes: 'như {channel} cung cấp, chưa biên dịch lại tại đây ({n} hàm)',
	AbiAsTheChannelServes: 'như kênh cung cấp, chưa biên dịch lại tại đây ({n} hàm)',
	CompileUnavailable: 'solc không chạy được trong trình duyệt: {reason}',
	CompileSecondFailed:
		'lần biên dịch thứ hai, dùng để định vị metadata nhúng, đã thất bại: {reason}',
	CompileNoSources: 'đầu vào standard JSON không có mã nguồn',
	CompileInputNotObject: 'đầu vào standard JSON không phải một đối tượng',
	CompileSettingsNotObject: 'phần settings của standard JSON không phải một đối tượng',
	CompileOutputNotJson: 'đầu ra của trình biên dịch không phải JSON',
	CompileOutputNotObject: 'đầu ra của trình biên dịch không phải một đối tượng',
	CompileReportedErrors: 'trình biên dịch báo lỗi: {errors}',
	CompileOutputNoContracts: 'đầu ra của trình biên dịch không có hợp đồng nào',
	CompileOutputNoContract: 'đầu ra của trình biên dịch không có hợp đồng {name}',
	CompileNoDeployedBytecode: 'hợp đồng {name} không có deployed bytecode trong đầu ra',
	CompileNoBytecodeObject: 'hợp đồng {name} không có đối tượng bytecode',
	CompileReferenceListUnreadable: 'một danh sách tham chiếu không đọc được',
	CompileSourcesNotInput: 'mã nguồn của kênh không tạo thành đầu vào cho trình biên dịch',
	CompileEditedOtherMetadata: 'lần biên dịch đã chỉnh sửa có các phần metadata khác',
	MismatchLength: 'mã biên dịch lại dài {compiled} byte, còn mã trên chuỗi dài {on_chain} byte',
	MismatchBytes: 'mã biên dịch lại khác với mã trên chuỗi',
	MismatchBadOutput: 'đầu ra của trình biên dịch không dùng được: {reason}',
	BadOutputLibraryNot20: 'một tham chiếu thư viện không dài đúng 20 byte',
	BadOutputOutsideCode: 'một tham chiếu trỏ ra ngoài phần mã',
	BadOutputTruncatedPlaceholder: 'một placeholder thư viện bị cắt cụt',
	BadOutputNotHex: 'bytecode không ở dạng hex',
	GetCodeNotHex: 'eth_getCode không trả về byte ở dạng hex',
	NotAttemptedTrustChannel:
		'Phần cài đặt đang chọn dựa vào kết quả xác minh của kênh thay vì để Elume tự biên dịch',
	NotAttemptedNotSolidity: 'Chỉ mã nguồn Solidity mới được biên dịch cục bộ',
	NotAttemptedNotRelease: 'Trình biên dịch không phải bản phát hành chính thức của Solidity',
	NotAttemptedNoCode: 'Không đọc được mã trên chuỗi, nên không có gì để đối chiếu',
	ProxyNoDelegatecall: 'không: mã không có DELEGATECALL, nên chỉ chạy mã của chính nó',
	ProxyUnrecognized:
		'Mã có thể chuyển lệnh gọi sang mã khác bằng DELEGATECALL, nhưng không khớp bố cục proxy chuẩn nào (EIP-1167, EIP-7511, EIP-1967, beacon EIP-1967, EIP-1822, ZeppelinOS, EIP-2535, Safe, EIP-897). Một proxy tùy chỉnh, hoặc mã gọi thư viện bằng DELEGATECALL, trông giống như vậy. Elume không lần theo các DELEGATECALL đó dẫn đến đâu (mô phỏng cho thấy những DELEGATECALL mà lần chạy thực hiện).',
	ProxyNotRead: 'Không đọc được đây có phải proxy hay không: {reason}.',
	ProxyRunsCodeOf: '{kind^}: chạy mã của hợp đồng {implementation}',
	ProxyKindBeacon: 'proxy beacon EIP-1967 (beacon {beacon})',
	ProxyDiamondFacet: 'diamond EIP-2535: facet cho selector {selector} là hợp đồng {implementation}',
	ProxyDiamondFacetThisCall:
		'diamond EIP-2535: facet cho lệnh gọi này là hợp đồng {implementation}',
	ProxyEvidenceEmbedded: 'địa chỉ được nhúng trong mã của proxy',
	ProxyEvidenceSlot: 'ô lưu trữ {name} ({value}…), theo {rpc} trả về (chưa kiểm chứng)',
	ProxyEvidenceBeacon: '{slot}, sau đó implementation() trên beacon {beacon}',
	ProxyEvidenceFacet: 'facetAddress({selector}) trên diamond, theo {rpc} trả về (chưa kiểm chứng)',
	ProxyEvidenceGetter:
		'câu trả lời của chính hợp đồng cho {getter}, theo {rpc} trả về (chưa kiểm chứng)',
	ProxyBeaconNoImplementation: 'beacon {beacon} không trả về implementation()',
	ProxyCodeNotRead: 'không đọc được mã trên chuỗi',
	UpgradeableProxyAtBlock:
		'Proxy lưu địa chỉ của đoạn mã được chạy (implementation của nó), nên ai kiểm soát proxy cũng có thể trỏ nó sang mã khác vào bất kỳ lúc nào. Phần sau mô tả proxy như tại khối đã đọc.',
	UpgradeableProxyNow:
		'Proxy lưu địa chỉ của đoạn mã được chạy (implementation của nó), nên ai kiểm soát proxy cũng có thể trỏ nó sang mã khác vào bất kỳ lúc nào. Phần sau mô tả proxy như hiện tại.',
	ProxyDetectionAgrees: 'khớp ({kind})',
	NoVerifiedSourcesFound:
		'Trong các kênh đã trả lời, không kênh nào có mã nguồn cho đoạn mã này, nên không đọc được đoạn mã làm gì.',
	NoVerifiedSourcesSomeNotAsked:
		'Trong các kênh đã trả lời, không kênh nào có mã nguồn cho đoạn mã này, nên không đọc được đoạn mã làm gì. Có kênh chưa hỏi được: {channels}.',
	ChannelNoAnswerBecause: '{channel} ({reason})',
	NoSourceChannelForChain: 'Không có kênh cung cấp mã nguồn nào cho mạng này.',
	NoChannelUsableAnswer:
		'Không kênh nào cho câu trả lời dùng được: {channels}. Chưa biết có mã nguồn đã xác minh hay không.',
	ChannelRateLimited: 'bị giới hạn số lượt truy vấn',
	ChannelAnswerUnreadable: 'câu trả lời không đọc được',
	ChannelInstanceRefused: 'máy chủ từ chối yêu cầu',
	ChannelNoAnswer: 'không trả lời',
	CalledFunctionCandidates:
		'Từ cơ sở dữ liệu chữ ký hàm 4byte.sourcify.dev: {list}. Mỗi chữ ký đều băm ra selector {selector} (đã kiểm tra tại đây), nhưng các hàm khác nhau có thể dùng chung một selector, và không có gì gắn hợp đồng này với bất kỳ hàm nào trong số đó.',
	SignatureSeenVerified: '{signature} (có trong các hợp đồng đã xác minh)',
	FourByteKnowsNone: '4byte.sourcify.dev không có chữ ký hàm nào cho selector này',
	FourByteNotAsked: 'không hỏi được 4byte.sourcify.dev: {reason}',
	FunctionNoVerifiedSources: 'không có mã nguồn đã xác minh',
	FunctionNoCodeAtAddress: 'không có mã hợp đồng tại địa chỉ này',
	ReadAtLatestNotPosition:
		'Không đọc được khối của vị trí được yêu cầu ({reason}), nên mã, các ô lưu trữ và lệnh gọi của hợp đồng này được đọc tại khối mới nhất: chúng có thể khác với trạng thái mà lần mô phỏng chạy trên đó.',
	NoCodeAtListedAddress:
		'Bảng của Elume ghi địa chỉ này là {name}, nhưng trên mạng này không có mã tại đó: ở đây nó không phải hợp đồng đó, và Elume không gán tên giao thức nào cho nó.',
	CodeOnFile: 'mã ở đây là mã {name} đã công bố (mã băm {hash} trùng với mã băm trong hồ sơ)',
	CodeNotTheOneOnFile:
		'Bảng của Elume ghi địa chỉ này là {name}, nhưng mã ở đây có mã băm {hash}, không phải {expected}: đây không phải mã Elume lưu trong hồ sơ cho hợp đồng đó trên mạng này.',
	ImplementationHasNoCode:
		'Proxy trỏ đến địa chỉ {implementation}, nơi không có mã: lệnh gọi đến proxy sẽ không làm gì, hoặc thất bại.',
	StepReadingCode: 'Đang đọc mã trên chuỗi…',
	StepAskingChannel: 'Đang hỏi {channel} về mã nguồn đã xác minh…',
	StepAskingChannelImplementation: 'Đang hỏi {channel} về mã nguồn đã xác minh của implementation…',
	StepCompiling:
		'Đang biên dịch hợp đồng {contract} theo mã nguồn {channel} cung cấp, bằng solc {version} trong trình duyệt…',
	StepCompilingImplementation:
		'Đang biên dịch hợp đồng {contract} cho implementation, theo mã nguồn {channel} cung cấp, bằng solc {version} trong trình duyệt…',
	StepResolvingProxy: 'Đang kiểm tra đây có phải proxy không…',
	StepReadingImplementation: 'Đang đọc mã của implementation…',
	StepLookingUpSignature: 'Đang tra selector trên 4byte.sourcify.dev…'
} satisfies Partial<Record<MsgKey, Template>>;
