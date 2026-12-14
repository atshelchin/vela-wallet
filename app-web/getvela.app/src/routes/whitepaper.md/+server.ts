import { contentType, machineFile, machineFileText } from '#lib/content/machine-files.ts';

export const prerender = true;

/** The English whitepaper as Markdown, the committed file itself (spec 111 D16; whitepaper A.13). */
export function GET(): Response {
	const file = machineFile('/whitepaper.md')!;
	return new Response(machineFileText(file), {
		headers: { 'content-type': contentType(file.path) }
	});
}
