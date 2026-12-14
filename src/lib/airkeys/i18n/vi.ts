/** Lời của bảng AirKeys, tiếng Việt (cấu trúc: xem en.ts). */
import type { AirKeysStrings } from './en.ts';

export const airkeysVi = {
	title: 'Một yêu cầu ký AirKeys',
	digits: {
		label: 'So với điện thoại của bạn',
		compare: 'Điện thoại hiển thị các chữ số đầu của nội dung nó ký. Chúng phải giống nhau.',
		how: 'do Elume tính tại đây từ yêu cầu'
	},
	what: {
		safeTx: 'Một giao dịch Safe',
		typed: (type: string) => `Dữ liệu có kiểu: ${type}`,
		message: 'Một thông điệp (personal_sign)',
		messageHex: 'Một thông điệp dưới dạng byte (không phải văn bản in được)',
		safe: 'Safe',
		contract: 'Hợp đồng xác minh',
		chain: 'Chuỗi',
		chainHow: 'tên lấy từ chainId được ký',
		safeTxHash: 'Mã băm này là safeTxHash của giao dịch.',
		safeTxHashHow:
			'mã băm riêng của Safe cho một giao dịch; dựa trên giả định hợp đồng là một Safe (v1.3.0 trở lên), điều này không được kiểm tra tại đây'
	},
	signer: {
		label: (index: number) => `Ký bằng tài khoản AirKeys #${index}`,
		eoa: 'một tài khoản thông thường (EOA)',
		how: 'yêu cầu ghi tên tài khoản này; điện thoại chỉ ký nếu đây là tài khoản của chính nó ở số thứ tự đó'
	},
	proves: {
		title: 'Các chữ số giống nhau chứng minh điều gì',
		yes: 'Điện thoại sắp ký đúng dữ liệu mà Elume đã đọc tại đây.',
		no: 'Elume không thấy được điện thoại, nên không thể biết điện thoại đã quét đúng mã này hay chưa. Tám chữ số chỉ là một phép kiểm tra ngắn: người cố tình có thể tạo dữ liệu khác bắt đầu bằng đúng các chữ số đó.',
		not: 'Các chữ số không cho biết dữ liệu làm gì. Báo cáo bên dưới giải thích điều đó.'
	},
	details: {
		title: 'Mã băm và những gì Elume giải thích',
		digest: 'Mã băm đầy đủ',
		typedHow: 'EIP-712: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191: keccak256("\\x19Ethereum Signed Message:\\n" ‖ độ dài ‖ thông điệp)',
		copy: 'Sao chép mã băm',
		id: 'ID yêu cầu',
		checks: (method: string) =>
			`Elume giải thích nó bên dưới như một yêu cầu ${method} từ tài khoản này. Dựng lại từ yêu cầu đó thì ra đúng mã băm này.`,
		checksHow: 'mã băm được tính lại từ yêu cầu đưa cho công cụ',
		checksFailed:
			'Dựng lại từ yêu cầu mà Elume sẽ đưa cho công cụ thì không ra cùng mã băm, nên Elume không giải thích nó.',
		threshold:
			'Chữ ký của một chủ sở hữu không thực thi giao dịch này. Safe thực thi nó khi đủ số chủ sở hữu (ngưỡng của nó) đã ký. Báo cáo bên dưới đọc các chủ sở hữu, ngưỡng và nonce từ chuỗi khi có thể.',
		request: 'Yêu cầu đưa cho công cụ',
		below:
			'Bên dưới là báo cáo thông thường của Elume về yêu cầu đó. Mỗi nhận định đều có nhãn riêng.'
	},
	stopped: {
		head: 'Đây là một yêu cầu AirKeys, nhưng không hợp lệ. Điện thoại từ chối nó.',
		reason: 'Lý do',
		rule: 'Elume kiểm tra tại đây theo các quy tắc của giao thức AirKeys. Không có gì được ký, nên không có chữ số nào để so.',
		why: {
			too_large: 'Yêu cầu lớn hơn 1 MiB.',
			not_json: 'Yêu cầu không phải là một đối tượng JSON duy nhất ở dạng UTF-8.',
			member_twice: 'Một đối tượng có cùng một thành viên hai lần.',
			bad_number:
				'Một số JSON không phải là số nguyên tối đa 2^53 − 1 (hãy viết số lớn hơn dưới dạng chuỗi).',
			lone_surrogate:
				'Một đoạn văn bản có một escape surrogate đơn lẻ, vốn không phải là một ký tự.',
			null_field: 'Một trường có giá trị null.',
			version: 'Chỉ đọc phiên bản 1 của giao thức ("airkeys": 1).',
			type: 'Elume chỉ đọc các yêu cầu "evm-sign" của AirKeys.',
			unknown_field: 'Một trường mà giao thức không định nghĩa.',
			missing_field: 'Thiếu một trường mà giao thức yêu cầu.',
			bad_id: 'id phải gồm từ 1 đến 64 chữ cái, chữ số, "_" hoặc "-".',
			bad_from: '"from" phải là một đối tượng có "index" và "address".',
			bad_index: 'Số thứ tự tài khoản phải là một số nguyên từ 0 đến 2147483647.',
			bad_address: 'Địa chỉ không phải là 0x và 40 chữ số hex.',
			bad_checksum: 'Chữ hoa và chữ thường của địa chỉ không khớp với checksum EIP-55 của nó.',
			both_payloads: 'Có cả "typedData" lẫn "message": một yêu cầu chỉ mang đúng một trong hai.',
			no_payload: 'Không có "typedData" cũng không có "message": không có gì để ký.',
			bad_message:
				'Thông điệp phải là 0x và hex chữ thường, hai chữ số cho mỗi byte, ít nhất một byte.',
			bad_typed_data: 'Không thể băm dữ liệu có kiểu này theo cách eth_signTypedData_v4 băm nó.'
		} as Record<string, string>
	},
	privacy:
		'Việc đọc yêu cầu này và tính mã băm diễn ra trong trang này: yêu cầu không được gửi tới máy chủ của Elume. Khi giải thích nó làm gì, Elume đọc chuỗi như với mọi yêu cầu.',
	privacyLink: 'Những gì được gửi đi, và tới đâu'
} satisfies AirKeysStrings;
