// Errors in the browser show what went wrong instead of a bare "Internal Error": the hosted pages run inside
// wallet apps' browsers, where nobody can open a console, and a screenshot of the message is the only report.
import type { HandleClientError } from '@sveltejs/kit/hooks';

export const handleError: HandleClientError = ({ kind, error }) => {
	if (kind !== 'unknown') return; // 404s and app errors keep their own message
	console.error(error);
	const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
	return { message: `Internal Error. ${detail}`.slice(0, 500) };
};
