/**
 * 核心发现标题的大白话：一句"是什么"，一句"这意味着什么"（点开才显示）。
 * 只说它是什么、会让什么发生；不说"安全/危险/诈骗"，不给建议。
 * 动态标题按 CORE_TITLES 的 `{}` 模式写，`v.args` 是它的值。
 */
import type { Catalogue } from './types.ts';

const IMPL: Record<string, string> = {
	'No verified sources': '代理背后实际运行的代码没有公开、可核对的源代码。',
	'Partial match': '代理背后实际运行的代码和公开的源代码对得上，但不是逐字一致。',
	Verified: '代理背后实际运行的代码有公开、可核对的源代码。',
	'Code on chain not read': '代理背后实际运行的代码，这次没有从链上读取。',
	'The sources do not reproduce the code':
		'代理背后实际运行的代码，和公开的源代码编译出来的结果对不上。',
	'Not verified locally': '代理背后实际运行的代码，没有在你的浏览器里重新核对。',
	'Not compiled locally': '代理背后实际运行的代码，它的源代码没有在你的浏览器里重新编译核对。',
	'Sources could not be looked up': '代理背后实际运行的代码，这次查不到它的源代码。'
};

export const plainZh: Catalogue = {
	'What the signed authorization does': {
		say: '签了它，委托合约的代码就可以以你的账户身份运行，任何带上它的交易都行。',
		observer: '签了它，委托合约的代码就可以以发送方的账户身份运行，任何带上它的交易都行。',
		means:
			'任何拿到这份已签授权的人，都能把它放进一笔 EIP-7702 交易，由任何账户发送；之后账户运行委托合约的代码，那段代码掌控账户的一切，直到另一份授权替换它。'
	},
	"The authorization's nonce is already used": {
		say: '这份授权的 nonce（序号）已经用过：它不会生效。',
		means: '账户的 nonce 已经超过所签的那个；nonce 对不上的授权会被协议跳过。'
	},
	'The authorization is for a later nonce': {
		say: '这份授权签的 nonce（序号）比账户当前的更靠后。',
		means: '要等账户用掉之前的 nonce，它才可能生效。'
	},
	"Whether the authorization's nonce is current is not determined": {
		say: '这份授权的 nonce（序号）是否当前，未能确定。',
		means: '没有写明账户（未签名的授权不含账户），读不到它的 nonce，所以不知道协议会不会应用它。'
	},
	"The signature is another account's": {
		say: '这份签名恢复出来的是另一个账户，不是被要求签名的那个。',
		means: '授权是另一把私钥签的：它委托的是那个账户，不是请求里写的账户。'
	},
	"The order's zone has no code": {
		say: '订单指定的 zone 在读取的区块上没有代码。',
		means: '受限订单只能由下单人自己成交，或经 zone 批准成交；这个地址上没有可以批准的合约代码。'
	},
	"The signature may be checked as a contract's": {
		observerMeans:
			'按 ERC-1271 核对签名的一方会去问发送方账户运行的代码（EIP-7702），由那段代码决定接受什么。',
		say: '你的账户运行着委托的代码，这份签名可能由那段代码来核对。',
		observer: '发送方的账户运行着委托的代码，这份签名可能由那段代码来核对。',
		means:
			'按 ERC-1271 核对签名的一方会去问你的账户运行的代码（EIP-7702），由那段代码决定接受什么。'
	},
	// 盲测 4（核心）：批量里一项自己的到期、另一条链、批量里的 DELEGATECALL、登录消息。
	'An allowance has already expired': {
		say: '这份签名里有一项额度已经过期。',
		means:
			'批量里每种代币都有自己的到期时间；这一项已经过了，只有它不能再用，其他各项按各自的时间。'
	},
	'The typed data is for another chain': {
		say: '这份结构化数据写的链，与随请求一起给出的链不同。',
		means: '签名在它的域所写的那条链上核对，与钱包当前在哪条链无关。'
	},
	'A call in the batch is a DELEGATECALL': {
		say: '批量里有一个调用是 DELEGATECALL。',
		means: '那段代码会以 Safe 自身的身份运行，能动它的存储和资产；第 ① 步写明是哪个地址。'
	},
	'Data may be a hash': {
		say: '消息内容是 32 字节，可能是任何东西的哈希。',
		means:
			'签一个哈希就是签下它代表的东西（一笔交易、一笔 Safe 交易、一条消息），而从这 32 字节看不出那是什么。'
	},
	'A key appears twice in the typed data': {
		say: '结构化数据里同一个键出现了两次。',
		means: '不同的程序可能读到不同的那一个值：钱包显示的和合约核对的可能不是同一个。'
	},
	'The message holds hidden or direction-changing characters': {
		say: '消息里有隐藏字符或会改变文字方向的字符。',
		means: '屏幕上看到的文字可能和实际签下的不同；Elume 把这些字符显示成转义。'
	},
	'One owner can act alone': {
		say: '执行后这个 Safe 只要一个所有者签名就能操作。',
		means: '门槛是 1：任何一个所有者都能单独动用这个 Safe 的一切。'
	},
	'What the inner message is': {
		say: '内层消息是什么，这里确定不了。',
		means: 'Safe 消息里包着的数据没有可读的格式，Elume 只能给出它的长度和内容。'
	},
	'The sign-in URI is on another host than its domain': {
		say: '登录消息的 URI 与它写的域名不在同一主机上。',
		means: '登录后的会话属于 URI 所在的主机，而不是消息写的那个域名。'
	},
	'Sign-in resources on other hosts': {
		say: '登录消息还授予了其他主机上的资源。',
		means: '除了它自己的域名，消息还列出了其他网站的资源；第 ① 步写明是哪些。'
	},
	'The sign-in has no expiration time': {
		say: '登录消息没有写过期时间。',
		means: '登录后的会话，消息里没有写它什么时候结束。'
	},
	'The sign-in expires far in the future': {
		say: '这次登录最长可以有效一年或更久。',
		means: '它的过期时间在签发之后一年或更久。'
	},
	"The sign-in domain is the message's claim": {
		say: '登录消息里写的网站，只是消息自己的说法。',
		means: '钱包会拿它和实际发起请求的网站比对；Elume 看不到那个网站，所以这个域名只是消息的说法。'
	},
	'Called function: no database name fits': {
		say: '签名库里没有一个名字对得上这次调用。',
		means: '签名库里有这个函数编号的名字，但没有一个的参数与调用数据的长度对得上：函数没有被识别。'
	},
	'On a block list': {
		say: '对方在一份黑名单上。',
		means:
			'名单的发布方把这个地址列为应当拒绝往来的地址；这是关于名单的事实，不是 Elume 的判断。第 ① 步写明是哪份名单。'
	},
	"A token's events and its balance differ by rounding": {
		say: '代币事件里的数量与余额实际变化因取整而略有不同。',
		means:
			'代币事件所报的数量和余额实际变化的数量相差一个左右的最小单位，按份额记账的代币取整时会这样。'
	},
	"A token's events and its balances disagree": {
		say: '代币事件里的数量与余额实际变化不一致。',
		means:
			'代币自己发出的事件所报的数量，和这次运行里余额实际变化的数量不同（按份额记账的代币取整时可能差一个最小单位）。'
	},
	'The request fails in simulation': {
		say: '按这次模拟，这个请求会失败：合约中止了它，它要做的事都不会发生。',
		means:
			'模拟在读取到的链上状态上运行它；在这个状态下调用会回退。原因见第 ② 步，按合约给出的原样。'
	},
	'The calldata is not encoded canonically': {
		say: '调用数据里有函数用不到、或位置不规范的多余字节。',
		means:
			'钱包解读它时显示的内容，可能和合约实际执行的不一样；这些多余的字节（填充、尾随数据）函数不读，但仍然被签了。'
	},
	"A router command's input is not encoded canonically": {
		say: '路由合约的某条命令里有多余或位置不规范的字节。',
		means: '钱包为这条命令显示的内容，可能和路由合约实际执行的不一样。'
	},
	'The calldata does not fit the function': {
		say: '调用数据的形状和函数要求的不一致。',
		means: 'Elume 没法按函数的方式读出参数；它实际做什么无法确定。'
	},
	'No candidate signature fits the calldata': {
		say: '已知的函数签名里，没有一个和这些字节对得上。',
		means: 'Elume 无法判断调用的是哪个函数、参数是什么。'
	},
	'More than one signature fits these bytes': {
		say: '有不止一个已知函数和这些字节对得上。',
		means: '光看字节，无法判断到底是哪一个函数。'
	},
	'The rendering rests on bytes that do not decode strictly': {
		say: '这段可读说明所依据的字节，并不能被干净地解码。',
		means: '它显示的内容可能和合约实际读取的不完全一样。'
	},
	'The rendering shows a value the bytes do not hold': {
		say: '这段可读说明显示了一个签名字节里并没有的值。',
		means: '这里 Elume 解码出的数值读自请求的字节；那段说明只是它的作者的说法。'
	},
	// 授权与签名
	'Grants an allowance': {
		observerMeans: '授权之后，对方不需要发送方再签名，就能在授权范围内把发送方的代币转走。',
		say: '这会让对方可以动用你的代币，直到你收回授权。',
		observer: '这会让对方可以动用发送方的代币，直到发送方收回授权。',
		means: '授权之后，对方不需要你再签名，就能在授权范围内把你的代币转走。'
	},
	'Grants a token allowance': {
		observerMeans: '在额度用完或发送方收回授权之前，对方随时可以把这些代币转走。',
		say: '这会让对方可以动用你一定数量的代币。',
		observer: '这会让对方可以动用发送方一定数量的代币。',
		means: '在额度用完或你收回授权之前，对方随时可以把这些代币转走。'
	},
	'Grants an unlimited token allowance': {
		observerMeans: '无上限的授权也包括发送方以后收到的同种代币，直到发送方主动收回。',
		say: '这会让对方可以动用你这种代币的任意数量。',
		observer: '这会让对方可以动用发送方这种代币的任意数量。',
		means: '无上限的授权也包括你以后收到的同种代币，直到你主动收回。'
	},
	'Grants an unlimited token allowance by permit': {
		say: '这个签名会让对方可以动用你这种代币的任意数量，不需要你另发交易。',
		observer: '这个签名会让对方可以动用发送方这种代币的任意数量，不需要发送方另发交易。',
		means: '这种 permit 签名任何人都可以提交上链，提交后的效果和一笔无上限授权一样。'
	},
	'Grants a Permit2 allowance': {
		observerMeans: '在额度和期限之内，对方可以通过 Permit2 把发送方的代币转走，不用再问发送方。',
		say: '这会让对方通过 Permit2 动用你的代币。',
		observer: '这会让对方通过 Permit2 动用发送方的代币。',
		means: '在额度和期限之内，对方可以通过 Permit2 把你的代币转走，不用再问你。'
	},
	'Grants an unlimited Permit2 allowance': {
		observerMeans: '发送方持有多少这种代币，对方就能通过 Permit2 转走多少，直到授权到期或被收回。',
		say: '这会让对方通过 Permit2 动用你这种代币的任意数量。',
		observer: '这会让对方通过 Permit2 动用发送方这种代币的任意数量。',
		means: '你持有多少这种代币，对方就能通过 Permit2 转走多少，直到授权到期或被收回。'
	},
	'Unlimited Permit2 allowance': {
		say: '对方可以通过 Permit2 转走你持有的全部这种代币。',
		observer: '对方可以通过 Permit2 转走发送方持有的全部这种代币。',
		means: '额度没有上限：钱包里这种代币有多少，对方在到期前就能转走多少。'
	},
	'Unlimited allowance': {
		observerMeans: '这个授权一直有效，直到发送方主动收回。',
		say: '对方可以转走你这种代币的全部，现在的和以后收到的都算。',
		observer: '对方可以转走发送方这种代币的全部，现在的和以后收到的都算。',
		means: '这个授权一直有效，直到你主动收回。'
	},
	'The allowance never expires': {
		observerMeans: '除非发送方主动收回或额度用完，它会一直有效。',
		say: '这个授权实际上没有到期时间。',
		means: '除非你主动收回或额度用完，它会一直有效。'
	},
	'No practical deadline': {
		say: '这个签名几乎没有截止时间。',
		means: '在它被用掉之前，任何时候都可以被提交上链。'
	},
	'Already expired': {
		say: '这个签名已经过了截止时间。',
		means: '截止时间早于链上最新区块的时间，链上会拒绝它，它不能再被使用。'
	},
	'The nonce is already used': {
		say: '这个签名的 nonce（序号）已经被用掉了。',
		means: '每个 nonce 只能用一次；它已被用过，这个签名不会再生效。'
	},
	'Permit2 cannot move this token yet': {
		say: '你还没有授权 Permit2 动用这种代币，这个签名暂时转不走它。',
		observer: '发送方还没有授权 Permit2 动用这种代币，这个签名暂时转不走它。',
		means: '要等你另发一笔授权 Permit2 的交易之后，这个签名才可能被用上。'
	},
	'The recipient is not signed': {
		say: '代币最后转到哪里，不在你签的内容里。',
		observer: '代币最后转到哪里，不在发送方签的内容里。',
		means: '对方使用这个签名时，可以自己决定收款地址。'
	},
	'The spender has no code': {
		say: '被授权的地址上没有合约代码。',
		means: '它可能是一个由私钥控制的普通账户，也可能是这条链上还没部署的合约。'
	},
	'Who the spender is': {
		say: 'Elume 没有查被授权的是谁。',
		means: '它是知名合约还是某个人的账户，这次没有检查。'
	},
	'What it lets someone do': {
		say: '签好的内容交给别人以后，别人可以凭它去完成签名里写的事。',
		means: '签名一旦给出，用不用、什么时候用，由拿到它的人决定。'
	},
	'Grants a delegate': {
		say: '这会让另一个地址替你在某个合约里操作。',
		observer: '这会让另一个地址替发送方在某个合约里操作。',
		means: '被委托的地址能做什么（借款、赎回、转移仓位等）取决于那个合约的代码。'
	},
	'Transfers ownership': {
		say: '这会把某个合约的所有权交给另一个地址。',
		means: '新的所有者能做什么（升级、改参数、转走里面的资产）取决于那个合约的代码。'
	},
	'Delegates the account (EIP-7702)': {
		say: '这会让你的账户改用另一个合约的代码（EIP-7702）。',
		observer: '这会让发送方的账户改用另一个合约的代码（EIP-7702）。',
		means: '设好之后，那段代码可以控制你账户里的全部资产。'
	},
	'Delegation assumed': {
		observerMeans:
			'请求里没有带委托签名，Elume 假定发送方按这条链和下一个 nonce（序号）来签；实际不同时结果会不同。',
		say: '这次检查假定你会为这次委托签名。',
		observer: '这次检查假定发送方会为这次委托签名。',
		means:
			'请求里没有带委托签名，Elume 假定你按这条链和下一个 nonce（序号）来签；实际不同时结果会不同。'
	},
	'ETH sent to the account afterwards leaves it': {
		say: '委托之后，别人转进你账户的 ETH 没有留下，而是被转到了另一个地址。',
		observer: '委托之后，别人转进发送方账户的 ETH 没有留下，而是被转到了另一个地址。',
		means: '这是在模拟里看到的：账户的新代码会把收到的 ETH 转走。'
	},
	'Checked through the delegate': {
		say: '这里检查的是你的账户委托给的那段代码。',
		observer: '这里检查的是发送方的账户委托给的那段代码。',
		means: '账户以后可以换委托对象；这里说的是它现在的样子。'
	},
	'Domain has no chain ID': {
		say: '这份签名请求没有写明是哪条链。',
		means:
			'它的域里没有链 ID。这个签名在别的链上是否也被接受，取决于检查它的合约会不会自己加上链；Elume 没有确定这一点。'
	},
	'Not bound to a chain': {
		say: '这个签名在其他链上也可能被使用。',
		means: '只要别的链上的同一个合约接受它，这个签名在那里也有效。'
	},
	'Whether the token honours this': {
		say: 'Elume 没有核对这个代币是否按标准处理这种签名。',
		means: '代币合约实际怎么做，由它自己的代码决定。'
	},
	'Looks like Sign-In with Ethereum (EIP-4361)': {
		say: '这是一条用钱包登录网站的消息。',
		means: 'Elume 没有核对消息里写的网站，是不是正在请你签名的那个网站。',
		observerMeans: 'Elume 没有核对消息里写的网站，是不是请发送方签名的那个网站。'
	},

	// 订单
	'Part of the proceeds goes to another address': {
		say: '成交所得有一部分会转到另一个地址。',
		means: '除了付给你的部分，订单还写明了一笔付给其他地址的款项。',
		observerMeans: '除了付给发送方的部分，订单还写明了一笔付给其他地址的款项。'
	},
	'Almost nothing comes back to the offerer': {
		say: '这张单给出东西，换回的却几乎没有。',
		means: '订单写明付给你的总量非常少；谁来成交，谁就能拿走你给出的东西。',
		observerMeans: '订单写明付给发送方的总量非常少；谁来成交，谁就能拿走发送方给出的东西。'
	},
	'What comes back to the offerer': {
		say: '这张单写明了你给出东西后能拿回什么；这里不知道价格。',
		observer: '这张单写明了发送方给出东西后能拿回什么；这里不知道价格。',
		means: 'Elume 读的是数额，不是这些东西值多少钱：请自己比一比。'
	},
	'Nothing comes back to the signer': {
		say: '你给出东西，而这张单付出的一切都给了别的地址。',
		observer: '发送方给出东西，而这张单付出的一切都给了别的地址。',
		means: '谁来成交，谁就拿走你给出的东西；它付出的没有一样到你手里。',
		observerMeans: '谁来成交，谁就拿走发送方给出的东西；它付出的没有一样到发送方手里。'
	},
	'Cancelling it before it is used': {
		say: '这个签名在被使用前怎样取消：靠它的 nonce，而不是撤销授权。',
		means: '撤销授权后这个签名仍然可以使用；只有用掉它的 nonce 才能取消。'
	},
	'The sign-in account is not the signer': {
		say: '消息登录的账户，不是被要求签名的那个账户。',
		means: '签名会是你的，签的却是一条写着另一个账户的消息。',
		observerMeans: '签名会是发送方的，签的却是一条写着另一个账户的消息。'
	},
	'A module can act for the Safe alone': {
		say: '这会启用一个模块：此后它无需任何所有者签名就能从 Safe 转走任何东西。',
		means: '在这个模块被停用之前，所有者的签名门槛对它不起作用。'
	},
	"Another account's assets move": {
		say: '在这次运行中，另一个账户的资产被转出。',
		means: '重新运行显示，资产离开了发送方以外的某个账户。'
	},
	'The data reads as a grant, but the address has no code': {
		say: '数据读起来像一项授权，但被调用的地址上没有代码，所以那里什么都不会执行。',
		means: '在读取的区块上，这个调用不会授权也不会转走任何东西；以后仍可能在那里部署代码。'
	},
	'Nothing comes back to the offerer': {
		say: '这张单给出东西，却不付给你任何东西。',
		observer: '这张单给出东西，却不付给发送方任何东西。',
		means: '谁来成交这张单，谁就能拿走你给出的东西，付款都给了别人。',
		observerMeans: '谁来成交这张单，谁就能拿走发送方给出的东西，付款都给了别人。'
	},
	'Payments to others': {
		say: '这张单的付款去了你以外的地址。',
		observer: '这张单的付款去了发送方以外的地址。',
		means: '订单里有付款项指定付给别的地址。'
	},
	'What comes back for each item given': {
		say: '这张单是多件东西一起卖的，没有写每件换回多少。',
		means: '订单只写了总共换回什么，没有按件分开。'
	},
	'What the items are worth': {
		say: 'Elume 不知道这些东西值多少钱。',
		means: '这里没有价格信息，只能对照给出什么、换回什么。'
	},
	'Whether the items can move': {
		say: 'Elume 没有查这些东西现在能不能被转走。',
		means: '成交需要你事先授权 Seaport（或它的通道合约）；这次没有读取。',
		observerMeans: '成交需要发送方事先授权 Seaport（或它的通道合约）；这次没有读取。'
	},
	'Whether the tokens can move': {
		say: 'Elume 没有查卖出的代币是否已授权给结算合约。',
		means: 'CoW 成交需要你事先授权它的中转合约；这次没有读取。',
		observerMeans: 'CoW 成交需要发送方事先授权它的中转合约；这次没有读取。'
	},
	'The reactor cannot fill this order as signed': {
		say: '签名里的转账数量和订单写的不一致，这张单按现在的签名成交不了。',
		means: '撮合合约会按订单重新算出转账并核对签名，两者对不上就会拒绝。'
	},
	"UniswapX's order format, but not a reactor Elume lists": {
		say: '看起来是 UniswapX 订单，但接收签名的地址不是 Elume 已知的 UniswapX 合约。',
		means: 'UniswapX 的订单通常交给它公开部署的撮合合约；这个地址不在那份名单里。'
	},
	'What the witness means': {
		say: '签名里附带的订单内容，由对方的合约来解释。',
		means: 'Elume 没有解读它具体承诺了什么。'
	},
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer": {
		say: '订单附带的钩子会把你的代币授权或转给 CoW 中转合约以外的地址。',
		observer: '订单附带的钩子会把发送方的代币授权或转给 CoW 中转合约以外的地址。',
		means: '钩子会在成交前后自动执行；这里它用你的签名把代币的使用权交了出去。',
		observerMeans: '钩子会在成交前后自动执行；这里它用发送方的签名把代币的使用权交了出去。'
	},

	// 兑换
	'Accepts less than this run returned': {
		say: (v) =>
			v.min && v.got
				? `这笔兑换的最低到账数量只有 ${v.min}${v.assumed ? '（若以收到的代币计）' : ''}，而这次模拟换到 ${v.got}。`
				: '这笔兑换允许的最低到账数量，低于这次模拟换到的数量。',
		means: '如果成交时价格变差或被人抢先交易，到账可能远少于现在看到的数量。'
	},

	// 合约
	'Upgradeable proxy': {
		say: (v) => `${v.subject ?? '这个合约'}的代码可以被它的管理者换掉。`,
		means:
			'它存着所运行代码的地址：现在看到的是当前那段代码，控制代理的人可以随时把它指向别的代码。'
	},
	'Proxy readings disagree': {
		say: (v) => `${v.subject ?? '这个合约'}背后实际运行的代码，两个来源说法不一致。`,
		means: '代理合约会把调用交给另一段代码运行；不同来源对那段代码是什么给出了不同答案。'
	},
	'Not a recognized proxy': {
		say: (v) => `${v.subject ?? '这个合约'}会调用别的代码，但不是常见的代理结构。`,
		means: '它可能是自定义的代理，也可能只是调用了一些库；实际运行什么不完全确定。'
	},
	'No verified sources': {
		say: (v) => `${v.subject ?? '这个合约'}没有公开、可核对的源代码。`,
		means: '看不到源代码，就没法读懂它会做什么。'
	},
	'Implementation: {}': {
		say: (v) => IMPL[v.args[0]] ?? `代理背后实际运行的代码：${v.args[0]}。`,
		means: '代理合约每次调用都交给这段代码运行，所以它才决定合约做什么。'
	},
	'Partial match': {
		say: (v) => `${v.subject ?? '这个合约'}公开的源代码和链上代码基本对得上，但不是逐字一致。`,
		means: '代码本身相同，差别只在注释、命名、文件结构这类不影响运行的地方。'
	},
	'Function not in the ABI': {
		say: '调用的函数不在这个合约公开的接口里。',
		means: '这次调用可能落到 Elume 没认出的代码上，比如自定义代理或兜底函数。'
	},
	'Called function, probably {}': {
		say: (v) => `调用的函数很可能是 ${v.args[0]}。`,
		means: '这是按函数编号在公开数据库里查到的；不同函数可能共用同一个编号。'
	},
	'Arguments, if the function is {}': {
		say: (v) => `如果函数确实是 ${v.args[0]}，参数是这样读的。`,
		means: '没有合约自己的接口说明，参数是按查到的函数来解读的。'
	},
	'Not a contract': {
		say: '读取时这个地址上还没有合约代码（以后仍可能被部署）。',
		means: '发给它的数据现在不会运行任何代码；以后这里会部署什么，Elume 无法知道。'
	},
	'Address profile': {
		say: 'Elume 向区块浏览器查了这个地址的基本信息。',
		means: '比如它是谁创建的、什么时候创建、有过多少笔交易；这些是浏览器的说法。'
	},
	'EntryPoint {}': {
		say: (v) => `这个地址是标准的 EntryPoint ${v.args[0]} 部署地址。`,
		means: 'EntryPoint 是智能账户统一的入口合约；这里只核对了地址。'
	},
	'Names shown for addresses': {
		say: '页面上显示的名字，来自代币和地址自己的说法。',
		means: '合约可以给自己起任何名字，所以每个名字旁边都附上了地址。'
	},
	"Rendered with Elume's ERC-20 template": {
		say: '这里按标准代币操作来展示。',
		means:
			'没有找到这个合约专门的展示文件；函数编号是标准代币的，就按代币操作解读，合约实际行为不一定标准。'
	},
	'What the token list and the ERC-20 template say this does': {
		say: '这是按代币列表和标准代币模板读出的操作。',
		means: '列表给出代币的名字，标准给出函数的含义；代币合约自己的代码才决定它实际做什么。'
	},
	'What the template says this does': {
		say: '这是按标准代币模板读出的操作。',
		means: '模板是按函数编号套用的，合约的代码才决定它实际做什么。'
	},
	'What the descriptor says this does': {
		say: '这是钱包展示文件对这个操作的说法。',
		means: '这个说法来自写展示文件的人，不是从合约代码推出来的。'
	},
	'Descriptor not attested': {
		say: '没有你信任的审计方为钱包的这份展示说明背书。',
		means: '所以它的展示内容只能当作参考。'
	},
	'Arguments the descriptor hides on purpose': {
		observerMeans: '这些参数仍在发送方签的内容里，只是钱包界面上看不到。',
		say: '展示文件有意不显示一些参数。',
		means: '这些参数仍在你签的内容里，只是钱包界面上看不到。'
	},
	'Arguments this rendering does not show': {
		say: '有些参数在你签的内容里，但这个展示没有显示。',
		observer: '有些参数在发送方签的内容里，但这个展示没有显示。',
		means: '展示文件既没显示它们，也没把它们标为隐藏。'
	},
	'The rendering is incomplete': {
		say: '钱包展示文件没能完整解读这个请求。',
		means: '有一部分内容没有对应的展示格式。'
	},
	'contract call': {
		say: '这是一次合约调用。',
		means: '交易会调用某个合约的函数，具体做什么由合约的代码决定。'
	},
	'plain transfer, by shape': {
		say: '这看起来是一笔普通转账。',
		means: '交易没有附带调用数据；如果收款方是合约，它的代码仍然可能运行。'
	},
	'Transaction type: not stated': {
		say: '请求没有写明交易类型，由钱包决定。',
		means: '交易类型决定手续费等字段怎么填写。'
	},
	'Transaction type: set code (EIP-7702)': {
		observerMeans: '这类交易可以把发送方账户的代码设成某个合约的代码。',
		say: '这是一笔会改变账户代码的交易（EIP-7702）。',
		means: '这类交易可以把你账户的代码设成某个合约的代码。'
	},
	'Transaction type: legacy': {
		say: '交易类型：传统交易。',
		means: '交易类型决定手续费等字段怎么填写。'
	},
	'Transaction type: access list (EIP-2930)': {
		say: '交易类型：访问列表（EIP-2930）。',
		means: '交易类型决定手续费等字段怎么填写。'
	},
	'Transaction type: dynamic fee (EIP-1559)': {
		say: '交易类型：动态手续费（EIP-1559）。',
		means: '交易类型决定手续费等字段怎么填写。'
	},
	'Transaction type: blob (EIP-4844)': {
		say: '交易类型：blob（EIP-4844）。',
		means: '交易类型决定手续费等字段怎么填写。'
	},
	"The account's own call is interpreted by its code": {
		say: '智能账户要执行的内容，由账户自己的代码来解释。',
		means: '不同智能账户的实现不同；只有找到展示文件时才会显示它。'
	},
	'What the call forwards, by its signature': {
		say: '按函数签名看，这个调用会转去执行别的调用。',
		means: '这是根据函数名推断的，真正执行什么由合约的代码决定。'
	},

	// 智能账户与 Safe
	'A failing operation is still included': {
		say: '即使这个操作执行失败，它仍会被打包上链，手续费照付。',
		means: '失败时只撤销操作的效果，手续费不会退还。'
	},
	'Refused by the EntryPoint, then run without it': {
		say: 'EntryPoint 拒绝了这个操作；下面是绕开它直接运行的结果。',
		means: '按现在的样子提交，它不会执行，除非失败的原因是只有打包者才能补上的东西。'
	},
	Validation: {
		say: '这个操作没有通过 EntryPoint 的验证。',
		means: '验证不过的操作不会执行；Elume 在跳过验证的情况下近似运行了它。'
	},
	'User operation execution context': {
		say: '这次模拟的运行方式和真实打包略有不同。',
		means: '调用者和真实情况一致，但发起交易的地址和 gas 限制是近似的。'
	},
	'Safe execution context': {
		say: '这次模拟以 Safe 自己的身份执行了这笔交易。',
		means: '就像链上真正执行时那样，由 Safe 发起调用。'
	},
	'Approvals assumed': {
		say: '模拟时假定其他签名者都已经批准。',
		means: 'Safe 需要足够多的签名者批准；这里假定已经凑齐，没有核对真实签名。'
	},
	'Approvals given as approved hashes': {
		say: '模拟里用另一种形式提供了签名者的批准。',
		means: '对 Safe 来说效果相同；但如果有检查签名格式的守卫合约，结果可能不同。'
	},
	DELEGATECALL: {
		say: '这会让另一段代码以你的 Safe 的身份运行。',
		observer: '这会让另一段代码以发送方的 Safe 的身份运行。',
		means: '那段代码可以完全控制 Safe 的存储和资产。'
	},
	'DELEGATECALL to {}': {
		say: (v) => `这会以你的 Safe 的身份运行 ${v.args[0]} 的代码。`,
		observer: (v) => `这会以发送方的 Safe 的身份运行 ${v.args[0]} 的代码。`,
		means: 'DELEGATECALL 让目标代码直接在 Safe 内部运行，拥有和 Safe 一样的权限。'
	},
	'DELEGATECALL, emulated': {
		say: '模拟用一种替代的方式让目标代码以 Safe 的身份运行，和 Safe 真正执行时不完全一样。',
		means:
			'那段代码看到的调用方、它在调用里读到的 Safe 自身代码，以及 Safe 在外围的检查、守卫和退款，都可能与真实执行不同。'
	},
	'A DELEGATECALL that reads as a token call': {
		say: '这看起来像普通的代币转账，实际是让另一段代码以 Safe 的身份运行。',
		means: '函数名只是名字，真正运行的是目标地址的代码，它可以动用 Safe 的一切。'
	},
	'The Safe would not execute it as signed': {
		say: '按现在签的内容，这笔 Safe 交易不会被执行。',
		means: '例如它的 nonce（序号）已经被用过；所以没有模拟，也没有显示效果。'
	},
	"The Safe's implementation changes": {
		say: '这会替换你的 Safe 背后运行的代码。',
		observer: '这会替换发送方的 Safe 背后运行的代码。',
		means: '替换之后，Safe 的一切行为都由新代码决定。'
	},
	"What the Safe's call does": {
		say: 'Elume 没能把这笔 Safe 交易归结成几件具体的事。',
		means: '专业模式的完整报告里列出了已知的部分。'
	},
	'Whether the nonce is current': {
		say: 'Elume 没有查这笔 Safe 交易的 nonce（序号）是不是当前的。',
		means: '如果 nonce 是将来的，这个签名以后仍可能被用上。'
	},
	'Who owns the Safe': {
		say: 'Elume 没有查你是不是这个 Safe 的签名者，以及需要几个人签。',
		observer: 'Elume 没有查发送方是不是这个 Safe 的签名者，以及需要几个人签。',
		means: '这些信息这次没有从链上读取。'
	},
	'What the delegatecall does beyond one run': {
		say: '那段代码在别的情况下会做什么，这次模拟看不出来。',
		means: '模拟只在一个区块的状态上跑了一次。'
	},
	'Who signs it': {
		say: '请求没有写明由谁签名。',
		means: '所以"签名者是不是资产的主人、收益是否归签名者"这类问题，这次无法判断。'
	},
	"The verifying contract (not Permit2's canonical address)": {
		say: '核对这个签名的合约，不在 Permit2 的标准地址上。',
		means: '它用的是 Permit2 的格式，但交给了另一个地址来核对；那个地址上的代码决定签名能做什么。'
	},
	'What is signed': {
		say: 'Elume 没能确定签的到底是哪一份内容。',
		means: '导出的数据没有写明是哪条链上的哪个 Safe，而签名者签的摘要要用到这两项。'
	},
	'Not compiled locally': {
		say: '合约的源代码没有在你的浏览器里重新编译核对。',
		means: '这里采信了源码平台自己的核对结果，没有亲自复现。'
	},
	"Called function, per {}'s ABI": {
		say: (v) => `按 ${v.args[0]} 提供的接口，调用的函数是这样读的。`,
		means: '接口说明来自这个平台，是它的说法，没有在这里复现。'
	},
	"Arguments, per {}'s ABI": {
		say: (v) => `参数是按 ${v.args[0]} 提供的接口解读的。`,
		means: '参数的类型和名字来自这个平台，是它的说法。'
	},
	'Universal Router commands': {
		say: '这是一组 Uniswap 路由合约的命令，按 Uniswap 公布的命令表逐条读出。',
		means: '合约是否按这张表执行，由它的代码决定。'
	},
	'V4 swap actions are listed by name only': {
		say: '其中的 V4 兑换步骤只列出了名称，没有解读参数。',
		means: '每一步具体换多少、换给谁，这里没有读出。'
	},
	'Run through the EntryPoint': {
		say: '这次模拟像打包者那样，通过 EntryPoint 运行了这个操作。',
		means: '所以 EntryPoint 的验证（签名、手续费）也一起被检查了。'
	},
	'An authorization would be skipped': {
		say: '这份委托授权的签名、nonce（序号）或链对不上，网络会跳过它，不会发生委托。',
		means: '网络只接受签名正确、nonce 和链都对得上的授权；对不上的那一份会被直接跳过。'
	},
	'An authorization is skipped': {
		say: '模拟里，网络跳过了这份委托授权，账户没有被委托。',
		means: '被跳过的授权不改变账户的代码；交易的其余部分照常执行。'
	},
	'Whether an authorization applies is not determined': {
		say: 'Elume 没能确定这份委托授权会不会生效。',
		means: '它是否生效取决于签名、账户当时的 nonce（序号）和链，这里没能全部核对。'
	},
	'An authorization valid on every chain': {
		say: '这份委托授权对所有链都有效。',
		means:
			'它的链 ID 是 0：只要账户 nonce（序号）对得上，同一份签名在任何 EVM 链上都会委托这个账户。'
	},
	'An address fails its checksum': {
		say: '请求里有地址的大小写校验对不上。',
		means: '手误或手工改动会造成这种情况；地址按它的字符读取，但它是不是本来想要的地址无法确定。'
	},
	'The account does not answer as a Safe': {
		say: '这个账户的回答不像一个 Safe。',
		means:
			'为它签的 Safe 交易只有在它确实是 Safe（或行为像 Safe）时才会执行；这里的效果是按 Safe 模拟出来的。'
	},
	'No approval answered': {
		say: 'Elume 没能读到这些东西现在有没有授权给成交方。',
		means: '合约没有回答授权查询，所以这些东西能不能被转走无法确定。'
	},
	'No code at a listed address': {
		say: '这个地址在 Elume 的名单上，但在这条链上没有代码。',
		means: '它在这里不是名单上的那个合约，所以不给它名字。'
	},
	'Read at the latest block, not the position asked for': {
		say: '这个合约是按最新区块读取的，不是按你要求的位置。',
		observer: '这个合约是按最新区块读取的，不是按这笔交易求的位置。',
		means: '所要求的区块读不到，所以合约的代码和状态可能和模拟用的不一样。'
	},
	'The message mentions what a transaction would': {
		say: '这条消息的文字提到了转账、授权这类交易才会做的事。',
		means: '签消息本身不会转走资产；拿到签名的一方会拿它做什么，从请求里看不出来。'
	},
	'The order cannot be filled yet': {
		say: '卖出的东西还没有授权给 Seaport（或它的 conduit），这张单现在还成交不了。',
		means: '在你授权之前，这些东西转不走，所以按现在的状态订单无法成交。',
		observerMeans: '在发送方授权之前，这些东西转不走，所以按现在的状态订单无法成交。'
	},
	'What accepts this signature': {
		say: 'Elume 无法确定谁会接受这个签名。',
		means: '消息签名由拿到它的代码或服务来核对；请求没有写明是谁，所以它会被当作什么也无法确定。'
	},
	'Where this signature is used': {
		say: 'Elume 无法确定这个签名会被用在哪里。',
		means: '除非消息文字写明，消息签名不绑定任何网站、合约或链。'
	},
	'The offerer does not own an offered item': {
		say: '签名的地址并不拥有这张单里的某件东西。',
		means: '在它真正拥有之前，这件东西转不走，订单按现在的状态无法成交。'
	},
	ABI: {
		say: '这个合约没有找到接口说明（ABI），调用的内容无法逐项解读。',
		means: '接口说明列出合约的函数和参数；没有它，只能按函数编号来猜。'
	},
	// 模拟
	'Fees, nonce and block': {
		say: '模拟没有算手续费，也没有核对交易 nonce（序号）。',
		means: '真实交易还要付 gas；区块时间等也取自读取状态时的那个区块。'
	},
	'What a simulation cannot promise': {
		observerMeans: '余额、价格、授权，以及排在这笔交易前面的交易，都可能让结果变化。',
		say: '上链前链上情况可能变化，结果可能和模拟不同。',
		means: '余额、价格、授权，以及排在你前面的交易，都可能让结果变化。'
	},
	"Events are the tokens' own account": {
		say: '代币的转账记录是代币合约自己报告的。',
		means: '合约可以报告任何内容；ETH 的变化则来自模拟本身。'
	},
	'Other events': {
		say: '交易还产生了一些不是标准代币事件的记录。',
		means: '它们可能说明了什么，这里没有展示。'
	},
	'Assets leave your account and nothing comes back': {
		say: '资产会离开你的账户，并且没有任何东西转回来。',
		observer: '资产会离开发送方的账户，并且没有任何东西转回来。',
		means: '付款、送礼是这样，资产被转走时看起来也一样；区别在于资产去了哪里。'
	},
	"Assets leave the sender's account and nothing comes back": {
		say: '资产会离开发送方的账户，并且没有任何东西转回来。',
		means: '付款、送礼是这样，资产被转走时看起来也一样；区别在于资产去了哪里。'
	},
	'Assets leave the Safe and nothing comes back': {
		say: '资产会离开这个 Safe，并且没有任何东西转回来。',
		means: '付款、送礼是这样，资产被转走时看起来也一样；区别在于资产去了哪里。'
	},
	'The simulation is incomplete': {
		say: '模拟没有完成，所以没有显示结果。',
		means: 'Elume 宁可不显示，也不给出只做了一半的结果。'
	},
	'The chain could not be read': {
		say: 'Elume 没能从链上读到需要的数据。',
		means: '所以这里不显示部分结果。'
	},
	'Whether assets move: the simulation did not run': {
		say: '没有运行模拟，所以不知道会不会转走资产。',
		means: '请求没有写明是哪条链，也没有选定网络。'
	},
	'What the request moves when it runs': {
		say: '这里列的是请求数据写明的内容，不是实际运行的结果。',
		means: '模拟没有显示它，所以只能按请求里的数据来读。'
	},
	'Sends tokens': {
		say: '这会把代币转给另一个地址。',
		means: '这是按函数编号认出的标准代币转账。'
	},
	'Which tokens these are': {
		say: 'Elume 没有读取这些代币的名称和小数位。',
		means: '所以数量是最小单位的原始数字。'
	}
};
