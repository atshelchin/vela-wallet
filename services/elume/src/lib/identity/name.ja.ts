/**
 * 名前（`name.ts`）の日本語：リストにあるプロトコルの名前を日本語の自然な形に（「UniswapのUniversal
 * Router v2」）、チェーン名、「あるチェーン上のあるプロトコルと同じアドレス」の言い方。
 */
import type { NameWords } from './name.ts';

export const NAMES_JA = {
	chains: { '1': 'イーサリアム' },
	chain: 'チェーンID {id}',
	sameAddress: '{chain}上の{what}と同じアドレス（同じコントラクトかどうかは未確認）',
	protocols: [
		[/^Safe's (MultiSend(?:CallOnly)? [\d.]+)$/, 'Safeの一括実行ツール（{a}）'],
		[/^(.+)'s settlement$/, '{a}の決済コントラクト'],
		[/^(.+?)'s (.+)$/, '{a}の{b}']
	]
} satisfies NameWords;
