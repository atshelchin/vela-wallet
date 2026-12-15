/**
 * Thông điệp của lõi, phần căn cứ: điều được nói ra dựa trên đâu. Các cụm ngắn, viết thường: đọc
 * gì, ở đâu, do ai trả lời, có kiểm tra tại đây hay không. Gộp vào `VI` (`../vi.ts`). Tệp này chỉ
 * người viết bản tiếng Việt sửa (docs/locales.md).
 *
 * “chain {x}” của tiếng Anh là một chain ID: viết “mạng có chain ID {x}”.
 */
import type { MsgKey, Template } from '../types.ts';

export const VI_BASIS = {
	BasisReadFromRequest: 'đọc từ yêu cầu',
	BasisSimulatedOn: '{how}, trên {on}',
	BasisByContractEvent: '{on}; theo sự kiện mà hợp đồng phát ra (lời tự nhận của chính hợp đồng)',
	BasisByApprovalEvent:
		'{on}; theo sự kiện Approval của chính token (lời tự ghi của token về một lần cấp quyền)',
	ReadOnChainAt: '{what}, đọc trên mạng có chain ID {chain} tại {at} ({rpc})',
	AtBlockN: 'khối {block}',
	AtLatestBlock: 'khối mới nhất',
	TheRpc: 'RPC',
	ProfileReadCode: 'mã của nó',
	ProfileReadNonce: 'nonce của nó (eth_getTransactionCount)',
	ProfileReadBalance: 'số dư của nó (eth_getBalance)',
	ProfileReadCodeNonce: 'mã và nonce của nó',
	ProfileReadCreationTx: 'giao dịch tạo hợp đồng (eth_getTransactionByHash)',
	ProfileReadTimes: 'thời gian của khối tạo hợp đồng và của khối này',
	BlockscoutAnswerFor: 'câu trả lời của Blockscout cho địa chỉ này ({url})',
	RpcTraceOfBlock: '{rpc}, bản ghi thực thi (trace) của khối {block}',
	BasisDecodedWithTheABIOfSourcesCompiled:
		'giải mã bằng ABI của mã nguồn biên dịch tại đây và khớp với mã trên chuỗi',
	BasisDecodedWithThePublishedSignatureOfThe:
		'giải mã bằng chữ ký hàm đã công bố của đoạn mã có trong danh sách của Elume, đang chạy ở đây',
	BasisTheTokenSOwnTransferEventIn:
		'sự kiện Transfer của chính token, trong khung thực thi của bên được cấp quyền trong lần chạy; hạn mức đọc sau các lệnh gọi vẫn là không giới hạn và không đổi',
	BasisTheAllowanceWasNotReadAfterThe: 'chưa đọc hạn mức sau các lệnh gọi',
	BasisDecodedWithTheABIASourceChannel:
		'giải mã bằng ABI do một kênh cung cấp mã nguồn đưa ra, chưa biên dịch lại tại đây',
	BasisTheABIASourceChannelServes: 'ABI do một kênh cung cấp mã nguồn đưa ra',
	BasisAListSPublisher: 'bên công bố một danh sách',
	BasisTheExplorerSNameForTheAddress:
		'tên mà trình khám phá khối (Blockscout) đặt cho địa chỉ, chưa kiểm tra tại đây',
	BasisTheReRunComparedWithTheReceipt: 'lần chạy lại, đối chiếu với biên nhận giao dịch',
	BasisTheReRunDoesNotReproduceThe:
		'lần chạy lại không cho ra cùng kết quả (status) với biên nhận giao dịch',
	BasisTheGasIsNotCompared: 'không so sánh gas',
	BasisStillLooking: 'đang tìm',
	BasisDecodedStrictlyHereWithTheReproducedABI:
		'giải mã nghiêm ngặt tại đây, bằng ABI của mã nguồn đã biên dịch lại tại đây',
	BasisEachCandidateDecodedStrictlyHere: 'từng ứng viên được giải mã nghiêm ngặt tại đây',
	BasisReadFromTheCalldataHere: 'đọc từ calldata tại đây',
	BasisReadHereFromTheDecodedArgumentsBy:
		'đọc tại đây từ các đối số đã giải mã, theo lược đồ chuyển tiếp (forwarding schema)',
	BasisDecodedStrictlyHereFromTheRequestS: 'giải mã nghiêm ngặt tại đây, từ các byte của yêu cầu',
	BasisTheCodeSHashReadAtThe:
		'mã băm của đoạn mã, đọc tại khối này, trùng với mã băm Elume lưu trong hồ sơ; chữ ký hàm là do chính Uniswap công bố',
	BasisTheOfficialERC7730Registry: 'sổ đăng ký ERC-7730 chính thức',
	BasisCheckedHereTheRequestAgainstTheDescriptor:
		'kiểm tra tại đây, đối chiếu yêu cầu với tệp mô tả',
	BasisSignatureAndHashCheckedHereEASRevocation:
		'chữ ký và mã băm được kiểm tra tại đây; trạng thái thu hồi trên EAS theo câu trả lời của một RPC',
	BasisNoAuditorIsTrusted: 'chưa có kiểm toán viên tin tưởng nào trong phần cài đặt',
	BasisEachTrustedAuditorSAttestationCheckedHere:
		'chứng thực của từng kiểm toán viên bạn tin tưởng đều được kiểm tra tại đây',
	BasisCrossCheckedHereAgainstAStrictDecoding:
		'đối chiếu tại đây với kết quả giải mã nghiêm ngặt của yêu cầu',
	BasisTheTokenSOwnUNDERLYINGASSETADDRESS:
		'câu trả lời của chính token cho UNDERLYING_ASSET_ADDRESS(), POOL() và borrowAllowance() sau các lệnh gọi',
	BasisNotModelledByThisSimulation: 'lần mô phỏng này chưa mô hình hóa',
	BasisTheAccountSAnswersToASafe: 'câu trả lời của tài khoản cho các hàm view của Safe',
	BasisThisSimulationSOwnSetting: 'thiết lập riêng của lần mô phỏng này',
	SimHowReceiptStyleGasUsedRefundsApplied:
		'gas đã dùng tính như trong biên nhận, đã trừ phần hoàn lại',
	SimHowTheEntryPointSUserOperationEventAndUserOperationRevert:
		'UserOperationEvent và UserOperationRevertReason của EntryPoint trong lần chạy',
	SimHowHandleOpsOnTheEntryPointFromAStand:
		'handleOps trên EntryPoint, từ một bundler giả lập, với UserOperation đúng như đã ký',
	SimHowThisCallSResultApproximatedTheAccount:
		'kết quả của lệnh gọi này, ở dạng gần đúng: bước kiểm tra hợp lệ của tài khoản chưa được chạy',
	SimHowThisCallSResult: 'kết quả của lệnh gọi này',
	BasisNotConfirmedAgainstTheNetworkSOwn: 'chưa đối chiếu với nguồn chính thức của mạng',
	SimHowTheFailingCallAndAtomicRequiredAsThe:
		'lệnh gọi thất bại, và atomicRequired đúng như yêu cầu ghi',
	SimHowTheAccountSBalance: 'số dư của tài khoản',
	SimHowTheTokenSBalanceOfBeforeAndAfter:
		'balanceOf của token, trước và sau (do chính mã của token trả lời)',
	BasisTheTokenSOwnEvent: 'sự kiện của chính token',
	SimHowTheAccountSBalanceAndBalanceOfFor:
		'số dư của tài khoản, và balanceOf của từng token mà một sự kiện trong lần chạy nhắc đến',
	SimHowTheTokenSBalanceOfAgainstItsEvents: 'balanceOf của token, đối chiếu với các sự kiện của nó',
	BasisBalanceOfDoesNotAnswerASingleWord: 'balanceOf không trả về đúng một giá trị 32 byte',
	BasisTheTokenSAllowanceDoesNotAnswer:
		'allowance() của token không trả lời sau các lệnh gọi, trong khi lần chạy đã dùng đến hạn mức',
	SimHowAllowanceReadAfterTheCalls: 'allowance() đọc sau các lệnh gọi',
	BasisTheTokenSOwnApprovalEvent: 'sự kiện Approval của chính token',
	SimHowIsApprovedForAllReadAfterTheCalls: 'isApprovedForAll() đọc sau các lệnh gọi',
	BasisTheTokenSOwnApprovalForAllEvent: 'sự kiện ApprovalForAll của chính token',
	SimHowPermit2SAllowanceReadAfterTheCalls: 'allowance() của Permit2 đọc sau các lệnh gọi',
	BasisPermit2SOwnApprovalOrPermitEvent: 'sự kiện Approval hoặc Permit của chính Permit2',
	SimHowCREATEAtTheSenderSCurrentNonce:
		'CREATE tại nonce hiện tại của người gửi, theo RPC báo; ví sẽ đặt nonce, và nếu một giao dịch khác của người gửi vào khối trước, hợp đồng sẽ nằm ở địa chỉ khác',
	BasisTheEngineSAddressDiffersFromCREATE2:
		'địa chỉ do công cụ mô phỏng đưa ra khác với định nghĩa của CREATE2, tính lại tại đây từ bên tạo, salt và mã băm của init code',
	SimHowThisCreationItsCREATE2AddressIsRecomputed:
		'lần tạo hợp đồng này; địa chỉ CREATE2 của nó được tính lại tại đây từ bên tạo, salt và mã băm của init code, và không phụ thuộc vào nonce nào',
	SimHowThisCreationAtTheSenderSNonce:
		'lần tạo hợp đồng này, tại nonce của người gửi mà lần mô phỏng đã dùng (xem dữ kiện về địa chỉ hợp đồng)',
	SimHowTheSafeSStorageAfterTheCall: 'bộ nhớ lưu trữ của Safe sau lệnh gọi',
	SimHowTheAccountSStorageAfterTheCall: 'bộ nhớ lưu trữ của tài khoản sau lệnh gọi',
	SimHowTheAccountSStorageAfterTheCalls: 'bộ nhớ lưu trữ của tài khoản sau các lệnh gọi',
	SimHowTheAccountSOwnModuleInstalledModuleUninstalledEvent:
		'sự kiện ModuleInstalled / ModuleUninstalled của chính tài khoản trong lần chạy',
	SimHowTheAccountSOwnOwnershipTransferredEventIn:
		'sự kiện OwnershipTransferred của chính tài khoản trong lần chạy',
	SimHowTheSafeSStorageAfterTheCall2:
		'bộ nhớ lưu trữ của Safe sau lệnh gọi, đọc theo bố cục lưu trữ mà Safe đã công bố',
	SimHowTheSafeSOwnEventsInThe: 'các sự kiện của chính Safe trong lần chạy',
	BasisTheGuardSlotCouldNotBeRead: 'không đọc được ô lưu trữ guard',
	SimHowExecTransactionSReturnValue: 'giá trị trả về của execTransaction',
	SimHowExecTransactionSResult: 'kết quả của execTransaction',
	SimHowTheAccountSCodeAndNonceAfter: 'mã và nonce của tài khoản sau lần chạy',
	BasisTheRequestDoesNotSayWhetherIt: 'yêu cầu không nói giao dịch sẽ được gửi đi hay chỉ được ký',
	BasisCREATESAddressFollowsFromTheSender:
		'địa chỉ của CREATE suy ra từ người gửi và nonce của người gửi',
	BasisCREATESAddressFollowsFromTheSender2:
		'địa chỉ của CREATE suy ra từ nonce của người gửi lúc giao dịch vào khối; phần mô phỏng bên dưới cho thấy địa chỉ ở nonce hiện tại',
	BasisRecoveredHereFromTheTupleSSignature:
		'khôi phục tại đây từ chữ ký của tuple trên keccak(0x05 ‖ rlp([chain_id, address, nonce])), theo định nghĩa của EIP-7702',
	BasisNotDeterminedFromTheRequest: 'chưa xác định được từ yêu cầu',
	BasisEIP5792LeavesItToTheWallet: 'EIP-5792 để ví và tài khoản quyết định',
	BasisComputedHereKeccak256X19EthereumSignedMessageN:
		'tính tại đây: keccak256("\\x19Ethereum Signed Message:\\n" ‖ length ‖ message), theo định nghĩa của personal_sign',
	BasisReadHereFromTheMessageSText: 'đọc tại đây từ nội dung của thông điệp',
	BasisReadFromTheMessageSOwnLines:
		'đọc từ chính các dòng của thông điệp, theo bố cục của EIP-4361',
	BasisTheMessageSOwnFirstLine: 'dòng đầu tiên của chính thông điệp',
	BasisComputedHereKeccak2560x05RlpChainId:
		'tính tại đây: keccak256(0x05 ‖ rlp([chain_id, address, nonce])), theo định nghĩa của EIP-7702',
	BasisRecoveredHereFromTheTupleSSignature2:
		'khôi phục tại đây từ chữ ký của tuple và biến thể của chữ ký đó với s lật thành n − s trên keccak(0x05 ‖ rlp([chain_id, address, nonce])), theo định nghĩa của EIP-7702',
	BasisComputedHereKeccak256X19EthereumSignedMessageN2:
		'tính tại đây: keccak256("\\x19Ethereum Signed Message:\\n" ‖ length ‖ bytes), theo định nghĩa của EIP-191 và geth',
	BasisThe32BytesThemselvesAsTheRequest: 'chính 32 byte đó, đúng như yêu cầu mang theo',
	BasisTheCaseOfEachLetterComparedHere:
		'chữ hoa, chữ thường của từng ký tự được đối chiếu tại đây với checksum EIP-55',
	BasisReadHereFromTheRequestSJSON: 'đọc tại đây từ văn bản JSON của yêu cầu',
	BasisWhetherTheWalletPrependsTheMessagePrefix:
		'từ yêu cầu, chưa xác định được ví có thêm tiền tố thông điệp vào trước hay không',
	BasisTheAddressIsOneElumeSOwn:
		'địa chỉ này nằm trong bảng riêng của Elume, dưới tên này, trên mạng này',
	BasisElumeSOwnDescriptionOfAListed:
		'mô tả riêng của Elume về một hợp đồng trong danh sách, dựa trên mã nguồn đã công bố',
	BasisTheContractNameInTheSourcesA:
		'tên hợp đồng trong mã nguồn mà lần biên dịch cục bộ đã dùng để biên dịch ra đúng mã trên chuỗi',
	BasisTheTokenSOwnSymbol: 'symbol() của chính token',
	BasisNotAsked: 'chưa hỏi',
	BasisNotAnsweredYet: 'chưa có câu trả lời',
	BasisTheRevertDataDecodedWithTheError:
		'dữ liệu revert, giải mã bằng các mục lỗi trong ABI của mã nguồn đã biên dịch lại tại đây',
	BasisTheRevertDataDecodedWithTheError2:
		'dữ liệu revert, giải mã bằng các mục lỗi trong ABI do một kênh cung cấp mã nguồn đưa ra, chưa biên dịch lại tại đây',
	BasisTheABIASourceChannelServesNot:
		'ABI do một kênh cung cấp mã nguồn đưa ra, chưa biên dịch lại tại đây',
	BasisTheABIOfTheCodeSReproduced:
		'ABI của mã nguồn đã biên dịch lại tại đây hoặc đã công bố của đoạn mã',
	BasisNoOutcomeFact: 'không có dữ kiện nào về kết quả',
	ChainDirectoryAt: 'danh mục mạng tại {host}',
	BasisStillRunning: 'vẫn đang chạy',
	BasisComputedHereFromTheRequestKeccak2560x1901:
		'tính tại đây từ yêu cầu: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message)), theo định nghĩa của EIP-712',
	BasisComputedHereHashStructMessage: 'tính tại đây: hashStruct(message)',
	BasisComparedHereWithTheRequestSOwn: 'đối chiếu tại đây với các kiểu dữ liệu của chính yêu cầu',
	BasisReadFromTheSignedMessage: 'đọc từ thông điệp được ký',
	BasisTheRequestSDomainTypeReadHere: 'kiểu domain của yêu cầu, đọc tại đây',
	BasisTheRequestSDomainComparedHereWith:
		'domain của yêu cầu, đối chiếu tại đây với địa chỉ chính thức',
	BasisTheDomainNamesNone: 'domain không ghi giá trị nào',
	BasisNamedByTheDomainButNotPart: 'có ghi trong domain, nhưng không nằm trong phần được ký',
	BasisTheRequestSSpenderAndChainCompared:
		'bên được cấp quyền và mạng trong yêu cầu, đối chiếu tại đây với danh sách của Elume',
	BasisNotReducedToTheSummarySItems: 'không tóm gọn được thành các mục của phần tóm tắt',
	BasisTheTokenSOwnSymbolAndDecimals: 'symbol() và decimals() của chính token, đọc trên chuỗi',
	BasisTheSafeSOwnVERSIONReadOn: 'VERSION() của chính Safe, đọc trên chuỗi',
	BasisTheCodeSKeccak256ComputedHereEquals:
		'keccak256 của đoạn mã, tính tại đây, trùng với mã băm mà safe-deployments công bố cho bản triển khai đó (mỗi bản đều đã được đối chiếu với mã trên Ethereum mainnet, tháng 11 năm 2026)',
	BasisComputedHereFromTheSignedAmountsAnd:
		'tính tại đây từ các số lượng và mốc thời gian đã ký, theo cách _locateCurrentAmount của Seaport, tại thời gian của khối đọc trên chuỗi',
	BasisTheSimulationDoesNotShowTheRequest: 'mô phỏng không cho thấy tác động của yêu cầu',
	BasisTheAppDataHasNotBeenRead: 'chưa đọc app data',
	BasisElumeSTokenList: 'danh sách token của Elume',
	BasisTheTokenSOwnSymbolComparedHere:
		'symbol() của chính token, đối chiếu tại đây với danh sách token của Elume',
	BasisDecodedWithTheABIOfTheCode:
		'giải mã bằng ABI của mã nguồn đã biên dịch lại tại đây hoặc đã công bố của chính đoạn mã',
	BasisElumeSTablesOrTheReportS: 'các bảng của Elume hoặc các thẻ trong báo cáo',
	BasisComparedHereWithTheRequest: 'đối chiếu tại đây với yêu cầu',
	BasisTheSignedAppDataIsZero: 'appData đã ký có giá trị 0',
	BasisKeccak256OfTheSuppliedTextComputedHere: 'keccak256 của văn bản được cung cấp, tính tại đây',
	BasisNoRequestWasMade: 'không gửi yêu cầu mạng nào',
	BasisKeccak256OfTheReturnedBytesComputedHere: 'keccak256 của các byte trả về, tính tại đây',
	BasisTheRequestMadeFromThisBrowserIt:
		'yêu cầu mạng gửi từ trình duyệt này: chỉ gửi mã băm appData đã ký, ngoài ra không gửi gì khác (không địa chỉ, không lệnh)',
	BasisNoVerifiedAppDataDocument: 'không có tài liệu app data nào đã xác minh',
	BasisReadFromTheVerifiedDocument: 'đọc từ tài liệu đã xác minh',
	BasisTheDocumentIsNotJSON: 'tài liệu không phải JSON',
	BasisTheAppSOwnNameForItself: 'tên ứng dụng tự đặt cho mình, ghi trong tài liệu',
	BasisReadFromTheVerifiedDocumentNotInterpreted:
		'đọc từ tài liệu đã xác minh; chưa diễn giải tại đây',
	BasisAnAnomalousEncoding: 'một cách mã hóa bất thường',
	BasisNotInCoWSHookFormat: 'không theo định dạng hook của CoW',
	BasisReadFromTheVerifiedDocumentHowIt:
		'đọc từ tài liệu đã xác minh; cách tính phí là quy tắc ngoài chuỗi của CoW',
	BasisCompiledHereAndComparedWithTheCode: 'biên dịch tại đây và đối chiếu với mã do RPC trả về',
	BasisNoRPCReturnedTheCode: 'không RPC nào trả về mã',
	BasisEachChannelSOwnAnswer: 'câu trả lời riêng của từng kênh',
	BasisNotCheckedYet: 'chưa kiểm tra',
	BasisTheBlockThePositionNamesAsThe:
		'khối mà vị trí chỉ ra, do node xác định; mọi lần đọc bên dưới đều gắn với mã băm của khối đó',
	BasisTheLatestBlockAsTheNodeIdentified:
		'khối mới nhất do node xác định, cũng là khối mà lần mô phỏng chạy trên đó; mọi lần đọc bên dưới đều gắn với mã băm của khối đó',
	BasisScannedHereInTheCodeTheRPC: 'quét tại đây, trong mã do RPC trả về',
	BasisHashedHereFromTheReproducedABI: 'băm tại đây từ ABI của mã nguồn đã biên dịch lại tại đây',
	BasisFromSourcesCompiledHereThatReproduceThe: 'từ mã nguồn biên dịch tại đây, ra đúng đoạn mã',
	BasisNoABIWasFound: 'không tìm thấy ABI',
	BasisNoReport: 'không có báo cáo',
	BasisTheERC7730DescriptorSRendering: 'phần hiển thị theo tệp mô tả ERC-7730',
	BasisNoItemStatesWhatTheRequestDoes: 'không mục nào nêu yêu cầu làm gì',
	BasisTheListsAsked: 'các danh sách đã hỏi',
	BasisTheCodeReadHasNoBasis: 'chưa có căn cứ cho đoạn mã đã đọc',
	BasisReadFromTheMessageSOwnLines2:
		'đọc từ chính các dòng của thông điệp, theo bố cục của EIP-4361, đối chiếu với thời gian của khối mà một RPC trả về',
	BasisTheSignerSNonceWasNotRead: 'chưa đọc nonce của người ký',
	BasisTheSignerOrItsNonceIsNot: 'chưa biết người ký hoặc nonce của người ký',
	BasisComputedHereFromTheOperationSFields:
		'tính tại đây từ các trường của UserOperation, theo định nghĩa getUserOpHash của EntryPoint tương ứng',
	BasisTheTokenSOwnSymbolAndDecimals2: 'symbol() và decimals() của chính token',
	BasisSourcifyAndBlockscout: 'Sourcify và Blockscout',
	BasisComputedHereFromTheRequestSOwn:
		'tính tại đây từ chính các byte của yêu cầu, theo định nghĩa của ERC-8213',
	BasisGoPlusSAddressSecurityAPIAClosed: 'API kiểm tra địa chỉ của GoPlus (dịch vụ mã nguồn đóng)',
	AnswerNotJson: 'câu trả lời không phải JSON',
	SourcesNotCompiledBasis: 'không biên dịch được mã nguồn tại đây: {reason}',
	Capitalized: '{text^}',
	UnitsTokenAnswers: 'symbol() và decimals() của chính token, đọc trên chuỗi qua RPC',
	NoAbiHasSelector: 'không ABI nào có hàm mang selector này',
	NotDecoded: 'chưa giải mã',
	CalldataNoSelector: 'calldata không có selector',
	DescriptorAttestedRendering:
		'tệp mô tả ERC-7730, được một kiểm toán viên bạn tin tưởng chứng thực (đã kiểm tra tại đây)',
	AbiChannelServes: 'ABI do {channel} cung cấp',
	DebtTokenConfirmedByPool:
		'getReserveData() của pool sau các lệnh gọi ghi token này là token nợ của reserve',
	OnStateAnd: '{on}; {what}',
	AllowanceFellByTransfer:
		'sự kiện Transfer của token từ chủ sở hữu, trong khung thực thi của bên được cấp quyền, và allowance() đọc trước và sau các lệnh gọi giảm đúng bằng số đã chuyển',
	Permit2AllowanceReadAfter: 'allowance() của Permit2 đọc sau các lệnh gọi',
	TokenAllowanceReadAfter: 'allowance() của token đọc sau các lệnh gọi',
	Permit2AllowanceNoAnswer:
		'allowance() của Permit2 không trả về ba giá trị 32 byte trong phạm vi hợp lệ sau các lệnh gọi',
	TokenAllowanceNoAnswer:
		'allowance() của token không trả về đúng một giá trị 32 byte sau các lệnh gọi',
	BasisChannel: '{channel}',
	CodeReadHashed: 'mã của nó, đọc trên mạng có chain ID {chain} tại khối {block}, băm tại đây',
	CodeReadAt: 'mã của nó, đọc trên mạng có chain ID {chain} tại khối {block}',
	RegistryUnreadable:
		'{why}. Không có sổ đăng ký, nên Elume không hiển thị phần nào ở đây theo tệp mô tả.',
	ProviderFailed: '{who}: {why}',
	TemplateBasis: '{named}, và ý nghĩa của hàm {signature} theo chuẩn ERC-20',
	ListNamesAddressAs: 'danh sách {title} của {publisher} ghi địa chỉ này là {symbol}',
	ListNamesAddressAsS: 'danh sách {title} của {publisher} ghi địa chỉ này là {symbol}',
	ElumeListNamesAddressAs: 'danh sách token của Elume ({issuer}) ghi địa chỉ này là {symbol}',
	SimHowSafeStorageAnd: 'bộ nhớ lưu trữ của Safe sau lệnh gọi; {how}',
	NewImplementationFound:
		'mã của implementation mới, băm tại đây, có trong các bản triển khai Safe đã công bố (safe-deployments, mỗi bản đều đã được đối chiếu với mainnet)',
	NewImplementationCompared:
		'mã của implementation mới, đối chiếu với các bản triển khai Safe đã công bố',
	ImplementationNameReproduced:
		'tên hợp đồng implementation, trong mã nguồn đã biên dịch lại tại đây; còn tên trong mã nguồn của chính proxy là {proxy}',
	ImplementationNameChannel:
		'tên hợp đồng implementation, trong mã nguồn do một kênh cung cấp; còn tên trong mã nguồn của chính proxy là {proxy}',
	SafeReadRunOn: '{what}, chạy trên {on}',
	SafeReadOwnersThreshold: 'getOwners và getThreshold của Safe',
	SafeReadOwners: 'getOwners của Safe',
	SafeReadNonce: 'nonce() của Safe',
	SafeReadVersion: 'VERSION() của Safe',
	SafeReadGuardSlot: 'ô lưu trữ guard của Safe',
	SafeReadViewFunctions: 'các hàm view của chính Safe',
	SimHowYourObservedChanges: 'thay đổi số dư của bạn mà lần chạy quan sát được',
	SimHowSendersObservedChanges: 'thay đổi số dư của người gửi mà lần chạy quan sát được',
	SimHowSafesObservedChanges: 'thay đổi số dư của Safe mà lần chạy quan sát được',
	DomainHashTyped: 'tính tại đây: hashStruct của domain, với kiểu {ty}',
	VerifyingContractSigned:
		'hợp đồng xác minh chữ ký (verifyingContract) của domain, nằm trong phần được ký: {role}',
	RoleTokenChecksPermit: 'token kiểm tra permit này',
	RoleTokenChecksAuthorization: 'token kiểm tra lệnh chuyển đã ký này',
	RoleTokenChecksCancellation: 'token kiểm tra lệnh hủy này',
	RoleContractChecksAuthorization: 'hợp đồng kiểm tra quyền được cấp này',
	RoleSafeOwnersSignMessage: 'Safe có các chủ sở hữu ký thông điệp này',
	RoleSafeOwnersSign: 'Safe có các chủ sở hữu ký',
	FormatCheckedPublished:
		'kiểu của nó đúng là kiểu của định dạng này, theo typehash mà {source} định nghĩa (đọc tháng 11 năm 2026; chưa đối chiếu với mã đã triển khai)',
	FormatCheckedUniswapX:
		'kiểu của nó đúng là kiểu của định dạng này: phần đầu cố định của Permit2 (tìm thấy trong mã đã triển khai của Permit2), tiếp theo là kiểu witness mà reactor {reactor} của UniswapX truyền cho Permit2; chữ ký của người hoán đổi trên đúng kiểu này đã được khôi phục từ các lệnh mà reactor đó khớp trên {on} (kiểm tra tháng 11 năm 2026)',
	FilledOnArbitrumOnly: 'mạng Arbitrum (chưa khớp lệnh nào trên mạng chính Ethereum)',
	FormatCheckedIn:
		'kiểu của nó đúng là kiểu của định dạng này; typehash đó đã được tìm thấy trong {place} trên Ethereum mainnet (kiểm tra tháng 11 năm 2026)',
	CheckedInEip2612: 'mã đã triển khai của USDC, UNI và AAVE',
	CheckedInDai: 'mã đã triển khai của DAI',
	CheckedInPermit2: 'mã đã triển khai của Permit2',
	CheckedInPermit2Witness:
		'mã đã triển khai của Permit2 (phần đầu cố định của kiểu; kiểu witness là do bên được cấp quyền đặt)',
	CheckedInSafeTx: 'mã đã triển khai của các singleton Safe 1.1.1, 1.3.0 và 1.4.1',
	CheckedInSeaport: 'mã đã triển khai của Seaport 1.1, 1.4, 1.5 và 1.6',
	CheckedInCow: 'mã đã triển khai của hợp đồng thanh toán CoW Protocol',
	CheckedInOneInch: 'mã đã triển khai của AggregationRouterV6 của 1inch',
	CheckedInFiatToken: 'mã đã triển khai FiatTokenV2_2 của USDC',
	CheckedInSafeMessage: 'mã đã triển khai CompatibilityFallbackHandler 1.3.0 và 1.4.1 của Safe',
	CheckedInComet: 'CometExt của Compound III',
	CheckedInMorpho: 'Morpho Blue',
	CheckedInAave: 'các token nợ của Aave V3',
	ProbesRunOn:
		'các lệnh thăm dò chạy sau yêu cầu, trên {on}, với giả định đã có ủy quyền tài khoản (EIP-7702) và bên thăm dò có ETH',
	ChannelContractName:
		'{channel}: tên hợp đồng trong mã nguồn mà kênh này cung cấp, chưa biên dịch lại tại đây',
	WellKnownDeployment:
		'địa chỉ này nằm trong bảng riêng của Elume về các bản triển khai phổ biến, dưới tên này, trên mạng này, theo các bản triển khai mà giao thức đã công bố ({url})',
	GapNoExplorerForChain:
		'không có phiên bản Blockscout nào mà Elume biết cho mạng có chain ID {chain}',
	GapSignersOwnAccount:
		'chưa hỏi: đây là tài khoản của chính người ký (chỉ đọc trạng thái trên chuỗi của tài khoản)',
	GapBlockscoutUnknownAddress: 'Blockscout không biết địa chỉ này',
	GapBlockscoutNoName: 'Blockscout không đặt tên cho địa chỉ này',
	GapIdentifiedByCodeHash:
		'chưa hỏi: đã nhận diện qua mã băm của đoạn mã là {name} (đoạn mã đọc tại đây trùng với mã Elume lưu trong hồ sơ cho nó)',
	GapSourcifyNotAnswered: 'Sourcify chưa trả lời',
	GapSourcifyNoRecord: 'Sourcify không có bản ghi triển khai cho địa chỉ này',
	GapBlockscoutNotAskedSigner: 'chưa hỏi Blockscout (đây là tài khoản của chính người ký)',
	GapBlockscoutNoCreation: 'Blockscout không ghi giao dịch tạo hợp đồng nào',
	GapBlockscoutUnknown: 'Blockscout không biết địa chỉ này',
	GapBoth: '{first}; {second}',
	GapGoPlusOff: 'GoPlus đang tắt trong phần cài đặt',
	GapBlockTimesNotRead: 'chưa đọc thời gian của các khối',
	ChainReadOnState:
		'đọc trên mạng có chain ID {chain}, trên {on}, mọi lần đọc đều gắn với mã băm đó; các lệnh gọi chạy trong revm như eth_call; chưa kiểm chứng',
	ChainReadAtBlock:
		'đọc trên mạng có chain ID {chain} tại khối {block} ({hash}) từ {rpc}, mọi lần đọc đều gắn với mã băm đó; các lệnh gọi chạy trong revm như eth_call; chưa kiểm chứng',
	BasisRpcAnswerAboutTx: 'câu trả lời của {rpc} về giao dịch {hash}',
	BasisRpcHeaderOfBlock: 'tiêu đề (header) của khối {block}, theo {rpc}',
	BasisRpcTraceOfBlock: 'bản ghi thực thi của khối {block}, theo {rpc}',
	BasisTheRpcAsked: 'RPC mà Elume đã hỏi'
} satisfies Partial<Record<MsgKey, Template>>;
