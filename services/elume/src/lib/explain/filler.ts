/**
 * Items that are never the point of a line (a token's own proxy-ness, a digest, that the
 * request is broadcast): shared by the deterministic skip, which runs in the browser too, and
 * the writer's prompt. Pure: no server imports.
 */
import type { EvidenceItem } from './types.ts';
import type { GistPoint } from './evidence.ts';

/** ERC-8213 digests and signing hashes: for matching on a hardware wallet, never a line. */
export const DIGEST =
	/^(?:Calldata Digest|EIP-712 Digest|Domain Hash|Message Hash|Signing digest|Message hash)$/i;

const PROXYISH =
	/^(?:Upgradeable proxy|Card: upgradeable proxy|Proxy|Proxy read from|Implementation|Not a recognized proxy|Proxy readings disagree|Card: name|Card: source|Implementation · .*)$/;

/**
 * Items that are never the point of a line: a token's or the account's own wallet
 * contract being a proxy, unknown log lines, that the request is sent to the network.
 */
export function fillerOf(items: EvidenceItem[], gist: GistPoint[]): string[] {
	const own = new Set(
		[
			...gist.flatMap((p) => [p.asset?.address, p.counter?.asset?.address, p.account]),
			...items
				.filter((i) => i.section === 'Request' && ['From', 'Sender'].includes(i.label))
				.map((i) => i.text)
		]
			.filter((a): a is string => !!a && /^0x[0-9a-fA-F]{40}$/.test(a))
			.map((a) => a.toLowerCase())
	);
	return items
		.filter((i) => {
			const section = i.section.toLowerCase();
			const ownSection =
				[...own].some((a) => section.includes(a)) ||
				/^smart account \(sender\)(?!.*›)/i.test(i.section);
			return (
				// A token's or the account's own contract: its proxy-ness, name, sources, code.
				(ownSection &&
					(PROXYISH.test(i.label) ||
						i.group === 'contract' ||
						i.group === 'inference' ||
						/source|verified/i.test(i.label))) ||
				i.label === 'Other events' ||
				// What a rendering does or does not show is about a screen, never a line.
				/rendering does not show|not shown|marked hidden|hidden by the descriptor/i.test(i.label) ||
				DIGEST.test(i.label) ||
				// A signed message's one-time number: true of every such message, never the point.
				(/^nonce$/i.test(i.label) && i.group !== 'risk') ||
				// That a channel says a contract's sources are verified (any contract's) is no news.
				(i.label === 'Card: source' && !/^not found/.test(i.text)) ||
				['Source channels', 'Sources', 'Not compiled locally'].includes(i.label) ||
				(i.section === 'Simulation' && i.label === 'Outcome' && i.text === 'succeeds') ||
				(i.section === 'Simulation' && ['Run in', 'State read at'].includes(i.label)) ||
				(i.section === 'Request' && i.label === 'Broadcast')
			);
		})
		.map((i) => i.id);
}
