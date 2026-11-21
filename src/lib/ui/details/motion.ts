/** Expansion timing: a short slide, none when the person asks for reduced motion. */
export const motion = () => ({
	duration:
		typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
			? 0
			: 180
});
