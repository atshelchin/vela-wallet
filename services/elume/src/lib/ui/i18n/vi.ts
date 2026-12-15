/**
 * Tiếng Việt. Cùng các khóa với en.ts (kiểu `Messages` kiểm tra điều đó). Gọi người đọc là “bạn”,
 * viết thường giữa câu, và lược đi khi câu đã rõ; nút và nhãn viết hoa chữ đầu, động từ đứng đầu,
 * không đại từ. Không phán quyết, không khuyên: Elume nói đã đọc được gì và căn cứ vào đâu, không
 * bao giờ nói có nên ký hay không. Số, ngày và danh sách đi qua `Intl` (`format.ts`); tiếng Việt
 * không có số nhiều (“1 điểm”, “5 điểm”). Nhận định của lõi (tiêu đề, chi tiết, căn cứ) không nằm ở đây.
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import type { Messages, TemplateWords } from './en.ts';
import { dateFor, pluralFor } from './format.ts';

const p = pluralFor('vi');
const d = dateFor('vi');

/** “1 điểm”, “1.250 điểm”: số theo `Intl`, danh từ không đổi. */
const pts = (n: number) => `${p.number(n)} điểm`;

type Template = (item: GistItem, w: TemplateWords) => TicketLine[];

type Leg = { amount: GistItem['amount']; asset: GistItem['asset'] };
/** Số lượng và tài sản là giá trị của lõi; từ chỉ giới hạn viết bằng chữ. */
const value = (leg: Leg, w: TemplateWords, lead: string[] = []): GistPart[] => {
	const a = leg.amount;
	return [
		...lead.map((text) => ({ t: 'word' as const, text })),
		...(a?.at_least && !lead.length ? [{ t: 'word' as const, text: 'ít nhất' }] : []),
		...(a?.at_most && !lead.length ? [{ t: 'word' as const, text: 'tối đa' }] : []),
		...(a?.increase ? [{ t: 'word' as const, text: '+' }] : []),
		...(a ? [{ t: 'amount' as const, amount: a, text: w.amount(a) }] : []),
		...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
		...(a?.raw && !a.unlimited ? [{ t: 'note' as const, text: 'đơn vị gốc' }] : [])
	];
};
const action = (text: string): TicketLine => ({ line: 'action', parts: [{ t: 'verb', text }] });
const valueLine = (leg: Leg, w: TemplateWords, lead: string[] = []): TicketLine[] =>
	leg.amount || leg.asset ? [{ line: 'value', parts: value(leg, w, lead) }] : [];
const partyLine = (p: GistItem['party'], w: TemplateWords): TicketLine[] =>
	p ? [{ line: 'party', parts: [{ t: 'party', party: p, label: w.role(p) }] }] : [];
const untilLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.until
		? [{ line: 'until', parts: [{ t: 'until', until: i.until, text: w.until(i.until) }] }]
		: i.usable_until
			? [
					{
						line: 'until',
						parts: [{ t: 'until', until: i.usable_until, text: w.usable(i.usable_until) }]
					}
				]
			: [];
const accountLine = (i: GistItem, w: TemplateWords, label = w.fromAccount): TicketLine[] =>
	i.account ? [{ line: 'account', parts: [{ t: 'account', address: i.account, label }] }] : [];
const viaLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.via ? [{ line: 'via', parts: [{ t: 'note', text: w.hook(i.via.phase) }] }] : [];
/** `sign`: thay đổi số dư đọc thành một khối (“− 1 ETH”, “+ 207,48 USDC”). */
const simple =
	(verb: string, sign?: '−' | '+'): Template =>
	(i, w) => [
		...viaLine(i, w),
		action(verb),
		...valueLine(i, w, sign ? [sign] : []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	];

/** Một vế thành một dòng nhãn – giá trị: số lượng và tài sản, không có từ dẫn (nhãn đã nói). */
const rowLine = (label: string, leg: Leg, w: TemplateWords, star = false): TicketLine[] =>
	leg.amount || leg.asset
		? [
				{
					line: 'row',
					label,
					parts: [
						...(leg.amount?.increase ? [{ t: 'word' as const, text: '+' }] : []),
						...(leg.amount
							? [{ t: 'amount' as const, amount: leg.amount, text: w.amount(leg.amount) }]
							: []),
						...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
						...(star ? [{ t: 'note' as const, text: '*' }] : []),
						...(leg.amount?.raw && !leg.amount.unlimited && !star
							? [{ t: 'note' as const, text: 'đơn vị gốc' }]
							: [])
					]
				}
			]
		: [];

/** Giới hạn của một lần hoán đổi (nhận ít nhất, báo giá) thành một dòng; `*` khi đơn vị là giả định. */
const boundRow = (i: GistItem, bound: GistItem['counter_min'], label: string, w: TemplateWords) =>
	bound
		? rowLine(
				label,
				{
					amount: bound.amount,
					asset: bound.amount.raw && !bound.unit_assumed ? null : (i.counter?.asset ?? null)
				},
				w,
				bound.unit_assumed
			)
		: [];

const templates: Record<GistKind, Template> = {
	Send: simple('Gửi', '−'),
	Receive: simple('Nhận', '+'),
	Allow: simple('Cấp quyền'),
	AllowOnce: simple('Cấp quyền một lần'),
	AllowAll: simple('Cấp quyền toàn bộ'),
	Revoke: simple('Thu hồi quyền'),
	Order: (i, w) => [
		action('Đặt lệnh'),
		...rowLine(i.amount?.at_most ? 'Đưa ra tối đa' : 'Đưa ra', i, w),
		...(i.counter
			? rowLine(
					`${i.counter.amount?.at_least ? 'Nhận ít nhất' : 'Nhận'}${i.counter_for_all ? ', tổng cộng' : ''}`,
					i.counter,
					w
				)
			: []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	],
	Delegate: simple('Giao quyền điều khiển tài khoản'),
	Control: (i, w) => [
		...viaLine(i, w),
		action('Giao quyền kiểm soát'),
		...accountLine(i, w, 'của'),
		...partyLine(i.party, w),
		...untilLine(i, w)
	],
	Execute: simple('Chạy mã'),
	Deploy: simple('Triển khai hợp đồng'),
	SignMessage: simple('Ký thông điệp'),
	SignIn: (i, w) => simple('Đăng nhập')(signInUntil(i), w),
	Call: simple('Gọi hợp đồng'),
	NoMovement: simple('Không có tài sản nào di chuyển'),
	Hook: simple('Chạy một lệnh gọi'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('Hoán đổi'),
		...rowLine('Trả', i, w),
		...(i.counter ? rowLine('Nhận', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [
					{
						line: 'caption' as const,
						parts: [{ t: 'note' as const, text: 'theo mô phỏng trên trạng thái hiện tại' }]
					}
				]
			: []),
		...boundRow(i, i.counter_min, 'Ít nhất', w),
		...boundRow(i, i.counter_quoted, 'Báo giá', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [
							{
								t: 'note' as const,
								text: `* giả định giá trị tính theo đơn vị của ${i.counter?.asset?.symbol ?? ''}`
							}
						]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

/** Từ chỉ hướng đứng trước bên kia. */
const roles: Record<GistRole, string> = {
	Recipient: 'đến',
	Sender: 'từ',
	Spender: 'cho',
	Operator: 'cho',
	Delegate: 'cho',
	Verifier: 'tại',
	Target: 'tại',
	Site: 'tại',
	Controller: 'cho',
	Via: 'qua'
};

const THEME: Record<'system' | 'light' | 'dark', string> = {
	system: 'theo hệ thống',
	light: 'sáng',
	dark: 'tối'
};

export const vi: Messages = {
	meta: {
		originalShort: 'Bản gốc',
		original: 'Bản gốc (tiếng Anh)',
		language: 'Ngôn ngữ',
		offer: 'Đọc trang này bằng tiếng Việt',
		offerDismiss: 'Không, cảm ơn'
	},
	common: {
		copy: (what: string) => `Sao chép ${what}`,
		copied: (what: string) => `Đã sao chép ${what}`,
		copyFailed: 'Không thể sao chép: trình duyệt từ chối quyền truy cập bộ nhớ tạm',
		value: 'giá trị',
		address: 'địa chỉ',
		token: 'token',
		account: 'tài khoản',
		callData: 'dữ liệu lệnh gọi',
		hookTarget: 'đích của hook',
		slot: 'ô lưu trữ',
		code: 'mã',
		link: 'Liên kết',
		none: 'Không có.',
		enlargeIcon: 'Phóng to biểu tượng',
		close: 'Đóng',
		whole: 'xem hết',
		less: 'thu gọn',
		escapes: 'ký tự ẩn hiển thị dưới dạng mã thoát',
		blankLines: (n: number) => `[đã thu gọn ${n} dòng trống]`,
		blankSpaces: (n: number) => `[đã thu gọn ${n} khoảng trắng]`,
		foldedAttempts: 'không node nào được hỏi làm được việc này',
		foldedDetail: 'chi tiết kỹ thuật',
		you: 'bạn'
	},
	nav: {
		skip: 'Chuyển đến nội dung',
		home: 'Elume, trang chủ',
		main: 'Điều hướng chính',
		inspect: 'Kiểm tra',
		docs: 'Nhà phát triển',
		account: 'Tài khoản',
		accountOf: 'Tài khoản:',
		theme: (which: 'system' | 'light' | 'dark') => `Giao diện: ${THEME[which]}. Đổi giao diện`,
		footer: 'Chân trang',
		principle: 'Giải thích điều bạn ký. Cho thấy nó làm gì.'
	},
	basis: {
		tag: {
			Verified: 'đã kiểm tra',
			Rpc: 'RPC, chưa kiểm chứng',
			Claim: 'tuyên bố',
			Simulated: 'mô phỏng',
			Inference: 'suy luận',
			Inconclusive: 'chưa xác định được'
		},
		short: {
			Inconclusive: 'chưa chắc chắn'
		},
		meaning: {
			Verified:
				'Elume tính ra hoặc kiểm tra ngay tại đây, từ chính yêu cầu hoặc từ dữ liệu đã được kiểm tra (tính mã băm, giải mã, biên dịch).',
			Rpc: 'Câu trả lời của một node về chuỗi. Chưa kiểm chứng: node có thể sai, hoặc cố ý trả lời sai.',
			Claim:
				'Lời của một bên thứ ba: kênh cung cấp mã nguồn, sổ đăng ký tệp mô tả, sự kiện do chính token phát ra. Căn cứ duy nhất là lời của bên đó.',
			Simulated:
				'Quan sát được khi chạy yêu cầu trong revm trên trạng thái của một khối đã nêu. Đó là kết quả trong những điều kiện ấy, không phải lời hứa.',
			Inference:
				'Cách Elume hiểu, dựa vào cấu trúc dữ liệu, selector hoặc quy ước. Vốn dĩ không chắc chắn, và Elume nói rõ như vậy.',
			Inconclusive:
				'Chưa xác định được tại đây, kèm lý do. Không bao giờ đồng nghĩa với “không có”.'
		}
	},
	kind: {
		Transaction: 'Giao dịch',
		'Batch of calls (EIP-5792)': 'Loạt lệnh gọi',
		'Typed data (EIP-712)': 'Dữ liệu có cấu trúc',
		'Message (personal_sign)': 'Thông điệp',
		'Raw signature (eth_sign)': 'Chữ ký thô',
		'ERC-4337 user operation': 'UserOperation',
		'EIP-7702 authorization': 'Bản ủy quyền EIP-7702'
	} as Record<string, string>,
	chain: (id: string) => `mạng có chain ID ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `×${p.number(n)}`,
		unlimited: 'Không giới hạn',
		never: 'Không bao giờ hết hạn',
		usable: (when: string) => `dùng được đến ${when}`,
		until: (when: string) => `đến ${when}`,
		native: 'coin gốc của mạng',
		fromAccount: 'từ tài khoản',
		hook: (phase: string): string =>
			phase === 'pre'
				? 'Qua một hook, trước khi khớp lệnh'
				: phase === 'post'
					? 'Qua một hook, sau khi khớp lệnh'
					: 'Qua một hook'
	},
	ticket: {
		notReduced: 'Elume không rút gọn được yêu cầu này thành một hành động đơn giản',
		editRequest: 'Sửa yêu cầu',
		copyAddress: (address: string) => `Sao chép địa chỉ ${address}`
	},
	amount: {
		what: 'số lượng',
		copy: (value: string) => `Sao chép ${value}`
	},
	identity: {
		KnownProtocol: 'Địa chỉ có trong danh sách của Elume với tên này',
		ContractName: 'Tên do chính hợp đồng đặt, lấy từ mã nguồn đã xác minh',
		Ens: 'Tên ENS mà địa chỉ này phân giải tới',
		SelfDeclared: 'Tên do chính địa chỉ này tự đặt: ai cũng có thể dùng bất kỳ tên nào',
		ExplorerName: 'Tên do một trình khám phá khối đặt: đó là lời của bên đó, Elume chưa kiểm tra',
		unnamed: 'chưa có tên'
	},
	details: {
		compare: 'Đối chiếu với ví của bạn',
		compareLede:
			'Màn hình xác nhận của ví phải hiển thị đúng những giá trị này. Một trang web có thể đưa cho Elume một yêu cầu và đưa cho ví một yêu cầu khác: giá trị nào lệch đi sẽ cho thấy điều đó.',
		compareTechnical:
			'Nếu ví cũng hiển thị các trường kỹ thuật (một chế độ xem nâng cao như advanced details của MetaMask hay View Raw của Rabby, hoặc màn hình của ví phần cứng), các giá trị đó cũng phải khớp:',
		compareKey: {
			network: 'Mạng',
			from: 'Người ký',
			to: 'Đến',
			value: 'Giá trị',
			calldata: 'Dữ liệu lệnh gọi',
			selector: 'Selector của hàm',
			verifying: 'Hợp đồng xác minh chữ ký',
			domain: 'Tên domain',
			primaryType: 'Kiểu dữ liệu chính (primaryType)',
			separator: 'Domain separator',
			messageHash: 'Mã băm thông điệp',
			digest: 'Mã băm để ký (digest)',
			digestPrefixed: 'Digest, nếu ví thêm tiền tố thông điệp',
			digestRaw: 'Digest, nếu ví ký thẳng các byte thô',
			entryPoint: 'EntryPoint',
			nonce: 'Nonce',
			data: 'Dữ liệu cần ký',
			callTo: 'Đến',
			callValue: 'Giá trị'
		},
		compareCall: (n: number) => `Lệnh gọi ${p.number(n)}`,
		compareUpgrade:
			'Nếu ví báo sẽ chuyển tài khoản của bạn thành tài khoản thông minh, thì đó là cách ví chạy loạt lệnh gọi này: một thay đổi riêng đối với tài khoản, không thuộc yêu cầu này.',
		notSet: 'chưa đặt'
	},
	report: {
		stale:
			'Yêu cầu hoặc phần cài đặt đã thay đổi sau khi có kết quả này. Hãy kiểm tra lại để cập nhật.',
		classification: 'Phân loại',
		classificationPrefix: 'Phân loại: ',
		copyLink: 'Sao chép liên kết',
		linkCopied: 'Đã sao chép liên kết',
		atBlock: (n: string) => `Mô phỏng tại khối lịch sử ${p.number(Number(n))}`,
		atTx: (hash: string) =>
			`Mô phỏng ngay trước giao dịch ${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash}`,
		atClear: 'Bỏ khối lịch sử và kiểm tra lại trên trạng thái mới nhất',
		sections: 'Các phần của báo cáo',
		part: {
			signing: 'Bạn đang ký gì',
			sent: 'Nội dung đã gửi',
			now: 'Hiện giờ nó làm gì',
			later: 'Về sau nó cho phép người khác làm gì',
			unknown: 'Những gì còn chưa biết',
			evidence: 'Bằng chứng'
		},
		nextShare: (n: number) => `${p.number(n)} mục tiếp theo:`,
		stillChecking: (sections: string[]) =>
			`Đang kiểm tra: ${sections.join(' · ')}. Mỗi phần hiện ra khi có câu trả lời.`,
		factsFromRequest: 'Dữ kiện đọc từ yêu cầu',
		whatIsSigned: 'Nội dung được ký',
		notComputed: 'Chưa tính (xem bên dưới).',
		descriptorSays: 'Tệp mô tả ERC-7730 của hợp đồng nói gì',
		noRendering: 'Không có bản hiển thị.',
		seeWhy: 'Xem lý do trong phần bằng chứng',
		inferences: 'Suy luận (chưa chắc chắn)',
		effects: 'Tác động (yêu cầu làm gì)',
		simulation: 'Mô phỏng',
		nowEmpty:
			'Báo cáo này không liệt kê tác động nào và không có mô phỏng cho yêu cầu này. Điều đó không có nghĩa là yêu cầu không làm gì: hãy xem những gì còn chưa biết.',
		permissions: 'Quyền được cấp',
		noneInterpreted: 'Chưa diễn giải được quyền nào: xem những gì chưa xác định được bên dưới.',
		chainShows: 'Chuỗi cho thấy gì về chữ ký này',
		hooks: 'Các hook nêu trong app data của lệnh',
		hookBefore: 'Trước khi khớp lệnh:',
		hookAfter: 'Sau khi khớp lệnh:',
		hookLine: (gas: string) => `Giới hạn gas ${gas}; dữ liệu lệnh gọi`,
		hookFrom: (dapp: string) => `; từ ${dapp}`,
		risks: 'Rủi ro có thể có',
		noRisks: 'Không thấy rủi ro nào ở bước này. Điều đó không có nghĩa là yêu cầu an toàn.',
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'Đến lúc này chưa có rủi ro nào được liệt kê.',
				notFinished.length ? `Chưa xong: ${notFinished.join('; ')}.` : '',
				notChecked.length ? `Chưa kiểm tra: ${notChecked.join('; ')}.` : '',
				'Điều đó không có nghĩa là yêu cầu an toàn.'
			]
				.filter(Boolean)
				.join(' '),
		unknownLede:
			'Mọi điều báo cáo chưa xác lập được, gom lại từ tất cả các phần. Mỗi mục vẫn nằm ở chỗ của nó trong phần bằng chứng.',
		notFinished: 'Chưa xong',
		notCheckedHeading: 'Chưa kiểm tra',
		undetermined: 'Chưa xác định, chưa kết luận được, hoặc Elume chưa mô hình hóa',
		nothingUnknown:
			'Không phần nào của báo cáo đánh dấu điều gì là chưa xác định hay chưa kết luận được. Điều đó không có nghĩa là mọi thứ đều đã rõ: hãy đọc phạm vi kiểm tra.',
		evidenceLede:
			'Toàn bộ các phần của báo cáo, đúng như lõi phân tích của Elume tạo ra. Mọi nhận định ở trên đều đến từ một trong các phần này.',
		expandAll: 'Mở rộng tất cả',
		collapseAll: 'Thu gọn tất cả',
		request: 'Yêu cầu',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				`${p.number(facts)} dữ kiện`,
				risks > 0 ? `${p.number(risks)} rủi ro có thể có` : '',
				effects > 0 ? `${p.number(effects)} tác động` : '',
				`${p.number(inferences)} suy luận`
			]
				.filter(Boolean)
				.join(' · '),
		showInEvidence: 'Xem trong phần bằng chứng: ',
		notRun: {
			noChainChecked: 'Chưa kiểm tra: yêu cầu không nêu mạng.',
			noChainRendered: 'Chưa hiển thị: yêu cầu không nêu mạng.',
			noChainSimulated: 'Chưa mô phỏng: yêu cầu không nêu mạng.',
			noChainRead: 'Chưa đọc: yêu cầu không nêu mạng.',
			skippedSimulation: (why: string) => `Chưa mô phỏng: ${why}.`,
			skippedChain: (why: string) => `Chưa đọc: ${why}.`,
			hint: 'Nhập chain ID ở trên rồi kiểm tra lại.',
			hintEmbed: 'Hãy truyền chain ID cùng với yêu cầu.'
		},
		panel: {
			signature: 'Chữ ký này cho phép gì',
			simulation: 'Mô phỏng',
			chain: 'Đọc từ chuỗi',
			appData: 'App data của lệnh',
			readable: (title: string) => `ERC-7730 · ${title}`
		}
	},
	findings: {
		risks: 'Rủi ro có thể có',
		noRisks: 'Không thấy rủi ro nào ở bước này. Điều đó không có nghĩa là yêu cầu an toàn.',
		effects: 'Tác động (yêu cầu làm gì)',
		inferences: 'Suy luận (chưa chắc chắn)',
		factsContract: 'Dữ kiện đã xác lập cho hợp đồng này',
		factsDescriptor: 'Dữ kiện về tệp mô tả',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				`${p.number(facts)} dữ kiện`,
				risks > 0 ? `${p.number(risks)} rủi ro có thể có` : '',
				inferences > 0 ? `${p.number(inferences)} suy luận` : ''
			].filter(Boolean),
		notCheckedContract:
			'Chưa kiểm tra: yêu cầu không nêu mạng. Nhập chain ID ở trên rồi kiểm tra lại.',
		notRenderedReadable:
			'Chưa hiển thị: yêu cầu không nêu mạng. Nhập chain ID ở trên rồi kiểm tra lại.',
		readableMeta: (intent: string) => `“${intent}” · lời của tệp mô tả`,
		noRendering: 'Không có bản hiển thị'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'Nội dung được ký',
				grants > 0 ? `${p.number(grants)} quyền` : '',
				chain ? 'đọc từ chuỗi' : '',
				appData ? 'app data của lệnh' : '',
				unknowns ? 'những gì chưa xác định được' : ''
			].filter(Boolean),
		signed: 'Nội dung được ký',
		notComputed: 'Chưa tính (xem bên dưới).',
		grants: 'Quyền được cấp',
		noneInterpreted: 'Chưa diễn giải được quyền nào: xem những gì chưa xác định được bên dưới.',
		risks: 'Rủi ro có thể có (đọc từ thông điệp)',
		noRisks:
			'Không thấy rủi ro nào trong thông điệp. Điều đó không có nghĩa là ký thông điệp này an toàn.',
		chain: 'Đọc từ chuỗi (chưa kiểm chứng)',
		notRead: (why: string) => `Chưa đọc: ${why}.`,
		chainFindings: 'Chuỗi cho thấy gì về chữ ký này',
		nothingStops: 'Không thấy điều gì ngăn chữ ký này được dùng.',
		appData: 'App data của lệnh (những gì mã băm appData đã ký trỏ tới)',
		askedOutside: 'Đã tra cứu nguồn bên ngoài',
		before: 'Trước khi khớp lệnh',
		after: 'Sau khi khớp lệnh',
		appRisks: 'Rủi ro có thể có (đọc từ app data)',
		undetermined: 'Chưa xác định được',
		effects:
			'Tác động của lệnh gọi mà chữ ký này xác nhận (lệnh gọi làm gì; bản thân điều này không phải rủi ro)',
		unknowns: 'Những gì chưa xác định được tại đây',
		nothingListed: 'Không có mục nào.'
	},
	simulation: {
		notSimulated: 'Chưa mô phỏng',
		notSimulatedNoChain: 'Chưa mô phỏng: không có mạng',
		skipped: (why: string) => `Chưa mô phỏng: ${why}.`,
		noChain: 'Chưa mô phỏng: yêu cầu không nêu mạng. Nhập chain ID ở trên rồi kiểm tra lại.',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'Diễn biến khi chạy',
				`${p.number(observed)} thay đổi số dư`,
				`${p.number(movements)} sự kiện token`,
				storage > 0 ? `${p.number(storage)} thay đổi bộ nhớ lưu trữ` : '',
				created > 0 ? `${p.number(created)} hợp đồng được tạo` : ''
			]
				.filter(Boolean)
				.join(' · '),
		howItRan: 'Diễn biến khi chạy',
		problems: 'Vấn đề quan sát được',
		noProblems: 'Lần chạy này không quan sát thấy vấn đề nào.',
		observed: 'Thay đổi số dư (quan sát trong trạng thái mô phỏng)',
		noObserved: 'Không quan sát thấy thay đổi số dư nào.',
		movements: 'Lượt chuyển token (theo sự kiện do chính token phát ra)',
		noMovements: 'Không có sự kiện token chuẩn nào.',
		storage: 'Thay đổi bộ nhớ lưu trữ (trong trạng thái mô phỏng)',
		created: 'Hợp đồng được tạo (khi mô phỏng chạy)',
		heuristics: 'Mẫu nhận diện (đáng xem qua, không phải kết luận)',
		noHeuristics: 'Không khớp mẫu nào. Điều đó không có nghĩa là yêu cầu an toàn.',
		unsupported: 'Chưa mô phỏng, hoặc chỉ mô phỏng gần đúng',
		noUnsupported: 'Không có gì ngoài các giới hạn nêu bên dưới.',
		inferences: 'Giả định, và những gì mô phỏng không thể hứa',
		col: {
			account: 'Tài khoản',
			asset: 'Tài sản',
			change: 'Thay đổi',
			readFrom: 'Đọc từ',
			event: 'Sự kiện',
			from: 'Từ',
			to: 'Đến',
			amount: 'Số lượng',
			slot: 'Ô lưu trữ',
			before: 'Trước',
			after: 'Sau',
			holds: 'Nội dung lưu',
			address: 'Địa chỉ',
			how: 'Cách',
			result: 'Kết quả'
		},
		you: '(bạn)',
		notKnown: 'chưa biết',
		notDerived: 'chưa suy ra được',
		token: 'token',
		from: 'từ',
		to: 'đến',
		more: 'Xem thay đổi bộ nhớ lưu trữ và hợp đồng được tạo trong phần bằng chứng của mô phỏng'
	},
	args: {
		standing: {
			Reproduced: {
				label: 'Đối số, giải mã bằng ABI của mã nguồn đã biên dịch lại tại đây',
				note: 'Các byte được đọc theo đúng kiểu dữ liệu của hợp đồng. Lệnh gọi làm gì là do mã của hợp đồng quyết định.'
			},
			Channel: {
				label: 'Đối số, giải mã bằng ABI của kênh cung cấp mã nguồn (chưa biên dịch lại tại đây)',
				note: 'Kiểu và tên là lời của kênh đó.'
			},
			Database: {
				label: 'Đối số, giả sử hàm khớp với chữ ký hàm này trong cơ sở dữ liệu',
				note: 'Lấy từ 4byte, không có tên đối số: selector có thể thuộc về một chữ ký hàm khác.'
			},
			ListedCode: {
				label: 'Đối số, giải mã bằng interface của giao thức mà Elume liệt kê tại địa chỉ này',
				note: 'Mã tại đây chính là mã đã lưu cho giao thức đó, nên interface của giao thức áp dụng được.'
			}
		},
		none: 'Không có đối số.',
		name: 'Tên',
		type: 'Kiểu',
		value: 'Giá trị'
	},
	rendering: {
		standing: {
			Attested: {
				label: 'Lời của tệp mô tả, đã được một kiểm toán viên bạn tin cậy chứng thực',
				note: 'Chứng thực này chỉ áp dụng cho tệp mô tả, không áp dụng cho yêu cầu này hay kết quả của nó.'
			},
			Unattested: {
				label: 'Xem trước: lời của tệp mô tả, chưa được kiểm toán viên nào bạn tin cậy chứng thực',
				note: 'Ai cũng có thể gửi tệp mô tả lên sổ đăng ký. Hãy xem nội dung này là một tuyên bố.'
			},
			Template: {
				label: 'Suy luận: mẫu ERC-20 của Elume, chọn theo selector của hàm',
				note: 'Chưa xác nhận được hợp đồng hoạt động như một token chuẩn.'
			}
		}
	},
	form: {
		request: 'Một giao dịch, một yêu cầu chữ ký hoặc một bản ủy quyền EIP-7702 sao chép từ ví',
		placeholder:
			'Dán nội dung ví yêu cầu bạn ký (một giao dịch, một yêu cầu chữ ký, một bản ủy quyền EIP-7702), hoặc mã băm giao dịch hay liên kết trình khám phá khối',
		local:
			'Không kết nối ví, không cần khóa. Khi Kiểm tra, các địa chỉ và lệnh gọi trong yêu cầu được gửi đến các dịch vụ được liệt kê',
		examplesLink: 'Xem ví dụ →',
		guide: {
			ask: 'Làm sao để sao chép yêu cầu từ ví?',
			sent: 'Đã gửi rồi? Hãy dán mã băm giao dịch, hoặc trang của giao dịch trên trình khám phá khối (Etherscan, Blockscout, OKLink…): Elume đọc giao dịch từ chuỗi và giải thích giao dịch theo trạng thái ngay trước khi nó vào khối, hoặc như thể nó được gửi ngay bây giờ.',
			hide: 'Ẩn',
			pick: 'Ví của bạn',
			transaction: 'Giao dịch',
			signature: 'Chữ ký',
			missing: 'Không có trong bản sao:',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'Bấm biểu tượng thanh trượt ở góc trên bên phải (“Show advanced details”); tùy chọn này giữ nguyên cho các lần xác nhận sau.',
						'Cuộn đến mục “Data”.',
						'Bấm biểu tượng sao chép ở dòng “Data”: thao tác này sao chép toàn bộ calldata (với lệnh gọi MetaMask không giải mã được, calldata nằm dưới “Hex”). Dán vào đây.',
						'Địa chỉ nhận giao dịch: ở mục “Interacting with”, bấm vào địa chỉ, rồi chọn “Copy address to clipboard”.'
					],
					sig: [
						'Bấm biểu tượng sao chép ở dòng “Message” (vẫn hiện kể cả khi mục này đang thu gọn).',
						'Dữ liệu có cấu trúc: thao tác này sao chép toàn bộ đối tượng EIP-712 (domain, types, primaryType, message). Dán vào đây.',
						'Thông điệp thường (personal_sign): thao tác này sao chép văn bản đã giải mã, với các ký tự ẩn viết thành \\uXXXX, nên không phải lúc nào cũng đúng từng byte. Với “Sign-in request”, bản sao là các trường đã phân tích (JSON), không phải văn bản gốc.'
					],
					missing:
						'Bản sao của một giao dịch chỉ có calldata. Địa chỉ nhận và mạng không có trong đó: Elume sẽ hỏi địa chỉ (bước 4 sao chép địa chỉ này), rồi hỏi mạng. Số coin gốc gửi kèm cũng không có trong đó, và ở đây không có ô để nhập: hãy đọc trên màn hình ví. Giao dịch gộp (EIP-7702) không có “Data” ở cấp ngoài cùng: mỗi lệnh gọi có “Data” riêng.'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: [
						'Chạm vào dòng “Advanced details”.',
						'Trong bảng “Advanced details”, chạm biểu tượng sao chép ở dòng “Data”. Dán vào đây.'
					],
					sig: [
						'Chạm vào dòng “Message”.',
						'Chạm biểu tượng sao chép ở đầu bảng “Message”: dữ liệu có cấu trúc được sao chép đúng như trang web gửi. Dán vào đây.'
					],
					missing:
						'Bản sao của một giao dịch chỉ có calldata: Elume sẽ hỏi địa chỉ nhận và mạng; số coin gốc gửi kèm không có trong đó, và ở đây không có ô để nhập. Giao dịch EIP-7702 không có dòng “Data”; một loạt lệnh gọi hiển thị “Data” của từng lệnh gọi.'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'Bấm “View Raw >” ở góc trên bên phải thẻ hành động.',
						'Thẻ DATA là toàn bộ giao dịch (chainId, from, to, value, data, cùng nonce và gas do Rabby đặt); HEX chỉ là calldata.',
						'Cửa sổ bật lên không có nút sao chép: hãy bôi đen nội dung của DATA, sao chép rồi dán vào đây.'
					],
					sig: [
						'Dữ liệu có cấu trúc: bấm biểu tượng sao chép cạnh tiêu đề “Sign Typed Data”; thao tác này sao chép đúng nguyên văn những gì trang web gửi.',
						'Văn bản: biểu tượng sao chép cạnh “Sign Text” sao chép văn bản đã giải mã; “View Raw >” → DATA hiển thị tham số thô (thường ở dạng hex).',
						'Dán vào đây.'
					],
					missing:
						'DATA có đủ mọi thứ (nonce và gas là do Rabby đặt). Nếu chỉ có HEX thì đó là calldata: Elume sẽ hỏi địa chỉ nhận và mạng, và số coin gốc gửi kèm không có trong đó.'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: [
						'Chạm “View Raw”.',
						'Chạm biểu tượng sao chép ở DATA (toàn bộ giao dịch; HEX chỉ là calldata) rồi dán vào đây.'
					],
					sig: [
						'Yêu cầu có tiêu đề “Sign Typed Data” hoặc “Sign Text”.',
						'Chạm “View Raw”, rồi chạm biểu tượng sao chép ở DATA, rồi dán vào đây.'
					],
					missing:
						'DATA có đủ mọi thứ (nonce và gas là do Rabby đặt). Nếu chỉ có HEX thì đó là calldata: Elume sẽ hỏi địa chỉ nhận và mạng, và số coin gốc gửi kèm không có trong đó.'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'Mở giao dịch trong hàng đợi (hoặc ở bước “Review details”) và mở rộng “Transaction details”.',
						'Thẻ “JSON” chứa các trường SafeTx và có nút sao chép: sao chép rồi dán vào đây.',
						'Thẻ “Data” liệt kê To, Value, Data (có nút sao chép), Operation (“0 (call)” / “1 (delegate call)”) và Nonce.',
						'Thẻ “Hashes” có “Domain hash”, “Message hash” và “safeTxHash”, đều sao chép được: hãy đối chiếu chúng ở bước ⑤.'
					],
					sig: [
						'Thông điệp ngoài chuỗi: dùng nút sao chép cạnh “Message:”. Dán vào đây.',
						'“SafeMessage details” hiển thị “SafeMessage hash”, “Domain hash” và “Message hash”: hãy đối chiếu chúng ở bước ⑤.'
					],
					missing: 'JSON chỉ gồm các trường SafeTx: địa chỉ của ví Safe và mạng không có trong đó.'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'Mở thẻ “Data” (trong “Overview / Details / Data”).',
						'Bấm “Copy”: thao tác này sao chép calldata. Dán vào đây.'
					],
					sig: [
						'Tiện ích mở rộng: bấm nút sao chép ở “Overview”.',
						'Ứng dụng di động: thẻ “Message” có nút “Copy”. Dán vào đây.'
					],
					missing:
						'Bản sao của một giao dịch chỉ có calldata: Elume sẽ hỏi địa chỉ nhận và mạng; số coin gốc gửi kèm không có trong đó, và ở đây không có ô để nhập. Rainbow Mobile không có chế độ xem calldata thô cho giao dịch.'
				}
			},
			other: {
				name: 'Ví khác',
				says: [
					'Hướng dẫn này chỉ gồm các ví ở trên, những ví có nút sao chép đã được kiểm tra trong chính mã nguồn của chúng. Nếu ví của bạn không có cách nào sao chép một yêu cầu, Elume không thể đọc yêu cầu đó trước khi bạn ký.',
					'Cách vẫn dùng được: sau khi giao dịch đã gửi, hãy dán mã băm của nó hoặc trang của nó trên trình khám phá khối vào đây.',
					'Đừng bao giờ dán mã vào console của trình duyệt chỉ vì một trang web hay một người bảo bạn làm vậy: nhiều vụ rút sạch ví bắt đầu đúng như thế.'
				],
				docs: 'Dành cho nhà phát triển: ghi lại một yêu cầu trên máy của chính bạn'
			}
		},
		advanced: 'Cài đặt nâng cao',
		set: {
			chain: (id: string) => `mạng có chain ID ${id}`,
			at: 'trạng thái tại một thời điểm đã đặt',
			rpc: 'RPC của bạn',
			trust: 'tin kênh cung cấp mã nguồn',
			auditors: 'kiểm toán viên bạn tin cậy',
			appData: 'app data của lệnh'
		},
		contractChecks: 'Kiểm tra hợp đồng',
		at: 'Trạng thái tại một khối, hoặc ngay trước một giao dịch (không bắt buộc; để trống: mới nhất)',
		atPlaceholder: 'latest, một số khối, hoặc một mã băm giao dịch',
		atByMoment:
			'Không dùng cho giao dịch nhập bằng mã băm: thời điểm ghi phía trên báo cáo của giao dịch quyết định trạng thái.',
		rpc: 'RPC của bạn cho mạng của yêu cầu (không bắt buộc)',
		verify: 'Xác minh mã nguồn',
		verifyBrowser: 'bằng cách biên dịch ngay trong trình duyệt này',
		verifyTrust: 'không: tin kết quả xác minh của Sourcify hoặc Blockscout',
		descriptors: 'Tệp mô tả ERC-7730',
		auditors: 'Kiểm toán viên bạn tin cậy (địa chỉ, không bắt buộc; ERC-8176)',
		auditorsHint:
			'Mặc định không tin kiểm toán viên nào. Khi chưa có kiểm toán viên nào, mọi tệp mô tả đều hiển thị ở dạng xem trước.',
		appDataLegend: 'App data của một lệnh CoW (tài liệu đi kèm lệnh)',
		appData: 'Tài liệu app data, nếu trang yêu cầu chữ ký có hiển thị (không bắt buộc)',
		appDataHint:
			'Chỉ dùng nếu keccak256 của nó trùng với appData đã ký trong lệnh. Nếu không, Elume hỏi API của CoW, chỉ gửi mã băm đó, và chỉ dùng câu trả lời nếu nó cho ra đúng mã băm ấy.',
		inspect: 'Kiểm tra',
		clear: 'Xóa'
	},
	inspect: {
		title: 'Kiểm tra một yêu cầu chữ ký',
		metaTitle: 'Kiểm tra một yêu cầu chữ ký · Elume',
		badLink:
			'Không đọc được yêu cầu trong liên kết này: phần sau #r= bị hỏng hoặc bị cắt ngắn. Hãy dán chính yêu cầu vào đây.',
		description:
			'Dán một yêu cầu chữ ký để xem nó làm gì, cho phép người khác làm gì và còn điều gì chưa biết; mỗi nhận định đều ghi rõ căn cứ.'
	},
	privacy: {
		metaTitle: 'Dữ liệu của bạn đi đâu · Elume',
		title: 'Dữ liệu của bạn đi đâu',
		description:
			'Những gì ở lại trong trình duyệt khi bạn kiểm tra một yêu cầu, và mọi dịch vụ mà trang hoặc máy chủ liên hệ, kèm chính xác những gì được gửi.',
		lede: 'Elume không bao giờ kết nối với ví của bạn và không bao giờ cần khóa của bạn. Những gì bạn dán chỉ ở lại trong trang này cho đến khi bạn bấm Kiểm tra; khi đó, những gì nó nêu được gửi đi để đọc dữ liệu chuỗi, các hợp đồng và các danh sách. Ai nhận được gì:',
		summary: (data: string) => [
			'Trước khi Kiểm tra, hệ thống thống kê trang của Elume (tj.appsdata.org): một lượt xem cho mỗi trang bạn mở (địa chỉ trang không kèm phần sau dấu #, tiêu đề, trang dẫn tới, ngôn ngữ, kích thước màn hình), không bao giờ có nội dung bạn dán. Công tắc ở bên dưới.',
			'Khi Kiểm tra, relay của Elume (chính trang này, chuyển tiếp đến Alchemy): các lượt đọc chuỗi cho những địa chỉ liên quan, và toàn bộ giao dịch (from, to, value, dữ liệu lệnh gọi) để mô phỏng; với một mã băm giao dịch thì là mã băm đó.',
			'Khi Kiểm tra, Sourcify và Blockscout: các địa chỉ liên quan (mã nguồn hợp đồng, tên, hồ sơ địa chỉ); GoPlus: tối đa bốn địa chỉ mà báo cáo nêu, khi công tắc của nó đang bật.',
			`Khi Kiểm tra, ${data}: chain ID và địa chỉ token (tên, logo); các danh sách bạn để bật (GitHub, Uniswap) được tải nguyên bản, tối đa mỗi ngày một lần, không kèm gì từ yêu cầu.`,
			'Chỉ khi bạn yêu cầu: Giải thích dễ hiểu (openrouter.ai, qua máy chủ của Elume) và đăng nhập (sub3.dev). Danh sách đầy đủ các máy chủ nằm ở cuối trang này.'
		],
		analytics:
			'Công cụ thống kê (Rybbit, tại `tj.appsdata.org`) chỉ tải trên elume.dev, không bao giờ tải trong `/embed`, và được cấu hình chỉ để đếm lượt xem trang: Elume kiểm tra thiết lập đó trước khi tải, và không tải nếu thiết lập khác đi. Tính năng ghi lại phiên đã được tắt trong thẻ script, và chính sách bảo mật nội dung (CSP) của trang cũng chặn tính năng này. Script lưu một mã khách truy cập ngẫu nhiên trong trình duyệt này (localStorage `rybbit-visitor-id`). Không có gì được tải khi trình duyệt của bạn gửi Global Privacy Control hoặc Do Not Track; ngoài ra, để từ chối trên trình duyệt này, hãy tắt công tắc bên dưới.',
		countViews: 'Tính các lượt xem trang của tôi vào thống kê của Elume (trình duyệt này)',
		countViewsOff: 'Đã tắt: từ giờ trình duyệt này không gửi lượt xem trang nào.',
		staysTitle: 'Những gì ở lại trong trang',
		stays: [
			'Báo cáo được tính ngay trong trình duyệt này. Những gì bạn dán chỉ được giữ trong tab này (vẫn còn khi tải lại trang, mất khi đóng tab).',
			'Liên kết báo cáo (`/inspect#r=…`) chứa yêu cầu ở sau dấu `#`: trình duyệt không bao giờ gửi phần đó lên máy chủ.',
			'Elume không bao giờ cần khóa riêng tư hay cụm từ khôi phục bí mật của bạn, và việc kiểm tra không yêu cầu ví làm gì cả. Đăng nhập (không bắt buộc) chỉ cần bạn ký một thông điệp.',
			'Trình duyệt này lưu múi giờ của bạn trong một cookie (`elume.tz`, chỉ có tên múi giờ, chẳng hạn `Asia/Ho_Chi_Minh`), gửi kèm mỗi lần tải trang để giờ do máy chủ ghi ra theo đúng múi giờ của bạn. Ngôn ngữ bạn chọn được giữ trong localStorage (`elume.lang`), chỉ để trang không gợi ý ngôn ngữ khác nữa.'
		],
		rpcTitle: 'Đọc dữ liệu chuỗi',
		rpc: 'Để đọc dữ liệu chuỗi, trang gửi lệnh gọi (người gửi, người nhận, giá trị, dữ liệu lệnh gọi) đến một node RPC: mặc định là relay của Elume; nếu bạn đặt RPC riêng trong Cài đặt nâng cao, RPC đó được hỏi trước, và nếu nó lỗi thì đến relay của Elume, rồi đến các node công khai.',
		ownRpc: 'Hỏi node RPC của bạn trước',
		listsTitle: 'Danh sách địa chỉ và GoPlus',
		listsLede:
			'Các công tắc này áp dụng cho mọi lần kiểm tra trên trình duyệt này và được lưu trong trình duyệt (localStorage). Mỗi danh sách được tải nguyên vẹn, tối đa một lần mỗi ngày: máy chủ chứa danh sách thấy địa chỉ IP của bạn, nhưng không biết gì về yêu cầu; Elume không tải danh sách đã tắt, và báo cáo không đối chiếu địa chỉ với danh sách đó.',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: 'Danh sách token do Uniswap Labs duy trì: đặt tên cho token (ký hiệu, số chữ số thập phân). Lấy từ tokens.uniswap.org.'
			},
			'safe-deployments': {
				name: 'Safe deployments',
				what: 'Danh sách cho phép do Safe duy trì: địa chỉ các hợp đồng của chính Safe. Lấy từ GitHub.'
			},
			'uniswap-deployments': {
				name: 'Uniswap deployments',
				what: 'Danh sách cho phép do Uniswap Labs duy trì: các hợp đồng của Uniswap trên từng mạng. Lấy từ GitHub, chain ID nằm trong tên tệp.'
			},
			ofac: {
				name: 'Lệnh trừng phạt OFAC',
				what: 'Danh sách chặn do 0xB10C duy trì: các địa chỉ bị trừng phạt, tạo lại hằng đêm từ danh sách của Bộ Tài chính Mỹ. Lấy từ GitHub.'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: 'Danh sách chặn do ScamSniffer duy trì: các địa chỉ bị báo cáo gian lận; tệp không thay đổi từ tháng 2/2024. Lấy từ GitHub.'
			}
		} as Record<string, { name: string; what: string }>,
		goplus: {
			name: 'GoPlus (bảo mật địa chỉ)',
			what: 'Một dịch vụ mã nguồn đóng, trả lời mà không cần khóa API; câu trả lời được hiển thị như tuyên bố của GoPlus. Mặc định bật.',
			sent: 'Khi bật, mỗi địa chỉ Elume tra cứu hồ sơ được gửi đến GoPlus tại api.gopluslabs.io, kèm chain ID: các địa chỉ mà phần tóm tắt của báo cáo nêu tên, và địa chỉ zone của một lệnh Seaport loại hạn chế (restricted), tối đa bốn địa chỉ mỗi lần kiểm tra; không bao giờ gửi tài khoản của chính người ký, và không bao giờ gửi địa chỉ của bên triển khai hợp đồng.'
		},
		tokenList: {
			label: 'Danh sách token của riêng bạn',
			hint: 'Một URL https dẫn đến danh sách theo định dạng Uniswap Token Lists. Trình duyệt tải nó tối đa một lần mỗi ngày; máy chủ chứa danh sách thấy địa chỉ IP của bạn, nhưng không biết gì về yêu cầu.',
			invalid: 'Chưa lưu: URL phải bắt đầu bằng https:// và có tên máy chủ.',
			save: 'Lưu',
			remove: 'Gỡ bỏ'
		},
		profiles:
			'Hồ sơ địa chỉ không có công tắc: mỗi địa chỉ Elume tra cứu hồ sơ được gửi đến máy chủ Blockscout của mạng, và mỗi hợp đồng Elume tra cứu hồ sơ được gửi đến Sourcify (xem bảng bên dưới).',
		saved: 'Đã lưu. Áp dụng từ lần kiểm tra tiếp theo.',
		hostsTitle: 'Mọi dịch vụ mà trang hoặc một lần kiểm tra có thể liên hệ',
		hosts:
			'Đây cũng là danh sách máy chủ công bố tại `/api/v1/config`: chỉ khai báo một lần trong mã nguồn, và được kiểm thử đối chiếu với các máy chủ mà lõi phân tích thực sự liên hệ.',
		cols: {
			host: 'Máy chủ',
			use: 'Dùng để làm gì',
			sends: 'Gửi những gì',
			when: 'Khi nào, và từ đâu'
		},
		side: {
			browser: 'trình duyệt của bạn',
			server: 'máy chủ của Elume',
			both: 'trình duyệt của bạn hoặc máy chủ của Elume'
		} as Record<string, string>,
		aiTitle: '“Giải thích dễ hiểu”',
		ai: (provider: string, writer: string, verifier: string) =>
			`“Giải thích dễ hiểu” gửi báo cáo, trong đó có địa chỉ của bạn và dữ liệu lệnh gọi, đến máy chủ của Elume; máy chủ chuyển báo cáo qua ${provider} đến mô hình viết phần giải thích (${writer}) và mô hình kiểm tra phần giải thích đó (${verifier}).`,
		aiOff: 'Máy chủ này không cung cấp phần giải thích của AI.',
		aiUnknown:
			'Không lấy được thiết lập của máy chủ, nên trang này không thể cho biết “Giải thích dễ hiểu” dùng những mô hình nào.',
		aiCache:
			'Các câu giải thích đã qua kiểm tra được lưu đệm trên máy chủ tối đa 7 ngày, theo khóa là mã băm của bằng chứng, không gắn với danh tính tài khoản nào.',
		csp: 'Chính sách bảo mật nội dung của trang không giới hạn kết nối đến các máy chủ này: phần này nói trang làm gì, không nói trang bị ngăn làm gì.'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: 'Cấp quyền token không giới hạn',
				blurb:
					'Giao dịch cấp quyền USDC (approve) được ký trong vụ chiếm quyền giao diện Curve (tháng 8/2022), mô phỏng trên trạng thái hiện tại của chuỗi.'
			},
			'permit2-approve': {
				title: 'Cấp quyền qua Permit2 cho một địa chỉ chưa biết',
				blurb:
					'Permit2.approve cho USDC: số lượng lớn nhất có thể, không bao giờ hết hạn, cho một địa chỉ thử nghiệm.'
			},
			'uniswapx-order': {
				title: 'Lệnh UniswapX',
				blurb: 'Một lệnh Dutch V2 thật, ký qua Permit2 và đã được khớp trên mainnet.'
			},
			'cow-hooks': {
				title: 'Lệnh CoW có hook',
				blurb:
					'Một lệnh CoW Protocol thật, có app data nêu tên các hook; tài liệu được tải về theo mã băm của nó.'
			},
			eip7702: {
				title: 'Ủy quyền tài khoản EIP-7702',
				blurb:
					'Một tài khoản chuyển sang chạy mã của một hợp đồng 29 byte, mô phỏng tại đúng vị trí của giao dịch.'
			},
			userop: {
				title: 'UserOperation ERC-4337',
				blurb:
					'Một tài khoản thông minh gửi USDC, kèm một chữ ký mà chính tài khoản đó không chấp nhận.'
			},
			'safe-multisend': {
				title: 'Giao dịch Safe',
				blurb:
					'Một loạt lệnh gọi Safe{Wallet} thật (MultiSend), đúng như một chủ sở hữu ký, dựng lại từ lần thực thi trên mainnet.'
			},
			'personal-sign': {
				title: 'Đăng nhập bằng Ethereum',
				blurb: 'Một thông điệp đăng nhập personal_sign (định dạng EIP-4361).'
			}
		}
	},
	landing: {
		metaTitle: 'Elume · Hiểu rõ điều bạn ký',
		description:
			'Elume giải thích yêu cầu chữ ký trên Ethereum bằng những nhận định ghi rõ căn cứ: bạn ký gì, nó cho phép người khác làm gì, và còn điều gì chưa biết. Elume không cho bạn biết có nên ký hay không.',
		title: 'Hiểu rõ điều bạn ký.'
	},
	ai: {
		auto: 'Tự động giải thích',
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? 'Đã tự động giải thích' : 'Phần giải thích của AI đã tự chạy'}${billed && n ? `; chỉ dùng ${pts(n)} khi có phần giải thích` : ''}`,
		askEachTime: 'Hỏi mỗi lần',
		dismiss: 'Tiếp tục tự động giải thích (ẩn ghi chú này)',
		no: 'Không',
		gate: {
			line: (n: number | null) =>
				n
					? `Cần đăng nhập để dùng giải thích của AI · ${pts(n)} mỗi yêu cầu`
					: 'Cần đăng nhập để dùng giải thích của AI',
			go: 'Đăng nhập và giải thích',
			details: 'Chi tiết',
			points: [
				'Bạn dùng ví ký một thông điệp đăng nhập trên sub3.dev; việc này miễn phí',
				'Báo cáo này (có địa chỉ của bạn) được gửi đến Elume và các mô hình AI',
				'Mọi thứ khác trong trình duyệt đều miễn phí, không cần đăng nhập'
			],
			privacy: 'Dữ liệu của bạn đi đâu'
		},
		costTag: (n: number) => pts(n),
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) =>
			`Nội dung được gửi: báo cáo này, trong đó có địa chỉ của bạn và dữ liệu lệnh gọi (không bao giờ có khóa của bạn). Báo cáo đến máy chủ của Elume, rồi máy chủ chuyển nó ${ai?.provider ? `qua ${ai.provider} ` : ''}đến ${ai?.writer ? `mô hình viết phần giải thích (${ai.writer})` : 'mô hình viết phần giải thích'} và ${ai?.verifier ? `mô hình kiểm tra phần giải thích (${ai.verifier})` : 'mô hình kiểm tra phần giải thích'}.`,
		sendGo: 'Gửi và giải thích',
		signin: {
			what: 'Đăng nhập qua sub3.dev, dịch vụ đăng nhập và thanh toán mà Elume dùng: ví sẽ hiện một thông điệp đăng nhập để bạn ký (bạn có thể dán yêu cầu này vào đây để kiểm tra trước). Đăng nhập miễn phí.',
			window:
				'Nút này mở một cửa sổ mới trên sub3.dev. Đăng nhập xong, bạn quay lại đây và phần giải thích bắt đầu.',
			cost: (n: number) =>
				`Mỗi phần giải thích của AI cho một yêu cầu dùng ${pts(n)} (điểm có được từ gói đăng ký); không có phần giải thích thì không dùng điểm nào.`,
			free: 'Kiểm tra ngay trong trình duyệt thì miễn phí và không cần đăng nhập.',
			go: 'Đăng nhập bằng sub3 và giải thích',
			back: 'Đã đăng nhập bằng sub3: đang giải thích.'
		},
		cancel: 'Hủy',
		waiting: 'Đang chờ báo cáo hoàn tất…',
		noPoints:
			'Đã hết điểm. Bạn có thể mua thêm một gói điểm, hoặc chờ chu kỳ tiếp theo của gói đăng ký.',
		noPlan: (frozen: number) =>
			`Chưa có gói đăng ký nào đang hoạt động: điểm chỉ dùng được khi có gói, nên hãy đăng ký gói trước.${frozen > 0 ? ` Khi đó, ${pts(frozen)} của bạn sẽ dùng được trở lại.` : ''}`,
		subscribe: (price: string) => `Đăng ký · ${price} mỗi tháng`,
		buy: (price: string) => `Mua gói điểm · ${price}`,
		yourAccount: 'Tài khoản của bạn',
		tooMany: (seconds?: number) =>
			seconds
				? `Quá nhiều yêu cầu. Hãy thử lại sau ${p.number(seconds)} giây.`
				: 'Quá nhiều yêu cầu. Hãy thử lại sau giây lát.',
		notConfigured: 'Máy chủ này hiện chưa có phần giải thích của AI.',
		noAnswer: 'Máy chủ của Elume không trả lời. Hãy kiểm tra kết nối.',
		retry: 'Thử lại',
		ownWording: 'nguyên văn của báo cáo',
		recorded: 'Phần giải thích của AI này được lưu cùng trường hợp',
		cost: (n: number) =>
			`Mỗi lần giải thích một yêu cầu dùng ${pts(n)}; không có phần giải thích thì không dùng điểm nào. Xem lại cùng yêu cầu đó trong vòng một ngày sẽ hiện kết quả lần trước và không dùng điểm.`,
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? 'Yêu cầu này đã được tính trong 24 giờ qua: không dùng điểm nào.'
				: c.kind === 'plan' || c.kind === 'pack'
					? `Đã dùng ${pts(c.points)}${c.kind === 'plan' ? ' của gói đăng ký' : ' từ gói điểm'}${typeof c.left === 'number' ? `; còn ${pts(c.left)}` : ''}.`
					: ''
	},
	sandbox: {
		badge: 'Sandbox — tiền thử nghiệm',
		hint: 'Thanh toán chạy trên sandbox của sub3: USDC thử nghiệm trên Arc Testnet'
	},
	account: {
		metaTitle: 'Tài khoản · Elume',
		title: 'Tài khoản',
		lede: 'Kiểm tra trong trình duyệt thì miễn phí và không cần tài khoản: dán yêu cầu, báo cáo đầy đủ, mô phỏng, bằng chứng, liên kết trực tiếp và bản nhúng. Tài khoản chỉ cần cho phần giải thích của AI và HTTP API.',
		yours: 'Tài khoản của bạn',
		unavailableTitle: 'Không có trên máy chủ này',
		unavailable:
			'Máy chủ này chưa cấu hình tài khoản. Bạn vẫn kiểm tra được mà không cần tài khoản:',
		inspectLink: 'kiểm tra một yêu cầu',
		offTitle: 'Máy chủ này tắt tính năng thanh toán',
		off: 'Đây là bản cài đặt để phát triển cục bộ: API và phần giải thích đều mở, dùng một danh tính phát triển cố định.',
		signInTitle: 'Đăng nhập',
		signInText:
			'sub3 là dịch vụ đăng nhập và thanh toán mà Elume dùng. Đăng nhập ở đó cũng là một lần ký: ví sẽ hiện một thông điệp đăng nhập, và bạn có thể dán nó vào đây để kiểm tra trước. Không có giao dịch, không tốn phí, và Elume không bao giờ thấy khóa riêng tư của bạn. Phiên đăng nhập được giữ trong trình duyệt này tối đa bảy ngày.',
		signIn: 'Đăng nhập bằng sub3',
		freeNote:
			'Kiểm tra ngay trong trình duyệt thì miễn phí và không cần đăng nhập; phần giải thích của AI và việc kiểm tra qua API thì dùng điểm.',
		signedIn: 'Đã đăng nhập',
		confirming: 'Đang xác nhận địa chỉ với máy chủ…',
		validUntil: (when: number) => `Phiên còn hiệu lực đến ${d.time(when)}.`,
		refresh: 'Làm mới',
		signOut: 'Đăng xuất',
		plan: 'Gói đăng ký và điểm',
		activeUntil: (end: number) => `hoạt động đến ${d.day(end)}`,
		ended: (end: number) => `đã kết thúc ngày ${d.day(end)}`,
		noPlan: 'Chưa có gói đăng ký.',
		balance: (n: number) => `Còn ${pts(n)}`,
		planPart: (n: number, end: number | null) =>
			`Trong đó, ${pts(n)} là điểm của gói đăng ký trong chu kỳ này${end ? `, dùng được đến ${d.day(end)}` : ', dùng được đến khi chu kỳ kết thúc'}.`,
		frozen: (n: number) => `Thêm ${pts(n)} nữa sẽ dùng được khi có gói đăng ký.`,
		rule: (n: number) =>
			`Kiểm tra trong trình duyệt không dùng điểm. Mỗi lần AI giải thích một yêu cầu dùng ${pts(n)}, và kiểm tra một yêu cầu qua API cũng vậy. Xem lại cùng yêu cầu đó trong vòng một ngày sẽ cho bạn kết quả lần trước và không dùng điểm; tính lại từ đầu dùng thêm ${pts(n)}. Nếu thất bại thì không dùng điểm nào.`,
		autoExplain: (n: number) => `Tự động dùng AI giải thích khi mở báo cáo (${pts(n)} mỗi yêu cầu)`,
		pending: 'Một khoản thanh toán vẫn đang chờ xác nhận.',
		buyTitle: 'Gói đăng ký và gói điểm',
		buyText: (sandbox: boolean) =>
			`Thanh toán bằng USDC qua trang thanh toán của sub3${sandbox ? ', trên mạng thử nghiệm với USDC thử nghiệm' : ''}. Elume cộng điểm khi khoản thanh toán đã được xác nhận trên chuỗi.`,
		planEyebrow: 'Gói đăng ký',
		planPoints: (n: number) => `${pts(n)} mỗi chu kỳ`,
		packEyebrow: 'Gói điểm',
		perMonth: 'mỗi tháng',
		packTitle: (n: string) => (/^\d+$/.test(n) ? pts(Number(n)) : `${n} điểm`),
		packNeedsPlan: 'Gói điểm dùng để nạp thêm điểm cho gói đăng ký: hãy đăng ký gói trước.',
		renew: 'Gia hạn',
		subscribe: 'Đăng ký',
		buy: 'Mua',
		freeTitle: 'Miễn phí, không cần tài khoản',
		free: [
			'Báo cáo đầy đủ cho bất kỳ yêu cầu nào: phân loại, hợp đồng và mã nguồn, đối số, tệp mô tả ERC-7730, dữ liệu đọc từ chuỗi, mô phỏng, mọi điều chưa biết.',
			'Liên kết trực tiếp tới báo cáo (`/inspect#r=…`), và báo cáo nhúng được (`/embed`) cho ví và dapp.',
			'Báo cáo được tính trong trình duyệt của bạn, đọc dữ liệu chuỗi qua một node RPC. Xem tài liệu để biết về API.'
		],
		docsLink: 'tài liệu cho nhà phát triển',
		apiError: {
			invalid_request: 'Máy chủ không chấp nhận yêu cầu.',
			sign_in: 'Hãy đăng nhập lại.',
			payment_required: 'Việc này cần điểm.',
			not_found: 'Không có trên máy chủ này.',
			too_large: 'Báo cáo quá lớn để gửi.',
			rate_limited: 'Quá nhiều yêu cầu. Hãy thử lại sau giây lát.',
			not_configured: 'Không có trên máy chủ này.',
			upstream: 'Một dịch vụ mà máy chủ cần đến không trả lời. Hãy thử lại sau giây lát.',
			network: 'Máy chủ không trả lời.',
			other: (status: number) => `Máy chủ trả về lỗi (HTTP ${status}).`,
			saidBy: { server: 'nguyên văn của máy chủ', browser: 'nguyên văn của trình duyệt' }
		},
		notice: {
			expired: 'Phiên đăng nhập đã hết hạn hoặc không còn hợp lệ. Hãy đăng nhập lại.',
			explainExpired: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để giải thích.',
			invalid: 'Phiên đăng nhập không hợp lệ. Hãy đăng nhập lại.',
			mismatch: 'Không xác nhận được việc đăng nhập cho địa chỉ này. Hãy đăng nhập lại.',
			notConfigured: 'Máy chủ này chưa cấu hình đăng nhập.',
			wrongSite: 'Liên kết đó không dẫn đến trang sub3 của máy chủ này.',
			confirmed: 'Đã xác nhận thanh toán.',
			confirming: 'Đã nhận thanh toán, đang chờ xác nhận…',
			stillConfirming:
				'Vẫn đang xác nhận. Hãy làm mới sau một phút: khoản thanh toán sẽ hiện ở đây khi đã được xác nhận.',
			closed: 'Cửa sổ sub3 đã đóng trước khi hoàn tất.',
			cancelled: 'Đã hủy.',
			ignored: 'Đã bỏ qua một kết quả đăng nhập hoặc thanh toán mà trang này không yêu cầu.',
			sub3: 'sub3 đã dừng trước khi hoàn tất.',
			sub3By: 'nguyên văn của sub3',
			audience: (origin: string, audience: string) =>
				`Địa chỉ này (${origin}) không phải nơi trang này đăng nhập; hãy mở trang từ ${audience} để đăng nhập`
		}
	},
	embed: {
		metaTitle: 'Báo cáo Elume',
		open: 'Mở trong Elume',
		waiting: 'Đang chờ một yêu cầu.',
		waitingHint:
			"Truyền yêu cầu qua phần fragment của URL (`#r=…`) hoặc bằng `postMessage({ type: 'elume:inspect', request })`.",
		foot: 'Giải thích điều bạn ký. Cho thấy nó làm gì.'
	},
	docs: {
		metaTitle: 'Nhà phát triển · Elume',
		description:
			'Elume dành cho agent và nhà phát triển ứng dụng: HTTP API, gói điểm x402, báo cáo nhúng, liên kết trực tiếp và mô hình bằng chứng.',
		eyebrow: 'Dành cho agent và nhà phát triển ứng dụng',
		title: 'Nhà phát triển',
		lede: 'Một lõi phân tích, hai cách dùng: báo cáo miễn phí trong trình duyệt (cả dạng nhúng và liên kết trực tiếp), và HTTP API cho agent và backend. Agent có thể đọc mọi nội dung bên dưới trong một lần tải tại `/llms.txt`, và schema cho máy đọc tại `/api/v1/openapi.json`.',
		shortcut: 'Trên trang Kiểm tra, nhấn ⌘/Ctrl + Enter để kiểm tra.',
		server: 'Máy chủ này',
		billing: 'thanh toán',
		billingMode: {
			live: 'đang chạy thật',
			sandbox: 'sandbox',
			off: 'tắt',
			unconfigured: 'chưa thiết lập'
		},
		colon: ': ',
		sentenceGap: ' ',
		aiAvailable: 'Giải thích của AI',
		available: 'có',
		notConfigured: 'chưa cấu hình',
		prices: (n: number) => `giá: ${pts(n)} mỗi yêu cầu`,
		notAvailable: 'API trả phí không có ở đây: ',
		onPage: 'Trên trang này',
		toc: {
			evidence: 'Mô hình bằng chứng',
			deepLink: 'Liên kết trực tiếp',
			capture: 'Ghi lại một yêu cầu (nhà phát triển)',
			embed: 'Nhúng báo cáo',
			api: 'HTTP API',
			x402: 'Thanh toán với tư cách agent (x402)',
			errors: 'Lỗi'
		},
		evidenceText:
			'Một báo cáo là tập hợp các nhận định: dữ kiện (một nhãn và một giá trị) và phát hiện (một tiêu đề và phần chi tiết), xếp vào các nhóm dữ kiện, tác động, rủi ro có thể có, suy luận, điều chưa biết. Mỗi nhận định đều mang một `basis`: căn cứ để biết điều đó. Không trường nào đưa ra phán quyết yêu cầu có an toàn hay không; đừng tự suy ra phán quyết đó.',
		evidencePoints: [
			'Từ mạnh nhất đến yếu nhất: Verified, Rpc, Claim, Simulated, Inference, Inconclusive. Một nhận định dựa trên nhiều căn cứ chỉ mạnh bằng căn cứ yếu nhất trong số đó.',
			'Phần còn đang chạy là pending; phần pending, bị bỏ qua hoặc chưa kiểm tra là chưa xác định, không bao giờ là “không có”.',
			'Mỗi báo cáo còn mang một `gist`: danh sách ngắn do chính lõi phân tích lập về những gì yêu cầu làm và cho phép, mỗi mục nhắc lại một nhận định của báo cáo, kèm căn cứ của nhận định đó.',
			'Và một `brief`: phần Hiểu đơn giản ở dạng dữ liệu, mỗi dòng là một id với các slot gắn vai trò và các điều kiện. Hãy hiển thị mọi điều kiện của một dòng, hoặc đừng hiển thị dòng đó. Slot và điều kiện của từng id: `/api/v1/brief-table.json`.',
			'Phần giải thích của AI là một cách nói lại: mỗi câu dẫn id bằng chứng (`E1`, `E2`, …, từ `evidence`), mang căn cứ yếu nhất trong số đó, và bị loại nếu không dẫn gì hoặc đưa ra phán quyết.'
		],
		deepLinkText:
			'Liên kết trực tiếp tới một báo cáo: `/inspect#r=<base64url JSON>`, với `{ request, chain?, at?, appData? }`. Bản thân fragment không bao giờ được gửi lên máy chủ; trình duyệt của người xem tự tính báo cáo, và để đọc dữ liệu chuỗi, trình duyệt gửi lệnh gọi và các địa chỉ đến một node RPC (mặc định là relay của Elume) và đến các sổ đăng ký công khai. Bắt đầu đường dẫn bằng tiền tố của một ngôn ngữ để chọn ngôn ngữ đó (`/zh-hans/inspect#r=…` cho tiếng Trung giản thể). Nút “Sao chép liên kết” trên báo cáo tạo ra một liên kết như vậy.',
		deepLinkCode: 'Tạo liên kết trực tiếp',
		captureText:
			'Dành cho nhà phát triển đang thử trang web của chính mình trên máy của mình, với một ví không sao chép được yêu cầu: trong console dành cho nhà phát triển của trang đó, trước khi bấm nút trên trang, hãy chạy dòng bên dưới. Từ đó, mỗi yêu cầu mà trang web gửi tới ví sẽ được ghi vào log dưới dạng JSON; hãy dán dòng có eth_sendTransaction, wallet_sendCalls, eth_signTypedData_v4 hoặc personal_sign vào Elume. Chỉ làm việc này trên trang web bạn kiểm soát, và đừng bao giờ chạy mã người khác gửi cho bạn.',
		captureCode: 'Ghi lại những gì trang yêu cầu ví',
		captureCaveats: [
			'Đây là những gì trang web gửi, chưa chắc là những gì ví sẽ ký: ví có thể đổi nonce và gas.',
			'Nếu log không có gì: trang web đang dùng một đối tượng provider khác (EIP-6963).',
			'Thẻ Network không hiển thị các yêu cầu gửi tới ví (chúng đi qua kênh nhắn tin bên trong trang): eth_estimateGas hay eth_call ở đó chỉ là ước tính riêng của trang web.'
		],
		embedText:
			'`/embed` là báo cáo không kèm phần còn lại của trang, để đặt trong iframe của ví hoặc dapp. Nó tính báo cáo trong trình duyệt của người dùng cuối (đọc dữ liệu chuỗi qua một node RPC, mặc định là relay của Elume) và miễn phí. Truyền yêu cầu qua fragment (như trên, `/embed#r=…`) hoặc bằng postMessage:',
		embedCode: 'Nhúng và trao đổi với báo cáo',
		embedTable: {
			message: 'Thông điệp',
			direction: 'Chiều',
			body: 'Nội dung',
			toFrame: 'gửi vào frame',
			fromFrame: 'từ frame gửi ra',
			inspect:
				'`request` (đối tượng hoặc văn bản nguyên văn), `chain?`, `at?`, `appData?`, `lang?`',
			ready: 'frame đang lắng nghe',
			report: '`report`: kết quả của lõi phân tích ở dạng JSON thuần, khi mọi phần đã xong',
			resize: '`height` tính bằng pixel CSS'
		},
		embedNote:
			'Chỉ đọc thông điệp từ cửa sổ nhúng; thông điệp đầu tiên cố định origin của cửa sổ đó, và `elume:report` cùng `elume:resize` chỉ được gửi tới origin đó. Yêu cầu chỉ truyền qua fragment thì được hiển thị, nhưng không có báo cáo nào được gửi đi. Thêm `?theme=light` hoặc `?theme=dark` để cố định giao diện, `?lang=zh` để chọn ngôn ngữ.',
		apiText:
			'JSON vào và ra, CORS mở, số nguyên lớn ở dạng chuỗi thập phân. Máy chủ chạy cùng lõi phân tích với trình duyệt, với hai khác biệt được nêu trong `meta`: nó chạy trên máy chủ (`ranOn`), và không bao giờ biên dịch mã nguồn hợp đồng: việc xác minh là của kênh cung cấp mã nguồn (`sources: "trusted-channel"`).',
		configNoteStrong: 'Tùy theo cấu hình máy chủ.',
		configNote:
			'Các endpoint trả phí cần cấu hình thanh toán sub3 (live hoặc sandbox); nếu không, chúng trả về `503 not_configured`. Khi tắt thanh toán (chỉ dùng khi phát triển cục bộ), chúng mở tự do. Phần giải thích còn cần cấu hình một mô hình ngôn ngữ (`ai` trong `/api/v1/config`).',
		endpoints: {
			endpoint: 'Endpoint',
			auth: 'Xác thực',
			what: 'Chức năng',
			public: 'công khai',
			bearerOrX402: 'Bearer (gói điểm x402)',
			bearer: 'Bearer',
			config: 'Chế độ thanh toán, trang và sản phẩm sub3, AI có sẵn hay không, giá.',
			inspect:
				'Báo cáo cho một yêu cầu; với `explain: true`, kèm cả phần giải thích, cùng mức giá.',
			explain:
				'Phần giải thích cho một báo cáo (từ trình duyệt hoặc từ inspect). Bằng chứng được tính lại trên máy chủ.',
			account: 'Gói đăng ký, điểm và liên kết mua.',
			openapi: 'Schema.'
		},
		inspectTitle: 'Kiểm tra (inspect)',
		inspectText:
			'Các trường không bắt buộc: `chain` (nếu yêu cầu không nêu mạng), `at` (`"latest"`, một số khối, hoặc một mã băm giao dịch: trạng thái ngay trước giao dịch đó), `rpc` (chỉ https), `appData` (tài liệu của một lệnh CoW, đúng từng byte), `auditors` (địa chỉ kiểm toán viên ERC-8176), `explain`, `locale`.',
		request: 'Yêu cầu',
		deadline:
			'Khi thời hạn cắt ngang lần chạy, API vẫn trả về 200, với `meta.complete: false` và các phần chưa xong trong `meta.pending`: những phần đó là chưa xác định, không phải không có.',
		explainTitle: 'Giải thích (explain)',
		signInTitle: 'Đăng nhập',
		signInText:
			'Danh tính là một token phiên sub3 (một JWT EdDSA có audience là origin này), gửi dưới dạng `Authorization: Bearer`. Người dùng lấy token từ trang đăng nhập của sub3 (trang tài khoản làm việc này); agent chỉ có khóa ví thì làm theo cách đăng nhập không giao diện trong `/llms.txt`.',
		x402Cost: (n: number) =>
			`Chi phí: ${pts(n)} mỗi yêu cầu (inspect, có hoặc không có \`explain\`; hoặc explain). Điểm của gói đăng ký được dùng trước, sau đó đến gói điểm; gói điểm nạp thêm cho gói đăng ký và chỉ dùng được khi gói đăng ký còn hoạt động. Không dùng điểm cho lần chạy thất bại hoặc không cho ra gì. Cùng yêu cầu gửi lại trong vòng một ngày sẽ trả về kết quả đã lưu lần trước (\`meta.stored\`) và không dùng điểm; để tính lại, gửi \`fresh: true\`, tốn thêm ${pts(n)}.`,
		x402Steps: [
			'Gọi API. Khi hết điểm, API trả về `402 payment_required`: kèm `reason: "no_points"` cùng các liên kết `purchase` (tài nguyên x402 của sub3 cho gói điểm) và một trang `checkout`; hoặc, khi chưa có gói đăng ký đang hoạt động, `reason: "no_plan"` cùng trang `subscribe` của gói, dành cho người dùng.',
			'Nếu `pending` > 0, một khoản thanh toán vẫn đang chờ xác nhận: hãy chờ rồi thử lại; đừng thanh toán lần nữa.',
			'Nếu không, GET một `purchase[].url` bằng client x402 (scheme `exact`). sub3 xử lý thanh toán và trả về đơn hàng.',
			'Lặp lại đúng yêu cầu đó (một `Idempotency-Key` giữ cho nó chỉ bị tính phí một lần). Elume đọc đơn hàng từ sub3 và cộng điểm đúng một lần.'
		],
		x402More: 'Các bước chính xác, header và quy tắc thử lại có trong `/llms.txt`.',
		errorsShape: '`{ "error": "<cho người đọc>", "code": "<cho chương trình>" }`',
		errorCols: { status: 'Trạng thái', code: 'Mã', meaning: 'Ý nghĩa' },
		errors: {
			invalid_request: 'Nội dung gửi lên không phải yêu cầu mà API này đọc được.',
			sign_in: 'Token bị thiếu, đã hết hạn, hoặc thuộc về một origin khác.',
			payment_required:
				'Không có điểm để dùng: đã hết (`no_points`), hoặc chưa có gói đăng ký đang hoạt động (`no_plan`); phản hồi có kèm thứ cần mua.',
			too_large: 'Nội dung gửi lên quá lớn.',
			conflict: 'Cùng yêu cầu này đang chạy cho tài khoản; hãy thử lại khi yêu cầu đó xong.',
			rate_limited:
				'Quá nhiều yêu cầu từ tài khoản hoặc địa chỉ này trong thời gian ngắn (inspect và explain như nhau); hãy chờ đúng số giây mà `Retry-After` ghi.',
			unfaithful:
				'Không phần giải thích nào vượt qua bước đối chiếu với bằng chứng. Không trừ điểm.',
			not_configured:
				'Chưa thiết lập ở đây, hoặc sub3 / mô hình không trả lời: chưa rõ, không bao giờ có nghĩa là “chưa thanh toán”.'
		}
	},
	error: {
		notFoundTitle: 'Không tìm thấy trang',
		notFound: 'Không có trang nào ở địa chỉ này.',
		noCase: 'Không có trường hợp nào ở địa chỉ này.',
		failedTitle: 'Không hiển thị được trang này',
		failed: 'Đã xảy ra lỗi khi hiển thị trang. Hãy thử tải lại trang.',
		status: (code: number) => `Lỗi ${code}`,
		metaTitle: (title: string) => `${title} · Elume`,
		inspect: 'Kiểm tra một yêu cầu',
		cases: 'Xem các trường hợp'
	}
};
