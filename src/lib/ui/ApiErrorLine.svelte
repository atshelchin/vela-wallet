<!--
	@component
	A failed call to Elume's server, in the page's language (`apiErrorText`: by its code, else its
	status); the server's own text, when it sent one, after it as a marked quote (`Quote`, the
	same as a node's words on the inspect page), never as the page's sentence.
-->
<script lang="ts">
	import { apiErrorText, type ApiError } from '#lib/account/api.ts';
	import { i18n } from './i18n/index.svelte.ts';
	import { SPACE } from './sep.ts';
	import Quote from './text/Quote.svelte';

	let { error }: { error: Pick<ApiError, 'status' | 'code' | 'said'> } = $props();
	const e = $derived(apiErrorText(error, i18n.t));
</script>

<span data-testid="api-error"
	>{e.text}{#if e.said}{SPACE}<Quote text={e.said} by={e.by} testid="api-error-said" />{/if}</span
>
