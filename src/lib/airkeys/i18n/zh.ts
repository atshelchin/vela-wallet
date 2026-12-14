/** AirKeys 面板的文字，简体中文（结构见 en.ts）。 */
import type { AirKeysStrings } from './en.ts';

export const airkeysZh = {
	title: '一个 AirKeys 签名请求',
	digits: {
		label: '与手机核对',
		compare: '手机会显示它要签的内容的前几位。两者必须相同。',
		how: '由 Elume 在这里根据请求算出'
	},
	what: {
		safeTx: '一笔 Safe 交易',
		typed: (type: string) => `结构化数据：${type}`,
		message: '一条消息（personal_sign）',
		messageHex: '一条消息，以字节表示（不是可打印的文字）',
		safe: 'Safe',
		contract: '验证合约',
		chain: '链',
		chainHow: '根据签入的 chainId 得出名称',
		safeTxHash: '这个摘要就是这笔交易的 safeTxHash。',
		safeTxHashHow: 'Safe 自己对交易的哈希；前提是该合约是 Safe（v1.3.0 或更新），这里没有核实'
	},
	signer: {
		label: (index: number) => `用 AirKeys 账户 #${index} 签名`,
		eoa: '普通账户（EOA）',
		how: '这是请求写的；只有这确实是手机上这个编号的账户时，手机才会签'
	},
	proves: {
		title: '数字相同能说明什么',
		yes: '手机要签的，就是 Elume 在这里读到的数据。',
		no: 'Elume 看不到手机，无法知道手机拍的是不是同一个码。八位数字只是一个简短的核对：有心人可以造出开头相同的其他数据。',
		not: '这些数字不说明数据会做什么。下面的报告会解释。'
	},
	details: {
		title: '摘要，以及 Elume 解释的内容',
		digest: '完整摘要',
		typedHow: 'EIP-712：keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191：keccak256("\\x19Ethereum Signed Message:\\n" ‖ 长度 ‖ 消息)',
		copy: '复制摘要',
		id: '请求 id',
		checks: (method: string) =>
			`Elume 在下面把它当作这个账户的 ${method} 请求来解释。由这个请求反推回去，摘要相同。`,
		checksHow: '根据交给引擎的请求重新算出的摘要',
		checksFailed: '由 Elume 要交给引擎的请求反推回去，摘要不同，所以 Elume 不解释它。',
		threshold:
			'一位所有者的签名不会让它执行。要等足够多的所有者（Safe 的门槛）签名后，Safe 才会执行它。下面的报告会尽量从链上读出所有者、门槛和 nonce。',
		request: '交给引擎的请求',
		below: '下面是 Elume 对这个请求的常规报告，其中每条陈述都有自己的标签。'
	},
	stopped: {
		head: '这是一个 AirKeys 请求，但它无效。手机会拒绝它。',
		reason: '原因',
		rule: '由 Elume 在这里按 AirKeys 协议的规则检查。什么都不会被签，所以没有数字可核对。',
		why: {
			too_large: '请求超过 1 MiB。',
			not_json: '请求不是一个 UTF-8 的 JSON 对象。',
			member_twice: '同一个对象里有两个同名成员。',
			bad_number: 'JSON 数字不是 2^53 − 1 以内的整数（更大的数请写成字符串）。',
			lone_surrogate: '文字里有一个单独的代理项转义，它不是一个字符。',
			null_field: '有字段是 null。',
			version: '只读取协议第 1 版（"airkeys": 1）。',
			type: 'Elume 只读取 AirKeys 的 "evm-sign" 请求。',
			unknown_field: '协议没有定义的字段。',
			missing_field: '缺少协议要求的字段。',
			bad_id: 'id 必须是 1 到 64 个字母、数字、"_" 或 "-"。',
			bad_from: '"from" 必须是含有 "index" 和 "address" 的对象。',
			bad_index: '账户编号必须是 0 到 2147483647 之间的整数。',
			bad_address: '地址不是 0x 加 40 位十六进制数字。',
			bad_checksum: '地址字母的大小写与它的 EIP-55 校验不符。',
			both_payloads: '同时有 "typedData" 和 "message"：一个请求只能有其中一个。',
			no_payload: '既没有 "typedData" 也没有 "message"：没有要签的内容。',
			bad_message: '消息必须是 0x 加小写十六进制，每个字节两位，至少一个字节。',
			bad_typed_data: '这份结构化数据无法按 eth_signTypedData_v4 的方式求哈希。'
		} as Record<string, string>
	},
	privacy:
		'读取这个请求、算出它的摘要，都在这个页面里完成：请求不会发到 Elume 的服务器。解释它会做什么时，会像对任何请求一样读取链上数据。',
	privacyLink: '会发送什么、发给谁'
} satisfies AirKeysStrings;
