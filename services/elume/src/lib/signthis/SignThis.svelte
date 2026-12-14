<!--
	@component
	A SignThis request (signthis.dev SPEC §4.1), shown above Elume's report of what it does: the
	challenge Elume built (first 8 digits marked, to compare with the signing page) and whether it
	equals `expect`; what is signed, every name with who vouches for it; what Elume hands its engine
	and how far that is known. Every statement carries its grade (statements.ts); no verdict.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import Addr from '#lib/ui/Addr.svelte';
	import { copyText } from '#lib/ui/announce.svelte.ts';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { localTime } from '#lib/format/time.ts';
	import { colonOf } from '#lib/ui/sep.ts';
	import type {
		CallView,
		FieldView,
		NameView,
		ValueView
	} from '#lib/vendor/signthis/core/view-types.ts';
	import type { Line } from '#lib/vendor/signthis/page/reading.ts';
	import Grade from './Grade.svelte';
	import { claimDifferences, differenceWords } from './claims.ts';
	import { amountText, coinFact, networkText, tokenFact } from './facts.ts';
	import { signthisOf } from './i18n/index.ts';
	import type { SignThisRead } from './read.ts';
	import type { Derivation } from './derive.ts';
	import { statementsOf, type StatementId } from './statements.ts';

	let {
		read,
		derivation,
		mode = 'calls',
		onmode
	}: {
		read: SignThisRead;
		derivation: Derivation;
		/** For a SafeOp: which engine request the report below is of. */
		mode?: 'calls' | 'userOp';
		/** Explain the other engine request of a SafeOp instead. */
		onmode?: (mode: 'calls' | 'userOp') => void;
	} = $props();

	const s = $derived(signthisOf(i18n.code));
	const colon = $derived(colonOf(i18n.code));
	const intl = $derived(i18n.locale.intl);
	const statements = $derived(statementsOf(read, derivation, mode));
	const has = (id: StatementId) => statements.find((x) => x.id === id);
	/** The fingerprint SignThis's core defines (SPEC §4): what the person compares. */
	const fp = $derived(
		read.view ? { digits: read.view.fingerprint, of: read.view.fingerprintOf } : null
	);
	const reading = $derived(read.reading);
	const creation = $derived(reading?.creation ?? null);
	const d = $derived(derivation.kind === 'derived' ? derivation : null);
	/** The coin of the signed chain, when SignThis's table names it (Reading.coin). */
	const coin = $derived(reading?.coin ?? null);
	/** SPEC §4.3: the claims that plainly contradict what is signed, as the signing page finds them. */
	const differences = $derived(claimDifferences(read));
	const differing = $derived(new Set(differences.map((m) => m.index)));
	const listOf = (items: string[]) => {
		try {
			return new Intl.ListFormat(intl, { type: 'conjunction' }).format(items);
		} catch {
			return items.join(', ');
		}
	};
	const differenceLine = $derived.by(() => {
		if (differences.length === 0) return null;
		const { said, signed } = differenceWords(differences);
		return s.differ.says(
			listOf(said),
			listOf(signed.map((fact) => amountText(fact, s.facts.noLimit)))
		);
	});
	const ADDRESS = /^0x[0-9a-f]{40}$/;
	const LONG = 66;
	const grouped = (digits: string) => {
		try {
			return new Intl.NumberFormat(intl, { useGrouping: 'always' }).format(BigInt(digits));
		} catch {
			return digits;
		}
	};
	/** "2027-01-15T08:30:00Z" → the reader's local time (the core's ISO UTC time). */
	const timeOf = (iso: string) => {
		const ms = Date.parse(iso);
		return Number.isFinite(ms) ? localTime(ms / 1000, intl) : iso;
	};
	const leaves = (v: ValueView): number =>
		v.kind === 'list'
			? v.items.reduce((n, i) => n + leaves(i.value), 0)
			: v.kind === 'leaf'
				? 1
				: 1 + childValues(v).reduce((n, c) => n + leaves(c), 0);
	function childValues(v: ValueView): ValueView[] {
		if (v.kind !== 'step') return [];
		switch (v.op) {
			case 'eip712':
				return [...v.domain.map((f) => f.value), v.message];
			case 'eip191':
				return [v.message];
			case 'call':
				return v.args.map((a) => a.value);
			case 'abi':
			case 'packed':
				return v.items.map((a) => a.value);
			case 'keccak256':
			case 'sha256':
				return [v.data];
			case 'text':
				return [];
		}
	}
	const fnName = (c: CallView) => c.function.text.slice(0, c.function.text.indexOf('('));
	let copied = $state(false);
	async function copyChallenge() {
		if (read.challenge && (await copyText(read.challenge, s.challenge.copy))) {
			copied = true;
			setTimeout(() => (copied = false), 1400);
		}
	}
</script>

{#snippet source(name: NameView)}
	<span
		class="src"
		data-source={name.source}
		title={name.source === 'signed'
			? s.source.signedMeans
			: name.source === 'page'
				? s.source.pageMeans
				: s.source.requesterMeans}
		>{name.source === 'signed'
			? s.source.signed
			: name.source === 'page'
				? s.source.page
				: s.source.requester}</span
	>
{/snippet}

{#snippet shown(text: string)}
	{#if ADDRESS.test(text)}<Addr value={text} />{:else if text.length > LONG}<details class="fold">
			<summary class="mono">{text.slice(0, 42)}…</summary><code class="mono wrap">{text}</code>
		</details>{:else}<code class="mono">{text}</code>{/if}
{/snippet}

{#snippet value(v: ValueView)}
	{#if v.kind === 'leaf'}
		<span class="leaf" data-testid="signthis-leaf">
			<span class="type">{v.type}</span>
			{#if v.text}<q class="msg">{v.display}</q>{:else}{@render shown(v.display)}{/if}
			{#if v.time}<span class="time">{timeOf(v.time)}</span>{/if}
			{#if v.opaque}<span class="opaque">{s.read.opaque}</span>{/if}
		</span>
		{#if v.decoded}{@render call(v.decoded)}{/if}
	{:else if v.kind === 'list'}
		<span class="type">{v.type}</span>
		<ul class="tree">
			{#each v.items as item, i (i)}<li>{@render field(item)}</li>{/each}
		</ul>
	{:else}
		<span class="step"
			><span class="op">{v.op}</span> <span class="type">{v.type}</span>
			{@render shown(v.display)}</span
		>
		{#if v.decoded}{@render call(v.decoded)}{/if}
		<ul class="tree">
			{#if v.op === 'eip712'}
				<li>
					<span class="name">primaryType</span>{@render source(v.primaryType)}
					{v.primaryType.text}
				</li>
				{#each v.domain as f, i (i)}<li>{@render field(f)}</li>{/each}
				<li>{@render value(v.message)}</li>
			{:else if v.op === 'call'}
				<li>
					<span class="name">function</span>{@render source(v.function)}
					<code class="mono">{v.function.text}</code>
				</li>
				{#each v.args as a, i (i)}<li>{@render field(a)}</li>{/each}
			{:else if v.op === 'text'}
				<li><q class="msg">{v.text}</q></li>
			{:else}
				{#each childValues(v) as c, i (i)}<li>{@render value(c)}</li>{/each}
			{/if}
		</ul>
	{/if}
{/snippet}

{#snippet field(f: FieldView)}
	{#if f.name}<span class="name">{f.name.text}</span>{@render source(f.name)}{/if}
	{@render value(f.value)}
{/snippet}

{#snippet call(c: CallView)}
	<div class="call" data-testid="signthis-call">
		<span class="fn"><code class="mono">{fnName(c)}</code>{@render source(c.function)}</span>
		{#if c.dangerous}<span class="controls">{s.read.controls}</span>{/if}
		<ul class="args">
			{#each c.args as a, i (i)}
				{#if !(c.entries && a.name?.text === 'transactions')}<li>{@render field(a)}</li>{/if}
			{/each}
		</ul>
	</div>
{/snippet}

{#snippet inCoin(wei: string)}
	{@const amount = coinFact(wei, coin)}
	{#if amount}<span class="coin" data-testid="signthis-coin"
			>· <strong>{amount}</strong> <Grade basis="Verified" detail={s.facts.coinHow} /></span
		>{/if}
{/snippet}

{#snippet line(l: Line)}
	{#if l.kind === 'call'}
		{@const token = tokenFact(l.call)}
		<div class="line" data-kind="call">
			{#if token}<p class="token-fact" data-testid="signthis-token" data-symbol={token.symbol}>
					<span class="name">{s.facts.amount}</span>{colon}<strong
						>{amountText(token, s.facts.noLimit)}</strong
					>
					<Grade basis="Verified" detail={s.facts.tokenHow} />
				</p>{/if}
			{#if l.to}<span class="name"
					>{l.call.args.some((a) => a.name?.text === 'amount') ? s.read.token : s.read.to}</span
				>{colon}<Addr value={l.to} />{/if}
			{#if l.value && l.value !== '0'}<span class="name">{s.read.value}</span>{colon}{grouped(
					l.value
				)}{@render inCoin(l.value)}{/if}
			{#if l.delegate}<span class="opaque">{s.read.byDelegatecall}</span>{/if}
			{@render call(l.call)}
		</div>
	{:else if l.kind === 'send'}
		<div class="line" data-kind="send">
			{s.read.send(grouped(l.value))}{@render inCoin(l.value)} ·
			<span class="name">{s.read.to}</span>{colon}<Addr value={l.to} />
		</div>
	{:else if l.kind === 'unread'}
		<div class="line" data-kind="unread">
			{s.read.unread(l.bytes)}{#if l.opaque}
				<span class="opaque">{s.read.opaque}</span>{/if}
			{#if l.to}· <span class="name">{s.read.to}</span>{colon}<Addr value={l.to} />{/if}
			{#if l.delegate}<span class="opaque">{s.read.byDelegatecall}</span>{/if}
		</div>
	{:else if l.kind === 'batch'}
		<div class="line" data-kind="batch">
			<span>{s.read.batch(l.entries.length)}</span>{#if l.delegate && l.to}, {s.read.delegate(
					'MultiSend'
				)}
				<Addr value={l.to} />{/if}
			<ol class="entries">
				{#each l.entries as e, i (i)}<li>{@render line(e)}</li>{/each}
			</ol>
		</div>
	{:else}
		<div class="line" data-kind="account">
			{#if l.to}<Addr value={l.to} />
			{/if}<code class="mono">{fnName(l.call)}</code>{@render source(l.call.function)} · {s.read
				.executes}
			<div class="inner">{@render line(l.inner)}</div>
		</div>
	{/if}
{/snippet}

<section class="signthis" data-testid="signthis" aria-labelledby="signthis-title">
	<header>
		<h2 id="signthis-title">{s.title}</h2>
		{#if read.method}<p class="lede" data-testid="signthis-method">{s.method[read.method]}</p>{/if}
		<p class="lede">{s.lede}</p>
	</header>

	{#if read.stopped}
		<div class="stopped" role="alert" data-testid="signthis-stopped" data-code={read.stopped.code}>
			<p class="head">{s.stopped[read.stopped.code]}</p>
			<p>
				<span class="name">{s.stopped.reason}</span>{colon}<code
					class="mono"
					data-testid="signthis-reason">{read.stopped.reason}</code
				>{#if read.stopped.detail}<span class="mono detail">{` (${read.stopped.detail})`}</span
					>{/if}
			</p>
			{#if s.stopped.why[read.stopped.reason]}<p>{s.stopped.why[read.stopped.reason]}</p>{/if}
			<p class="quiet">{s.stopped.rule} <Grade basis="Verified" /></p>
		</div>
	{:else if fp && read.challenge}
		<div class="challenge" data-testid="signthis-challenge" data-matches={read.matches}>
			<p class="label">{s.challenge.fingerprint}</p>
			<p class="fingerprint mono" data-testid="signthis-fingerprint" data-of={fp.of}>
				<strong>{fp.digits}</strong>
			</p>
			<p class="compare">{s.challenge.compare}</p>
			{#if fp.of === 'sha256'}<p class="quiet" data-testid="signthis-fingerprint-sha256">
					{s.challenge.fingerprintSha256}
				</p>{/if}
			{#if read.matches}
				<p class="status" data-testid="signthis-equal">{s.challenge.equal}</p>
			{:else}
				<div class="status differs" role="alert" data-testid="signthis-differs">
					<p>{s.challenge.differs}</p>
					<p class="hex mono">{read.expect}</p>
					<p>{s.challenge.differsMeans}</p>
				</div>
			{/if}
			<p class="label">{s.challenge.label}</p>
			<p class="hex mono" data-testid="signthis-challenge-hex">{read.challenge}</p>
			<p class="row">
				<Grade basis="Verified" detail={s.challenge.how} />
				<button type="button" class="text-btn" onclick={copyChallenge}
					>{copied ? '✓' : s.challenge.copy}</button
				>
			</p>
		</div>
	{/if}

	{#if reading && read.view}
		<div class="reading" data-testid="signthis-reading" data-substance={reading.substance.kind}>
			<h3>{s.read.title}</h3>
			{#if creation}
				<div class="creation" data-testid="signthis-creation">
					<p class="label">{s.read.creation.title}</p>
					<dl class="facts">
						<div>
							<dt>{s.read.creation.factory}</dt>
							<dd><Addr value={creation.factory} /></dd>
						</div>
						{#if creation.singleton}<div>
								<dt>{s.read.creation.singleton}</dt>
								<dd><Addr value={creation.singleton} /></dd>
							</div>{/if}
						<div>
							<dt>{s.read.creation.owners}</dt>
							<dd data-testid="signthis-creation-owners">
								{#each creation.owners as o, i (i)}<span class="owner"><Addr value={o} /></span
									>{/each}
							</dd>
						</div>
						{#if creation.threshold}<div>
								<dt>{s.read.creation.threshold}</dt>
								<dd data-testid="signthis-creation-threshold">{creation.threshold}</dd>
							</div>{/if}
						{#if creation.fallbackHandler}<div>
								<dt>{s.read.creation.fallbackHandler}</dt>
								<dd><Addr value={creation.fallbackHandler} /></dd>
							</div>{/if}
						{#if creation.payment}<div>
								<dt>{s.read.creation.payment}</dt>
								<dd>
									{grouped(creation.payment.amount)} · <Addr value={creation.payment.token} /> →
									<Addr value={creation.payment.receiver} />
								</dd>
							</div>{/if}
					</dl>
					{#if creation.setup}
						<p class="label">{s.read.creation.setup}</p>
						{@render line(creation.setup)}
					{/if}
					<ul class="statements">
						<li>{s.derived.creation} <Grade basis="Verified" detail={s.source.pageMeans} /></li>
						<li>{s.derived.creationAddress} <Grade basis="Inconclusive" /></li>
						{#if creation.setup}<li>
								{s.derived.creationSetup}
								<Grade basis="Inconclusive" />
							</li>{/if}
					</ul>
				</div>
			{/if}
			{#if read.method === 'create' && read.prepared?.nameDisplay}
				<p class="kv">
					<span class="name">{s.read.name}</span>{colon}<q>{read.prepared.nameDisplay}</q>
					<Grade basis="Claim" detail={s.source.requesterMeans} />
				</p>
			{/if}
			{#each reading.wrappers as w, i (i)}
				<p class="kv wrapper" data-testid="signthis-wrapper" data-kind={w.kind}>
					<span class="name">{s.read.forAccount(w.kind)}</span>{colon}{#if w.account}<Addr
							value={w.account}
						/>{/if}
					{#if w.chainId}· <span class="name">{s.read.chain}</span>{colon}{#if w.network}<span
								data-testid="signthis-network">{networkText(w.network.name, w.chainId)}</span
							>{:else}{w.chainId}{/if}{/if}
					<span class="src" data-source="signed" title={s.source.signedMeans}
						>{s.source.signed}</span
					>
					{#if w.chainId && w.network}<Grade basis="Verified" detail={s.facts.networkHow} />{/if}
				</p>
			{/each}
			{#if d?.safeOp?.module}
				<p class="kv">
					<span class="name">{s.read.module}</span>{colon}<Addr value={d.safeOp.module} />
					{#if d.safeOp.entryPoint}· <span class="name">{s.read.entryPoint}</span>{colon}<Addr
							value={d.safeOp.entryPoint}
						/>{/if}
				</p>
			{/if}
			{#if d?.multisig}
				<p class="kv">
					<span class="name">{s.read.multisig}</span>{colon}<Addr value={d.multisig} />
				</p>
			{/if}

			<div class="substance" data-testid="signthis-substance">
				{#if reading.substance.kind === 'actions'}
					<p class="label">{s.read.calls}</p>
					{#if reading.substance.found}<p class="note" data-testid="signthis-found">
							{s.read.found}
						</p>{/if}
					{#each reading.substance.lines as l, i (i)}{@render line(l)}{/each}
					{#if reading.substance.refund}<p class="note">{s.read.refund}</p>{/if}
				{:else if reading.substance.kind === 'message'}
					{@const m = reading.substance.value}
					<p class="label">
						{m.kind === 'leaf' && m.text ? s.read.message : s.read.messageHex}
					</p>
					{#if m.kind === 'leaf' && m.text}<pre
							class="message"
							data-testid="signthis-message">{m.display}</pre>
					{:else}{@render value(m)}{/if}
				{:else if reading.substance.kind === 'typed'}
					{@const t = reading.substance.step}
					{@const chainId = t.domain.find((f) => f.name?.text === 'chainId')?.value}
					<p class="label">{s.read.typed(t.primaryType.text)}</p>
					{#if t.network && chainId?.kind === 'leaf'}<p class="kv">
							<span class="name">{s.read.chain}</span>{colon}<span data-testid="signthis-network"
								>{networkText(t.network.name, chainId.display)}</span
							>
							<Grade basis="Verified" detail={s.facts.networkHow} />
						</p>{/if}
					{@render value(t)}
				{:else if reading.substance.kind === 'text'}
					<p class="label">{s.read.text}</p>
					<pre class="message" data-testid="signthis-text">{reading.substance.text}</pre>
				{:else}
					<p class="note">{s.read.values}</p>
				{/if}
			</div>

			{#if reading.fee || reading.expiry || reading.deploys}
				<dl class="facts" data-testid="signthis-safeop">
					{#if reading.fee}
						<div>
							<dt>{s.read.fee}</dt>
							<dd>
								<span class="mono">{grouped(reading.fee.wei)}</span>{@render inCoin(
									reading.fee.wei
								)}
								<Grade basis="Verified" detail={s.read.feeNote} />
								{#if reading.fee.paymaster}<p class="note">{s.read.paymaster}</p>{/if}
							</dd>
						</div>
					{/if}
					{#if reading.expiry?.after}
						<div>
							<dt>{s.read.validAfter}</dt>
							<dd>{timeOf(reading.expiry.after)}</dd>
						</div>
					{/if}
					{#if reading.expiry?.until}
						<div>
							<dt>{s.read.validUntil}</dt>
							<dd data-testid="signthis-valid-until">{timeOf(reading.expiry.until)}</dd>
						</div>
					{/if}
					{#if reading.deploys}
						<div>
							<dt>initCode</dt>
							<dd>{s.read.deploys(reading.deploys.bytes)}</dd>
						</div>
					{/if}
				</dl>
			{/if}

			{#if d?.userOp}
				<dl class="facts" data-testid="signthis-userop">
					<div>
						<dt>{s.read.sender}</dt>
						<dd><Addr value={d.userOp.sender} /></dd>
					</div>
					<div>
						<dt>{s.read.chain}</dt>
						<dd>{d.userOp.chain}</dd>
					</div>
					<div>
						<dt>{s.read.entryPointVersion(d.userOp.version)}</dt>
						<dd><Addr value={d.userOp.entryPoint} /></dd>
					</div>
					<div>
						<dt>{s.read.fee}</dt>
						<dd>
							<span class="mono">{grouped(d.userOp.maxFeeWei)}</span>
							<Grade basis="Verified" detail={s.read.feeNote} />
							{#if d.userOp.paymaster}<p class="note">{s.read.paymaster}</p>{/if}
						</dd>
					</div>
					{#if d.userOp.initCodeBytes > 0}<div>
							<dt>initCode</dt>
							<dd>{s.read.deploys(d.userOp.initCodeBytes)}</dd>
						</div>{/if}
				</dl>
			{/if}
			{#if read.rpId !== null}
				<p class="kv" data-testid="signthis-rp">
					<span class="name">{s.rp.label}</span>{colon}<code class="mono">{read.rpId}</code>
					<Grade basis="Claim" detail={s.rp.note} />
				</p>
			{/if}
			{#if read.prepared && read.prepared.claims.length > 0}
				<div class="claims" data-testid="signthis-claims" data-differs={differences.length > 0}>
					<p class="label">
						{s.read.claims}
						<Grade basis="Claim" detail={s.source.requesterMeans} />
					</p>
					<dl>
						{#each read.prepared.claims as c, i (i)}
							<div>
								<dt>{c.key}</dt>
								<dd>
									{#if differing.has(i)}<mark
											class="claim-differs"
											title={s.differ.title}
											data-testid="signthis-claim-differs">{c.display}</mark
										>{:else}{c.display}{/if}
								</dd>
							</div>
						{/each}
					</dl>
					{#if differenceLine}
						<p
							class="mismatch"
							role="alert"
							data-testid="signthis-claim-mismatch"
							data-kinds={[...new Set(differences.map((m) => m.kind))].join(' ')}
						>
							⚠ {differenceLine}
							<Grade basis="Verified" detail={s.differ.how} />
						</p>
					{/if}
				</div>
			{/if}

			<details class="all" data-testid="signthis-all" open={reading.substance.kind === 'values'}>
				<summary>{s.read.all(leaves(read.view.root), read.view.opaque)}</summary>
				<div class="tree-root">{@render value(read.view.root)}</div>
			</details>
		</div>
	{/if}

	{#if !read.stopped}
		<div
			class="derived"
			data-testid="signthis-derived"
			data-shape={d?.shape ?? 'none'}
			data-mode={mode}
		>
			<h3>{s.derived.title}</h3>
			{#if derivation.kind === 'none'}
				<p data-testid="signthis-none" data-why={derivation.why}>
					{derivation.why === 'text'
						? s.none.text
						: derivation.why === 'create'
							? s.none.create
							: derivation.why === 'unattributed'
								? s.none.unattributed
								: s.none.other}
				</p>
				<Grade basis="Inconclusive" />
			{:else if d}
				<p data-testid="signthis-what">
					{d.shape === 'safe-op' || d.shape === 'user-op'
						? mode === 'userOp' || !d.execution
							? s.derived[`${d.shape}-whole`]
							: s.derived[d.shape](d.execution.calls.length)
						: s.derived[d.shape]}
				</p>
				<ul class="statements">
					{#if has('derivation-checks')}
						<li data-testid="signthis-checks">
							{s.derived.checks}
							<Grade basis="Verified" detail={s.derived.checksHow} />
						</li>
					{/if}
					{#if has('derivation-failed')}
						<li data-testid="signthis-checks-failed">
							{s.derived.checksFailed}
							<Grade basis="Inconclusive" />
						</li>
					{/if}
					{#if has('executes')}<li>{s.derived.executes} <Grade basis="Inference" /></li>{/if}
					{#if has('atomic')}<li>{s.derived.atomic} <Grade basis="Inference" /></li>{/if}
					{#if has('erc1271')}<li>{s.derived.erc1271} <Grade basis="Inference" /></li>{/if}
					{#if has('approves')}<li>{s.derived.approves} <Grade basis="Inference" /></li>{/if}
					{#if has('signer-assumed')}<li>{s.derived.signer} <Grade basis="Inference" /></li>{/if}
					{#if has('userop-attributed') && d.userOp}<li data-testid="signthis-attributed">
							{s.derived.attributed(d.userOp.version)}
							<Grade basis="Inference" />
						</li>{/if}
					{#if has('executes-account')}<li>
							{s.derived.executesAccount}
							<Grade basis="Inference" />
						</li>{/if}
					{#if has('atomic-account')}<li>
							{s.derived.atomicAccount}
							<Grade basis="Inference" />
						</li>{/if}
				</ul>
				{#if has('run-not-4337') || has('run-account') || has('gas') || has('gas-paymaster') || has('window') || has('undeployed')}
					<p class="label">{s.derived.limitsTitle}</p>
					<ul class="statements" data-testid="signthis-limits">
						{#if has('run-not-4337')}<li>{s.derived.run} <Grade basis="Inconclusive" /></li>{/if}
						{#if has('run-account')}<li>
								{s.derived.runAccount}
								<Grade basis="Inconclusive" />
							</li>{/if}
						{#if has('gas')}<li>{s.derived.gas} <Grade basis="Inference" /></li>{/if}
						{#if has('gas-paymaster')}<li>
								{s.derived.gasPaymaster}
								<Grade basis="Inconclusive" />
							</li>{/if}
						{#if has('window')}<li>{s.derived.window} <Grade basis="Inconclusive" /></li>{/if}
						{#if has('undeployed')}<li>
								{s.derived.undeployed}
								<Grade basis="Inconclusive" />
							</li>{/if}
					</ul>
				{/if}
				{#if (d.shape === 'safe-op' || d.shape === 'user-op') && d.execution && d.asUserOp && onmode}
					<p>
						<button
							type="button"
							class="text-btn"
							data-testid="signthis-mode"
							onclick={() => onmode(mode === 'calls' ? 'userOp' : 'calls')}
							>{d.shape === 'user-op'
								? mode === 'calls'
									? s.derived.userOpAccount
									: s.derived.callsAccount
								: mode === 'calls'
									? s.derived.userOp
									: s.derived.calls}</button
						>
					</p>
				{/if}
				{#if d.checks || (mode === 'userOp' && d.asUserOpChecks)}
					<details class="engine" data-testid="signthis-engine-request">
						<summary>{s.derived.request}</summary>
						<pre class="mono">{mode === 'userOp' && d.asUserOp ? d.asUserOp : d.request}</pre>
					</details>
					<p class="quiet">{s.derived.below}</p>
				{/if}
			{/if}
		</div>
	{/if}

	<p class="privacy" data-testid="signthis-privacy">
		{s.privacy}
		<a href={i18n.href(resolve('/privacy'))}>{s.privacyLink}</a>
	</p>
</section>

<style>
	.signthis {
		display: grid;
		gap: var(--space-4);
		margin-bottom: var(--space-6);
		padding: var(--space-5);
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-lg);
		background: var(--surface);
		min-width: 0;
	}
	header {
		display: grid;
		gap: var(--space-2);
	}
	h2 {
		margin: 0;
		font-size: var(--text-lg);
		font-weight: 650;
	}
	h3 {
		margin: 0;
		font-size: var(--text-md);
		font-weight: 650;
	}
	p {
		margin: 0;
		line-height: 1.5;
	}
	.lede,
	.quiet,
	.privacy,
	.note {
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
	.privacy {
		color: var(--ink-3);
	}
	.challenge,
	.stopped,
	.reading,
	.derived {
		display: grid;
		gap: var(--space-2);
		min-width: 0;
	}
	.stopped .head {
		font-weight: 600;
	}
	.label {
		font-weight: 600;
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.hex {
		font-size: var(--text-sm);
		overflow-wrap: anywhere;
		word-break: break-all;
	}
	.fingerprint {
		font-size: var(--text-2xl);
		letter-spacing: 0.08em;
	}
	.fingerprint strong {
		font-weight: 800;
		color: var(--ink);
		background: var(--surface-3);
		border-radius: var(--radius-sm);
		padding: 0 0.2em;
	}
	.owner {
		display: block;
	}
	.creation {
		display: grid;
		gap: var(--space-2);
		padding: var(--space-3);
		border: 1px solid var(--line-strong);
		border-left: 3px solid var(--ink);
		border-radius: var(--radius);
	}
	.differs {
		display: grid;
		gap: var(--space-1);
		padding: var(--space-3);
		border-left: 3px solid var(--ink);
		background: var(--bg);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
	}
	.text-btn {
		padding: 0.2rem 0.1rem;
		border: 0;
		background: none;
		color: var(--ink-2);
		font: inherit;
		font-size: var(--text-sm);
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.mono {
		font-family: var(--font-mono);
	}
	.wrap {
		display: block;
		overflow-wrap: anywhere;
		word-break: break-all;
	}
	.name {
		color: var(--ink-2);
		font-weight: 560;
	}
	.kv {
		font-size: var(--text-sm);
		overflow-wrap: anywhere;
	}
	.src {
		display: inline-block;
		margin: 0 0.35em;
		padding: 0 0.4em;
		border: 1px solid var(--line);
		border-radius: 999px;
		font-size: var(--text-xs);
		color: var(--ink-3);
		cursor: help;
	}
	.src[data-source='requester'] {
		border-style: dashed;
		color: var(--basis-claim);
	}
	.src[data-source='signed'] {
		color: var(--basis-verified);
	}
	.substance,
	.claims,
	.facts {
		display: grid;
		gap: var(--space-2);
		padding: var(--space-3);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--bg);
		min-width: 0;
		font-size: var(--text-sm);
	}
	.facts,
	.claims dl {
		margin: 0;
	}
	.facts div,
	.claims dl div {
		display: grid;
		grid-template-columns: minmax(8rem, 14rem) minmax(0, 1fr);
		gap: var(--space-2);
	}
	dt {
		color: var(--ink-2);
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.message {
		margin: 0;
		padding: var(--space-2);
		background: var(--surface-2);
		border-radius: var(--radius-sm);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		font-family: var(--font-mono);
		font-size: var(--text-sm);
	}
	.line {
		display: block;
		overflow-wrap: anywhere;
	}
	.line > :global(.call),
	.line > .inner,
	.line > .entries {
		margin-top: var(--space-1);
	}
	.inner,
	.entries {
		margin: 0;
		padding-left: var(--space-4);
		border-left: 2px solid var(--line);
	}
	.entries {
		display: grid;
		gap: var(--space-2);
		padding-left: 1.6rem;
	}
	.call {
		display: grid;
		gap: 0.15rem;
	}
	.fn code {
		font-weight: 600;
	}
	.controls,
	.opaque {
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--ink);
	}
	.args,
	.tree,
	.statements {
		margin: 0;
		padding-left: var(--space-4);
		display: grid;
		gap: 0.15rem;
	}
	.statements {
		gap: var(--space-2);
		font-size: var(--text-sm);
	}
	.type {
		color: var(--ink-3);
		font-size: var(--text-xs);
		margin-right: 0.35em;
	}
	.op {
		font-weight: 600;
	}
	.time {
		margin-left: 0.4em;
		color: var(--ink-2);
	}
	.fold summary {
		cursor: pointer;
	}
	.all summary,
	.engine summary {
		cursor: pointer;
		font-size: var(--text-sm);
		font-weight: 600;
		width: fit-content;
	}
	.tree-root {
		margin-top: var(--space-2);
		font-size: var(--text-sm);
		overflow-x: auto;
	}
	.engine pre {
		max-height: 18rem;
		overflow: auto;
		padding: var(--space-2);
		background: var(--bg);
		border-radius: var(--radius-sm);
		font-size: var(--text-xs);
	}
	q.msg {
		font-family: var(--font-mono);
	}
	.token-fact strong,
	.coin strong {
		font-weight: 650;
		color: var(--ink);
	}
	.coin {
		margin-left: 0.35em;
	}
	.claim-differs {
		background: none;
		color: inherit;
		text-decoration: underline wavy;
		text-underline-offset: 0.2em;
	}
	.mismatch {
		padding: var(--space-2) var(--space-3);
		border-left: 3px solid var(--ink);
		background: var(--surface);
		font-weight: 560;
	}
</style>
