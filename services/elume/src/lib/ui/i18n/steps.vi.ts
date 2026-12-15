/**
 * Các dòng tiến trình của lõi (“Reading the latest block…”) và vài giá trị hay gặp, bằng tiếng
 * Việt: `{}` là giá trị của lõi, đặt vào chỗ `{0}`, `{1}`… nguyên như cũ. Chỉ người viết bản tiếng
 * Việt sửa tệp này (docs/locales.md).
 */
import type { StepWords } from './steps.ts';

export const STEPS_VI = {
	lines: {
		'Reading the latest block…': 'Đang đọc khối mới nhất…',
		'Reading the chain…': 'Đang đọc dữ liệu chuỗi…',
		'Reading the code on chain…': 'Đang đọc mã trên chuỗi…',
		"Reading the implementation's code…": 'Đang đọc mã của hợp đồng implementation…',
		'Reading balances…': 'Đang đọc số dư…',
		"Reading the moved tokens' balances before and after…":
			'Đang đọc số dư trước và sau của các token được chuyển…',
		'Reading the ERC-7730 registry and rendering with its descriptor…':
			'Đang đọc sổ đăng ký ERC-7730 và hiển thị theo tệp mô tả…',
		"Asking CoW's API for the app data…": 'Đang hỏi API của CoW về app data…',
		'Starting the simulation…': 'Đang bắt đầu mô phỏng…',
		'Simulating: round {}, {} state reads so far…':
			'Đang mô phỏng: vòng {0}, đã đọc trạng thái {1} lần…',
		'Reading state: round {}, {} reads so far…': 'Đang đọc trạng thái: vòng {0}, đã đọc {1} lần…',
		'Asking {} for verified sources…': 'Đang hỏi {0} về mã nguồn đã xác minh…',
		'Asking {} for verified sources for the implementation…':
			'Đang hỏi {0} về mã nguồn đã xác minh của hợp đồng implementation…',
		'Checking whether it is a proxy…': 'Đang kiểm tra xem đây có phải proxy không…',
		'Looking up the selector on 4byte.sourcify.dev…': 'Đang tra selector trên 4byte.sourcify.dev…',
		'Looking up transaction {} on {}…': 'Đang tìm giao dịch {0} trên mạng {1}…',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'Đang tìm giao dịch {0} qua relay của Elume trên {1} mạng mà relay phục vụ ({2} mạng đã trả lời)…',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'Đang đọc hồ sơ của địa chỉ {0} (chuỗi, trình khám phá khối, các nhà cung cấp)…',
		'Reading…': 'Đang đọc…',
		"of the chain's native coin (18 decimals)": 'coin gốc của mạng (18 chữ số thập phân)',
		none: 'không có',
		'not set': 'chưa đặt'
	},
	compiling: 'Đang biên dịch mã nguồn hợp đồng trong trình duyệt…',
	nativeUnit: '{n} coin gốc của mạng (18 chữ số thập phân)'
} satisfies StepWords;
