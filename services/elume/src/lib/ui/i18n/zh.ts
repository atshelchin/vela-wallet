/**
 * 中文。必须与 en.ts 的键完全一致（类型 `Messages` 会检查）。
 * 核心生成的陈述（标题、细节、依据说明）不在这里翻译：它们按英文原文显示，并标注“原文”。
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import type { Messages, TemplateWords } from './en.ts';
import { dateFor, pluralFor } from './format.ts';

const p = pluralFor('zh-CN');
const d = dateFor('zh-CN');

type Template = (item: GistItem, w: TemplateWords) => TicketLine[];

type Leg = { amount: GistItem['amount']; asset: GistItem['asset'] };
const value = (leg: Leg, w: TemplateWords, lead: string[] = []): GistPart[] => {
	const a = leg.amount;
	return [
		...lead.map((text) => ({ t: 'word' as const, text })),
		...(a?.at_least && !lead.length ? [{ t: 'word' as const, text: '至少' }] : []),
		...(a?.at_most && !lead.length ? [{ t: 'word' as const, text: '最多' }] : []),
		...(a?.increase ? [{ t: 'word' as const, text: '+' }] : []),
		...(a ? [{ t: 'amount' as const, amount: a, text: w.amount(a) }] : []),
		...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
		...(a?.raw && !a.unlimited ? [{ t: 'note' as const, text: '原始单位' }] : [])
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
/** `sign`: a balance change reads as one ("− 1 ETH", "+ 207.48 USDC"). */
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

/** One leg as a label–value row: the amount and asset, with no lead word (the label says it). */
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
							? [{ t: 'note' as const, text: '原始单位' }]
							: [])
					]
				}
			]
		: [];

/** A swap's bound (least return, quote) as a row; `*` when its unit is assumed. */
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
	Send: simple('发送', '−'),
	Receive: simple('收到', '+'),
	Allow: simple('授权'),
	AllowOnce: simple('一次性授权'),
	AllowAll: simple('全部授权'),
	Revoke: simple('撤销授权'),
	Order: (i, w) => [
		action('挂单交易'),
		...rowLine(i.amount?.at_most ? '最多付出' : '付出', i, w),
		...(i.counter
			? rowLine(
					`${i.counter_for_all ? '共' : ''}${i.counter.amount?.at_least ? '至少得到' : '得到'}`,
					i.counter,
					w
				)
			: []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	],
	Delegate: simple('委托账户'),
	Control: (i, w) => [
		...viaLine(i, w),
		action('交出控制权'),
		...accountLine(i, w, '对象'),
		...partyLine(i.party, w),
		...untilLine(i, w)
	],
	Execute: simple('执行'),
	Deploy: simple('部署合约'),
	SignMessage: simple('签署消息'),
	SignIn: (i, w) => simple('登录')(signInUntil(i), w),
	Call: simple('调用'),
	NoMovement: simple('没有资产转移'),
	Hook: simple('执行调用'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('兑换'),
		...rowLine('付出', i, w),
		...(i.counter ? rowLine('得到', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [{ line: 'caption' as const, parts: [{ t: 'note' as const, text: '按当前链上状态模拟' }] }]
			: []),
		...boundRow(i, i.counter_min, '最少收到', w),
		...boundRow(i, i.counter_quoted, '报价', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [
							{ t: 'note' as const, text: `* 假定该数值以 ${i.counter?.asset?.symbol ?? ''} 计` }
						]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

const roles: Record<GistRole, string> = {
	Recipient: '给',
	Sender: '来自',
	Spender: '给',
	Operator: '给',
	Delegate: '给',
	Verifier: '合约',
	Target: '合约',
	Site: '网站',
	Controller: '给',
	Via: '经由'
};

export const zh: Messages = {
	meta: {
		originalShort: '原文',
		original: '原文（English）',
		language: '语言',
		offer: '用简体中文阅读本页',
		offerDismiss: '不用了'
	},
	common: {
		// "复制 0x740c…", "复制链接": a space before a Latin word or a number, none before Chinese.
		copy: (what: string) => `复制${/^[\w(]/.test(what) ? ' ' : ''}${what}`,
		copied: (what: string) => `已复制${/^[\w(]/.test(what) ? ' ' : ''}${what}`,
		copyFailed: '无法复制：浏览器拒绝访问剪贴板',
		value: '值',
		address: '地址',
		token: '代币',
		account: '账户',
		callData: '调用数据',
		hookTarget: 'hook 目标',
		slot: '存储槽',
		code: '代码',
		link: '链接',
		none: '无。',
		enlargeIcon: '放大头像',
		close: '收起',
		whole: '全文',
		less: '收起',
		escapes: '含不可见字符，已显示为转义',
		blankLines: (n: number) => `［此处折叠了 ${n} 个空行］`,
		blankSpaces: (n: number) => `［此处折叠了 ${n} 个空格］`,
		foldedAttempts: '问到的节点都没能完成',
		foldedDetail: '技术细节',
		you: '你'
	},
	nav: {
		skip: '跳到正文',
		home: 'Elume 首页',
		main: '主导航',
		inspect: '检查',
		docs: '开发者',
		account: '账户',
		accountOf: '账户：',
		theme: (which: 'system' | 'light' | 'dark') =>
			`主题：${{ system: '跟随系统', light: '浅色', dark: '深色' }[which]}。切换主题`,
		footer: '页脚',
		principle: '签之前，先看懂它会做什么。'
	},
	basis: {
		tag: {
			Verified: '已核验',
			Rpc: 'RPC，未证明',
			Claim: '声明',
			Simulated: '模拟',
			Inference: '推断',
			Inconclusive: '无法确定'
		},
		short: {
			Inconclusive: '不确定'
		},
		meaning: {
			Verified: '在这里计算或核对过：来自请求本身，或来自经过核对的数据（哈希、解码、编译）。',
			Rpc: '节点关于链上状态的回答。未经证明：节点可能出错，也可能说谎。',
			Claim: '第三方的说法：源码渠道、描述文件注册表、代币自己的事件。按其所说采用。',
			Simulated: '在指定区块的状态上用 revm 运行请求观察到的结果。是这些条件下的结果，不是承诺。',
			Inference: 'Elume 根据形状、选择器或惯例作出的解读。本质上不确定，并如实标明。',
			Inconclusive: '这里无法确定，并给出原因。绝不等于“没有”。'
		}
	},
	kind: {
		Transaction: '交易',
		// The same words as Simple's caption, with the standard where Pro needs it.
		'Batch of calls (EIP-5792)': '一批调用',
		'Typed data (EIP-712)': '签名消息（EIP-712）',
		'Message (personal_sign)': '签名消息（personal_sign）',
		'Raw signature (eth_sign)': '签名消息（eth_sign）',
		'ERC-4337 user operation': '智能账户操作',
		'EIP-7702 authorization': 'EIP-7702 授权'
	},
	chain: (id: string) => `链 ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `${p.number(n)} 项`,
		unlimited: '无上限',
		never: '永不过期',
		usable: (when: string) => `签名可用至 ${when}`,
		until: (when: string) => `有效至 ${when}`,
		native: '原生币',
		fromAccount: '从账户',
		hook: (phase: string) =>
			phase === 'pre' ? '通过钩子，成交之前' : phase === 'post' ? '通过钩子，成交之后' : '通过钩子'
	},
	ticket: {
		notReduced: 'Elume 无法把它归纳为一个简单动作',
		editRequest: '编辑请求',
		copyAddress: (address: string) => `复制地址 ${address}`
	},
	amount: {
		what: '数额',
		copy: (value: string) => `复制 ${value}`
	},
	identity: {
		KnownProtocol: 'Elume 收录的地址名称',
		ContractName: '合约自己的名字，来自已核验的源码',
		Ens: '这个地址对应的 ENS 名称',
		SelfDeclared: '它给自己起的名字：任何人都能用任何名字',
		ExplorerName: '区块浏览器给它的名字：是浏览器的说法，这里没有核对',
		unnamed: '无名称'
	},
	details: {
		compare: '与钱包核对',
		compareLede:
			'钱包的确认界面上应显示与这里完全一致的值。网页可能给 Elume 看一个请求、给钱包另一个：任何一个值不同就能看出来。',
		compareTechnical:
			'如果钱包还显示技术字段（例如 MetaMask 的高级详情、Rabby 的“查看原始数据”，或硬件钱包的屏幕），这些也必须一致：',
		compareKey: {
			network: '网络',
			from: '签名者',
			to: '目标地址',
			value: '金额',
			calldata: '调用数据',
			selector: '函数选择器',
			verifying: '验证合约',
			domain: '签名域名称',
			primaryType: '主类型',
			separator: '域哈希（Domain Hash）',
			messageHash: '消息哈希',
			digest: '签名摘要',
			digestPrefixed: '签名摘要（钱包加上消息前缀时）',
			digestRaw: '签名摘要（钱包按原样签这些字节时）',
			entryPoint: 'EntryPoint',
			nonce: 'nonce',
			data: '签署的数据',
			callTo: '目标地址',
			callValue: '金额'
		},
		/** 一批调用中的第几个调用，放在行标签前（“调用 2 · 目标地址”）。 */
		compareCall: (n: number) => `调用 ${n}`,
		/** 一批调用的行下面：钱包的升级提示是什么意思。 */
		compareUpgrade:
			'如果钱包说要把你的账户切换为智能账户，那是它执行这批调用的方式：这是对你账户的另一项改动，不在这笔请求里。',
		notSet: '未设置'
	},
	report: {
		stale: '这个结果产生之后，请求或设置已经改变。请重新检查以更新。',
		classification: '分类',
		classificationPrefix: '分类：',
		copyLink: '复制链接',
		linkCopied: '链接已复制',
		atBlock: (n: string) => `按历史区块 ${p.number(Number(n))} 模拟`,
		atTx: (hash: string) =>
			`按交易 ${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash} 之前的历史状态模拟`,
		atClear: '清除历史区块，按最新状态重新运行',
		sections: '报告各部分',
		part: {
			signing: '你正在签署什么',
			sent: '发送的是什么',
			now: '现在会发生什么',
			later: '它让别人以后可以做什么',
			unknown: '仍然未知的内容',
			evidence: '证据'
		},
		nextShare: (n: number) => `以下 ${n} 项：`,
		stillChecking: (sections: string[]) =>
			`仍在检查：${sections.join(' · ')}。各部分会在得到回答后陆续填入。`,
		factsFromRequest: '从请求中读到的事实',
		whatIsSigned: '签署的是什么',
		notComputed: '未计算（见下文）。',
		descriptorSays: 'ERC-7730 描述文件的说法',
		noRendering: '没有渲染结果。',
		seeWhy: '在证据中查看原因',
		inferences: '推断（不确定）',
		effects: '效果（请求会做什么）',
		simulation: '模拟',
		nowEmpty:
			'这份报告没有列出效果，也没有对这个请求进行模拟。这并不表示它什么都不做：请看仍然未知的内容。',
		permissions: '授予的权限',
		noneInterpreted: '未作解读：见下方无法确定的内容。',
		chainShows: '链上状态显示的情况',
		hooks: '订单的 app data 中列出的 hook',
		hookBefore: '交易之前：',
		hookAfter: '交易之后：',
		hookLine: (gas: string) => `Gas 上限 ${gas}；调用数据`,
		hookFrom: (dapp: string) => `；来自 ${dapp}`,
		risks: '潜在风险',
		noRisks: '目前没有发现。这并不表示这个请求是安全的。',
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'目前还没有列出潜在风险。',
				notFinished.length ? `尚未完成：${notFinished.join('；')}。` : '',
				notChecked.length ? `未检查：${notChecked.join('；')}。` : '',
				'这并不表示这个请求是安全的。'
			]
				.filter(Boolean)
				.join(''),
		unknownLede: '报告中所有无法确定的内容，从每个部分汇集于此。每一项也保留在证据中原来的位置。',
		notFinished: '尚未完成',
		notCheckedHeading: '未检查',
		undetermined: '未确定、无法确定或未建模',
		nothingUnknown:
			'这份报告没有任何部分标记为未确定或无法确定。这并不表示一切都已知：请阅读适用范围。',
		evidenceLede: '核心生成的报告各部分的完整内容。上面的每一条陈述都来自其中之一。',
		expandAll: '全部展开',
		collapseAll: '全部收起',
		request: '请求',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				`${p.number(facts)} 条事实`,
				risks > 0 ? `${p.number(risks)} 项潜在风险` : '',
				effects > 0 ? `${p.number(effects)} 项效果` : '',
				`${p.number(inferences)} 条推断`
			]
				.filter(Boolean)
				.join(' · '),
		showInEvidence: '在证据中查看：',
		notRun: {
			noChainChecked: '未检查：请求没有指明链。',
			noChainRendered: '未渲染：请求没有指明链。',
			noChainSimulated: '未模拟：请求没有指明链。',
			noChainRead: '未读取：请求没有指明链。',
			skippedSimulation: (why: string) => `未模拟：${why}。`,
			skippedChain: (why: string) => `未读取：${why}。`,
			hint: '在上方填入链 ID，然后重新检查。',
			hintEmbed: '随请求一起传入链 ID。'
		},
		panel: {
			signature: '这个签名允许什么',
			simulation: '模拟',
			chain: '从链上读取',
			appData: '订单的 app data',
			readable: (title: string) => `ERC-7730 · ${title}`
		}
	},
	findings: {
		risks: '潜在风险',
		noRisks: '目前没有发现。这并不表示这个请求是安全的。',
		effects: '效果（请求会做什么）',
		inferences: '推断（不确定）',
		factsContract: '关于这个合约确定的事实',
		factsDescriptor: '关于描述文件的事实',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				`${p.number(facts)} 条事实`,
				risks > 0 ? `${p.number(risks)} 项潜在风险` : '',
				inferences > 0 ? `${p.number(inferences)} 条推断` : ''
			].filter(Boolean),
		notCheckedContract: '未检查：请求没有指明链。在上方填入链 ID，然后重新检查。',
		notRenderedReadable: '未渲染：请求没有指明链。在上方填入链 ID，然后重新检查。',
		readableMeta: (intent: string) => `“${intent}” · 描述文件的说法`,
		noRendering: '没有渲染结果'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'签署的是什么',
				grants > 0 ? `${p.number(grants)} 项权限` : '',
				chain ? '从链上读取' : '',
				appData ? '订单的 app data' : '',
				unknowns ? '无法确定的内容' : ''
			].filter(Boolean),
		signed: '签署的是什么',
		notComputed: '未计算（见下文）。',
		grants: '授予的权限',
		noneInterpreted: '未作解读：见下方无法确定的内容。',
		risks: '潜在风险（从消息中读出）',
		noRisks: '消息中没有发现。这并不表示签署它是安全的。',
		chain: '从链上读取（未证明）',
		notRead: (why: string) => `未读取：${why}。`,
		chainFindings: '链上状态显示的情况',
		nothingStops: '没有发现阻止它被使用的情况。',
		appData: '订单的 app data（签名中的 appData 哈希所指的文档）',
		askedOutside: '向外部查询',
		before: '交易之前',
		after: '交易之后',
		appRisks: '潜在风险（从 app data 中读出）',
		undetermined: '未确定',
		effects: '被批准调用的效果（它会做什么，本身不是风险）',
		unknowns: '这里无法确定的内容',
		nothingListed: '没有列出。'
	},
	simulation: {
		notSimulated: '未模拟',
		notSimulatedNoChain: '未模拟：没有链',
		skipped: (why: string) => `未模拟：${why}。`,
		noChain: '未模拟：请求没有指明链。在上方填入链 ID，然后重新检查。',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'运行方式',
				`${p.number(observed)} 项余额变化`,
				`${p.number(movements)} 个代币事件`,
				storage > 0 ? `${p.number(storage)} 项存储变化` : '',
				created > 0 ? `创建了 ${p.number(created)} 个合约` : ''
			]
				.filter(Boolean)
				.join(' · '),
		howItRan: '运行方式',
		problems: '观察到的问题',
		noProblems: '这次运行中没有观察到。',
		observed: '余额变化（在模拟状态中观察到）',
		noObserved: '没有观察到余额变化。',
		movements: '代币转移（按代币自己的事件）',
		noMovements: '没有标准代币事件。',
		storage: '存储变化（在模拟状态中）',
		created: '创建的合约（按模拟运行）',
		heuristics: '启发式提示（值得一看的模式，不是结论）',
		noHeuristics: '没有匹配的模式。这并不表示这个请求是安全的。',
		unsupported: '未模拟或近似处理的部分',
		noUnsupported: '除下方列出的限制外没有其他。',
		inferences: '假设，以及模拟无法保证的内容',
		col: {
			account: '账户',
			asset: '资产',
			change: '变化',
			readFrom: '读取自',
			event: '事件',
			from: '从',
			to: '到',
			amount: '数量',
			slot: '存储槽',
			before: '之前',
			after: '之后',
			holds: '存储的内容',
			address: '地址',
			how: '方式',
			result: '结果'
		},
		you: '（你）',
		notKnown: '未知',
		notDerived: '未推导',
		token: '代币',
		from: '从',
		to: '到',
		more: '存储变化和创建的合约，见模拟证据'
	},
	args: {
		standing: {
			Reproduced: {
				label: '参数，用复现的 ABI 解码',
				note: '按合约自己的类型读出的字节。调用实际做什么，由它的代码决定。'
			},
			Channel: {
				label: '参数，用源码渠道提供的 ABI 解码（未复现）',
				note: '类型和名称是该渠道的说法。'
			},
			Database: {
				label: '参数（如果函数就是这个数据库中的签名）',
				note: '来自 4byte，没有参数名：这个选择器可能属于另一个签名。'
			},
			ListedCode: {
				label: '参数（按 Elume 收录的这个协议的接口解读）',
				note: '这里的代码与该协议记录的一致，所以它的接口适用。'
			}
		},
		none: '没有参数。',
		name: '名称',
		type: '类型',
		value: '值'
	},
	rendering: {
		standing: {
			Attested: {
				label: '描述文件的说法，有你信任的审计方背书',
				note: '背书担保的是描述文件，不是这个请求或其结果。'
			},
			Unattested: {
				label: '预览：描述文件的说法，没有你信任的审计方背书',
				note: '任何人都能向注册表提交描述文件。请把它当作声明来读。'
			},
			Template: {
				label: '推断：Elume 的 ERC-20 模板，按函数选择器选用',
				note: '未确认该合约的行为与标准代币一致。'
			}
		}
	},
	form: {
		// Also the home page's placeholder (plain text): a word joiner keeps "EIP-" with "7702".
		request: '从钱包里复制出来的交易、签名请求或 EIP-\u20607702 授权',
		// A word joiner (U+2060) after the hyphen: a placeholder is plain text, and a CJK line may
		// otherwise break "EIP-" from "7702".
		placeholder:
			'粘贴钱包要你签署的内容（一笔交易、一个签名请求、一份 EIP-\u20607702 授权），或交易哈希、区块浏览器链接',
		local: '不连接钱包，也不要私钥。检查时，请求里的地址和调用会发给这些服务',
		examplesLink: '看示例 →',
		/**
		 * 怎么从钱包复制请求（按各钱包源码核实，2026-11-21）：钱包自己的文字原样照抄；每个最多四步；说明复制内容里没有什么。
		 */
		guide: {
			ask: '怎么从钱包复制请求？',
			sent: '已经发出的交易？粘贴它的交易哈希，或它在区块浏览器（Etherscan、Blockscout、OKLink 等）上的页面链接：Elume 会从链上读取它，按上链前的状态或假设现在发送来分析。',
			hide: '收起',
			pick: '你的钱包',
			transaction: '一笔交易',
			signature: '一个签名',
			missing: '复制内容里缺少什么：',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'点右上角的滑块图标（“显示高级信息”）；之后的确认会一直保持打开。',
						'滚动到“数据”一栏。',
						'点“数据”一行的复制图标：复制的是完整的调用数据（MetaMask 解不出来的调用显示在“十六进制”下）。粘贴到这里。',
						'发往的地址：在“正在与下述内容交互：”下面点那个地址，再点“复制地址到剪贴板”。'
					],
					sig: [
						'点“消息”一行的复制图标（折叠时也显示）。',
						'结构化数据：复制的是完整的 EIP-712 对象（domain、types、primaryType、message）。粘贴到这里。',
						'普通消息（personal_sign）：复制的是解码后的文字，不可见字符写成 \\uXXXX，不一定是原始字节。“登录请求”复制的是解析后的字段（JSON），不是原文。'
					],
					missing:
						'交易只复制出调用数据，发往的地址和网络不在里面：Elume 会请你填发往的地址（第 4 步可复制），再请你选网络。随交易发送的原生币数量也不在里面，这里也没有可填的地方：请从钱包屏幕上看。批量（EIP-7702）交易没有顶层的“数据”：每个调用各有一行。'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: ['点“高级信息”这一行。', '在“高级信息”页里，点“数据”一行的复制图标。粘贴到这里。'],
					sig: [
						'点“消息”这一行。',
						'点“消息”页顶部的复制图标：结构化数据按网站发来的原样复制。粘贴到这里。'
					],
					missing:
						'交易复制出来的只有调用数据：Elume 会请你填发往的地址、选网络；随交易发送的原生币数量不在里面，这里也没有可填的地方。EIP-7702 交易没有“数据”一行；批量交易每个调用各有自己的“数据”。'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'点操作卡片右上角的“查看原始数据”。',
						'DATA 标签是整笔交易（chainId、from、to、value、data，以及 Rabby 设的 nonce 和 gas）；HEX 只有调用数据。',
						'弹窗里没有复制按钮：选中 DATA 的文字，复制，粘贴到这里。'
					],
					sig: [
						'结构化数据：点“签署类型化数据”标题旁的复制图标，复制的是网站发来的原样参数。',
						'文本：点“签名文本”旁的复制图标，复制的是解码后的文字；“查看原始数据”→ DATA 显示原始参数（通常是十六进制）。',
						'粘贴到这里。'
					],
					missing:
						'DATA 什么都不缺（其中的 nonce 和 gas 是 Rabby 设的）。只复制 HEX 就只有调用数据：Elume 会请你填发往的地址、选网络，数量不在里面。'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: [
						'点“查看原始内容”。',
						'点 DATA 的复制图标（整笔交易；HEX 只有调用数据），粘贴到这里。'
					],
					sig: [
						'请求的标题是“签署类型化数据”或“签署文本”。',
						'点“查看原始内容”，再点 DATA 的复制图标，粘贴到这里。'
					],
					missing:
						'DATA 什么都不缺（其中的 nonce 和 gas 是 Rabby 设的）。只复制 HEX 就只有调用数据：Elume 会请你填发往的地址、选网络，数量不在里面。'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'在队列里（或在 “Review details”）打开这笔交易，展开 “Transaction details”。',
						'“JSON” 标签里是 SafeTx 的各个字段，带复制按钮：复制后粘贴到这里。',
						'“Data” 标签列出 To、Value、Data（带复制按钮）、Operation（“0 (call)” / “1 (delegate call)”）和 Nonce。',
						'“Hashes” 标签里有 “Domain hash”、“Message hash” 和 “safeTxHash”，都可复制：在第 ⑤ 步核对。'
					],
					sig: [
						'链下消息：点 “Message:” 旁的复制按钮，粘贴到这里。',
						'“SafeMessage details” 显示 “SafeMessage hash”、“Domain hash” 和 “Message hash”：在第 ⑤ 步核对。'
					],
					missing:
						'JSON 只有 SafeTx 的字段：Safe 的地址和网络都不在里面。（Safe{Wallet} 只有英文界面。）'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'打开“数据”标签（“概述 / 详情 / 数据”之一）。',
						'点“复制”：复制的是调用数据。粘贴到这里。'
					],
					sig: ['扩展：点“概述”上的复制按钮。', '手机版：“消息”卡片上有“复制”。粘贴到这里。'],
					missing:
						'交易复制出来的只有调用数据：Elume 会请你填发往的地址、选网络；随交易发送的原生币数量不在里面，这里也没有可填的地方。Rainbow 手机版的交易没有查看原始调用数据的地方。'
				}
			},
			other: {
				name: '其他钱包',
				says: [
					'这份指南只包括上面这些钱包：它们的复制按钮都在各自的代码里核对过。如果你的钱包没有办法复制请求，Elume 就无法在你签名前读到它。',
					'仍然可行的办法：交易发出后，把它的交易哈希或区块浏览器页面粘贴到这里。',
					'不要因为某个网站或某个人让你这么做，就往浏览器控制台里粘贴代码：很多盗币就是这样开始的。'
				],
				docs: '开发者：在自己的电脑上捕获请求'
			}
		},
		advanced: '高级设置',
		set: {
			chain: (id: string) => `链 ${id}`,
			at: '指定状态点',
			rpc: '你的 RPC',
			trust: '采信源码渠道',
			auditors: '信任的审计方',
			appData: '订单的 app data'
		},
		contractChecks: '合约检查',
		at: '某个区块的状态，或某笔交易之前的状态（可选；留空：最新）',
		atPlaceholder: 'latest、区块号或交易哈希',
		atByMoment: '按哈希输入的交易不用这一项：由报告上方的“时刻”决定读取哪个状态。',
		rpc: '你在请求所在链上的 RPC（可选）',
		verify: '核验源码',
		verifyBrowser: '在本浏览器中编译核验',
		verifyTrust: '否：采信 Sourcify 或 Blockscout 的核验',
		descriptors: 'ERC-7730 描述文件',
		auditors: '你信任的审计方（地址，可选）',
		auditorsHint:
			'审计方为描述文件做担保（ERC-8176）。默认不信任任何审计方：没有审计方时，所有描述文件都按预览显示。',
		appDataLegend: 'CoW 订单的 app data（订单附带的说明文档）',
		appData: '订单的 app data 文档（请求签名的页面给出了它时可以填，可选）',
		appDataHint:
			'只有当它的 keccak256 等于订单签名中的 appData 时才会使用。否则只用这个哈希去询问 CoW 的 API，且只有当返回的文档哈希相同时才会使用。',
		inspect: '检查',
		clear: '清空'
	},
	inspect: {
		title: '检查签名请求',
		metaTitle: '检查签名请求 · Elume',
		badLink: '这个链接里的请求读不出来：#r= 之后的部分已损坏或不完整。请直接粘贴请求本身。',
		description:
			'粘贴一个签名请求，查看它会做什么、让别人能做什么、还有什么未知；每条陈述都标明是如何得知的。'
	},
	privacy: {
		metaTitle: '数据去向 · Elume',
		title: '数据去向',
		description:
			'检查一个请求时，哪些内容留在你的浏览器里，页面或服务器会联系哪些服务、各自发送什么。',
		lede: 'Elume 从不连接你的钱包，也从不需要你的私钥。你粘贴的内容在按下“检查”之前只留在这个页面里；按下之后，其中写到的地址和调用会发出去，用来读取链上数据、合约和名单。谁收到什么：',
		summary: (data: string) => [
			'按“检查”之前，Elume 的页面统计（tj.appsdata.org）：你打开的每个页面记一次浏览（不含 # 之后部分的页面地址、标题、来源页、语言、屏幕尺寸），从不包括你粘贴的内容。开关在下面。',
			'按“检查”后，Elume 的中转节点（本站，转发给 Alchemy）：读取相关地址的链上数据；模拟时发送整笔交易（from、to、value、调用数据）；查询交易哈希时发送该哈希。',
			'按“检查”后，Sourcify 和 Blockscout：相关的地址（查合约源码、名称、地址档案）；GoPlus：开关打开时，报告里提到的最多四个地址。',
			`按“检查”后，${data}：链 ID 和代币地址（查名称、图标）；你保留开启的名单（GitHub、Uniswap）整份下载，每天最多一次，不含请求的任何内容。`,
			'只在你主动使用时：AI 解释（openrouter.ai，经 Elume 的服务器）和登录（sub3.dev）。完整的服务列表在本页末尾。'
		],
		analytics:
			'访问统计（Rybbit，位于 `tj.appsdata.org`）只在 elume.dev 上加载，从不在 `/embed` 里加载，并且设置为只统计页面浏览：Elume 加载之前会先核对这项设置，不符合就不加载。会话录制在脚本标签里关闭，也被页面的安全策略挡住。脚本会在这个浏览器里保存一个随机访客 ID（localStorage 的 `rybbit-visitor-id`）。浏览器发出全局隐私控制（GPC）或“请勿追踪”（DNT）信号时什么都不加载；否则要在这个浏览器里退出，关掉下面的开关即可。',
		countViews: '在 Elume 的统计里计入我的页面浏览（这个浏览器）',
		countViewsOff: '已关闭：从现在起，这个浏览器不再发送页面浏览记录。',
		staysTitle: '留在页面里的',
		stays: [
			'报告在这个浏览器里算出。你粘贴的内容只保存在这个标签页里（刷新后还在，关掉标签页就没了）。',
			'报告链接（`/inspect#r=…`）把请求放在 `#` 后面：浏览器不会把这一段发给任何服务器。',
			'Elume 从不需要你的私钥或助记词，检查时也不会让钱包做任何事。登录（可选）只签一条消息。',
			'这个浏览器把你的时区保存在一个 cookie 里（`elume.tz`，只有时区名称，例如 `Asia/Shanghai`），随每次页面请求发给服务器，这样服务器写出的时间就是你所在时区的时间。你选择的语言保存在 localStorage（`elume.lang`）里，只用来让网站不再提示切换语言。'
		],
		rpcTitle: '读取链上状态',
		rpc: '为了读取链上状态，页面会把这次调用（发送方、接收方、金额、调用数据）发给一个 RPC 节点：默认是 Elume 的中转；你在“高级设置”里设置了自己的节点，就先问它，它失败时再问 Elume 的中转和公共节点。',
		ownRpc: '先询问你自己的 RPC 节点',
		listsTitle: '地址列表与 GoPlus',
		listsLede:
			'这些开关对这个浏览器里的每一次检查生效，只保存在这个浏览器里（localStorage）。列表文件整份下载，最多一天一次：列表的主机能看到你的 IP 地址，看不到请求的任何内容；关掉的列表不再下载，报告也不再用它核对地址。',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: '代币列表，Uniswap Labs 发布：给代币标上符号和精度。来自 tokens.uniswap.org。'
			},
			'safe-deployments': {
				name: 'Safe 部署列表',
				what: '白名单，Safe 发布：Safe 自家合约的地址。来自 GitHub。'
			},
			'uniswap-deployments': {
				name: 'Uniswap 部署列表',
				what: '白名单，Uniswap Labs 发布：Uniswap 在各条链上的合约。来自 GitHub，文件名里带链 ID。'
			},
			ofac: {
				name: 'OFAC 制裁名单',
				what: '黑名单，0xB10C 发布：受制裁的地址，每晚根据美国财政部的名单生成。来自 GitHub。'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: '黑名单，ScamSniffer 发布：被举报的诈骗地址；这个文件自 2024 年 2 月起没有再更新。来自 GitHub。'
			}
		},
		goplus: {
			name: 'GoPlus 地址安全',
			what: '一个闭源服务，无需密钥即可查询；它的回答作为 GoPlus 的说法展示。默认开启。',
			sent: '开着时，每个要查档案的地址都会连同链 ID 发给 GoPlus（api.gopluslabs.io）：报告摘要提到的地址，以及受限 Seaport 订单的 zone，每次检查最多四个；从不发送签名者自己的账户，也从不发送合约的部署者。'
		},
		tokenList: {
			label: '你自己的代币列表',
			hint: '一个 https 网址，指向 Uniswap Token Lists 格式的列表。由你的浏览器下载，最多一天一次；它的主机能看到你的 IP 地址，看不到请求的内容。',
			invalid: '没有保存：网址必须以 https:// 开头，并带有主机名。',
			save: '保存',
			remove: '移除'
		},
		profiles:
			'地址档案没有开关：每个要查档案的地址会发给该链的 Blockscout 实例，每个要查档案的合约会发给 Sourcify（见下表）。',
		saved: '已保存，从下一次检查起生效。',
		hostsTitle: '网站或一次检查可能联系的每一个服务',
		hosts:
			'与服务器在 `/api/v1/config` 公布的是同一份清单（那里是英文）：代码里只有这一份，并用引擎实际访问的主机做了测试。',
		cols: { host: '主机', use: '用途', sends: '发送的内容', when: '何时、由谁发出' },
		side: {
			browser: '你的浏览器',
			server: 'Elume 的服务器',
			both: '你的浏览器或 Elume 的服务器'
		},
		aiTitle: '“用大白话解释”',
		ai: (provider: string, writer: string, verifier: string) =>
			`“用大白话解释”会把报告（其中包含你的地址和调用数据）发到 Elume 的服务器，再由它经 ${provider} 交给写解释的模型（${writer}）和核对的模型（${verifier}）。`,
		aiOff: '这台服务器没有开启“用大白话解释”。',
		aiUnknown: '没能取到服务器的设置，所以这里说不出“用大白话解释”用的是哪些模型。',
		aiCache:
			'核对通过的解释句子会在服务器上缓存最多 7 天，按证据的哈希值查找，不记录任何账户身份。',
		csp: '页面的内容安全策略（CSP）并不限制连接这些主机：这份说明讲的是页面会做什么，而不是它被禁止做什么。'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: '无上限代币授权',
				blurb: 'Curve 前端被劫持期间（2022 年 8 月）被签署的 USDC approve，在当前链上状态上模拟。'
			},
			'permit2-approve': {
				title: '向未知地址进行 Permit2 授权',
				blurb: '对 USDC 的 Permit2.approve：最大额度、永不过期，授予一个测试地址。'
			},
			'uniswapx-order': {
				title: 'UniswapX 订单',
				blurb: '一个真实的 V2 荷兰式订单，通过 Permit2 签署，并已在主网成交。'
			},
			'cow-hooks': {
				title: '带 hook 的 CoW 订单',
				blurb: '一个真实的 CoW Protocol 订单，其 app data 中列有 hook；文档按哈希获取。'
			},
			eip7702: {
				title: 'EIP-7702 委托',
				blurb: '一个账户把代码委托给一个 29 字节的合约，在该交易自己的位置上模拟。'
			},
			userop: {
				title: 'ERC-4337 用户操作',
				blurb: '一个智能账户发送 USDC，但签名不被该账户接受。'
			},
			'safe-multisend': {
				title: 'Safe 交易',
				blurb:
					'一个真实的 Safe{Wallet} 批量交易（MultiSend），按所有者签署时的样子，从其主网执行中重建。'
			},
			'personal-sign': {
				title: '以太坊登录（Sign-In with Ethereum）',
				blurb: '一条 personal_sign 登录消息（EIP-4361 格式）。'
			}
		}
	},
	landing: {
		metaTitle: 'Elume · 看懂你签署的内容',
		description:
			'Elume 解释以太坊签名请求，每句话都注明依据：你签的是什么、会做什么、让别人能做什么、还有哪些不确定。它不替你判断该不该签。',
		title: '看懂你签署的内容。'
	},
	ai: {
		auto: '自动解释',
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? '已自动解释' : '已自动运行 AI 解释'}${billed && n ? `；只有生成了解释才花 ${p.number(n)} 点` : ''}`,
		askEachTime: '改为每次先问我',
		dismiss: '继续自动解释（不再提示）',
		no: '不用',
		/** The pre-sign-in panel: one line, one button, details on asking. */
		gate: {
			line: (n: number | null) =>
				n ? `AI 解释需要登录 · 每笔请求 ${p.number(n)} 点` : 'AI 解释需要登录',
			go: '登录并解释',
			details: '详情',
			points: [
				'用钱包在 sub3.dev 签一条登录消息，不花钱',
				'会把这份报告（含你的地址）发给 Elume 和 AI 模型',
				'浏览器里的其余功能都免费，不用登录'
			],
			privacy: '数据去向'
		},
		/** What the explain button costs, on the button. */
		costTag: (n: number) => `${p.number(n)} 点`,
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) =>
			`会发送什么：这份报告，里面有你的地址和调用数据（永远不含私钥）。它先到 Elume 的服务器，再${ai?.provider ? `经 ${ai.provider} ` : ''}交给写解释的模型${ai?.writer ? `（${ai.writer}）` : ''}和检查解释的模型${ai?.verifier ? `（${ai.verifier}）` : ''}。`,
		sendGo: '发送并解释',
		signin: {
			what: '登录通过 sub3.dev（Elume 使用的登录和付款服务）：钱包会显示一条登录消息让你签名，这条签名你可以先粘贴到这里检查。登录不花钱。',
			window: '点下面的按钮会在 sub3.dev 打开一个新窗口；登录后回到这里，解释会自动开始。',
			cost: (n: number) =>
				`AI 解释一笔请求花 ${p.number(n)} 点（订阅套餐就有点数）；没有生成解释不扣点。`,
			free: '在浏览器里检查请求免费，不需要登录。',
			go: '用 sub3 登录并解释',
			back: '已通过 sub3 登录，正在解释。'
		},
		cancel: '取消',
		waiting: '正在等待报告完成…',
		/** A 402: a plan is active and no points are left. */
		noPoints: '点数用完了。买一个点数包，或等套餐进入下一期。',
		/** A 402: no active plan (points are spent with one; packs only top it up). */
		noPlan: (frozen: number) =>
			`没有有效的套餐：点数要在套餐有效时使用，请先订阅套餐。${frozen > 0 ? `你的 ${p.number(frozen)} 点到时恢复可用。` : ''}`,
		subscribe: (price: string) => `订阅 · 每月 ${price}`,
		buy: (price: string) => `购买点数包 · ${price}`,
		yourAccount: '你的账户',
		tooMany: (seconds?: number) =>
			seconds ? `请求过多，请在 ${p.number(seconds)} 秒后重试。` : '请求过多，请稍后重试。',
		notConfigured: '这台服务器目前不提供 AI 解释。',
		noAnswer: 'Elume 的服务器没有回应，请检查网络。',
		retry: '重试',
		ownWording: '报告原文',
		recorded: '这段 AI 解释和案例一起录制',
		cost: (n: number) =>
			`解释一笔请求花 ${p.number(n)} 点；没有生成解释不扣点。同一笔请求一天内再看，给的是上次的结果，不再扣点。`,
		/** What this run took (`charged`). */
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? '这笔请求在过去 24 小时内已经计过点，这次不扣点。'
				: c.kind === 'plan' || c.kind === 'pack'
					? `用了 ${p.number(c.points)} 点${c.kind === 'plan' ? '套餐点数' : '（点数包）'}${typeof c.left === 'number' ? `，剩余 ${p.number(c.left)} 点` : ''}。`
					: ''
	},
	sandbox: {
		badge: '沙盒——测试币',
		hint: '计费使用 sub3 的沙盒：Arc 测试网上的测试 USDC'
	},
	account: {
		metaTitle: '账户 · Elume',
		title: '账户',
		lede: '在浏览器里检查免费，也不需要账户：粘贴请求、完整报告、模拟、证据、深链接和嵌入。账户只用于 AI 解释和 HTTP API。',
		yours: '你的账户',
		unavailableTitle: '此处不可用',
		unavailable: '这台服务器没有配置账户。检查请求不需要账户：',
		inspectLink: '检查一个请求',
		offTitle: '这台服务器关闭了计费',
		off: '本地开发环境：API 和解释开放，使用固定的开发身份。',
		signInTitle: '登录',
		signInText:
			'sub3 是 Elume 使用的登录和付款服务。在那里登录本身就是一次签名：钱包会显示一条登录消息，你可以先把它粘贴到这里检查。没有交易，没有费用，Elume 永远看不到私钥。会话在本浏览器中最多保留七天。',
		signIn: '用 sub3 登录',
		freeNote: '在浏览器里检查免费，不用登录；AI 解释和通过 API 检查要用点数',
		signedIn: '已登录',
		confirming: '正在与服务器确认地址…',
		validUntil: (when: number) => `会话有效期至 ${d.time(when)}。`,
		refresh: '刷新',
		signOut: '退出登录',
		plan: '套餐与点数',
		activeUntil: (end: number) => `有效期至 ${d.day(end)}`,
		ended: (end: number) => `已于 ${d.day(end)} 结束`,
		noPlan: '没有套餐。',
		/** The one balance: what can be spent now. */
		balance: (n: number) => `剩余 ${p.number(n)} 点`,
		/** Shown only when both kinds exist: how many expire with the cycle, and when. */
		planPart: (n: number, end: number | null) =>
			`其中 ${p.number(n)} 点是本期套餐点数，${end ? `${d.day(end)}到期` : '本期结束时到期'}。`,
		/** Pack points held without an active plan. */
		frozen: (n: number) => `另有 ${p.number(n)} 点，订阅套餐后可用。`,
		/** The one rule: what a point buys. */
		rule: (n: number) =>
			`在浏览器里检查不花点数。让 AI 解释一笔请求花 ${p.number(n)} 点，通过 API 检查一笔请求也是 ${p.number(n)} 点。同一笔请求一天内再看，给的是上次的结果，不再扣点；要重新算一遍，再花 ${p.number(n)} 点。失败不扣点。`,
		/** "Explain automatically" (moved here from the AI block). */
		autoExplain: (n: number) => `打开报告时自动让 AI 解释（每笔请求 ${p.number(n)} 点）`,
		pending: '有一笔付款仍在确认中。',
		buyTitle: '套餐与点数包',
		buyText: (sandbox: boolean) =>
			`通过 sub3 托管的结账页面用 USDC 支付${sandbox ? '（在测试网上，使用测试 USDC）' : ''}。付款在链上确认后，Elume 会把点数加到你的账户。`,
		planEyebrow: '套餐',
		/** What a plan gives per cycle. */
		planPoints: (n: number) => `每期 ${p.number(n)} 点`,
		packEyebrow: '点数包',
		perMonth: '每月',
		/** A pack's title by its points (the provider's own title is English, on hover). */
		packTitle: (n: string) => `${n} 点`,
		/** On a pack card without an active plan. */
		packNeedsPlan: '点数包是给套餐用户加点用的：先订阅套餐。',
		renew: '续订',
		subscribe: '订阅',
		buy: '购买',
		freeTitle: '无需账户、免费的部分',
		free: [
			'任何请求的完整报告：分类、合约与源码、参数、ERC-7730 描述文件、链上读取、模拟，以及每一项未知。',
			'报告的深链接（`/inspect#r=…`），以及供钱包和 dapp 使用的可嵌入报告（`/embed`）。',
			'报告在你的浏览器里算出，通过 RPC 节点读取链上状态。API 见文档。'
		],
		docsLink: '开发者文档',
		apiError: {
			invalid_request: '服务器没有接受这个请求。',
			sign_in: '请重新登录。',
			payment_required: '这需要点数。',
			not_found: '这台服务器不提供此项。',
			too_large: '报告太大，无法发送。',
			rate_limited: '请求太频繁，请稍后再试。',
			not_configured: '这台服务器不提供此项。',
			upstream: '服务器依赖的服务没有应答，请稍后再试。',
			network: '服务器没有应答。',
			other: (status: number) => `服务器返回了错误（HTTP ${status}）。`,
			saidBy: { server: '服务器的原话', browser: '浏览器的原话' }
		},
		notice: {
			expired: '你的会话已过期或不再有效。请重新登录。',
			explainExpired: '你的会话已过期。请重新登录后再解释。',
			invalid: '会话无效，请重新登录。',
			mismatch: '无法为这个地址确认登录。请重新登录。',
			notConfigured: '这台服务器没有配置登录。',
			wrongSite: '这个链接不是指向这台服务器的 sub3 站点。',
			confirmed: '付款已确认。',
			confirming: '已收到付款，正在等待确认…',
			stillConfirming: '仍在确认中。请一分钟后刷新：付款确认后会显示在这里。',
			closed: 'sub3 的窗口在完成之前被关闭了。',
			cancelled: '已取消。',
			ignored: '已忽略一个本页面没有发起的登录或结账结果。',
			sub3: 'sub3 没有完成。',
			sub3By: 'sub3 的原话',
			audience: (origin: string, audience: string) =>
				`这个地址（${origin}）不是本站配置的登录地址，登录请从 ${audience} 打开`
		}
	},
	embed: {
		metaTitle: 'Elume 报告',
		open: '在 Elume 中打开',
		waiting: '正在等待请求。',
		waitingHint:
			"通过 URL 片段（`#r=…`）或 `postMessage({ type: 'elume:inspect', request })` 传入。",
		foot: '签之前，先看懂它会做什么。'
	},
	docs: {
		metaTitle: '开发者 · Elume',
		description:
			'面向代理和应用开发者的 Elume：HTTP API、x402 点数包、可嵌入报告、深链接和证据模型。',
		eyebrow: '面向代理和应用开发者',
		title: '开发者',
		lede: '一个引擎，两种用法：浏览器中的免费报告（也可嵌入、可深链接），以及面向代理和后端的 HTTP API。代理可以一次读取 `/llms.txt`（英文）获得下面的全部内容，机器可读的 schema 在 `/api/v1/openapi.json`。',
		shortcut: '在检查页的输入框里按 ⌘/Ctrl + Enter 即可检查。',
		server: '这台服务器',
		billing: '计费',
		billingMode: { live: '正式', sandbox: '沙盒', off: '关闭', unconfigured: '未配置' },
		colon: '：',
		sentenceGap: '',
		aiAvailable: 'AI 解释',
		available: '可用',
		notConfigured: '未配置',
		prices: (n: number) => `价格：每笔请求 ${p.number(n)} 点`,
		notAvailable: '付费 API 在此不可用：',
		onPage: '本页内容',
		toc: {
			evidence: '证据模型',
			deepLink: '深链接',
			capture: '捕获请求（开发者）',
			embed: '嵌入报告',
			api: 'HTTP API',
			x402: '代理付费（x402）',
			errors: '错误'
		},
		evidenceText:
			'报告是一组陈述：事实（标签和值）与发现（标题和细节），归入事实、效果、潜在风险、推断和未知。每一条都带有 `basis`：它是如何得知的。没有任何字段给出安全结论；也不要自行推导。',
		evidencePoints: [
			'从强到弱：Verified、Rpc、Claim、Simulated、Inference、Inconclusive。基于多项依据的陈述，只按最弱的一项算。',
			'仍在运行的部分是 pending；pending、跳过或未检查的部分是未确定的，绝不是“没有”。',
			'每份报告还带有 `gist`：核心自己给出的简短清单，说明请求会做什么、允许什么；每一项都复述报告中的一条陈述，并带有那条陈述的依据。',
			'还有一份 `brief`：把简明解读写成数据，每一行是一个 id，带按角色标注的值和条件。要么把一行的每个条件都显示出来，要么不显示这一行。每个 id 有哪些值和条件：`/api/v1/brief-table.json`。',
			'AI 解释是一种复述：每句话引用证据编号（`E1`、`E2`……来自 `evidence`），带有其中最弱的依据；不引用任何证据或给出结论的句子会被删除。'
		],
		deepLinkText:
			'直接链接到一份报告：`/inspect#r=<base64url JSON>`，内容为 `{ request, chain?, at?, appData? }`。片段本身不会发送到服务器；访问者的浏览器算出报告，读取链上状态时会把调用和地址发给 RPC 节点（默认是 Elume 的中转）和公共注册表。在路径前加上语言前缀即可选择语言（简体中文为 `/zh-hans/inspect#r=…`）。报告上的“复制链接”会生成这样的链接。',
		deepLinkCode: '生成深链接',
		captureText:
			'给在自己电脑上测试自己网站的开发者，钱包又无法复制请求时使用：在那个页面的开发者控制台里、点网站按钮之前，运行下面这一行。之后网站向钱包发出的每个请求都会以 JSON 打印出来；把含 eth_sendTransaction、wallet_sendCalls、eth_signTypedData_v4 或 personal_sign 的那一行粘贴到 Elume。只在你自己控制的网站上这样做，也绝不要运行别人发给你的代码。',
		captureCode: '打印页面向钱包发出的请求',
		captureCaveats: [
			'它显示的是网站发出的内容，不是钱包最终要签的：钱包可能改动 nonce 和 gas。',
			'什么都没打印：这个网站用的是另一个钱包对象（EIP-6963）。',
			'“网络”（Network）面板里看不到钱包请求（它们走页面内的消息）：那里的 eth_estimateGas 或 eth_call 只是网站自己的预估。'
		],
		embedText:
			'`/embed` 是去掉网站外框的报告，供钱包或 dapp 放入 iframe。它在最终用户的浏览器里算出报告（通过 RPC 节点读取链上状态，默认是 Elume 的中转），免费。通过片段（如上，`/embed#r=…`）或消息传入请求：',
		embedCode: '嵌入并与之通信',
		embedTable: {
			message: '消息',
			direction: '方向',
			body: '内容',
			toFrame: '发给框架',
			fromFrame: '来自框架',
			inspect: '`request`（对象或原文）、`chain?`、`at?`、`appData?`、`lang?`',
			ready: '已开始监听',
			report: '`report`：所有部分完成后，核心结果的纯 JSON',
			resize: '`height`，单位为 CSS 像素'
		},
		embedNote:
			'只读取来自嵌入窗口的消息；第一条消息确定其来源，`elume:report` 和 `elume:resize` 只发往该来源。只通过片段传入的请求会显示，但不会回传报告。加上 `?theme=light` 或 `?theme=dark` 固定主题，`?lang=zh` 选择语言。',
		apiText:
			'JSON 进出，CORS 开放，大整数以十进制字符串表示。服务器运行与浏览器相同的引擎，有两点不同并在 `meta` 中说明：它在服务器上运行（`ranOn`），且从不编译合约源码：核验采用源码渠道的结果（`sources: "trusted-channel"`）。',
		configNoteStrong: '取决于服务器配置。',
		configNote:
			'付费端点需要配置 sub3 计费（正式或沙盒）；否则返回 `503 not_configured`。计费关闭时（仅限本地开发）它们是开放的。解释还需要配置语言模型（`/api/v1/config` 中的 `ai`）。',
		endpoints: {
			endpoint: '端点',
			auth: '认证',
			what: '作用',
			public: '公开',
			bearerOrX402: 'Bearer（x402 点数包）',
			bearer: 'Bearer',
			config: '计费模式、sub3 站点和产品、AI 是否可用、价格。',
			inspect: '一个请求的报告；带 `explain: true` 时还附带解释，价格不变。',
			explain: '对一份报告（来自浏览器或 inspect）的解释。证据在服务器上重新计算。',
			account: '套餐、点数和购买链接。',
			openapi: 'Schema。'
		},
		inspectTitle: 'Inspect',
		inspectText:
			'可选字段：`chain`（请求未指明链时）、`at`（`"latest"`、区块号或交易哈希：该交易之前的状态）、`rpc`（仅 https）、`appData`（CoW 订单的文档，逐字节）、`auditors`（ERC-8176 审计方地址）、`explain`、`locale`。',
		request: '请求',
		deadline:
			'截止时间截断运行时仍返回 200，带 `meta.complete: false`，未完成的部分列在 `meta.pending` 中：它们是未确定的，不是不存在。',
		explainTitle: 'Explain',
		signInTitle: '登录',
		signInText:
			'身份是 sub3 会话令牌（一个 EdDSA JWT，其 audience 为本站来源），以 `Authorization: Bearer` 发送。个人用户通过 sub3 托管登录获得（账户页面会完成这一步）；只有钱包私钥的代理按 `/llms.txt`（英文）中的无界面登录步骤操作。',
		x402Cost: (n: number) =>
			`费用：每笔请求 ${p.number(n)} 点（inspect，带不带 \`explain\` 都一样；或 explain）。先用套餐点数，再用点数包；点数包是给套餐加点的，只在套餐有效时可用。运行失败或没有产出不扣点。同一笔请求一天内再发，返回上次存下的结果（\`meta.stored\`），不再扣点；要重新算一遍，带 \`fresh: true\`，再花 ${p.number(n)} 点。`,
		x402Steps: [
			'调用 API。点数不够时，返回 `402 payment_required`：`reason: "no_points"` 时附带 `purchase` 链接（sub3 为点数包提供的 x402 资源）和托管的 `checkout` 页面；没有有效套餐时是 `reason: "no_plan"`，附带供个人使用的套餐 `subscribe` 页面。',
			'如果 `pending` > 0，说明有付款仍在确认：等待后重试，不要重复付款。',
			'否则用 x402 客户端（scheme `exact`）GET 其中一个 `purchase[].url`。sub3 完成结算并返回订单。',
			'重复同一个请求（`Idempotency-Key` 保证只扣一次点）。Elume 从 sub3 读取订单，点数只加一次。'
		],
		x402More: '具体步骤、请求头和重试规则见 `/llms.txt`（英文）。',
		errorsShape: '`{ "error": "<给人看的>", "code": "<给程序看的>" }`',
		errorCols: { status: '状态码', code: '代码', meaning: '含义' },
		errors: {
			invalid_request: '请求体不是这个 API 能读取的请求。',
			sign_in: '令牌缺失、过期，或属于另一个来源。',
			payment_required:
				'没有可用的点数：用完了（`no_points`），或没有有效的套餐（`no_plan`）；附带该买什么。',
			too_large: '请求体太大。',
			conflict: '同一个请求正在为这个账户运行；等它结束后再试。',
			rate_limited:
				'短时间内来自这个账户或地址的请求太多（inspect 和 explain 都一样）；按 `Retry-After` 给出的秒数等待。',
			unfaithful: '没有解释通过证据检查。不扣点。',
			not_configured: '此处未配置，或 sub3 / 模型没有回应：结果未知，绝不是“未付费”。'
		}
	},
	error: {
		notFoundTitle: '找不到这个页面',
		notFound: '这个地址上没有页面。',
		noCase: '这个地址上没有案例。',
		failedTitle: '这个页面没能显示出来',
		failed: '显示时出了错，刷新一下也许就好。',
		status: (code: number) => `错误 ${code}`,
		metaTitle: (title: string) => `${title} · Elume`,
		inspect: '检查一个请求',
		cases: '看看案例'
	}
};
