/** SignThis 面板的文字，简体中文（结构见 en.ts）。 */
import type { SignThisStrings } from './en.ts';

export const signthisZh = {
	title: '一个 SignThis 签名请求',
	lede: 'Elume 用 SignThis 签名页面自己的代码，在这个浏览器里按签名页面的方式读了这个请求。',
	method: {
		get: '用已有的通行密钥（passkey）签名',
		create: '创建新的通行密钥（passkey）'
	},
	challenge: {
		label: 'Elume 根据请求算出的挑战码',
		compare: '请与签名页面显示的指纹核对，两者必须相同。',
		equal: '它与请求方自己算出的挑战码（expect）相同。',
		differs: '它与请求方自己算出的挑战码（expect）不同，请求方的是',
		differsMeans: '签名页面对这个请求的回答是“mismatch”，不会签任何东西。下面是配方本身写的内容。',
		how: '由 SignThis 自己的代码在这里根据请求算出',
		copy: '复制挑战码',
		fingerprint: '指纹',
		fingerprintSha256: '指纹是这个挑战码的 SHA-256 的前几位。'
	},
	stopped: {
		malformed: '签名页面读不了这个请求：它的回答是“malformed”。',
		unsupported: '签名页面不支持这个请求：它的回答是“unsupported”。',
		refused: '签名页面不会签这个请求：它的回答是“refused”。',
		reason: 'SignThis 代码给出的原因',
		rule: '这是 SignThis 自己的规则，由它自己的代码执行。什么都不会被签，所以 Elume 没有挑战码可核对，也没有可解释的内容。',
		why: {
			hash_of_signed_message:
				'对以 0x19 开头的数据求哈希时，必须写成 EIP-712 或 EIP-191 步骤，才能按它本来的样子显示。',
			bad_operation: '某次执行的 operation 既不是 0（call）也不是 1（delegatecall）。',
			delegatecall_target:
				'delegatecall 的目标不在 SignThis 的名单（MultiSend、MultiSendCallOnly）里：这等于把账户交给该地址上的代码。',
			delegatecall_data: 'delegatecall 的数据不是格式正确的 multiSend：签名页面必须能读出每一项。',
			delegatecall_in_batch: '批量中的某一项本身是 delegatecall。',
			no_expiry: 'SafeOp 的 validUntil 为 0：这个签名将永远有效。',
			too_large: '请求超过 1 MiB，超出签名页面能读取的上限。'
		} as Record<string, string>
	},
	rp: {
		label: '请求方期望的 rpId',
		note: '只有签名页面能核对它，Elume 不核对。'
	},
	facts: {
		amount: '金额（按代币单位）',
		noLimit: '（无上限）',
		tokenHow:
			'由 SignThis 的代码根据签署的链和代币地址，用 SignThis 自带的代币表推算（不是 Elume 的代币列表，下面的报告用的是后者）',
		coinHow: '以链的原生代币计，币名来自 SignThis 自带的表',
		networkHow: '由 SignThis 自带的网络表根据签署的链 ID 命名'
	},
	differ: {
		says: (said: string, signed: string) => `请求方说的是 ${said}，签署的内容是 ${signed}。`,
		title: '与签署的内容不符',
		how: '由 SignThis 自己的代码发现：它只指出明显的不一致，从不说哪个说法属实'
	},
	read: {
		title: '签署的内容',
		forAccount: (kind: string) => `为这个账户签署，形式是 ${kind}`,
		chain: '链',
		module: 'Safe 4337 模块（验证合约）',
		entryPoint: 'EntryPoint',
		multisig: '交易获所有者确认的多签账户',
		calls: '账户会执行的内容',
		message: '消息',
		messageHex: '消息的字节（不是可打印的文本）',
		typed: (type: string) => `类型化数据：${type}`,
		text: '挑战码就是这段文字，按原样签署',
		values: 'SignThis 在这个配方里没有识别出任何结构：所有的值都在“全部值”里。',
		send: (value: string) => `转出 ${value} wei`,
		to: '接收方',
		token: '代币合约',
		value: '金额（wei）',
		unread: (bytes: number) => `一次调用，带 ${bytes} 字节 SignThis 读不出的数据`,
		opaque: '不透明：可能藏有内容',
		batch: (n: number) => `${n} 笔调用的批量`,
		delegate: (name: string) => `通过 delegatecall 由 ${name} 执行`,
		executes: '这个账户会执行：',
		controls: '会改变谁控制这个账户',
		refund: '会支付 Gas 退款（gasPrice 大于 0）',
		fee: '最高网络费（wei）',
		feeNote:
			'由签署的 Gas 上限和 maxFeePerGas 算出：(verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas。',
		paymaster: '指定了 paymaster（paymasterAndData 不为空）：可能由它代付网络费。',
		validUntil: '有效期至',
		validAfter: '生效时间',
		deploys: (bytes: number) => `initCode 不为空（${bytes} 字节）：这笔操作会先部署账户。`,
		byDelegatecall: '通过 delegatecall',
		found: '由 SignThis 在被哈希的值中找到。',
		sender: '发送方（账户）',
		entryPointVersion: (v: string) => `EntryPoint（v${v}）`,
		creation: {
			title: '先创建账户',
			factory: '工厂合约',
			singleton: '实现合约（singleton）',
			owners: '所有者',
			threshold: '阈值',
			fallbackHandler: '回退处理合约',
			setup: '随后 setup 通过 delegatecall 执行：',
			payment: '为创建支付'
		},
		claims: '请求方的说法（不签署）',
		name: '新通行密钥的名字',
		all: (values: number, opaque: number) =>
			opaque === 0 ? `全部值（${values} 个）` : `全部值（${values} 个，${opaque} 个不透明）`
	},
	source: {
		signed: '签署',
		signedMeans: '属于签署的内容：名字或值一改，签名就会被合约拒绝',
		page: '推算',
		pageMeans: '由 SignThis 的代码从签署的字节推算出',
		requester: '请求方的说法',
		requesterMeans: '只是请求方这么说：不签署，也无法核对'
	},
	derived: {
		title: 'Elume 在下面解释的内容',
		'safe-op': (n: number) =>
			n === 1
				? '这笔操作被执行时 Safe 发起的那一笔调用，从 Safe 的地址在它所在的链上发出。'
				: `这笔操作被执行时 Safe 依次发起的 ${n} 笔调用，从 Safe 的地址在它所在的链上作为一个原子批量发出。`,
		'safe-op-whole': '整笔操作：引擎把 SafeOp 当作这个账户的 ERC-4337 用户操作来读。',
		'user-op': (n: number) =>
			n === 1
				? '这笔用户操作被执行时账户发起的那一笔调用，从账户的地址在它所在的链上发出。'
				: `这笔用户操作被执行时账户依次发起的 ${n} 笔调用，从账户的地址在它所在的链上作为一个原子批量发出。`,
		'user-op-whole': '整笔用户操作：引擎把它当作这个账户的 ERC-4337 用户操作来读。',
		creation: '这些所有者、阈值、工厂合约和 setup，正是签署的 initCode 所编码的内容。',
		creationAddress: '工厂合约是否在 SafeOp 的 Safe 地址上创建账户，这里没有核对。',
		creationSetup: 'setup 的 delegatecall 会对新账户做什么，这里没有运行也没有解释。',
		attributed: (v: string) =>
			`发送方和链，是被哈希的值中 EntryPoint v${v} 在用户操作里放置它们的那几个位置上的值；请求中没有别的地方说明它们。`,
		executesAccount:
			'账户会发起这些调用，依据的是常见实现（Coinbase Smart Wallet、ERC-7579 账户）中它的 execute 函数的做法；这里没有核对账户的代码。',
		atomicAccount:
			'这里认为账户的批量函数在任何一笔失败时会撤销全部调用；引擎拿到的是一个原子批量。这里没有核对账户的代码。',
		runAccount:
			'报告把这些调用当作由账户直接发出来运行。它不运行 EntryPoint 或账户的验证（通行密钥签名、nonce），所以无法说明这笔操作会不会被接受。',
		'safe-tx': 'Safe 交易本身：引擎通过 Safe 自己的 execTransaction 运行它。',
		message: 'Safe 签署的消息，按 Safe 发出的 personal_sign 请求来读。',
		'typed-data': 'Safe 签署的类型化数据，按 Safe 发出的 eth_signTypedData_v4 请求来读。',
		approval: '这个签名所确认的多签交易，按成员账户发出的 eth_signTypedData_v4 请求来读。',
		checks: '用交给引擎的内容反过来重建请求，得到的挑战码相同：引擎读的正是签署的内容。',
		checksFailed: '用将交给引擎的内容反过来重建请求，得到的挑战码不同，所以 Elume 不解释它。',
		checksHow: '用引擎拿到的请求重新算出挑战码',
		executes:
			'Safe 会发起这些调用，依据的是 Safe4337Module 的代码：executeUserOp 让 Safe 执行这笔调用，而通过 delegatecall 调用 MultiSend 会让 Safe 把每一项作为调用发出。这里没有核对验证合约地址上的模块。',
		erc1271:
			'它算作 Safe 自己的签名（ERC-1271），依据的是 Safe 的回退处理合约（CompatibilityFallbackHandler），这里没有核对。',
		approves:
			'它算作成员的确认，依据的是多签账户用成员的 isValidSignature 对这笔交易的数据核对合约签名，这里没有核对。',
		signer:
			'请求没有说明由哪个所有者签名：引擎拿到的签名者是 Safe 自己的地址，所以它运行时需要的确认都是假设的（报告会说明是哪些）。',
		atomic: 'MultiSend 依次执行各项，任何一项失败就全部撤销；引擎拿到的是一个原子批量。',
		limitsTitle: '下面的报告无法说明的内容',
		run: '报告把这些调用当作由 Safe 直接发出来运行。它不运行 EntryPoint、模块或账户的验证（通行密钥签名、nonce），所以无法说明这笔操作会不会被接受。',
		gas: '没有指定 paymaster：按 ERC-4337，网络费由账户支付，最多为上面的最高网络费。报告的运行不扣这笔费用。',
		gasPaymaster: '指定了 paymaster：网络费可能由它而不是账户支付。Elume 不读取也不核对它。',
		window: 'EntryPoint 只在签署的有效期内接受这笔操作；报告的运行不考虑有效期。',
		undeployed:
			'账户会先由 initCode 部署。报告的运行不部署它：调用从这个地址按链上现在的状态发出。',
		userOp: '改为把 SafeOp 当作用户操作来解释',
		calls: '改为解释 Safe 发起的调用',
		userOpAccount: '改为把它当作用户操作来解释',
		callsAccount: '改为解释账户发起的调用',
		request: '交给引擎的请求',
		below: '下面是 Elume 对这个请求的常规报告，每条陈述都带有自己的标签。'
	},
	none: {
		text: '这个挑战码是一段文字，例如登录或证明用的随机数。Elume 能显示签署的内容，但无法说明网站或合约会拿它做什么。',
		create:
			'一个新的通行密钥。认证器为密钥出具证明时会记录这个挑战码；它不授权任何交易。Elume 的引擎没有可解释的内容。',
		unattributed:
			'SignThis 在被哈希的内容中找到了调用，但请求中没有任何地方能确定是哪个账户、在哪条链上发起它们。Elume 显示签署的内容，不把这些调用归到某个账户名下。',
		other:
			'Elume 能显示签署的内容，但无法说明合约会拿它做什么：SignThis 在这个配方里没有识别出交易、消息或类型化数据。'
	},
	privacy:
		'读取这个请求、算出它的挑战码，都在这个页面里完成：请求不会发给 Elume 的服务器（链接把它放在 # 之后，浏览器从不发送网址的这一部分）。解释它会做什么时，和任何请求一样要读取链上数据：调用和其中的地址会发给 RPC 节点（默认是 Elume 的中继）和公共注册表。',
	privacyLink: '会发送什么、发给谁'
} satisfies SignThisStrings;
