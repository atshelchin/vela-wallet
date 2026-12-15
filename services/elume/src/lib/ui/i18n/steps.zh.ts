/**
 * 核心进度提示（“Reading the latest block…”）和几个常见取值的中文：`{}` 是核心的值，按 `{0}`、`{1}`… 放入，
 * 原样不改。只由简体中文的作者编辑（docs/locales.md）。
 */
import type { StepWords } from './steps.ts';

export const STEPS_ZH = {
	lines: {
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
		'Asking {} for verified sources…': '正在向 {0} 查询已验证的源码…',
		'Asking {} for verified sources for the implementation…':
			'正在向 {0} 查询实现合约已验证的源码…',
		'Checking whether it is a proxy…': '正在检查它是不是代理合约…',
		'Looking up the selector on 4byte.sourcify.dev…': '正在 4byte.sourcify.dev 上查询函数选择器…',
		'Looking up transaction {} on {}…': '正在 {1} 上查找交易 {0}…',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'正在通过 Elume 的中继在它服务的 {1} 个网络上查找交易 {0}（已有 {2} 个回答）…',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'正在读取 {0} 的概况（链、区块浏览器、服务方）…',
		'Reading…': '正在读取…',
		"of the chain's native coin (18 decimals)": '这条链的原生代币（18 位小数）',
		none: '无',
		'not set': '未设置'
	},
	compiling: '正在浏览器里编译合约源码…',
	nativeUnit: '{n} 个这条链的原生代币（18 位小数）'
} satisfies StepWords;
