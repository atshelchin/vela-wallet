/**
 * Chế độ Đơn giản bằng tiếng Việt: mỗi câu, chú thích và điều kiện là một mẫu câu
 * (src/lib/locale/text/template.ts), do `variants.ts` chọn và điền giá trị. Bộ chọn góc nhìn
 * (`{@who|signer:…|observer:…}`) nói với người sắp ký, hoặc nói về một giao dịch đã gửi.
 *
 * Cách ghép câu ở đây. `variants.ts` chèn cụm từ của bảng này vào câu khác (tài sản, tài khoản,
 * bên liên quan), nên:
 * - tài sản là cụm danh từ, chủ sở hữu đứng sau bằng “của” (“USDT của bạn”, “USDT của Safe 0x…”);
 *   câu nhận cụm này không thêm “của bạn” lần nữa;
 * - một bên (địa chỉ, tên) đứng sau động từ hoặc giới từ (“cho {whom}”, “đến {to}”), không cần
 *   danh từ đầu vì giá trị có thể là tên hoặc địa chỉ; `noone` là cụm có ngoặc, đứng được mọi chỗ;
 * - token không tên là “token tại địa chỉ {at}”, số dư ở token đó là “số dư của bạn ở token tại
 *   địa chỉ {at}”, để không đọc nhầm “địa chỉ của bạn”;
 * - “cho đến khi quyền này được thu hồi” là “until it is revoked”; “trước” chỉ dùng cho “before”.
 */
import type { BriefTemplates } from './templates.ts';

export const BRIEF_VI = {
	w: {
		noone: 'một địa chỉ mà dòng này không nêu (xem bước ①)',
		tokens: 'token',
		you: '{@who|signer:bạn|observer:người gửi}',
		yourAccount: '{@who|signer:tài khoản của bạn|observer:tài khoản của người gửi}',
		balanceAt:
			'{@who|signer:{all|true:toàn bộ |false:}số dư {owned|true:của {owner}|false:của bạn} đối với token tại địa chỉ {at}|observer:{all|true:toàn bộ |false:}số dư {owned|true:của {owner}|false:của người gửi} đối với token tại địa chỉ {at}}',
		assets: 'tài sản',
		thisAccount: '{safe|true:ví Safe này|false:tài khoản đó}',
		nativeNote: 'coin gốc: coin riêng của mạng (chưa chọn mạng)',
		prose: '{text}',
		sep: ' · ',
		contains: 'Nội dung yêu cầu (không điều nào dưới đây xảy ra):',
		notHappening: 'đây là điều yêu cầu định làm; trong lần mô phỏng này, điều đó không xảy ra',
		customError: 'lỗi tùy chỉnh {name}',
		near: '{hasDiff|true:{near} ({diff})|false:{near}}',
		nearDiff: '{less|true:ít hơn|false:nhiều hơn} {units} {wei|true:wei|false:đơn vị gốc}',
		callIndex: 'lệnh gọi {n}',
		verbatim: '{text} (cách diễn đạt của Elume)',
		owned: '{asset} của {owner}',
		yours: '{@who|signer:{asset} của bạn|observer:{asset} của người gửi}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{digits} đơn vị gốc{hasAsset|true: của {asset}|false:}',
		unlimited: 'không giới hạn',
		safe: 'Safe {address}',
		tokenPending: 'một token (đang đọc tên)',
		tokenAt: 'token tại địa chỉ {address}',
		tokensAt: 'token tại địa chỉ {address}',
		describedBy:
			'theo tệp mô tả ERC-7730 do {hasOwner|true:{owner}|false:một bên phát hành không nêu tên} công bố{via|true: cho implementation mà proxy này đang chạy|false:} · {attested|true:đã chứng thực|false:chưa chứng thực}',
		field: '{label}: {value}',
		unresolved: 'chưa xác định được đơn vị (giá trị gốc {raw})',
		undisplayed: 'đối số mà tệp mô tả không hiển thị: {names}',
		notEffective: 'hiện không có hiệu lực',
		controlAny: 'các thiết lập kiểm soát',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:DELEGATECALL đến {target}{named|true:, {name}|false:}|named:gọi hàm {name} trên {target}|selector:gọi {target}, theo selector thì đọc là {name}|other:gọi {target}}',
		payment: '{amount} cho {to}',
		payments: '{list}{hasMore|true:; thêm {more} khoản khác|false:}',
		giveMany: '{asset} ×{n}',
		gives: '{list}{more|=0:|other:, thêm {more} nhóm khác}',
		proceed: '{amount} cho {to}{hasShare|true: ({share})|false:}',
		itemsAbove: 'các mục nêu trên',
		aSource: 'một nguồn',
		explorerName: '{name} (tên do một trình khám phá khối đặt)',
		tagged: ' {tag}',
		sentence: '{x^}'
	},
	join: {
		writes: {
			sep: ', ',
			last: '{head} và {last}'
		},
		changes: ', ',
		split: ', ',
		subjects: ', ',
		times: '; ',
		args: ', ',
		allowances: '; ',
		names: ', ',
		payments: '; ',
		gives: ', ',
		proceeds: '; ',
		lead: '; ',
		syms: ', ',
		each: ', '
	},
	allow: {
		unlimitedCapped:
			'{@who|signer:Bạn cấp quyền cho {whom} chi tiêu một số lượng trên thực tế là không giới hạn: tối đa {amount} {owned|true:của {owner}|false:của bạn}.|observer:Giao dịch này cấp quyền cho {whom} chi tiêu một số lượng trên thực tế là không giới hạn: tối đa {amount} {owned|true:của {owner}|false:của người gửi}.}',
		upToCapped:
			'{@who|signer:Bạn cấp quyền cho {whom} chi tiêu tối đa {amount} {owned|true:của {owner}|false:của bạn}.|observer:Giao dịch này cấp quyền cho {whom} chi tiêu tối đa {amount} {owned|true:của {owner}|false:của người gửi}.}',
		unlimitedAll:
			'{@who|signer:Bạn cấp quyền cho {whom} chi tiêu {unnamed|true:{balance}|false:toàn bộ {asset}}.|observer:Giao dịch này cấp quyền cho {whom} chi tiêu {unnamed|true:{balance}|false:toàn bộ {asset}}.}',
		upToAll:
			'{@who|signer:Bạn cấp quyền cho {whom} chi tiêu {unnamed|true:{balance}|false:{hasAmount|true:toàn bộ |false:}{asset}}.|observer:Giao dịch này cấp quyền cho {whom} chi tiêu {unnamed|true:{balance}|false:{hasAmount|true:toàn bộ |false:}{asset}}.}',
		allNote: 'số lượng {amount}',
		all: '{@who|signer:Bạn cấp quyền cho {whom} chuyển {unnamed|true:{balance}|false:toàn bộ {asset}}.|observer:Giao dịch này cấp quyền cho {whom} chuyển {unnamed|true:{balance}|false:toàn bộ {asset}}.}',
		onceAny:
			'{@who|signer:Bạn cho phép {whom} chuyển đi {asset} một lần, không giới hạn số lượng.|observer:Giao dịch này cho phép {whom} chuyển đi {asset} một lần, không giới hạn số lượng.}',
		onceUpTo:
			'{@who|signer:Bạn cho phép {whom} chuyển đi một lần, tối đa {amount} {owned|true:của {owner}|false:của bạn}.|observer:Giao dịch này cho phép {whom} chuyển đi một lần, tối đa {amount} {owned|true:của {owner}|false:của người gửi}.}',
		once: '{@who|signer:Bạn cho phép {whom} chuyển đi {asset} một lần.|observer:Giao dịch này cho phép {whom} chuyển đi {asset} một lần.}',
		revokeNote: 'hạn mức đặt về {amount}',
		revoke:
			'{@who|signer:Bạn thu hồi quyền của {whom} đối với {asset}.|observer:Giao dịch này thu hồi quyền của {whom} đối với {asset}.}'
	},
	run: {
		unread: 'không đọc được số dư {token}',
		balances: 'số dư: {list}',
		changesInAll: 'tổng cộng {n} thay đổi',
		changesIn: 'các thay đổi diễn ra ở {owner}',
		controlAny: 'thay đổi mã mà một tài khoản chạy, hoặc thay đổi bên quản trị tài khoản đó',
		grants: '{n} lượt cấp quyền',
		grant:
			'Quyền đang có hiệu lực: {unlimited|true:{unnamed|true:không giới hạn số lượng {symbol}|false:không giới hạn số lượng {hasSymbol|true:{symbol}|false:token}}|false:{hasAmount|true:{amount}|false:{hasSymbol|true:{symbol}|false:một hạn mức}}}{hasSpender|true: cho {spender}|false:}',
		readBack: 'hạn mức đọc lại: {amount}',
		revocations: 'tổng cộng {n} lượt thu hồi',
		revoked:
			'Đã thu hồi quyền: {hasSpender|true:{spender}|false:bên được cấp quyền} không thể chi tiêu {hasSymbol|true:{symbol}|false:token này} nữa',
		nonce:
			'nonce {n} của lệnh chuyển đã ký: {used|yes:đã dùng (chữ ký này không dùng được nữa)|no:chưa dùng|other:chưa xác định được đã dùng hay chưa}'
	},
	order: {
		toYou: '{@who|signer:{n} cho bạn|observer:{n} cho người gửi}',
		toOthers: '{n} cho các địa chỉ khác',
		pays: 'bên khớp lệnh trả {n} mục{hasSplit|true:: {split}|false:}',
		paysSplit: 'bên khớp lệnh trả: {split}'
	},
	limits: {
		inlineReason: 40
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:{owner^} gửi|false:Bạn gửi} {what} đến {to}.|observer:{owned|true:{owner^} gửi|false:Giao dịch này gửi} {what} đến {to}.}',
		ReceiveAsset:
			'{@who|signer:Bạn nhận {what}{hasFrom|true: từ {from}|false:}.|observer:Tài khoản của người gửi nhận {what}{hasFrom|true: từ {from}|false:}.}',
		SwapOther: 'một token khác',
		SwapVia: 'qua {via}',
		Swap: '{@who|signer:Bạn hoán đổi {give} lấy {get}.|observer:Giao dịch này hoán đổi {give} lấy {get}.}',
		Order:
			'{@who|signer:Bạn đặt một lệnh: bán {give}{hasGet|true:, nhận {get}|false:}.|observer:Giao dịch này đặt một lệnh: bán {give}{hasGet|true:, nhận {get}|false:}.}',
		OrderManyItemsFrom: '{items} mục thuộc {kinds} bộ sưu tập',
		OrderManyItems: '{items} mục',
		OrderManyAmong: 'trong đó có {asset}',
		OrderMany:
			'{@who|signer:Bạn đặt một lệnh: bán cùng lúc {what}{hasGet|true:, nhận về tổng cộng {get}|false:}.|observer:Giao dịch này đặt một lệnh: bán cùng lúc {what}{hasGet|true:, nhận về tổng cộng {get}|false:}.}',
		HandControl:
			'{@who|signer:Bạn trao quyền kiểm soát {hasWhose|true:{whose}|false:tài khoản} cho {to}.|observer:Giao dịch này trao quyền kiểm soát {hasWhose|true:{whose}|false:tài khoản} cho {to}.}',
		NameDelegate:
			'{@who|signer:Bạn cho phép {controller} hành động thay mặt {hasWhose|true:{whose}|false:bạn} trong {hasScope|true:{scope}|false:một hợp đồng}{hasAmount|true:, tối đa {amount}|false:}.|observer:Giao dịch này cho phép {controller} hành động thay mặt {hasWhose|true:{whose}|false:người gửi} trong {hasScope|true:{scope}|false:một hợp đồng}{hasAmount|true:, tối đa {amount}|false:}.}',
		DelegateAccountThis: 'tài khoản này',
		DelegateAccount:
			'{@who|signer:Bạn trao quyền kiểm soát {whose} cho mã của {delegate}{hasN|true: (qua {n} bản ủy quyền)|false:}{hasBefore|true:, thay cho mã của {before} mà tài khoản đang chạy|false:}.|observer:Giao dịch này trao quyền kiểm soát {whose} cho mã của {delegate}{hasN|true: (qua {n} bản ủy quyền)|false:}{hasBefore|true:, thay cho mã của {before} mà tài khoản đang chạy|false:}.}',
		AuthorizeTransfer:
			'{@who|signer:Bạn ký một lệnh chuyển{hasGive|true: {give}|false:}{hasOwner|true: từ {owner}|false:} đến {to}, chỉ dùng được một lần{ends|true: và chỉ có hiệu lực trước {until}|false:, không bao giờ hết hạn}{hasBy|true:; chỉ {by} mới gửi lên được|false:} (EIP-3009).|observer:Người ký đang ký một lệnh chuyển{hasGive|true: {give}|false:}{hasOwner|true: từ {owner}|false:} đến {to}, chỉ dùng được một lần{ends|true: và chỉ có hiệu lực trước {until}|false:, không bao giờ hết hạn}{hasBy|true:; chỉ {by} mới gửi lên được|false:} (EIP-3009).}',
		CancelAuthorization:
			'{@who|signer:Bạn ký lệnh hủy một lệnh chuyển đã ký nhưng chưa dùng (EIP-3009): sau khi hủy, lệnh chuyển đó không dùng được nữa.|observer:Người ký đang ký lệnh hủy một lệnh chuyển đã ký nhưng chưa dùng (EIP-3009): sau khi hủy, lệnh chuyển đó không dùng được nữa.}',
		SignForContract:
			'Đây là một chữ ký{hasType|true: (kiểu: {type})|false:} dành cho {hasVerifier|true:{verifier}|false:một hợp đồng}; ở đây chưa đọc hợp đồng đó làm gì với chữ ký này sau khi nhận được.',
		ApproveSafeMessage:
			'{named|true:Safe {safe}|false:Safe} sẽ coi thông điệp{hasType|true: {type}|false:} này là đã ký{hasThreshold|true: (ngưỡng chữ ký: {threshold}{hasOwners|true: trên {owners} chủ sở hữu|false:})|false:}.',
		DescribedMessageUnread:
			'{@who|signer:Bạn ký một thông điệp{hasType|true: {type}|false:}{hasVerifier|true: cho {verifier}|false:}; Elume không biết bên nào chấp nhận chữ ký này, cũng không biết khi đó điều gì xảy ra.|observer:Người ký đang ký một thông điệp{hasType|true: {type}|false:}{hasVerifier|true: cho {verifier}|false:}; Elume không biết bên nào chấp nhận chữ ký này, cũng không biết khi đó điều gì xảy ra.}',
		PrimaryTypeNote: 'kiểu dữ liệu chính {type}',
		DescribedMessage:
			'Theo tệp mô tả, chữ ký này là “{title}”{hasVerifier|true:, dành cho {verifier}|false:}.',
		ValueWord: 'coin gốc',
		ValueToPrecompile:
			'{@who|signer:Bạn gửi {what} đến precompile {precompile}: ở đó chạy mã có sẵn của mạng, không ai triển khai được gì lên đó, và những gì gửi vào không lấy lại được.|observer:Giao dịch này gửi {what} đến precompile {precompile}: ở đó chạy mã có sẵn của mạng, không ai triển khai được gì lên đó, và những gì gửi vào không lấy lại được.}',
		Precompile:
			'Bên liên quan là precompile {precompile}: ở đó chạy mã có sẵn của mạng, không ai triển khai được gì lên đó, và giá trị gửi vào không lấy lại được.',
		RunCodeAsWithNote: '',
		RunCodeAs:
			'{@who|signer:Bạn cho phép mã của {code} chạy dưới danh nghĩa {hasWhose|true:{whose}|false:tài khoản của bạn}{hasGive|true:, kèm theo {give}|false:}.|observer:Giao dịch này cho phép mã của {code} chạy dưới danh nghĩa {hasWhose|true:{whose}|false:tài khoản của người gửi}{hasGive|true:, kèm theo {give}|false:}.}',
		CallAs:
			'{@who|signer:{hasWhose|true:Bạn để {whose} gọi|false:Bạn gọi} {to}{hasGive|true:, kèm theo {give}|false:}.|observer:{hasWhose|true:Giao dịch này để {whose} gọi|false:Giao dịch này gọi} {to}{hasGive|true:, kèm theo {give}|false:}.}',
		CallUnknown:
			'{@who|signer:Bạn gọi {to}; Elume chưa xác định được lệnh gọi này làm gì.|observer:Giao dịch này gọi {to}; Elume chưa xác định được lệnh gọi này làm gì.}',
		CallFunction:
			'{@who|signer:{hasFn|true:Bạn gọi hàm {fn} trên {to}.|false:Bạn gọi {to}.}|observer:{hasFn|true:Giao dịch này gọi hàm {fn} trên {to}.|false:Giao dịch này gọi {to}.}}',
		Deploy:
			'{@who|signer:Bạn triển khai một hợp đồng mới{hasTarget|true:: {target}|false:}.|observer:Giao dịch này triển khai một hợp đồng mới{hasTarget|true:: {target}|false:}.}',
		SignInSite: 'một trang web',
		SignIn:
			'{@who|signer:{hasHost|true:Bạn đăng nhập vào {site}, nhưng URI trong thông điệp lại thuộc tên miền {host}: phiên đăng nhập là của {host}.|false:Bạn đăng nhập vào {site}.}|observer:{hasHost|true:Người ký đăng nhập vào {site}, nhưng URI trong thông điệp lại thuộc tên miền {host}: phiên đăng nhập là của {host}.|false:Người ký đăng nhập vào {site}.}}',
		SignMessageNote: 'Elume không biết bên nào chấp nhận chữ ký này và bên đó dùng nó vào việc gì',
		SignMessage:
			'{@who|signer:Bạn ký một thông điệp{hasVerifier|true: cho {verifier}|false:}.|observer:Người ký đang ký một thông điệp{hasVerifier|true: cho {verifier}|false:}.}',
		SignRawHashNote:
			'đây có thể là mã băm của một giao dịch hoặc một giao dịch Safe: ký nó có thể đồng nghĩa với xác nhận giao dịch đó',
		SignRawHash:
			'{@who|signer:Bạn ký 32 byte dữ liệu thô.|observer:Người ký đang ký 32 byte dữ liệu thô.}',
		Hook: 'Khi lệnh được khớp, một lệnh gọi đến {target} cũng chạy theo.',
		NothingMoves:
			'{@who|signer:Không tài sản nào rời khỏi {hasAccount|true:{account}|false:tài khoản của bạn}.|observer:Không tài sản nào rời khỏi {hasAccount|true:{account}|false:tài khoản của người gửi}.}',
		RevertsCall: 'lệnh gọi {n} thất bại',
		Reverts:
			'Mô phỏng trên trạng thái hiện tại của chuỗi cho thấy giao dịch này thất bại{short|true:: {why}|false:}.',
		Refused: 'Trên trạng thái hiện tại của chuỗi, EntryPoint từ chối thao tác này.',
		SkippedAuthorization:
			'Mạng bỏ qua bản ủy quyền tài khoản này{hasBy|true: do {by} ký|false:}, nên nó không có hiệu lực{hasReason|true: ({reason})|false:}.',
		ExpiredNote: 'đã hết hạn lúc {time}',
		Expired: 'Chữ ký này đã hết hạn và không dùng được nữa.',
		DomainMismatch:
			'Token này sẽ không chấp nhận chữ ký này: domain separator của token khác với domain đã ký.',
		NonceUsed:
			'Nonce của chữ ký này đã được dùng: trên trạng thái hiện tại của chuỗi, chữ ký này không dùng được.',
		NotYetEffective: 'Chữ ký này chưa có hiệu lực{hasReason|true:: {reason}|false:}.',
		CanMoveOnlyAsNote: 'hạn mức {amount}',
		CanMoveOnlyAs:
			'{@who|signer:{spender^} {hasRole|true:{role}|false:không tự chuyển tài sản của bạn}.|observer:{spender^} {hasRole|true:{role}|false:không tự chuyển tài sản của người gửi}.}',
		CanTakeAllUntilRevokedAt:
			'{spender^} có thể chuyển đi {balance} bất cứ lúc nào{sig|true:: thu hồi quyền không hủy được chữ ký này trước khi nó được dùng; chữ ký chỉ hết dùng được khi hết hạn hoặc khi nonce của nó đã được dùng|false:, cho đến khi quyền này được thu hồi}.',
		CanTakeAllUntilRevoked:
			'{@who|signer:{spender^} có thể chuyển đi toàn bộ {symbol} {owned|true:của {owner}|false:của bạn} bất cứ lúc nào{sig|true:: thu hồi quyền không hủy được chữ ký này trước khi nó được dùng; chữ ký chỉ hết dùng được khi hết hạn hoặc khi nonce của nó đã được dùng|false:, cho đến khi quyền này được thu hồi}.|observer:{spender^} có thể chuyển đi toàn bộ {symbol} {owned|true:của {owner}|false:của người gửi} bất cứ lúc nào{sig|true:: thu hồi quyền không hủy được chữ ký này trước khi nó được dùng; chữ ký chỉ hết dùng được khi hết hạn hoặc khi nonce của nó đã được dùng|false:, cho đến khi quyền này được thu hồi}.}',
		CanTakeUpToUntil:
			'{@who|signer:{spender^} có thể chuyển đi tối đa {what} của {owned|true:{owner}|false:bạn}, chừng nào quyền chi tiêu còn hiệu lực.|observer:{spender^} có thể chuyển đi tối đa {what} của {owned|true:{owner}|false:người gửi}, chừng nào quyền chi tiêu còn hiệu lực.}',
		RevokedCannotMoveAt: 'Sau khi thu hồi, {whom} không thể chuyển {balance} nữa.',
		RevokedCannotMove:
			'{@who|signer:Sau khi thu hồi, {whom} không thể chuyển {symbol} {owned|true:của {owner}|false:của bạn} nữa.|observer:Sau khi thu hồi, {whom} không thể chuyển {symbol} {owned|true:của {owner}|false:của người gửi} nữa.}',
		CounterpartyUnnamed:
			'Elume không có thông tin về {subject}, và cũng không có tên nào cho địa chỉ này.',
		NoCodeNowMany:
			'{n} địa chỉ chưa có mã hợp đồng tại khối này; sau này vẫn có thể triển khai mã lên các địa chỉ này, và Elume không thể biết trước mã đó là gì.',
		NoCodeNow:
			'{subject^} chưa có mã hợp đồng tại khối này; sau này vẫn có thể triển khai mã lên địa chỉ này, và Elume không thể biết trước mã đó là gì.',
		FirstSeenAt: 'lần đầu xuất hiện: {time}',
		BlockReadAt: 'khối này: {time}',
		NewUnlistedSeen:
			'Bên liên quan {subject} không có trong danh sách nào; địa chỉ này xuất hiện lần đầu {blocks} khối{hasAbout|true: (khoảng {about})|false:} trước khối này, không tìm thấy thời điểm tạo.',
		NewUnlisted:
			'Bên liên quan {subject} đã được triển khai {age|unknown:không lâu trước khối này|zero:chưa đầy một ngày trước khối này|other:{days} ngày trước khối này} và không có trong danh sách nào.',
		DelegatedAccountOther: 'một địa chỉ khác',
		DelegatedAccount:
			'{subject^} là một tài khoản đang chạy mã của {to} (ủy quyền tài khoản EIP-7702).'
	},
	role: {
		'Amount.Give': 'gửi đi {v}',
		'Amount.Get': 'nhận về {v}',
		'Amount.Permitted': 'hạn mức {v}',
		'Amount.Min': 'ít nhất {v} (theo đối số về số nhận tối thiểu của hợp đồng)',
		'Amount.Max': 'trả tối đa {v}',
		'Amount.Quoted': 'báo giá {v}',
		'Amount.Total': 'tổng cộng {v}',
		'Asset.Give': 'gửi đi {v}',
		'Asset.Get': 'nhận về {v}',
		'Asset.Permitted': 'đối với {v}',
		'Party.Spender': 'bên được cấp quyền {v}',
		'Party.Recipient': 'người nhận {v}',
		'Party.Sender': 'người gửi {v}',
		'Party.Operator': 'bên điều hành {v}',
		'Party.Delegate': 'bên được ủy quyền {v}',
		'Party.Controller': 'bên nhận quyền kiểm soát {v}',
		'Party.Target': 'gọi {v}',
		'Party.Via': 'qua {v}',
		'Party.Verifier': 'do {v} kiểm tra',
		'Party.Site': 'trang web {v}',
		'Party.Scope': 'trong {v}',
		'Party.Subject': 'về {v}',
		'Party.PreviousDelegate': 'thay cho bên được ủy quyền hiện tại {v}',
		'Account.Owner': 'tài khoản: {v}',
		'Account.Signer': 'người ký {v}',
		'Time.Expires': 'hết hạn lúc {v}',
		'Time.UsableUntil': 'chữ ký dùng được đến {v}',
		'Time.ReadAt': 'đọc lúc {v}',
		'Time.FirstSeen': 'lần đầu xuất hiện: {v}',
		'Time.BlockRead': 'khối này: {v}',
		'Count.Members': 'gồm {v}',
		'Count.Items': '{v} mục',
		'Count.Collections': '{v} bộ sưu tập',
		'Text.Reason': 'lý do: {v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': 'ủy quyền tài khoản cho {v}',
		'Text.EventAmount': 'sự kiện ghi nhận {v}',
		'Count.CallIndex': 'lệnh gọi {v}',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: 'đối số: {v}',
		NotRun: 'chưa mô phỏng: {v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '{v} đối số',
		'Count.Changes': '{v} thay đổi',
		'Count.CodeRead': 'đã đọc mã của {v} hợp đồng',
		'Count.Calls': '{v} lệnh gọi',
		'Count.Statements': '{v} mục',
		'Count.Descriptors': '{v} tệp mô tả ERC-7730',
		'Count.Generic': '{v} giới hạn chung của mọi lần chạy',
		'Count.Others': '{v} thao tác khác, ở các bước bên dưới',
		Proceeds: 'khoản nhận: {v}',
		'Text.Function': 'hàm {v}',
		'Text.Change': 'thay đổi {v}',
		'Text.Selector': 'selector {v}',
		Abi: '{v}',
		'Count.TokenClaims': '{v} thông tin do token tự nhận',
		'Count.Consideration': '{v} mục phải trả',
		'Count.ConsiderationToOfferer':
			'{@who|signer:trong đó {v} cho bạn|observer:trong đó {v} cho người gửi}',
		'Count.ConsiderationToOthers': 'trong đó {v} cho các địa chỉ khác',
		'Count.FirstSeenBlocks': 'lần đầu xuất hiện {v} khối trước đó; không tìm thấy thời điểm tạo',
		'Text.PrimaryType': 'kiểu dữ liệu chính {v}',
		InnerCall: 'giao dịch Safe: {v}',
		SafeVersion: '{v}',
		Balance: 'thay đổi số dư: {v}',
		BalanceUnread: 'không đọc được số dư {v}',
		'Count.AgeDays': 'triển khai {v} ngày trước khối này',
		Payments: 'các khoản thanh toán: {v}',
		Gives: 'gửi đi {v}',
		Control: 'quyền kiểm soát {v}',
		ControlWrite: '{v}',
		Allowances: 'từng mục: {v}',
		Described: 'theo tệp mô tả: {v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: '{v} chưa có mã tại khối này',
		CurrentNonce: 'nonce hiện tại của Safe là {v}',
		AuthorizationNonce: 'nonce ủy quyền {v}',
		'Party.Caller': 'chỉ {v} mới gửi lên được',
		'Time.UsableFrom': 'dùng được từ {v}',
		'Count.Contracts': '{v} hợp đồng',
		Precompile: 'precompile {v}',
		'Text.UriHost': 'URI thuộc tên miền {v}',
		'Count.Threshold': 'cần {v} chữ ký',
		'Count.Owners': '{v} chủ sở hữu',
		'Count.Specific':
			'{v|=0:không có điều chưa biết nào riêng ở yêu cầu này|other:{v} điều chưa biết riêng ở yêu cầu này}',
		'Count.Cited':
			'{v|=0:phần tổng quan không nhắc đến điều nào|other:phần tổng quan nhắc đến {v} điều}'
	},
	notRun: {
		NoNetwork: 'chưa chọn mạng',
		Pending: 'đang chạy',
		Failed: 'không chạy được (một lần đọc thất bại, hoặc một bước kiểm tra phải dừng)',
		NotRunnable: 'đây không phải lệnh gọi có thể chạy',
		Inconclusive: 'chưa xác định được kết quả'
	},
	namedBy: {
		ElumeTable: 'đọc hàm và đối số bằng bảng hàm của Elume',
		SignatureDatabase: 'đoán tên hàm từ một cơ sở dữ liệu chữ ký hàm công khai',
		ChannelAbi: 'đọc hàm và đối số bằng ABI do một nguồn cung cấp',
		ReproducedAbi: 'đọc hàm và đối số bằng mã nguồn đã biên dịch lại tại đây',
		ListedCode: 'đọc hàm và đối số bằng một hợp đồng có trong danh sách của Elume'
	},
	validation: {
		InsufficientFunds: 'người gửi không đủ số dư để trả',
		Nonce: 'nonce không khớp',
		GasLimit: 'giới hạn gas quá thấp',
		Other: 'mạng từ chối giao dịch trước khi chạy'
	},
	skip: {
		BadSignature: 'không khôi phục được người ký nào từ chữ ký',
		WrongNonce: 'nonce không khớp',
		WrongChain: 'chain ID không khớp',
		NonceOrCode: 'nonce không khớp, hoặc tài khoản ký đã có mã khác',
		NotDetermined: 'chưa xác định được lý do',
		Other: 'xem lý do ở chế độ Pro'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:bạn chưa cấp quyền cho Permit2 đối với token này|observer:người gửi chưa cấp quyền cho Permit2 đối với token này}',
		NoApprovalToConduit:
			'chưa cấp quyền cho Seaport (hoặc conduit của nó) chuyển các tài sản đem bán',
		NotOwner: 'người ký không sở hữu những tài sản này',
		EarlierNonce: 'vẫn còn một chữ ký có nonce nhỏ hơn chưa được dùng'
	},
	outcome: {
		NonceUsed: 'nonce đã được dùng',
		Expired: 'chữ ký đã hết hạn',
		Skipped: 'mạng bỏ qua bản ủy quyền',
		DomainMismatch: 'domain separator khác với domain đã ký',
		NotYetEffective: 'chữ ký chưa có hiệu lực',
		Refused: 'EntryPoint từ chối',
		Reverts: 'giao dịch thất bại'
	},
	control: {
		Implementation: 'mã đang chạy',
		Owner: 'quyền sở hữu',
		Owners: 'danh sách chủ sở hữu',
		Threshold: 'ngưỡng chữ ký',
		Module: 'các module',
		Guard: 'guard',
		FallbackHandler: 'fallback handler',
		Delegate: 'quyền của bên được ủy quyền',
		Admin: 'quyền quản trị',
		Role: 'một vai trò',
		Assets: 'tài sản',
		Settings: 'các thiết lập'
	},
	controlSlot: {
		SafeImplementation: 'implementation',
		Eip1967Implementation: 'implementation',
		Eip1967Admin: 'quản trị viên',
		Eip1967Beacon: 'beacon'
	},
	controlEvent: {
		OwnershipTransferred: 'quyền sở hữu',
		OwnershipTransferStarted: 'chủ sở hữu đang chờ nhận',
		AdminChanged: 'quản trị viên',
		Upgraded: 'implementation',
		BeaconUpgraded: 'beacon',
		RoleGranted: 'vai trò',
		RoleRevoked: 'vai trò',
		AddedOwner: 'danh sách chủ sở hữu',
		RemovedOwner: 'danh sách chủ sở hữu',
		ChangedThreshold: 'ngưỡng chữ ký',
		ChangedMasterCopy: 'implementation',
		EnabledModule: 'danh sách module',
		DisabledModule: 'danh sách module',
		ChangedGuard: 'guard',
		ChangedFallbackHandler: 'fallback handler'
	},
	condition: {
		InThisSimulation: 'trong lần mô phỏng này',
		NotOnThisState: 'không xảy ra trên trạng thái hiện tại của chuỗi',
		IfUnitIsReceivedToken:
			'Elume đọc số tối thiểu theo đơn vị của token nhận về: cách đọc này chỉ đúng nếu đối số của hợp đồng cũng tính theo đơn vị đó',
		AssetsBelongTo:
			'{@who|signer:những tài sản này thuộc về {hasAccount|true:{account}|false:một tài khoản khác}, không phải của bạn|observer:những tài sản này thuộc về {hasAccount|true:{account}|false:một tài khoản khác}, không phải của người gửi}',
		OnlyOnceExecuted:
			'riêng việc ký không thay đổi gì; nội dung đã ký chỉ có hiệu lực khi {hasKind|true:{kind}|false:tài khoản} thực thi nó',
		AsOfBlock: 'tại khối {block}',
		NoCodeAtThisBlock: 'sau này vẫn có thể triển khai mã lên địa chỉ này',
		RawUnits: 'đơn vị gốc: chưa áp dụng số chữ số thập phân của token',
		PerElumeList:
			'tên và số chữ số thập phân lấy từ danh sách token của Elume; chưa đọc từ chính token',
		OnlyWithZoneApproval:
			'chỉ người tạo lệnh, hoặc bên được {hasZone|true:zone {zone}|false:zone} cho phép, mới khớp được lệnh này',
		NotStatedWhetherSent: 'nội dung đã dán không ghi rõ nó sẽ được gửi đi hay chỉ được ký',
		UsableUntil: '{never|true:chữ ký không bao giờ hết hạn|false:chữ ký dùng được đến {time}}',
		AmountsDiffer: 'số lượng rời khỏi tài khoản hơi chênh so với số lượng ghi trong yêu cầu',
		OnlyIfItBecomesEffective:
			'chỉ khi chữ ký có hiệu lực{hasReason|true: (hiện tại: {reason})|false:}',
		AcceptsAnyAmount: 'số nhận tối thiểu là 0: nhận về bao nhiêu cũng chấp nhận',
		FeesAside: 'chưa tính phí',
		PerChannelAbi: 'đọc bằng ABI do {hasChannel|true:{channel}|false:một nguồn} cung cấp',
		PerChainDirectory: 'tên mạng và coin gốc của mạng lấy từ một danh mục mạng (chain directory)',
		DelegationStays:
			'lệnh gọi thất bại, nhưng ủy quyền tài khoản vẫn có hiệu lực: từ đó trở đi, tài khoản chạy mã của {hasDelegate|true:{delegate}|false:bên được ủy quyền}',
		AlreadyExpired: 'quyền chi tiêu này đã hết hạn{hasAt|true: ({at})|false:}: không dùng được nữa',
		AmountIsWholeBalance:
			'{@who|signer:đây là toàn bộ số dư {you|true:của bạn|false:của bên trả} vào thời điểm đó{hasBlock|true: (khối {block})|false:}|observer:đây là toàn bộ số dư {you|true:của người gửi|false:của bên trả} vào thời điểm đó{hasBlock|true: (khối {block})|false:}}',
		PerTokenEvent:
			'theo sự kiện do chính token{hasToken|true: {token}|false:} phát ra, không phải đọc từ trạng thái của token',
		SignInNoExpiration:
			'thông điệp không ghi thời điểm hết hạn: phiên đăng nhập không có thời điểm kết thúc được ghi',
		SignInDomainNotChecked:
			'trang web mà thông điệp nêu chỉ là lời của thông điệp: chỉ ví mới thấy trang nào đang yêu cầu',
		SignInAccountNotSigner:
			'{@who|signer:thông điệp ghi {account} là tài khoản đăng nhập, không phải bạn|observer:thông điệp ghi {account} là tài khoản đăng nhập, không phải người gửi}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2 là hợp đồng cấp quyền mà nhiều ứng dụng dùng chung: Permit2 chỉ chuyển {asset} của bạn theo yêu cầu của một ứng dụng, trong phạm vi quyền chi tiêu hoặc chữ ký permit mà bạn đã cấp cho ứng dụng đó, kể cả những lần cấp trước đây.|observer:Permit2 là hợp đồng cấp quyền mà nhiều ứng dụng dùng chung: Permit2 chỉ chuyển {asset} của người gửi theo yêu cầu của một ứng dụng, trong phạm vi quyền chi tiêu hoặc chữ ký permit mà người gửi đã cấp cho ứng dụng đó, kể cả những lần cấp trước đây.}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:Universal Router là router giao dịch của Uniswap: router này chỉ chi tiêu được token của bạn trong một giao dịch hoán đổi do chính bạn gửi, và chỉ đúng số mà giao dịch đó yêu cầu.|observer:Universal Router là router giao dịch của Uniswap: router này chỉ chi tiêu được token của người gửi trong một giao dịch hoán đổi của chính người gửi, và chỉ đúng số mà giao dịch đó yêu cầu.}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnly là hợp đồng gộp lệnh gọi của Safe: hợp đồng này chỉ chạy lần lượt các lệnh gọi này, và không chạy mã nào khác dưới danh nghĩa Safe.',
		CowRelayerOnlyForSettlement:
			'{@who|signer:Đây là vault relayer của CoW Protocol: hợp đồng này chỉ chuyển {asset} của bạn khi CoW thanh toán một lệnh do bạn ký.|observer:Đây là vault relayer của CoW Protocol: hợp đồng này chỉ chuyển {asset} của người gửi khi CoW thanh toán một lệnh do người gửi ký.}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:không tự lấy {asset} của bạn: chỉ chuyển cho một ứng dụng mà bạn cũng đã cấp quyền bên trong Permit2 (một quyền chi tiêu hoặc một chữ ký permit), và chỉ trong mức bạn cấp ở đó|observer:không tự lấy {asset} của người gửi: chỉ chuyển cho một ứng dụng mà người gửi cũng đã cấp quyền bên trong Permit2 (một quyền chi tiêu hoặc một chữ ký permit), và chỉ trong mức người gửi cấp ở đó}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:chỉ chi tiêu được token của bạn trong một giao dịch hoán đổi do chính bạn gửi, và chỉ đúng số mà giao dịch đó yêu cầu|observer:chỉ chi tiêu được token của người gửi trong một giao dịch hoán đổi của chính người gửi, và chỉ đúng số mà giao dịch đó yêu cầu}',
		MultiSendCallOnlyCallsOnly:
			'chỉ chạy lần lượt các lệnh gọi này, và không chạy mã nào khác dưới danh nghĩa Safe',
		CowRelayerOnlyForSettlement:
			'{@who|signer:chỉ chuyển {asset} của bạn khi CoW thanh toán một lệnh do bạn ký|observer:chỉ chuyển {asset} của người gửi khi CoW thanh toán một lệnh do người gửi ký}'
	},
	revertKind: {
		ErrorString: 'lý do của hợp đồng: {t}',
		CustomError: 'hợp đồng dừng và báo lỗi tùy chỉnh {t}',
		Panic: 'hợp đồng gặp panic ({t})',
		Halt: 'quá trình thực thi dừng lại ({t})',
		NoData: 'hợp đồng dừng mà không nêu lý do',
		Validation: '{t}',
		Other: '{t}'
	},
	codeRead: {
		Verified: 'đã kiểm tra mã: đúng như giao thức này đã công bố',
		Rpc: 'mã đọc từ chuỗi',
		Claim: 'mã theo tuyên bố của một bên thứ ba'
	},
	known: {
		matches: 'Bên liên quan là {name} · mã khớp với bản đã công bố',
		differs: 'Elume ghi nhận địa chỉ này là {name}, nhưng mã đọc được ở đây khác với mã đã lưu.',
		notRead: 'Bên liên quan là {name} trong danh sách của Elume · lần này chưa kiểm tra mã',
		noHash: 'Bên liên quan là {name} trong danh sách của Elume · không có mã lưu sẵn để so sánh',
		source:
			'Bên liên quan tự gọi mình là {name} · tên lấy từ mã nguồn ({reproduced|true:đã biên dịch lại tại đây|false:theo Sourcify})',
		onList:
			'Bên liên quan là {name} · tên do {lists|=0:một danh sách|other:danh sách {names}} đặt, theo tuyên bố của {hasPubs|true:{pubs}|false:bên phát hành danh sách}'
	},
	tag: {
		Listed: '{matches|true:[giao thức có trong danh sách]|false:[có trong danh sách, mã khác]}',
		NamedBySource: '[tên lấy từ mã nguồn]',
		OnList: '[tên do một danh sách đặt]',
		Unnamed: '[Elume chưa biết]'
	},
	tagNote: {
		Listed:
			'{matches|true:bên liên quan: một giao thức có trong danh sách của Elume|false:bên liên quan: có trong danh sách, nhưng mã khác}',
		NamedBySource: 'bên liên quan: tên lấy từ mã nguồn',
		OnList:
			'bên liên quan: tên do {hasLists|true:danh sách {lists}|false:một danh sách} đặt (theo tuyên bố của bên phát hành)',
		Unnamed: 'bên liên quan: một địa chỉ Elume chưa biết'
	},
	namedByChannel: 'đọc hàm và đối số bằng ABI do {channel} cung cấp',
	source:
		'{standing|Reproduced:mã nguồn từ {channel}, đã biên dịch lại tại đây|ChannelSays:mã nguồn từ {channel}|NotFound:không tìm thấy mã nguồn|other:chưa kiểm tra mã nguồn}',
	allowance: {
		token: '{unnamed|true:token tại địa chỉ {at}|false:{symbol}}',
		expired: 'đã hết hạn ({time})',
		never: 'không bao giờ hết hạn',
		until: 'đến {time}'
	},
	compared: {
		same: 'Suy luận: lần chạy nhận được {received}; nếu đối số {argument} tính theo token đó, yêu cầu này cần nhận về ít nhất {least}{scaled|true: (giá trị {rawLeast} của đối số {argument} là cùng con số đó, tính bằng đơn vị gốc của token)|false:}{hasShort|true:, tức là còn thiếu {short}|false:}',
		other:
			'lần chạy nhận được {received}: {hasShort|true:thiếu {short} so với mức tối thiểu {least}|false:ít hơn mức tối thiểu {least}} mà yêu cầu đặt ra{scaled|true: (giá trị {rawLeast} của đối số {argument} là cùng con số đó, tính bằng đơn vị gốc của token)|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:theo sự kiện hợp đồng phát ra: |false:}',
		of: '{@who|signer:{yours|true:{slot} của tài khoản bạn|false:{slot} của {account}}|observer:{yours|true:{slot} của tài khoản người gửi|false:{slot} của {account}}}',
		add: '{lead}{hasV|true:{account} thêm {v} vào {slot} của mình|false:{of} có thêm một thành viên}',
		remove: '{lead}{hasV|true:{account} gỡ {v} khỏi {slot} của mình|false:{of} bớt một thành viên}',
		transfer:
			'{lead}{of} {state|both:chuyển từ {before} sang {after}|after:chuyển sang {after}|before:không còn thuộc về {before}|other:được chuyển giao}',
		grant: '{lead}{account} cấp {role}{hasV|true: cho {v}|false:}',
		revoke: '{lead}{account} thu hồi {role}{hasV|true: của {v}|false:}',
		change:
			'{lead}{of} {state|both:đổi từ {before} thành {after}|after:trở thành {after}|before:không còn là {before}|other:thay đổi}',
		role: '{hasRole|true:vai trò {role}|false:một vai trò}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:một tệp mô tả ERC-7730 đã chứng thực mô tả lệnh gọi này|false:một tệp mô tả ERC-7730 trong sổ đăng ký, chưa chứng thực, mô tả lệnh gọi này}',
		descriptorTemplate: 'mẫu ERC-20 đọc lệnh gọi theo selector của nó',
		descriptorListedToken: 'một danh sách token có tên token này, và mẫu ERC-20 đọc lệnh gọi',
		descriptorNone: 'không có tệp mô tả ERC-7730 nào đăng ký cho hợp đồng này',
		descriptorNotRead: 'chưa đọc tệp mô tả ERC-7730 nào',
		descriptor: 'một tệp mô tả ERC-7730',
		sourceReproduced: 'mã nguồn của hợp đồng, lấy từ {channel}, đã biên dịch lại tại đây',
		sourceChannel: '{channel} cung cấp mã nguồn của hợp đồng',
		sourceNotFound: 'không thấy mã nguồn nào được công bố cho hợp đồng này',
		sourceNotChecked: 'chưa kiểm tra mã nguồn của hợp đồng',
		source: 'mã nguồn của hợp đồng',
		name: {
			ContractName: 'mã nguồn đặt tên hợp đồng là {name}',
			SelfDeclared: 'hợp đồng tự gọi mình là {name}',
			Ens: 'tên ENS của địa chỉ này là {name}',
			KnownProtocol: 'địa chỉ này có tên {name}',
			ExplorerName:
				'một trình khám phá khối gọi địa chỉ này là {name} (tuyên bố của trình khám phá, chưa kiểm tra)'
		},
		nameOther: 'địa chỉ này có tên {name}',
		listsBlocked: 'danh sách chặn {names} có ghi tên địa chỉ này',
		listsOn: 'danh sách {names} có ghi tên địa chỉ này',
		coverage: {
			OnNoList: 'không danh sách nào ghi tên địa chỉ này',
			NotOnLoadedLists: 'các danh sách đã tải không ghi tên địa chỉ này',
			NoListEnabled: 'chưa bật danh sách nào',
			Listed: 'một danh sách có ghi tên địa chỉ này'
		},
		coverageOther: 'một danh sách có ghi tên địa chỉ này',
		tokensNameThemselves:
			'{n|=1:tên của một token chỉ do chính token đó tự nhận|other:tên của {n} token chỉ do chính các token đó tự nhận}',
		explorerProfiles: 'một trình khám phá khối có hồ sơ của {n|=1:một địa chỉ|other:{n} địa chỉ}',
		claims: '{n|=1:một tuyên bố của bên thứ ba|other:{n} tuyên bố của bên thứ ba}',
		other: 'các bên thứ ba có tuyên bố về địa chỉ này',
		namedReproduced:
			'mã nguồn của hợp đồng, lấy từ {channel} và đã biên dịch lại tại đây, đặt tên hợp đồng là {name}',
		namedChannel: '{channel} cung cấp mã nguồn của hợp đồng, trong đó hợp đồng có tên {name}',
		namedOther: '{clause}; mã nguồn đặt tên hợp đồng là {name}'
	},
	inference: {
		which: '{hasCall|true:lệnh gọi {call}|false:lệnh gọi này}',
		callNamed: {
			ElumeTable: '{which} được hiểu là {name}, theo bảng hàm của Elume',
			SignatureDatabase:
				'{which} được đoán là {name}, dựa trên một cơ sở dữ liệu chữ ký hàm công khai',
			ChannelAbi: '{which} được hiểu là {name}, theo ABI do {channel} cung cấp',
			ReproducedAbi: '{which} được hiểu là {name}, theo mã nguồn đã biên dịch lại tại đây',
			ListedCode:
				'{which} được hiểu là {name}, theo ABI của một hợp đồng có trong danh sách của Elume'
		},
		callNamedOther: '{which} được hiểu là {name}',
		aChannel: 'một kênh cung cấp mã nguồn',
		selectorUnderDelegatecall:
			'selector trùng với selector của {signature}; mã thực sự chạy là mã của địa chỉ đích',
		readFromSelector: 'việc lệnh gọi làm gì được suy ra từ selector 4 byte của nó',
		requestKind: 'loại yêu cầu được suy ra từ các trường của nó',
		runReading: 'các sự kiện và thay đổi của lần chạy được đọc theo quy tắc kinh nghiệm',
		other: '{n} suy luận khác',
		own: 'cách Elume tự đọc yêu cầu này'
	},
	head: {
		CallsFunction: '{hasFn|true:Gọi hàm {fn}{hasTo|true: trên {to}|false:}|false:Gọi {to}}',
		CallsUnnamed:
			'Gọi một hàm chưa rõ tên{hasSel|true: {sel}|false:}{hasTo|true: trên {to}|false:}',
		SendsValue: 'Gửi coin gốc của mạng đến {to}',
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:Bạn ký dữ liệu có cấu trúc{hasType|true: {type}|false:}{hasVerifier|true: cho {verifier}|false:}{hasInner|true:; giao dịch Safe: {inner}|false:}|observer:Người ký đang ký dữ liệu có cấu trúc{hasType|true: {type}|false:}{hasVerifier|true: cho {verifier}|false:}{hasInner|true:; giao dịch Safe: {inner}|false:}}',
		SignsMessage: '{@who|signer:Bạn ký một thông điệp|observer:Người ký đang ký một thông điệp}',
		SignsRawHash:
			'{@who|signer:Bạn ký một mã băm thô 32 byte|observer:Người ký đang ký một mã băm thô 32 byte}',
		FactsOnly: 'Những gì yêu cầu nêu ra, do Elume đọc hoặc tính ra',
		RunReverts: 'Thất bại{hasWhy|true:: {why}|false:}',
		RunSucceedsPays: 'trả cho {n} bên khác',
		RunSucceedsNone:
			'{power|true:Bản thân giao dịch này không chuyển tài sản nào; những gì nó cho phép làm về sau nằm ở mục “Về sau” trên thẻ|false:{@who|signer:Thành công; số dư {other|true:của {owner}|false:của bạn} không thay đổi|observer:Thành công; số dư {other|true:của {owner}|false:của người gửi} không thay đổi}}',
		RunSucceedsOther: 'Thành công; {owner}: {list}',
		RunSucceedsList: 'Thành công: {list}',
		RunNotRun: '{stopped|true:Dừng giữa chừng|false:Chưa chạy}{hasWhy|true:: {why}|false:}',
		NoRunForSignature: 'Chữ ký không có bước mô phỏng',
		NotEffectiveNow: '{full|true:Hiện không có hiệu lực: {why}|false:{x^}}',
		DeclaredDefault: 'các bên thứ ba có tuyên bố về địa chỉ này',
		NothingDeclared: 'Không bên thứ ba nào có tuyên bố về địa chỉ này',
		NothingInferred: 'Elume không suy luận điều gì ở đây',
		SpecificNote: '{n} điều riêng ở yêu cầu này',
		GenericNote: '{n} giới hạn chung của mọi lần chạy',
		SpecificUnknowns: 'Một phần việc yêu cầu này làm chưa xác định được',
		NothingSpecific: 'Không có điều chưa biết nào riêng ở yêu cầu này',
		NothingUnknown: 'Không có điều gì chưa biết'
	},
	overview: {
		each: 'từng mục: {list}',
		manyMore: '{first} và {more} token khác',
		manyOf:
			'{@who|signer:{at|true:số dư {owned|true:của {owner}|false:của bạn} đối với {list}|false:{hasList|true:{list}|false:token} {owned|true:của {owner}|false:của bạn}}|observer:{at|true:số dư {owned|true:của {owner}|false:của người gửi} đối với {list}|false:{hasList|true:{list}|false:token} {owned|true:của {owner}|false:của người gửi}}}',
		many: '{@who|signer:{unlimited|true:Bạn cấp quyền cho {whom} chi tiêu toàn bộ {of}.|false:Bạn cấp quyền cho {whom} chi tiêu {of}.}|observer:{unlimited|true:Giao dịch này cấp quyền cho {whom} chi tiêu toàn bộ {of}.|false:Giao dịch này cấp quyền cho {whom} chi tiêu {of}.}}',
		changesInAll: 'tổng cộng {n} thay đổi',
		SendManyPays: '{pays}',
		SendManyEach: 'từng khoản: {list}',
		SendMany:
			'{@who|signer:Bạn gửi {hasTotal|true:{total}|false:{asset}}{hasTo|true: đến {to}|false:}{hasN|true:, chia thành {n} khoản|false:}.|observer:Giao dịch này gửi {hasTotal|true:{total}|false:{asset}}{hasTo|true: đến {to}|false:}{hasN|true:, chia thành {n} khoản|false:}.}',
		HandControl:
			'{@who|signer:{by|none:Bạn trao|yours:Qua {whose}, bạn trao|other:Bạn để {whose} trao} quyền kiểm soát {target} cho {to}{hasControl|true:: {control}|false:}.|observer:{by|none:Giao dịch này trao|yours:Qua {whose}, người gửi trao|other:Giao dịch này để {whose} trao} quyền kiểm soát {target} cho {to}{hasControl|true:: {control}|false:}.}',
		RunEmitsApproval:
			'{@who|signer:Trong lần chạy, sự kiện của chính token{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:} ghi nhận quyền chi tiêu {size|unlimited:không giới hạn số lượng |amount:{amount} |other:}mà bạn cấp cho {spender}.|observer:Trong lần chạy, sự kiện của chính token{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:} ghi nhận quyền chi tiêu {size|unlimited:không giới hạn số lượng |amount:{amount} |other:}mà người gửi cấp cho {spender}.}',
		Unclear: 'Không có gì trong yêu cầu này nêu rõ nó làm gì.',
		Batch: '{hasN|true:{n} lệnh gọi|false:Nhiều lệnh gọi}, theo thứ tự sau:',
		DescribedCall:
			'Theo tệp mô tả, đây là “{title}”{hasFn|true: ({fn})|false:}{hasTo|true:, một lệnh gọi đến {to}|false:}.',
		RunSucceeds:
			'{@who|signer:{state|count:Tài khoản của bạn: {n} thay đổi|list:Tài khoản của bạn: {list}|power:Bản thân giao dịch này không chuyển tài sản nào; những gì nó cho phép làm về sau nằm ở mục “Về sau”.|other:Thành công; số dư của bạn không thay đổi.}|observer:{state|count:Tài khoản của người gửi: {n} thay đổi|list:Tài khoản của người gửi: {list}|power:Bản thân giao dịch này không chuyển tài sản nào; những gì nó cho phép làm về sau nằm ở mục “Về sau”.|other:Thành công; số dư của người gửi không thay đổi.}}',
		WhenExecuted:
			'{state|count:Khi thực thi: {n} thay đổi|list:Khi thực thi: {list}|power:Khi thực thi, bản thân giao dịch này không chuyển tài sản nào; những gì nó cho phép làm về sau nằm ở mục “Về sau”.|other:Khi thực thi, không ghi nhận thay đổi số dư nào.}',
		Reverts: '{hasWhy|true:Thất bại: {why}|false:Thất bại: hợp đồng dừng và hoàn tác (revert)}',
		OffChainSignature:
			'{@who|signer:{hasSpender|true:Khi bạn ký, chữ ký không được chạy và cũng không được gửi lên chuỗi; {spender} có thể dùng nó về sau (xem “Về sau”).|false:Khi bạn ký, chữ ký không được chạy và cũng không được gửi lên chuỗi.}|observer:{hasSpender|true:Khi ký, chữ ký không được chạy và cũng không được gửi lên chuỗi; {spender} có thể dùng nó về sau (xem “Về sau”).|false:Khi ký, chữ ký không được chạy và cũng không được gửi lên chuỗi.}}',
		Sentence: '{x^}.',
		NotSimulated:
			'{state|Pending:Đang mô phỏng…|Inconclusive:Lần chạy dừng giữa chừng: {why}|other:Chưa mô phỏng: {why}}',
		MaySpendAllAbove:
			'{@who|signer:{spender^} có thể chuyển đi toàn bộ số dư {above} token nêu trên {owned|true:của {owner}|false:của bạn} bất cứ lúc nào{sig|true:: thu hồi quyền không hủy được chữ ký này trước khi nó được dùng; chữ ký chỉ hết dùng được khi hết hạn hoặc khi nonce của nó đã được dùng|false:, cho đến khi quyền này được thu hồi}.|observer:{spender^} có thể chuyển đi toàn bộ số dư {above} token nêu trên {owned|true:của {owner}|false:của người gửi} bất cứ lúc nào{sig|true:: thu hồi quyền không hủy được chữ ký này trước khi nó được dùng; chữ ký chỉ hết dùng được khi hết hạn hoặc khi nonce của nó đã được dùng|false:, cho đến khi quyền này được thu hồi}.}',
		MaySpendAllMore: '{first} và các token khác (tổng cộng {total} token)',
		MaySpendAllUntilRevoked:
			'{@who|signer:{spender^} có thể chuyển đi toàn bộ {at|true:số dư {owned|true:của {owner}|false:của bạn} đối với {list}|false:{list} {owned|true:của {owner}|false:của bạn}} bất cứ lúc nào{sig|true:: thu hồi quyền không hủy được chữ ký này trước khi nó được dùng; chữ ký chỉ hết dùng được khi hết hạn hoặc khi nonce của nó đã được dùng|false:, cho đến khi quyền này được thu hồi}.|observer:{spender^} có thể chuyển đi toàn bộ {at|true:số dư {owned|true:của {owner}|false:của người gửi} đối với {list}|false:{list} {owned|true:của {owner}|false:của người gửi}} bất cứ lúc nào{sig|true:: thu hồi quyền không hủy được chữ ký này trước khi nó được dùng; chữ ký chỉ hết dùng được khi hết hạn hoặc khi nonce của nó đã được dùng|false:, cho đến khi quyền này được thu hồi}.}',
		MaySpendUpToAbove:
			'{@who|signer:{spender^} có thể chuyển đi từ số dư của {owned|true:{owner}|false:bạn}, với mỗi token trong {above} token nêu trên, tối đa đúng hạn mức đã nêu cho token đó.|observer:{spender^} có thể chuyển đi từ số dư của {owned|true:{owner}|false:người gửi}, với mỗi token trong {above} token nêu trên, tối đa đúng hạn mức đã nêu cho token đó.}',
		MayControl:
			'{@who|signer:{hasOwner|true:Khi {owner} chuyển giao, {controller} có thể kiểm soát {hasT|true:{t}|false:tài khoản của bạn} từ đó trở đi{hasControl|true:: {control}|false:}.|false:Từ đó trở đi, {controller} có thể kiểm soát {hasT|true:{t}|false:tài khoản của bạn}{hasControl|true:: {control}|false:}.}|observer:{hasOwner|true:Khi {owner} chuyển giao, {controller} có thể kiểm soát {hasT|true:{t}|false:tài khoản của người gửi} từ đó trở đi{hasControl|true:: {control}|false:}.|false:Từ đó trở đi, {controller} có thể kiểm soát {hasT|true:{t}|false:tài khoản của người gửi}{hasControl|true:: {control}|false:}.}}',
		MayActAsDelegate:
			'{@who|signer:Từ đó trở đi, {controller} có thể hành động thay mặt {hasWhose|true:{whose}|false:bạn}{hasWhere|true: trong {where}|false:}.|observer:Từ đó trở đi, {controller} có thể hành động thay mặt {hasWhose|true:{whose}|false:người gửi}{hasWhere|true: trong {where}|false:}.}',
		MayRunAsAccount:
			'{@who|signer:{called|true:Khi thực thi, mã của {code} chạy dưới danh nghĩa {hasOwner|true:{owner}|false:tài khoản của bạn}: mã này làm được mọi việc tài khoản đó làm được, kể cả chuyển đi toàn bộ những gì tài khoản đang giữ.|false:Mã của {code} có thể chạy dưới danh nghĩa {hasOwner|true:{owner}|false:tài khoản của bạn}: mã này làm được mọi việc tài khoản đó làm được, kể cả chuyển đi toàn bộ những gì tài khoản đang giữ.}|observer:{called|true:Khi thực thi, mã của {code} chạy dưới danh nghĩa {hasOwner|true:{owner}|false:tài khoản của người gửi}: mã này làm được mọi việc tài khoản đó làm được, kể cả chuyển đi toàn bộ những gì tài khoản đang giữ.|false:Mã của {code} có thể chạy dưới danh nghĩa {hasOwner|true:{owner}|false:tài khoản của người gửi}: mã này làm được mọi việc tài khoản đó làm được, kể cả chuyển đi toàn bộ những gì tài khoản đang giữ.}}',
		MayFill:
			'{hasUntil|true:Cho đến {until}, lệnh này|false:Lệnh này} có thể được khớp{hasVia|true: qua {via}|false:}{hasGives|true:; khi khớp, lệnh lấy đi {gives}|false:}.',
		MayUseSignature:
			'{@who|signer:Chữ ký của {hasSigner|true:{signer}|false:bạn} có thể được dùng về sau.|observer:Chữ ký của {hasSigner|true:{signer}|false:người gửi} có thể được dùng về sau.}',
		MayMoveEveryToken:
			'{@who|signer:{operator^} có thể chuyển đi mọi token {collection} mà {hasOwner|true:{owner}|false:tài khoản của bạn} nắm giữ, kể cả những token nhận sau này, cho đến khi quyền này bị thu hồi.|observer:{operator^} có thể chuyển đi mọi token {collection} mà {hasOwner|true:{owner}|false:tài khoản người gửi} nắm giữ, kể cả những token nhận sau này, cho đến khi quyền này bị thu hồi.}',
		MayTransferWithSignature:
			'{by|payee:Chỉ người nhận {caller} mới có thể gửi chữ ký này lên để chuyển|caller:Chỉ {caller} mới có thể gửi chữ ký này lên để chuyển|other:Bất kỳ ai giữ chữ ký này đều có thể chuyển} {hasWhat|true:{what}|false:số token}{hasOwner|true: từ {owner}|false:} đến {to}{hasFrom|true: sau {from}|false:}{never|true:|false:, trước {until}}, chỉ một lần{never|true: (chữ ký không bao giờ hết hạn)|false:}.'
	},
	listNames: {
		'OFAC sanctions': 'OFAC (lệnh trừng phạt)',
		'Safe deployments': 'Safe (hợp đồng đã triển khai)',
		'Uniswap deployments': 'Uniswap (hợp đồng đã triển khai)'
	}
} satisfies BriefTemplates;
