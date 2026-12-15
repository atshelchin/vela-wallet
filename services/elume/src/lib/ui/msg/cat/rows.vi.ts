/**
 * Thông điệp của lõi, phần rows: mẫu câu tiếng Việt của từng id. Gộp vào `VI` (`../vi.ts`), nơi
 * `satisfies Templates` buộc mỗi id đều có câu tiếng Việt. Chỉ người viết bản tiếng Việt sửa tệp
 * này (docs/locales.md).
 *
 * Thời điểm lấy từ chữ ký (`until`, `deadline`) đến dưới dạng một cụm lồng và có thể là “không bao
 * giờ (…)”, nên đứng sau “thời hạn:”, không sau “đến”. Mỗi giá trị trích dẫn có danh từ đứng trước
 * (“địa chỉ {to}”, “token {token}”); không chữ nào dính sau một giá trị.
 */
import type { MsgKey, Template } from '../types.ts';

export const VI_ROWS = {
	ElumeTokenList: 'danh sách token của Elume ({issuer})',
	TemplateUnlimitedInEffect: 'trên thực tế là không giới hạn ({amount})',
	TemplateUsesOwn: 'số lượng hiển thị theo số chữ số thập phân của chính token',
	TemplateUsesListed:
		'số lượng hiển thị theo danh sách (chưa biết số chữ số thập phân của chính token)',
	TemplateSymbolDiffers:
		'{per^} ghi ký hiệu của token là {listed}; còn symbol() của chính token trả về {own}. Elume giữ lại cả hai; {uses}.',
	TemplateDecimalsDiffers:
		'{per^} ghi số chữ số thập phân của token là {listed}; còn decimals() của chính token trả về {own}. Elume giữ lại cả hai; {uses}.',
	UnixTimeRaw: 'thời gian Unix {n}',
	TemplateSend: 'gửi {amount} đến địa chỉ {to}',
	TemplateSendFrom: 'gửi {amount} từ địa chỉ {from} đến địa chỉ {to}',
	TemplateAllow: 'cho phép địa chỉ {spender} chi tiêu {amount}',
	TemplateRaise: 'tăng hạn mức chi tiêu của địa chỉ {spender} thêm {amount}',
	TemplateLower: 'giảm hạn mức chi tiêu của địa chỉ {spender} đi {amount}',
	TemplatePermit:
		'gửi lên permit do địa chỉ {owner} ký, cho phép địa chỉ {spender} chi tiêu {amount}; {deadline|TimeNeverLargest:có thể gửi lên vào bất cứ lúc nào (thời hạn: {deadline})|other:thời hạn gửi lên: {deadline} (vẫn gửi lên được đúng vào thời điểm đó)}',
	TemplateSentence: 'theo {per}: {action}',
	TokenTemplateSays:
		'{sentence^}. Danh sách cho biết tên token; chuẩn ERC-20 cho biết tên hàm. Lệnh gọi thực sự làm gì là do mã của token quyết định.',
	TokenTemplateSaysDiffers:
		'{sentence^}. Danh sách cho biết tên token; chuẩn ERC-20 cho biết tên hàm. Lệnh gọi thực sự làm gì là do mã của token quyết định; {disagreements}',
	CreatorDiffersCalled:
		'Sourcify ghi địa chỉ {deployer} là bên triển khai (người gửi giao dịch tạo hợp đồng); Blockscout ghi địa chỉ {creator} là bên tạo (địa chỉ trực tiếp tạo ra hợp đồng, được giao dịch gọi đến)',
	CreatorDiffersInside:
		'Sourcify ghi địa chỉ {deployer} là bên triển khai (người gửi giao dịch tạo hợp đồng); Blockscout ghi địa chỉ {creator} là bên tạo (địa chỉ trực tiếp tạo ra hợp đồng, bên trong giao dịch)',
	ProfileOfDeployer: 'bên triển khai, địa chỉ {address}: {says}',
	DecodedWithRouterSignature:
		'giải mã bằng chữ ký hàm {signature} mà Uniswap công bố: mã ở địa chỉ này là mã Universal Router {version} mà Elume đã lưu',
	NoCandidateSignatureFits:
		'Trong cơ sở dữ liệu, không chữ ký hàm nào ứng với selector này đọc được các byte này, nên không hiển thị được đối số.',
	SeveralSignaturesFit:
		'Các chữ ký hàm {signatures} đều giải mã được calldata này, mỗi chữ ký theo một cách khác. Chưa biết hợp đồng thực sự có hàm nào; Elume hiển thị cách đọc thứ nhất.',
	DecodedWithDatabaseSignature:
		'Giải mã bằng một chữ ký hàm lấy từ 4byte.sourcify.dev, vốn không có tên tham số. Cùng một selector 4 byte có thể ứng với những chữ ký hàm khác, và mỗi chữ ký đó đọc các byte này theo một cách khác.',
	BytesAfterArguments:
		'Có {n} byte nằm sau các đối số: chúng không làm thay đổi đối số nào đã giải mã, và hợp đồng được gọi có thể đọc chúng (ứng dụng web thường gắn thêm mã giới thiệu hoặc địa chỉ người gửi theo ERC-2771)',
	RouterCommandsV2:
		'Đọc theo bảng lệnh của Uniswap vì mã nguồn đã xác minh đặt tên hợp đồng là UniversalRouter; ABI của hợp đồng cho thấy router v2 trở lên. Elume chưa kiểm tra mã của hợp đồng có xử lý lệnh giống Uniswap hay không.',
	RouterCommandsUnknownVersion:
		'Đọc theo bảng lệnh của Uniswap vì mã nguồn đã xác minh đặt tên hợp đồng là UniversalRouter; chưa xác định được phiên bản router, nên chỉ đọc những lệnh mà mọi phiên bản đều có. Elume chưa kiểm tra mã của hợp đồng có xử lý lệnh giống Uniswap hay không.',
	ForwardingRestsOnSignature:
		'{schema^}. Cách đọc này dựa trên giả định hợp đồng làm đúng như chữ ký hàm nói: còn thực sự chạy gì là do mã của hợp đồng quyết định.',
	ForwardedDelegatecall:
		'Lệnh gọi {n} dùng DELEGATECALL để gọi địa chỉ {target}: mã của địa chỉ đó chạy với bộ nhớ lưu trữ và tài sản của hợp đồng này, nên làm được mọi việc hợp đồng này làm được.',
	ForwardedDelegatecallItself:
		'Lệnh gọi {n} dùng DELEGATECALL để gọi chính hợp đồng này: mã được gọi chạy với bộ nhớ lưu trữ và tài sản của hợp đồng này, nên làm được mọi việc hợp đồng này làm được.',
	V4ActionsByNameOnly: '{number}. {name}: Elume chưa giải mã tham số của các thao tác (action).',
	RouterCommandByte: 'mã lệnh {byte}',
	SchemaMulticall: 'multicall: mỗi mục là một lệnh gọi đến chính hợp đồng này',
	SchemaMulticallDeadline: 'multicall có thời hạn: mỗi mục là một lệnh gọi đến chính hợp đồng này',
	SchemaMulticallBlockHash:
		'multicall có kiểm tra mã băm khối: mỗi mục là một lệnh gọi đến chính hợp đồng này',
	SchemaAggregate: 'Multicall aggregate: mỗi mục là một lệnh gọi đến địa chỉ đích của mục đó',
	SchemaTryAggregate: 'Multicall tryAggregate: mỗi mục là một lệnh gọi đến địa chỉ đích của mục đó',
	SchemaAggregate3: 'Multicall3 aggregate3: mỗi mục là một lệnh gọi đến địa chỉ đích của mục đó',
	SchemaAggregate3Value:
		'Multicall3 aggregate3Value: mỗi mục là một lệnh gọi đến địa chỉ đích của mục đó, kèm coin gốc (value)',
	SchemaExecute:
		'execute của tài khoản thông minh: một lệnh gọi đến địa chỉ đích, kèm coin gốc (value)',
	SchemaExecuteBatch: 'executeBatch của tài khoản thông minh: mỗi địa chỉ đích một lệnh gọi',
	SchemaExecuteBatchValue:
		'executeBatch của tài khoản thông minh: mỗi địa chỉ đích một lệnh gọi, kèm coin gốc (value)',
	SchemaExecuteBatchItems:
		'executeBatch của tài khoản thông minh: mỗi mục một lệnh gọi, kèm coin gốc (value)',
	SchemaErc7579: 'execute theo ERC-7579 / ERC-7821: các lệnh gọi theo chế độ thực thi',
	SchemaSafeModule:
		'Thực thi qua module của Safe: một lệnh gọi do Safe thực hiện, theo quyền của một module',
	SchemaMultiSend: 'Safe MultiSend: các lệnh gọi đóng gói chung, chạy lần lượt',
	SchemaSafeExec:
		'Safe execTransaction: một lệnh gọi do Safe thực hiện, khi chữ ký của các chủ sở hữu hợp lệ',
	RequestText: '{text}',
	MessageMentions:
		'Văn bản có nhắc đến {what}. Riêng chữ ký trên một thông điệp không chuyển đi thứ gì; bên xác minh dùng chữ ký đó làm gì thì yêu cầu không cho biết.',
	MentionsAddress: 'một địa chỉ',
	MentionsAmount: 'một số lượng',
	MentionsWording: 'từ ngữ về chuyển tiền hoặc cấp quyền',
	SiweFieldsRead:
		'Thông điệp có định dạng đăng nhập; Elume đọc các trường bên dưới theo thứ tự EIP-4361 quy định. Domain mà thông điệp nêu chưa được đối chiếu với trang web đang yêu cầu chữ ký (chỉ ví mới thấy trang đó).',
	SiweFieldsNotRead:
		'Dòng đầu có định dạng đăng nhập, nhưng các dòng sau không theo thứ tự EIP-4361 quy định (tài khoản ở dòng 2, dòng 3 để trống, rồi “URI: ” ở dòng 4, hoặc ở dòng 6 nếu có một dòng mô tả (statement) và một dòng trống), nên Elume không đọc các trường. Domain mà thông điệp nêu chưa được đối chiếu với trang web đang yêu cầu chữ ký.',
	SiweDomainIsClaim:
		'Thông điệp nói rằng domain {domain} là bên yêu cầu chữ ký. Theo EIP-4361, ví là bên đối chiếu điều này với trang web thực sự đang yêu cầu; Elume không thấy được trang đó, nên domain chỉ là điều thông điệp tự nêu.',
	AppDataNoDocumentZero: 'không có: không tài liệu nào có mã băm bằng 0',
	AppDataZeroIsEmpty:
		'Không có tài liệu để đọc: theo quy ước riêng của các dịch vụ CoW, appData bằng 0 được coi là một tài liệu rỗng (chữ ký của lệnh này không cho thấy điều đó).',
	AppDataNotAtApi:
		'API của CoW không có tài liệu này. App data của một lệnh thường được gửi lên API cùng với lệnh, sau khi ký; trang đang yêu cầu chữ ký giữ tài liệu đó. Có thể dán tài liệu vào ô app data phía trên; Elume sẽ dùng tài liệu đó nếu mã băm của tài liệu khớp với appData đã ký.',
	AppDataNoneAvailable:
		'Không có sẵn tài liệu nào có mã băm khớp với appData đã ký. Có thể dán tài liệu vào ô app data phía trên; Elume sẽ dùng tài liệu đó nếu mã băm của tài liệu khớp với appData đã ký.',
	AppDataHooksUndetermined:
		'{why} Cho đến khi đọc được một tài liệu có mã băm khớp với appData đã ký, hook (lệnh gọi chạy quanh bước thanh toán) và phí đối tác vẫn chưa xác định được: chưa xác định, không phải là không có.',
	AmountLargest: 'không giới hạn (giá trị uint{bits} lớn nhất)',
	AmountUnlimitedInEffect: '{n}: trên thực tế là không giới hạn (từ 2^128 đơn vị gốc trở lên)',
	AmountRawUnread: '{n} (đơn vị gốc; Elume chưa đọc số chữ số thập phân của token)',
	AmountInTokenUnits:
		'{amount} ({raw} đơn vị gốc; {decimals} chữ số thập phân, theo giá trị hợp đồng token trả về)',
	TokenPerList:
		'{symbol}, {decimals} chữ số thập phân: theo danh sách token của Elume ({issuer}), cho đến khi đọc được chính token',
	TokenSymbolDiffersFromList:
		'Địa chỉ {address} trả về ký hiệu {own}; danh sách token của Elume ({issuer}) ghi ký hiệu {symbol} cho địa chỉ này trên mạng này.',
	AcceptsLessThanReturned:
		'Theo tham số {name}, lệnh gọi chấp nhận mức nhận về tối thiểu là {least} (nếu giá trị này tính theo đơn vị của token nhận về); lần chạy này trả về {returned}.',
	GrantNotNamed: 'không nêu',
	GrantFromTheStart: 'ngay từ đầu (validAfter 0)',
	GrantBytes: '{n} byte',
	GrantTheSigner: 'người ký',
	GrantYes: 'có',
	GrantNoRevoked: 'không: đã thu hồi',
	GrantTrue: 'true',
	GrantFalse: 'false',
	GrantExpiryZero: 'không bao giờ: expiry 0 nghĩa là không có thời hạn',
	GrantExpirationZero: 'cuối khối có giao dịch đặt quyền này (expiration 0)',
	GrantAddressTheSigner: '{address} (người ký)',
	GrantUniswapXReactor: '{address} ({reactor} của UniswapX)',
	GrantOfToken: '{amount} (token {token})',
	GrantGivesAtFirstDecay:
		'{n}, sau đó thay đổi theo đường cong giảm dần và theo phí cơ bản, không bao giờ vượt mức tối đa',
	GrantGivesAtFirstRising: '{n}, tăng dần đến mức tối đa trong lúc đấu giá diễn ra',
	GrantOutput: 'ít nhất {amount} (token {token}) cho địa chỉ {to}',
	GrantOutputStarting: 'ít nhất {amount} (token {token}) cho địa chỉ {to} (bắt đầu từ {start})',
	GrantAuction: 'từ {from} đến {to}',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:chỉ riêng {filler} được khớp lệnh; độc quyền kết thúc: {until}|other:chỉ riêng {filler} được khớp lệnh, đến {until}}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:chỉ riêng {filler} được ưu tiên khớp lệnh; độc quyền kết thúc: {until}; bên khác chỉ khớp được nếu trả mỗi đầu ra thêm {bps} điểm cơ bản|other:{filler} được ưu tiên khớp lệnh đến {until}; trước thời điểm đó, bên khác chỉ khớp được nếu trả mỗi đầu ra thêm {bps} điểm cơ bản}',
	GrantCosigner:
		'{cosigner}: khi lệnh được khớp, bên này quyết định thời điểm đấu giá diễn ra và ai được khớp trước, và có thể cải thiện các số lượng; những điều đó không nằm trong phần được ký ở đây',
	GrantGasAdjustment:
		'các số lượng thay đổi theo phí cơ bản, từ mức {wei} wei, trong giới hạn nêu trên',
	GrantValidationContract:
		'địa chỉ {address}, được gọi để kiểm tra trước mỗi lần khớp lệnh: hợp đồng này có thể từ chối một lần khớp, nhưng không chuyển được token',
	GrantSignedTransfer: 'tối đa {amount} (token {token})',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector: '{n} byte, selector hàm {selector}',
	SafeDataShort: '{n} byte (ngắn hơn một selector)',
	SafeOperationInvalid: '{n}: không phải operation hợp lệ (0 là CALL, 1 là DELEGATECALL)',
	WhoeverExecutesIt: 'bất kỳ ai thực thi giao dịch này',
	RefundAtLeastEth:
		'ít nhất baseGas × giá gas = {wei} wei (nếu bên thực thi trả đúng mức giá gas đó; giá gas dùng để tính không vượt quá giá gas mà bên thực thi trả), cộng thêm lượng gas phần thực thi dùng × giá gas, trả bằng ETH',
	RefundAtLeastToken:
		'ít nhất baseGas × giá gas = {n} đơn vị gốc của token {token}, cộng thêm lượng gas phần thực thi dùng × giá gas (không bị giới hạn theo giá gas của bên thực thi)',
	SafeRefundPaidTo: 'Safe trả cho địa chỉ {receiver}: {refund}',
	SafePaysRefund:
		'Khi giao dịch được thực thi, Safe trả cho địa chỉ {receiver} từ tài sản của mình: {refund}; khoản này vẫn được trả dù lệnh gọi thất bại.',
	SafePaysRefundNamed:
		'Khi giao dịch được thực thi, Safe trả cho địa chỉ {receiver} từ tài sản của mình: {refund}; khoản này vẫn được trả dù lệnh gọi thất bại. Giao dịch đã ghi sẵn người nhận, nên dù ai thực thi, khoản này vẫn đến địa chỉ đó.',
	PaymentsToOthers:
		'{n} mục phải trả (consideration) được trả cho địa chỉ {to} thay vì cho người tạo lệnh (phí và tiền bản quyền có dạng như vậy; một khoản bị chuyển hướng cũng có dạng như vậy).',
	RecipientOfItems: '{address} ({n} mục)',
	AllowanceEmptyReturn: 'chưa xác định được: token {token} không trả về hạn mức nào (kết quả rỗng)',
	BatchChangesSafe:
		'{n|=1:Trong loạt này có lệnh gọi đến hàm {names} của chính Safe: lệnh gọi đó thay đổi|other:Trong loạt này có lệnh gọi đến các hàm {names} của chính Safe: các lệnh gọi đó thay đổi} ai kiểm soát Safe, hoặc những bên nào có thể hành động thay cho Safe.',
	BatchCall: '{op} đến địa chỉ {to}',
	BatchCallWithValue: '{op} đến địa chỉ {to}, {amount} ({wei} wei)',
	BatchCallNoData: '{call}, không có dữ liệu',
	BatchCallData: '{call}, {n} byte dữ liệu (selector {selector})',
	BatchCallDelegate:
		'{call}, {n} byte dữ liệu (selector {selector}): mã của địa chỉ {to} chạy với tư cách chính Safe (DELEGATECALL), toàn quyền với bộ nhớ lưu trữ và tài sản của Safe; ý nghĩa mà selector này mang trong ABI của một token không áp dụng ở đây',
	BatchCallDataSays: '{call}, {n} byte dữ liệu (selector {selector}): {effects}',
	SeaportFullOpen: 'chỉ khớp toàn bộ, ai cũng khớp được',
	SeaportPartialOpen: 'cho phép khớp một phần, ai cũng khớp được',
	SeaportFullRestrictedOfferer:
		'chỉ khớp toàn bộ, có hạn chế: người tạo lệnh tự khớp, hoặc bên khác khớp khi zone cho phép (zone có thể cho phép bất kỳ ai)',
	SeaportPartialRestrictedOfferer:
		'cho phép khớp một phần, có hạn chế: người tạo lệnh tự khớp, hoặc bên khác khớp khi zone cho phép (zone có thể cho phép bất kỳ ai)',
	SeaportFullRestrictedZone:
		'chỉ khớp toàn bộ, có hạn chế: chính zone khớp, hoặc bên khác khớp khi zone cho phép, kể cả người tạo lệnh (zone có thể cho phép bất kỳ ai)',
	SeaportPartialRestrictedZone:
		'cho phép khớp một phần, có hạn chế: chính zone khớp, hoặc bên khác khớp khi zone cho phép, kể cả người tạo lệnh (zone có thể cho phép bất kỳ ai)',
	SeaportContractOrder: 'lệnh do hợp đồng tạo (contract order)',
	SeaportUnknownOrderType: 'loại chưa biết',
	SeaportNoConduit: 'không có: Seaport tự chuyển các mục',
	SeaportThroughConduit: '{key}: các mục được chuyển qua conduit đó',
	SeaportItemNative: 'coin gốc của mạng (ETH trên Ethereum)',
	SeaportItemCriteria: '{standard}, bất kỳ id nào khớp với một criteria root',
	SeaportItemUnknown: 'một loại mục chưa biết',
	SeaportWei: '{n} wei ({eth})',
	SeaportAmountMoving: '{start} lúc bắt đầu, thay đổi dần đến {end} lúc kết thúc',
	SeaportItem: '{kind}, token {token}, số lượng {amount}',
	SeaportItemId: '{kind}, token {token}, id hoặc criteria {id}, số lượng {amount}',
	SeaportItemTo: '{kind}, token {token}, số lượng {amount}, người nhận {to}',
	SeaportItemIdTo:
		'{kind}, token {token}, id hoặc criteria {id}, số lượng {amount}, người nhận {to}',
	CowSell: 'bán',
	CowBuy: 'mua',
	GrantQuoted: '{text}',
	CowProceedsOwner: 'chủ sở hữu lệnh (receiver 0)',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{amount} ({asset})',
	OneInchProceedsMaker: 'người tạo lệnh (receiver 0)',
	OneInchNeverExpires: 'không bao giờ (expiration 0)',
	OneInchAnyoneFills: 'bất kỳ ai',
	OneInchOnlySuffix: 'chỉ địa chỉ có phần đuôi {suffix}',
	GrantList: '{items}',
	OneInchNoPartialFills: 'không cho khớp một phần',
	OneInchMultipleFills: 'cho phép khớp nhiều lần',
	OneInchPreInteraction: 'lệnh gọi pre-interaction',
	OneInchPostInteraction: 'lệnh gọi post-interaction',
	OneInchEpochManager: 'kiểm tra epoch manager',
	OneInchHasExtension: 'có extension',
	OneInchUsesPermit2: 'dùng Permit2',
	OneInchUnwrapsWeth: 'đổi WETH về ETH (unwrap)',
	DisplayRows: '{rows}',
	DisplayRow: '{label} {value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label} {value}',
	EthStaysInAccount:
		'vẫn nằm trong tài khoản: 1 ETH do một địa chỉ khác gửi đến vẫn còn đó sau lệnh gọi (đã chạy thử)',
	EthRefusedByAccount:
		'không nhận được: một lần chuyển 1 ETH thông thường đến tài khoản thất bại khi tài khoản chạy mã của bên được ủy quyền (đã chạy thử)',
	EthForwardedGone:
		'Khi tài khoản chạy mã của địa chỉ {delegate}, 1 ETH mà một địa chỉ khác gửi đến không ở lại trong tài khoản: số ETH đó rời khỏi tài khoản. Hợp đồng quét tiền (sweeper) hoạt động đúng như vậy; ai kiểm soát nơi ETH được chuyển đến thì nhận được mọi thứ tài khoản nhận (đã chạy thử).',
	EthForwardedTo:
		'Khi tài khoản chạy mã của địa chỉ {delegate}, 1 ETH mà một địa chỉ khác gửi đến không ở lại trong tài khoản: số ETH đó đi đến địa chỉ {to}. Hợp đồng quét tiền (sweeper) hoạt động đúng như vậy; ai kiểm soát nơi ETH được chuyển đến thì nhận được mọi thứ tài khoản nhận (đã chạy thử).',
	AddressGainedWei: '{address} (+{wei} wei)',
	AnotherAddress: 'một địa chỉ khác',
	TokensLeaveAccount:
		'Giả sử tài khoản có một ít USDC, USDT và WETH: khi tài khoản chạy mã của địa chỉ {delegate}, các token {symbols} đã rời khỏi tài khoản lúc {callers} gọi đến tài khoản. Như vậy, người khác có thể lấy đi tài sản của tài khoản mà không cần khóa của tài khoản (đã chạy thử).',
	ControllerNamedByCode:
		'Địa chỉ {controller}, do mã của địa chỉ {delegate} chỉ định, đã khiến tài khoản gửi ETH qua {through} mà không cần chữ ký của tài khoản: khi tài khoản chạy mã của địa chỉ {delegate}, ai kiểm soát địa chỉ {controller} thì kiểm soát tài sản của tài khoản (đã chạy thử).',
	ControllerIsOwner:
		'Địa chỉ {controller}, được tài khoản ghi là chủ sở hữu, đã khiến tài khoản gửi ETH qua {through} mà không cần chữ ký của tài khoản: khi tài khoản chạy mã của địa chỉ {delegate}, ai kiểm soát địa chỉ {controller} thì kiểm soát tài sản của tài khoản (đã chạy thử).',
	OrdersRefused:
		'từ chối: khi một địa chỉ không phải tài khoản này yêu cầu tài khoản gửi cho nó 1 wei qua {tried}, tài khoản không làm theo (đã chạy thử; chưa thử các hàm và bên gọi khác)',
	OrdersRefusedNamed:
		'từ chối: khi một địa chỉ không phải tài khoản này yêu cầu tài khoản gửi cho nó 1 wei qua {tried}, tài khoản không làm theo; với {n} địa chỉ mà mã của bên được ủy quyền ghi tên cũng vậy (đã chạy thử; chưa thử các hàm và bên gọi khác)',
	AnyoneMakesSend:
		'Một địa chỉ không phải tài khoản này, không có khóa hay chữ ký, đã khiến tài khoản gửi ETH qua {through}: khi tài khoản chạy mã của địa chỉ {delegate}, ai cũng có thể lấy tài sản của tài khoản (đã chạy thử).'
} satisfies Partial<Record<MsgKey, Template>>;
