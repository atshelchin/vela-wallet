/** AirKeys 面板的文字，繁體中文（香港）（結構見 en.ts）。 */
import type { AirKeysStrings } from './en.ts';

export const airkeysZhHk = {
	title: '一項 AirKeys 簽署請求',
	digits: {
		label: '與手機核對',
		compare: '手機會顯示它要簽署的內容的頭幾位。兩者必須相同。',
		how: '由 Elume 在這裡根據請求計算'
	},
	what: {
		safeTx: '一筆 Safe 交易',
		typed: (type: string) => `類型化數據：${type}`,
		message: '一則訊息（personal_sign）',
		messageHex: '一則訊息，以字節表示（不是可列印的文字）',
		safe: 'Safe',
		contract: '驗證合約',
		chain: '鏈',
		chainHow: '根據簽署的 chainId 命名',
		safeTxHash: '這個摘要就是這筆交易的 safeTxHash。',
		safeTxHashHow:
			'Safe 本身對交易計算的哈希；前提是該合約是 Safe（v1.3.0 或更新版本），這裡沒有核實'
	},
	signer: {
		label: (index: number) => `用 AirKeys 帳戶 #${index} 簽署`,
		eoa: '普通帳戶（EOA）',
		how: '這是請求寫明的；只有這確實是手機上這個編號的帳戶時，手機才會簽署'
	},
	proves: {
		title: '數字相同能說明什麼',
		yes: '手機要簽署的，就是 Elume 在這裡讀到的數據。',
		no: 'Elume 看不到手機，無法知道手機拍下的是否同一個碼。八位數字只是簡短的核對：有心人可以造出開頭相同的其他數據。',
		not: '這些數字不說明數據會做什麼。以下的報告會解釋。'
	},
	details: {
		title: '摘要，以及 Elume 解釋的內容',
		digest: '完整摘要',
		typedHow: 'EIP-712：keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191：keccak256("\\x19Ethereum Signed Message:\\n" ‖ 長度 ‖ 訊息)',
		copy: '複製摘要',
		id: '請求 id',
		checks: (method: string) =>
			`Elume 在下面把它當作這個帳戶的 ${method} 請求來解釋。用這項請求倒過來重建，摘要相同。`,
		checksHow: '用交給引擎的請求重新計算的摘要',
		checksFailed: '用 Elume 將交給引擎的請求倒過來重建，摘要不同，所以 Elume 不解釋它。',
		threshold:
			'一位擁有人的簽署不會令它執行。要待足夠多的擁有人（Safe 的門檻）簽署後，Safe 才會執行它。以下的報告會盡量從鏈上讀取擁有人、門檻和 nonce。',
		request: '交給引擎的請求',
		below: '以下是 Elume 對這項請求的一般報告，每項陳述都附有自己的標籤。'
	},
	stopped: {
		head: '這是一項 AirKeys 請求，但它無效。手機會拒絕它。',
		reason: '原因',
		rule: '由 Elume 在這裡按 AirKeys 協議的規則檢查。不會簽署任何東西，所以沒有數字可核對。',
		why: {
			too_large: '請求超過 1 MiB。',
			not_json: '請求不是一個 UTF-8 的 JSON 物件。',
			member_twice: '同一個物件內有兩個同名成員。',
			bad_number: 'JSON 數字不是 2^53 − 1 以內的整數（更大的數字請寫成字串）。',
			lone_surrogate: '文字中有一個單獨的代理項轉義，它不是一個字元。',
			null_field: '有欄位是 null。',
			version: '只讀取協議第 1 版（"airkeys": 1）。',
			type: 'Elume 只讀取 AirKeys 的 "evm-sign" 請求。',
			unknown_field: '協議沒有定義的欄位。',
			missing_field: '缺少協議要求的欄位。',
			bad_id: 'id 必須是 1 至 64 個字母、數字、"_" 或 "-"。',
			bad_from: '"from" 必須是包含 "index" 和 "address" 的物件。',
			bad_index: '帳戶編號必須是 0 至 2147483647 之間的整數。',
			bad_address: '地址不是 0x 加 40 位十六進制數字。',
			bad_checksum: '地址字母的大小寫與它的 EIP-55 校驗碼不符。',
			both_payloads: '同時有 "typedData" 和 "message"：一項請求只能有其中一個。',
			no_payload: '既沒有 "typedData" 亦沒有 "message"：沒有要簽署的內容。',
			bad_message: '訊息必須是 0x 加小寫十六進制，每個字節兩位，至少一個字節。',
			bad_typed_data: '這份類型化數據無法按 eth_signTypedData_v4 的方式計算哈希。'
		} as Record<string, string>
	},
	privacy:
		'讀取這項請求、計算它的摘要，都在這個頁面中完成：請求不會傳送到 Elume 的伺服器。解釋它會做什麼時，與任何請求一樣要讀取鏈上數據。',
	privacyLink: '會傳送什麼、傳送給誰'
} satisfies AirKeysStrings;
