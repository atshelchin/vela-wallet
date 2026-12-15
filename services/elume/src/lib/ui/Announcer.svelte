<script lang="ts">
	import { announcer } from './announce.svelte.ts';
</script>

<p class="sr-only" aria-live="polite" aria-atomic="true">{announcer.message}</p>
