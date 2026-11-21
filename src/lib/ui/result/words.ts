/**
 * The overview's fixed words (Contract 6, amended): three questions, the
 * fourth declined, the evidence grades, the AI block's label.
 */
export type Grade = 'fact' | 'simulation' | 'interpretation';

export interface OverviewWords {
	what: string;
	now: string;
	later: string;
	grade: Record<Grade, string>;
	/** An off-chain signature: nothing changes on chain by signing. */
	offChain: string;
	ai: string;
	/** Added to the AI label when no executed result backs it. */
	aiUnbacked: string;
	/** The AI block while an explanation is written and checked: one quiet line. */
	aiRunning: string;
	/** Still running after a few seconds: how long, so it does not look stuck. */
	aiRunningFor: (seconds: number) => string;
	/** A sentence the server left in English inside another language's explanation. */
	aiEnglish: string;
	/** The AI block when no explanation passed the check (or the server failed): one line. */
	aiUnverified: string;
	/** Asked for by the visitor, and the card already says it all: one quiet line (not charged). */
	aiNothingToAdd: string;
	/** The AI block itself failed to show: one line; the report around it stays. */
	aiBroken: string;
	explainLink: string;
	/** For the one `what` has just named, at the start of `later`. */
	it: string;
	/** `what` when `now` says it fails or does nothing yet. */
	notHappening: string;
	/** The run only confirms the first answer. */
	same: string;
	/** A showcase recording's network (the caption's small word). */
	recorded: string;
	/** Where a network the request does not state came from: the chip's tag. */
	chainTag: Record<'chosen' | 'link' | 'recorded', string>;
	changeNetwork: string;
	/** The network's name comes from a chain directory, not this interface: whose claim it is. */
	chainClaim: string;
}

export const OVERVIEW_WORDS: Record<string, OverviewWords> = {
	zh: {
		what: '你要签署什么',
		now: '模拟',
		later: '以后',
		grade: { fact: '事实', simulation: '模拟', interpretation: '解释' },
		offChain: '签名这一步不会改变链上任何东西',
		ai: 'AI 解释',
		aiUnbacked: '这次没有可核对的执行结果',
		aiRunning: '正在解释…',
		aiRunningFor: (s) => `正在解释… ${s} 秒`,
		aiEnglish: '英文原文',
		aiUnverified: '这次没有得到经过核对的解释，没有扣费。',
		aiNothingToAdd: '这笔请求卡片已说全，没有可补充的解释（未扣费）',
		aiBroken: 'AI 解释这次无法显示；报告不受影响。',
		explainLink: '用大白话解释',
		it: '它',
		notHappening: '这是请求想做的；按这次模拟它不会发生',
		same: '已成功，同上',
		recorded: '录制',
		chainTag: { chosen: '自选', link: '链接设定', recorded: '录制' },
		changeNetwork: '换一个网络',
		chainClaim: '网络名来自链目录（第三方的说法）'
	},
	en: {
		what: 'What you are signing',
		now: 'Simulated',
		later: 'Later',
		grade: { fact: 'fact', simulation: 'simulation', interpretation: 'interpretation' },
		offChain: 'Signing changes nothing on chain by itself',
		ai: 'AI explanation',
		aiUnbacked: 'no executed result to check it against',
		aiRunning: 'Explaining…',
		aiRunningFor: (s) => `Explaining… ${s} s`,
		aiEnglish: 'original English',
		aiUnverified: 'No explanation could be verified this time; you were not charged.',
		aiNothingToAdd: 'The card already says it all; there is nothing to add (not charged)',
		aiBroken: 'The AI explanation could not be shown; the report is not affected.',
		explainLink: 'Explain in plain language',
		it: 'It',
		notHappening: 'what the request tries to do; in this simulation it does not happen',
		same: 'succeeded, as above',
		recorded: 'recorded',
		chainTag: { chosen: 'chosen', link: 'from the link', recorded: 'recorded' },
		changeNetwork: 'Change the network',
		chainClaim: 'The network’s name is a chain directory’s claim'
	}
};

export const overviewWordsOf = (code: string) => OVERVIEW_WORDS[code] ?? OVERVIEW_WORDS.en;

/** A statement's evidence grade, by its basis (Contract 6). */
export function gradeOf(basis: unknown): Grade {
	const k =
		basis && typeof basis === 'object' && 'kind' in basis
			? String((basis as { kind: unknown }).kind)
			: '';
	return k === 'Verified' || k === 'Rpc'
		? 'fact'
		: k === 'Simulated'
			? 'simulation'
			: 'interpretation';
}
