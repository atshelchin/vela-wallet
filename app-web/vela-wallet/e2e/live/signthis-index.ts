/**
 * The key index (registry) stood in for, in memory, for the live SignThis
 * suites — the same stand-in `signthis-ceremony.live.ts` writes inline. It
 * computes the member challenge exactly as the registry contract does
 * (`keccak256(abi.encode(chainId, registry, rpId, publicKey,
 * keccak256(abi.encode(groupPublicKey, attestation))))`), so SignThis, which
 * builds the same challenge from the core's recipe, signs it. Nothing is
 * written anywhere but this process's memory.
 */
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Route } from '@playwright/test';

/** The registry deployment the stand-in names (`/api/health`). */
const REGISTRY_CHAIN = 100;
const REGISTRY_CONTRACT = '0x' + '5e'.repeat(20);
/** The host a profile names as its key index (Settings → Service Endpoints). */
export const INDEX_HOST = 'index.signthis-live.test';

type Core = { keccak256: (b: Uint8Array) => Uint8Array };
let core: Core | null = null;
async function loadCore(): Promise<Core> {
	if (core) return core;
	const loader = pathToFileURL(
		fileURLToPath(new URL('../../../../rust/scripts/load-wasm-node.mjs', import.meta.url))
	).href;
	const { loadShippedCore } = (await import(loader)) as { loadShippedCore: () => Promise<Core> };
	core = await loadShippedCore();
	return core;
}

const strip = (h: string) => (h.startsWith('0x') ? h.slice(2) : h);
const word = (n: bigint | number) => BigInt(n).toString(16).padStart(64, '0');
const padRight = (hex: string) => hex + '0'.repeat((64 - (hex.length % 64)) % 64);

function abiEncode(
	items: { t: 'uint' | 'addr' | 'b32' | 'bytes' | 'string'; v: string | bigint }[]
) {
	let head = '';
	let tail = '';
	const headSize = items.length * 32;
	for (const item of items) {
		if (item.t === 'uint') head += word(item.v as bigint);
		else if (item.t === 'addr')
			head += strip(item.v as string)
				.toLowerCase()
				.padStart(64, '0');
		else if (item.t === 'b32') head += strip(item.v as string);
		else {
			const hex =
				item.t === 'string'
					? Buffer.from(item.v as string, 'utf8').toString('hex')
					: strip(item.v as string);
			head += word(headSize + tail.length / 2);
			tail += word(hex.length / 2) + padRight(hex);
		}
	}
	return Buffer.from(head + tail, 'hex');
}

async function keccakHex(bytes: Uint8Array): Promise<string> {
	return '0x' + Buffer.from((await loadCore()).keccak256(bytes)).toString('hex');
}

async function memberChallenge(
	rpId: string,
	publicKey: string,
	groupPublicKey: string,
	attestation: string
) {
	const binding = await keccakHex(
		abiEncode([
			{ t: 'bytes', v: groupPublicKey },
			{ t: 'bytes', v: attestation || '0x' }
		])
	);
	return keccakHex(
		abiEncode([
			{ t: 'uint', v: BigInt(REGISTRY_CHAIN) },
			{ t: 'addr', v: REGISTRY_CONTRACT },
			{ t: 'string', v: rpId },
			{ t: 'bytes', v: publicKey },
			{ t: 'b32', v: binding }
		])
	);
}

export interface Registered {
	rpId: string;
	metadata: string;
	groupPublicKey: string;
	members: {
		publicKey: string;
		attestation?: string;
		credentialId?: string;
		authenticatorAttachment?: string;
		transports?: string;
	}[];
}

/** One index, in memory: what a run registered, and nothing else. */
export function standInIndex() {
	const units: Registered[] = [];
	async function answer(route: Route): Promise<void> {
		const request = route.request();
		const url = new URL(request.url());
		const json = (body: unknown, status = 200) =>
			route.fulfill({
				status,
				contentType: 'application/json',
				headers: { 'access-control-allow-origin': '*' },
				body: JSON.stringify(body)
			});
		if (request.method() === 'OPTIONS') {
			return route.fulfill({
				status: 204,
				headers: {
					'access-control-allow-origin': '*',
					'access-control-allow-headers': '*',
					'access-control-allow-methods': 'GET, POST'
				}
			});
		}
		if (url.pathname === '/api/health') {
			return json({
				service: 'webauthn-p256-publickey-index',
				status: 'ok',
				chainId: REGISTRY_CHAIN,
				domainRegistry: REGISTRY_CONTRACT
			});
		}
		if (url.pathname === '/api/challenge') {
			const body = request.postDataJSON() as {
				rpId: string;
				groupPublicKey: string;
				publicKey?: string;
				attestation?: string;
				members?: { publicKey: string; attestation?: string }[];
			};
			const value = (hex: string) => ({
				challenge: hex,
				challengeBase64url: Buffer.from(strip(hex), 'hex').toString('base64url')
			});
			if (body.members === undefined) {
				return json(
					value(
						await memberChallenge(
							body.rpId,
							body.publicKey!,
							body.groupPublicKey,
							body.attestation ?? ''
						)
					)
				);
			}
			const members = await Promise.all(
				body.members.map(async (m) => ({
					publicKey: m.publicKey,
					...value(
						await memberChallenge(body.rpId, m.publicKey, body.groupPublicKey, m.attestation ?? '')
					)
				}))
			);
			return json({
				contentHash: '0x' + '00'.repeat(32),
				groupChallenge: value(await keccakHex(Buffer.from(body.groupPublicKey, 'utf8'))),
				members
			});
		}
		if (url.pathname === '/api/register') {
			units.push(request.postDataJSON() as Registered);
			return json({ status: 'done', id: String(units.length) });
		}
		if (url.pathname.startsWith('/api/task/')) return json({ id: '1', status: 'done' });
		if (url.pathname === '/api/query') {
			const key = url.searchParams.get('publicKey');
			const unit = url.searchParams.get('unitId');
			if (key !== null) {
				const ids = units.flatMap((u, i) =>
					u.members.some((m) => strip(m.publicKey).toLowerCase() === strip(key).toLowerCase())
						? [i + 1]
						: []
				);
				return json({
					entry: ids.length > 0 ? { publicKey: key } : null,
					groups: { total: ids.length, unitIds: ids }
				});
			}
			const found = unit === null ? undefined : units[Number(unit) - 1];
			if (found === undefined) return json({ error: 'not found' }, 404);
			return json({
				unit: {
					rpId: found.rpId,
					metadata: found.metadata ?? '0x',
					groupPublicKey: found.groupPublicKey
				},
				members: {
					total: found.members.length,
					items: found.members.map((m) => ({ ...m, attestation: m.attestation ?? '0x' }))
				}
			});
		}
		return json({ error: `not stood in for: ${url.pathname}` }, 404);
	}
	return { units, answer };
}
