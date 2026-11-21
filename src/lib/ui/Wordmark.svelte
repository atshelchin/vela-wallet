<!--
	@component
	Elume's mark: a lens over a line of text, and the name.
-->
<script lang="ts">
	let { size = 22 }: { size?: number } = $props();
</script>

<span class="wordmark">
	<svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
		<rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="var(--ink)" />
		<path
			d="M6 9h7M6 12.5h4.5M6 16h6"
			stroke="var(--ink-inverse)"
			stroke-width="1.6"
			stroke-linecap="round"
		/>
		<circle cx="15.6" cy="13.4" r="3.4" stroke="var(--accent)" stroke-width="1.7" />
		<path d="m18.1 15.9 1.9 1.9" stroke="var(--accent)" stroke-width="1.7" stroke-linecap="round" />
	</svg>
	<span class="name">elume</span>
</span>

<style>
	.wordmark {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
	}
	.name {
		font-size: 1.15rem;
		font-weight: 720;
		letter-spacing: -0.03em;
		color: var(--ink);
	}
</style>
