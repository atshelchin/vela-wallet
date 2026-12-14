/**
 * Tiếng Việt cho từng id thông điệp của lõi (core round 24): viết cho người dùng ví tiền mã hóa,
 * bằng câu đơn giản và từ trong bảng thuật ngữ của bản tiếng Việt. Nghĩa giữ đúng như mẫu tiếng
 * Anh của lõi: đọc được gì, chưa kiểm tra gì, lời đó là của ai, điều gì chưa xác định được — không
 * mạnh hơn, không yếu hơn. Các slot giữ nguyên (`msg.spec.ts` đối chiếu). Trích dẫn do bộ hiển thị
 * đặt trong ngoặc kép; mẫu câu không tự thêm ngoặc.
 *
 * Giá trị trong slot không bao giờ đổi: một danh từ tiếng Việt đứng trước nó (“mạng {network}”,
 * “địa chỉ {spender}”, “hợp đồng {contract}”, “giao dịch {hash}”). “chain {x}” của tiếng Anh là một
 * chain ID: “mạng có chain ID {x}”; NetworkById vì vậy là “có chain ID {id}”, đứng sau “mạng”.
 * Các cụm lồng vào câu khác (Rpc*, Covers*, Network*) là cụm danh từ đứng được sau giới từ.
 */
import type { Templates } from './types.ts';
import { VI_CONTRACTS } from './cat/contracts.vi.ts';
import { VI_SIMULATION } from './cat/simulation.vi.ts';
import { VI_REPORT } from './cat/report.vi.ts';
import { VI_BASIS } from './cat/basis.vi.ts';
import { VI_TITLES } from './cat/titles.vi.ts';
import { VI_ROWS } from './cat/rows.vi.ts';
import { VI_SIGNATURE } from './cat/signature.vi.ts';
import { VI_FIELDS } from './cat/fields.vi.ts';

const NO_EFFECTS =
	'Elume không thể cho thấy lần chạy thành công hay thất bại, nên không hiển thị tác động nào.';
const RULES_AT_BLOCK =
	'Quy tắc riêng của mạng {network} tại khối này, theo bảng của Elume: {fork}, trên nền quy tắc {spec} của Ethereum';
const NOW_REPEAT =
	'lần chạy này bỏ qua nonce và chỉ chạy lệnh gọi của giao dịch. Một lệnh gọi từng thành công vẫn có thể thất bại khi chạy lại, chẳng hạn vì lệnh đã được khớp, chữ ký hoặc nonce đã được dùng, hoặc đã quá thời hạn hay mốc thời gian khối.';

export const VI = {
	...VI_CONTRACTS,
	...VI_SIMULATION,
	...VI_REPORT,
	...VI_SIGNATURE,
	...VI_ROWS,
	...VI_BASIS,
	...VI_TITLES,
	...VI_FIELDS,
	// --- Yêu cầu ---
	MethodNotStated: 'không nêu: yêu cầu không có lớp bọc JSON-RPC',
	EnvelopeReadAsBatch:
		'không có: xem là tham số của wallet_sendCalls (một loạt lệnh gọi, EIP-5792), vì có trường {fields}',
	UnknownObjectFields:
		'Đối tượng này không có "method", và không phải là giao dịch ({{"to", "data", "value", …}}), loạt lệnh gọi (wallet_sendCalls: {{"calls", …}}), dữ liệu có cấu trúc EIP-712 ({{"types", "primaryType", "domain", "message"}}), UserOperation ERC-4337 ({{"sender", "nonce", "callData", …}}), cũng không phải giao dịch Safe theo định dạng Safe xuất ra. Đối tượng có các trường: {fields}.',
	ChosenChainDiffers:
		'Yêu cầu ghi mạng có chain ID {request}, còn bạn đã chọn mạng có chain ID {chosen}. Elume đọc và mô phỏng yêu cầu trên mạng có chain ID {request}, vì ví sẽ gửi nó lên mạng đó.',
	// --- Loạt lệnh gọi (EIP-5792) ---
	BatchNoCalls: 'Loạt lệnh gọi này không có lệnh gọi nào: “calls” rỗng.',
	BatchCallsNotList: '“calls” phải là một danh sách lệnh gọi.',
	BatchCallNotObject: 'Lệnh gọi {call} không phải một đối tượng có “to”, “data” hoặc “value”.',
	BatchCallEmpty:
		'Lệnh gọi {call} không có người nhận (“to”), cũng không có dữ liệu (“data”): không có gì để gửi.',
	BatchAtomicNotBool: '“atomicRequired” phải là true hoặc false.',
	BatchChainsDiffer:
		'Các lệnh gọi ghi những mạng khác nhau ({first} và {second}); một yêu cầu chỉ được gửi trên một mạng.',
	BatchUnknownField:
		'Yêu cầu có “calls”, giống một loạt lệnh gọi (wallet_sendCalls), nhưng còn có trường {field}, vốn không có trong một loạt lệnh gọi.',
	BatchPreparedCalls:
		'Yêu cầu có “calls” và “key”: đó là wallet_prepareCalls của ERC-7836, dùng để chuẩn bị các lệnh gọi sẽ ký sau; Elume chưa đọc được loại này.',
	BatchAtomic:
		'Ví phải chạy cả {n} lệnh gọi cùng lúc: hoặc tất cả cùng có hiệu lực, hoặc không lệnh nào có hiệu lực, và không có gì xen vào giữa.',
	BatchNotAtomic:
		'Ví có thể gửi lần lượt {n} lệnh gọi: nếu một lệnh gọi thất bại, những lệnh gọi trước đó có thể đã có hiệu lực.',
	BatchAtomicityNotStated:
		'Yêu cầu không nói các lệnh gọi có bắt buộc chạy theo kiểu atomic (tất cả cùng có hiệu lực, hoặc không lệnh gọi nào có hiệu lực) hay không.',
	BatchExecutionUndetermined:
		'Ví chạy loạt lệnh gọi này thế nào (thành một giao dịch qua mã riêng của tài khoản, hay thành nhiều giao dịch) là do ví và tài khoản quyết định, chứ không phải yêu cầu này.',
	BatchVersionUnknown:
		'Phiên bản {version}: không phải phiên bản mà Elume biết (1.0, 2.0.0); Elume đọc các trường theo bản 2.0.0',
	CapabilityPaymaster:
		'Phí có thể do một bên khác trả: yêu cầu đề nghị ví dùng paymaster của dịch vụ {host} (ERC-7677). Ai trả và trả theo điều kiện nào là việc giữa ví và dịch vụ đó; Elume không mô phỏng phần này.',
	CapabilityPaymasterNoHost:
		'Phí có thể do một bên khác trả: yêu cầu đề nghị ví dùng một paymaster (ERC-7677). Ai trả và trả theo điều kiện nào là việc giữa ví và dịch vụ đó; Elume không mô phỏng phần này.',
	CapabilityOptional:
		'Yêu cầu muốn dùng tính năng ví {name}, có đánh dấu là tùy chọn: ví không có tính năng này có thể bỏ qua.',
	CapabilityRequired:
		'Yêu cầu bắt buộc phải có tính năng ví {name}: ví không hỗ trợ tính năng này phải từ chối toàn bộ yêu cầu (EIP-5792). Elume chưa mô hình hóa tác động của tính năng này.',
	BatchRunInOrder:
		'Elume mô phỏng các lệnh gọi theo thứ tự; mỗi lệnh thấy những gì các lệnh trước nó đã thay đổi.',
	BatchRunAccountNoCode:
		'Chạy thành {n} giao dịch do tài khoản gửi, theo thứ tự; trong mỗi lệnh gọi, người gửi (msg.sender) là tài khoản. Muốn chạy các lệnh gọi cùng lúc, ví phải nâng cấp tài khoản này trước (EIP-7702); yêu cầu này không gồm bước nâng cấp đó, và Elume không mô phỏng bước này.',
	BatchRunAccountDelegated:
		'Tài khoản đang chạy mã của hợp đồng {delegate}. Ở đây, các lệnh gọi được chạy như thể chính tài khoản gửi trực tiếp. Elume không chạy đoạn mã mà ví sẽ dùng để thực hiện các lệnh gọi, và đoạn mã đó có thể thêm bước kiểm tra hay tác động không hiển thị trong kết quả này.',
	BatchRunAccountContract:
		'Tài khoản này là một hợp đồng (tài khoản thông minh). Các lệnh gọi được chạy như thể tài khoản tự gửi từng lệnh; trên thực tế, chính mã của tài khoản chạy chúng và có thể thêm bước kiểm tra, phí hoặc tác động không hiển thị ở đây.',
	BatchRunAccountNotRead:
		'Mỗi lệnh gọi được chạy như thể chính tài khoản gửi, theo thứ tự (msg.sender và tx.origin là tài khoản). Elume chưa đọc trạng thái tài khoản, nên chưa biết đây là tài khoản thường, tài khoản đã ủy quyền (EIP-7702) hay một hợp đồng. Với một tài khoản thông minh hoặc một ví dùng EIP-7702, loạt lệnh gọi chạy qua mã của tài khoản, và mã đó có thể thêm bước kiểm tra hay tác động không hiển thị ở đây.',
	BatchCapabilitiesNotRun: 'Elume không chạy các tính năng ví mà yêu cầu muốn dùng ({names}).',
	RunStoppedInBuiltin: `Lần chạy dừng bên trong địa chỉ {address}; trên mạng này, mã ở đó thay cho một hàm tích hợp sẵn mà Elume không chạy. ${NO_EFFECTS}`,
	RunStoppedInNamedBuiltin: `Lần chạy dừng bên trong địa chỉ {address}, trên mạng này là {builtin}: một hàm tích hợp sẵn mà Elume không chạy. ${NO_EFFECTS}`,
	RunStoppedAtReservedAddress: `Lần chạy gọi địa chỉ {address}, nơi không có mã và cũng không phải precompile của Ethereum: trên mạng này, đó có thể là một hàm tích hợp sẵn mà Elume không chạy. ${NO_EFFECTS}`,
	RunUsedAbsentOpcode: `Lần chạy đã thực thi opcode {opcode}, vốn không có trên mạng này; Elume chạy opcode này theo quy tắc của Ethereum. ${NO_EFFECTS}`,
	RunReadUnknownValue: `Lần chạy đã đọc opcode {opcode}, nhưng Elume không biết opcode này trả về giá trị gì trên mạng này. ${NO_EFFECTS}`,
	RunOutcomeInconclusive:
		'chưa xác định được: không cho thấy thành công, cũng không cho thấy thất bại',
	RunOutcomeNotRun: 'không chạy: một lệnh gọi trước đó không thành công',
	RunOutcomeSucceeds: 'thành công',
	RunUsedOpcodeNotModelled: `Lần chạy đã thực thi opcode {opcode} có kèm giá trị; mạng này kiểm tra và ghi log loại lệnh gọi đó theo cách riêng, và Elume chưa mô hình hóa cách này. ${NO_EFFECTS}`,
	RunReadL1BlockHash: `Lần chạy đã đọc BLOCKHASH. Trên mạng này, BLOCKHASH trả về mã băm khối của Ethereum do ArbOS lưu giữ, và Elume chưa mô hình hóa điều này. ${NO_EFFECTS}`,
	RunUsedMissingNativeCoin: `Lần chạy chuyển hoặc đọc coin gốc, trong khi mạng này không có coin gốc: mạng từ chối mọi lệnh chuyển giá trị và trả về 0 cho mọi lần đọc số dư. ${NO_EFFECTS}`,
	RunPrecompileInputTooLarge: `Lần chạy đưa {length} byte đầu vào cho precompile {address}, vượt mức {max} byte mà mạng này chấp nhận ở đó: trên chuỗi, lệnh gọi có thể thất bại dù lần chạy của Elume không thất bại. ${NO_EFFECTS}`,
	RunValueRefused: `Lần chạy chuyển USDC gốc đến hoặc từ địa chỉ {address}, trong khi mạng này từ chối các lần chuyển như vậy (địa chỉ 0, hoặc một tài khoản trong danh sách chặn của mạng). ${NO_EFFECTS}`,
	RunBelowReserve: `Sau khi chi MON trong lần chạy, địa chỉ {address} còn dưới 10 MON; ở mức đó, quy tắc số dư dự trữ của Monad có thể khiến giao dịch thất bại. ${NO_EFFECTS}`,
	RunGasAboveUnconfirmedCap: `Yêu cầu đặt giới hạn gas {gas}, vượt mức {cap} mà Elume giả định là giới hạn của mạng này cho mỗi giao dịch; Elume chưa đối chiếu mức này với nguồn chính thức của mạng, nên chưa biết mạng có từ chối giao dịch hay không. ${NO_EFFECTS}`,
	NetworkRules: `${RULES_AT_BLOCK}. Chưa mô hình hóa ở đây: {gaps}.`,
	NetworkRulesComplete: `${RULES_AT_BLOCK}. Không bỏ sót điều nào mà bảng ghi là khác biệt.`,
	NetworkRulesReplayed: `${RULES_AT_BLOCK}. {n} giao dịch lấy mẫu của mạng, chạy lại và đối chiếu với bản ghi thực thi của chính mạng (tháng 11 năm 2026), đều cho ra đúng kết quả, gas thực thi, log và thay đổi trạng thái như trên chuỗi (không xét phần phí). Chưa mô hình hóa ở đây: {gaps}.`,
	NetworkRulesBuiltinsReplayed: `${RULES_AT_BLOCK}, với các hàm tích hợp sẵn cho coin gốc của mạng được chạy ở đây. {n} giao dịch của mạng (cả khối, lấy mẫu trong tháng 11 năm 2026), chạy lại và đối chiếu với biên nhận trên chuỗi, đều cho ra đúng kết quả, lượng gas đã dùng và log, và số dư coin gốc của mọi tài khoản ở cuối khối đều khớp (không xét phần phí). Chưa mô hình hóa ở đây: {gaps}.`,
	NetworkRulesBuiltinsUnreplayed: `${RULES_AT_BLOCK}, với các hàm tích hợp sẵn cho coin gốc của mạng được chạy ở đây bằng đoạn mã chỉ mới được đối chiếu với biên nhận của mạng thử nghiệm, chưa đối chiếu với mạng này. Chưa mô hình hóa ở đây: {gaps}.`,
	NetworkRulesUnknown:
		'Quy tắc hiện hành của Ethereum ({fork}, trên nền {spec}): Elume không biết quy tắc của mạng có chain ID {chain}, nên ở những chỗ khác biệt (chi phí gas, phí, hàm tích hợp sẵn, giá trị đọc từ khối), kết quả hiển thị có thể không giống những gì mạng đó thực hiện.',
	NetworkRulesUnknownAtBlock:
		'Quy tắc hiện hành của Ethereum ({fork}, trên nền {spec}): bảng của Elume chỉ có quy tắc của mạng {network} từ một khối muộn hơn, nên ở những chỗ khác biệt, kết quả hiển thị có thể không giống những gì mạng đó đã thực hiện.',
	RulesUnconfirmed:
		'Chưa đối chiếu với nguồn chính thức của mạng {network}, nên lần chạy có thể khác với trên chuỗi ở các điểm sau: {items}.',
	// --- Các mảnh được lồng vào câu khác ---
	InCode: '{ident}',
	// --- Hiển thị theo ERC-7730 ---
	DescriptorInRegistry: 'tệp {path} trong sổ đăng ký chính thức',
	DescriptorInRegistryViaImplementation:
		'tệp {path} trong sổ đăng ký chính thức, gắn với implementation của proxy (xem phần kiểm tra hợp đồng)',
	DescriptorNoneFoundNoReason: 'không tìm thấy',
	DescriptorNoneForAddress:
		'không tìm thấy: không có tệp mô tả cho mạng có chain ID {chain} và địa chỉ {address}',
	DescriptorNoneUnsupportedDomain:
		'chưa tra cứu: Elume chỉ tra cứu tệp mô tả cho thông điệp EIP-712 có domain chứa chainId và verifyingContract',
	RenderedWithErc20Template:
		'Sổ đăng ký không có tệp mô tả cho hợp đồng này, nhưng selector của hàm là một selector ERC-20, nên Elume hiển thị các đối số như một lệnh gọi ERC-20. Selector chỉ dài 4 byte: Elume chưa xác nhận hợp đồng này có hoạt động như một token chuẩn hay không.',
	TemplateSaysWithFields:
		'“{intent}”, với các trường bên dưới: các đối số được giải mã theo hàm ERC-20 mà selector chỉ ra. Chính mã của hợp đồng quyết định lệnh gọi thực sự làm gì.',
	TemplateSays:
		'“{intent}”: các đối số được giải mã theo hàm ERC-20 mà selector chỉ ra. Chính mã của hợp đồng quyết định lệnh gọi thực sự làm gì.',
	DescriptorSaysWithFieldsAttested:
		'“{intent}”, với các trường bên dưới. Đây là lời mô tả của bên phát hành tệp mô tả, áp lên các đối số của yêu cầu; lời này không suy ra từ mã của hợp đồng, dù một kiểm toán viên bạn tin tưởng đã chứng thực tệp mô tả.',
	DescriptorSaysAttested:
		'“{intent}”. Đây là lời mô tả của bên phát hành tệp mô tả, áp lên các đối số của yêu cầu; lời này không suy ra từ mã của hợp đồng, dù một kiểm toán viên bạn tin tưởng đã chứng thực tệp mô tả.',
	DescriptorSaysWithFields:
		'“{intent}”, với các trường bên dưới. Đây là lời mô tả của bên phát hành tệp mô tả, áp lên các đối số của yêu cầu; lời này không suy ra từ mã của hợp đồng, và chưa kiểm toán viên nào bạn tin tưởng chứng thực tệp mô tả.',
	DescriptorSays:
		'“{intent}”. Đây là lời mô tả của bên phát hành tệp mô tả, áp lên các đối số của yêu cầu; lời này không suy ra từ mã của hợp đồng, và chưa kiểm toán viên nào bạn tin tưởng chứng thực tệp mô tả.',
	NamesShownForAddresses:
		'Tên và ký hiệu token lấy từ chính hợp đồng của token, còn tên ENS lấy từ bản ghi phân giải ngược (reverse record) đã kiểm tra lại theo chiều xuôi: hợp đồng có thể tự nhận bất kỳ tên nào. Địa chỉ luôn hiển thị bên cạnh mỗi tên.',
	DescriptorAttested:
		'Kiểm toán viên {auditor} đã chứng thực tệp mô tả này (UID {uid}): chữ ký khôi phục ra đúng địa chỉ của kiểm toán viên, được ký trên đúng mã băm của tệp mô tả hiển thị ở đây, và EAS chưa ghi nhận lệnh thu hồi nào',
	NoTrustedAuditors:
		'Phần cài đặt của bạn chưa có kiểm toán viên nào, nên Elume chưa kiểm tra có ai chứng thực cho tệp mô tả này hay không. Hãy coi phần hiển thị là bản xem trước; thêm địa chỉ của một kiểm toán viên vào phần cài đặt để Elume kiểm tra chứng thực của kiểm toán viên đó.',
	DescriptorKeyDiffers:
		'Khóa định dạng (format key) của tệp mô tả là {key}, còn hàm trong ABI đã xác minh là {abi}: cùng selector nhưng khác kiểu dữ liệu, nên tệp mô tả hiển thị các byte này theo một kiểu dữ liệu không đúng với chúng.',
	RenderingMisreads:
		'Ở {path}: phần hiển thị theo tệp mô tả đọc ra {shown}, còn khi giải mã nghiêm ngặt thì đọc ra {strict}.',
	UnshownArgumentsInMessage:
		'{n|=1:Trường {paths} có|other:Các trường {paths} có} trong thông điệp, nhưng tệp mô tả không hiển thị và cũng không đánh dấu là ẩn.',
	UnshownArgumentsInCall:
		'{n|=1:Đối số {paths} có|other:Các đối số {paths} có} trong lệnh gọi, nhưng tệp mô tả không hiển thị và cũng không đánh dấu là ẩn; phần đối số đã giải mã trong mục kiểm tra hợp đồng hiển thị đủ mọi đối số.',
	CoverageButTrailing:
		'tệp mô tả hiển thị hoặc đánh dấu là ẩn mọi đối số của {whole}, nhưng không phần hiển thị nào cho thấy {bytes} byte nằm sau các đối số đó',
	TrailingBytesNoRendering:
		'Có {bytes} byte calldata nằm sau mọi đối số mà phần hiển thị đọc: mã tại địa chỉ đó có thể đọc chúng, và ở đây không có gì cho thấy chúng chứa gì.',
	CoverageComplete: 'tệp mô tả hiển thị hoặc đánh dấu là ẩn mọi đối số của {whole}',
	HiddenOnPurpose:
		'Trường {paths}: bên phát hành tệp mô tả đánh dấu là không bao giờ hiển thị, vì cho rằng không cần thiết.',
	// --- Thẻ: mã, mã nguồn, tên, hồ sơ ---
	CardHasCode: '{address}: có mã',
	CardNoCode: '{address}: không có mã',
	HasCode: 'có mã',
	NoCode: 'không có mã',
	SourcesReproduced: 'mã nguồn đã biên dịch lại tại đây',
	ChannelServesSources: '{channel} cung cấp mã nguồn đã xác minh',
	NoVerifiedSources: 'không tìm thấy mã nguồn đã xác minh',
	SourcesNotCheckedNoCode: 'chưa kiểm tra mã nguồn: địa chỉ không có mã',
	SourcesNotCheckedUnreadable: 'chưa kiểm tra mã nguồn: không đọc được mã',
	SourcesNotCheckedDelegated:
		'chưa kiểm tra mã nguồn: đây là tài khoản chạy mã của hợp đồng {delegate} theo EIP-7702 (mã của tài khoản là chỉ dấu ủy quyền 0xef0100…): mã nguồn của bên được ủy quyền nằm trên thẻ riêng',
	Name: '{name}',
	ProfileNotAskedNoExplorer: 'chưa hỏi: Elume không biết trình khám phá khối nào cho mạng này',
	ProfileAskedNoAnswerYet: 'đã hỏi ({url}), chưa có câu trả lời',
	ProfileAnswered: 'đã trả lời ({url})',
	ProfileAskedNoUsableAnswer: 'đã hỏi ({url}), không có câu trả lời dùng được',
	ProfileAskedHttp: 'đã hỏi ({url}), không có câu trả lời dùng được: HTTP {status}',
	// --- Danh sách ---
	OnBlockList:
		'địa chỉ này có trong danh sách chặn {title} do {publisher} công bố (mục ghi: {entry})',
	TokenListNamesTokenWithDecimals:
		'danh sách {title} của {publisher} ghi địa chỉ này là token {token} ({decimals} chữ số thập phân)',
	TokenListNamesTokenWithDecimalsS:
		'danh sách {title} của {publisher} ghi địa chỉ này là token {token} ({decimals} chữ số thập phân)',
	TokenListNamesToken: 'danh sách {title} của {publisher} ghi địa chỉ này là token {token}',
	TokenListNamesTokenS: 'danh sách {title} của {publisher} ghi địa chỉ này là token {token}',
	AllowListNames: 'danh sách {title} của {publisher} ghi địa chỉ này là {entry}',
	AllowListNamesS: 'danh sách {title} của {publisher} ghi địa chỉ này là {entry}',
	OnNoList: 'không có trong danh sách nào',
	ListNotLoaded: 'chưa kiểm tra: không tải được danh sách {title} ({why})',
	ListNotFetchedYet: 'chưa tải',
	ListNotFetchedForChain: 'chưa tải cho mạng có chain ID {chain}',
	ListTooManyEntries: 'nhiều hơn {n} mục',
	ListFileHttp: 'tệp {file}: HTTP {status}',
	ListFileTooLarge: 'tệp {file}: vượt giới hạn kích thước',
	ListFileNotJson: 'tệp {file}: không phải JSON',
	ListFileFailed: 'tệp {file}: {reason}',
	// --- Mã băm tóm tắt ---
	DigestOf: '{digest} ({covers})',
	CoversCalldataTo: 'calldata (gửi đến {to}), {bytes} byte',
	CoversCalldataCreation: 'calldata (tạo hợp đồng), {bytes} byte',
	CoversCallTo: 'lệnh gọi {n} (gửi đến {to}), {bytes} byte',
	CoversCallCreation: 'lệnh gọi {n} (tạo hợp đồng), {bytes} byte',
	CoversTypedData: 'dữ liệu có cấu trúc',
	CoversMessage: 'thông điệp, {bytes} byte',
	// --- Thời gian ---
	TimeAt: '{time} ({unix})',
	TimeLargestDate:
		'{time} ({unix}, giá trị lớn nhất của uint{bits}: đây là một thời điểm cụ thể, không phải “không bao giờ”)',
	TimeNeverLargest: 'không bao giờ (giá trị lớn nhất của uint{bits})',
	TimeNeverInPractice: '{time} ({unix}): trên thực tế là không bao giờ',
	TimeBeyond9999: '{n}, sau năm 9999: trên thực tế là không bao giờ',
	// --- Một lệnh gọi cấp gì, theo selector ---
	RawUnitsUnlimitedInEffect:
		'{n}, trên thực tế là không giới hạn số lượng (từ 2^128 đơn vị gốc trở lên)',
	RawUnits: '{n} đơn vị gốc',
	ExpiresEndOfBlock: 'cuối khối mà quyền này được cấp (expiration bằng 0)',
	Permit2At: 'Permit2 ({address})',
	NotPermit2At:
		'{address} (có các hàm của Permit2, nhưng không phải địa chỉ chính thức của Permit2)',
	DelegateScopeComet:
		'trong Compound III (Comet; allow nằm trong phần mở rộng CometExt), bên quản lý có thể rút và chuyển tài sản cơ sở và tài sản thế chấp của tài khoản, cũng như vay dựa trên tài khoản đó (hasPermission của Comet).',
	DelegateScopeMorpho:
		'trong Morpho Blue, địa chỉ được cấp quyền có thể rút tài sản đã gửi, vay và rút tài sản thế chấp thay cho tài khoản (_isSenderAuthorized của Morpho).',
	DelegateScopeAave:
		'trong Aave V3, bên được ủy quyền vay có thể vay dựa trên tín dụng của bên ủy quyền, tối đa số lượng đã ký (ủy quyền vay): khoản nợ thuộc về bên ủy quyền.',
	DelegateScopeUnknown:
		'bên được ủy quyền có thể làm gì ở đó (vay, rút, chuyển vị thế) là do mã của hợp đồng quyết định.',
	SetsAllowance:
		'Đặt hạn mức chi tiêu của địa chỉ {spender} đối với token của người gửi tại hợp đồng {contract} thành {amount}: địa chỉ này có thể chuyển token của người gửi, trong phạm vi hạn mức mới, vào bất kỳ lúc nào, cho đến khi dùng hết hạn mức hoặc quyền này được thu hồi.',
	RaisesAllowance:
		'Tăng hạn mức chi tiêu của địa chỉ {spender} đối với token của người gửi tại hợp đồng {contract} thêm {amount}: địa chỉ này có thể chuyển token của người gửi, trong phạm vi hạn mức mới, vào bất kỳ lúc nào, cho đến khi dùng hết hạn mức hoặc quyền này được thu hồi.',
	ApprovesCollection:
		'Cho phép địa chỉ {operator} chuyển mọi token mà người gửi nắm giữ tại hợp đồng {contract}, cả số đang có lẫn số nhận thêm về sau, cho đến khi quyền này được thu hồi.',
	MakesOwner:
		'Đặt địa chỉ {owner} làm chủ sở hữu của hợp đồng {contract}: chủ sở hữu được làm gì ở đó (nâng cấp hợp đồng, đặt tham số, chuyển tài sản hợp đồng đang giữ) là do mã của hợp đồng quyết định.',
	PointsAtNewCode:
		'Trỏ hợp đồng {contract} sang mã mới tại địa chỉ {code}: từ lúc đó trở đi, chính mã này quyết định hợp đồng {contract} làm gì.',
	MakesAdmin:
		'Đặt địa chỉ {admin} làm quản trị viên của hợp đồng {contract}, bên có quyền nâng cấp hợp đồng.',
	CreditDelegation:
		'Cho phép địa chỉ {delegatee} vay tối đa {amount} tài sản gốc của token nợ này dựa trên tín dụng của người gửi (ủy quyền vay Aave V3, approveDelegation trên hợp đồng {contract}, theo định nghĩa trong DebtTokenBase của Aave): khoản nợ thuộc về người gửi, còn tài sản vay được chuyển cho bên được ủy quyền vay.',
	SubmitsDelegateSignature:
		'Nộp chữ ký của địa chỉ {owner} cho phép địa chỉ {who} hành động thay cho tài khoản đó tại hợp đồng {contract} ({function}): {scope}',
	GrantsDelegate:
		'Cho phép địa chỉ {who} hành động thay cho người gửi tại hợp đồng {contract} ({function}): {scope}',
	GrantsRole:
		'Cấp cho địa chỉ {who} vai trò {role} tại hợp đồng {contract}: vai trò này cho phép làm gì là do mã của hợp đồng quyết định.',
	SendsRawUnits: 'Gửi {n} đơn vị gốc của token tại hợp đồng {contract} đến địa chỉ {recipient}.',
	SetsAllowanceByPermit:
		'Đặt hạn mức chi tiêu của địa chỉ {spender} đối với token của {senders|true:người gửi|false:địa chỉ {owner} (không phải người gửi)} tại hợp đồng {contract} thành {amount}, bằng một chữ ký permit do địa chỉ {owner} ký ({usable}): sau đó địa chỉ {spender} có thể chuyển số token đó vào bất kỳ lúc nào, cho đến khi dùng hết hạn mức hoặc quyền này được thu hồi.',
	SetsAllowanceByDaiPermit:
		'Đặt hạn mức chi tiêu của địa chỉ {spender} đối với token của {senders|true:người gửi|false:địa chỉ {owner} (không phải người gửi)} tại hợp đồng {contract} thành {amount}, bằng một chữ ký permit do địa chỉ {owner} ký ({usable}; permit kiểu allowed của DAI, không giới hạn số lượng): sau đó địa chỉ {spender} có thể chuyển số token đó vào bất kỳ lúc nào, cho đến khi dùng hết hạn mức hoặc quyền này được thu hồi.',
	UsableAnyTimeDai:
		'dùng được vào bất kỳ lúc nào: với DAI, expiry bằng 0 nghĩa là không bao giờ hết hạn',
	UsableUntil: 'dùng được đến {time}',
	SelfPermit:
		'Gọi hợp đồng {contract} để nộp chữ ký permit của người gửi (selfPermit) cho token tại địa chỉ {token}: hạn mức của hợp đồng {contract} đối với token đó của người gửi trở thành {amount}, cho đến khi dùng hết hoặc quyền này được thu hồi.',
	SelfPermitIfNecessary:
		'Gọi hợp đồng {contract} để nộp chữ ký permit của người gửi (selfPermit) cho token tại địa chỉ {token}: hạn mức của hợp đồng {contract} đối với token đó của người gửi trở thành {amount}, cho đến khi dùng hết hoặc quyền này được thu hồi (IfNecessary: chỉ khi hạn mức hiện tại đang thấp hơn mức đó; nếu không, hợp đồng không nộp gì và hạn mức giữ nguyên).',
	Permit2Approves:
		'Cho phép địa chỉ {spender} chuyển token của người gửi tại địa chỉ {token}, tối đa {amount}, qua hợp đồng {permit2}{until|TimeNeverLargest:; thời hạn: {until}|other:; quyền này dùng được đến {until}}. Permit2 chỉ chuyển một token khi người gửi đã cấp quyền cho Permit2 trên token đó.',
	Permit2SubmitsPermit:
		'Nộp lên hợp đồng {permit2} một chữ ký permit do địa chỉ {owner} ký ({deadline|TimeNeverLargest:thời hạn: {deadline}|other:dùng được đến {deadline}}): sau đó địa chỉ {spender} có thể chuyển token của {senders|true:người gửi|false:địa chỉ {owner} (không phải người gửi)} như sau: {allowances}. Permit2 chỉ chuyển một token khi chủ sở hữu token đã cấp quyền cho Permit2 trên token đó.',
	UpToAtUntil:
		'tối đa {amount} (token tại địa chỉ {token}){until|TimeNeverLargest:; thời hạn: {until}|other:, dùng được đến {until}}',
	Permit2MovesUnderAllowances:
		'Gọi hợp đồng {permit2} để chuyển {moves}, trong phạm vi các hạn mức mà Permit2 đang giữ cho bên gọi.',
	Permit2MovesBySignature:
		'Gọi hợp đồng {permit2} để chuyển {moves}, bằng một chữ ký do chủ sở hữu ký.',
	MovesFromSender: '{amount} (token tại địa chỉ {token}) từ người gửi đến địa chỉ {to}',
	MovesFrom: '{amount} (token tại địa chỉ {token}) từ địa chỉ {from} đến địa chỉ {to}',
	MovesAt: 'Tại hợp đồng {contract}, chuyển {what} từ địa chỉ {from} đến địa chỉ {to}.',
	AmountOfTokenId: '{n} token mang ID {id}',
	TokenId: 'token ID {id}',
	RawUnitsOrTokenId: '{id} đơn vị gốc (hoặc token ID {id})',
	BySelector:
		'{what} Hàm được nhận diện qua selector 4 byte là {signature}; một hàm khác có thể dùng chung selector này, và chính mã của hợp đồng quyết định hàm làm gì.',
	InCallsBySelector:
		'Trong {path}: {what} Hàm được nhận diện qua selector 4 byte là {signature}; một hàm khác có thể dùng chung selector này, và chính mã của hợp đồng quyết định hàm làm gì.',
	InnerCall: 'lệnh gọi bên trong số {n} ({signature})',
	// --- Hình dạng của yêu cầu ---
	AddressIfIncluded: '{address} (nếu giao dịch được đưa vào khối)',
	CreateAddressNoSender: 'chưa biết: yêu cầu không ghi người gửi',
	CreateAddressNoNonce: 'chưa biết: địa chỉ phụ thuộc vào nonce, còn yêu cầu để ví tự đặt nonce',
	PlainTransferByShape:
		'Không có calldata, nên không có hàm nào được gọi. Nếu người nhận là một hợp đồng, mã receive hoặc fallback của nó vẫn chạy; Elume chưa kiểm tra điều này.',
	CallsFunctionOn:
		'Gọi hàm {selector} trên địa chỉ {to}. Phần kiểm tra hợp đồng bên dưới nhận diện hàm và giải mã đối số khi có thể; mục ERC-7730 cho thấy tệp mô tả (nếu có) trình bày chúng ra sao.',
	CallsFunctionOnRecipient:
		'Gọi hàm {selector} trên người nhận. Phần kiểm tra hợp đồng bên dưới nhận diện hàm và giải mã đối số khi có thể; mục ERC-7730 cho thấy tệp mô tả (nếu có) trình bày chúng ra sao.',
	CallWithoutSelector:
		'Calldata ngắn hơn 4 byte, nên không chỉ ra hàm nào; mã fallback của người nhận sẽ nhận calldata này.',
	DeploymentInitCode:
		'Không có người nhận, nên calldata được dùng làm init code cho một hợp đồng mới. Elume chưa xem xét hợp đồng đó làm gì.',
	// --- Phần tóm tắt ---
	NotReducedToItems:
		'Phần này không tóm gọn được thành các mục: báo cáo đầy đủ bên dưới cho biết những gì đã biết về phần này.',
	ItemsFromRequestData:
		'Mô phỏng không cho thấy phần này, nên các mục ở đây là những gì dữ liệu của yêu cầu ghi, không phải những gì lần chạy cho thấy.',
	BackNotSplitPerItem:
		'Lệnh đưa ra {given} mục cùng lúc để đổi lấy một mục trả cho người tạo lệnh: phần nhận về không chia theo từng mục đưa ra, nên được liệt kê trong lệnh ở trên, không đi kèm từng mục ở đây.',
	// --- Chữ ký ---
	TokenHonoursPermitUnchecked:
		'Elume chưa kiểm tra hợp đồng xác minh chữ ký có thực hiện đúng đặc tả EIP-2612 hay không; điều đó do mã của hợp đồng quyết định.',
	// --- Hạn mức mà một lần chạy dùng đến ---
	OnlyLosesAssets:
		'Theo những gì lần chạy quan sát được, {account} chỉ mất tài sản (không tính gas). Một khoản thanh toán hay một món quà trông như vậy, và một yêu cầu chuyển tài sản đến nơi người ký không định chuyển tới cũng trông như vậy: hãy kiểm tra tài sản được chuyển đến đâu.',
	AllowanceLeftNotDetermined:
		'Trong lần chạy này, địa chỉ {owner} đã cấp cho địa chỉ {spender} hạn mức đối với token {token}, rồi địa chỉ {spender} chuyển token theo hạn mức đó: phần hạn mức còn lại chưa xác định được, vì allowance() của token không trả lời sau các lệnh gọi.',
	// --- Kiểm tra hợp đồng ---
	SelectorNotInAbi:
		'Selector {selector} không có trong ABI ở trên. Lệnh gọi có thể đi đến đoạn mã mà lần kiểm tra này chưa nhận diện (một proxy tùy chỉnh, hoặc một hàm fallback).',
	NotAContract:
		'RPC không trả về mã nào tại địa chỉ này ở khối đã đọc: hiện không có hàm nào chạy ở đó và calldata chỉ là dữ liệu; về sau vẫn có thể triển khai mã tại đó. Elume không tra cứu gì thêm.',
	// --- Những gì mô phỏng chưa mô hình hóa ---
	SafeExecViaExecTransaction:
		'Chạy như thể người ký gọi execTransaction của Safe, nên chính mã của Safe thực hiện lệnh gọi như trên chuỗi (msg.sender là Safe; một DELEGATECALL chạy mã của hợp đồng đích trong chính ngữ cảnh của Safe). Người ký đóng vai người thực thi: ở đây tx.origin và bên gọi execTransaction là người ký, và nếu người thực thi là người khác, một guard giới hạn người thực thi có thể cho kết quả khác. Lần chạy không gửi kèm ETH: nếu người thực thi gửi kèm, số ETH đó cộng thêm vào số tài sản Safe có để dùng cho lệnh gọi.',
	ApprovalsAsApprovedHashes:
		'Xác nhận của các chủ sở hữu được đưa vào dưới dạng chữ ký approved-hash của Safe (v = 1); giao dịch thật mang chữ ký riêng của họ. Các bước kiểm tra của Safe xử lý hai loại như nhau; một guard kiểm tra các byte chữ ký sẽ thấy byte khác ở đây.',
	SafeExecDirect:
		'Chạy như thể Safe gọi trực tiếp hợp đồng đích: msg.sender là Safe, như trên chuỗi; ở đây tx.origin là Safe chứ không phải người thực thi. Những bước không chạy: kiểm tra chữ ký của các chủ sở hữu và ngưỡng chữ ký, kiểm tra nonce, các bước kiểm tra của guard trước và sau lệnh gọi, và mọi khoản hoàn phí gas (gasPrice). Chính mã của Safe cũng không chạy; lệnh gọi được thực hiện như cách Safe 1.3.0 và 1.4.1 thực hiện (theo mã nguồn đã công bố của chúng).',
	NewContractNotExamined:
		'Elume chỉ hiển thị kích thước mã của hợp đồng này, chưa kiểm tra mã làm gì và có khớp với mã nguồn đã công bố nào không.',
	UserOpExecutionContext:
		'EntryPoint gọi tài khoản (msg.sender, như với một UserOperation thật), nhưng ở đây tx.origin là EntryPoint chứ không phải bundler, và lần chạy không áp dụng callGasLimit.',
	RunThroughEntryPoint:
		'Gửi như cách bundler gửi: handleOps với đúng UserOperation này, từ một bundler giả lập đồng thời là bên thụ hưởng, nên bước kiểm tra hợp lệ của EntryPoint (chữ ký, nonce, khoản trả trước, paymaster), phần thực thi và postOp đều chạy như trên chuỗi. Lần chạy tính giá gas với phí cơ bản bằng 0, nên phí phải trả trên chuỗi sẽ khác; Elume không chạy các UserOperation khác trong cùng bundle.',
	RefusedThenRunDirectly:
		'EntryPoint đã từ chối UserOperation này (xem phần kiểm tra hợp lệ): nếu gửi nguyên trạng, UserOperation này sẽ không được thực thi, trừ khi phần thất bại ở đây phụ thuộc vào thứ mà chỉ bundler mới cung cấp. Phần hiển thị là lệnh gọi của tài khoản được chạy trực tiếp, không qua validateUserOp, khoản trả trước hay paymaster: đó là những gì lệnh gọi sẽ làm nếu được thực thi, không phải những gì việc gửi UserOperation này làm.',
	FailingOperationStillIncluded:
		'Khi lệnh gọi của tài khoản thất bại, EntryPoint vẫn đưa UserOperation vào khối và tài khoản (hoặc paymaster của nó) vẫn trả phí; chỉ tác động của lệnh gọi được hoàn tác.',
	// --- Giao dịch nhập bằng mã băm hoặc liên kết ---
	RpcYours: 'RPC tùy chỉnh của bạn ({host})',
	RpcRelay: 'relay của Elume',
	RpcPublic: 'RPC công khai ({host})',
	NetworkById: 'có chain ID {id}',
	NetworkByIdListed: 'mạng có chain ID {id}',
	LinkTestnet:
		'Trang {host} thuộc mạng {network}, một mạng thử nghiệm mà Elume không chạy. Elume không tìm giao dịch của mạng này trên bất kỳ mạng nào khác.',
	LinkUserOperation:
		'Trang {host} dẫn đến một UserOperation ERC-4337: mã băm của nó không phải mã băm giao dịch, và Elume chưa tra cứu UserOperation. Để giải thích giao dịch bundle chứa UserOperation này, hãy dán mã băm của giao dịch đó.',
	LinkSafeTransaction:
		'Trang {host} dẫn đến một giao dịch Safe: mã băm của nó là mã băm riêng của Safe, không phải của một giao dịch trên chuỗi, và Elume chưa tra cứu loại này. Hãy dán yêu cầu ký giao dịch đó, hoặc mã băm của giao dịch đã thực thi nó.',
	LinkNetworkNotRun: 'Trang {host} ghi mạng có chain ID {chain}, một mạng mà Elume không chạy.',
	LinkNotATransaction:
		'Trang {host} là một trình khám phá khối mà Elume biết, nhưng liên kết này không trỏ đến một giao dịch: hãy dán liên kết đến một giao dịch (…/tx/0x…), hoặc mã băm của giao dịch đó.',
	LinkHostUnknown:
		'Elume không biết trang {host} trong liên kết, nên không dựa vào trang này để xác định mạng.',
	LinkNamesNoNetwork: 'Liên kết ({host}) không ghi mạng nào.',
	LinkUnknownNetwork:
		'Liên kết ({host}) ghi mạng {name}, một tên mà Elume không biết: Elume không dựa vào liên kết này để xác định mạng.',
	TxProbing:
		'Đang tìm giao dịch {hash} qua relay của Elume trên {n} mạng mà relay phục vụ (đến giờ đã có {answered} mạng trả lời)…',
	TxFetching: 'Đang tìm giao dịch {hash} trên mạng {network}…',
	TxNotFound:
		'Trên mạng {network}, {rpc} trả lời là không có giao dịch nào mang mã băm {hash}. Giao dịch có thể nằm trên mạng khác, chưa được node này thấy, đã bị loại hoặc bị thay thế (đây là góc nhìn của mempool, không node nào lưu lại như một dữ kiện), hoặc đây hoàn toàn không phải mã băm giao dịch: có thể là mã băm của một UserOperation, một giao dịch Safe, một thông điệp hay một khối.',
	TxNotFoundMaybeUserOperation:
		'Trang {host} cũng hiển thị UserOperation ERC-4337 theo mã băm trên trang giao dịch: đây có thể là một UserOperation, và Elume chưa tra cứu UserOperation.',
	TxIsBlockHash:
		'Đây là mã băm của khối {block} trên mạng {network}, không phải của một giao dịch.',
	TxNotOnRelay:
		'Relay của Elume không tìm thấy giao dịch nào mang mã băm này trên {n} mạng mà relay phục vụ ({networks}). Hãy chọn mạng để tìm: Elume sẽ tìm qua các RPC của mạng đó.',
	TxRelayIncomplete:
		'Relay của Elume đã nhận câu trả lời từ {answered} trong {n} mạng mà relay phục vụ và không tìm thấy giao dịch nào mang mã băm này trên các mạng đó; còn {unanswered} mạng không trả lời. Hãy chọn mạng để tìm.',
	TxOnSeveral:
		'Có giao dịch mang mã băm này trên {n} mạng: {networks}. Cùng một mã băm có thể có trên nhiều mạng (một giao dịch ký không kèm chain ID rồi được phát lại; một lần triển khai không cần khóa riêng, keyless deployment): hãy chọn giao dịch cần giải thích.',
	TxLookupFailed: 'Không đọc được giao dịch {hash} trên mạng {network}: {why}',
	TxNotRequestDeposit:
		'Một khoản nạp mà chuỗi tạo ra từ L1 (loại {kind}): không ai ký nó trên chuỗi này, nên không có yêu cầu nào để giải thích. Elume chỉ hiển thị biên nhận giao dịch.',
	TxNotRequestSystem:
		'Một giao dịch do chính chuỗi tạo ra (loại {kind}): không ai ký nó, nên không có yêu cầu nào để giải thích. Elume chỉ hiển thị biên nhận giao dịch.',
	TxNotRequestTempo:
		'Một giao dịch Tempo (loại 0x76: một loạt lệnh gọi với quy tắc phí riêng), loại mà Elume chưa dựng lại được: Elume chỉ hiển thị biên nhận giao dịch.',
	TxNotRequestUnknown:
		'Một giao dịch loại {kind}, loại mà Elume không dựng lại: Elume chỉ hiển thị biên nhận giao dịch.',
	TxNotRebuilt: 'Không thể dựng lại giao dịch mà {rpc} trả về thành một yêu cầu: {why}',
	MinedSucceeded:
		'Thành công: ở khối {block}, giao dịch thứ {position} trong {count} giao dịch, lúc {time}.',
	MinedFailed:
		'Thất bại (revert): ở khối {block}, giao dịch thứ {position} trong {count} giao dịch, lúc {time}. Một giao dịch thất bại không thay đổi gì ngoài nonce và số dư của người gửi (phần phí).',
	MinedReceiptUnread:
		'Ở khối {block}, giao dịch thứ {position} trong {count} giao dịch, lúc {time}; không đọc được biên nhận giao dịch, nên chưa biết giao dịch có thành công hay không: {why}',
	MinedPending:
		'Chưa vào khối, theo câu trả lời của {rpc} (khối mới nhất của nó: {head}). Elume giải thích giao dịch như thể gửi ngay bây giờ.',
	MinedFee: 'Phí đã trả: {fee} ({gas} gas với giá {price} mỗi gas).',
	MinedFeeL1: 'Phí đã trả: {fee} ({gas} gas với giá {price} mỗi gas, cộng phí dữ liệu L1 {l1}).',
	MinedConfirmations: 'Đã có {n} khối sau nó, tính đến khối {head}.',
	MinedFrom: 'Theo câu trả lời của {rpc}: giao dịch và biên nhận giao dịch.',
	MinedSenderIsCoinbase:
		'Người gửi {sender} cũng là bên nhận phí của khối này (coinbase), theo header của khối.',
	MinedPre155:
		'Ký không kèm chain ID (kiểu trước EIP-155): giao dịch hợp lệ trên mọi mạng chấp nhận kiểu này; mạng hiển thị ở đây là mạng Elume tìm thấy giao dịch.',
	MinedRebuilt:
		'Yêu cầu bên dưới được dựng lại từ giao dịch {hash} theo dữ liệu {rpc} trả về: người gửi, người nhận, giá trị, dữ liệu, giới hạn gas và nonce, cùng danh sách truy cập (access list), các mã băm blob và các bản ủy quyền EIP-7702 nếu có.',
	MinedArbitrumGas:
		'Giới hạn gas dựng lại là phần dành cho thực thi: giới hạn gas {limit} của giao dịch trừ đi {l1} gas mà biên nhận ghi là dành cho dữ liệu L1.',
	MinedBundle:
		'Giao dịch này là một bundle gồm {n} UserOperation (ERC-4337 handleOps): phần giải thích bên dưới là lệnh gọi của bundler. Muốn giải thích một UserOperation, cần chính yêu cầu của nó; Elume chưa hỗ trợ tra cứu UserOperation theo mã băm.',
	MinedFeeNotIncluded:
		'Số dư trong lần chạy lại chưa trừ phí; phí đã trả lấy theo biên nhận giao dịch.',
	MinedFeeNotIncludedBlob:
		'Số dư trong lần chạy lại chưa trừ phí gas (phí đã trả lấy theo biên nhận giao dịch), nhưng đã trừ phí blob, vì lần chạy có thu khoản phí này.',
	MinedLaterNotChecked:
		'Những gì giao dịch để lại lấy theo lần chạy lại, tại thời điểm ngay trước khi giao dịch vào khối; Elume không kiểm tra xem hôm nay những điều đó còn hiệu lực hay không.',
	MomentBeforeApplied:
		'Chạy lại ngay trước giao dịch này: trạng thái sau khối {parent}, đã áp dụng {n} giao dịch đứng trước nó trong khối {block}, theo bản ghi thực thi của khối mà {rpc} cung cấp.',
	MomentBeforeFirst:
		'Chạy lại ngay trước giao dịch này, giao dịch đầu tiên trong khối {block}: trạng thái sau khối {parent}, không có giao dịch nào trước nó cần áp dụng.',
	MomentBeforeNotApplied:
		'Chạy lại ở đầu khối {block}, không phải ngay trước giao dịch này: lần chạy lại không áp dụng những thay đổi của {n} giao dịch đứng trước giao dịch này trong khối đó ({why}).',
	MomentBeforeUnread: 'Không đọc được trạng thái ngay trước giao dịch này: {why}',
	MomentNow:
		'Chạy lại trên trạng thái mới nhất (khối {block}) như thể cùng lệnh gọi đó được gửi ngay bây giờ.',
	NowPreface: `Giao dịch này đã vào khối (khối {block}; trên chuỗi, giao dịch {status}). Nonce {nonce} của giao dịch đã được dùng, nên không thể gửi lại nguyên trạng; ${NOW_REPEAT}`,
	NowPrefaceNext: `Giao dịch này đã vào khối (khối {block}; trên chuỗi, giao dịch {status}). Nonce {nonce} của giao dịch đã được dùng (nonce tiếp theo của người gửi là {next}), nên không thể gửi lại nguyên trạng; ${NOW_REPEAT}`,
	NowAuthorizations:
		'Giao dịch có {n} bản ủy quyền được ký cho những nonce nay đã dùng: giao thức bỏ qua các bản ủy quyền như vậy, nên lần chạy không áp dụng chúng, dù giao dịch gốc đã áp dụng.',
	MinedOriginal: 'Trên chuỗi, giao dịch gốc {status} (biên nhận giao dịch).',
	RerunAgrees: 'Lần chạy lại {status}, giống giao dịch trên chuỗi (biên nhận giao dịch).',
	RerunNotReproduced:
		'Trên chuỗi, giao dịch {chain}; lần chạy lại ở đây {run}: lần chạy lại không lặp lại đúng giao dịch này, nên Elume không trình bày những gì lần chạy lại chuyển đi như điều đã xảy ra.',
	RerunGasSame: 'Gas {gas}, khớp với biên nhận giao dịch.',
	RerunGasDiffers:
		'Gas khác nhau: ở đây {run}, trên chuỗi {chain}. Trạng thái hoặc quy tắc ở đây không giống hệt chuỗi, nên lần chạy lại không hoàn toàn chính xác.',
	RerunGasNotCompared: 'Elume không so gas với biên nhận giao dịch: {why}.',
	ListNoEntriesForChain:
		'đã tải, nhưng không có mục nào cho mạng có chain ID {chain}: trên mạng đó danh sách này không kiểm tra được gì',
	DelegateScopeVenus:
		'trong Venus, một bên được ủy quyền mà tài khoản đã cho phép có thể vay thay cho tài khoản, khoản nợ thuộc về tài khoản còn tiền vay trả cho bên được ủy quyền (borrowBehalf), và rút các tài sản tài khoản đã gửi, trả cho bên được ủy quyền (redeemBehalf, redeemUnderlyingBehalf): bên đó có thể lấy đi tài sản thế chấp và để lại khoản nợ cho tài khoản (mã thị trường của Venus kiểm tra comptroller.approvedDelegates).',
	GapRpcFailed: '{method}: {why}'
} satisfies Templates;
