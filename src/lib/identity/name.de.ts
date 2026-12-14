/**
 * Deutsche Wörter für Namen (`name.ts`). Netzwerk- und Protokollnamen werden weder übersetzt noch
 * gebeugt: Den Fall trägt ein deutsches Wort davor, und das englische „X's Y“ wird zu „Y von X“
 * („Abwicklungs-Smart-Contract von CoW Protocol“), ohne Genitiv-s am Namen.
 */
import type { NameWords } from './name.ts';

export const NAMES_DE = {
	chains: {},
	chain: 'Chain-ID {id}',
	// „{chain}“ ist ein Netzwerkname oder „Chain-ID 5“: in Klammern, im Nominativ.
	sameAddress:
		'dieselbe Adresse wie {what} in einem anderen Netzwerk ({chain}); ob es derselbe Smart Contract ist, ist nicht bestätigt',
	protocols: [
		[/^Safe's (MultiSend(?:CallOnly)? [\d.]+)$/, '{a} von Safe'],
		[/^(.+)'s settlement$/, 'Abwicklungs-Smart-Contract von {a}'],
		[/^(.+?)'s (.+)$/, '{b} von {a}']
	]
} satisfies NameWords;
