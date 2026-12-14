/**
 * Die Fortschrittszeilen des Kerns („Reading the latest block…“) und einige häufige Werte auf
 * Deutsch: `{}` ist ein Wert des Kerns, der unverändert an die Stelle von `{0}`, `{1}` … tritt.
 * Nur die Autorin oder der Autor der deutschen Fassung bearbeitet diese Datei (docs/locales.md).
 */
import type { StepWords } from './steps.ts';

export const STEPS_DE = {
	lines: {
		'Reading the latest block…': 'Neuester Block wird gelesen …',
		'Reading the chain…': 'Chain wird gelesen …',
		'Reading the code on chain…': 'Code on-chain wird gelesen …',
		"Reading the implementation's code…": 'Code der Implementierung wird gelesen …',
		'Reading balances…': 'Kontostände werden gelesen …',
		"Reading the moved tokens' balances before and after…":
			'Kontostände der übertragenen Token vorher und nachher werden gelesen …',
		'Reading the ERC-7730 registry and rendering with its descriptor…':
			'ERC-7730-Register wird gelesen und die Anfrage mit seiner Beschreibung dargestellt …',
		"Asking CoW's API for the app data…": 'App-Daten werden bei der API von CoW abgefragt …',
		'Starting the simulation…': 'Simulation wird gestartet …',
		'Simulating: round {}, {} state reads so far…':
			'Simulation: Runde {0}, bisher gelesene Zustandswerte: {1} …',
		'Reading state: round {}, {} reads so far…':
			'Zustand wird gelesen: Runde {0}, bisher gelesen: {1} …',
		'Asking {} for verified sources…': 'Verifizierter Quellcode wird bei {0} abgefragt …',
		'Asking {} for verified sources for the implementation…':
			'Verifizierter Quellcode der Implementierung wird bei {0} abgefragt …',
		'Checking whether it is a proxy…': 'Es wird geprüft, ob es ein Proxy ist …',
		'Looking up the selector on 4byte.sourcify.dev…':
			'Selektor wird auf 4byte.sourcify.dev nachgeschlagen …',
		'Looking up transaction {} on {}…': 'Transaktion {0} wird im Netzwerk {1} gesucht …',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'Transaktion {0} wird über das Relay von Elume in den Netzwerken gesucht, die es bedient (insgesamt: {1}, bisher geantwortet: {2}) …',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'Profil von {0} wird gelesen (Chain, ein Block-Explorer, die Anbieter) …',
		'Reading…': 'Wird gelesen …',
		"of the chain's native coin (18 decimals)":
			'in der nativen Währung der Chain (18 Dezimalstellen)',
		none: 'keine',
		'not set': 'nicht festgelegt'
	},
	compiling: 'Quellcode des Smart Contracts wird im Browser kompiliert …',
	nativeUnit: '{n} in der nativen Währung der Chain (18 Dezimalstellen)'
} satisfies StepWords;
