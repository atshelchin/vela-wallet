import { createRemoteJWKSet, jwtVerify } from 'jose';
import { integer, problem } from './ledger.mjs';

const address = (value) => typeof value === 'string' && /^0x[0-9a-fA-F]{40}$/.test(value);
const bytes32 = (value) => typeof value === 'string' && /^0x[0-9a-fA-F]{64}$/.test(value);
const invalidToken = new Set([
	'ERR_JWT_EXPIRED',
	'ERR_JWT_CLAIM_VALIDATION_FAILED',
	'ERR_JWS_SIGNATURE_VERIFICATION_FAILED',
	'ERR_JWS_INVALID',
	'ERR_JWT_INVALID',
	'ERR_JWKS_NO_MATCHING_KEY',
	'ERR_JOSE_ALG_NOT_ALLOWED'
]);

export class Billing {
	constructor(config, ledger) {
		this.config = config;
		this.ledger = ledger;
		this.jwks = createRemoteJWKSet(new URL(`${config.api}/.well-known/jwks.json`));
	}
	async request(path, params = {}) {
		const url = new URL(path, this.config.api);
		url.search = new URLSearchParams(params);
		let response;
		try {
			response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
		} catch {
			throw problem(503, 'sub3 is unavailable; keep your session and retry');
		}
		const body = await response.json().catch(() => ({}));
		if (!response.ok)
			throw problem(
				response.status >= 500 ? 503 : response.status,
				body.error ?? 'sub3 request failed'
			);
		return body;
	}
	async userFrom(request) {
		const authorization =
			typeof request.headers.get === 'function'
				? request.headers.get('authorization')
				: request.headers.authorization;
		const token = /^Bearer (\S+)$/i.exec(authorization ?? '')?.[1];
		if (!token) throw problem(401, 'Sign in first');
		try {
			const { payload } = await jwtVerify(token, this.jwks, {
				algorithms: ['EdDSA'],
				issuer: this.config.site,
				audience: this.config.origin,
				requiredClaims: ['sub', 'exp', 'iat']
			});
			if (!address(payload.sub)) throw problem(401, 'Invalid account');
			return payload.sub.toLowerCase();
		} catch (error) {
			if (error.status === 401 || invalidToken.has(error.code)) throw problem(401, 'Sign in again');
			throw problem(503, 'Could not verify your session; retry without signing out');
		}
	}
	async ready() {
		if (this.loaded && Date.now() - this.loaded < 60_000) return;
		if (this.loading) return this.loading;
		this.loading = (async () => {
			const info = await this.request('/v1/chains');
			if (info.environment !== this.config.environment)
				throw problem(503, 'sub3 environment mismatch');
			this.chain = info.chains.find((c) => c.chainId === this.config.chain);
			if (
				!this.chain ||
				(this.config.mode !== 'login' && (!this.chain.live || !address(this.chain.contract)))
			)
				throw problem(503, 'The configured network is not ready');
			this.trusted = new Set(
				[
					this.chain.contract,
					...(this.chain.legacyContracts ?? []),
					...(this.chain.legacyCreditContracts ?? [])
				]
					.filter(address)
					.map((a) => a.toLowerCase())
			);
			this.creditContracts = [
				...new Set(
					[
						...(this.chain.creditPacks ? [this.chain.contract] : []),
						...(this.chain.legacyCreditContracts ?? [])
					]
						.filter(address)
						.map((a) => a.toLowerCase())
				)
			];
			if (this.config.mode !== 'login') {
				const product = await this.request(`/v1/products/${this.config.product}`);
				this.product = product.chains[this.config.chain];
				if (!this.product || this.product.error) throw problem(503, 'Product is unavailable');
				if (this.config.subscriptions && !this.product.membership)
					throw problem(
						409,
						'This demo needs a membership-enabled product. Use the local demo or deploy the new contract.'
					);
				const expected =
					this.config.mode === 'lifetime'
						? [this.config.lifetime]
						: [
								...(this.config.subscriptions ? Object.keys(this.config.planAllowances) : []),
								...(this.config.credits ? this.config.packs : [])
							];
				if (expected.some((id) => !this.product.plans.some((p) => p.planId.toLowerCase() === id)))
					throw problem(409, 'Plan keys in config.mjs do not match this product');
				if (this.config.credits && !this.creditContracts.length)
					throw problem(409, 'Credit packs are not enabled');
			}
			this.loaded = Date.now();
		})();
		try {
			await this.loading;
		} finally {
			this.loading = undefined;
		}
	}
	validateProof(user, proof, contract) {
		const normalized = { ...proof };
		for (const field of ['contract', 'payer', 'orderId', 'productId', 'planId', 'user']) {
			if (typeof proof[field] !== 'string') throw problem(503, 'Invalid purchase proof');
			normalized[field] = proof[field].toLowerCase();
		}
		if (
			normalized.chainId !== this.config.chain ||
			normalized.contract !== contract ||
			!this.trusted.has(contract) ||
			normalized.productId !== this.config.product ||
			normalized.user !== user ||
			!this.config.packs.includes(normalized.planId)
		) {
			throw problem(403, 'Purchase is not for this product/account');
		}
		if (
			!Number.isInteger(proof.quantity) ||
			proof.quantity < 1 ||
			proof.quantity > 120 ||
			integer(proof.credits, { positive: true }) !==
				integer(proof.creditsPerPack, { positive: true }) * BigInt(proof.quantity)
		)
			throw problem(503, 'Inconsistent purchase proof');
		normalized.confirmed =
			proof.confirmed === true &&
			Number.isSafeInteger(proof.confirmations) &&
			proof.confirmations >=
				Math.max(1, this.chain.purchaseConfirmations ?? 12, proof.requiredConfirmations ?? 12);
		return normalized;
	}
	async syncCredits(user, hint) {
		if (hint) {
			if (!address(hint.contract) || !address(hint.payer) || !bytes32(hint.orderId))
				throw problem(400, 'Invalid order identifiers');
			const contract = hint.contract.toLowerCase();
			if (!this.trusted.has(contract)) throw problem(400, 'Untrusted contract');
			this.ledger.queue(user, contract, hint.payer.toLowerCase(), hint.orderId.toLowerCase());
		}
		let more = false;
		// One page per known credit deployment. Discovery cursors and pending orders survive restarts.
		for (const contract of this.creditContracts) {
			const page = await this.request('/v1/purchases', {
				chain: this.config.chain,
				contract,
				product: this.config.product,
				user,
				offset: this.ledger.cursor(user, contract),
				limit: '50'
			});
			if (
				page.contract?.toLowerCase() !== contract ||
				page.user?.toLowerCase() !== user ||
				!Array.isArray(page.purchases)
			)
				throw problem(503, 'Invalid purchase history');
			for (const proof of page.purchases)
				this.ledger.fulfill(user, this.validateProof(user, proof, contract));
			this.ledger.advance(user, contract, page.nextOffset);
			more ||= integer(page.nextOffset) < integer(page.total);
		}
		// Explicit old receipts can also be recovered, even before their legacy deployment has a discovery flag.
		for (const contract of this.trusted) {
			for (const order of this.ledger.pending(user, contract)) {
				try {
					const proof = await this.request('/v1/purchases', {
						chain: this.config.chain,
						contract,
						payer: order.payer,
						order: order.id
					});
					if (
						proof.orderId?.toLowerCase() !== order.id ||
						proof.payer?.toLowerCase() !== order.payer
					)
						throw problem(503, 'Order mismatch');
					this.ledger.fulfill(user, this.validateProof(user, proof, contract));
				} catch (error) {
					if (error.status === 403) this.ledger.forgetHint(user, contract, order.payer, order.id);
					if (error.status !== 404) throw error; // a missing/mempool receipt remains pending, never prompts a second payment
				}
			}
		}
		return {
			more,
			pending: [...this.trusted].reduce((n, c) => n + this.ledger.pending(user, c).length, 0)
		};
	}
	async sync(user, hint) {
		await this.ready();
		let member = null;
		if (this.config.subscriptions) {
			member = await this.request('/v1/membership', { product: this.config.product, user });
			if (
				member.confirmed !== true ||
				member.chainId !== this.config.chain ||
				member.contract?.toLowerCase() !== this.chain.contract.toLowerCase() ||
				member.productId !== this.config.product ||
				member.user?.toLowerCase() !== user ||
				(member.active && !(member.planId?.toLowerCase() in this.config.planAllowances))
			)
				throw problem(503, 'Invalid membership state');
			integer(member.generation);
			integer(member.revision);
			if (
				!Number.isSafeInteger(member.blockNumber) ||
				member.blockNumber < 0 ||
				(member.active &&
					(!bytes32(member.cycleId) ||
						!Number.isSafeInteger(member.cycleEnd) ||
						member.cycleStart >= member.cycleEnd ||
						member.cycleEnd > member.paidThrough))
			)
				throw problem(503, 'Invalid cycle');
			const allowed = member.active && member.paidThrough > Math.floor(Date.now() / 1000);
			member = { ...member, active: allowed };
			if (this.ledger)
				this.ledger.syncMembership(
					user,
					member,
					this.config.mode === 'hybrid' && allowed
						? this.config.planAllowances[member.planId.toLowerCase()]
						: '0'
				);
		} else if (this.config.mode === 'lifetime') {
			const status = await this.request('/v1/status', {
				product: this.config.product,
				plan: this.config.lifetime,
				user
			});
			if (status.partial && !status.active) throw problem(503, 'Could not verify access');
			member = {
				active: status.active === true,
				lifetime: status.lifetime === true,
				planId: this.config.lifetime,
				tier: 1
			};
		}
		const recovery = this.config.credits
			? await this.syncCredits(user, hint)
			: { more: false, pending: 0 };
		return {
			user,
			membership: member,
			balances: this.ledger?.balances(user) ?? {
				allowance: '0',
				purchased: '0',
				total: '0',
				cycleId: null
			},
			...recovery
		};
	}
	catalog() {
		return (this.product?.plans ?? []).filter((p) =>
			this.config.mode === 'lifetime'
				? p.planId.toLowerCase() === this.config.lifetime
				: p.type === 'credits'
					? this.config.credits && this.config.packs.includes(p.planId.toLowerCase())
					: this.config.subscriptions && p.planId.toLowerCase() in this.config.planAllowances
		);
	}
}
