import { contentType, machineFile, machineFileText } from '#lib/content/machine-files.ts';

export const prerender = true;

/** The Simplified Chinese whitepaper as Markdown, the committed file itself (spec 111 D16). */
export function GET(): Response {
	const file = machineFile('/zh/whitepaper.md')!;
	return new Response(machineFileText(file), {
		headers: { 'content-type': contentType(file.path) }
	});
}
