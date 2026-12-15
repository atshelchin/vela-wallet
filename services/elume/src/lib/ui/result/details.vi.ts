/**
 * Chi tiết của một nhận định bằng tiếng Việt (mẫu câu: `details.ts` chọn từng câu bằng cùng một mã
 * trung lập cho mọi ngôn ngữ rồi điền giá trị). Khóa của `fixed` là tiêu đề tiếng Anh của lõi, giữ
 * nguyên; giá trị là lời tiếng Việt. Tệp của người viết bản tiếng Việt (docs/locales.md).
 */
import type { DetailsText } from './details.ts';

export const DETAILS_VI = {
	sep: { list: ', ', clause: '; ', comma: ', ', end: '.' },
	field: {
		Code: 'Mã',
		Nonce: 'Nonce',
		Balance: 'Số dư coin gốc',
		Name: 'Tên',
		Creation: 'Tạo lúc',
		Age: 'Tuổi',
		Deployer: 'Bên triển khai',
		Transactions: 'Giao dịch',
		FirstTransaction: 'Giao dịch đầu tiên',
		Tokens: 'Token đang giữ',
		ExplorerMark: 'Nhãn của trình khám phá khối',
		GoPlus: 'GoPlus'
	},
	rawUnits: '{n} đơn vị gốc của token {token}',
	channelToday: ' (theo dữ liệu hiện nay của kênh)',
	profile: {
		delegated: 'chạy mã của {delegate} (ủy quyền tài khoản EIP-7702)',
		contract: 'một hợp đồng ({bytes} byte mã)',
		account: 'không có mã tại khối này: một tài khoản thường',
		nonceContract: '{n} (với hợp đồng: số hợp đồng nó đã tạo, cộng một)',
		nonceAccount: 'đã gửi {n} giao dịch',
		creationTx: 'trong giao dịch {hash}',
		creationBlock: 'khối {block}',
		creationCalled: 'một giao dịch gửi đến {address}',
		age: 'tạo {days} ngày ({blocks} khối) trước khối {block}',
		deployer: '{address} đã gửi giao dịch tạo hợp đồng',
		transactionsAtLeast: 'từ {n} trở lên (trang đầu của Blockscout)',
		noFirstTransaction: 'không có trong danh sách',
		firstTransaction: '{hash}{inBlock|true: ở khối {block}|false:}{dated|true: ({time})|false:}',
		noTokens: 'không có token ERC-20 nào',
		moreTokens: ', và còn nữa',
		goplusSource: ' (data_source của GoPlus: {sources})',
		goplusNoFlag:
			'Trong câu trả lời của GoPlus, không có trường cảnh báo nào được bật cho địa chỉ này; GoPlus chỉ gắn cảnh báo cho những địa chỉ mà nó có hồ sơ',
		goplusFlag: '{field}: {answer}',
		goplus: 'GoPlus trả lời {flags}{source}',
		row: '{whose}{name}: {value}',
		gap: '{whose}{name} chưa biết: {why}',
		deployerOf: 'bên triển khai {address}: '
	},
	refusal: {
		UsageLimit: 'đã chạm giới hạn sử dụng',
		MethodNotOffered: 'không hỗ trợ phương thức này',
		StatePruned: 'trạng thái đã bị lược bỏ',
		AnswerTooLarge: 'phản hồi quá lớn',
		Timeout: 'hết thời gian chờ',
		Other: 'từ chối'
	},
	refusalOf: '{endpoint}: {refusal}',
	more: '{endpoint} đã trả lời{coded|true: (mã lỗi {code})|false:}, nguyên văn: “{message}”',
	SignInUriHost:
		'Thông điệp ghi trang web là {domain}, còn URI {uri} nằm trên {host}: phiên đăng nhập này là của {host}, không phải của {domain}.',
	SignInResourceHosts:
		'Ngoài domain {domain}, thông điệp còn cấp quyền truy cập tài nguyên trên {hosts}.',
	SignInNoExpiry:
		'Thông điệp không ghi Expiration Time, nên không nêu thời điểm kết thúc cho phiên đăng nhập mà nó mở.',
	SignInLongExpiryFromBlock:
		'Thông điệp không ghi Issued At; tính từ khối đã đọc (khối {block}{dated|true:, {time}|false:}), thông điệp hết hạn lúc {expires}: phiên đăng nhập này có thể còn hiệu lực từ một năm trở lên.',
	SignInLongExpiry:
		'Tạo lúc {issued}, hết hạn lúc {expires}: phiên đăng nhập này có thể còn hiệu lực từ một năm trở lên.',
	TypedDataOtherChain:
		'Yêu cầu ghi mạng có chain ID {request} bên cạnh dữ liệu có cấu trúc; còn domain của dữ liệu ghi mạng có chain ID {domain}. Chữ ký được kiểm tra trên mạng có chain ID {domain}, dù ví đang ở mạng nào.',
	PastDeadline:
		'{forToken|true:Với token {token}, thời hạn|false:Thời hạn} {deadline} sớm hơn thời điểm của khối {block} ({blockTime}).',
	DelegatecallTargets:
		'Loạt lệnh gọi này dùng DELEGATECALL tới {targets}: mã đó chạy với tư cách chính Safe, nắm quyền với bộ nhớ lưu trữ và tài sản của Safe.',
	InitCode: 'Mã khởi tạo (init code) của giao dịch tạo hợp đồng, {bytes} byte.',
	NoDatabaseNameFits:
		'Cơ sở dữ liệu chữ ký hàm có {n} tên cho selector {selector}, nhưng không tên nào có đối số khớp với độ dài của calldata: chưa nhận diện được hàm.',
	ZoneWithoutCode: 'Zone {zone} của lệnh không có mã tại khối {block}.',
	ZoneSeaport11:
		'{head} Theo mã đã công bố của Seaport 1.1, ngoài người tạo lệnh và chính zone, bên nào muốn khớp một lệnh hạn chế (restricted) cũng phải được zone của lệnh đồng ý; một tài khoản không có mã thì không đồng ý cho bên nào, nên chỉ người tạo lệnh hoặc người giữ khóa của zone mới khớp được lệnh này (cho đến khi có mã được triển khai ở đó).',
	ZoneSeaport:
		'{head} Theo mã đã công bố của Seaport {version}, mọi lần khớp một lệnh hạn chế (restricted) mà zone không tự gửi, kể cả lần khớp của người tạo lệnh, đều phải được zone của lệnh đồng ý; một tài khoản không có mã thì không đồng ý lần nào, nên chỉ người giữ khóa của zone, gửi với tư cách zone, mới khớp được lệnh này (cho đến khi có mã được triển khai ở đó).',
	AllowanceAtBlock:
		'Tại khối {block}, hạn mức chi tiêu token {token} của {spender} là {amount} đơn vị gốc{expires|true:, hết hạn lúc {time}|false:}.',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock:
			'Kênh trả lời theo dữ liệu hôm nay; Elume đọc tại khối được yêu cầu.',
		BothNow: 'Cả hai đều đọc ở thời điểm hiện tại.',
		Unknown: ''
	},
	proxyNone: 'không có',
	ProxyReadingsDisagree:
		'{channel} cho biết đây là {kind} với implementation {implementations}; Elume đọc được {own}{atBlock|true: (khối {block})|false:}. {when}',
	earlierWhat: ' ({accounts} tài khoản, {slots} ô lưu trữ)',
	EarlierApplied: '{n} giao dịch đứng trước nó trong khối {block} đã được áp dụng{what}.',
	EarlierNotApplied:
		'{n} giao dịch đứng trước nó trong khối {block} chưa được áp dụng.{why|refused: {refused}|node: Các node trả lời (nguyên văn): “{node}”|other:}',
	AuthorizationAllChains:
		'Chain ID của bản ủy quyền này là 0: nó có hiệu lực trên mọi mạng, và trên mạng nào cũng ủy quyền tài khoản cho mã của {delegate}.',
	nonceAt: ' (khối {block})',
	nonceOnChain:
		' Kết quả này đọc trên mạng có chain ID {chain}; bản ủy quyền có hiệu lực trên mọi mạng, và trên mạng khác tình trạng có thể khác.',
	nonceStanding: {
		AlreadyUsed:
			'Nonce của nó là {signed}; nonce của tài khoản{atBlock|true:{at}|false:} là {current}: nonce này đã được dùng, bản ủy quyền sẽ không có hiệu lực.',
		UsableNow:
			'Nonce của nó là {signed}, đúng bằng nonce của tài khoản{atBlock|true:{at}|false:}: bản ủy quyền có thể có hiệu lực ngay khi người khác gửi nó.',
		UsableInOwnTransaction:
			'Nonce của nó là {signed}; nonce của tài khoản{at} là {current}, nhỏ hơn đúng một đơn vị: bản ủy quyền có thể có hiệu lực trong một giao dịch do chính tài khoản đó gửi.',
		LaterNonce:
			'Nonce của nó là {signed}; nonce của tài khoản{at} là {current}, nhỏ hơn nonce này: bản ủy quyền chỉ có thể có hiệu lực sau khi các nonce đứng trước đã được dùng.',
		NotDetermined:
			'Nonce của nó là {signed}; chưa xác định được nonce của tài khoản (chưa biết người ký, hoặc chưa đọc được nonce), nên chưa biết bản ủy quyền có thể có hiệu lực hay không.'
	},
	DelegationAssumed:
		'Elume đọc yêu cầu như thể tài khoản chạy mã của {delegate} (đây là giả định; chưa đọc được trạng thái thực tế).',
	OtherEvents:
		'{n} log không phải sự kiện token chuẩn; Elume không hiển thị những gì các log này có thể báo.',
	RegistryUnread:
		'Không đọc được sổ đăng ký ERC-7730 ({reason}): không mục nào ở đây được hiển thị theo cách một tệp mô tả quy định.',
	envOwnHeader:
		'thời gian, coinbase và giá trị ngẫu nhiên của khối lấy từ chính header của khối đó',
	envShifted:
		'thời gian của khối (+{seconds} giây), coinbase và giá trị ngẫu nhiên lấy từ khối mà trạng thái được đọc',
	envEthereums: ' (theo Ethereum; trên mạng có chain ID {chain}, giá trị thực có thể khác)',
	RunEnvironment:
		'Lần chạy không thu phí gas (GASPRICE và BASEFEE đọc ra 0), nên yêu cầu thật còn phải trả gas; lần chạy không kiểm tra nonce của tài khoản người gửi; {header}. Quy tắc: {rules}{other}.',
	ordersNamed: '; kể cả khi bên yêu cầu là {n} địa chỉ mà mã của bên được ủy quyền nêu tên',
	OrdersRefused:
		'Bị từ chối: khi một địa chỉ khác (không phải chính tài khoản) yêu cầu tài khoản chuyển cho nó 1 wei qua {tried}, tài khoản không chuyển{named} (đã chạy thử; chưa thử các hàm và bên gọi khác).',
	Precompile:
		'Địa chỉ {address} là một precompile ({name}): tại địa chỉ này chạy mã có sẵn của mạng, không ai triển khai được gì lên địa chỉ này, và giá trị gửi đến không lấy lại được.',
	NoCodeAt: '{role^} {address} không có mã tại khối {block}.',
	signerIsSender: ', cũng là người gửi',
	signerNotSender:
		', không phải người gửi: bản này ủy quyền tài khoản của chính người ký, không phải tài khoản của người gửi',
	signerForm: {
		YParity: '',
		LegacyV: ' (cho dưới dạng v kiểu cũ = {v}, đọc thành parity v − 27)',
		HighS:
			' (giá trị s nằm ở nửa trên: bị từ chối nếu giữ nguyên, hợp lệ khi s được đổi sang dạng thấp)'
	},
	AuthorizationSigner: '{signer}{who}{form}.',
	AuthorizationHighS:
		'Bản ủy quyền {index} được ký với s cao. Giao thức từ chối nó khi giữ nguyên (EIP-2), nhưng bất kỳ ai giữ nó đều có thể đổi s sang dạng thấp, và đó là bản ủy quyền hợp lệ của {signer}: việc ủy quyền vẫn có thể diễn ra.{given|true: Trong giao dịch này nó được đưa vào nguyên dạng, nên bản này bị bỏ qua.|false:}',
	SafeSignsMessage:
		'Khi thực thi, giao dịch này khiến Safe {safe} đánh dấu một thông điệp {bytes} byte (mã băm SafeMessage {hash}) là đã ký: từ đó trở đi, bước kiểm tra ERC-1271 của Safe chấp nhận thông điệp đó như chữ ký của Safe, không cần chủ sở hữu nào ký lại.{mayBeHash|true: Thông điệp dài 32 byte: nó có thể là mã băm của bất cứ thứ gì, nên từ thông điệp này không biết được Safe chấp nhận điều gì.|false:}',
	TrailingBytes:
		'{bytes} byte calldata nằm sau mọi đối số được hiển thị: mã tại địa chỉ đó đọc được chúng, và ở đây không có gì cho thấy chúng chứa gì.',
	DutchAuctionAt:
		'{now} tại thời điểm của khối {block}{dated|true: ({time})|false:}; giá trị đi từ {startAmount} lúc {start} đến {endAmount} lúc {end}{zero|true:, khi đó bằng 0|false:}.',
	DutchAuction:
		'Mục phải trả {item} giảm từ {startAmount} xuống {endAmount} trong khoảng từ {start} đến {end}{zero|true:: nếu khớp gần cuối, mục này gần như không trả gì|false:}.',
	proceedsNone: '{@who|signer:bạn|observer:người gửi} không nhận được phần nào',
	proceedsSome: '{@who|signer:bạn nhận|observer:người gửi nhận} ít nhất {amount}',
	proceedsEach:
		'ít nhất {other} được chuyển cho {recipient}, tức {share} tổng số mà lệnh trả bằng token đó ({mine})',
	ProceedsMaterial: '{list^}.',
	ProceedsFee:
		'{list^}: từ 1% trở xuống, phần còn lại trả cho {@who|signer:bạn|observer:người gửi}, nên đây là một khoản phí, không phải một phần khoản nhận về.',
	SignerDelegated: '{account} chạy mã của {delegate}{atBlock|true: tại khối {block}|false:}.',
	readHash: ' ({hash})',
	readChain: ' trên mạng có chain ID {chain}',
	ReadAtFirst:
		'Khối {block}{h}{chain}, khối cha của khối chứa giao dịch {tx}: trạng thái mà lần chạy bắt đầu từ đó (giao dịch là giao dịch đầu tiên của khối).',
	ReadAtApplied:
		'Ngay trước giao dịch {tx} (vị trí {position} của khối {next}){chain}: trạng thái sau khối {block}, đã áp dụng các giao dịch đứng trước trong khối.',
	ReadAtNotApplied:
		'Trạng thái sau khối {block}{h}{chain}, không phải ngay trước giao dịch {tx} (vị trí {position} của khối {next}): {indexed|true:{index} giao dịch|false:các giao dịch} đứng trước nó trong khối đó chưa được áp dụng.',
	ReadAt: 'khối {block}{h}{chain}{latest|true:, khối mới nhất lúc bắt đầu kiểm tra|false:}',
	channel: {
		SaysVerified: 'cho biết đã xác minh{said|true: ({text})|false:}',
		NotVerified: 'chưa xác minh',
		NoAnswer: 'không có phản hồi dùng được{said|true: ({text})|false:}',
		NotForThisChain: 'không hỗ trợ mạng này',
		NotAsked: 'chưa hỏi'
	},
	channelOf: '{channel}: {what}',
	SourcesFound: 'Hợp đồng {contract} trên {channel}, {language}, trình biên dịch {compiler}{today}',
	calledWhose: { implementation: 'implementation', contract: 'hợp đồng' },
	channelUnnamed: 'kênh',
	CalledReproduced: '{signature} (băm tại đây từ ABI của mã nguồn đã biên dịch lại của {whose})',
	CalledFunction:
		'{signature}, từ ABI của {whose}. Chữ ký hàm này đúng là băm ra {selector}, nhưng ABI chứa nó là tuyên bố của {channel}, chưa biên dịch lại tại đây.',
	DecodedReproduced:
		'giải mã tại đây bằng ABI của mã nguồn đã biên dịch lại khớp mã trên chuỗi (tên lấy từ mã nguồn đó)',
	Decoded:
		'Giải mã tại đây bằng ABI mà {channel} cung cấp; Elume chưa biên dịch lại mã nguồn của ABI này: kiểu và tên đối số là tuyên bố của kênh đó.',
	fixed: {
		'No verified sources':
			'Trong các kênh đã trả lời, không kênh nào có mã nguồn cho mã này, nên không đọc được mã này làm gì.',
		'What a simulation cannot promise':
			'Trạng thái của chuỗi có thể thay đổi trước khi yêu cầu được đưa vào khối (số dư, giá, hạn mức chi tiêu, các giao dịch khác chen trước), nên kết quả có thể khác, ngay cả khi mọi con số ở trên đều đúng với trạng thái đã dùng để chạy.',
		"Events are the tokens' own account":
			'Sự kiện token là những gì hợp đồng token tự chọn phát ra, và balanceOf, symbol(), decimals() cũng là mã của chính token: một hợp đồng có thể phát ra hoặc trả lời bất cứ điều gì. Thay đổi về coin gốc thì lấy từ chính trạng thái đã mô phỏng.',
		'Upgradeable proxy':
			'Mã được chạy là mã mà proxy đang lưu, nên bất kỳ ai kiểm soát proxy cũng có thể đổi sang mã khác bất cứ lúc nào. Phần dưới đây mô tả mã ở thời điểm hiện tại.',
		'Delegates the account (EIP-7702)':
			'Giao dịch mang các bản ủy quyền EIP-7702: mỗi bản được giao thức áp dụng sẽ đặt mã tài khoản của người ký thành mã của hợp đồng được nêu, và mã đó kiểm soát mọi thứ tài khoản đang giữ. Từng bản có được áp dụng hay không đều được ghi kèm theo bản đó.',
		'What the signed authorization does':
			'Sau khi ký, bộ dữ liệu này trở thành một bản ủy quyền mà bất kỳ ai giữ nó cũng có thể đưa vào một giao dịch EIP-7702 (loại 4), do tài khoản bất kỳ gửi: khi đó giao thức đặt mã tài khoản của người ký thành mã của bên được ủy quyền, và mã đó kiểm soát mọi thứ tài khoản đang giữ, cho đến khi một bản ủy quyền khác thay thế.',
		'Transaction type: not stated':
			'Yêu cầu không ghi loại giao dịch, cũng không có trường riêng của loại nào: ví tự quyết định.',
		'Names shown for addresses':
			'Tên và ký hiệu token lấy từ chính hợp đồng token, còn tên ENS lấy từ bản ghi ngược đã được kiểm tra chiều xuôi: một hợp đồng có thể tự đặt cho mình bất cứ tên gì. Địa chỉ luôn hiển thị cạnh mỗi tên.',
		'What the items are worth':
			'Elume không biết giá của các mục này: hãy so những gì lệnh đưa ra với những gì người tạo lệnh nhận về.',
		'Who the spender is':
			'Elume không kiểm tra bên được cấp quyền là một hợp đồng đã biết hay là tài khoản của ai đó.',
		'What accepts this signature':
			'Mã hay dịch vụ nào nhận chữ ký thông điệp thì tự kiểm tra nó; yêu cầu không nói đó là bên nào, nên chưa xác định được chữ ký này được chấp nhận với vai trò gì.',
		'Where this signature is used':
			'Một chữ ký thông điệp không gắn với trang web, hợp đồng hay mạng nào, trừ khi nội dung của nó nêu ra; từ yêu cầu này, chưa xác định được chữ ký sẽ được dùng ở đâu.',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'Dòng đầu tiên có định dạng đăng nhập. Domain mà nó nêu chưa được đối chiếu với trang web đang yêu cầu chữ ký, và phần còn lại của thông điệp chưa được phân tích.'
	}
} satisfies DetailsText;
