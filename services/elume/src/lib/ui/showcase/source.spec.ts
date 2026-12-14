/** A recording's source line in the reader's words: every recorded case's line is read. */
import { describe, expect, it } from 'vitest';
import { showcaseEn } from '../i18n/showcase/en.ts';
import { showcaseZh } from '../i18n/showcase/zh.ts';
import { recordedIds } from './snapshots.ts';
import { sourceText } from './source.ts';
import fs from 'node:fs';

const sources = recordedIds()
	.map((id) => JSON.parse(fs.readFileSync(`src/lib/ui/showcase/snapshots/${id}.json`, 'utf8')))
	.map((s) => s.meta?.source)
	.filter((s): s is string => typeof s === 'string');

describe('a recording’s source line', () => {
	it('every recorded form is said in Chinese, with no repository path left', () => {
		expect(sources.length).toBeGreaterThan(5);
		for (const s of sources) {
			const zh = sourceText(s, showcaseZh.case.source);
			expect(zh, s).not.toBe(s);
			expect(zh, s).not.toMatch(/rust\/crates|src\/lib|rebuilt as|\(constructed\)/);
			expect(zh, s).not.toMatch(/(?:[A-Za-z]+\s+){3,}[A-Za-z]+/);
		}
	});
	it('examples', () => {
		const zh = showcaseZh.case.source;
		expect(sourceText('src/lib/ui/examples (constructed)', zh)).toBe('Elume 的示例（构造的）');
		expect(
			sourceText(
				'rust/crates/elume-core/src/inspect/fixtures/benign/cases.json (multisend-1)',
				showcaseEn.case.source
			)
		).toBe('Elume’s test corpus (benign/cases, entry multisend-1)');
		expect(
			sourceText(
				`mined transaction 0x${'a'.repeat(64)} (block 26456564), rebuilt as the eth_sendTransaction its sender's wallet sent`,
				zh
			)
		).toBe(
			`已上链的交易 0x${'a'.repeat(64)}（区块 26,456,564），按发送方钱包当时发出的 eth_sendTransaction 重建`
		);
		// A form the recorder may write later: shown as it is (marked as the original English).
		expect(sourceText('a new kind of source', zh)).toBe('a new kind of source');
	});
});
