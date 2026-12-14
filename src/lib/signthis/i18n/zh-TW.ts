/** SignThis 面板的文字，繁體中文（台灣）（結構見 en.ts）。 */
import type { SignThisStrings } from './en.ts';

export const signthisZhTw = {
	title: '一筆 SignThis 簽署請求',
	lede: 'Elume 用 SignThis 簽署頁面自己的程式碼，在這個瀏覽器裡照簽署頁面的方式讀取了這筆請求。',
	method: {
		get: '用既有的通行金鑰（passkey）簽署',
		create: '建立新的通行金鑰（passkey）'
	},
	challenge: {
		label: 'Elume 依請求算出的挑戰碼',
		compare: '請與簽署頁面顯示的指紋核對，兩者必須相同。',
		equal: '它與請求方自己算出的挑戰碼（expect）相同。',
		differs: '它與請求方自己算出的挑戰碼（expect）不同，請求方的是',
		differsMeans:
			'簽署頁面對這筆請求的回覆是「mismatch」，不會簽署任何東西。下面是配方本身寫的內容。',
		how: '由 SignThis 自己的程式碼在這裡依請求算出',
		copy: '複製挑戰碼',
		fingerprint: '指紋',
		fingerprintSha256: '指紋是這個挑戰碼的 SHA-256 的前幾位。'
	},
	stopped: {
		malformed: '簽署頁面無法讀取這筆請求：它的回覆是「malformed」。',
		unsupported: '簽署頁面不支援這筆請求：它的回覆是「unsupported」。',
		refused: '簽署頁面不會簽署這筆請求：它的回覆是「refused」。',
		reason: 'SignThis 程式碼給出的原因',
		rule: '這是 SignThis 自己的規則，由它自己的程式碼執行。不會簽署任何東西，所以 Elume 沒有挑戰碼可核對，也沒有可解釋的內容。',
		why: {
			hash_of_signed_message:
				'對以 0x19 開頭的資料計算雜湊時，必須寫成 EIP-712 或 EIP-191 步驟，才能照它本來的樣子顯示。',
			bad_operation: '某次執行的 operation 既不是 0（call）也不是 1（delegatecall）。',
			delegatecall_target:
				'delegatecall 的目標不在 SignThis 的名單（MultiSend、MultiSendCallOnly）中：這等於把帳戶交給該地址上的程式碼。',
			delegatecall_data: 'delegatecall 的資料不是格式正確的 multiSend：簽署頁面必須能讀出每一項。',
			delegatecall_in_batch: '批次中的某一項本身就是 delegatecall。',
			no_expiry: 'SafeOp 的 validUntil 為 0：這個簽章將永遠有效。',
			too_large: '請求超過 1 MiB，超出簽署頁面能讀取的上限。'
		} as Record<string, string>
	},
	rp: {
		label: '請求方預期的 rpId',
		note: '只有簽署頁面能核對它，Elume 不核對。'
	},
	facts: {
		amount: '金額（以代幣單位計）',
		noLimit: '（無上限）',
		tokenHow:
			'由 SignThis 的程式碼依簽署的鏈與代幣地址，用 SignThis 內建的代幣表推算（不是 Elume 的代幣清單，下面的報告用的是後者）',
		coinHow: '以鏈的原生代幣計，幣名來自 SignThis 內建的表',
		networkHow: '由 SignThis 內建的網路表依簽署的鏈 ID 命名'
	},
	differ: {
		says: (said: string, signed: string) => `請求方說的是 ${said}，簽署的內容是 ${signed}。`,
		title: '與簽署的內容不符',
		how: '由 SignThis 自己的程式碼發現：它只指出明顯的不一致，從不說哪個說法屬實'
	},
	read: {
		title: '簽署的內容',
		forAccount: (kind: string) => `為這個帳戶簽署，形式是 ${kind}`,
		chain: '鏈',
		module: 'Safe 4337 模組（驗證合約）',
		entryPoint: 'EntryPoint',
		multisig: '交易獲擁有者確認的多簽帳戶',
		calls: '帳戶會執行的內容',
		message: '訊息',
		messageHex: '訊息的位元組（不是可列印的文字）',
		typed: (type: string) => `型別化資料：${type}`,
		text: '挑戰碼就是這段文字，照原樣簽署',
		values: 'SignThis 在這個配方裡沒有辨識出任何結構：所有的值都在「全部的值」裡。',
		send: (value: string) => `轉出 ${value} wei`,
		to: '接收方',
		token: '代幣合約',
		value: '金額（wei）',
		unread: (bytes: number) => `一次呼叫，帶有 ${bytes} 位元組 SignThis 讀不出的資料`,
		opaque: '不透明：可能藏有內容',
		batch: (n: number) => `${n} 筆呼叫的批次`,
		delegate: (name: string) => `透過 delegatecall 由 ${name} 執行`,
		executes: '這個帳戶會執行：',
		controls: '會改變由誰控制這個帳戶',
		refund: '會支付 Gas 退款（gasPrice 大於 0）',
		fee: '最高網路手續費（wei）',
		feeNote:
			'由簽署的 Gas 上限和 maxFeePerGas 算出：(verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas。',
		paymaster: '指定了 paymaster（paymasterAndData 不是空的）：手續費可能由它代付。',
		validUntil: '有效期限',
		validAfter: '生效時間',
		deploys: (bytes: number) => `initCode 不是空的（${bytes} 位元組）：這筆操作會先部署帳戶。`,
		byDelegatecall: '透過 delegatecall',
		found: '由 SignThis 在被雜湊的值中找到。',
		sender: '發送方（帳戶）',
		entryPointVersion: (v: string) => `EntryPoint（v${v}）`,
		creation: {
			title: '先建立帳戶',
			factory: '工廠合約',
			singleton: '實作合約（singleton）',
			owners: '擁有者',
			threshold: '門檻',
			fallbackHandler: '備援處理合約',
			setup: '接著 setup 透過 delegatecall 執行：',
			payment: '為建立支付'
		},
		claims: '請求方的說法（不簽署）',
		name: '新通行金鑰的名稱',
		all: (values: number, opaque: number) =>
			opaque === 0 ? `全部的值（${values} 個）` : `全部的值（${values} 個，${opaque} 個不透明）`
	},
	source: {
		signed: '簽署',
		signedMeans: '屬於簽署的內容：名稱或值一改，簽章就會被合約拒絕',
		page: '推算',
		pageMeans: '由 SignThis 的程式碼從簽署的位元組推算出',
		requester: '請求方的說法',
		requesterMeans: '只是請求方這麼說：不簽署，也無法核對'
	},
	derived: {
		title: 'Elume 在下面解釋的內容',
		'safe-op': (n: number) =>
			n === 1
				? '這筆操作執行時 Safe 發出的那一筆呼叫，從 Safe 的地址在它所在的鏈上送出。'
				: `這筆操作執行時 Safe 依序發出的 ${n} 筆呼叫，從 Safe 的地址在它所在的鏈上作為一個不可分割的批次送出。`,
		'safe-op-whole': '整筆操作：引擎把 SafeOp 當作這個帳戶的 ERC-4337 使用者操作來讀。',
		'user-op': (n: number) =>
			n === 1
				? '這筆使用者操作執行時帳戶發出的那一筆呼叫，從帳戶的地址在它所在的鏈上送出。'
				: `這筆使用者操作執行時帳戶依序發出的 ${n} 筆呼叫，從帳戶的地址在它所在的鏈上作為一個不可分割的批次送出。`,
		'user-op-whole': '整筆使用者操作：引擎把它當作這個帳戶的 ERC-4337 使用者操作來讀。',
		creation: '這些擁有者、門檻、工廠合約和 setup，正是簽署的 initCode 所編碼的內容。',
		creationAddress: '工廠合約是否在 SafeOp 的 Safe 地址上建立帳戶，這裡沒有核對。',
		creationSetup: 'setup 的 delegatecall 會對新帳戶做什麼，這裡沒有執行也沒有解釋。',
		attributed: (v: string) =>
			`發送方和鏈，是被雜湊的值中 EntryPoint v${v} 在使用者操作裡放置它們的那幾個位置上的值；請求中沒有別的地方說明它們。`,
		executesAccount:
			'帳戶會發出這些呼叫，依據的是常見實作（Coinbase Smart Wallet、ERC-7579 帳戶）中它的 execute 函式的做法；這裡沒有核對帳戶的程式碼。',
		atomicAccount:
			'這裡認為帳戶的批次函式在任何一筆失敗時會撤銷全部呼叫；引擎拿到的是一個不可分割的批次。這裡沒有核對帳戶的程式碼。',
		runAccount:
			'報告把這些呼叫當作由帳戶直接送出來執行。它不執行 EntryPoint 或帳戶的驗證（通行金鑰簽章、nonce），所以無法說明這筆操作會不會被接受。',
		'safe-tx': 'Safe 交易本身：引擎透過 Safe 自己的 execTransaction 執行它。',
		message: 'Safe 簽署的訊息，當作 Safe 發出的 personal_sign 請求來讀。',
		'typed-data': 'Safe 簽署的型別化資料，當作 Safe 發出的 eth_signTypedData_v4 請求來讀。',
		approval: '這個簽章所確認的多簽交易，當作成員帳戶發出的 eth_signTypedData_v4 請求來讀。',
		checks: '用交給引擎的內容反過來重建請求，得到的挑戰碼相同：引擎讀的正是簽署的內容。',
		checksFailed: '用將交給引擎的內容反過來重建請求，得到的挑戰碼不同，所以 Elume 不解釋它。',
		checksHow: '用引擎拿到的請求重新算出挑戰碼',
		executes:
			'Safe 會發出這些呼叫，依據的是 Safe4337Module 的程式碼：executeUserOp 讓 Safe 執行這筆呼叫，而透過 delegatecall 呼叫 MultiSend 會讓 Safe 把每一項當作呼叫送出。這裡沒有核對驗證合約地址上的模組。',
		erc1271:
			'它算作 Safe 自己的簽章（ERC-1271），依據的是 Safe 的備援處理合約（CompatibilityFallbackHandler），這裡沒有核對。',
		approves:
			'它算作成員的確認，依據的是多簽帳戶用成員的 isValidSignature 對這筆交易的資料核對合約簽章，這裡沒有核對。',
		signer:
			'請求沒有說明由哪個擁有者簽署：引擎拿到的簽署者是 Safe 自己的地址，所以它執行時需要的確認都是假設的（報告會說明是哪些）。',
		atomic: 'MultiSend 依序執行各項，任何一項失敗就全部撤銷；引擎拿到的是一個不可分割的批次。',
		limitsTitle: '下面的報告無法說明的內容',
		run: '報告把這些呼叫當作由 Safe 直接送出來執行。它不執行 EntryPoint、模組或帳戶的驗證（通行金鑰簽章、nonce），所以無法說明這筆操作會不會被接受。',
		gas: '沒有指定 paymaster：依 ERC-4337，網路手續費由帳戶支付，最多為上面的最高網路手續費。報告的執行不收這筆費用。',
		gasPaymaster: '指定了 paymaster：網路手續費可能由它而不是帳戶支付。Elume 不讀取也不核對它。',
		window: 'EntryPoint 只在簽署的有效期間內接受這筆操作；報告的執行不考慮有效期間。',
		undeployed:
			'帳戶會先由 initCode 部署。報告的執行不部署它：呼叫從這個地址依鏈上現在的狀態送出。',
		userOp: '改為把 SafeOp 當作使用者操作來解釋',
		calls: '改為解釋 Safe 發出的呼叫',
		userOpAccount: '改為把它當作使用者操作來解釋',
		callsAccount: '改為解釋帳戶發出的呼叫',
		request: '交給引擎的請求',
		below: '下面是 Elume 對這筆請求的一般報告，每條陳述都帶有自己的標籤。'
	},
	none: {
		text: '這個挑戰碼是一段文字，例如登入或證明用的隨機數。Elume 能顯示簽署的內容，但無法說明網站或合約會拿它做什麼。',
		create:
			'一把新的通行金鑰。驗證器為金鑰出具證明時會記錄這個挑戰碼；它不授權任何交易。Elume 的引擎沒有可解釋的內容。',
		unattributed:
			'SignThis 在被雜湊的內容中找到了呼叫，但請求中沒有任何地方能確定是哪個帳戶、在哪條鏈上發出它們。Elume 顯示簽署的內容，不把這些呼叫歸到某個帳戶名下。',
		other:
			'Elume 能顯示簽署的內容，但無法說明合約會拿它做什麼：SignThis 在這個配方裡沒有辨識出交易、訊息或型別化資料。'
	},
	privacy:
		'讀取這筆請求、算出它的挑戰碼，都在這個頁面裡完成：請求不會送到 Elume 的伺服器（連結把它放在 # 之後，瀏覽器從不傳送網址的這個部分）。解釋它會做什麼時，和任何請求一樣要讀取鏈上資料：呼叫和其中的地址會送到 RPC 節點（預設是 Elume 的中繼）和公開註冊表。',
	privacyLink: '會傳送什麼、傳給誰'
} satisfies SignThisStrings;
