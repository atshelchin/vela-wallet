import { error } from '@sveltejs/kit';
import {
	contentType,
	MACHINE_FILES,
	machineFile,
	machineFileText
} from '#lib/content/machine-files.ts';
import type { EntryGenerator, RequestHandler } from './$types';

export const prerender = true;

/** Every specification file under /spec/ (#lib/content/machine-files.ts), written at build time. */
export const entries: EntryGenerator = () =>
	MACHINE_FILES.filter((f) => f.path.startsWith('/spec/')).map((f) => ({
		file: f.path.slice('/spec/'.length)
	}));

export const GET: RequestHandler = ({ params }) => {
	const file = machineFile(`/spec/${params.file}`);
	if (!file) error(404, 'Not found');
	return new Response(machineFileText(file), {
		headers: { 'content-type': contentType(file.path) }
	});
};
