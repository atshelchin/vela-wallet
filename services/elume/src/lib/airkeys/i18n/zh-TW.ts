/** AirKeys 面板的文字，繁體中文（台灣）（結構見 en.ts）。 */
import type { AirKeysStrings } from './en.ts';

export const airkeysZhTw = {
	title: '一筆 AirKeys 簽署請求',
	digits: {
		label: '與手機核對',
		compare: '手機會顯示它要簽署的內容的前幾位。兩者必須相同。',
		how: '由 Elume 在這裡依請求算出'
	},
	what: {
		safeTx: '一筆 Safe 交易',
		typed: (type: string) => `型別化資料：${type}`,
		message: '一則訊息（personal_sign）',
		messageHex: '一則訊息，以位元組表示（不是可列印的文字）',
		safe: 'Safe',
		contract: '驗證合約',
		chain: '鏈',
		chainHow: '依簽署的 chainId 命名',
		safeTxHash: '這個摘要就是這筆交易的 safeTxHash。',
		safeTxHashHow:
			'Safe 自己對交易計算的雜湊；前提是該合約是 Safe（v1.3.0 或更新版本），這裡沒有核對'
	},
	signer: {
		label: (index: number) => `用 AirKeys 帳戶 #${index} 簽署`,
		eoa: '一般帳戶（EOA）',
		how: '這是請求寫的；只有這確實是手機上這個編號的帳戶時，手機才會簽署'
	},
	proves: {
		title: '數字相同能說明什麼',
		yes: '手機要簽署的，就是 Elume 在這裡讀到的資料。',
		no: 'Elume 看不到手機，無法知道手機拍的是不是同一個碼。八位數字只是簡短的核對：有心人可以造出開頭相同的其他資料。',
		not: '這些數字不說明資料會做什麼。下面的報告會解釋。'
	},
	details: {
		title: '摘要，以及 Elume 解釋的內容',
		digest: '完整摘要',
		typedHow: 'EIP-712：keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191：keccak256("\\x19Ethereum Signed Message:\\n" ‖ 長度 ‖ 訊息)',
		copy: '複製摘要',
		id: '請求 id',
		checks: (method: string) =>
			`Elume 在下面把它當作這個帳戶的 ${method} 請求來解釋。用這筆請求反過來重建，摘要相同。`,
		checksHow: '用交給引擎的請求重新算出的摘要',
		checksFailed: '用 Elume 要交給引擎的請求反過來重建，摘要不同，所以 Elume 不解釋它。',
		threshold:
			'一位擁有者的簽章不會讓它執行。要等足夠多的擁有者（Safe 的門檻）簽署後，Safe 才會執行它。下面的報告會盡量從鏈上讀出擁有者、門檻和 nonce。',
		request: '交給引擎的請求',
		below: '下面是 Elume 對這筆請求的一般報告，每條陳述都帶有自己的標籤。'
	},
	stopped: {
		head: '這是一筆 AirKeys 請求，但它無效。手機會拒絕它。',
		reason: '原因',
		rule: '由 Elume 在這裡依 AirKeys 協定的規則檢查。不會簽署任何東西，所以沒有數字可核對。',
		why: {
			too_large: '請求超過 1 MiB。',
			not_json: '請求不是一個 UTF-8 的 JSON 物件。',
			member_twice: '同一個物件裡有兩個同名成員。',
			bad_number: 'JSON 數字不是 2^53 − 1 以內的整數（更大的數請寫成字串）。',
			lone_surrogate: '文字裡有一個單獨的代理項跳脫序列，它不是一個字元。',
			null_field: '有欄位是 null。',
			version: '只讀取協定第 1 版（"airkeys": 1）。',
			type: 'Elume 只讀取 AirKeys 的 "evm-sign" 請求。',
			unknown_field: '協定沒有定義的欄位。',
			missing_field: '缺少協定要求的欄位。',
			bad_id: 'id 必須是 1 到 64 個字母、數字、"_" 或 "-"。',
			bad_from: '"from" 必須是含有 "index" 和 "address" 的物件。',
			bad_index: '帳戶編號必須是 0 到 2147483647 之間的整數。',
			bad_address: '地址不是 0x 加 40 位十六進位數字。',
			bad_checksum: '地址字母的大小寫與它的 EIP-55 校驗碼不符。',
			both_payloads: '同時有 "typedData" 和 "message"：一筆請求只能有其中一個。',
			no_payload: '既沒有 "typedData" 也沒有 "message"：沒有要簽署的內容。',
			bad_message: '訊息必須是 0x 加小寫十六進位，每個位元組兩位，至少一個位元組。',
			bad_typed_data: '這份型別化資料無法照 eth_signTypedData_v4 的方式計算雜湊。'
		} as Record<string, string>
	},
	privacy:
		'讀取這筆請求、算出它的摘要，都在這個頁面裡完成：請求不會送到 Elume 的伺服器。解釋它會做什麼時，和任何請求一樣要讀取鏈上資料。',
	privacyLink: '會傳送什麼、傳給誰'
} satisfies AirKeysStrings;
