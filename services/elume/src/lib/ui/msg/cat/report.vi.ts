/**
 * Thông điệp của lõi, phần báo cáo: hình dạng của yêu cầu, chữ ký, UserOperation, ủy quyền
 * EIP-7702. Gộp vào `VI` (`../vi.ts`). Tệp này chỉ người viết bản tiếng Việt sửa (docs/locales.md).
 *
 * Chain* là cụm danh từ đứng sau “trên”: “trên mọi mạng (chain ID 0)”, “trên mạng có chain ID 1”.
 * Tiếng Việt không có số nhiều: “{n} byte”; chỗ tiếng Anh chọn “is/are” thì bản này chọn “Địa chỉ”
 * hay “Các địa chỉ” trước danh sách.
 */
import type { MsgKey, Template } from '../types.ts';

export const VI_REPORT = {
	EnvelopeReadAsTransaction: 'không có: xem là một giao dịch vì có trường {fields}',
	EnvelopeReadAsTypedData: 'không có: xem là dữ liệu có cấu trúc EIP-712 vì có trường {fields}',
	EnvelopeReadAsUserOperation: 'không có: xem là một UserOperation ERC-4337 vì có trường {fields}',
	EnvelopeReadAsSafeExport:
		'không có: xem là một giao dịch Safe (dạng giao diện của Safe xuất ra) vì có trường {fields}',
	EnvelopeReadAsAuthorization: 'không có: xem là một bản ủy quyền EIP-7702 vì có trường {fields}',
	EnvelopeReadAsAuthorizationList:
		'không có: xem là một danh sách bản ủy quyền EIP-7702 gồm một mục vì có trường {fields}',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: 'chưa đặt',
	ByteCount: '{n} byte',
	ByteCountSelector: '{bytes} (selector {selector})',
	BroadcastNotStated:
		'không nêu: một đối tượng giao dịch đơn thuần không cho biết sẽ được gửi đi hay chỉ được ký',
	BroadcastYes: 'có: ký và gửi lên mạng',
	BroadcastNo: 'không: chỉ ký; ai nhận được giao dịch đã ký có thể gửi nó lên mạng sau',
	ToNoRecipient: 'không có (không có trường người nhận)',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: '{amount} coin gốc của mạng (18 chữ số thập phân)',
	AuthorizationDelegateOnEvery:
		'ủy quyền tài khoản cho hợp đồng {address} trên mọi mạng (chain ID 0)',
	AuthorizationDelegateOnChain:
		'ủy quyền tài khoản cho hợp đồng {address} trên mạng có chain ID {id}',
	AuthorizationDelegateOnUnstated:
		'ủy quyền tài khoản cho hợp đồng {address} trên một mạng mà bản ủy quyền không nêu',
	AuthorizationClearOnEvery: 'xóa ủy quyền của tài khoản (địa chỉ 0) trên mọi mạng (chain ID 0)',
	AuthorizationClearOnChain: 'xóa ủy quyền của tài khoản (địa chỉ 0) trên mạng có chain ID {id}',
	AuthorizationClearOnUnstated:
		'xóa ủy quyền của tài khoản (địa chỉ 0) trên một mạng mà bản ủy quyền không nêu',
	TxTypeNotStated: 'Không có trường type và không có trường riêng của loại nào: ví sẽ quyết định.',
	TxTypeFromGasPrice: 'Lấy từ “type”, hoặc từ “gasPrice”.',
	TxTypeFromAccessList: 'Lấy từ “type”, hoặc từ “accessList”.',
	TxTypeFromFeeFields: 'Lấy từ “type”, hoặc từ các trường phí của EIP-1559.',
	TxTypeFromBlobFields: 'Lấy từ “type”, hoặc từ các trường blob.',
	TxTypeFromAuthorizationList: 'Lấy từ “type”, hoặc từ danh sách bản ủy quyền.',
	CallSummary: 'đến {to} · giá trị {value} · calldata {calldata}',
	TypedDataFlatV1: 'một danh sách phẳng các giá trị có kiểu (v1)',
	SignerNotStated: 'không nêu',
	ContentUtf8Text: 'văn bản UTF-8',
	ContentBytesNotText: 'các byte không phải văn bản đọc được, {bytes}',
	TupleUnsigned: 'không có: tuple vẫn chưa được ký',
	SignatureIsAnothers:
		'Chữ ký của tuple khôi phục ra địa chỉ {who}, không phải tài khoản được yêu cầu ký: tuple này ủy quyền tài khoản của địa chỉ {who}.',
	SignedAuthorizationDoes:
		'Một khi đã ký, tuple này là một quyền mà bất kỳ ai nắm giữ đều có thể đưa vào một giao dịch EIP-7702 (loại 4), do bất kỳ tài khoản nào gửi: khi đó giao thức đặt mã của tài khoản người ký thành mã của bên được ủy quyền, và mã đó kiểm soát mọi thứ tài khoản nắm giữ, cho đến khi một bản ủy quyền khác thay thế.',
	WhatAcceptsSignature:
		'Đoạn mã hay dịch vụ nào nhận chữ ký thông điệp thì nơi đó kiểm tra chữ ký; yêu cầu không nói là nơi nào, nên chưa xác định được chữ ký này sẽ được chấp nhận với ý nghĩa gì.',
	WhereSignatureUsed:
		'Trong chữ ký thông điệp không có gì gắn nó với một trang web, hợp đồng hay mạng nào, trừ khi nội dung thông điệp ghi như vậy; từ yêu cầu, chưa xác định được chữ ký sẽ được dùng ở đâu.',
	SubmittedNotStated: 'không nêu: UserOperation được dán riêng lẻ',
	SubmittedToBundler: 'eth_sendUserOperation (RPC của bundler)',
	SubmittedAsTypedData: 'một chữ ký EIP-712 trên UserOperation',
	TreatedAsUserOperation:
		'Kiểu chính {primary} là một định dạng ký đã biết cho UserOperation ERC-4337 (EntryPoint v0.8 trở lên, hoặc module 4337 của Safe), nên Elume phân loại theo những gì UserOperation sẽ làm. Việc này chỉ dựa vào tên và các trường của kiểu.',
	DeploysAccountYes: 'có (initCode / factory đã được đặt)',
	DeploysAccountEip7702:
		'không: initCode là dấu hiệu EIP-7702 (EntryPoint v0.8 trở lên), nên tài khoản gửi là một tài khoản EIP-7702',
	DeploysAccountNo: 'không',
	FactoryChoosesAccount:
		'EntryPoint gọi factory và yêu cầu factory tạo đúng tài khoản gửi ghi ở đây; factory có làm vậy hay không là tùy mã của factory, và phần mô phỏng bên dưới chạy mã đó.',
	EntryPointCanonical:
		'Địa chỉ này trùng với một bản triển khai EntryPoint chính thức. Elume chưa xác minh hợp đồng tại địa chỉ này trên mạng này có đúng là bản triển khai đó hay không.',
	EntryPointUnrecognized:
		'Địa chỉ {address} không thuộc các bản triển khai EntryPoint chính thức (v0.6 đến v0.9). Elume chưa nhận diện được đoạn mã sẽ kiểm tra tính hợp lệ của UserOperation này.',
	EntryPointNotStated: 'Yêu cầu không ghi EntryPoint, nên chưa biết phiên bản.',
	AccountCallInterpretedByCode:
		'callData do mã của tài khoản thông minh diễn giải, và mã này khác nhau tùy từng loại tài khoản; bên dưới chỉ hiển thị nội dung này nếu sổ đăng ký ERC-7730 có mô tả loại tài khoản đó.',
	BadChecksum:
		'{n|=1:Địa chỉ {addresses}|other:Các địa chỉ {addresses}} được viết lẫn chữ hoa và chữ thường, nhưng không khớp checksum EIP-55: gõ nhầm hoặc sửa tay có thể gây ra việc này. Elume đọc địa chỉ theo các chữ số hex; chưa biết đó có đúng là địa chỉ được nhắm tới hay không.',
	DuplicateKeys:
		'{n|=1:Tên trường {keys}|other:Các tên trường {keys}} xuất hiện hai lần trong cùng một đối tượng của JSON dữ liệu có cấu trúc. Trình phân tích JSON chỉ giữ một trong hai (phần lớn giữ giá trị sau, như ở đây), nên những gì một trang web hiển thị và những gì ví ký có thể khác nhau.',
	HiddenCharacters:
		'Nội dung có {points}: những ký tự vô hình hoặc làm đảo chiều hiển thị văn bản, nên những gì màn hình hiển thị có thể khác với những gì được ký.',
	NoteParamsSwapped:
		'Địa chỉ người ký và dữ liệu nằm đảo chỗ so với đặc tả của phương thức. Các ví chấp nhận thứ tự này, dù đặc tả quy định ngược lại.',
	NoteNoDomainSeparator:
		'eth_signTypedData v1 không gắn chữ ký với ứng dụng, hợp đồng hay mạng nào: nơi nào chấp nhận các trường này cũng sẽ chấp nhận chữ ký này.',
	NoteDomainWithoutChainId:
		'Chữ ký không gắn với một mạng cụ thể và có thể được phát lại (replay) trên các mạng khác.',
	NoteLooksLikeHash:
		'Không đọc được 32 byte cần ký. Nếu đó là một mã băm, nó có thể là mã băm của bất cứ thứ gì, kể cả một giao dịch.',
	NoteBlindSigning:
		'eth_sign yêu cầu ký 32 byte mà yêu cầu không thể cho thấy ý nghĩa. Đặc tả JSON-RPC và geth thêm "\\x19Ethereum Signed Message:\\n32" vào trước khi ký; một số ví ký nguyên các byte đó, và một mã băm thô được ký theo cách này có thể là mã băm của một giao dịch. Từ yêu cầu, chưa xác định được ví này làm theo cách nào, cũng như các byte đó cho phép điều gì.',
	NoteDelegatesAccount:
		'Giao dịch mang các bản ủy quyền EIP-7702: mỗi bản ủy quyền mà giao thức áp dụng sẽ đặt mã tài khoản của người ký thành hợp đồng được liệt kê, và từ đó hợp đồng này kiểm soát mọi thứ tài khoản đó nắm giữ. Bên dưới có ghi từng bản ủy quyền có được áp dụng hay không.',
	AuthorizationNWouldBeSkipped:
		'Giao thức sẽ bỏ qua ủy quyền {n}: {why}. Ủy quyền này không dẫn đến ủy quyền tài khoản nào.',
	AuthorizationWouldBeSkipped:
		'Giao thức sẽ bỏ qua ủy quyền này: {why}. Ủy quyền này không dẫn đến ủy quyền tài khoản nào.',
	AuthorizationNUndetermined: 'Ủy quyền {n}: {why}.',
	AuthorizationUndetermined: '{why}.',
	TupleParityNot01: 'y parity của nó là {parity}, không phải 0 hoặc 1',
	TupleHighS:
		'giá trị s của nó nằm ở nửa trên của bậc đường cong, điều mà EIP-7702 từ chối (EIP-2)',
	TupleRsOutOfRange: 'r hoặc s của nó bằng 0 hoặc không nhỏ hơn bậc đường cong',
	TupleParityInvalid: 'y parity của nó không phải 0 hoặc 1',
	TupleNoKey: 'chữ ký của nó không khôi phục ra khóa nào',
	TupleIncomplete: 'chữ ký của nó chưa đủ (cần cả r, s và yParity)',
	TupleRsTooLong: 'r hoặc s của nó dài hơn 32 byte',
	TupleAddressInvalid: 'trường address của nó không phải một địa chỉ',
	TupleNoNonce:
		'yêu cầu không ghi nonce của nó, mà nonce nằm trong phần được ký: không thể khôi phục ai đã ký',
	TupleNonceTooLarge: 'nonce của nó vượt quá 64 bit',
	TupleNonceMax: 'nonce của nó là 2^64 − 1, giá trị mà EIP-7702 từ chối',
	TupleNoChainId:
		'yêu cầu không ghi chainId của nó, mà chainId nằm trong phần được ký: không thể khôi phục ai đã ký',
	TupleOtherChain:
		'nó được ký cho mạng có chain ID {signed}, còn giao dịch dành cho mạng có chain ID {tx}',
	TupleChainUnnamed: 'nó được ký cho mạng có chain ID {signed}, còn giao dịch không ghi mạng nào',
	TupleNonceNotCurrent:
		'nó được ký cho nonce {signed}, còn nonce của tài khoản tại khối {block} là {current}: {sender|true:chính tài khoản đó gửi giao dịch này, nên tuple phải mang {need}|false:tuple phải mang {need}}',
	SiweAccountNotSigner:
		'Thông điệp ghi {account} là tài khoản đăng nhập, còn yêu cầu đề nghị {signer} ký: chữ ký sẽ là của {signer}, trên một thông điệp ghi tên một tài khoản khác.',
	NoCodeSoNoGrant:
		'Tại khối {block}, địa chỉ được gọi không có mã, nên lệnh gọi không chạy gì ở đó và không cấp quyền hay chuyển đi thứ gì. Nếu đọc theo hàm mà dữ liệu của nó nêu, nó sẽ là: {reading}'
} satisfies Partial<Record<MsgKey, Template>>;
