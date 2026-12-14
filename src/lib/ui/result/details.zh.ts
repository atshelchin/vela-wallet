/**
 * 语句明细（简体中文模板，由 `details.ts` 用同一套与语言无关的代码选择句式并填值）。`fixed` 按核心的标题，
 * 只在核心的英文原句与 `details.en.ts` 的 `fixed` 一致时使用。只由简体中文的作者编辑（docs/locales.md）。
 */
import type { DetailsText } from './details.ts';

export const DETAILS_ZH = {
	sep: { list: '、', clause: '；', comma: '，', end: '。' },
	field: {
		Code: '代码',
		Nonce: 'nonce',
		Balance: '原生币余额',
		Name: '区块浏览器上的名称',
		Creation: '创建',
		Age: '部署时间',
		Deployer: '部署者',
		Transactions: '交易数',
		FirstTransaction: '首笔交易',
		Tokens: '持有代币',
		ExplorerMark: '浏览器标记',
		GoPlus: 'GoPlus'
	},
	rawUnits: '代币 {token} 的 {n} 个原始单位',
	channelToday: '（渠道今天的答复）',
	profile: {
		delegated: '运行 {delegate} 的代码（EIP-7702 委托）',
		contract: '合约（{bytes} 字节代码）',
		account: '该区块没有代码（是一个账户）',
		nonceContract: '{n}（合约的 nonce 是它创建过的合约数加一）',
		nonceAccount: '已发出 {n} 笔交易',
		creationTx: '交易 {hash}',
		creationBlock: '区块 {block}',
		creationCalled: '这笔交易调用的是 {address}',
		age: '创建于区块 {block} 之前 {days} 天（{blocks} 个区块）',
		deployer: '{address} 发送了创建交易',
		transactionsAtLeast: '{n} 笔或以上（Blockscout 的第一页）',
		noFirstTransaction: '没有列出',
		firstTransaction:
			'{inBlock|true:区块 {block} 中的|false:}交易 {hash}{dated|true:，{time}|false:}',
		noTokens: '没有 ERC-20 代币',
		moreTokens: '，还有更多',
		goplusSource: '（它的数据来源：{sources}）',
		goplusNoFlag: 'GoPlus 的回答里，这个地址没有任何标记字段；GoPlus 只标记它有记录的地址',
		goplusFlag: '{field}：{answer}',
		goplus: 'GoPlus 称 {flags}{source}',
		row: '{whose}{name}：{value}',
		gap: '{whose}{name}未知：{why}',
		deployerOf: '部署者 {address}：'
	},
	refusal: {
		UsageLimit: '已达用量上限',
		MethodNotOffered: '不提供这个方法',
		StatePruned: '状态已被裁剪',
		AnswerTooLarge: '应答过大',
		Timeout: '超时',
		Other: '拒绝了请求'
	},
	refusalOf: '{endpoint}：{refusal}',
	more: '{endpoint} 返回{coded|true:（错误码 {code}）|false:}（原文）：“{message}”',
	SignInUriHost:
		'消息写的网站是 {domain}，它的 URI {uri} 却在 {host} 上：登录后的会话属于 {host}，不是 {domain}。',
	SignInResourceHosts: '除了它的域名 {domain}，消息还授予 {hosts} 上的资源。',
	SignInNoExpiry: '消息没有写过期时间（Expiration Time）：登录后的会话没有写明何时失效。',
	SignInLongExpiryFromBlock:
		'消息没有写签发时间（Issued At）；从读取的区块 {block}{dated|true:（{time}）|false:}算起，它到 {expires} 才到期：登录后的会话最长可以有效一年或更久。',
	SignInLongExpiry: '签发于 {issued}，到期于 {expires}：登录后的会话最长可以有效一年或更久。',
	TypedDataOtherChain:
		'请求随结构化数据给出的是链 {request}，它的域写的是链 {domain}：签名在链 {domain} 上核对，与钱包在哪条链无关。',
	PastDeadline:
		'{forToken|true:代币 {token} 的|false:}到期时间 {deadline} 早于区块 {block} 的时间（{blockTime}）。',
	DelegatecallTargets:
		'批量以 DELEGATECALL 调用 {targets}：那段代码以 Safe 自身的身份运行，能动它的存储和资产。',
	InitCode: '创建合约的初始化代码，共 {bytes} 字节。',
	NoDatabaseNameFits:
		'签名库里有 {n} 个 {selector} 的名字，但没有一个的参数与调用数据的长度对得上：函数没有被识别。',
	ZoneWithoutCode: '订单的 zone {zone} 在区块 {block} 上没有代码。',
	ZoneSeaport11:
		'{head}按 Seaport 1.1 公开的代码，受限订单除了下单人和 zone 自己，任何成交方都要 zone 批准；没有代码的账户什么都不批准，所以只有下单人，或者持有 zone 私钥的人，才能成交这张单（直到那里部署了代码）。',
	ZoneSeaport:
		'{head}按 Seaport {version} 公开的代码，受限订单的每次成交，只要不是 zone 自己发起，都要 zone 批准，下单人也不例外；没有代码的账户什么都不批准，所以只有持有 zone 私钥、以 zone 身份发送的人，才能成交这张单（直到那里部署了代码）。',
	AllowanceAtBlock:
		'区块 {block} 时，{spender} 对代币 {token} 的额度是原始单位 {amount}{expires|true:，{time} 到期|false:}。',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock: '渠道的回答是今天的，Elume 读的是所选的区块。',
		BothNow: '两者都是现在的读数。',
		Unknown: ''
	},
	proxyNone: '没有',
	ProxyReadingsDisagree:
		'{channel} 说它是 {kind}，实现合约 {implementations}；Elume 读到的实现合约是 {own}{atBlock|true:（区块 {block}）|false:}。{when}',
	earlierWhat: '（{accounts} 个账户、{slots} 个存储槽）',
	EarlierApplied: '已应用区块 {block} 中排在它前面的 {n} 笔交易{what}。',
	EarlierNotApplied:
		'没有应用区块 {block} 中排在它前面的 {n} 笔交易。{why|refused:{refused}|node:节点返回（原文）：“{node}”|other:}',
	AuthorizationAllChains:
		'这份授权的 chainId 是 0：它在每条链上都有效，在任何一条链上都能把账户委托给 {delegate} 的代码。',
	nonceAt: '（区块 {block}）',
	nonceOnChain: '这是链 {chain} 上的情况；这份授权在每条链上都有效，在别的链上可能不同。',
	nonceStanding: {
		AlreadyUsed:
			'这份授权写的 nonce 是 {signed}，账户当前的 nonce{atBlock|true:{at}|false: }是 {current}：已经用过，它不会再生效。',
		UsableNow:
			'这份授权写的 nonce 是 {signed}，与账户当前的 nonce{atBlock|true:{at}|false: }一致：现在由别人发送即可生效。',
		UsableInOwnTransaction:
			'这份授权写的 nonce 是 {signed}，比账户当前的 nonce{at} {current} 大一：在账户自己发的交易里可以生效。',
		LaterNonce:
			'这份授权写的 nonce 是 {signed}，比账户当前的 nonce{at} {current} 更靠后：要等账户用掉之前的 nonce 才可能生效。',
		NotDetermined:
			'这份授权写的 nonce 是 {signed}；账户当前的 nonce 没能确定（不知道签名者是谁，或没有读到它的 nonce），所以不知道它能否生效。'
	},
	DelegationAssumed: '按账户已委托给 {delegate} 的代码来读这次请求（这是假设，不是读到的）。',
	OtherEvents: '有 {n} 条日志不是标准的代币事件；它们可能记录的内容这里没有显示。',
	RegistryUnread: '没能读到 ERC-7730 注册表（{reason}）：这里没有任何内容按描述来展示。',
	envOwnHeader: '区块的时间、coinbase 和随机数用的是这个区块自己的区块头',
	envShifted: '区块的时间（+{seconds} 秒）、coinbase 和随机数取自读取状态的那个区块',
	envEthereums: '（以太坊的规则；链 {chain} 自己的规则可能不同）',
	RunEnvironment:
		'不收 gas 费（GASPRICE 和 BASEFEE 读作 0），真实请求还要付 gas；不检查发送方账户的 nonce；{header}。规则：{rules}{other}。',
	ordersNamed: '；委托代码里写到的 {n} 个地址也一样',
	OrdersRefused:
		'被拒绝：由一个不是账户本身的地址，通过 {tried} 要求账户转出 1 wei，账户没有照做{named}（这是探测；其他函数和调用方没有试）。',
	Precompile:
		'{address} 是预编译合约（{name}）：那里运行的是协议内置代码，不能部署别的代码，转给它的币取不回来。',
	NoCodeAt: '地址 {address} 在区块 {block} 上没有代码（{role}）。',
	signerIsSender: '，就是发送方',
	signerNotSender: '，不是发送方：它委托的是这个账户，不是发送方的账户',
	signerForm: {
		YParity: '',
		LegacyV: '（签名给的是旧式的 v = {v}，按奇偶位 v − 27 读取）',
		HighS: '（签名的 s 值在上半区：按原样会被拒绝，换成对应的低位 s 后是有效签名）'
	},
	AuthorizationSigner: '{signer}{who}{form}。',
	AuthorizationHighS:
		'授权 {index} 的签名是 high-s 形式（s 值在上半区）。协议按原样会拒绝它（EIP-2），但任何拿到它的人都能把 s 换成对应的低位值，换过之后就是 {signer} 的有效授权：委托仍可能生效。{given|true:这笔交易里它是按原样给出的，所以这一份会被跳过。|false:}',
	SafeSignsMessage:
		'执行后，Safe {safe} 会把一条 {bytes} 字节的消息（SafeMessage 哈希 {hash}）标为已签署：此后它的 ERC-1271 校验会把这条消息当作 Safe 的签名接受，不需要所有者再签。{mayBeHash|true:这条消息正好 32 字节，可能是任何东西的哈希，所以从它本身看不出 Safe 认可的是什么。|false:}',
	TrailingBytes:
		'调用数据在所有已显示的参数之后还有 {bytes} 字节：目标地址的代码可以读取它们，这里没有显示它们的内容。',
	DutchAuctionAt:
		'按区块 {block} 的时间{dated|true:（{time}）|false:}算是 {now}；它从{start}的 {startAmount} 变到{end}的 {endAmount}{zero|true:，到那时为零|false:}。',
	DutchAuction:
		'这张单要求成交方支付的第 {item} 项，从{start}的 {startAmount} 逐渐降到{end}的 {endAmount}{zero|true:：越接近结束时成交，这一项付得越少，最后几乎为零|false:}。',
	proceedsNone: '{@who|signer:你|observer:发送方}一点也收不到',
	proceedsSome: '{@who|signer:你|observer:发送方}至少收到 {amount}',
	proceedsEach: '至少 {other} 付给 {recipient}，占订单这种代币总付出的 {share}（{mine}）',
	ProceedsMaterial: '{list}。',
	ProceedsFee:
		'{list}：不超过 1%，其余付给{@who|signer:你|observer:发送方}，所以是手续费，不是分走一部分收益。',
	SignerDelegated: '{account} 运行的是 {delegate} 的代码{atBlock|true:（区块 {block}）|false:}。',
	readHash: '（{hash}）',
	readChain: '，链 {chain}',
	ReadAtFirst:
		'区块 {block}{h}{chain}，即交易 {tx} 所在区块的上一个区块：模拟从这里的状态开始（这笔交易是它所在区块的第一笔）。',
	ReadAtApplied:
		'紧接在交易 {tx} 之前（区块 {next} 中的第 {position:nth} 笔）{chain}：区块 {block} 之后的状态，再加上同一区块里排在它前面的交易。',
	ReadAtNotApplied:
		'区块 {block} 之后的状态{h}{chain}，不是紧接在交易 {tx} 之前（区块 {next} 中的第 {position:nth} 笔）：同一区块里排在它前面的{indexed|true: {index} 笔|false:}交易没有应用。',
	ReadAt: '区块 {block}{h}{chain}{latest|true:，开始检查时的最新区块|false:}',
	channel: {
		SaysVerified: '称已验证{said|true:（{text}）|false:}',
		NotVerified: '没有验证',
		NoAnswer: '没有可用的答复{said|true:（{text}）|false:}',
		NotForThisChain: '不覆盖这条链',
		NotAsked: '没有询问'
	},
	channelOf: '{channel}：{what}',
	SourcesFound: '{channel} 上的 {contract}，{language}，编译器 {compiler}{today}',
	calledWhose: { implementation: '实现合约', contract: '合约' },
	channelUnnamed: '渠道',
	CalledReproduced: '{signature}（用{whose}已复现的 ABI 在这里算出哈希）',
	CalledFunction:
		'{signature}，来自{whose}的 ABI。这个函数签名的哈希确实是 {selector}，但这份 ABI 只是 {channel} 的说法，没有在这里复现。',
	DecodedReproduced: '在这里用源码的 ABI 解码，这份源码已复现链上的代码（参数名来自这份源码）',
	Decoded:
		'在这里用 {channel} 提供的 ABI 解码，这份 ABI 没有在这里复现：参数的类型和名称是它的说法。',
	fixed: {
		'No verified sources': '答复的渠道都没有这段代码的源码，所以读不出它做什么。',
		'What a simulation cannot promise':
			'请求上链之前链上状态可能变化（余额、价格、额度，或别的交易先执行），所以即使上面每个数字对运行时的状态都准确，结果仍可能不同。',
		"Events are the tokens' own account":
			'代币事件是代币合约自己选择发出的，balanceOf、symbol() 和 decimals() 也是它们自己的代码：合约可以发出或回答任何内容。原生币的变化来自模拟出的状态本身。',
		'Upgradeable proxy':
			'代理合约里存着实际运行的代码（实现合约）的地址，控制代理合约的人随时可以把它指向别的代码。下面说的是它现在的样子。',
		'Delegates the account (EIP-7702)':
			'这笔交易带有 EIP-7702 委托授权：协议应用的每一份，都会把签名者账户的代码设为所列的合约，之后由那个合约掌控这个账户的一切。每一份是否生效，在它旁边写明。',
		'What the signed authorization does':
			'签了之后，这份授权就是一份许可：任何拿到它的人都可以把它放进一笔 EIP-7702 交易（类型 4），由任何账户发送；协议随后把签名者账户的代码设为委托合约的代码，那段代码掌控这个账户的一切，直到另一份授权替换它。',
		'Transaction type: not stated':
			'请求没有写交易类型，也没有某一类型特有的字段：由钱包决定用哪种。',
		'Names shown for addresses':
			'代币的名称和符号来自代币合约自己，ENS 名称来自反向记录并做了正向核对：合约可以给自己起任何名字。每个名称旁都显示了地址。',
		'What the items are worth': '这里不知道价格：请自己比较这张单给出的东西和下单人收回的东西。',
		'Who the spender is': '这里没有检查被授权方是知名合约还是某个人的账户。',
		'What accepts this signature':
			'消息签名由拿到它的代码或服务去校验；请求没有说是谁，所以它会被当作什么来接受，这里确定不了。',
		'Where this signature is used':
			'除非消息文字里写了，否则消息签名不绑定任何网站、合约或链；仅凭请求确定不了它会用在哪里。',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'第一行是登录消息的格式。它写的域名没有和请求签名的网站核对，消息其余部分也没有解析。'
	}
} satisfies DetailsText;
