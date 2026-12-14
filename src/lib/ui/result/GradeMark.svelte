<!--
	@component
	A value's evidence grade as a pictogram: observed (a plain tick, Icon's `check`: the value
	was read), simulated (a play mark in a circle: it comes from a run, not a sent
	transaction), claimed (Icon's `claim` bubble with one line inside, which holds at 14 px:
	what a third party states), inferred (a bulb: meaning drawn from evidence). One grey ink
	(`currentColor`), never a colour per grade and never a box or circle around the tick:
	either would read as a verdict, and the tick sits on rows like an unlimited approval.
	1em square, so it takes the size of the text around it. Decorative: the word is its
	parent's (`title`, `aria-label`, or the text beside it).
	The bulb's glass sits high so its two base lines stay apart at 14 px on a 1x screen;
	`compact` (inline beside a value, the legend, small text) draws one base line instead.
-->
<script lang="ts">
	import { unhandled } from '#lib/brief/never.ts';
	import type { Mark } from './words.ts';

	let {
		grade,
		compact = false
	}: {
		grade: Mark;
		/** One base line under the bulb: for a mark beside a value or in small text. */
		compact?: boolean;
	} = $props();
	const icon = $derived.by((): 'observed' | 'simulated' | 'claimed' | 'inferred' => {
		switch (grade) {
			case 'fact':
				return 'observed';
			case 'simulation':
				return 'simulated';
			case 'claim':
				return 'claimed';
			case 'interpretation':
				return 'inferred';
			default:
				return unhandled(grade, 'inferred');
		}
	});
</script>

<svg
	class="grade-mark"
	data-icon={icon}
	data-compact={compact || undefined}
	viewBox="0 0 16 16"
	width="1em"
	height="1em"
	fill="none"
	stroke="currentColor"
	stroke-width="1.4"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	focusable="false"
	>{#if icon === 'observed'}<path d="M3 8.5 6.5 12 13 4.5" />{:else if icon === 'simulated'}<path
			d="M8 14.2A6.2 6.2 0 1 0 8 1.8a6.2 6.2 0 0 0 0 12.4Z"
		/><path d="M6.7 5.5v5L10.6 8z" fill="currentColor" />{:else if icon === 'claimed'}<path
			d="M2.6 3.4h10.8v6.8H8.2L5 13v-2.8H2.6zM5.4 6.8h5.2"
		/>{:else}<path
			d="M5.9 9.7c-.2-.8-.6-1.3-1.1-1.9A4.2 4.2 0 1 1 11.2 7.8c-.5.6-.9 1.1-1.1 1.9Z"
		/><path d={compact ? 'M6.5 13.6h3' : 'M6.2 12.1h3.6M6.9 14.3h2.2'} />{/if}</svg
>

<style>
	.grade-mark {
		display: block;
		flex: none;
		width: 1em;
		height: 1em;
	}
</style>
