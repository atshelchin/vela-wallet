/**
 * 이름(`name.ts`)의 한국어: 목록에 있는 프로토콜 이름을 한국어에서 자연스러운 형태로(「Uniswap의
 * Universal Router v2」), 체인 이름, 「어느 체인의 어느 프로토콜과 같은 주소」라는 말.
 */
import type { NameWords } from './name.ts';

export const NAMES_KO = {
	chains: { '1': '이더리움' },
	chain: '체인 ID {id}',
	sameAddress: '{chain}에 있는 {what} 주소와 같은 주소(같은 컨트랙트인지는 확인되지 않음)',
	protocols: [
		[/^Safe's (MultiSend(?:CallOnly)? [\d.]+)$/, 'Safe 일괄 호출 도구({a})'],
		[/^(.+)'s settlement$/, '{a} 정산 컨트랙트'],
		[/^(.+?)'s (.+)$/, '{a}의 {b}']
	]
} satisfies NameWords;
