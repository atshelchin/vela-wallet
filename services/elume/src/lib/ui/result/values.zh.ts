/**
 * 核心的固定回答和带值的固定句式（简体中文）：按核心的英文原句（`{}` 是值的位置）索引，每条是页面显示的模板
 * （`{v0}`、`{v1}`… 依次是那些值）。只由简体中文的作者编辑（docs/locales.md）。
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_ZH = {
	'yes: signed and sent to the network': '是：签名并发送到网络',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'未写明：单独的交易对象不说明它是要发送还是只签名',
	succeeds: '成功',
	'reverts: Error("{}")': '回滚：Error("{v0}")',
	none: '无',
	'{} bytes': '{v0} 字节',
	'{}': '{v0}',
	'not set': '未设置',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'不是：代码里没有 DELEGATECALL，只运行它自己的代码',
	'EIP-1967 proxy: runs the code of {}': 'EIP-1967 代理：运行 {v0} 的代码',
	'Safe proxy: runs the code of {}': 'Safe 代理：运行 {v0} 的代码',
	'every argument of the call is shown or marked hidden by the descriptor':
		'调用的每个参数都已显示，或由描述文件标为隐藏',
	'every argument of the message is shown or marked hidden by the descriptor':
		'消息的每个参数都已显示，或由描述文件标为隐藏',
	'has code': '有代码',
	'no code': '无代码',
	'{}: has code': '{v0}：有代码',
	'{}: no code': '{v0}：无代码',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:你的账户没有变化：这次运行中，原生币余额和读到的每个代币余额（运行事件里出现的每个代币）都没有变|observer:发送方的账户没有变化：这次运行中，原生币余额和读到的每个代币余额（运行事件里出现的每个代币）都没有变}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'这个 Safe 没有变化：这次运行中，原生币余额和读到的每个代币余额（运行事件里出现的每个代币）都没有变',
	'none: read as a transaction because it has {}': '无：因为它有 {v0}，按交易读取',
	'none: read as an EIP-7702 authorization because it has {}':
		'无：因为它有 {v0}，按 EIP-7702 授权读取',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0}把 {v1} 对发送方在代币 {v2} 上的额度设为 {v3}，实际上无上限（{v4} 个原始单位或以上）：之后它随时可以转走这些代币，直到额度用完或被撤销。函数按它的 {v5} 字节选择器认作 {v6}；别的函数也可能用同一个选择器，实际做什么由合约代码决定。',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'Elume 设为采用渠道的验证结果而不在本地编译：{v0} 的验证（{v1}）和 ABI 照它的说法采用，没有在这里重现。',
	'not on any list': '不在任何名单上',
	'not checked: {} could not be loaded ({}: no list files here)':
		'没有核对：{v0} 没能加载（{v1}：这里没有名单文件）',
	'{} serves verified sources': '{v0} 提供了经过验证的源码',
	'no verified sources found': '没有找到经过验证的源码',
	'as {} serves it, not reproduced ({} functions)': '{v0} 提供的 ABI（{v1} 个函数），未在本地核对',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0} 字节，按 Elume 的 RPC 服务返回（未经证明）',
	"none, as returned by Elume's RPC service (not proven)":
		'无，按 Elume 的 RPC 服务返回（未经证明）',
	'Deployer: {} sent the creation transaction': '部署者：{v0} 发送了创建交易',
	'Age: created {} days ({} blocks) before block {}': '创建于区块 {v2} 之前 {v0} 天（{v1} 个区块）',
	'Code: a contract ({} bytes of code)': '代码：合约（{v0} 字节代码）',
	'Code: no code at this block: an account': '代码：该区块无代码：普通账户',
	'Nonce: {} transactions sent': 'nonce：已发出 {v0} 笔交易',
	'Native balance: {} wei': '原生币余额：{v0} wei',
	'Name: {}': '名称：{v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus：GoPlus 没有为这个地址设置任何标记',
	'Name not known: Blockscout gives it no name': '名称未知：Blockscout 没有给它名字',
	'Name not known: Blockscout: HTTP {}': '名称未知：Blockscout 返回 HTTP {v0}',
	'Name not known: Blockscout: no answer in time': '名称未知：Blockscout 没有及时回答',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'部署者 {v0}：名称未知：Blockscout 没有给它名字',
	"Transactions: {} or more (Blockscout's first page)":
		'交易数：{v0} 笔或以上（Blockscout 的第一页）',
	'answered ({})': '已回答（{v0}）',
	'Token holdings: no ERC-20 tokens': '持有代币：没有 ERC-20 代币',
	'First transaction: {} in block {} ({})': '首笔交易：区块 {v1} 中的 {v0}，{v2}'
} satisfies ValueTemplates;
