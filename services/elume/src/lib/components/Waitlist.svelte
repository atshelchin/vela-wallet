<script lang="ts">
	import { onDestroy } from 'svelte';
	import { createWaitlist, WaitlistEvent, type JoinOutcome } from '#lib/core/waitlist.ts';
	import { joinWaitlist } from '#lib/remote/waitlist.remote.ts';

	// Rendered on the server and in the browser alike: each side runs its own
	// copy of the same core, so the first paint is the core's initial view.
	const waitlist = await createWaitlist({
		join: (email) => joinWaitlist(email).catch((): JoinOutcome => ({ kind: 'Unavailable' }))
	});
	onDestroy(() => waitlist.dispose());

	const view = $derived(waitlist.view);
</script>

<form
	novalidate
	onsubmit={(e) => {
		e.preventDefault();
		waitlist.dispatch(WaitlistEvent.submit());
	}}
>
	{#if view.status.kind === 'Joined'}
		<p role="status">
			{view.status.already ? 'You were already on the list' : "You're on the list"}:
			<strong>{view.status.email}</strong>
		</p>
		<button type="button" onclick={() => waitlist.dispatch(WaitlistEvent.reset())}>
			Use another address
		</button>
	{:else}
		<label for="waitlist-email">Email</label>
		<input
			id="waitlist-email"
			type="email"
			autocomplete="email"
			value={view.email}
			disabled={!view.can_edit}
			aria-invalid={view.error !== null}
			aria-describedby={view.error ? 'waitlist-error' : undefined}
			oninput={(e) => waitlist.dispatch(WaitlistEvent.emailChanged(e.currentTarget.value))}
		/>
		<button disabled={!view.can_submit}>
			{view.status.kind === 'Submitting' ? 'Joining…' : 'Join the waitlist'}
		</button>
		{#if view.error}
			<p id="waitlist-error" role="alert">{view.error}</p>
		{/if}
		{#if view.status.kind === 'Failed'}
			<p role="alert">{view.status.message}</p>
		{/if}
	{/if}
</form>
