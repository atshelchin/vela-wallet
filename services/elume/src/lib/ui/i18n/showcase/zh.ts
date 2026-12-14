/**
 * 展示页的中文文案。键与 en.ts 完全一致（showcase.spec.ts 检查）。
 * 事故的事实（经过、损失、名称）只翻译事故记录（fixture）本身的文字，不增不减。
 */
import { localTime } from '../../../format/time.ts';
import type { CaseWords, ShowcaseMessages } from './en.ts';

const num = (n: number) => new Intl.NumberFormat('zh-CN').format(n);
/** One time convention for the whole page (#lib/format/time.ts): the reader's zone, its UTC offset stated. */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'zh-CN');
const kib = (bytes: number) =>
	bytes < 1024
		? `${bytes} 字节`
		: `${new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(bytes / 1024)} KiB`;

export const showcaseZh: ShowcaseMessages = {
	nav: { cases: '案例' },

	landing: {
		what: '签名之前，用大白话看懂钱包要你签的东西。',
		scan: '扫码',
		scanHint: '接收另一台设备屏幕上显示的请求',
		privacy: '不连接钱包，也不要私钥；检查时会发送请求里的地址去读链上数据',
		dataLink: '数据去向',
		howTitle: '怎么用',
		steps: ['在钱包里复制请求', '粘贴或扫码', '看清它做什么'],
		principle: '事实、模拟、声明、推断分开说；不判断是否安全。',
		examplesTitle: '例子',
		examples: [
			['send-usdc', '发送 USDC'],
			['uniswap-swap', 'Uniswap 兑换'],
			['bybit-2025', 'Bybit 2025']
		] as [string, string][],
		allCases: '全部案例',
		shelfIncidents: '过往事故',
		shelfEveryday: '常见操作'
	},

	cases: {
		metaTitle: '案例 · Elume',
		description: '经典签名事故与常见操作：原始请求与 Elume 的解读并排对照，来自存档的报告。',
		title: '案例',
		lede: '真实的签名请求，配上存档的 Elume 解读；构造的会标明“示例”。',
		filters: '显示',
		filter: { everyday: '常见操作', incident: '经典事故' },
		open: '打开',
		example: '示例（构造）',
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? `，${example}` : ''}：${line}${when ? `日期：${when}。` : ''}`,
		back: '全部案例'
	},

	case: {
		metaTitle: (title: string) => `${title} · Elume 案例`,
		recordingTitle: '这份存档',
		rawTitle: '签名时的原始请求',
		rawSub: '钱包被要求签名的原文。某个钱包当时具体怎么显示它，这里没有记录。',
		rawVerbatim: '原文',
		rawUnfold: '展开完整请求',
		rawFold: '收起',
		rawUnfolded: '展开的类型化数据',
		rawUnfoldedNote: '同一条消息，只是为了阅读重新缩进：把 params[1] 解析后再打印。',
		elumeTitle: 'Elume 的解读',
		elumeSub: '已经存档，打开即看；“在同一区块上重新运行”会现在实时读取链上数据，再运行一次。',
		mode: '视图',
		simple: '简明',
		pro: '专业',
		sourcesTitle: '来源与细节',
		happenedTitle: '发生了什么',
		usedForTitle: '常见用途：',
		labelGap: '',
		fields: {
			date: '日期',
			who: '事件',
			chain: '链',
			loss: '损失',
			noLoss: '事故记录中没有给出',
			sources: '来源',
			tx: '交易',
			attribution: '与事故的关联依据'
		},
		attribution: {
			published: '来源公布了这笔交易，并已在链上确认',
			matched: '按日期、代币和金额匹配；没有来源公布过这笔交易',
			weak: '只按月份、代币、签名类型和大致金额匹配；没有来源公布过这笔交易'
		} as Record<string, string>,
		readingShows: 'Elume 的解读中有：',
		readingMissing: (titles: string[]) =>
			`这份存档的解读中没有：${titles.map((t) => `“${t}”`).join('、')}。`,
		readingNote:
			'这些条目是事后挑出来的。新的攻击可能依赖别的东西，普通请求也可能出现同样的条目：Elume 只做说明，不做判断。',
		devTitle: '给开发者：这个请求是如何重建的',
		rebuild: '重建校验',
		signerNote: '签名者',
		notKnowable: '仅凭请求本身无法知道的',
		sourceOf: '取自',
		source: {
			corpus: (name: string, entry: string | null) =>
				`Elume 的测试语料（${name}${entry ? `，条目 ${entry}` : ''}）`,
			examples: (note: string | null) =>
				`Elume 的示例${note ? `（${note === 'constructed' ? '构造的' : note.replace(/^adversarial /, '对抗样例 ')}）` : ''}`,
			mined: (hash: string, block: number) =>
				`已上链的交易 ${hash}（区块 ${num(block)}），按发送方钱包当时发出的 eth_sendTransaction 重建`,
			permit2: (hash: string, block: number) =>
				`Universal Router 交易 ${hash}（区块 ${num(block)}）里的 PERMIT2_PERMIT 命令，按所有者签署的类型化数据重建；它携带的签名在这里没有重新核验`,
			filled: (hash: string, block: number, file: string) =>
				`已在交易 ${hash}（区块 ${num(block)}）中成交，依据 ${file}`,
			join: (a: string, b: string) => `${a}；${b}`
		},
		constructed: '语料库中构造的示例，不是链上见过的请求。',
		recorded: (when: string) => `存档于 ${dateTime(when)}`,
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`这份报告存档于 ${dateTime(when)}${block != null ? `，用的是区块 ${num(block)} ${tx ? '中这笔交易之前' : ''}的链上状态` : ''}。按“在同一区块上重新运行”，可以现在在同一个区块上重新检查这个请求。`,
		techTitle: '技术细节',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}，按服务器的方式运行（不在本地编译源码，采用渠道的验证结果）；时限 ${deadline} 秒，最多 ${requests} 次请求`,
		stateTx: (block: number, index: number) =>
			`区块 ${num(block)} 第 ${num(index)} 笔交易（就是这笔）执行前的状态`,
		stateBlock: (block: number, missing: number) =>
			missing
				? `区块 ${num(block)} 开始时的状态，不含这笔之前的 ${num(missing)} 笔交易`
				: `区块 ${num(block)} 开始时的状态`,
		stateAfter: (block: number) => `区块 ${num(block)} 结束时的状态`,
		stateNone: '没有读取链上状态',
		contractsNow:
			'这份解读里的合约信息（名称、源码、代理当前运行的代码）读的是今天的链上状态，而不是那个区块时的。',
		notIncidentPosition: '不是事故发生时的位置',
		aboutRecording: '关于这份存档',
		whyNoTx: (method: string, chain: string) =>
			`Elume 询问的节点对这笔交易的 ${method} 返回了空（${chain}），所以读不到它之前的状态；改为在它所在区块开始时的状态上运行并存档。`,
		whyPartial: (n: number, hosts: string[]) =>
			`被要求回放（trace）这个区块的节点都没能做到${hosts.length ? `（${hosts.join('、')}）` : ''}，所以这个状态里没有算入这个区块里更早的 ${num(n)} 笔交易。`,
		whyOther: '用不了事故发生时的位置；核心给出的原因见下面原文。',
		original: '原文',
		engine: '引擎',
		runLive: '在同一区块上重新运行',
		runLiveHint:
			'现在重新模拟同一个请求：实时读取同一区块（同一笔交易之前）的链上状态，而不是用这份存档。',
		showCode: '发到另一台设备',
		copyRequest: '复制请求',
		copied: '已复制',
		notRecorded: '这个案例还没有存档的报告。',
		failed: (why: string) => `无法读取存档的报告：${why}`
	},

	scan: {
		metaTitle: '扫码接收请求 · Elume',
		description: '通过 Lumen Code 从另一块屏幕接收签名请求，然后检查它。摄像头画面不会离开本页面。',
		title: '扫码接收请求',
		back: '返回',
		lede: '对准另一台设备屏幕上的动态码；画面只在本页里读取，不会上传。',
		privacyTitle: '打开摄像头之前',
		privacy: [
			'浏览器会请求摄像头权限。Elume 只用它来读取另一块屏幕上的码。',
			'所有解码都在本页面里完成。任何图像、请求的任何一个字节都不会被发送出去。',
			'收到的文本会先给你看。在你确认之前，不会做任何检查。'
		],
		start: '打开摄像头',
		fromFile: '改用视频文件',
		fromFileHint: '一段录屏，或用手机拍下的 Lumen Code 视频。',
		stop: '停止',
		again: '重新扫码',
		starting: '正在打开摄像头…',
		aim: '把摄像头对准码，让它完整出现在画面里；宁可靠近一些，也不要倾斜。',
		seen: '已找到码：正在接收…',
		notSeen: '正在寻找码…',
		progress: (got: number, need: number | null) =>
			need
				? `已收到 ${num(got)} 个数据包，约需 ${num(need)} 个`
				: `已收到 ${num(got)} 个数据包，正在确认总大小`,
		percent: (p: number) => `${p}%`,
		restarted: '文件校验未通过，传输已自动重新开始（很少见）。',
		stats: (frames: number, ms: number) => `已读取 ${num(frames)} 帧 · 每帧 ${ms} 毫秒`,
		denied: '摄像头权限未被允许。你可以在浏览器的网站设置中允许，或者改用录好的视频。',
		noCamera: '没有找到摄像头。你可以改用录好的视频。',
		unsupported:
			'这个浏览器无法在这里打开摄像头（页面必须通过 https 或 localhost 访问）。你可以改用录好的视频。',
		failedCamera: (why: string) => `无法打开摄像头：${why}`,
		receivedTitle: '已收到',
		receivedLede: '下面就是收到的原文。确认这是你要发送的请求，再检查它。',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method} · ${kib(bytes)}${name ? ` · 发送名为“${name}”` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `链 ${chain}` : '', at ? `状态位置 ${at}` : ''].filter(Boolean).join(' · '),
		inspect: '检查这个请求',
		refusedTitle: '这不是签名请求',
		problem: {
			empty: '没有收到任何内容。',
			'too-large': (bytes: number) =>
				`发送方声明的大小为 ${kib(bytes)}；请求最多 1 MiB，因此没有接收。`,
			'not-text': '收到的内容不是 UTF-8 文本，所以不是 JSON-RPC 请求。',
			'not-json': '收到的是文本，但不是 JSON。',
			'not-request': '收到的是 JSON，但不是 JSON-RPC 请求（没有 "method"）。',
			method: (method: string) =>
				`“${method}”不是 Elume 能读取的请求方法（eth_sendTransaction、eth_signTypedData_v4、personal_sign、eth_sendUserOperation…）。`,
			params: '这个请求没有可读取的 params。'
		},
		helpTitle: '如何把请求发到这里',
		help: [
			'在另一台设备上打开 Elume 的一个案例，选择“发到另一台设备”。',
			'或者打开 lumencode.link/send，粘贴请求文本，显示它的码。',
			'从电脑到手机也一样：在电脑上显示码，在手机上打开这个页面。'
		],
		sendLink: 'lumencode.link/send',
		protocol: 'Lumen Code 是一个开放协议（MIT 许可）；本页使用它的参考接收器。'
	},

	show: {
		title: '显示为 Lumen Code',
		lede: 'Lumen Code 用一块不断变化的彩色方格，把数据从一块屏幕传给一台摄像头。在另一台设备上打开 elume.dev/scan，把摄像头对准这里：请求不经网络、无需账户就能传过去。',
		close: '关闭',
		paused: '已暂停',
		pause: '暂停',
		resume: '继续',
		size: (bytes: number) => `正在发送 ${kib(bytes)}`,
		reduced: '这个码会不断变化：它正是靠变化来传输数据的。只在这个对话框打开时运行。',
		failed: '这个请求太大，无法在这里显示为码。'
	},

	items: {
		'bybit-2025': {
			title: 'Bybit 冷钱包',
			verb: 'Safe 交易',
			asset: 'Safe 本身',
			line: '一笔通过 DELEGATECALL 调用另一个合约的 Safe 交易：那段代码会以 Safe 自身的身份运行。',
			usedFor: null,
			happened:
				'签名者在被攻破的 Safe{Wallet} 界面里看到的是一笔普通转账，签下的却是一个 DELEGATECALL 攻击者合约的 SafeTx；该合约的 transfer() 改写了 Safe 的实现合约，钱包随后被清空。',
			loss: '约 14–15 亿美元',
			name: 'Bybit 冷钱包',
			cardTitle: 'Safe 被换掉了背后的代码 · Bybit 2025',
			cardLine: '他们以为在批准一笔普通转账；签名实际允许另一段代码接管整个多签钱包。'
		},
		'curve-dns-approve-2022': {
			title: 'Curve 前端劫持',
			verb: '授权',
			asset: 'USDC',
			line: '被劫持的项目网站请求的一笔无上限 USDC 授权。',
			usedFor: null,
			happened: '一笔授予攻击者合约的无上限 USDC 授权。',
			loss: '约 57 万美元',
			name: 'Curve 前端劫持（无上限授权）',
			cardTitle: '把 USDC 无上限交给陌生地址 · Curve 2022',
			cardLine: '被劫持的网站请求了一笔无上限授权。'
		},
		'pepe-permit2-batch-2024': {
			title: 'Permit2 批量签名（PEPE、APU）',
			verb: '签署许可',
			asset: 'PEPE、APU',
			line: '一个链下签名：两种代币的无上限 Permit2 额度，永不过期。',
			usedFor: null,
			happened:
				'一个 Permit2 PermitBatch，以最大的数额和最长的期限授权给盗币者的地址。这个地址在区块 20957741（事故交易所在区块）之前没有代码，之后才有合约：报告读的是该区块的父区块状态，读到“没有代码”，对那个状态而言是对的。',
			loss: '约 139 万美元',
			name: 'Permit2 PermitBatch 钓鱼（PEPE、APU）',
			cardTitle: '一个签名，两种代币永久敞开 · PEPE 2024',
			cardLine: '一个链下签名，让另一个地址可以随时转走两种代币的全部余额。'
		},
		'kevin-rose-seaport-2023': {
			title: 'Kevin Rose 的 Seaport 订单',
			verb: '签署订单',
			asset: '{n} 件物品',
			line: '一个 Seaport 订单，几乎不换回任何东西就给出 {n} 件物品。',
			usedFor: null,
			happened: '一个 Seaport 1.1 订单，以总共 0.001 ETH 出让 40 个 NFT 和 WETH。',
			loss: '约 110–200 万美元的 NFT',
			name: 'Kevin Rose 的 Seaport 订单',
			cardTitle: '{n} 件物品几乎白送 · Kevin Rose 2023',
			cardLine: '一张市场挂单，几乎不换回任何东西就送出这些物品。'
		},
		'bayc-instagram-transfer-2022': {
			title: '无聊猿 Instagram 钓鱼',
			verb: '转出',
			asset: '一个 NFT',
			line: '一笔普通的 NFT 转账，在钓鱼链接上签下（项目的 Instagram 账号）。',
			usedFor: null,
			happened: '受害者自己把 NFT 转给了攻击者（safeTransferFrom）。',
			loss: '约 280 万美元',
			name: '无聊猿 Instagram 钓鱼',
			cardTitle: 'NFT 直接发给了陌生人 · BAYC 2022',
			cardLine: '一笔普通转账，在钓鱼链接上签下。'
		},
		'eip7702-batch-approve-2025': {
			title: 'EIP-7702 批量授权',
			verb: '授权 ×{n}',
			asset: '{n} 种代币',
			line: '一笔发往签名者自己的委托账户的交易，执行了 {n} 个无上限授权。',
			usedFor: null,
			happened:
				'一笔发往受害者自己的 EIP-7702 委托账户（MetaMask 的 delegator）的交易，批量执行了 10 个授予盗币者的无上限授权（九次 approve 和一次 increaseAllowance，每次针对另一种代币）。',
			loss: '约 14.6 万美元',
			name: 'EIP-7702 批量授权钓鱼',
			cardTitle: '一次给出 {n} 个无上限授权 · 2025',
			cardLine: '一笔发给签名者自己账户的交易，让陌生地址可以动用 {n} 种代币。'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital（Arbitrum）',
			verb: 'Safe 交易',
			asset: '协议合约',
			line: '一笔转移借贷池地址提供者（addresses provider）所有权的 Safe 交易。',
			usedFor: null,
			happened:
				'恶意软件向签名者显示的是一笔常规交易，而他们的硬件钱包签下的，是一个把借贷池地址提供者的所有权转给攻击者合约的 SafeTx；该合约随后升级了借贷池。',
			loss: '约 5000 万美元（含 BNB Chain）',
			name: 'Radiant Capital（Arbitrum）',
			cardTitle: '协议合约的所有权被交出 · Radiant 2024',
			cardLine: '看似例行的一笔 Safe 交易，把一个合约交给了新的所有者。'
		},
		'venus-update-delegate-2025': {
			title: 'Venus 用户（updateDelegate）',
			verb: '委托',
			asset: '借贷仓位',
			line: '一次调用，让另一个地址可以操作签名者的借贷仓位。',
			usedFor: null,
			happened:
				'被攻破的客户端把一次赎回（redeem）换成了 updateDelegate(attacker, true)，让攻击者可以用这个仓位借款并将其掏空。',
			loss: '约 1350 万美元',
			name: 'Venus 用户（updateDelegate）',
			cardTitle: '陌生地址可以操作你的借贷仓位 · Venus 2025',
			cardLine: '一次调用，让另一个地址在借贷协议里替你操作。'
		},
		'send-usdc': {
			title: '发送 USDC',
			verb: '转出',
			asset: 'USDC',
			line: '把稳定币转给另一个地址。',
			usedFor: '付款给别人，或把稳定币转到交易所、另一个钱包。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'send-eth': {
			title: '发送 ETH',
			verb: '转出',
			asset: 'ETH',
			line: '一笔普通的 ETH 转账，不涉及合约。',
			usedFor: '用 ETH 付款，或给另一个钱包充值。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: '为 Uniswap 授权 USDT',
			verb: '授权',
			asset: 'USDT',
			line: '允许 Uniswap 的授权合约之后动用你的 USDT。',
			usedFor: '在 Uniswap 等应用里第一次兑换某种代币前，需要做一次这一步。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswap-swap': {
			title: '在 Uniswap 兑换',
			verb: '兑换',
			asset: 'USDC → USDT',
			line: '一笔在 Uniswap 上的稳定币兑换。',
			usedFor: '按市场价把一种代币换成另一种。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'lido-stake': {
			title: '在 Lido 质押 ETH',
			verb: '质押',
			asset: 'ETH → stETH',
			line: '把 ETH 交给 Lido，换回 stETH。',
			usedFor:
				'把 ETH 交给 Lido 质押，拿回代表这份质押的 stETH。Elume 对这个调用没有自己的模型：卡片的标题取自 Lido DAO 发布的 ERC-7730 描述，并注明出处，旁边是模拟的结果。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'aave-borrow': {
			title: '在 Aave 借入 USDT',
			verb: '借入',
			asset: 'USDT',
			line: '从 Aave 借入 USDT，同时记下你欠的债。',
			usedFor:
				'用存进 Aave 的资产作抵押借入代币。Elume 对这个调用没有自己的模型：卡片的标题取自 Aave DAO 发布的 ERC-7730 描述，并注明出处，旁边是模拟的结果。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'okx-swap-fails': {
			title: '一笔会失败的兑换（OKX 路由）',
			verb: '兑换',
			asset: '代币',
			line: '能换到的数额低于你设定的最少数额，整笔会回滚。',
			usedFor:
				'通过一个兑换合约把一种代币换成另一种。下面的 AI 解释按它公开的源码说明它会怎样动用你的代币；模拟给出失败的原因：运行中收到的少于调用要求的最少数额。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'utb-swap-fails': {
			title: '一笔会失败的兑换（UTB 合约）',
			verb: '兑换',
			asset: '代币',
			line: '其中一次代币调用失败，整笔会回滚。',
			usedFor:
				'通过一个兑换合约把一种代币换成另一种。下面的 AI 解释按它公开的源码说明这次调用会怎样处理你的代币；运行在一次代币转账时失败，卡片原样引用了错误，Elume 没有确定这次转账为什么失败。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'permit2-signature': {
			title: '兑换前给 Uniswap 的授权签名',
			verb: '签署许可',
			asset: '一种代币',
			line: 'Uniswap 在兑换前请求的链下签名。',
			usedFor: '让 Uniswap 动用你的代币，而无需单独发一笔授权交易。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswapx-order': {
			title: 'UniswapX 订单',
			verb: '签署订单',
			asset: 'USDT → WETH',
			line: '一个签好的订单，由别人替你完成成交。',
			usedFor: '不必自己付 gas 也能兑换：成交方相互竞争来完成这张订单。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Safe 批量付款',
			verb: 'Safe 交易',
			asset: 'ETH',
			line: '一位所有者对一批共用 Safe 账户付款的签名。',
			usedFor: '团队和 DAO 从共同账户一次性向多人付款。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: '用以太坊登录',
			verb: '登录',
			asset: '一个网站',
			line: '一条登录消息：没有交易，也不涉及代币。',
			usedFor: '用钱包代替密码登录网站。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-revoke': {
			title: '撤销代币授权',
			verb: '撤销授权',
			asset: 'LBTC',
			line: '一个 Safe 把某个应用对代币的授权额度改回零。',
			usedFor: '不再使用某个应用时，收回它动用你代币的权限。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		userop: {
			title: '智能账户付款',
			verb: '转出',
			asset: 'USDC',
			line: '智能钱包发出的一笔 USDC 付款。',
			usedFor: '智能钱包（通行密钥、代付 gas）发送的是这种操作，而不是普通交易。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	} satisfies Record<string, CaseWords> as Record<string, CaseWords>
};
