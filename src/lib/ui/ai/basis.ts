/**
 * What the Basis view's card and simulation rows say: the card's own answers (what you sign,
 * each call of a batch, the run, what stays), worded exactly as the card words them in the
 * page's language, so a row reads "调用 1：授权 Disperse 动用最多 0.5 USDC" or
 * "模拟：你的钱包：−0.5 USDC" and never the server's English.
 */
import type { Report } from '#lib/core/inspect.ts';
import { assetOfBrief, briefOf } from '#lib/brief/index.ts';
import { chainIdOfFacts } from '../identity/logos.svelte.ts';
import { NATIVE_SYMBOL } from '../summary/simple.ts';
import { simpleOf } from '../i18n/simple/index.ts';
import { changesOf, ownerOf } from '../result/card.ts';
import { tag } from '#lib/brief/index.ts';
import { cardShortsOf } from '#lib/format/address.ts';
import { overviewOf } from '../result/overview.ts';
import { perspectiveOf } from '../result/perspective.ts';
import { overviewWordsOf } from '../result/words.ts';
import { byLang, CANONICAL, type ExplainKey } from '#lib/explain/lang.ts';

/** Which of the card's answers a basis row is (the server's `support[].answer`). */
export type AnswerRef = 'what' | 'now' | 'later' | number;
/** `run`: the signer's balance changes in the simulation (null: none to say). */
export type BasisRef = AnswerRef | 'run';

/** The card's answers as the card says them, in `code`; null when there is no card. */
export function answersOf(
	report: Report | undefined,
	code: ExplainKey,
	intl: string
): ((which: BasisRef) => string | null) | null {
	if (!report) return null;
	try {
		const perspective = perspectiveOf(report);
		const chainId = chainIdOfFacts(report.facts);
		const typed = (report as { chain?: { native?: { symbol?: string | null } | null } | null })
			.chain;
		const native =
			NATIVE_SYMBOL[chainId] ??
			typed?.native?.symbol ??
			byLang(code, { zh: '主币', 'zh-TW': '原生代幣', en: 'native coin' });
		const base = {
			code,
			intl,
			native,
			checking: false,
			nativeUnset: !chainId,
			nativeAlone: simpleOf(code).nativeAlone,
			perspective
		};
		const brief = briefOf(report);
		const format = { ...base, asset: brief ? assetOfBrief(brief, base) : undefined };
		const ov = overviewOf(report, format, overviewWordsOf(code, perspective));
		if (!ov) return null;
		// The run's changes to the acting account's balances, as the card's 模拟 row types them,
		// whose as the card says it: the Safe's (or another owner's) when the request acts for it
		// (its `AssetsBelongTo`), else yours, or the sender's for a reader who is not the one acting
		// (round 11: a Safe's ETH was said as "your ETH"). "你的 USDC 减少 0.5" / "the Safe’s ETH …".
		const owner = ownerOf(ov.now) ?? ownerOf(ov.what);
		const other = !!owner?.address && !owner.is_signer;
		const shortOf = cardShortsOf((report as { overview?: unknown }).overview);
		const whose = other
			? tag(owner!.kind) === 'Safe'
				? byLang(code, { zh: 'Safe 的', 'zh-TW': 'Safe 的', en: 'the Safe’s' })
				: byLang(code, {
						zh: `${shortOf(owner!.address!)} 的`,
						'zh-TW': `${shortOf(owner!.address!)} 的`,
						en: `${shortOf(owner!.address!)}’s`
					})
			: perspective === 'observer'
				? byLang(code, { zh: '发送方的', 'zh-TW': '發送方的', en: 'the sender’s' })
				: byLang(code, { zh: '你的', 'zh-TW': '你的', en: 'your' });
		const changes = changesOf(report, native, intl)
			.filter((c) => c.amount && !c.raw)
			.map((c) =>
				byLang(code, {
					zh: `${whose} ${c.symbol} ${c.sign === '−' ? '减少' : '增加'} ${c.amount}`,
					'zh-TW': `${whose} ${c.symbol} ${c.sign === '−' ? '減少' : '增加'} ${c.amount}`,
					en: `${whose} ${c.symbol} goes ${c.sign === '−' ? 'down' : 'up'} by ${c.amount}`
				})
			);
		const moved = changes.length
			? changes.join(byLang(code, { zh: '，', 'zh-TW': '，', en: '; ' }))
			: null;
		return (which) => {
			if (which === 'run') return moved;
			const a =
				typeof which === 'number'
					? ov.calls[which - 1]
					: which === 'what'
						? ov.what
						: which === 'now'
							? ov.now
							: ov.later;
			// The card's own English (verbatim) is not the page's language: not said here.
			return a && !(a.verbatim && code !== CANONICAL) ? a.text : null;
		};
	} catch {
		return null;
	}
}
