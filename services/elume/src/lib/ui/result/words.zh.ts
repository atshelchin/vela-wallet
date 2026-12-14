/**
 * 概览的固定用语（简体中文模板，由 `words.ts` 绑定）。只由简体中文的作者编辑（docs/locales.md）。
 */
import type { OverviewTemplates } from './words.ts';

export const OVERVIEW_ZH = {
	what: '{@who|signer:你要签署什么|observer:这笔交易请求了什么}',
	now: '{@who|signer:模拟|observer:重新运行}',
	later: '以后',
	grade: { fact: '事实', simulation: '模拟', claim: '声明', interpretation: '推断' },
	offChain: '签名这一步不会改变链上任何东西',
	ai: 'AI 解释',
	aiUnbacked: '这次没有可核对的执行结果',
	aiRunning: '正在解释…',
	aiRunningFor: '正在解释… {s} 秒',
	aiEnglish: '英文原文',
	aiUnverified: '这次没有得到经过核对的解释，不扣点。',
	aiNothingToAdd: '卡片和步骤已经说全了，这次没有需要 AI 补充的内容。不扣点。',
	aiNoCode: '这笔请求不调用任何合约，没有代码可读，AI 没有可补充的。不扣点。',
	aiNoTopic: '卡片和步骤已经说全了，这次没有需要 AI 补充的内容。不扣点。',
	aiNoSource: '拿不到 {contract} 的源码，AI 没有能核对的代码可读，所以没有补充。不扣点。',
	aiPlain: '大白话',
	aiFromSource: '源码补充',
	aiSupplementNone: {
		no_source: '拿不到 {contract} 的源码，所以没有源码补充。',
		nothing_new: 'AI 读过源码，没有卡片之外可补充的。'
	},
	aiDisclaimer: 'AI 生成，可能有误，以卡片为准。',
	aiBasis: '依据',
	aiBasisKind: { card: '卡片', simulation: '模拟', source: '源码' },
	aiBasisCall: '调用 {k}',
	aiBasisColon: '：',
	aiBasisFoot:
		'由 {model} 撰写，再由另一个模型和固定规则逐条与卡片上的事实对照。这种对照也会漏掉问题：这句话仍可能写错或漏掉内容。',
	aiAgain: '{free|true:重新解释|false:重新解释 · {n} 点}',
	aiAgainTitle: '重新算一遍，生成新的解释替换这一条；生成了才扣点。',
	aiExhausted: '这笔请求今天没能生成解释，明天可以再试；没有扣点。',
	aiConflict: 'AI 读到的源码与卡片的判读不一致。',
	aiConflictCard: '上面这句是 AI 对源码的解读；卡片的判读是：',
	aiNothingNew: 'AI 读过之后，没有卡片和步骤之外可补充的内容。不扣点。',
	aiRejected: '模型写出的内容没能通过核对，所以不显示。不扣点。',
	aiNoService: 'AI 服务这次没有答复，所以没有解释。不扣点。',
	aiRefused: 'AI 服务暂时拒绝了请求，所以没有解释。不扣点。',
	aiBroken: 'AI 解释这次无法显示；报告不受影响。',
	explainLink: '用大白话解释',
	notHappening: '这是请求想做的；按这次模拟它不会发生',
	same: '已成功，同上',
	recorded: '存档',
	example: '示例',
	chainTag: { chosen: '自选', link: '链接设定', recorded: '存档' },
	changeNetwork: '换一个网络',
	chainClaim: '网络名来自链目录（第三方的说法）'
} satisfies OverviewTemplates;
