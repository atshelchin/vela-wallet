/**
 * Which release file is whose (spec 065, Part A; spec 111 D8/D9).
 *
 * Pure functions and one table, shared by the Worker (`/download/<id>`,
 * `/api/downloads`, `/extension/latest.json`) and the page. Nothing here
 * fetches, so all of it is tested without a browser or a network (FR-004).
 *
 * Since spec 111 D9 Vela is the web wallet and the browser extension, and
 * nothing else: the extension is the one file this site hands out. The table
 * is the ONLY place that knows what that file is called. It is matched by
 * shape, never by version: the page must not be able to name a version it did
 * not read from the Release (A7).
 */

export const PLATFORM_IDS = ['extension'] as const;

export type PlatformId = (typeof PLATFORM_IDS)[number];

export const isPlatformId = (value: string): value is PlatformId =>
	(PLATFORM_IDS as readonly string[]).includes(value);

/**
 * The desktop app's download ids, offered from this site until spec 111 D9
 * removed the desktop app. Their `/download/<id>` URLs are in old pages,
 * bookmarks and messages, so each one is answered (a redirect to the page
 * that says what Vela is now) rather than 404'd.
 */
export const RETIRED_PLATFORM_IDS = [
	'macos-arm64',
	'macos-x64',
	'macos-universal',
	'windows-x64',
	'windows-arm64',
	'linux-deb-x64',
	'linux-deb-arm64',
	'linux-rpm-x64',
	'linux-rpm-arm64',
	'linux-flatpak-x64',
	'linux-flatpak-arm64'
] as const;

export const isRetiredPlatformId = (value: string): boolean =>
	(RETIRED_PLATFORM_IDS as readonly string[]).includes(value);

/**
 * The shape of the extension's file name, as `web-extension-package.yml`
 * writes it from the manifest's version: `vela-wallet-extension-X.Y.Z.zip`.
 * Anchored at both ends: a `.zip.sig` beside it is not it. No entry can match a
 * phone or desktop package: neither is ever offered.
 */
const EXTENSION_FILE = /^vela-wallet-extension-(\d+\.\d+\.\d+)\.zip$/;

const FILE_SHAPE: Record<PlatformId, RegExp> = {
	extension: EXTENSION_FILE
};

export interface ReleaseFile {
	name: string;
	size: number;
	/** GitHub's own download URL — the fallback when the mirror cannot serve. */
	url: string;
}

/**
 * Only what exists (A4): a platform with no file on the Release has no key
 * here, and the page says "coming shortly" for it rather than linking to a 404.
 */
export function matchFiles(
	files: readonly ReleaseFile[]
): Partial<Record<PlatformId, ReleaseFile>> {
	const out: Partial<Record<PlatformId, ReleaseFile>> = {};
	for (const id of PLATFORM_IDS) {
		const hit = files.find((f) => FILE_SHAPE[id].test(f.name));
		if (hit) out[id] = hit;
	}
	return out;
}

/**
 * The extension's own version, read off its file name — the version the
 * extension's manifest carries, which is what an installed extension compares
 * itself with. `null` for anything that is not the extension's zip.
 */
export function extensionVersionOf(name: string): string | null {
	return EXTENSION_FILE.exec(name)?.[1] ?? null;
}

/** What `/api/downloads` answers and the page renders from. */
export interface DownloadsManifest {
	/** `0.9.3` — read off the Release's tag, nowhere else. */
	version: string;
	tag: string;
	files: Partial<Record<PlatformId, { name: string; size: number }>>;
}

/** `29212806` → `27.9 MB`. Binary megabytes, one decimal: what a file manager shows. */
export const megabytes = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
