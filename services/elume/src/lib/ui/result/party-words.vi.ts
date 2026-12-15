/**
 * Lời về các bên ở bước ①, ba cách đọc lệnh gọi và các mã băm ở bước ⑤, bằng tiếng Việt (mẫu câu;
 * `party-words.ts` chọn từng câu bằng cùng một mã trung lập cho mọi ngôn ngữ). `listName`
 * và `answered` vẫn là mã: tên danh sách là tên riêng, giữ nguyên; tên giao thức lấy từ name.vi.ts qua `displayName`.
 * Cờ của GoPlus là lời của GoPlus, viết như nhãn của họ. Tệp của người viết bản tiếng Việt
 * (docs/locales.md).
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

export const PARTY_VI = {
	tag: {
		ListedProtocol: 'bảng của Elume ghi tên {name}{hasCode|true: · {code}|false:}',
		OnBlockList: 'có trong danh sách chặn {list}',
		OnAllowList: 'được nêu trong danh sách {list}, với nhãn {label}',
		OnTokenList: 'có trong danh sách token {list}{sym|true:, với ký hiệu {symbol}|false:}',
		OnNoList:
			'{any|false:không có trong danh sách nào|true:không có trong {n} danh sách đã kiểm tra: {lists}}',
		ProviderFlag: '{provider}{day}: {flag}',
		Contract: 'hợp đồng',
		NoCodeAtBlock: 'không có mã tại khối này',
		DelegatedAccount: 'tài khoản đã ủy quyền (EIP-7702)',
		DeployedDaysBefore: 'triển khai {days} ngày {pinned|true:trước khối này|false:trước}',
		SourceReproduced: 'mã nguồn đã biên dịch lại tại đây',
		SourceByChannel: 'mã nguồn từ {channel}',
		SourceNotFound: 'không tìm thấy mã nguồn'
	},
	cardTag: {
		ListedProtocol: 'có tên trong bảng của Elume{hasCode|true: · {code}|false:}',
		OnAllowList: 'được nêu trong danh sách {list}'
	},
	tagTitle: {
		OnBlockList: 'một danh sách chặn do {publisher} công bố: đây là dữ kiện về danh sách',
		DeployedDaysBefore: 'trước khối {block}, khối mà Elume đọc hồ sơ',
		OnNoList: 'không có trong danh sách nào đang bật',
		ListedProtocol:
			'Bảng của Elume ghi địa chỉ này dưới tên này trên mạng này, và bước kiểm tra mã so mã của nó với mã đã lưu: điều này cho biết đây là hợp đồng nào, không cho biết nó sẽ làm gì với những gì bạn ký.',
		OnAllowList:
			'Danh sách mà một giao thức tự công bố về các hợp đồng của chính mình: danh sách này cho biết đây là hợp đồng nào, không cho biết nó sẽ làm gì với những gì bạn ký.'
	},
	code: {
		Matches: 'mã đúng như bản đã lưu',
		Differs: 'mã khác',
		NotRead: 'chưa đọc được mã',
		NoHashOnFile: 'chưa lưu mã băm'
	},
	listName: (title) => title,
	listSep: ', ',
	flagRecorded: ' (trả lời lúc ghi lại{dated|true:, {day}|false:})',
	flagAnswered: ' (trả lời {dated|true:ngày {day}|false:hôm nay})',
	atBlock: 'đọc tại khối {block}',
	claimBy:
		'{by|GoPlus:theo GoPlus ({hasHost|true:{host}, |false:}một dịch vụ mã nguồn đóng)|other:theo Blockscout{hasHost|true: ({host})|false:}}',
	bytes: '{n} byte',
	days: '{d} ngày {pinned|true:trước khối này|false:trước}',
	daysTitle: 'trước khối {block}',
	block: 'khối {n}',
	nonce: 'nonce {n}',
	txs: '{n} giao dịch{more|true: trở lên|false:}',
	list: {
		BlockList: 'có trong danh sách chặn {list} (do {publisher} công bố)',
		AllowList: 'được nêu trong danh sách {list}{hasLabel|true:, với nhãn {label}|false:}',
		TokenList: 'có trong danh sách token {list}{hasLabel|true:, với nhãn {label}|false:}'
	},
	notLoaded: 'không đọc được {titles}',
	goplusCreated: 'đã tạo {n} hợp đồng độc hại',
	from: {
		kind: {
			Descriptor: 'một tệp mô tả ERC-7730',
			TokenList: 'một danh sách token, cùng mẫu ERC-20',
			SelectorTemplate: 'mẫu ERC-20, theo selector',
			AbiReproduced: 'mã nguồn đã biên dịch lại tại đây{named|true: ({channel})|false:}',
			Reproduced: 'mã nguồn đã biên dịch lại tại đây{named|true: ({channel})|false:}',
			AbiByChannel:
				'{named|true:ABI do {channel} cung cấp|false:ABI từ một kênh cung cấp mã nguồn}, chưa biên dịch lại tại đây',
			ChannelWord:
				'{named|true:ABI do {channel} cung cấp|false:ABI từ một kênh cung cấp mã nguồn}, chưa biên dịch lại tại đây',
			ListedCode: 'ABI của một hợp đồng mà Elume liệt kê',
			SignatureDatabase:
				'một cơ sở dữ liệu chữ ký hàm công khai khớp với selector: không có tên đối số, và một hàm khác có thể trùng selector này'
		},
		none: 'không nguồn nào nêu tên',
		via: '; qua implementation {via}'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		// Câu trả lời của một bản ghi là của bản ghi đó (kèm ngày nếu dữ liệu có), không bao giờ là “hôm nay”.
		const when =
			d === 'recorded'
				? 'lúc ghi lại'
				: recorded
					? `lúc ghi lại (${d})`
					: d === 'today'
						? 'hôm nay'
						: `ngày ${d}`;
		return `trả lời ${when}, không phải tại khối ${readable(a.after, intl).full}`;
	},
	unlisted: 'thêm {n} token không có trong danh sách nào',
	likeListed:
		'{kind|Same:trùng ký hiệu với {symbol} trong danh sách {list}, nhưng khác địa chỉ|CaseDiffers:ký hiệu chỉ khác {symbol} trong danh sách {list} ở chữ hoa/chữ thường, và khác địa chỉ|HiddenCharacters:ký hiệu thành {symbol} trong danh sách {list} khi bỏ các ký tự ẩn, và khác địa chỉ|LookAlike:ký hiệu trông giống {symbol} trong danh sách {list}, nhưng khác địa chỉ|other:ký hiệu giống {symbol} trong danh sách {list}, nhưng khác địa chỉ}',
	disagree: '{list} ghi {field} là {listed}; danh sách của Elume ghi {elume}',
	gapReasons: {
		NotAnsweredYet: 'chưa có phản hồi',
		NoAnswer: 'nhà cung cấp không phản hồi',
		ErrorStatus: 'nhận về mã trạng thái lỗi',
		RpcNull: 'RPC không trả về gì',
		NoRecord: 'nhà cung cấp không có bản ghi nào về địa chỉ này',
		ChainNotCovered: 'mạng này nằm ngoài phạm vi của nhà cung cấp',
		SwitchedOff: 'đã tắt trong phần cài đặt',
		SkippedForBudget: 'đã bỏ qua để giảm số lượng yêu cầu',
		NotRead: 'chưa đọc',
		IdentifiedByCodeHash: 'chưa hỏi (đã nhận diện qua mã băm của bytecode)',
		SignersOwnAccount: 'chưa hỏi (đây là tài khoản của chính người ký)'
	},
	gapReason: ': {reason}',
	proxyNames: 'tên theo implementation: {impl} · proxy tự gọi mình là {proxy}',
	claimant: {
		Erc7730Descriptor: 'Tệp mô tả ERC-7730',
		Attestation: 'Chứng thực (ERC-8176)',
		SourceChannel: 'Kênh cung cấp mã nguồn',
		TheToken: 'Chính token',
		ExplorerProfile: 'Hồ sơ trên trình khám phá khối',
		ElumeList: 'Danh sách của Elume',
		ChainDirectory: 'Danh mục mạng',
		CowApi: 'API của CoW',
		ListPublisher: 'Bên phát hành danh sách',
		GoPlus: 'GoPlus',
		ElumeInference: 'Suy luận của Elume',
		Other: 'Nguồn khác'
	},
	profile: 'Hồ sơ địa chỉ',
	deployerOf: 'Hồ sơ của bên triển khai',
	label: {
		kind: 'Loại',
		age: 'Triển khai',
		deployer: 'Bên triển khai',
		activity: 'Hoạt động',
		balance: 'Số dư',
		holdings: 'Đang giữ',
		name: 'Tên trên trình khám phá khối',
		mark: 'Nhãn trên trình khám phá khối',
		goplus: 'GoPlus',
		lists: 'Danh sách',
		differences: 'Hai nguồn định nghĩa khác nhau'
	},
	word: {
		contract: 'hợp đồng',
		noCode: 'không có mã (một tài khoản thường)',
		noCodeAtBlock: 'không có mã tại khối đó',
		deployerSender: 'bên triển khai (người gửi giao dịch tạo hợp đồng)',
		creatorInTx: 'người tạo (địa chỉ đã chạy bước tạo hợp đồng trong giao dịch đó)',
		deployerPerSourcify: 'Sourcify: bên triển khai (người gửi giao dịch tạo hợp đồng)',
		creatorPerBlockscout: 'Blockscout: người tạo (địa chỉ đã chạy bước tạo hợp đồng)',
		delegatedTo: 'đã ủy quyền cho',
		goplusOff: 'đã tắt trong phần cài đặt',
		goplusPending: 'đang hỏi…',
		goplusNoFlag:
			'câu trả lời không bật cảnh báo nào (GoPlus chỉ gắn cảnh báo cho những gì nó có hồ sơ)',
		goplusNoData: 'không có dữ liệu trên mạng này',
		onNoList: 'không có trong danh sách nào đang bật',
		notOnLoaded: 'không có trong danh sách nào đã đọc',
		noListEnabled: 'chưa bật danh sách nào',
		listsLoading: 'đang tải danh sách…',
		moreTokens: 'và còn nữa',
		atLeast: 'trở lên'
	},
	noProfile: 'Không có hồ sơ địa chỉ',
	gap: 'chưa xác định được',
	firstSeen: 'giao dịch đầu tiên',
	why: 'lý do',
	copy: 'Sao chép',
	goplusSays: 'GoPlus cho biết: ',
	goplusFlag: {
		Cybercrime: 'liên quan đến tội phạm mạng',
		MoneyLaundering: 'liên quan đến rửa tiền',
		FinancialCrime: 'liên quan đến tội phạm tài chính',
		DarkwebTransactions: 'có giao dịch trên dark web',
		PhishingActivities: 'liên quan đến hoạt động phishing',
		StealingAttack: 'liên quan đến các vụ tấn công chiếm đoạt tài sản',
		BlackmailActivities: 'liên quan đến tống tiền',
		Sanctioned: 'thuộc diện bị trừng phạt',
		Mixer: 'một dịch vụ trộn coin (mixer)',
		FakeKyc: 'liên quan đến KYC giả',
		FakeToken: 'liên quan đến token giả',
		FakeStandardInterface: 'giả một giao diện chuẩn',
		HoneypotRelatedAddress: 'liên quan đến honeypot (token mua được nhưng không bán được)',
		MaliciousMiningActivities: 'liên quan đến hoạt động đào coin độc hại',
		GasAbuse: 'lạm dụng gas',
		Reinit: 'liên quan đến việc khởi tạo lại (reinit)',
		BlacklistDoubt: 'bị nghi có hành vi độc hại'
	},
	views: {
		label: 'Ba cách đọc cùng một calldata',
		key: { descriptor: 'Tệp mô tả', abi: 'ABI', raw: 'Thô' },
		absent: {
			descriptor: 'không có tệp mô tả',
			abi: 'không có ABI để giải mã',
			raw: 'không có calldata'
		},
		noDescriptor: {
			NoneRegistered: 'chưa có tệp mô tả nào được đăng ký cho hợp đồng này',
			NoCodeAtAddress: 'không có mã tại địa chỉ này trên mạng này: không tệp mô tả nào áp dụng'
		},
		provenance: 'Tên lấy từ: ',
		registry: 'Sổ đăng ký ERC-7730',
		official: 'sổ đăng ký chính thức',
		attested: 'đã chứng thực',
		unattested: 'chưa chứng thực',
		template: 'theo một mẫu selector',
		listed: 'theo danh sách token của {by} và mẫu ERC-20',
		selector: 'Selector',
		length: 'Độ dài',
		hex: 'Dữ liệu',
		digest: 'Mã băm calldata',
		showAll: 'Hiện đủ {n} byte'
	},
	compare: {
		title: 'Mã băm',
		term: {
			calldata: 'Mã băm calldata (ERC-8213)',
			eip712: 'Mã băm để ký (EIP-712)',
			domain: 'Domain hash',
			message: 'Message hash',
			erc191: 'Mã băm để ký (EIP-191)',
			userOpHash: 'userOpHash',
			authorization: 'Mã băm bản ủy quyền EIP-7702'
		},
		hint: {
			calldata:
				'Ví hoặc ví phần cứng hỗ trợ ERC-8213 hiển thị mã băm này của calldata khi ký mù; hai giá trị phải khớp hoàn toàn',
			eip712:
				'Mã băm thực sự được ký; nếu ví chỉ hiển thị một mã băm, mã băm đó phải trùng với giá trị này',
			domain:
				'Khi ký mù dữ liệu có cấu trúc, ví phần cứng hiển thị giá trị này với tên “Domain hash”; hai giá trị phải khớp',
			message:
				'Khi ký mù dữ liệu có cấu trúc, ví phần cứng hiển thị giá trị này với tên “Message hash”; hai giá trị phải khớp',
			erc191:
				'Mã băm thực sự được ký, có tiền tố EIP-191; nếu ví hiển thị mã băm, mã băm đó phải trùng với giá trị này',
			userOpHash:
				'Mã băm mà EntryPoint tính cho UserOperation này; nếu ví hoặc bundler hiển thị userOpHash, giá trị đó phải trùng với mã băm này',
			authorization:
				'Mã băm thực sự được ký cho bản ủy quyền này; nếu ví hoặc ví phần cứng hiển thị mã băm bản ủy quyền, giá trị đó phải trùng với mã băm này'
		},
		call: 'lệnh gọi {n}',
		notComputed: 'chưa tính',
		bytes: '{n} byte'
	},
	claimMark: 'tự nhận',
	claimTitle: 'ký hiệu do chính token tự nhận (hàm symbol() của nó), không lấy từ danh sách nào',
	listsLink: 'Danh sách và nguồn'
} satisfies PartyText;
