/**
 * Tiêu đề phát hiện của lõi, nói bằng lời đơn giản (phần “Hiểu đơn giản”): một câu nói nó là gì,
 * một dòng nói điều đó có nghĩa là gì (hiện khi chạm vào). Chỉ nói nó là gì và cho phép điều gì xảy
 * ra; không phán xét an hay nguy, không khuyên. Tiêu đề động được khóa theo mẫu của CORE_TITLES
 * (`{}`); `v.args` chứa các giá trị. Khóa là tiêu đề tiếng Anh của lõi, giữ nguyên.
 *
 * Giọng văn: “bạn” khi nói với người sắp ký; `observer` / `observerMeans` nói về một giao dịch đã
 * gửi, với “người gửi”. Giá trị chèn vào đứng sau một danh từ (“mã của {x}”, “ABI mà {x} cung cấp”),
 * không bao giờ đứng đầu câu.
 */
import type { Catalogue } from './types.ts';

const IMPL: Record<string, string> = {
	'No verified sources': 'Mã mà proxy này thực sự chạy không có mã nguồn công khai để đối chiếu.',
	'Partial match':
		'Mã mà proxy này thực sự chạy khớp với mã nguồn đã công khai, dù không khớp từng chữ.',
	Verified: 'Mã mà proxy này thực sự chạy có mã nguồn công khai, đối chiếu được.',
	'Code on chain not read': 'Lần này Elume chưa đọc trên chuỗi mã mà proxy này thực sự chạy.',
	'The sources do not reproduce the code':
		'Mã mà proxy này thực sự chạy không khớp với kết quả biên dịch từ mã nguồn đã công khai.',
	'Not verified locally':
		'Mã mà proxy này thực sự chạy chưa được kiểm tra lại trong trình duyệt của bạn.',
	'Not compiled locally':
		'Mã nguồn của implementation của proxy này chưa được biên dịch lại trong trình duyệt của bạn để đối chiếu.',
	'Sources could not be looked up':
		'Lần này chưa tra cứu được mã nguồn của implementation của proxy này.'
};

/** Hợp đồng mà ghi chú nói tới, khi lõi cho biết (“hợp đồng token USDC”), hoặc “hợp đồng này”. */
const it = (s: string | undefined) => s ?? 'hợp đồng này';

const TX_TYPE = 'Loại giao dịch quyết định cách điền phí và các trường tương tự.';
const OUTFLOW =
	'Một khoản thanh toán hay một món quà trông như thế này, và việc ai đó lấy tài sản đi cũng trông như vậy; khác nhau ở chỗ tài sản đi đâu.';

export const plainVi: Catalogue = {
	'What the signed authorization does': {
		say: 'Ký nội dung này là cho phép mã của bên được ủy quyền chạy dưới danh nghĩa tài khoản của bạn, trong bất kỳ giao dịch nào kèm theo nó.',
		observer:
			'Ký nội dung này là cho phép mã của bên được ủy quyền chạy dưới danh nghĩa tài khoản của người gửi, trong bất kỳ giao dịch nào kèm theo nó.',
		means:
			'Ai có bản ủy quyền đã ký đều có thể đưa nó vào một giao dịch EIP-7702 do bất kỳ tài khoản nào gửi; từ đó tài khoản của người ký chạy mã của bên được ủy quyền, và mã này kiểm soát mọi thứ tài khoản nắm giữ, cho đến khi một bản ủy quyền khác thay thế.'
	},
	"The authorization's nonce is already used": {
		say: 'Nonce của bản ủy quyền này đã được dùng: bản ủy quyền sẽ không có hiệu lực.',
		means:
			'Nonce của tài khoản đã vượt qua nonce được ký; giao thức bỏ qua bản ủy quyền nào có nonce không khớp.'
	},
	'The authorization is for a later nonce': {
		say: 'Bản ủy quyền này được ký cho một nonce lớn hơn nonce hiện tại của tài khoản.',
		means: 'Nó chỉ có thể có hiệu lực khi tài khoản đã dùng hết các nonce đứng trước.'
	},
	"Whether the authorization's nonce is current is not determined": {
		say: 'Chưa xác định được nonce của bản ủy quyền này có phải nonce hiện tại hay không.',
		means:
			'Chưa biết tài khoản nào (bản ủy quyền chưa ký thì không nêu tài khoản), nên chưa đọc được nonce của tài khoản đó; vì vậy chưa biết giao thức có áp dụng bản ủy quyền này hay không.'
	},
	"The signature is another account's": {
		say: 'Chữ ký này thuộc về một tài khoản khác với tài khoản được yêu cầu ký.',
		means:
			'Bản ủy quyền được ký bằng một khóa khác: nó áp dụng cho tài khoản của khóa đó, không phải tài khoản được nêu.'
	},
	"The order's zone has no code": {
		say: 'Lệnh này nêu một zone không có mã tại khối đã đọc.',
		means:
			'Lệnh có hạn chế (restricted) chỉ khớp được khi chính người tạo lệnh khớp hoặc khi zone chấp nhận; tại địa chỉ này không có mã hợp đồng nào để chấp nhận.'
	},
	"The signature may be checked as a contract's": {
		observerMeans:
			'Bên xác minh chữ ký theo ERC-1271 sẽ gọi đến đoạn mã mà tài khoản của người gửi đang chạy (EIP-7702), và chính đoạn mã đó quyết định chấp nhận chữ ký nào.',
		say: 'Tài khoản của bạn đang chạy mã được ủy quyền, nên chữ ký này có thể do chính đoạn mã đó kiểm tra.',
		observer:
			'Tài khoản của người gửi đang chạy mã được ủy quyền, nên chữ ký này có thể do chính đoạn mã đó kiểm tra.',
		means:
			'Bên xác minh chữ ký theo ERC-1271 sẽ gọi đến đoạn mã mà tài khoản của bạn đang chạy (EIP-7702), và chính đoạn mã đó quyết định chấp nhận chữ ký nào.'
	},
	'An allowance has already expired': {
		say: 'Một trong các quyền chi tiêu trong chữ ký này đã hết hạn.',
		means:
			'Mỗi token trong một loạt cấp quyền có thời hạn riêng; quyền của token này đã hết hạn, nên riêng nó không dùng được nữa. Các quyền còn lại vẫn giữ thời hạn của chúng.'
	},
	'The typed data is for another chain': {
		say: 'Dữ liệu có cấu trúc này nêu một mạng khác với mạng ghi bên cạnh.',
		means: 'Chữ ký được kiểm tra trên mạng mà domain của nó nêu, dù ví đang ở mạng nào.'
	},
	'A call in the batch is a DELEGATECALL': {
		say: 'Có một lệnh gọi trong loạt lệnh gọi là DELEGATECALL.',
		means:
			'Mã được gọi chạy dưới danh nghĩa chính Safe, với quyền kiểm soát bộ nhớ lưu trữ và tài sản của Safe; bước ① nêu địa chỉ của mã đó.'
	},
	'Data may be a hash': {
		say: 'Thông điệp này dài 32 byte: nó có thể là mã băm của bất cứ thứ gì.',
		means:
			'Ký một mã băm là ký điều mà mã băm đó đại diện (một giao dịch, một giao dịch Safe, một thông điệp), và 32 byte này không cho thấy đó là gì.'
	},
	'A key appears twice in the typed data': {
		say: 'Một tên trường xuất hiện hai lần trong dữ liệu có cấu trúc.',
		means:
			'Các chương trình khác nhau có thể đọc ra những giá trị khác nhau cho trường này: điều ví hiển thị và điều hợp đồng kiểm tra có thể không giống nhau.'
	},
	'The message holds hidden or direction-changing characters': {
		say: 'Thông điệp chứa ký tự ẩn hoặc ký tự đổi chiều văn bản.',
		means:
			'Văn bản trên màn hình có thể khác với nội dung được ký; Elume hiển thị các ký tự đó dưới dạng mã thoát (escape).'
	},
	'One owner can act alone': {
		say: 'Sau thao tác này, chỉ cần chữ ký của một chủ sở hữu là đủ để hành động thay Safe này.',
		means:
			'Ngưỡng chữ ký là 1: bất kỳ chủ sở hữu nào cũng có thể một mình dùng mọi tài sản trong Safe.'
	},
	'What the inner message is': {
		say: 'Elume chưa xác định được thông điệp bên trong là gì.',
		means:
			'Dữ liệu mà thông điệp Safe bọc lại không theo định dạng nào đọc được: Elume cho biết độ dài và các byte của nó.'
	},
	'The sign-in URI is on another host than its domain': {
		say: 'URI của thông điệp đăng nhập thuộc một tên miền khác với domain mà thông điệp nêu.',
		means:
			'Phiên đăng nhập được ký thuộc về tên miền của URI, không thuộc về domain mà thông điệp nêu.'
	},
	'Sign-in resources on other hosts': {
		say: 'Thông điệp đăng nhập còn cấp quyền truy cập tài nguyên trên các tên miền khác.',
		means:
			'Ngoài domain của chính nó, thông điệp liệt kê tài nguyên trên các tên miền khác; bước ① ghi các tên miền đó.'
	},
	'The sign-in has no expiration time': {
		say: 'Thông điệp đăng nhập không ghi thời điểm hết hạn.',
		means: 'Thông điệp không nêu lúc nào phiên đăng nhập này kết thúc.'
	},
	'The sign-in expires far in the future': {
		say: 'Phiên đăng nhập này có thể còn hiệu lực từ một năm trở lên.',
		means: 'Thời điểm hết hạn của nó cách thời điểm tạo từ một năm trở lên.'
	},
	"The sign-in domain is the message's claim": {
		say: 'Trang web nêu trong thông điệp đăng nhập là do chính thông điệp tự ghi.',
		means:
			'Ví là bên so sánh nó với trang web thực sự đang yêu cầu ký; Elume không thấy được trang đó, nên domain này là tuyên bố của chính thông điệp.'
	},
	'Called function: no database name fits': {
		say: 'Không có tên nào trong cơ sở dữ liệu chữ ký hàm khớp với lệnh gọi này.',
		means:
			'Cơ sở dữ liệu có tên cho selector này, nhưng không tên nào có đối số khớp với calldata: chưa xác định được đây là hàm nào.'
	},
	'On a block list': {
		say: 'Bên liên quan có trong một danh sách chặn.',
		means:
			'Bên phát hành danh sách ghi địa chỉ này là địa chỉ cần từ chối; đây là dữ kiện về danh sách đó, không phải nhận định của Elume. Bước ① ghi tên danh sách.'
	},
	"A token's events and its balance differ by rounding": {
		say: 'Sự kiện của token và mức thay đổi số dư lệch nhau do làm tròn.',
		means:
			'Số lượng mà sự kiện của token báo và số lượng số dư thực sự thay đổi lệch nhau khoảng một đơn vị, như thường thấy ở token tính theo phần (share) và có làm tròn.'
	},
	"A token's events and its balances disagree": {
		say: 'Sự kiện của token và mức thay đổi số dư không khớp nhau.',
		means:
			'Số lượng mà chính sự kiện của token báo không phải số lượng số dư thực sự thay đổi trong lần chạy này (token tính theo phần có thể lệch một đơn vị khi làm tròn).'
	},
	'The request fails in simulation': {
		say: 'Khi mô phỏng, yêu cầu này thất bại: hợp đồng chặn nó lại, nên không việc nào nó định làm thực sự diễn ra.',
		means:
			'Mô phỏng chạy yêu cầu trên trạng thái đã đọc; trên trạng thái đó, lệnh gọi thất bại (revert). Bước ② ghi lý do, theo đúng lời hợp đồng đưa ra.'
	},
	'The calldata is not encoded canonically': {
		say: 'Calldata chứa thêm byte, hoặc byte đặt sai chỗ, ngoài phần hàm thực sự đọc.',
		means:
			'Ví khi giải mã calldata này có thể hiển thị điều khác với điều hợp đồng chạy; các byte thừa (phần đệm, dữ liệu phía sau) bị hàm bỏ qua nhưng vẫn nằm trong nội dung được ký.'
	},
	"A router command's input is not encoded canonically": {
		say: 'Một lệnh router chứa thêm byte, hoặc byte đặt sai chỗ.',
		means: 'Điều ví hiển thị cho lệnh đó có thể khác với điều router thực sự chạy.'
	},
	'The calldata does not fit the function': {
		say: 'Calldata không có dạng mà hàm cần.',
		means:
			'Elume không đọc được đối số theo cách hàm sẽ đọc; chưa xác định được lệnh gọi này làm gì.'
	},
	'No candidate signature fits the calldata': {
		say: 'Không chữ ký hàm nào đã biết khớp với các byte này.',
		means: 'Elume chưa xác định được hàm nào được gọi, với đối số gì.'
	},
	'More than one signature fits these bytes': {
		say: 'Có hơn một hàm đã biết khớp với các byte này.',
		means: 'Chỉ nhìn các byte thì không phân biệt được đây là hàm nào.'
	},
	'The rendering rests on bytes that do not decode strictly': {
		say: 'Phần mô tả dễ đọc này dựa trên những byte không giải mã được một cách chặt chẽ.',
		means: 'Điều nó hiển thị có thể không đúng hệt điều hợp đồng đọc.'
	},
	'The rendering shows a value the bytes do not hold': {
		say: 'Phần mô tả dễ đọc hiển thị một giá trị không có trong các byte được ký.',
		means:
			'Các giá trị Elume giải mã ở đây đọc từ chính các byte của yêu cầu; phần mô tả là tuyên bố của người soạn ra nó.'
	},
	// Quyền chi tiêu và chữ ký
	'Grants an allowance': {
		observerMeans:
			'Khi đã có quyền chi tiêu, bên đó có thể chuyển token trong phạm vi hạn mức mà không cần hỏi lại người gửi.',
		say: 'Thao tác này cho phép bên liên quan chi tiêu token của bạn, cho đến khi bạn thu hồi quyền.',
		observer:
			'Thao tác này cho phép bên liên quan chi tiêu token của người gửi, cho đến khi người gửi thu hồi quyền.',
		means:
			'Khi đã có quyền chi tiêu, bên đó có thể chuyển token trong phạm vi hạn mức mà không cần hỏi lại bạn.'
	},
	'Grants a token allowance': {
		observerMeans:
			'Cho đến khi dùng hết hạn mức hoặc người gửi thu hồi quyền, bên đó có thể chuyển số token đó vào bất cứ lúc nào.',
		say: 'Thao tác này cho phép bên liên quan chi tiêu một số lượng token nhất định của bạn.',
		observer:
			'Thao tác này cho phép bên liên quan chi tiêu một số lượng token nhất định của người gửi.',
		means:
			'Cho đến khi dùng hết hạn mức hoặc bạn thu hồi quyền, bên đó có thể chuyển số token đó vào bất cứ lúc nào.'
	},
	'Grants an unlimited token allowance': {
		observerMeans:
			'Quyền chi tiêu không giới hạn số lượng còn bao gồm cả số token này mà người gửi nhận được về sau, cho đến khi người gửi thu hồi quyền.',
		say: 'Thao tác này cho phép bên liên quan chi tiêu token này của bạn, không giới hạn số lượng.',
		observer:
			'Thao tác này cho phép bên liên quan chi tiêu token này của người gửi, không giới hạn số lượng.',
		means:
			'Quyền chi tiêu không giới hạn số lượng còn bao gồm cả số token này mà bạn nhận được về sau, cho đến khi bạn thu hồi quyền.'
	},
	'Grants an unlimited token allowance by permit': {
		say: 'Chữ ký này cho phép bên liên quan chi tiêu token này, không giới hạn số lượng, mà bạn không cần gửi giao dịch nào.',
		observer:
			'Chữ ký này cho phép bên liên quan chi tiêu token này, không giới hạn số lượng, mà người gửi không cần gửi giao dịch nào.',
		means:
			'Ai cũng có thể gửi một permit như vậy lên chuỗi; khi đã gửi lên, nó có tác dụng như một quyền chi tiêu không giới hạn số lượng.'
	},
	'Grants a Permit2 allowance': {
		observerMeans:
			'Trong phạm vi số lượng và thời hạn mà quyền này đặt ra, bên đó có thể chuyển token của người gửi qua Permit2 mà không cần hỏi lại.',
		say: 'Thao tác này cho phép bên liên quan chuyển token của bạn qua Permit2.',
		observer: 'Thao tác này cho phép bên liên quan chuyển token của người gửi qua Permit2.',
		means:
			'Trong phạm vi số lượng và thời hạn mà quyền này đặt ra, bên đó có thể chuyển token của bạn qua Permit2 mà không cần hỏi lại.'
	},
	'Grants an unlimited Permit2 allowance': {
		observerMeans:
			'Toàn bộ số token này mà người gửi có đều có thể được chuyển đi qua Permit2, cho đến khi quyền hết hạn hoặc được thu hồi.',
		say: 'Thao tác này cho phép bên liên quan chuyển token này qua Permit2, không giới hạn số lượng.',
		means:
			'Toàn bộ số token này mà bạn có đều có thể được chuyển đi qua Permit2, cho đến khi quyền hết hạn hoặc được thu hồi.'
	},
	'Unlimited Permit2 allowance': {
		observerMeans:
			'Không có mức trần: toàn bộ số token này trong tài khoản của người gửi đều có thể được chuyển đi, cho đến khi quyền hết hạn.',
		say: 'Bên liên quan có thể chuyển toàn bộ số token này mà bạn có, qua Permit2.',
		observer: 'Bên liên quan có thể chuyển toàn bộ số token này mà người gửi có, qua Permit2.',
		means:
			'Không có mức trần: toàn bộ số token này trong tài khoản của bạn đều có thể được chuyển đi, cho đến khi quyền hết hạn.'
	},
	'Unlimited allowance': {
		observerMeans: 'Quyền này còn hiệu lực cho đến khi người gửi thu hồi.',
		say: 'Bên liên quan có thể chuyển toàn bộ số token này của bạn, cả hiện tại lẫn về sau.',
		observer:
			'Bên liên quan có thể chuyển toàn bộ số token này của người gửi, cả hiện tại lẫn về sau.',
		means: 'Quyền này còn hiệu lực cho đến khi bạn thu hồi.'
	},
	'The allowance never expires': {
		observerMeans:
			'Quyền này kéo dài cho đến khi người gửi thu hồi, hoặc cho đến khi hạn mức được dùng hết.',
		say: 'Trên thực tế, quyền chi tiêu này không có ngày hết hạn.',
		means: 'Quyền này kéo dài cho đến khi bạn thu hồi, hoặc cho đến khi hạn mức được dùng hết.'
	},
	'No practical deadline': {
		say: 'Trên thực tế, chữ ký này không có thời hạn.',
		means: 'Chừng nào chưa được dùng, nó có thể được gửi lên chuỗi vào bất cứ lúc nào.'
	},
	'Already expired': {
		say: 'Chữ ký này đã hết hạn.',
		means:
			'Thời hạn của nó sớm hơn khối mới nhất, nên mạng từ chối nó: chữ ký này không dùng được nữa.'
	},
	'The nonce is already used': {
		say: 'Nonce của chữ ký này đã được dùng.',
		means: 'Mỗi nonce chỉ dùng được một lần; nonce này đã dùng rồi, nên chữ ký không còn tác dụng.'
	},
	'Permit2 cannot move this token yet': {
		say: 'Bạn chưa cấp quyền cho Permit2 với token này, nên hiện tại chữ ký chưa chuyển được token này.',
		observer:
			'Người gửi chưa cấp quyền cho Permit2 với token này, nên hiện tại chữ ký chưa chuyển được token này.',
		means: 'Chỉ sau khi có một lần cấp quyền riêng cho Permit2, chữ ký này mới dùng được.'
	},
	'The recipient is not signed': {
		say: 'Nơi token được chuyển đến không nằm trong nội dung bạn ký.',
		observer: 'Nơi token được chuyển đến không nằm trong nội dung người gửi ký.',
		means: 'Ai dùng chữ ký này thì người đó chọn token đi đâu.'
	},
	'The spender has no code': {
		say: 'Địa chỉ được cấp quyền chưa có mã hợp đồng.',
		means:
			'Đó có thể là một tài khoản do một khóa kiểm soát, hoặc một hợp đồng chưa triển khai trên mạng này.'
	},
	'Who the spender is': {
		say: 'Elume chưa tra cứu bên được cấp quyền là ai.',
		means: 'Chưa kiểm tra đó là một hợp đồng đã biết hay là tài khoản của ai đó.'
	},
	'What it lets someone do': {
		say: 'Khi bạn đã trao chữ ký này đi, người khác có thể dùng nó để làm đúng những gì nó ghi.',
		observer:
			'Khi người gửi đã trao chữ ký này đi, người khác có thể dùng nó để làm đúng những gì nó ghi.',
		means: 'Có dùng hay không, và dùng lúc nào, là do người đang giữ chữ ký quyết định.'
	},
	'Grants a delegate': {
		say: 'Thao tác này cho phép một địa chỉ khác hành động thay bạn trong một hợp đồng.',
		observer: 'Thao tác này cho phép một địa chỉ khác hành động thay người gửi trong một hợp đồng.',
		means:
			'Địa chỉ đó được làm gì ở đó (vay, rút, chuyển vị thế) là do mã của hợp đồng đó quyết định.'
	},
	'Transfers ownership': {
		say: 'Thao tác này trao quyền sở hữu một hợp đồng cho một địa chỉ khác.',
		means:
			'Chủ sở hữu mới được làm gì (nâng cấp hợp đồng, đổi thiết lập, chuyển tài sản hợp đồng đang giữ) là do mã của hợp đồng quyết định.'
	},
	'Delegates the account (EIP-7702)': {
		say: 'Thao tác này khiến tài khoản của bạn chạy mã của một hợp đồng khác (EIP-7702).',
		observer:
			'Thao tác này khiến tài khoản của người gửi chạy mã của một hợp đồng khác (EIP-7702).',
		means: 'Khi đã đặt, đoạn mã đó có thể kiểm soát mọi thứ tài khoản nắm giữ.'
	},
	'Delegation assumed': {
		observerMeans:
			'Yêu cầu không kèm bản ủy quyền đã ký, nên Elume giả định một bản ủy quyền cho mạng này với nonce kế tiếp của người gửi; nếu bản ủy quyền khác đi, kết quả cũng khác.',
		say: 'Phần kiểm tra này giả định rằng bạn ký bản ủy quyền tài khoản.',
		observer: 'Phần kiểm tra này giả định rằng người gửi ký bản ủy quyền tài khoản.',
		means:
			'Yêu cầu không kèm bản ủy quyền đã ký, nên Elume giả định một bản ủy quyền cho mạng này với nonce kế tiếp của bạn; nếu bản ủy quyền khác đi, kết quả cũng khác.'
	},
	'ETH sent to the account afterwards leaves it': {
		say: 'Sau khi ủy quyền tài khoản, ETH gửi vào tài khoản của bạn không ở lại: nó được chuyển sang một địa chỉ khác.',
		observer:
			'Sau khi ủy quyền tài khoản, ETH gửi vào tài khoản của người gửi không ở lại: nó được chuyển sang một địa chỉ khác.',
		means: 'Đó là điều mô phỏng cho thấy: mã mới của tài khoản chuyển tiếp số ETH nó nhận được.'
	},
	'Checked through the delegate': {
		say: 'Elume kiểm tra đoạn mã mà tài khoản của bạn đang chạy theo ủy quyền tài khoản (EIP-7702).',
		observer:
			'Elume kiểm tra đoạn mã mà tài khoản của người gửi đang chạy theo ủy quyền tài khoản (EIP-7702).',
		means: 'Tài khoản có thể đổi ủy quyền tài khoản về sau; đây là mô tả theo hiện trạng.'
	},
	'Domain has no chain ID': {
		say: 'Yêu cầu được ký không nêu mạng nào.',
		means:
			'Domain của nó không có chain ID. Chữ ký có được chấp nhận cả trên mạng khác hay không tùy vào việc hợp đồng xác minh chữ ký có tự thêm chain ID vào hay không; Elume chưa xác định được điều đó.'
	},
	'Not bound to a chain': {
		say: 'Chữ ký này có thể dùng được cả trên các mạng khác.',
		means: 'Ở mạng nào có cùng hợp đồng đó chấp nhận nó, chữ ký cũng có hiệu lực ở đó.'
	},
	'Whether the token honours this': {
		say: 'Elume chưa kiểm tra token này có xử lý loại chữ ký này đúng như tiêu chuẩn quy định hay không.',
		means: 'Token thực sự làm gì là do mã của chính nó quyết định.'
	},
	'Looks like Sign-In with Ethereum (EIP-4361)': {
		say: 'Đây là thông điệp để đăng nhập vào một trang web bằng ví của bạn.',
		observer: 'Đây là thông điệp để đăng nhập vào một trang web bằng ví của người gửi.',
		means:
			'Elume chưa kiểm tra trang web nêu trong thông điệp có đúng là trang đang yêu cầu bạn ký hay không.',
		observerMeans:
			'Elume chưa kiểm tra trang web nêu trong thông điệp có đúng là trang đã yêu cầu người gửi ký hay không.'
	},

	// Lệnh
	'Part of the proceeds goes to another address': {
		say: 'Một phần số mà lệnh này trả ra được chuyển đến một địa chỉ khác.',
		means: 'Ngoài phần trả cho bạn, lệnh còn ghi một khoản trả cho người khác.',
		observerMeans: 'Ngoài phần trả cho người gửi, lệnh còn ghi một khoản trả cho người khác.'
	},
	'Almost nothing comes back to the offerer': {
		say: 'Lệnh này trao tài sản đi mà gần như không nhận lại gì.',
		means: 'Tổng số mà lệnh trả lại cho bạn rất nhỏ; ai khớp lệnh thì lấy những gì bạn đưa ra.',
		observerMeans:
			'Tổng số mà lệnh trả lại cho người gửi rất nhỏ; ai khớp lệnh thì lấy những gì người gửi đưa ra.'
	},
	'What comes back to the offerer': {
		say: 'Lệnh này ghi rõ bạn nhận lại gì cho những gì bạn đưa ra; ở đây không biết giá.',
		observer: 'Lệnh này ghi rõ người gửi nhận lại gì cho những gì người gửi đưa ra; ở đây không biết giá.',
		means: 'Elume đọc số lượng, không đọc giá trị của các tài sản: bạn hãy tự so sánh hai bên.'
	},
	'Nothing comes back to the signer': {
		say: 'Bạn đưa tài sản ra, còn mọi thứ lệnh này trả đều đi tới các địa chỉ khác.',
		observer: 'Người gửi đưa tài sản ra, còn mọi thứ lệnh này trả đều đi tới các địa chỉ khác.',
		means: 'Ai khớp lệnh thì lấy những gì bạn đưa ra; không phần nào lệnh này trả về tay bạn.',
		observerMeans: 'Ai khớp lệnh thì lấy những gì người gửi đưa ra; không phần nào lệnh này trả về tay người gửi.'
	},
	'Cancelling it before it is used': {
		say: 'Cách hủy chữ ký này trước khi nó được dùng: bằng nonce của nó, không phải bằng cách thu hồi quyền chi tiêu.',
		means: 'Thu hồi quyền chi tiêu không làm chữ ký này hết dùng được; chỉ khi nonce của nó đã được dùng thì chữ ký mới bị hủy.'
	},
	'The sign-in account is not the signer': {
		say: 'Thông điệp đăng nhập cho một tài khoản khác với tài khoản được yêu cầu ký nó.',
		means: 'Chữ ký sẽ là của bạn, trên một thông điệp ghi một tài khoản khác.',
		observerMeans: 'Chữ ký sẽ là của người gửi, trên một thông điệp ghi một tài khoản khác.'
	},
	'A module can act for the Safe alone': {
		say: 'Thao tác này bật một module: từ đó module có thể chuyển bất cứ thứ gì ra khỏi Safe mà không cần chủ sở hữu nào ký.',
		means: 'Cho đến khi module bị tắt, ngưỡng chữ ký của các chủ sở hữu không áp dụng với nó.'
	},
	"Another account's assets move": {
		say: 'Trong lần chạy này, tài sản của một tài khoản khác bị chuyển đi.',
		means: 'Lần chạy lại cho thấy tài sản rời khỏi một tài khoản không phải của người gửi.'
	},
	'The data reads as a grant, but the address has no code': {
		say: 'Dữ liệu đọc như một lần cấp quyền, nhưng địa chỉ được gọi không có mã, nên ở đó không có gì chạy.',
		means: 'Tại khối đã đọc, lệnh gọi này không cấp quyền và không chuyển gì cả; sau này vẫn có thể có mã được triển khai ở đó.'
	},
	'Nothing comes back to the offerer': {
		say: 'Lệnh này trao tài sản đi và không trả lại gì cho bạn.',
		observer: 'Lệnh này trao tài sản đi và không trả lại gì cho người gửi.',
		means: 'Ai khớp lệnh thì lấy những gì bạn đưa ra; khoản trả nào có thì đều đến tay người khác.',
		observerMeans:
			'Ai khớp lệnh thì lấy những gì người gửi đưa ra; khoản trả nào có thì đều đến tay người khác.'
	},
	'Payments to others': {
		say: 'Các khoản trả trong lệnh này đi đến những địa chỉ không phải của bạn.',
		observer: 'Các khoản trả trong lệnh này đi đến những địa chỉ không phải của người gửi.',
		means: 'Một phần số mà lệnh trả ra được định sẵn cho người khác.'
	},
	'What comes back for each item given': {
		say: 'Lệnh này bán nhiều thứ cùng lúc; nó không ghi mỗi thứ đổi lại được bao nhiêu.',
		means: 'Lệnh chỉ nêu tổng số nhận về, không chia theo từng món.'
	},
	'What the items are worth': {
		say: 'Elume không biết các món này trị giá bao nhiêu.',
		means: 'Ở đây không có giá: chỉ có những gì đưa ra và những gì nhận về.'
	},
	'Whether the items can move': {
		say: 'Elume chưa kiểm tra hiện giờ các món này có chuyển được hay không.',
		means:
			'Để lệnh khớp được, bạn phải cấp quyền cho Seaport (hoặc conduit của nó); Elume chưa đọc điều này.',
		observerMeans:
			'Để lệnh khớp được, người gửi phải cấp quyền cho Seaport (hoặc conduit của nó); Elume chưa đọc điều này.'
	},
	'Whether the tokens can move': {
		say: 'Elume chưa kiểm tra token bạn bán đã được cấp quyền cho vault relayer của CoW hay chưa.',
		observer:
			'Elume chưa kiểm tra token người gửi bán đã được cấp quyền cho vault relayer của CoW hay chưa.',
		means:
			'Một giao dịch hoán đổi trên CoW cần bạn cấp quyền cho vault relayer của nó; Elume chưa đọc điều này.',
		observerMeans:
			'Một giao dịch hoán đổi trên CoW cần người gửi cấp quyền cho vault relayer của nó; Elume chưa đọc điều này.'
	},
	'The reactor cannot fill this order as signed': {
		say: 'Số lượng trong chữ ký không khớp với lệnh, nên lệnh không thể khớp đúng như đã ký.',
		means:
			'Reactor dựng lại lệnh chuyển từ nội dung lệnh rồi kiểm tra chữ ký; nếu không khớp, reactor từ chối.'
	},
	"UniswapX's order format, but not a reactor Elume lists": {
		say: 'Nội dung này có dạng một lệnh UniswapX, nhưng địa chỉ nhận chữ ký không nằm trong các hợp đồng UniswapX mà Elume có trong danh sách.',
		means:
			'Lệnh UniswapX thường được gửi đến các hợp đồng reactor mà UniswapX công bố; địa chỉ này không có trong danh sách đó.'
	},
	'What the witness means': {
		say: 'Lệnh kèm theo chữ ký do hợp đồng của bên liên quan diễn giải.',
		means: 'Elume chưa diễn giải chính xác lệnh này ràng buộc những gì.'
	},
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer": {
		say: 'Một hook trong lệnh này cấp quyền hoặc chuyển token của bạn cho một địa chỉ không phải vault relayer của CoW.',
		observer:
			'Một hook trong lệnh này cấp quyền hoặc chuyển token của người gửi cho một địa chỉ không phải vault relayer của CoW.',
		means:
			'Hook tự động chạy trước hoặc sau giao dịch hoán đổi; hook này dùng chữ ký của bạn để trao quyền dùng token của bạn cho bên khác.',
		observerMeans:
			'Hook tự động chạy trước hoặc sau giao dịch hoán đổi; hook này dùng chữ ký của người gửi để trao quyền dùng token của người gửi cho bên khác.'
	},

	// Hoán đổi
	'Accepts less than this run returned': {
		observerMeans:
			'Nếu giá biến động hoặc có người giao dịch trước, người gửi có thể nhận ít hơn nhiều so với con số hiển thị lúc này.',
		say: (v) =>
			v.min && v.got
				? `Mức nhận về tối thiểu mà giao dịch hoán đổi này chấp nhận là ${v.min}${v.assumed ? ' (nếu số này tính theo đơn vị của token nhận về)' : ''}; lần mô phỏng này nhận được ${v.got}.`
				: 'Mức nhận về tối thiểu mà giao dịch hoán đổi này chấp nhận thấp hơn số lần mô phỏng này nhận được.',
		means:
			'Nếu giá biến động hoặc có người giao dịch trước, bạn có thể nhận ít hơn nhiều so với con số hiển thị lúc này.'
	},

	// Hợp đồng
	'Upgradeable proxy': {
		say: (v) => `Bên quản lý ${it(v.subject)} có thể thay mã của nó bằng mã khác.`,
		means:
			'Proxy lưu địa chỉ của đoạn mã mà nó chạy: những gì bạn thấy là đoạn mã đó lúc này, và bên kiểm soát proxy có thể trỏ nó sang mã khác vào bất cứ lúc nào.'
	},
	'Proxy readings disagree': {
		say: (v) => `Hai nguồn không thống nhất về đoạn mã mà ${it(v.subject)} thực sự chạy.`,
		means: 'Proxy chuyển mỗi lệnh gọi cho một đoạn mã khác; các nguồn nêu những đoạn mã khác nhau.'
	},
	'Not a recognized proxy': {
		say: (v) =>
			`Mã của ${it(v.subject)} gọi sang mã khác, nhưng không theo kiểu proxy thông dụng nào.`,
		means:
			'Đó có thể là một proxy tự viết hoặc mã có dùng thư viện; chưa chắc chắn hoàn toàn đoạn mã nào thực sự chạy.'
	},
	'No verified sources': {
		say: (v) => `Không có mã nguồn công khai, đối chiếu được, cho ${it(v.subject)}.`,
		means: 'Không có mã nguồn thì không đọc được hợp đồng làm gì.'
	},
	'Implementation: {}': {
		say: (v) => IMPL[v.args[0]] ?? `Mã mà proxy này chạy: ${v.args[0]}.`,
		means:
			'Proxy chuyển mọi lệnh gọi cho đoạn mã đó, nên chính đoạn mã đó quyết định hợp đồng làm gì.'
	},
	'Partial match': {
		say: (v) =>
			`Mã nguồn công khai của ${it(v.subject)} khớp với mã trên chuỗi, dù không khớp từng chữ.`,
		means:
			'Mã thực sự chạy là như nhau; chỉ phần chú thích, tên gọi hoặc cách sắp xếp tệp có thể khác.'
	},
	'Function not in the ABI': {
		say: 'Hàm được gọi không có trong giao diện (ABI) đã công khai của hợp đồng này.',
		means:
			'Lệnh gọi có thể đi đến đoạn mã mà Elume chưa nhận diện được, chẳng hạn một proxy tự viết hoặc hàm fallback.'
	},
	'Called function, probably {}': {
		say: (v) => `Hàm được gọi có lẽ là ${v.args[0]}.`,
		means:
			'Tên này được tra theo mã số của hàm (selector) trong một cơ sở dữ liệu công khai; nhiều hàm khác nhau có thể trùng mã số.'
	},
	'Arguments, if the function is {}': {
		say: (v) => `Nếu hàm được gọi là ${v.args[0]}, các đối số được đọc như sau.`,
		means: 'Không có giao diện của chính hợp đồng, các đối số được đọc theo hàm đã tra được.'
	},
	'Not a contract': {
		say: 'Địa chỉ này không có mã hợp đồng tại thời điểm đọc (về sau vẫn có thể có mã được triển khai tại đó).',
		means:
			'Dữ liệu gửi đến địa chỉ này hiện không chạy mã nào; Elume không thể biết về sau mã gì có thể được triển khai tại đó.'
	},
	'Address profile': {
		say: 'Elume đã hỏi một trình khám phá khối về địa chỉ này.',
		means:
			'Chẳng hạn ai tạo ra nó, vào lúc nào, có bao nhiêu giao dịch; đó là thông tin do trình khám phá khối cung cấp.'
	},
	'EntryPoint {}': {
		say: (v) => `Đây là địa chỉ chuẩn của EntryPoint phiên bản ${v.args[0]}.`,
		means:
			'EntryPoint là hợp đồng cổng vào dùng chung cho các tài khoản thông minh; Elume chỉ kiểm tra địa chỉ của nó.'
	},
	'Names shown for addresses': {
		say: 'Tên trên trang này là tên do token và địa chỉ tự nhận.',
		means: 'Hợp đồng có thể tự đặt cho mình bất kỳ tên nào, nên bên cạnh mỗi tên đều có địa chỉ.'
	},
	"Rendered with Elume's ERC-20 template": {
		say: 'Thao tác này được hiển thị như một thao tác token tiêu chuẩn.',
		means:
			'Không tìm thấy tệp mô tả cho hợp đồng này; mã số hàm của nó là mã số của một hàm token, nên được đọc theo kiểu token. Hợp đồng có thể không hoạt động như một token tiêu chuẩn.'
	},
	'What the token list and the ERC-20 template say this does': {
		say: 'Đây là thao tác theo cách đọc của một danh sách token và mẫu token tiêu chuẩn.',
		means:
			'Danh sách cho biết tên token, tiêu chuẩn cho biết tên hàm; điều thực sự xảy ra là do mã của chính token quyết định.'
	},
	'What the template says this does': {
		say: 'Đây là thao tác theo cách đọc của mẫu token tiêu chuẩn.',
		means: 'Mẫu dựa theo mã số hàm; điều thực sự xảy ra là do mã của hợp đồng quyết định.'
	},
	'What the descriptor says this does': {
		say: 'Đây là thao tác theo cách trình bày của tệp mô tả dành cho ví.',
		means: 'Nội dung này do bên phát hành tệp mô tả đưa ra, không lấy từ mã của hợp đồng.'
	},
	'Descriptor not attested': {
		say: 'Không có bên kiểm toán nào bạn tin tưởng đã chứng thực tệp mô tả này.',
		means: 'Vì vậy, những gì nó hiển thị chỉ là bản xem trước.'
	},
	'Arguments the descriptor hides on purpose': {
		observerMeans: 'Chúng vẫn nằm trong nội dung người gửi đã ký; chỉ là ví không hiển thị chúng.',
		say: 'Tệp mô tả cố ý ẩn một số đối số.',
		means: 'Chúng vẫn nằm trong nội dung bạn ký; chỉ là ví không hiển thị chúng.'
	},
	'Arguments this rendering does not show': {
		say: 'Một số đối số nằm trong nội dung bạn ký, nhưng phần mô tả này không hiển thị chúng.',
		observer:
			'Một số đối số nằm trong nội dung người gửi ký, nhưng phần mô tả này không hiển thị chúng.',
		means: 'Tệp mô tả không hiển thị chúng, cũng không đánh dấu chúng là ẩn.'
	},
	'The rendering is incomplete': {
		say: 'Tệp mô tả dành cho ví không đọc được toàn bộ yêu cầu này.',
		means: 'Một phần của yêu cầu không có định dạng hiển thị.'
	},
	'contract call': {
		say: 'Đây là một lệnh gọi hợp đồng.',
		means: 'Giao dịch gọi một hàm của hợp đồng; điều xảy ra là do mã của hợp đồng quyết định.'
	},
	'plain transfer, by shape': {
		say: 'Đây có vẻ là một lệnh chuyển thông thường.',
		means:
			'Giao dịch không kèm calldata; nếu người nhận là một hợp đồng, mã của hợp đồng đó vẫn có thể chạy.'
	},
	'Transaction type: not stated': {
		say: 'Yêu cầu không nêu loại giao dịch; ví sẽ tự chọn.',
		means: TX_TYPE
	},
	'Transaction type: set code (EIP-7702)': {
		observerMeans:
			'Loại giao dịch này có thể đặt mã của tài khoản người gửi thành mã của một hợp đồng.',
		say: 'Giao dịch này thay đổi mã của một tài khoản (EIP-7702).',
		means: 'Loại giao dịch này có thể đặt mã của tài khoản bạn thành mã của một hợp đồng.'
	},
	'Transaction type: legacy': {
		say: 'Loại giao dịch: legacy (kiểu cũ).',
		means: TX_TYPE
	},
	'Transaction type: access list (EIP-2930)': {
		say: 'Loại giao dịch: danh sách truy cập (access list, EIP-2930).',
		means: TX_TYPE
	},
	'Transaction type: dynamic fee (EIP-1559)': {
		say: 'Loại giao dịch: phí động (EIP-1559).',
		means: TX_TYPE
	},
	'Transaction type: blob (EIP-4844)': {
		say: 'Loại giao dịch: blob (EIP-4844).',
		means: TX_TYPE
	},
	"The account's own call is interpreted by its code": {
		say: 'Những gì tài khoản thông minh chạy là do chính mã của tài khoản diễn giải.',
		means: 'Mỗi tài khoản thông minh một khác; Elume chỉ hiển thị điều này khi có tệp mô tả.'
	},
	'What the call forwards, by its signature': {
		say: 'Theo tên hàm, lệnh gọi này chuyển tiếp các lệnh gọi khác.',
		means: 'Điều này chỉ đọc từ tên hàm; còn thực sự chạy gì là do mã của hợp đồng quyết định.'
	},

	// Tài khoản thông minh và Safe
	'A failing operation is still included': {
		say: 'Kể cả khi thao tác này thất bại, nó vẫn được đưa vào khối và vẫn phải trả phí.',
		means: 'Thất bại chỉ hoàn tác tác động của thao tác, không hoàn lại phí.'
	},
	'Refused by the EntryPoint, then run without it': {
		say: 'EntryPoint đã từ chối thao tác này; phần tiếp theo là kết quả chạy thẳng thao tác, không qua EntryPoint.',
		means:
			'Gửi nguyên như vậy thì thao tác sẽ không chạy, trừ khi thứ bị thiếu là thứ chỉ bundler cung cấp.'
	},
	Validation: {
		say: 'Thao tác này không qua được bước kiểm tra của EntryPoint.',
		means:
			'Thao tác không qua bước kiểm tra này thì không chạy; Elume đã chạy nó mà bỏ qua bước kiểm tra, để có kết quả gần đúng.'
	},
	'User operation execution context': {
		say: 'Lần mô phỏng này chạy hơi khác so với một bundle thật.',
		means:
			'Bên gọi khớp với bên gọi thật, nhưng địa chỉ gửi giao dịch và giới hạn gas chỉ là giá trị gần đúng.'
	},
	'Safe execution context': {
		say: 'Lần mô phỏng chạy thao tác này dưới danh nghĩa chính Safe.',
		means: 'Giống như trên chuỗi, Safe là bên thực hiện lệnh gọi.'
	},
	'Approvals assumed': {
		say: 'Lần mô phỏng giả định các chủ sở hữu khác đã xác nhận.',
		means:
			'Safe cần đủ số chủ sở hữu xác nhận; lần mô phỏng giả định là đã đủ, không đối chiếu với chữ ký thật.'
	},
	'Approvals given as approved hashes': {
		say: 'Lần mô phỏng đưa vào xác nhận của các chủ sở hữu dưới một dạng khác.',
		means: 'Với Safe thì như nhau; nhưng một guard kiểm tra các byte chữ ký có thể thấy khác biệt.'
	},
	DELEGATECALL: {
		say: 'Thao tác này chạy mã khác dưới danh nghĩa chính Safe của bạn.',
		observer: 'Thao tác này chạy mã khác dưới danh nghĩa chính Safe của người gửi.',
		means: 'Đoạn mã đó có toàn quyền kiểm soát bộ nhớ lưu trữ và tài sản của Safe.'
	},
	'DELEGATECALL to {}': {
		say: (v) => `Thao tác này chạy mã của ${v.args[0]} dưới danh nghĩa chính Safe của bạn.`,
		observer: (v) =>
			`Thao tác này chạy mã của ${v.args[0]} dưới danh nghĩa chính Safe của người gửi.`,
		means: 'DELEGATECALL chạy mã đích ngay bên trong Safe, với chính các quyền của Safe.'
	},
	'DELEGATECALL, emulated': {
		say: 'Lần mô phỏng chạy mã đích dưới danh nghĩa Safe theo cách giả lập, không hoàn toàn giống cách Safe sẽ chạy.',
		means:
			'So với lần thực thi thật, những điều sau có thể khác: bên gọi mà mã đó thấy, mã của Safe mà lệnh gọi đọc được từ bên trong, và các bước kiểm tra, guard, khoản hoàn phí của Safe quanh lệnh gọi.'
	},
	'A DELEGATECALL that reads as a token call': {
		say: 'Thao tác này trông như một lệnh chuyển token, nhưng thực ra chạy mã khác dưới danh nghĩa chính Safe.',
		means: 'Tên hàm chỉ là tên gọi; thứ chạy là mã đích, và mã đó có thể dùng mọi thứ Safe đang có.'
	},
	'The Safe would not execute it as signed': {
		say: 'Với nội dung như đã ký, Safe sẽ không thực thi giao dịch này.',
		means:
			'Chẳng hạn nonce của nó đã được dùng; vì vậy Elume không mô phỏng gì và không hiển thị tác động nào.'
	},
	"The Safe's implementation changes": {
		say: 'Thao tác này thay đoạn mã mà Safe của bạn chạy.',
		observer: 'Thao tác này thay đoạn mã mà Safe của người gửi chạy.',
		means: 'Từ đó trở đi, mã mới quyết định mọi việc Safe làm.'
	},
	"What the Safe's call does": {
		say: 'Elume không tóm tắt được giao dịch Safe này thành vài thao tác rõ ràng.',
		means: 'Báo cáo đầy đủ ở chế độ Pro liệt kê những gì đã biết về nó.'
	},
	'Whether the nonce is current': {
		say: 'Elume chưa kiểm tra nonce của giao dịch Safe này có phải nonce hiện tại hay không.',
		means: 'Nếu đó là một nonce về sau, chữ ký vẫn có thể được dùng vào lúc khác.'
	},
	'Who owns the Safe': {
		say: 'Elume chưa kiểm tra bạn có phải chủ sở hữu Safe này không, và cần bao nhiêu chủ sở hữu ký.',
		observer:
			'Elume chưa kiểm tra người gửi có phải chủ sở hữu Safe này không, và cần bao nhiêu chủ sở hữu ký.',
		means: 'Lần này, Elume chưa đọc thông tin đó từ chuỗi.'
	},
	'What the delegatecall does beyond one run': {
		say: 'Đoạn mã đó làm gì trong những tình huống khác thì lần mô phỏng này không cho thấy được.',
		means: 'Mô phỏng chỉ chạy nó một lần, trên trạng thái của một khối.'
	},
	'Who signs it': {
		say: 'Yêu cầu không nêu ai là người ký.',
		means:
			'Vì vậy, Elume không biết được người ký có sở hữu tài sản hay có nhận khoản thu về hay không.'
	},
	"The verifying contract (not Permit2's canonical address)": {
		say: 'Hợp đồng xác minh chữ ký này không nằm ở địa chỉ chính thức của Permit2.',
		means:
			'Nó dùng định dạng của Permit2 nhưng nêu một địa chỉ khác để kiểm tra; mã tại địa chỉ đó quyết định chữ ký làm được gì.'
	},
	'What is signed': {
		say: 'Elume chưa xác định được chính xác nội dung được ký.',
		means:
			'Tệp xuất không cho biết Safe nào trên mạng nào, trong khi mã băm mà các chủ sở hữu ký được tính từ cả hai thông tin đó.'
	},
	'Not compiled locally': {
		say: 'Elume chưa biên dịch lại mã nguồn của hợp đồng ngay trong trình duyệt của bạn để kiểm tra.',
		means:
			'Elume dùng kết quả kiểm tra của chính kênh cung cấp mã nguồn, theo lời kênh đó, chứ không tự biên dịch lại.'
	},
	"Called function, per {}'s ABI": {
		say: (v) => `Hàm được gọi, theo giao diện (ABI) mà ${v.args[0]} cung cấp.`,
		means:
			'Giao diện này do kênh đó cung cấp: đó là thông tin của họ, Elume không tự biên dịch lại.'
	},
	"Arguments, per {}'s ABI": {
		say: (v) => `Các đối số, theo giao diện (ABI) mà ${v.args[0]} cung cấp.`,
		means: 'Kiểu và tên của chúng do kênh đó cung cấp: đó là thông tin của họ.'
	},
	'Universal Router commands': {
		say: 'Danh sách lệnh của router Uniswap, đọc theo bảng lệnh mà Uniswap đã công bố.',
		means: 'Hợp đồng có chạy các lệnh đúng như bảng ghi hay không là do mã của nó quyết định.'
	},
	'V4 swap actions are listed by name only': {
		say: 'Các thao tác hoán đổi V4 chỉ được liệt kê theo tên; Elume chưa đọc tham số của chúng.',
		means: 'Mỗi thao tác hoán đổi bao nhiêu, cho ai, Elume chưa đọc.'
	},
	'Run through the EntryPoint': {
		say: 'Lần mô phỏng này chạy thao tác qua EntryPoint, như một bundler sẽ làm.',
		means: 'Vì vậy, các bước kiểm tra của EntryPoint (chữ ký, phí) cũng đã được chạy.'
	},
	'An authorization would be skipped': {
		say: 'Chữ ký, nonce hoặc chain ID của bản ủy quyền này không khớp: mạng bỏ qua nó, và ủy quyền tài khoản không diễn ra.',
		means:
			'Mạng chỉ áp dụng những bản ủy quyền có chữ ký, nonce và chain ID đều khớp; mạng bỏ qua mọi bản ủy quyền khác.'
	},
	'An authorization is skipped': {
		say: 'Khi mô phỏng, mạng đã bỏ qua bản ủy quyền này: ủy quyền tài khoản không diễn ra.',
		means:
			'Một bản ủy quyền mà mạng bỏ qua thì không làm thay đổi mã của tài khoản; phần còn lại của giao dịch vẫn chạy.'
	},
	'Whether an authorization applies is not determined': {
		say: 'Elume chưa xác định được bản ủy quyền này có hiệu lực hay không.',
		means:
			'Điều đó tùy vào chữ ký, nonce của tài khoản tại thời điểm đó và chain ID, mà Elume chưa kiểm tra hết.'
	},
	'An authorization valid on every chain': {
		say: 'Bản ủy quyền này có hiệu lực trên mọi mạng.',
		means:
			'Chain ID của nó là 0: ở bất kỳ mạng EVM nào mà nonce của tài khoản khớp, cùng chữ ký này đều ủy quyền được tài khoản.'
	},
	'An address fails its checksum': {
		say: 'Một địa chỉ trong yêu cầu không khớp checksum chữ hoa/chữ thường.',
		means:
			'Gõ nhầm hoặc sửa tay có thể gây ra điều này; địa chỉ được đọc đúng như đã viết, nhưng không biết đó có đúng là địa chỉ người viết định dùng hay không.'
	},
	'The account does not answer as a Safe': {
		say: 'Tài khoản này không phản hồi như một Safe.',
		means:
			'Giao dịch Safe ký cho tài khoản này chỉ thực thi được nếu nó là Safe (hoặc hoạt động như Safe); các tác động ở đây được giả lập như thể nó là Safe.'
	},
	'No approval answered': {
		say: 'Elume không đọc được các món này đã được cấp quyền cho bên khớp lệnh hay chưa.',
		means:
			'Hợp đồng không trả về kết quả cho truy vấn về quyền, nên không biết các món này có chuyển được hay không.'
	},
	'No code at a listed address': {
		say: 'Địa chỉ này có trong danh sách của Elume, nhưng trên mạng này không có mã tại đó.',
		means: 'Trên mạng này, nó không phải hợp đồng trong danh sách, nên Elume không gán tên cho nó.'
	},
	'Read at the latest block, not the position asked for': {
		say: 'Elume đọc hợp đồng này tại khối mới nhất, không phải tại vị trí được yêu cầu.',
		means:
			'Khối ở vị trí được yêu cầu không đọc được, nên mã và trạng thái có thể khác với những gì lần mô phỏng đã dùng.'
	},
	'The message mentions what a transaction would': {
		say: 'Văn bản của thông điệp nhắc đến những việc chỉ giao dịch mới làm được (chuyển token, cấp quyền).',
		means:
			'Riêng việc ký một thông điệp không chuyển gì cả; bên giữ chữ ký sẽ làm gì với nó thì không biết được.'
	},
	'The order cannot be filled yet': {
		say: 'Những gì lệnh đưa ra chưa được cấp quyền cho Seaport (hoặc conduit của nó), nên hiện chưa thể khớp lệnh.',
		means:
			'Chừng nào bạn chưa cấp quyền, các món này chưa chuyển được, nên với tình hình hiện tại lệnh chưa thể khớp.',
		observerMeans:
			'Chừng nào người gửi chưa cấp quyền, các món này chưa chuyển được, nên với tình hình hiện tại lệnh chưa thể khớp.'
	},
	'What accepts this signature': {
		say: 'Elume không biết được bên nào chấp nhận chữ ký này.',
		means:
			'Mã hay dịch vụ nào nhận chữ ký thông điệp thì chính bên đó kiểm tra nó; yêu cầu không nêu đó là bên nào.'
	},
	'Where this signature is used': {
		say: 'Elume không biết được chữ ký này sẽ được dùng ở đâu.',
		means:
			'Trừ khi văn bản của nó ghi rõ, chữ ký thông điệp không gắn với trang web, hợp đồng hay mạng nào.'
	},
	'The offerer does not own an offered item': {
		say: 'Người ký không sở hữu một trong các món mà lệnh này đưa ra.',
		means:
			'Chừng nào người tạo lệnh chưa sở hữu món đó, nó chưa chuyển được, nên với tình hình hiện tại lệnh chưa thể khớp.'
	},
	ABI: {
		say: 'Không tìm thấy giao diện (ABI) của hợp đồng này, nên không đọc được lệnh gọi theo từng mục.',
		means:
			'ABI liệt kê các hàm và đối số của một hợp đồng; không có ABI thì chỉ còn mã số của hàm để dựa vào.'
	},
	// Mô phỏng
	'Fees, nonce and block': {
		say: 'Lần mô phỏng không trừ phí và không kiểm tra nonce.',
		means:
			'Giao dịch thật còn phải trả gas; thời gian của khối và các thông tin tương tự lấy từ khối mà trạng thái được đọc.'
	},
	'What a simulation cannot promise': {
		observerMeans:
			'Số dư, giá, quyền chi tiêu và các giao dịch đứng trước giao dịch này đều có thể làm kết quả thay đổi.',
		say: 'Trạng thái của chuỗi có thể thay đổi trước khi giao dịch này vào khối, nên kết quả có thể khác.',
		means:
			'Số dư, giá, quyền chi tiêu và các giao dịch đứng trước giao dịch của bạn đều có thể làm kết quả thay đổi.'
	},
	"Events are the tokens' own account": {
		say: 'Các lượt chuyển token hiển thị ở đây là những gì chính hợp đồng token tự báo.',
		means:
			'Hợp đồng có thể báo bất cứ điều gì; còn thay đổi về ETH là do chính lần mô phỏng tính ra.'
	},
	'Other events': {
		say: 'Giao dịch còn để lại những bản ghi không phải sự kiện token tiêu chuẩn.',
		means: 'Elume không hiển thị nội dung của những bản ghi đó.'
	},
	'Assets leave your account and nothing comes back': {
		say: 'Tài sản rời khỏi tài khoản của bạn và không có gì quay về.',
		observer: 'Tài sản rời khỏi tài khoản của người gửi và không có gì quay về.',
		means: OUTFLOW
	},
	"Assets leave the sender's account and nothing comes back": {
		say: 'Tài sản rời khỏi tài khoản của người gửi và không có gì quay về.',
		means: OUTFLOW
	},
	'Assets leave the Safe and nothing comes back': {
		say: 'Tài sản rời khỏi Safe và không có gì quay về.',
		means: OUTFLOW
	},
	'The simulation is incomplete': {
		say: 'Lần mô phỏng chưa chạy xong, nên không có kết quả nào được hiển thị.',
		means: 'Elume không hiển thị gì, thay vì hiển thị một nửa kết quả.'
	},
	'The chain could not be read': {
		say: 'Elume không đọc được từ chuỗi những gì cần thiết.',
		means: 'Vì vậy, Elume không hiển thị một câu trả lời thiếu.'
	},
	'Whether assets move: the simulation did not run': {
		say: 'Mô phỏng chưa chạy, nên chưa biết tài sản có chuyển đi hay không.',
		means: 'Yêu cầu không nêu mạng nào, và cũng chưa có mạng nào được chọn.'
	},
	'What the request moves when it runs': {
		say: 'Đây là những gì dữ liệu của yêu cầu ghi, không phải những gì lần chạy cho thấy.',
		means: 'Lần mô phỏng không cho thấy điều này, nên chỉ có dữ liệu của yêu cầu được đọc.'
	},
	'Sends tokens': {
		say: 'Thao tác này gửi token đến một địa chỉ khác.',
		means: 'Elume nhận ra đây là lệnh chuyển token tiêu chuẩn nhờ mã số hàm.'
	},
	'Which tokens these are': {
		say: 'Elume chưa đọc tên và số chữ số thập phân của các token này.',
		means: 'Vì vậy, số lượng là số thô, tính theo đơn vị gốc.'
	}
};
