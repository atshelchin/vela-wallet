/**
 * Thông điệp của lõi, phần trường và trạng thái: vị trí trạng thái, nguồn tên ABI, ghi chú danh
 * sách, nhãn. Gộp vào `VI` (`../vi.ts`). Tệp này chỉ người viết bản tiếng Việt sửa
 * (docs/locales.md).
 *
 * Số thứ tự là một con số trần (`words.vi.ts`): “giao dịch thứ {nth}”.
 */
import type { MsgKey, Template } from '../types.ts';

export const VI_FIELDS = {
	StatePosFirst:
		'ngay trước giao dịch đầu tiên (index 0) của khối {block}: trạng thái sau khối {parent} ({hash})',
	StatePosApplied:
		'ngay trước giao dịch thứ {nth} (index {index}) của khối {block}: trạng thái sau khối {parent} ({hash}), đã áp dụng {index} giao dịch đứng trước trong khối',
	StatePosNotApplied:
		'trạng thái sau khối {parent} ({hash}), chưa áp dụng {index} giao dịch đứng trước trong khối {block} (giao dịch thứ {nth}, index {index})',
	StatePosRunIn: 'trạng thái sau khối {parent} ({hash}), chạy trong khối {block}',
	StatePosAfter: 'trạng thái sau khối {parent} ({hash})',
	AbiNamesReproduced:
		'Tên hàm và tên tham số lấy từ ABI của mã nguồn tải về từ {channel}, biên dịch tại đây và khớp với mã trên chuỗi, không phải từ tệp mô tả Clear Signing.',
	AbiNamesReproducedVia:
		'Tên hàm và tên tham số lấy từ ABI (ABI của hợp đồng implementation {implementation}) của mã nguồn tải về từ {channel}, biên dịch tại đây và khớp với mã trên chuỗi, không phải từ tệp mô tả Clear Signing.',
	AbiNamesChannel:
		'Tên hàm và tên tham số lấy từ ABI do {channel} cung cấp, dựa trên lời của {channel} (không biên dịch tại đây), không phải từ tệp mô tả Clear Signing.',
	AbiNamesChannelVia:
		'Tên hàm và tên tham số lấy từ ABI (ABI của hợp đồng implementation {implementation}) do {channel} cung cấp, dựa trên lời của {channel} (không biên dịch tại đây), không phải từ tệp mô tả Clear Signing.',
	AbiTypesFromDatabase:
		'Kiểu dữ liệu của hàm lấy từ một cơ sở dữ liệu chữ ký hàm (4byte) khớp với selector: không có tên tham số, và một hàm khác có thể dùng chung selector này.',
	AbiFromListedCode:
		'Hàm lấy từ chữ ký hàm đã công bố của một hợp đồng có trong danh sách của Elume; mã ở đây khớp với mã Elume lưu trong hồ sơ cho hợp đồng đó.',
	AbiNotDecodedBecause: 'Lệnh gọi chưa được giải mã: {why}.',
	NotDecodedCheckRunning: 'phần kiểm tra hợp đồng vẫn đang chạy',
	NotDecodedNoChain: 'không có mạng nào để tra cứu hợp đồng',
	NotCheckedNoChain: 'không có mạng nào để tra cứu',
	SourcesNotCheckedBecause: 'chưa kiểm tra mã nguồn: {why}',
	NotCheckedNoCode: 'địa chỉ không có mã',
	NotCheckedUnreadable: 'không đọc được mã',
	NotCheckedDelegated:
		'đây là tài khoản chạy mã của hợp đồng {delegate} theo EIP-7702 (mã của tài khoản là chỉ dấu ủy quyền 0xef0100…): mã nguồn của bên được ủy quyền nằm trên thẻ riêng',
	NoDescriptorNoCode:
		'địa chỉ không có mã tại khối đã đọc: không có hàm nào chạy ở đó, nên không tệp mô tả nào đọc lệnh gọi',
	NoDescriptorNoneRegistered: 'không có tệp mô tả nào được đăng ký cho hợp đồng này',
	ReportScope:
		'Đây là phần phân loại, không phải kiểm tra an toàn. Phần này cho biết loại chữ ký nào đang được yêu cầu, yêu cầu chứa đúng những gì, mã nguồn và ABI của đoạn mã được gọi lấy từ đâu, theo ABI đó thì đối số của lệnh gọi là gì, tệp mô tả ERC-7730 mô tả yêu cầu ra sao (nếu sổ đăng ký có tệp mô tả), và chạy yêu cầu trên trạng thái hiện tại thì thay đổi những gì (nếu mô phỏng được). Mô phỏng cho thấy trạng thái tại khối đó, không phải trạng thái chuỗi mà yêu cầu sẽ gặp khi gửi đi, nên danh sách rủi ro trống không có nghĩa là yêu cầu an toàn.',
	ListLicenceNoneStated: 'không nêu giấy phép nào',
	ListLicenceNotStated: 'không nêu',
	ListNoteFileNoLicence: 'tệp danh sách không nêu giấy phép',
	ListNoteRepoNoLicence: 'kho mã không nêu giấy phép',
	ListNoteOfacNightly: 'tạo mỗi đêm từ danh sách của Bộ Tài chính Hoa Kỳ',
	ListNoteFrozenSince: 'tệp địa chỉ đã ngừng cập nhật từ {month}',
	ListNoteUserAdded: 'đã thêm trong phần cài đặt của bạn',
	ListNoneEnabled: 'chưa bật danh sách nào',
	ListsNoneOfLoaded: 'không có trong danh sách nào đã tải; chưa kiểm tra: {missing}',
	ListCouldNotLoad: 'không tải được danh sách {title} ({why})',
	BasisTheChannel: 'kênh cung cấp mã nguồn',
	BasisCanonicalAddress:
		'hợp đồng xác minh chữ ký của domain, đọc từ yêu cầu, là địa chỉ chính thức của {name} (theo danh sách của Elume; Elume chưa kiểm tra hợp đồng tại địa chỉ này trên mạng này có đúng là {name} hay không)',
	BasisSafeTargetCode:
		'mã của hợp đồng đích, đọc trên chuỗi, băm tại đây và có trong các bản triển khai Safe đã công bố (safe-deployments, mỗi bản đều đã được đối chiếu với mainnet); loại thao tác của lệnh gọi đọc từ thông điệp đã ký',
	BasisPrecompileTable:
		'bảng quy tắc từng mạng của Elume (simulate/chains.rs): các precompile của bản nâng cấp mới nhất của mạng trong bảng, phần của Ethereum lấy từ execution specs đúng như bản nâng cấp đó có (0x01–0x0a, BLS12-381 0x0b–0x11 của EIP-2537, P256VERIFY 0x100), cùng các thay đổi riêng của mạng; với mạng không có trong bảng, chỉ có chín precompile ban đầu',
	GapSourcifyFailed: 'Sourcify: {why}',
	GapBlockscoutFailed: 'Blockscout: {why}',
	CoversAuthorization:
		'ủy quyền tài khoản cho hợp đồng {delegate} trên mạng có chain ID {chain}, nonce {nonce}',
	CoversUserOperation: 'UserOperation, cho EntryPoint {entry_point} trên mạng có chain ID {chain}',
	DigestGapNoCalldata:
		'lệnh gọi không mang calldata (chỉ chuyển giá trị): ERC-8213 chỉ định nghĩa Calldata Digest cho calldata không rỗng',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'giá trị lớn nhất của uint{bits}',
	ArgBytes: '{n} byte',
	ArgBytesMaybeCall:
		'{n} byte; bắt đầu bằng {selector}, có thể là selector của một hàm: đây có thể là một lệnh gọi, Elume chưa giải mã tại đây',
	ArgBytesReadBelow: '{n} byte; xem phần giải mã bên dưới',
	SchemaRouterPlan: 'Kế hoạch của Universal Router: các lệnh (command) chạy theo thứ tự',
	ItemParts: '{parts}',
	ItemCallTo: 'lệnh gọi (CALL) đến {target}',
	ItemDelegatecallTo: 'DELEGATECALL đến {target}',
	ItemStaticcallTo: 'STATICCALL đến {target}',
	ItemTheContractItself: 'chính hợp đồng này',
	ItemValueWei: 'giá trị {wei} wei',
	ItemNoCalldata: 'không có calldata: một lần chuyển thông thường',
	ItemCalldataTooShort: '{n} byte calldata, quá ngắn để chỉ ra một hàm',
	ItemCallsSeeSection: 'gọi {selector}; xem mục “{section} › lệnh gọi {n}”',
	ItemMayFail: 'được phép thất bại mà không hoàn tác các lệnh gọi còn lại',
	ItemInputDecoded: 'đầu vào được giải mã theo cấu trúc của chính lệnh đó',
	ItemSubPlan: 'một kế hoạch con gồm {n} lệnh, đánh số {number}.n',
	ItemV4Actions: 'các thao tác V4: {actions}',
	ItemPositionManagerCall:
		'calldata mà router gửi đến hợp đồng quản lý vị thế (position manager), hàm {selector}',
	ItemPositionManagerData: 'calldata mà router gửi đến hợp đồng quản lý vị thế (position manager)',
	ItemNotInterpreted: 'chưa diễn giải',
	ItemDoesNotDecode: 'không giải mã được đầu vào',
	RowWarnAddressName: 'Chưa phân giải được tên của địa chỉ',
	RowWarnToken: 'Chưa nhận diện được token',
	RowWarnChain: 'Chưa nhận diện được thông tin mạng',
	RowWarnTimestamp: 'Không đọc được giá trị dấu thời gian',
	RowWarnNftCollection: 'Chưa nhận diện được tên bộ sưu tập NFT',
	RowWarnBlockTimestamp: 'Chưa nhận diện được dấu thời gian của khối',
	UntilAllowanceSpentOrRevoked: 'cho đến khi hạn mức được dùng hết hoặc quyền này được thu hồi',
	UntilRevoked: 'cho đến khi quyền này được thu hồi',
	UntilSpentOrRevoked: 'cho đến khi được dùng hết hoặc được thu hồi',
	UntilAllowanceDoesNotExpire: 'bản thân quyền chi tiêu không hết hạn',
	UntilAnyTime: 'vào bất kỳ lúc nào',
	UntilNowAndLater: 'bây giờ và về sau',
	UntilRevokedBy:
		'{whose|AccountYours:cho đến khi bạn thu hồi|AccountTheSenders:cho đến khi người gửi thu hồi|other:cho đến khi Safe thu hồi}',
	ExplorerNotKnown: 'Elume chưa biết trình khám phá khối nào cho mạng này',
	NotStated: 'không ghi rõ',
	ChainSkippedFormat:
		'định dạng này không thuộc loại Elume diễn giải, hoặc không tính được mã băm (digest) của nó',
	ChainSkippedNoSigner:
		'yêu cầu không nêu người ký, trong khi các lần đọc này là về trạng thái của người ký',
	ChainSkippedNoChain: 'yêu cầu không nêu mạng: hãy nhập chain ID ở phía trên rồi kiểm tra lại',
	CreateByTheTransaction: 'CREATE do chính giao dịch thực hiện, từ địa chỉ {creator}',
	CreateBy: 'CREATE do địa chỉ {creator} thực hiện',
	Create2By: 'CREATE2 do địa chỉ {creator} thực hiện, salt {salt}',
	CreationHow: '{scheme}; init code {n} byte, keccak {hash}',
	CreationHowSends: '{scheme}; init code {n} byte, keccak {hash}; gửi kèm {wei} wei',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;
