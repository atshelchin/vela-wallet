/**
 * The core's progress lines ("Reading the latest block…") and a few
 * common fact values, in the interface's language. Patterns like the
 * core-titles catalogue: `{}` stands for the core's value, placed with
 * `{0}`, `{1}`… untouched. A line with no entry stays the core's English
 * (shown with its original mark by the caller).
 */
const ZH: Record<string, string> = {
	'Reading the latest block…': '正在读取最新区块…',
	'Reading the chain…': '正在读取链上数据…',
	'Reading the code on chain…': '正在读取链上代码…',
	"Reading the implementation's code…": '正在读取实现合约的代码…',
	'Reading balances…': '正在读取余额…',
	"Reading the moved tokens' balances before and after…": '正在读取转移代币前后的余额…',
	'Reading the ERC-7730 registry and rendering with its descriptor…':
		'正在读取 ERC-7730 注册表并按展示说明解读…',
	"Asking CoW's API for the app data…": '正在向 CoW 的接口查询 app data…',
	'Starting the simulation…': '正在开始模拟…',
	'Simulating: round {}, {} state reads so far…': '正在模拟：第 {0} 轮，已读取 {1} 项状态…',
	'Reading state: round {}, {} reads so far…': '正在读取状态：第 {0} 轮，已读取 {1} 项…',
	'Asking an explorer about {}…': '正在向区块浏览器查询 {0}…',
	'Asking {} for verified sources{}…': '正在向 {0} 查询已验证的源码{1}…',
	"of the chain's native coin (18 decimals)": '这条链的原生代币（18 位小数）',
	none: '无',
	'not set': '未设置'
};
const TABLES: Record<string, Record<string, string>> = { zh: ZH };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const compiled: Record<string, { re: RegExp; template: string }[]> = {};
function patterns(code: string) {
	compiled[code] ??= Object.entries(TABLES[code] ?? {})
		.filter(([k]) => k.includes('{}'))
		.map(([k, template]) => ({
			re: new RegExp(`^${k.split('{}').map(escape).join('(.*?)')}$`),
			template
		}));
	return compiled[code];
}

/** The line in the interface's language, or null when it has no entry (the caller keeps the English). */
export function stepText(text: string, code: string): string | null {
	const table = TABLES[code];
	if (!table) return null;
	if (table[text]) return table[text];
	for (const { re, template } of patterns(code)) {
		const m = re.exec(text);
		if (m) return template.replace(/\{(\d+)\}/g, (_, i) => m[Number(i) + 1] ?? '');
	}
	// "Compiling X, as Y serves its sources, with solc V in the browser…": said shortly.
	if (code === 'zh' && /^Compiling .+ in the browser.*…$/.test(text))
		return '正在浏览器里编译合约源码…';
	// A value with its unit, "1 of the chain's native coin (18 decimals)".
	const unit = /^(.+?) of the chain's native coin \(18 decimals\)$/.exec(text);
	if (code === 'zh' && unit) return `${unit[1]} 个这条链的原生代币（18 位小数）`;
	return null;
}
