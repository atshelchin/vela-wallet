/** SignThis 面板的文字，繁體中文（香港）（結構見 en.ts）。 */
import type { SignThisStrings } from './en.ts';

export const signthisZhHk = {
	title: '一項 SignThis 簽署請求',
	lede: 'Elume 用 SignThis 簽署頁面本身的程式碼，在這個瀏覽器中按簽署頁面的方式讀取了這項請求。',
	method: {
		get: '用現有的通行密鑰（passkey）簽署',
		create: '建立新的通行密鑰（passkey）'
	},
	challenge: {
		label: 'Elume 根據請求計算出的挑戰碼',
		compare: '請與簽署頁面顯示的指紋核對，兩者必須相同。',
		equal: '它與請求方自行計算的挑戰碼（expect）相同。',
		differs: '它與請求方自行計算的挑戰碼（expect）不同，請求方的是',
		differsMeans:
			'簽署頁面對這項請求的回覆是「mismatch」，不會簽署任何東西。以下是配方本身寫明的內容。',
		how: '由 SignThis 本身的程式碼在這裡根據請求計算',
		copy: '複製挑戰碼',
		fingerprint: '指紋',
		fingerprintSha256: '指紋是此挑戰碼的 SHA-256 的頭幾位。'
	},
	stopped: {
		malformed: '簽署頁面無法讀取這項請求：它的回覆是「malformed」。',
		unsupported: '簽署頁面不支援這項請求：它的回覆是「unsupported」。',
		refused: '簽署頁面不會簽署這項請求：它的回覆是「refused」。',
		reason: 'SignThis 程式碼給出的原因',
		rule: '這是 SignThis 本身的規則，由它本身的程式碼執行。不會簽署任何東西，所以 Elume 沒有挑戰碼可核對，亦沒有可解釋的內容。',
		why: {
			hash_of_signed_message:
				'對以 0x19 開頭的數據計算哈希時，必須寫成 EIP-712 或 EIP-191 步驟，才能按它本來的樣子顯示。',
			bad_operation: '某次執行的 operation 既不是 0（call）亦不是 1（delegatecall）。',
			delegatecall_target:
				'delegatecall 的目標不在 SignThis 的名單（MultiSend、MultiSendCallOnly）之內：這等於把帳戶交給該地址上的程式碼。',
			delegatecall_data: 'delegatecall 的數據不是格式正確的 multiSend：簽署頁面必須能讀出每一項。',
			delegatecall_in_batch: '批量中的某一項本身就是 delegatecall。',
			no_expiry: 'SafeOp 的 validUntil 為 0：這個簽署將永遠有效。',
			too_large: '請求超過 1 MiB，超出簽署頁面可讀取的上限。'
		} as Record<string, string>
	},
	rp: {
		label: '請求方預期的 rpId',
		note: '只有簽署頁面能核對它，Elume 不會核對。'
	},
	facts: {
		amount: '金額（以代幣單位計）',
		noLimit: '（沒有上限）',
		tokenHow:
			'由 SignThis 的程式碼根據簽署的鏈及代幣地址，以 SignThis 內置的代幣表推算（並非 Elume 的代幣列表，以下報告用的是後者）',
		coinHow: '以鏈的原生代幣計，幣名來自 SignThis 內置的表',
		networkHow: '由 SignThis 內置的網絡表根據簽署的鏈 ID 命名'
	},
	differ: {
		says: (said: string, signed: string) => `請求方說的是 ${said}，簽署的內容是 ${signed}。`,
		title: '與簽署的內容不符',
		how: '由 SignThis 本身的程式碼發現：它只指出明顯的不一致，從不表示哪個說法屬實'
	},
	read: {
		title: '簽署的內容',
		forAccount: (kind: string) => `為這個帳戶簽署，形式是 ${kind}`,
		chain: '鏈',
		module: 'Safe 4337 模組（驗證合約）',
		entryPoint: 'EntryPoint',
		multisig: '交易獲擁有人確認的多簽帳戶',
		calls: '帳戶會執行的內容',
		message: '訊息',
		messageHex: '訊息的字節（不是可列印的文字）',
		typed: (type: string) => `類型化數據：${type}`,
		text: '挑戰碼就是這段文字，按原樣簽署',
		values: 'SignThis 在這個配方中沒有識別出任何結構：所有數值都在「全部數值」之中。',
		send: (value: string) => `轉出 ${value} wei`,
		to: '接收方',
		token: '代幣合約',
		value: '金額（wei）',
		unread: (bytes: number) => `一次調用，附帶 ${bytes} 字節 SignThis 讀不出的數據`,
		opaque: '不透明：可能隱藏內容',
		batch: (n: number) => `${n} 項調用的批量`,
		delegate: (name: string) => `透過 delegatecall 由 ${name} 執行`,
		executes: '這個帳戶會執行：',
		controls: '會改變由誰控制這個帳戶',
		refund: '會支付 Gas 退款（gasPrice 大於 0）',
		fee: '最高網絡費（wei）',
		feeNote:
			'由簽署的 Gas 上限和 maxFeePerGas 計算：(verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas。',
		paymaster: '指定了 paymaster（paymasterAndData 不是空的）：網絡費可能由它代付。',
		validUntil: '有效期至',
		validAfter: '生效時間',
		deploys: (bytes: number) => `initCode 不是空的（${bytes} 字節）：這項操作會先部署帳戶。`,
		byDelegatecall: '透過 delegatecall',
		found: '由 SignThis 在被哈希的數值中找到。',
		sender: '發送方（帳戶）',
		entryPointVersion: (v: string) => `EntryPoint（v${v}）`,
		creation: {
			title: '先建立帳戶',
			factory: '工廠合約',
			singleton: '實現合約（singleton）',
			owners: '擁有人',
			threshold: '門檻',
			fallbackHandler: '後備處理合約',
			setup: '其後 setup 透過 delegatecall 執行：',
			payment: '為建立支付'
		},
		claims: '請求方的說法（不簽署）',
		name: '新通行密鑰的名稱',
		all: (values: number, opaque: number) =>
			opaque === 0 ? `全部數值（${values} 個）` : `全部數值（${values} 個，${opaque} 個不透明）`
	},
	source: {
		signed: '簽署',
		signedMeans: '屬於簽署的內容：名稱或數值一改，簽署就會被合約拒絕',
		page: '推算',
		pageMeans: '由 SignThis 的程式碼從簽署的字節推算',
		requester: '請求方的說法',
		requesterMeans: '只是請求方這樣說：不簽署，亦無法核對'
	},
	derived: {
		title: 'Elume 在下面解釋的內容',
		'safe-op': (n: number) =>
			n === 1
				? '這項操作執行時 Safe 發出的那一項調用，從 Safe 的地址在其所在的鏈上發出。'
				: `這項操作執行時 Safe 依次發出的 ${n} 項調用，從 Safe 的地址在其所在的鏈上作為一個不可分割的批量發出。`,
		'safe-op-whole': '整項操作：引擎把 SafeOp 當作這個帳戶的 ERC-4337 用戶操作來讀。',
		'user-op': (n: number) =>
			n === 1
				? '這項用戶操作執行時帳戶發出的那一項調用，從帳戶的地址在其所在的鏈上發出。'
				: `這項用戶操作執行時帳戶依次發出的 ${n} 項調用，從帳戶的地址在其所在的鏈上作為一個不可分割的批量發出。`,
		'user-op-whole': '整項用戶操作：引擎把它當作這個帳戶的 ERC-4337 用戶操作來讀。',
		creation: '這些擁有人、門檻、工廠合約和 setup，正是簽署的 initCode 所編碼的內容。',
		creationAddress: '工廠合約會否在 SafeOp 的 Safe 地址上建立帳戶，這裡沒有核對。',
		creationSetup: 'setup 的 delegatecall 會對新帳戶做什麼，這裡沒有執行亦沒有解釋。',
		attributed: (v: string) =>
			`發送方和鏈，是被哈希的數值中 EntryPoint v${v} 在用戶操作內放置它們的那幾個位置上的數值；請求中沒有其他地方說明它們。`,
		executesAccount:
			'帳戶會發出這些調用，依據的是常見實現（Coinbase Smart Wallet、ERC-7579 帳戶）中其 execute 函數的做法；這裡沒有核對帳戶的程式碼。',
		atomicAccount:
			'這裡認為帳戶的批量函數在任何一項失敗時會撤銷全部調用；引擎取得的是一個不可分割的批量。這裡沒有核對帳戶的程式碼。',
		runAccount:
			'報告把這些調用當作由帳戶直接發出來執行。它不執行 EntryPoint 或帳戶的驗證（通行密鑰簽署、nonce），所以無法說明這項操作會否被接受。',
		'safe-tx': 'Safe 交易本身：引擎透過 Safe 本身的 execTransaction 執行它。',
		message: 'Safe 簽署的訊息，按 Safe 發出的 personal_sign 請求來讀。',
		'typed-data': 'Safe 簽署的類型化數據，按 Safe 發出的 eth_signTypedData_v4 請求來讀。',
		approval: '這個簽署所確認的多簽交易，按成員帳戶發出的 eth_signTypedData_v4 請求來讀。',
		checks: '用交給引擎的內容倒過來重建請求，得出的挑戰碼相同：引擎讀的正是簽署的內容。',
		checksFailed: '用將交給引擎的內容倒過來重建請求，得出的挑戰碼不同，所以 Elume 不解釋它。',
		checksHow: '用引擎取得的請求重新計算挑戰碼',
		executes:
			'Safe 會發出這些調用，依據的是 Safe4337Module 的程式碼：executeUserOp 令 Safe 執行這項調用，而透過 delegatecall 調用 MultiSend 會令 Safe 把每一項作為調用發出。這裡沒有核對驗證合約地址上的模組。',
		erc1271:
			'它算作 Safe 本身的簽署（ERC-1271），依據的是 Safe 的後備處理合約（CompatibilityFallbackHandler），這裡沒有核對。',
		approves:
			'它算作成員的擁有人確認，依據的是多簽帳戶用成員的 isValidSignature 對這項交易的數據核對合約簽署，這裡沒有核對。',
		signer:
			'請求沒有說明由哪位擁有人簽署：引擎取得的簽署人是 Safe 本身的地址，所以它執行時需要的確認都是假設的（報告會說明是哪些）。',
		atomic: 'MultiSend 依次執行各項，任何一項失敗就全部撤銷；引擎取得的是一個不可分割的批量。',
		limitsTitle: '下面的報告無法說明的內容',
		run: '報告把這些調用當作由 Safe 直接發出來執行。它不執行 EntryPoint、模組或帳戶的驗證（通行密鑰簽署、nonce），所以無法說明這項操作會否被接受。',
		gas: '沒有指定 paymaster：按 ERC-4337，網絡費由帳戶支付，最多為上面的最高網絡費。報告的執行不收取這筆費用。',
		gasPaymaster: '指定了 paymaster：網絡費可能由它而非帳戶支付。Elume 不讀取亦不核對它。',
		window: 'EntryPoint 只在簽署的有效期內接受這項操作；報告的執行不考慮有效期。',
		undeployed:
			'帳戶會先由 initCode 部署。報告的執行不會部署它：調用從這個地址按鏈上現時的狀態發出。',
		userOp: '改為把 SafeOp 當作用戶操作來解釋',
		calls: '改為解釋 Safe 發出的調用',
		userOpAccount: '改為把它當作用戶操作來解釋',
		callsAccount: '改為解釋帳戶發出的調用',
		request: '交給引擎的請求',
		below: '以下是 Elume 對這項請求的一般報告，每項陳述都附有自己的標籤。'
	},
	none: {
		text: '這個挑戰碼是一段文字，例如登入或證明用的隨機數。Elume 能顯示簽署的內容，但無法說明網站或合約會用它做什麼。',
		create:
			'一個新的通行密鑰。驗證器為密鑰出具證明時會記錄這個挑戰碼；它不授權任何交易。Elume 的引擎沒有可解釋的內容。',
		unattributed:
			'SignThis 在被哈希的內容中找到了調用，但請求中沒有任何地方能確定是哪個帳戶、在哪條鏈上發出它們。Elume 顯示簽署的內容，不把這些調用歸於任何帳戶。',
		other:
			'Elume 能顯示簽署的內容，但無法說明合約會用它做什麼：SignThis 在這個配方中沒有識別出交易、訊息或類型化數據。'
	},
	privacy:
		'讀取這項請求、計算它的挑戰碼，都在這個頁面中完成：請求不會傳送到 Elume 的伺服器（連結把它放在 # 之後，瀏覽器從不傳送網址的這部分）。解釋它會做什麼時，與任何請求一樣要讀取鏈上數據：調用和其中的地址會傳送到 RPC 節點（預設是 Elume 的中繼）和公開註冊表。',
	privacyLink: '會傳送什麼、傳送給誰'
} satisfies SignThisStrings;
