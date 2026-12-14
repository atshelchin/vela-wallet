/**
 * Bảng thuật ngữ của chế độ Đơn giản: một thuật ngữ được gạch chân chấm ở nơi nó xuất hiện, chạm
 * vào thì mở hai dòng giải thích ngay tại chỗ. `forms` là các cách thuật ngữ được viết trong văn
 * bản (dài trước, khớp nguyên từ, không phân biệt hoa thường; một dạng ngắn cũng khớp bên trong
 * cụm dài hơn của thuật ngữ khác, nên “lệnh” trần không phải một dạng: nó nằm trong “lệnh gọi”,
 * “lệnh chuyển”); `say` nói thuật ngữ là gì và cho phép điều gì, không bao giờ là nhận định hay
 * lời khuyên.
 */
import type { Glossary } from './types.ts';

export const glossaryVi: Glossary = {
	allowance: {
		forms: ['quyền chi tiêu', 'hạn mức', 'cấp quyền'],
		say: 'Cho phép một địa chỉ khác chuyển một loại token của bạn mà không cần hỏi lại. Quyền này còn hiệu lực cho đến khi dùng hết, hết hạn hoặc bạn thu hồi.'
	},
	unlimited: {
		forms: ['không giới hạn số lượng', 'không giới hạn'],
		say: 'Hạn mức không có mức trần: bên được cấp quyền có thể chuyển toàn bộ số token đó mà bạn đang có, hoặc có về sau.'
	},
	permit2: {
		forms: ['Permit2'],
		say: 'Hợp đồng do Uniswap phát triển để quản lý quyền chi tiêu ở một chỗ. Ứng dụng yêu cầu bạn cấp quyền cho Permit2 một lần; sau đó, bên khác chuyển token qua Permit2 chỉ cần một chữ ký của bạn.'
	},
	signature: {
		forms: ['chữ ký'],
		say: 'Lời xác nhận một nội dung, tạo bằng khóa riêng tư của bạn. Chữ ký không nhất thiết được đưa lên chuỗi, nhưng ai giữ chữ ký này cũng có thể dùng nó để làm đúng điều ghi trong đó.'
	},
	contract: {
		forms: ['hợp đồng'],
		say: 'Một chương trình trên chuỗi. Nó làm gì là do mã của nó quyết định; tên chỉ là cái tên nó tự đặt cho mình.'
	},
	proxy: {
		forms: ['proxy'],
		say: 'Hợp đồng lưu địa chỉ của một đoạn mã khác và chạy mã đó cho mỗi lệnh gọi. Bên quản lý proxy có thể đổi địa chỉ này, nên về sau proxy có thể hoạt động khác đi.'
	},
	hook: {
		forms: ['hook'],
		say: 'Một lệnh gọi thêm gắn vào lệnh CoW, tự chạy trước hoặc sau khi khớp lệnh. Nó làm gì tùy vào hợp đồng mà nó gọi.'
	},
	simulation: {
		forms: ['mô phỏng'],
		say: 'Elume chạy thử yêu cầu trước trên một bản sao trạng thái hiện tại của chuỗi để xem điều gì xảy ra. Đến lúc gửi thật, trạng thái của chuỗi có thể đã khác.'
	},
	order: {
		forms: ['đặt một lệnh', 'khớp lệnh', 'lệnh này'],
		say: 'Một đề nghị giao dịch đã ký: bạn đưa ra gì và nhận lại ít nhất bao nhiêu. Bên khác có thể khớp lệnh đến khi hết thời hạn.'
	},
	settlement: {
		forms: ['hợp đồng thanh toán'],
		say: 'Hợp đồng thực hiện một lệnh: nó lấy phần bạn đưa ra và giao cho bạn phần nhận về.'
	},
	reactor: {
		forms: ['reactor'],
		say: 'Hợp đồng mà UniswapX dùng để khớp lệnh. Nó tính các lần chuyển từ nội dung lệnh và kiểm tra chữ ký của bạn.'
	},
	safe: {
		forms: ['Safe'],
		say: 'Ví đa chữ ký: tài sản nằm trong một hợp đồng, và phải có đủ số chủ sở hữu đã định xác nhận thì tài sản mới được chuyển.'
	},
	smartAccount: {
		forms: ['tài khoản thông minh'],
		say: 'Tài khoản do mã hợp đồng điều khiển. Nó thực hiện một thao tác ra sao là do mã riêng của tài khoản quyết định.'
	},
	entryPoint: {
		forms: ['EntryPoint'],
		say: 'Hợp đồng cổng vào dùng chung cho các tài khoản thông minh. Bundler đưa UserOperation cho nó; nó kiểm tra từng UserOperation rồi mới chạy.'
	},
	delegatecall: {
		forms: ['DELEGATECALL'],
		say: 'Lệnh gọi đặc biệt chạy mã của hợp đồng khác với quyền và tài sản của bên gọi. Safe dùng cách này qua MultiSend để gửi một loạt lệnh gọi; trỏ sang mã khác là giao toàn quyền Safe cho mã đó.'
	},
	eip7702: {
		forms: ['EIP-7702'],
		say: 'Bản nâng cấp cho phép một tài khoản thường chạy mã của một hợp đồng. Khi đã thiết lập, đoạn mã đó có thể điều khiển tài sản trong tài khoản.'
	},
	nonce: {
		forms: ['nonce'],
		say: 'Con số dùng một lần gắn với mỗi chữ ký hay giao dịch. Số đã dùng thì không dùng lại được, nên không thể phát lại cùng một chữ ký.'
	},
	deadline: {
		forms: ['thời hạn', 'hết hạn'],
		say: 'Thời điểm cuối cùng một chữ ký hay một lệnh còn dùng được. Sau thời điểm đó, mạng từ chối nó.'
	},
	minimum: {
		forms: ['mức nhận về tối thiểu', 'mức tối thiểu', 'số tối thiểu', 'nhận tối thiểu'],
		say: 'Số lượng nhỏ nhất bạn đồng ý nhận về từ một lần hoán đổi. Dù giá biến động, giao dịch vẫn diễn ra, miễn là bạn nhận được ít nhất số này.'
	},
	quote: {
		forms: ['báo giá'],
		say: 'Ước tính của ứng dụng về số bạn nhận về khi hoán đổi, được ghi vào yêu cầu. Đó không phải một lời hứa.'
	},
	gas: {
		forms: ['gas'],
		say: 'Khoản phí trả cho mạng để chạy một giao dịch, trả bằng ETH (hoặc coin gốc của mạng đó).'
	},
	source: {
		forms: ['mã nguồn'],
		say: 'Mã của hợp đồng ở dạng con người viết ra. Chỉ khi mã nguồn được công bố và khớp với mã trên chuỗi, bạn mới đọc được hợp đồng làm gì.'
	},
	descriptor: {
		forms: ['tệp mô tả'],
		say: 'Một tệp (ERC-7730) mô tả ví nên hiển thị một lệnh gọi hợp đồng như thế nào. Đó là lời của bên phát hành tệp mô tả, không suy ra từ mã.'
	},
	explorer: {
		forms: ['trình khám phá khối'],
		say: 'Trang web cho xem địa chỉ, giao dịch và hợp đồng trên chuỗi (Etherscan, Blockscout). Những gì trang này ghi là lời của chính trang đó.'
	},
	block: {
		forms: ['khối'],
		say: 'Một nhóm giao dịch trên chuỗi, cứ vài giây có một khối. Một lần mô phỏng đọc trạng thái tại một khối.'
	},
	universalRouter: {
		forms: ['Universal Router'],
		say: 'Hợp đồng mà ứng dụng Uniswap dùng để gửi lệnh hoán đổi. Nó chỉ lấy của bạn đúng phần mà giao dịch bạn gửi yêu cầu.'
	},
	implementation: {
		forms: ['implementation'],
		say: 'Mã mà một tài khoản proxy (Safe, hợp đồng nâng cấp được) chạy. Ai đặt được nó thì quyết định tài khoản làm gì, cùng mọi tài sản trong đó.'
	},
	delegate: {
		forms: ['bên được ủy quyền'],
		say: 'Địa chỉ được phép thay một tài khoản hành động trong một giao thức (vay, rút, chuyển vị thế), trong phạm vi mã của giao thức đó cho phép.'
	},
	attested: {
		forms: ['chưa chứng thực', 'đã chứng thực'],
		say: 'Đã chứng thực: một bên kiểm toán bạn tin đã ký xác nhận cho tệp mô tả (ERC-8176). Chưa chứng thực: ai cũng có thể đã công bố nó; hãy đọc như lời của người viết.'
	},
	selector: {
		forms: ['selector'],
		say: '4 byte đầu của lệnh gọi, cho biết hàm được gọi. Nhiều hàm có thể trùng một selector, nên tên hàm chỉ đọc từ selector là phỏng đoán.'
	},
	sourcify: {
		forms: ['Sourcify'],
		say: 'Dịch vụ công khai lưu mã nguồn đã công bố của các hợp đồng, có đối chiếu với mã trên chuỗi.'
	},
	abi: {
		forms: ['ABI'],
		say: 'Danh sách hàm và đối số của một hợp đồng, dùng để đọc một lệnh gọi. ABI đi kèm mã nguồn đã công bố.'
	}
};
