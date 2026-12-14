/**
 * Die festen Wörter der Übersicht auf Deutsch (Vorlagen; `words.ts` bindet sie). Die Schaltfläche
 * `explainLink` lautet genau so, wie die Datenschutzseite sie zitiert („In einfachen Worten
 * erklären“). Datei des Autors der deutschen Lokalisierung (docs/locales.md).
 */
import type { OverviewTemplates } from './words.ts';

export const OVERVIEW_DE = {
	what: '{@who|signer:Was Sie signieren|observer:Was diese Transaktion verlangte}',
	now: '{@who|signer:Simulation|observer:Wiederholt}',
	later: 'Danach',
	grade: { fact: 'Fakt', simulation: 'Simulation', claim: 'Angabe', interpretation: 'Deutung' },
	offChain: 'Das Signieren allein ändert on-chain nichts',
	ai: 'KI-Erklärung',
	aiUnbacked: 'kein ausgeführtes Ergebnis, an dem sie sich prüfen lässt',
	aiRunning: 'Wird erklärt…',
	aiRunningFor: 'Wird erklärt… {s} s',
	aiEnglish: 'Original (Englisch)',
	aiUnverified: 'Diesmal ließ sich keine Erklärung verifizieren; es wurde kein Punkt verbraucht.',
	aiNothingToAdd:
		'Die Karte und die Schritte sagen bereits alles; die KI hat hier nichts hinzuzufügen. Es wurde kein Punkt verbraucht.',
	aiNoCode:
		'Diese Anfrage ruft keinen Smart Contract auf, daher gibt es keinen Code, den die KI lesen könnte, und nichts hinzuzufügen. Es wurde kein Punkt verbraucht.',
	aiNoTopic:
		'Die Karte und die Schritte sagen bereits alles; die KI hat hier nichts hinzuzufügen. Es wurde kein Punkt verbraucht.',
	aiNoSource:
		'Der Quellcode von {contract} ist nicht verfügbar, daher hat die KI keinen Code, den sie prüfen könnte, und fügt nichts hinzu. Es wurde kein Punkt verbraucht.',
	aiPlain: 'Einfach gesagt',
	aiFromSource: 'Aus dem Quellcode',
	aiSupplementNone: {
		no_source:
			'Der Quellcode von {contract} ist nicht verfügbar, daher wird daraus nichts ergänzt.',
		nothing_new:
			'Die KI hat den Quellcode gelesen und nichts gefunden, was die Karte nicht schon sagt.'
	},
	aiDisclaimer: 'Von einer KI verfasst; kann Fehler enthalten. Maßgeblich ist die Karte.',
	aiBasis: 'Grundlage',
	aiBasisKind: { card: 'Karte', simulation: 'Simulation', source: 'Quellcode' },
	aiBasisCall: 'Aufruf {k}',
	aiBasisColon: ': ',
	aiBasisFoot:
		'Verfasst von {model}; ein zweites Modell und ein Regelwerk haben jede Aussage geprüft.',
	aiAgain: '{free|true:Erneut erklären|false:Erneut erklären · {n|one:{n} Punkt|other:{n} Punkte}}',
	aiAgainTitle:
		'Erstellt eine neue Erklärung, die diese ersetzt; der Punkt wird nur verbraucht, wenn eine neue Erklärung zustande kommt.',
	aiExhausted:
		'Für diese Anfrage ließ sich heute keine Erklärung erstellen; Sie können es morgen erneut versuchen. Es wurde kein Punkt verbraucht.',
	aiConflict: 'Was die KI im Quellcode gelesen hat, weicht von der Deutung der Karte ab.',
	aiConflictCard:
		'Die Zeile oben ist die Lesart der KI aus dem Quellcode; die Deutung der Karte lautet:',
	aiNothingNew:
		'Die KI hat es gelesen und über die Karte und die Schritte hinaus nichts zu ergänzen gefunden. Es wurde kein Punkt verbraucht.',
	aiRejected:
		'Was das Modell geschrieben hat, hat die Prüfung nicht bestanden und wird daher nicht angezeigt. Es wurde kein Punkt verbraucht.',
	aiNoService:
		'Der KI-Dienst hat diesmal nicht geantwortet, daher gibt es keine Erklärung. Es wurde kein Punkt verbraucht.',
	aiRefused:
		'Der KI-Dienst hat die Anfrage vorerst abgelehnt, daher gibt es keine Erklärung. Es wurde kein Punkt verbraucht.',
	aiBroken:
		'Die KI-Erklärung konnte nicht angezeigt werden; der Bericht ist davon nicht betroffen.',
	explainLink: 'In einfachen Worten erklären',
	notHappening: 'was die Anfrage versucht; in dieser Simulation geschieht es nicht',
	same: 'erfolgreich, wie oben',
	recorded: 'aufgezeichnet',
	example: 'erfundenes Beispiel',
	chainTag: { chosen: 'gewählt', link: 'aus dem Link', recorded: 'aufgezeichnet' },
	changeNetwork: 'Netzwerk ändern',
	chainClaim: 'Der Name des Netzwerks ist eine Angabe eines Chain-Verzeichnisses'
} satisfies OverviewTemplates;
