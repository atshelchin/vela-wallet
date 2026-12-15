/** Lời của bảng SignThis, tiếng Việt (cấu trúc: xem en.ts). */
import type { SignThisStrings } from './en.ts';

export const signthisVi = {
	title: 'Một yêu cầu ký SignThis',
	lede: 'Elume đã đọc yêu cầu này theo đúng cách trang ký SignThis đọc nó, bằng chính mã của trang đó, ngay trong trình duyệt này.',
	method: {
		get: 'Ký bằng một khóa truy cập (passkey) đã có',
		create: 'Tạo một khóa truy cập (passkey) mới'
	},
	challenge: {
		label: 'Challenge mà Elume tính từ yêu cầu',
		compare: 'Hãy so nó với dấu vân tay mà trang ký hiển thị. Hai giá trị phải giống nhau.',
		equal: 'Nó trùng với challenge mà bên yêu cầu tự tính (expect).',
		differs: 'Nó khác challenge mà bên yêu cầu tự tính (expect), giá trị đó là',
		differsMeans:
			'Trang ký trả lời “mismatch” cho yêu cầu này và không ký gì cả. Phần bên dưới là những gì công thức ghi.',
		how: 'do chính mã của SignThis tính tại đây từ yêu cầu',
		copy: 'Sao chép challenge',
		fingerprint: 'Dấu vân tay',
		fingerprintSha256: 'Dấu vân tay là phần đầu SHA-256 của challenge này.'
	},
	stopped: {
		malformed: 'Trang ký không đọc được yêu cầu này: câu trả lời là “malformed”.',
		unsupported: 'Trang ký không hỗ trợ yêu cầu này: câu trả lời là “unsupported”.',
		refused: 'Trang ký sẽ không ký yêu cầu này: câu trả lời là “refused”.',
		reason: 'Lý do mã của SignThis đưa ra',
		rule: 'Đây là quy tắc của chính SignThis, do chính mã của nó áp dụng. Không có gì được ký, nên Elume không có challenge để so và không có gì để giải thích.',
		why: {
			hash_of_signed_message:
				'Hàm băm của dữ liệu bắt đầu bằng 0x19 phải được viết thành bước EIP-712 hoặc EIP-191, để hiển thị đúng như bản chất của nó.',
			bad_operation:
				'Trường operation của một lần thực thi không phải 0 (call) cũng không phải 1 (delegatecall).',
			delegatecall_target:
				'Một delegatecall tới địa chỉ không có trong danh sách của SignThis (MultiSend, MultiSendCallOnly): việc này trao tài khoản cho mã tại địa chỉ đó.',
			delegatecall_data:
				'Một delegatecall có dữ liệu không phải là multiSend đúng định dạng: trang ký phải đọc được từng mục.',
			delegatecall_in_batch: 'Một mục trong lô tự nó là một delegatecall.',
			no_expiry: 'Một SafeOp có validUntil bằng 0: chữ ký của nó sẽ có hiệu lực mãi mãi.',
			too_large: 'Yêu cầu lớn hơn 1 MiB, mức tối đa mà trang ký đọc được.'
		} as Record<string, string>
	},
	rp: {
		label: 'rpId mà bên yêu cầu mong đợi',
		note: 'Chỉ trang ký mới kiểm tra được giá trị này; Elume không kiểm tra.'
	},
	facts: {
		amount: 'Số lượng, theo đơn vị của token',
		noLimit: '(không giới hạn)',
		tokenHow:
			'do mã của SignThis suy ra từ chuỗi và địa chỉ token được ký, bằng bảng token có sẵn của SignThis (không phải danh sách token của Elume, thứ báo cáo bên dưới dùng)',
		coinHow: 'tính bằng coin của chuỗi, theo tên trong bảng có sẵn của SignThis',
		networkHow: 'tên do bảng mạng có sẵn của SignThis đặt theo chain id được ký'
	},
	differ: {
		says: (said: string, signed: string) =>
			`Bên yêu cầu nói ${said}. Nội dung được ký là ${signed}.`,
		title: 'Khác với nội dung được ký',
		how: 'do chính mã của SignThis phát hiện: nó chỉ chỉ ra chỗ khác biệt rõ ràng và không bao giờ nói một lời khẳng định là đúng'
	},
	read: {
		title: 'Nội dung được ký',
		forAccount: (kind: string) => `Ký cho tài khoản, dưới dạng ${kind}`,
		chain: 'Chuỗi',
		module: 'Mô-đun Safe 4337 (hợp đồng xác minh)',
		entryPoint: 'EntryPoint',
		multisig: 'Multisig có giao dịch được xác nhận',
		calls: 'Những gì tài khoản thực thi',
		message: 'Thông điệp',
		messageHex: 'Thông điệp dưới dạng byte (không phải văn bản in được)',
		typed: (type: string) => `Dữ liệu có kiểu: ${type}`,
		text: 'Challenge chính là đoạn văn bản này, được ký nguyên văn',
		values:
			'SignThis không nhận ra cấu trúc nào trong công thức này: mọi giá trị nằm trong “Tất cả giá trị”.',
		send: (value: string) => `Gửi ${value} wei`,
		to: 'Đến',
		token: 'Hợp đồng token',
		value: 'Giá trị (wei)',
		unread: (bytes: number) => `Một lệnh gọi có ${bytes} byte dữ liệu mà SignThis không đọc được`,
		opaque: 'mờ: có thể che giấu nội dung',
		batch: (n: number) => `Một lô gồm ${n} lệnh gọi`,
		delegate: (name: string) => `chạy bằng delegatecall tới ${name}`,
		executes: 'Tài khoản này thực thi:',
		controls: 'Thay đổi người kiểm soát tài khoản',
		refund: 'Hoàn phí gas (gasPrice lớn hơn 0)',
		fee: 'Phí mạng cao nhất (wei)',
		feeNote:
			'Tính từ các giới hạn gas đã ký và maxFeePerGas: (verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas.',
		paymaster:
			'Có chỉ định paymaster (paymasterAndData không rỗng): paymaster có thể trả phí thay.',
		validUntil: 'Có hiệu lực đến',
		validAfter: 'Có hiệu lực từ',
		deploys: (bytes: number) =>
			`initCode không rỗng (${bytes} byte): thao tác này sẽ triển khai tài khoản trước.`,
		byDelegatecall: 'bằng delegatecall',
		found: 'SignThis tìm thấy bên trong các giá trị được băm.',
		sender: 'Bên gửi (tài khoản)',
		entryPointVersion: (v: string) => `EntryPoint (v${v})`,
		creation: {
			title: 'Tạo tài khoản trước',
			factory: 'Factory',
			singleton: 'Bản triển khai (singleton)',
			owners: 'Chủ sở hữu',
			threshold: 'Ngưỡng',
			fallbackHandler: 'Trình xử lý dự phòng',
			setup: 'sau đó setup chạy, bằng delegatecall:',
			payment: 'Trả phí cho việc tạo'
		},
		claims: 'Điều bên yêu cầu nói (không được ký)',
		name: 'Tên của khóa truy cập mới',
		all: (values: number, opaque: number) =>
			opaque === 0 ? `Tất cả giá trị (${values})` : `Tất cả giá trị (${values}, ${opaque} mờ)`
	},
	source: {
		signed: 'được ký',
		signedMeans:
			'thuộc nội dung được ký: đổi tên hoặc giá trị sẽ cho ra chữ ký mà hợp đồng từ chối',
		page: 'suy ra',
		pageMeans: 'do mã của SignThis suy ra từ các byte được ký',
		requester: 'lời bên yêu cầu',
		requesterMeans: 'chỉ là lời bên yêu cầu: không được ký và không kiểm tra được'
	},
	derived: {
		title: 'Những gì Elume giải thích bên dưới',
		'safe-op': (n: number) =>
			n === 1
				? 'Lệnh gọi mà Safe thực hiện khi thao tác này được thực thi, gửi từ địa chỉ của Safe trên chuỗi của nó.'
				: `${n} lệnh gọi mà Safe lần lượt thực hiện khi thao tác này được thực thi, gửi từ địa chỉ của Safe trên chuỗi của nó thành một lô không thể tách rời.`,
		'safe-op-whole':
			'Toàn bộ thao tác: công cụ đọc SafeOp như một thao tác người dùng ERC-4337 của tài khoản này.',
		'user-op': (n: number) =>
			n === 1
				? 'Lệnh gọi mà tài khoản thực hiện khi thao tác người dùng này được thực thi, gửi từ địa chỉ của tài khoản trên chuỗi của nó.'
				: `${n} lệnh gọi mà tài khoản lần lượt thực hiện khi thao tác người dùng này được thực thi, gửi từ địa chỉ của tài khoản trên chuỗi của nó thành một lô không thể tách rời.`,
		'user-op-whole':
			'Toàn bộ thao tác người dùng: công cụ đọc nó như một thao tác người dùng ERC-4337 của tài khoản này.',
		creation:
			'Các chủ sở hữu, ngưỡng, factory và setup này chính là những gì initCode được ký mã hóa.',
		creationAddress:
			'Việc factory có tạo tài khoản tại địa chỉ Safe của SafeOp hay không không được kiểm tra ở đây.',
		creationSetup:
			'Delegatecall của setup làm gì với tài khoản mới không được chạy hay giải thích ở đây.',
		attributed: (v: string) =>
			`Bên gửi và chuỗi là các giá trị được băm ở đúng vị trí mà EntryPoint v${v} đặt chúng trong một thao tác người dùng; không phần nào khác của yêu cầu nêu chúng.`,
		executesAccount:
			'Việc tài khoản thực hiện các lệnh gọi này dựa trên cách hàm execute hoạt động trong các bản triển khai thông dụng (Coinbase Smart Wallet, tài khoản ERC-7579); mã của tài khoản không được kiểm tra ở đây.',
		atomicAccount:
			'Hàm lô của tài khoản được coi là hoàn tác mọi lệnh gọi nếu một lệnh thất bại; công cụ nhận chúng thành một lô không thể tách rời. Mã của tài khoản không được kiểm tra ở đây.',
		runAccount:
			'Báo cáo chạy các lệnh gọi như thể tài khoản gửi trực tiếp. Nó không chạy EntryPoint hay bước xác thực của tài khoản (chữ ký passkey, nonce), nên không cho biết thao tác có được chấp nhận hay không.',
		'safe-tx': 'Chính giao dịch Safe: công cụ chạy nó qua execTransaction của chính Safe.',
		message: 'Thông điệp mà Safe ký, đọc như một yêu cầu personal_sign của Safe.',
		'typed-data': 'Dữ liệu có kiểu mà Safe ký, đọc như một yêu cầu eth_signTypedData_v4 của Safe.',
		approval:
			'Giao dịch multisig mà chữ ký này xác nhận, đọc như một yêu cầu eth_signTypedData_v4 của tài khoản thành viên.',
		checks:
			'Dựng lại yêu cầu từ những gì công cụ nhận được thì ra đúng challenge đó: công cụ đọc chính nội dung được ký.',
		checksFailed:
			'Dựng lại yêu cầu từ những gì công cụ sẽ nhận thì không ra cùng challenge, nên Elume không giải thích nó.',
		checksHow: 'challenge được tính lại từ yêu cầu đưa cho công cụ',
		executes:
			'Việc Safe thực hiện các lệnh gọi này dựa trên mã của Safe4337Module: executeUserOp khiến Safe thực thi lệnh gọi, và delegatecall tới MultiSend chạy từng mục như một lệnh gọi từ Safe. Mô-đun tại hợp đồng xác minh không được kiểm tra ở đây.',
		erc1271:
			'Việc điều này được tính là chữ ký của chính Safe (ERC-1271) dựa trên trình xử lý dự phòng của Safe (CompatibilityFallbackHandler), không được kiểm tra ở đây.',
		approves:
			'Việc điều này được tính là xác nhận của thành viên dựa trên việc multisig kiểm tra chữ ký hợp đồng bằng isValidSignature của thành viên trên dữ liệu của giao dịch này, không được kiểm tra ở đây.',
		signer:
			'Yêu cầu không nói chủ sở hữu nào ký: công cụ nhận địa chỉ của chính Safe làm người ký, nên các xác nhận mà lần chạy cần đều là giả định (báo cáo nói rõ là những xác nhận nào).',
		atomic:
			'MultiSend chạy các mục theo thứ tự và hoàn tác tất cả nếu một mục thất bại; công cụ nhận chúng thành một lô không thể tách rời.',
		limitsTitle: 'Những gì báo cáo bên dưới không cho biết',
		run: 'Báo cáo chạy các lệnh gọi như thể Safe gửi trực tiếp. Nó không chạy EntryPoint, mô-đun hay bước xác thực của tài khoản (chữ ký passkey, nonce), nên không cho biết thao tác có được chấp nhận hay không.',
		gas: 'Không có paymaster nào được chỉ định: theo ERC-4337, tài khoản trả phí mạng, tối đa bằng mức phí cao nhất ở trên. Lần chạy của báo cáo không tính khoản phí này.',
		gasPaymaster:
			'Có chỉ định paymaster: paymaster có thể trả phí mạng thay cho tài khoản. Elume không đọc và không kiểm tra nó.',
		window:
			'EntryPoint chỉ chấp nhận thao tác trong khoảng thời gian hiệu lực đã ký; lần chạy của báo cáo không áp dụng khoảng thời gian này.',
		undeployed:
			'Tài khoản được triển khai trước bằng initCode. Lần chạy của báo cáo không triển khai nó: các lệnh gọi được gửi từ địa chỉ theo trạng thái hiện tại trên chuỗi.',
		userOp: 'Giải thích SafeOp như một thao tác người dùng',
		calls: 'Giải thích các lệnh gọi mà Safe thực hiện',
		userOpAccount: 'Giải thích nó như một thao tác người dùng',
		callsAccount: 'Giải thích các lệnh gọi mà tài khoản thực hiện',
		request: 'Yêu cầu đưa cho công cụ',
		below:
			'Bên dưới là báo cáo thông thường của Elume về yêu cầu đó. Mỗi nhận định đều có nhãn riêng.'
	},
	none: {
		text: 'Challenge này là văn bản, chẳng hạn một số dùng một lần để đăng nhập hay chứng minh. Elume cho thấy được nội dung được ký, nhưng không nói được trang web hay hợp đồng làm gì với nó.',
		create:
			'Một khóa truy cập mới. Thiết bị xác thực ghi lại challenge này khi chứng thực khóa; nó không cho phép giao dịch nào. Công cụ của Elume không có gì để giải thích.',
		unattributed:
			'SignThis tìm thấy các lệnh gọi bên trong nội dung được băm, nhưng không có gì trong yêu cầu cho biết chắc chắn tài khoản nào thực hiện chúng, trên chuỗi nào. Elume cho thấy nội dung được ký và không gán các lệnh gọi này cho tài khoản nào.',
		other:
			'Elume cho thấy được nội dung được ký, nhưng không nói được hợp đồng làm gì với nó: SignThis không nhận ra giao dịch, thông điệp hay dữ liệu có kiểu nào trong công thức này.'
	},
	privacy:
		'Việc đọc yêu cầu này và tính challenge diễn ra trong trang này: yêu cầu không được gửi tới máy chủ của Elume (liên kết đặt nó sau dấu #, phần địa chỉ mà trình duyệt không bao giờ gửi đi). Khi giải thích nó làm gì, Elume đọc chuỗi như với mọi yêu cầu: lệnh gọi và các địa chỉ trong đó được gửi tới một nút RPC (mặc định là bộ chuyển tiếp của Elume) và các sổ đăng ký công khai.',
	privacyLink: 'Những gì được gửi đi, và tới đâu'
} satisfies SignThisStrings;
