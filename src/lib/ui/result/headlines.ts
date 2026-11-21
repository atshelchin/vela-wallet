/**
 * Each layer's one-line conclusion (≤ 12 words), for its collapsed row. The
 * core's `layers.<x>.headline` when it sends one; until then a count and,
 * where the layer has one, its heart: the decoded call (facts), the outcome
 * and the changes (simulation).
 */
import { ETHEREUM_DATA } from '#lib/hosts.ts';
import type { BriefLine, Report } from '#lib/core/inspect.ts';
import { briefOf, renderLine, tag, type BriefFormat } from '#lib/brief/index.ts';
import type { Layer, LayerKey } from './layers.ts';
import type { DigestGroup, DigestLabel, DigestWord } from './digest.ts';
import { nativeCoinOf, type CompareChain } from '../details/model.ts';
import { NATIVE_SYMBOL } from '../summary/simple.ts';
import { simpleOf } from '../i18n/simple/index.ts';

/** The digests' words (Contract 7): labels of ≤ 4 characters, values that are things. */
export interface DigestWords {
	label: Record<DigestLabel, string>;
	word: Record<DigestWord, string | ((channel: string | null) => string)>;
	group: { request: string; contract: string };
	you: string;
	statements: (n: number) => string;
	/** A token's event and its balance change differ: by rounding, or (not rounding) a disagreement. */
	eventDiff: (e: {
		event: string;
		balance: string;
		difference: string;
		symbol: string | null;
		rounding: boolean;
	}) => string;
	created: (block: string | null, at: string | null) => string;
	txs: (n: string) => string;
	creator: string;
	copy: string;
	/** An argument's low 160 bits are the sender's address (`ArgNote::LowBitsAreTheSender`). */
	lowBitsSender: string;
	/** The argument table's value column: the decoded raw value (readings are its notes). */
	rawValue: string;
}

export interface LayerWords {
	name: Record<LayerKey, string>;
	call: (contract: string, fn: string) => string;
	facts: (n: number) => string;
	fails: (why: string | null) => string;
	changes: (n: number) => string;
	noChange: string;
	notRun: string;
	noSim: string;
	declarations: (n: number) => string;
	interpretation: (n: number) => string;
	unknown: (n: number, generic: number) => string;
	none: string;
	more: (n: number) => string;
	generic: (n: number) => string;
	/**
	 * What the marks mean, one line each: a value's evidence grade (■ ◆ ○, the card's rows) and a
	 * step's state (● ◐, and ◌ while it is still checked), with a head for each set.
	 */
	legend: {
		rows: string;
		steps: string;
		fact: string;
		simulation: string;
		interpretation: string;
		established: string;
		toRead: string;
		checking: string;
	};
	raw: string;
	notable: string;
	/** The declarations row for logos drawn from the data service's token list. */
	listing: string;
	/** The "?" that opens the legend. */
	legendAsk: string;
	/** The numbered steps (Contract 7). */
	steps: Record<LayerKey | 'compare', string>;
	established: string;
	toRead: string;
	log: string;
	compareHead: (n: number) => string;
	/** A fact as an RPC returned it, not proven. */
	asRpc: string;
	/** A step whose parts are still being checked, in place of its headline. */
	checking: string;
	/** The step's statements as the core states them, collapsed. */
	all: (n: number) => string;
	/** A step with no digest of its own: its statements shown at once, under this head. */
	noDigest: (n: number) => string;
	digest: DigestWords;
}

/** The logo service's host, from the one constant every URL to it is built from. */
const DATA_HOST = new URL(ETHEREUM_DATA).host;

export const LAYER_WORDS: Record<string, LayerWords> = {
	zh: {
		name: {
			facts: '事实',
			simulation: '模拟',
			declarations: '声明',
			interpretation: '解释',
			unknown: '未知'
		},
		call: (c, f) => `调用 ${c} 的 ${f}`,
		facts: (n) => `${n} 条读到或算出的事实`,
		fails: (w) => (w ? `会失败：${w}` : '按当前链上状态会失败'),
		changes: (n) => `${n} 项余额或额度变化`,
		noChange: '没有资产变化',
		notRun: '这次没有运行模拟',
		noSim: '签名不经过模拟',
		declarations: (n) => (n ? `${n} 条第三方的说法` : '没有第三方的说法'),
		interpretation: (n) => (n ? `${n} 条推断` : '没有推断'),
		unknown: (n, g) =>
			n
				? `${n} 项这次没能确定${g ? `，另有 ${g} 条每次都有的局限` : ''}`
				: g
					? `${g} 条每次都有的局限`
					: '没有',
		none: '没有',
		more: (n) => `更多（${n}）`,
		generic: (n) => `每次都有的局限 · ${n} 条`,
		legend: {
			rows: '每个值的分级',
			steps: '每一步',
			fact: '事实：读到或算出的',
			simulation: '模拟：在某个区块状态上运行的结果，不是保证',
			interpretation: '解释：ABI、ERC-7730、第三方说法、推断和 AI 的描述，都带来源',
			established: '这一步确定了它检查的内容',
			toRead: '有没能确定或值得读的内容',
			checking: '还在检查，已有的内容会在原处更新'
		},
		raw: '原始数据',
		notable: '值得留意',
		listing: `标志来自 ${DATA_HOST} 的代币列表`,
		legendAsk: '这些分级是什么意思',
		steps: {
			facts: '请求与合约',
			simulation: '模拟',
			declarations: '声明',
			interpretation: '解释',
			unknown: '未知',
			compare: '与钱包核对'
		},
		established: '这一步确定了它检查的内容',
		toRead: '有没能确定或值得读的内容',
		log: '日志',
		compareHead: (n) => `${n} 项可与钱包显示的对照`,
		asRpc: '按 RPC 返回的，未经证明',
		checking: '检查中…',
		all: (n) => `全部 ${n} 条原文`,
		noDigest: (n) => `没有摘要 · 全部 ${n} 条原文`,
		digest: {
			label: {
				network: '网络',
				from: '发送方',
				signer: '签名方',
				to: '目标',
				verifying: '验证合约',
				amount: '金额',
				primaryType: '类型',
				safeVersion: 'Safe 版本',
				attempted: '失败前尝试的转账',
				eventDiff: '事件与余额',
				code: '代码',
				source: '源码',
				proxy: '代理',
				delegate: '委托',
				function: '函数',
				outcome: '结果',
				gas: 'Gas',
				changes: '你的资产',
				state: '状态区块',
				erc7730: 'ERC-7730',
				token: '代币',
				fnName: '函数名',
				contractName: '合约名',
				selector: '选择器',
				compiler: '编译器',
				otherChanges: '其他账户'
			},
			word: {
				safeBySingletonAtSlot0: '据代理 slot 0 指向的已发布 Safe 实现合约',
				safeByVersionCall: '据合约的 VERSION()',
				safeByGetOwners: '据 getOwners() 有回答',
				safeByRequestTypeOnly: '仅据请求的类型推断',
				rawUnits: '原始单位',
				contractReason: '合约给出的原因',
				to: '→',
				completed: '已完成',
				notCompleted: '未完成',
				chosen: '所选',
				hasCode: '有代码',
				noCode: '无代码',
				reproduced: (c) => (c ? `源码来自 ${c}，已在此复现` : '已在此复现'),
				channelSays: (c) => `${c ?? '渠道'} 提供，未在此复现`,
				notFound: '未找到',
				notChecked: '未检查',
				noProxy: '否',
				proxy: '是',
				upgradeable: '可升级',
				succeeds: '成功',
				reverts: '失败',
				panic: 'panic',
				halt: '中止',
				noData: '无返回数据',
				refused: '被拒绝',
				inconclusive: '无法确定',
				notRun: '未运行',
				noChain: '未选网络',
				skipped: '跳过',
				noRunSignature: '签名不运行',
				noChange: '未读到变化',
				wei: 'wei',
				descriptor: '有描述',
				attested: '已证明',
				notAttested: '未经证明',
				registryOfficial: '来自官方注册表',
				viaImplementation: '描述针对代理运行的实现合约',
				noDescriptor: '无描述',
				pending: '检查中…',
				notAnswered: '未回答',
				sourceServed: '提供源码',
				sourceServedReproduced: '提供源码，已在此复现',
				chainNamed: '提供网络名',
				listed: '已收录',
				codeMatches: '代码相符',
				codeDiffers: '代码不同',
				selfDeclared: '自报符号',
				logos: '代币标志',
				byReproduced: '来自在此复现的源码',
				byChannel: (c) => (c ? `来自 ${c} 的 ABI` : '来自源码渠道的 ABI'),
				byDatabase: '按签名数据库猜测',
				byListedCode: '来自 Elume 收录的代码',
				nameFromSources: '在此复现的源码中的名字',
				nameFromChannel: (c) => (c ? `${c} 源码中的名字` : '渠道源码中的名字'),
				nameListed: 'Elume 收录',
				nameEns: 'ENS',
				nameSelf: '合约自称'
			},
			group: { request: '请求', contract: '合约' },
			you: '你',
			statements: (n) => `${n} 条说法`,
			eventDiff: ({ event, balance, difference, symbol, rounding }) =>
				rounding
					? `事件 ${event}${symbol ? ` ${symbol}` : ''}，余额实际 ${balance}，相差 ${difference} 个最小单位（取整）`
					: `代币事件里的数量与余额实际变化不一致：事件 ${event}${symbol ? ` ${symbol}` : ''}，余额实际 ${balance}，相差 ${difference}`,
			created: (b, at) =>
				[b ? `创建于区块 ${b}` : '', at ? `创建于 ${at}` : ''].filter(Boolean).join(' · '),
			txs: (n) => `${n} 笔交易`,
			creator: '创建者',
			copy: '复制',
			lowBitsSender: '低 160 位是你的地址',
			rawValue: '原始值'
		}
	},
	en: {
		name: {
			facts: 'Facts',
			simulation: 'Simulation',
			declarations: 'Declarations',
			interpretation: 'Interpretation',
			unknown: 'Not known'
		},
		call: (c, f) => `calls ${f} on ${c}`,
		facts: (n) => `${n} facts read or computed`,
		fails: (w) => (w ? `fails: ${w}` : 'fails on the current chain state'),
		changes: (n) => `${n} balance or allowance ${n === 1 ? 'change' : 'changes'}`,
		noChange: 'no asset changes',
		notRun: 'not simulated this time',
		noSim: 'a signature is not simulated',
		declarations: (n) =>
			n ? `${n} third-party ${n === 1 ? 'claim' : 'claims'}` : 'no third-party claims',
		interpretation: (n) => (n ? `${n} ${n === 1 ? 'inference' : 'inferences'}` : 'no inferences'),
		unknown: (n, g) =>
			n
				? `${n} not determined this time${g ? `, ${g} limits of every run` : ''}`
				: g
					? `${g} limits of every run`
					: 'none',
		none: 'none',
		more: (n) => `More (${n})`,
		generic: (n) => `Limits of every run · ${n}`,
		legend: {
			rows: 'Each value’s grade',
			steps: 'Each step',
			fact: 'Fact: read or computed',
			simulation: 'Simulation: a run on one block’s state, not a guarantee',
			interpretation:
				'Interpretation: ABIs, ERC-7730, third parties’ claims, inference and the AI’s descriptions, each with its source',
			established: 'this step established what it checks',
			toRead: 'something here is not established or worth reading',
			checking: 'still being checked; what is shown updates in place'
		},
		raw: 'Raw data',
		notable: 'worth noting',
		listing: `Logos come from the ${DATA_HOST} token list`,
		legendAsk: 'What the grades mean',
		steps: {
			facts: 'Request and contract',
			simulation: 'Simulation',
			declarations: 'Declarations',
			interpretation: 'Interpretation',
			unknown: 'Not known',
			compare: 'Check with your wallet'
		},
		established: 'this step established what it checks',
		toRead: 'something here is not established or worth reading',
		log: 'Log',
		compareHead: (n) => `${n} values to compare with your wallet`,
		asRpc: 'as an RPC returned it, not proven',
		checking: 'Checking…',
		all: (n) => `All ${n} ${n === 1 ? 'statement' : 'statements'}`,
		noDigest: (n) => `No summary · all ${n} ${n === 1 ? 'statement' : 'statements'}`,
		digest: {
			label: {
				network: 'Network',
				from: 'From',
				signer: 'Signer',
				to: 'To',
				verifying: 'Verifier',
				amount: 'Amount',
				primaryType: 'Type',
				safeVersion: 'Safe version',
				attempted: 'Transfers attempted before the failure',
				eventDiff: 'Events and balance',
				code: 'Code',
				source: 'Source',
				proxy: 'Proxy',
				delegate: 'Delegate',
				function: 'Function',
				outcome: 'Result',
				gas: 'Gas',
				changes: 'Your assets',
				state: 'State at',
				erc7730: 'ERC-7730',
				token: 'Token',
				fnName: 'Function',
				contractName: 'Name',
				selector: 'Selector',
				compiler: 'Compiler',
				otherChanges: 'Another account'
			},
			word: {
				safeBySingletonAtSlot0: 'by the published Safe singleton at the proxy’s slot 0',
				safeByVersionCall: 'by the contract’s VERSION()',
				safeByGetOwners: 'by its answer to getOwners()',
				safeByRequestTypeOnly: 'only by the request’s type',
				rawUnits: 'raw units',
				contractReason: 'the contract’s reason',
				to: '→',
				completed: 'completed',
				notCompleted: 'not completed',
				chosen: 'chosen',
				hasCode: 'has code',
				noCode: 'no code',
				reproduced: (c) => (c ? `from ${c}, reproduced here` : 'reproduced here'),
				channelSays: (c) => `from ${c ?? 'a channel'}, not reproduced here`,
				notFound: 'not found',
				notChecked: 'not checked',
				noProxy: 'no',
				proxy: 'yes',
				upgradeable: 'upgradeable',
				succeeds: 'succeeds',
				reverts: 'fails',
				panic: 'panic',
				halt: 'halted',
				noData: 'no revert data',
				refused: 'refused',
				inconclusive: 'inconclusive',
				notRun: 'not run',
				noChain: 'no network',
				skipped: 'skipped',
				noRunSignature: 'a signature does not run',
				noChange: 'no change read',
				wei: 'wei',
				descriptor: 'has a descriptor',
				attested: 'attested',
				notAttested: 'not attested',
				registryOfficial: 'from the official registry',
				viaImplementation: 'for the implementation the proxy runs',
				noDescriptor: 'no descriptor',
				pending: 'checking…',
				notAnswered: 'no answer',
				sourceServed: 'serves the sources',
				sourceServedReproduced: 'serves the sources, reproduced here',
				chainNamed: 'names the network',
				listed: 'listed',
				codeMatches: 'code matches',
				codeDiffers: 'code differs',
				selfDeclared: 'its own symbol',
				logos: 'token logos',
				byReproduced: 'from the sources reproduced here',
				byChannel: (c) => (c ? `from ${c}'s ABI` : 'from a channel’s ABI'),
				byDatabase: 'guessed from a signature database',
				byListedCode: 'from the code Elume lists',
				nameFromSources: 'the name in the sources reproduced here',
				nameFromChannel: (c) =>
					c ? `the name in ${c}'s sources` : 'the name in a channel’s sources',
				nameListed: 'Elume’s list',
				nameEns: 'ENS',
				nameSelf: 'its own claim'
			},
			group: { request: 'Request', contract: 'Contract' },
			you: 'you',
			statements: (n) => `${n} ${n === 1 ? 'statement' : 'statements'}`,
			eventDiff: ({ event, balance, difference, symbol, rounding }) =>
				rounding
					? `event says ${event}${symbol ? ` ${symbol}` : ''}, balance changed by ${balance}: ${difference} base ${difference === '1' ? 'unit' : 'units'} (rounding)`
					: `the token’s events and its balance change differ: event says ${event}${symbol ? ` ${symbol}` : ''}, balance changed by ${balance}, a difference of ${difference}`,
			created: (b, at) =>
				[b ? `created in block ${b}` : '', at ? `created ${at}` : ''].filter(Boolean).join(' · '),
			txs: (n) => `${n} transactions`,
			creator: 'created by',
			copy: 'Copy',
			lowBitsSender: 'its low 160 bits are your address',
			rawValue: 'raw value'
		}
	}
};

export const layerWordsOf = (code: string) => LAYER_WORDS[code] ?? LAYER_WORDS.en;

/** A layer's one-line conclusion. */
export function headlineOf(
	key: LayerKey,
	layer: Layer,
	report: Report,
	w: LayerWords,
	f?: BriefFormat
): string {
	if (layer.headline) return layer.headline;
	// The core's headline (Contract 6, round 17), by the head templates.
	if (layer.head && f) return renderLine(layer.head as BriefLine, f, 'head').text;
	const rows = layer.groups.flatMap((g) =>
		g.rows.map((r) => ({ ...r, subject: g.name ?? g.subject }))
	);
	switch (key) {
		case 'facts': {
			const call = rows.find((r) => r.label === 'Function');
			if (call?.value) return w.call(call.subject, call.value.replace(/\(.*$/, ''));
			return w.facts(layer.count);
		}
		case 'simulation': {
			const lead = briefOf(report)?.lead;
			if (lead && tag(lead.id) === 'Reverts') {
				const why = (lead.slots as { kind: string; text?: string }[]).find(
					(s) => s.kind === 'Revert'
				)?.text;
				return w.fails(why ?? null);
			}
			const sim = report.simulation;
			if (!sim) return w.noSim;
			if (tag(sim.status) !== 'Done') return w.notRun;
			const n = (sim.observed ?? []).filter((c) => c.signer).length;
			return n ? w.changes(n) : w.noChange;
		}
		case 'declarations':
			return w.declarations(layer.count);
		case 'interpretation':
			return w.interpretation(layer.count);
		case 'unknown':
			return w.unknown(layer.count - layer.generic.length, layer.generic.length);
	}
}

/**
 * The format a step's headline is rendered in: the chain's own native coin (the report's typed
 * chain, the view's chain list, the table of chains Elume names), never a hard-coded "ETH".
 */
export function layerFormatOf(
	report: Report,
	chainId: string,
	chains: readonly CompareChain[],
	code: string,
	intl: string
): BriefFormat {
	const native =
		nativeCoinOf(report, chainId || null, chains).symbol ??
		NATIVE_SYMBOL[chainId] ??
		simpleOf(code).native(null);
	return { code, intl, native, checking: false, nativeUnset: !chainId };
}

/** A step shows something of its own: a digest row that is not a placeholder, or statements. */
export function stepHasContent(key: LayerKey, layer: Layer, digest: readonly DigestGroup[]) {
	if (digest.some((g) => g.rows.some((r) => !r.pending))) return true;
	// A run still pending has nothing of its own yet (its every-run limits are not its result).
	if (key === 'simulation') return false;
	return layer.groups.some((g) => g.subject !== 'gaps' && g.rows.length > 0);
}

/**
 * A step's headline: once the step has content, its own line, refined in place while parts are
 * still checked (the step's head carries a small "checking" mark); "checking" in its place only
 * while there is nothing to show.
 */
export function stepHeadline(
	key: LayerKey,
	layer: Layer,
	digest: readonly DigestGroup[],
	checking: boolean,
	report: Report,
	w: LayerWords,
	f?: BriefFormat
): string {
	if (checking && !stepHasContent(key, layer, digest)) return w.checking;
	return headlineOf(key, layer, report, w, f);
}

/**
 * The inspection a report belongs to: the request as the page holds it (its text, chain and
 * block), else what the report states of it (its kind, its digests computed from its own bytes,
 * its chain). Every render of one inspection shares it; another request, chain or block does not.
 */
export function inspectionKey(
	report: Report,
	view?: { input?: string; chain?: string; at_block?: string } | null
): string {
	const own = report as {
		method?: string;
		kind?: string;
		digests?: { rows?: { digest?: string }[] } | null;
		chain?: { id?: unknown } | null;
	};
	return JSON.stringify([
		view?.input ?? null,
		view?.chain ?? null,
		view?.at_block ?? null,
		own.method ?? null,
		own.kind ?? null,
		(own.digests?.rows ?? []).map((r) => r.digest ?? ''),
		own.chain?.id == null ? null : String(own.chain.id)
	]);
}

/**
 * Each step's headline across the renders of one inspection: once a step has shown a result, it
 * keeps showing its latest one while later parts are checked — never "检查中…" again — and is
 * refined in place when new content arrives. Another inspection (or locale) starts afresh.
 */
export class SteadyHeadlines {
	#inspection = '';
	#shown = new Map<LayerKey, string>();

	/** The step's headline, and whether it is only the "checking" placeholder. */
	of(
		inspection: string,
		key: LayerKey,
		layer: Layer,
		digest: readonly DigestGroup[],
		checking: boolean,
		report: Report,
		w: LayerWords,
		f?: BriefFormat
	): { text: string; placeholder: boolean } {
		const scope = `${inspection}\u0001${w.checking}`;
		if (scope !== this.#inspection) {
			this.#inspection = scope;
			this.#shown.clear();
		}
		if (checking && !stepHasContent(key, layer, digest)) {
			const before = this.#shown.get(key);
			return before
				? { text: before, placeholder: false }
				: { text: w.checking, placeholder: true };
		}
		const text = headlineOf(key, layer, report, w, f);
		this.#shown.set(key, text);
		return { text, placeholder: false };
	}
}
