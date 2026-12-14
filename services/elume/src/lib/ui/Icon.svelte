<!--
	@component
	A small stroke icon, decorative by default (aria-hidden): every icon sits
	next to words that say the same thing. No <title>, so it adds no text.
-->
<script lang="ts" module>
	const PATHS = {
		// Evidence kinds
		verified:
			'M8 1.8 13.4 4v4.1c0 3-2.3 5.4-5.4 6.1-3.1-.7-5.4-3.1-5.4-6.1V4L8 1.8ZM5.6 7h4.8M5.6 9.4h4.8',
		rpc: 'M3 3.2h10v3.6H3zM3 9.2h10v3.6H3zM5.4 5h.01M5.4 11h.01',
		claim: 'M2.6 3.4h10.8v6.8H8.2L5 13v-2.8H2.6zM5.2 6.2h5.6M5.2 8h3.4',
		simulated: 'M8 14.2A6.2 6.2 0 1 0 8 1.8a6.2 6.2 0 0 0 0 12.4ZM6.6 5.4v5.2L10.6 8z',
		// The card's inferred mark (GradeMark), compact: one base line, as it is drawn small.
		inference:
			'M5.9 9.7c-.2-.8-.6-1.3-1.1-1.9A4.2 4.2 0 1 1 11.2 7.8c-.5.6-.9 1.1-1.1 1.9ZM6.5 13.6h3',
		inconclusive:
			'M8 14.2A6.2 6.2 0 1 0 8 1.8a6.2 6.2 0 0 0 0 12.4ZM6.3 6.2a1.8 1.8 0 1 1 2.5 1.7c-.5.2-.8.7-.8 1.2v.4M8 11.4h.01',
		// UI
		copy: 'M5.5 5.5V3a1 1 0 0 1 1-1H13a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-2.5M3 5.5h6.5a1 1 0 0 1 1 1V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z',
		chevron: 'm4.5 6.2 3.5 3.6 3.5-3.6',
		link: 'M6.8 9.2a2.8 2.8 0 0 0 4 0l2-2a2.8 2.8 0 0 0-4-4l-.6.6M9.2 6.8a2.8 2.8 0 0 0-4 0l-2 2a2.8 2.8 0 0 0 4 4l.6-.6',
		sun: 'M8 10.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6ZM8 1.4v1.4M8 13.2v1.4M1.4 8h1.4M13.2 8h1.4M3.3 3.3l1 1M11.7 11.7l1 1M3.3 12.7l1-1M11.7 4.3l1-1',
		moon: 'M13.6 9.6A5.8 5.8 0 0 1 6.4 2.4a5.8 5.8 0 1 0 7.2 7.2Z',
		system: 'M2.2 3h11.6v7.6H2.2zM5.6 13.4h4.8M8 10.6v2.8',
		arrow: 'M3 8h10M9 4l4 4-4 4',
		back: 'M13 8H3M7 4 3 8l4 4',
		check: 'M3 8.5 6.5 12 13 4.5',
		external:
			'M9.5 2.5h4v4M13.5 2.5 7.5 8.5M12 9.5V13a.5.5 0 0 1-.5.5h-8A.5.5 0 0 1 3 13V5a.5.5 0 0 1 .5-.5H7',
		text: 'M2.5 3.5h11M2.5 6.5h11M2.5 9.5h7M2.5 12.5h9',
		user: 'M8 8a2.8 2.8 0 1 0 0-5.6A2.8 2.8 0 0 0 8 8ZM2.6 14c.5-2.6 2.7-4.2 5.4-4.2s4.9 1.6 5.4 4.2',
		info: 'M8 14.2A6.2 6.2 0 1 0 8 1.8a6.2 6.2 0 0 0 0 12.4ZM8 7.2v4M8 4.9h.01',
		lock: 'M4 7V5a4 4 0 0 1 8 0v2M3.2 7h9.6v6.6H3.2z',
		globe:
			'M8 14.2A6.2 6.2 0 1 0 8 1.8a6.2 6.2 0 0 0 0 12.4ZM1.8 8h12.4M8 1.8c1.7 1.8 2.5 3.9 2.5 6.2S9.7 12.4 8 14.2M8 1.8C6.3 3.6 5.5 5.7 5.5 8s.8 4.4 2.5 6.2',
		close: 'm4 4 8 8M12 4l-8 8',
		paste:
			'M5.5 2.5h5v2h-5zM10.5 3.5H12a1 1 0 0 1 1 1V13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1h1.5'
	} as const;
	export type IconName = keyof typeof PATHS;
</script>

<script lang="ts">
	let {
		name,
		size = 16,
		label
	}: {
		name: IconName;
		size?: number;
		/** Only for an icon that stands alone; most icons are decorative. */
		label?: string;
	} = $props();
</script>

<svg
	class="icon"
	width={size}
	height={size}
	viewBox="0 0 16 16"
	fill="none"
	stroke="currentColor"
	stroke-width="1.4"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden={label ? undefined : 'true'}
	role={label ? 'img' : undefined}
	aria-label={label}
	focusable="false"
>
	<path d={PATHS[name]} />
</svg>

<style>
	.icon {
		flex: none;
		display: inline-block;
		vertical-align: -0.15em;
	}
</style>
