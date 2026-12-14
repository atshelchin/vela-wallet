/**
 * 简明模式的中文：图示周围的几行字、网络选择、错误页和工具条。
 * 句子本身来自核心的 brief（src/lib/ui/brief/zh.ts）。
 */
import { say } from '#lib/locale/text/say.ts';
import type { SimpleMessages } from './types.ts';

export const simpleZh: SimpleMessages = {
	code: 'zh',
	mode: { label: '视图', simple: '简明', pro: '专业' },
	// No network set: "1 个主币", explained once in the caption ("主币：这条链的原生代币").
	native: (s) => (s ? `${s}（这条链的原生代币）` : '个主币'),
	nativeAlone: '主币',
	/** An array argument by its length ("3 items"). */
	arrayItems: (n) => say('zh', '{n} 项', { n }),
	tokenPending: '某种代币（正在读取名称）',
	kindPlain: {
		Transaction: '交易',
		'Typed data (EIP-712)': '签名消息',
		'Message (personal_sign)': '签名消息',
		'Raw signature (eth_sign)': '签名消息',
		'ERC-4337 user operation': '智能账户操作',
		'Batch of calls (EIP-5792)': '一批调用',
		'EIP-7702 authorization': 'EIP-7702 授权'
	},
	backToSimple: '回到简明',
	safeLater: {
		revoke: '签名本身不改变任何东西；Safe 执行后，这项授权被收回。',
		grant: '签名本身不改变任何东西；Safe 执行后，这项授权才生效。',
		control: '签名本身不改变任何东西；Safe 执行后，控制权才交出去。',
		moves: '签名本身不改变任何东西；Safe 执行后，资产才会转出。'
	},
	safe: 'Safe ',
	standing: {
		expired: (d) => `这张签名已经过期${d ? `（截止 ${d}）` : ''}，按现在的链上状态无法再使用。`,
		nonceUsed: '这张签名的 nonce（序号）已经被用过，按现在的链上状态无法再使用。',
		// The core's reason is English: in Chinese it stays in Pro.
		notYet: (why) => (why ? `这张签名现在还不会生效：${why}。` : '这张签名现在还不会生效。'),
		ignored: () => '这份委托授权会被网络忽略，不会生效（原因见下面）。',
		reasons: {
			NoApprovalToPermit2: '签名者还没有授权 Permit2 动用这个代币',
			NoApprovalToConduit: '卖出的东西还没有授权给 Seaport（或它的 conduit）',
			NotOwner: '签名的地址不是这些东西的主人',
			EarlierNonce: '还有 nonce 更早的签名没有用掉'
		},
		was: '它的内容：',
		ifEffective: '如果生效：',
		caption: {
			Expired: '已过期，无法再使用',
			NonceUsed: 'nonce 已用过，无法再使用',
			NotYetEffective: '现在还不会生效',
			Ignored: '会被网络忽略'
		}
	},
	skipped: (w) =>
		({
			simulated: '这次没有运行模拟（原因见专业模式）。',
			read: '这次没有从链上读取（原因见专业模式）。',
			checked: '这次没有检查合约（原因见专业模式）。',
			rendered: '这次没有用展示文件解读（原因见专业模式）。'
		})[w],
	moreItems: (n) => `另外还有 ${n} 件事`,
	fewer: '收起',
	watch: '要留意',
	moreArgs: (n) => `还有 ${n} 个参数`,
	watchMore: (n) => `还有 ${n} 条`,
	means: '这意味着什么',
	unsure: (n) => `还有 ${n} 件事 Elume 不确定`,
	failsCaption: '不会发生',
	unglossedUnknown: (n) => `其中 ${n} 件 Elume 还没有通俗说法，在专业模式里看`,
	signingMovesNothing: '签名这一步本身不转走资产',
	noBrief: '这份存档没有简明解读：存档时核心还没有提供。',
	unglossed: (n) =>
		n === 1 ? '还有一条 Elume 没有通俗说法的发现' : `还有 ${n} 条 Elume 没有通俗说法的发现`,
	checking: '还在核对，结果可能会变。',
	howKnown: 'Elume 是怎么知道的',
	raw: {
		raw: '原始请求',
		reading: 'Elume 的解读',
		label: '显示',
		formatted: '原样粘贴的内容，排版后便于阅读',
		expand: '展开',
		collapse: '收起',
		copy: '复制请求',
		typed: '展开的类型化数据',
		typedNote: '同一条消息，只是为了阅读重新缩进：把 params 中的类型化数据文本解析后再打印。',
		copyTyped: '复制类型化数据'
	},
	legend: { solid: '实线：交易上链时发生', dashed: '虚线：以后可能发生' },
	flow: {
		label: '谁得到什么',
		you: '你',
		yourAccount: '你的账户',
		yourAsset: (s) => `你的 ${s}`,
		ownedAsset: (o, s) => `${o} 的 ${s}`,
		someone: '某个地址',
		anyone: '任何成交方',
		newContract: '新合约',
		canUse: '可动用',
		unlimited: '无上限',
		upTo: (a) => `最多 ${a}`,
		forever: '没有到期时间',
		until: (d) => `有效至 ${d}`,
		once: '一次',
		control: '控制权',
		signIn: '登录',
		signature: '签名',
		call: '调用',
		deploy: '部署',
		revoke: '收回权限',
		about: '大约',
		atLeast: '至少',
		nothingMoves: '签名时不会有资产从你的钱包转出。',
		nothingMovesAccount: '运行时不会有资产从那个账户转出。',
		hookBefore: '成交前',
		hookAfter: '成交后',
		runsCode: '以自身身份运行它的代码',
		items: (n, k) => (k ? `${n} 件（${k} 个系列）` : `${n} 件`),
		knownCaption: {
			listed: '代码与它公开发布的一致',
			differs: '代码与记录的不一致',
			source: '名字来自合约源码',
			unnamed: 'Elume 不认识这个地址'
		}
	},
	network: {
		anyChain: '这份授权的链 ID 是 0：在账户 nonce 相符的任何网络上都有效。请选择要在哪个网络上模拟',
		ask: '这笔请求没有写明网络，选一个以便模拟',
		more: '更多',
		fewer: '收起',
		other: '其他',
		chainId: '链 ID',
		rpc: 'RPC 地址（可选）',
		run: '模拟',
		last: (name) => `上次用的：${name}`,
		useLast: (name) => `用 ${name} 模拟`,
		change: '换一个',
		chosen: (name) => `网络由你选择：${name}`,
		linked: (name) => `网络由你打开的链接设定：${name}`,
		recorded: (name) => `按存档时的网络：${name}`,
		badChain: '链 ID 是一个数字',
		search: '按名称或链 ID 查找网络',
		noMatch: '没有这个名称的网络；可在下面填链 ID',
		notListed: '这里没有？填网络的链 ID（钱包的网络设置里能看到）。',
		loading: '正在载入完整的网络列表；Elume 自带的网络已经可以搜到。',
		unreachable:
			'完整的网络列表没能载入，只在 Elume 自带的网络里搜索。其他网络请在下面填它的链 ID。',
		closest: '没有名称完全相符的网络，最接近的是：',
		testnet: '测试网',
		notRuled: (name) =>
			`Elume 没有 ${name} 自己的规则：模拟按以太坊当前的规则运行，并会写明这一点。`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: '这段请求不完整或已损坏',
				body: '它开头像是从钱包复制出来的请求，但读不到结尾。请重新完整复制。',
				whole: true
			},
			'Not a request': {
				title: '这不是一个请求',
				body: 'Elume 读的是钱包里复制出来的一笔交易或一份签名数据：一个写明 "method"（方法名）的 JSON 对象。',
				whole: true
			},
			'Not a signature request': {
				title: '这个方法不需要签名',
				body: '它不会请你签名或发送任何东西。Elume 能读交易、签名消息、消息和用户操作。'
			},
			'Malformed parameters': {
				title: '参数无法使用',
				body: '方法能认出来，但参数不完整或格式不对。'
			},
			'Not a request Elume reads': {
				title: 'Elume 认不出这个对象',
				body: '它没有 "method"，也不像一笔交易、一批调用（wallet_sendCalls）、EIP-712 签名数据、用户操作或 Safe 导出的交易。',
				whole: true
			},
			'This batch of calls cannot be read': {
				title: '这批调用读不了',
				body: '它像钱包的一批调用（wallet_sendCalls），但有一项不对。',
				whole: true
			},
			'More than one way to read it': {
				title: '这个对象有不止一种读法',
				body: '它没有写明是哪种请求，又同时符合几种格式，Elume 不替你猜。请粘贴写明方法（method）的完整请求。'
			},
			'Calldata only': {
				title: '这里只有合约调用的数据',
				body: '还缺它要发往的合约地址。填上地址，Elume 就按一笔交易来读；再填上签名者，还能模拟。',
				whole: true
			},
			'A raw transaction': {
				title: '这是一笔已签名的原始交易',
				body: '暂时还不能解读已签名的原始交易。请改为粘贴钱包里复制出来的交易数据（JSON）。'
			}
		},
		original: '详细原因（英文原文）',
		to: '发往（合约地址）',
		from: '签名者（可选，用于模拟）',
		wrap: '按交易读取',
		badAddress: '地址是 0x 加 40 位十六进制',
		example: '看一个例子',
		selector: (s) => `它以函数编号 ${s} 开头。`,
		arg: (n) => `第 ${n} 个参数`,
		decoded: (sig, from) =>
			`按${from}，它读作 ${sig}（不知道发给哪个合约，就不知道它实际做什么）：`,
		standing: {
			Reproduced: '在这里复现的合约源码',
			Channel: '合约公开的接口说明',
			Database: '函数签名数据库（同一个编号可能对应别的函数）',
			ListedCode: 'Elume 收录的协议代码'
		},
		notRequest: {
			address: {
				title: '这是一个地址，不是签名请求',
				body: '单独一个地址里没有要签的东西，所以这里没有可读的内容。'
			},
			key: {
				title: '这看起来像私钥',
				body: '这是 64 位十六进制数，前面没有 0x，私钥通常就是这个样子。如果这是私钥，不要粘贴到任何地方，这里也不要：谁拿到它，谁就能控制这个账户。Elume 从不需要私钥，这段内容也没有发送到任何地方。',
				lookup: '这是交易哈希，按哈希查询'
			},
			oddHex: {
				title: '这段十六进制不完整',
				body: '它的位数是奇数，而每个字节占两位：有一部分缺了。请重新完整复制。'
			},
			text: {
				title: '这是一段文字，不是从钱包复制的请求',
				body: '如果有网站让你把这段文字作为消息来签名，Elume 可以按这条消息来读。',
				signer: '被要求签名的账户（你的地址）',
				signerNamed: '这段文字里写着这个地址；如果要签名的是别的账户，请改掉。',
				inspect: '按待签名的消息检查',
				developers: '开发者参考：它不是 JSON、十六进制、交易哈希，也不是区块浏览器链接。'
			},
			reads:
				'Elume 读的是：从钱包复制出来的请求、交易哈希（0x 加 64 位十六进制），或区块浏览器上某笔交易的链接。'
		}
	},
	glossary: { close: '收起', terms: '这里的术语：' },
	copyJson: '复制报告 JSON',
	block: (n) => `按区块 ${n} 之后的状态`,
	blockBefore: (b, i, p) =>
		i === 0
			? `按区块 ${b} 的第一笔交易之前的状态${p ? `；父区块 ${p}` : ''}`
			: `按区块 ${b} 中第 ${i + 1} 笔交易（索引 ${i}）之前的状态${p ? `；父区块 ${p}` : ''}`,
	jsonCopied: '已复制',
	jsonWhat: '报告 JSON'
};
