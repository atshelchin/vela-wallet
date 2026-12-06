import { describe, expect, it } from 'vitest';
import {
	PLATFORM_IDS,
	RETIRED_PLATFORM_IDS,
	extensionVersionOf,
	isPlatformId,
	isRetiredPlatformId,
	matchFiles,
	type ReleaseFile
} from './platforms';

/** v0.9.3's assets, copied from `gh release view v0.9.3` on 2026-09-19. */
const V093 = [
	'app.getvela.VelaWallet-aarch64.flatpak',
	'app.getvela.VelaWallet-x86_64.flatpak',
	'SHA256SUMS',
	'SHA256SUMS-macos',
	'vela-wallet-0.9.3-1.fc44.aarch64.rpm',
	'vela-wallet-0.9.3-1.fc44.x86_64.rpm',
	'vela-wallet-extension-0.9.3.zip',
	'vela-wallet_0.9.3_amd64.deb',
	'vela-wallet_0.9.3_arm64.deb',
	'VelaWallet-0.9.3-macos-arm64.dmg',
	'VelaWallet-0.9.3-macos-universal.dmg',
	'VelaWallet-0.9.3-macos-x86_64.dmg',
	'VelaWallet-Setup-0.9.3-arm64.exe',
	'VelaWallet-Setup-0.9.3-x64.exe'
];

const files = (names: string[]): ReleaseFile[] =>
	names.map((name) => ({ name, size: 1, url: `https://example.invalid/${name}` }));

describe('the platform table (spec 111 D9: web wallet + extension only)', () => {
	it('offers the extension and nothing else', () => {
		expect([...PLATFORM_IDS]).toEqual(['extension']);
	});

	it('knows the desktop ids it used to offer, so their URLs can be answered', () => {
		expect(RETIRED_PLATFORM_IDS).toHaveLength(11);
		for (const id of RETIRED_PLATFORM_IDS) {
			expect(isRetiredPlatformId(id), id).toBe(true);
			expect(isPlatformId(id), id).toBe(false);
		}
		expect(isRetiredPlatformId('extension')).toBe(false);
	});
});

describe('matchFiles', () => {
	it('finds the extension on a real release, and ignores every desktop package', () => {
		const found = matchFiles(files(V093));
		expect(Object.keys(found)).toEqual(['extension']);
		expect(found.extension?.name).toBe('vela-wallet-extension-0.9.3.zip');
	});

	it('offers only what exists: a release without the extension offers nothing', () => {
		expect(matchFiles(files(V093.filter((n) => !n.includes('extension'))))).toEqual({});
	});

	it('never offers a phone or desktop package, whatever it is called', () => {
		const found = matchFiles(
			files(['vela-wallet-0.9.3.apk', 'VelaWallet.ipa', 'VelaWallet-Setup-0.9.3-x64.exe'])
		);
		expect(found).toEqual({});
	});

	it('does not take a signature or checksum beside the file for the file', () => {
		const found = matchFiles(
			files(['vela-wallet-extension-0.9.3.zip.sig', 'vela-wallet-extension-0.9.3.zip.sha256'])
		);
		expect(found).toEqual({});
	});
});

describe('extensionVersionOf', () => {
	it('reads the manifest version off the zip name', () => {
		expect(extensionVersionOf('vela-wallet-extension-0.9.12.zip')).toBe('0.9.12');
	});

	it('answers null for anything else', () => {
		expect(extensionVersionOf('vela-wallet-extension-0.9.12.zip.sig')).toBeNull();
		expect(extensionVersionOf('vela-wallet-extension-latest.zip')).toBeNull();
		expect(extensionVersionOf('VelaWallet-0.9.3-macos-arm64.dmg')).toBeNull();
	});
});
