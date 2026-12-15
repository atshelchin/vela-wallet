/**
 * Das Glossar des einfachen Modus: Ein Begriff ist dort, wo er im einfachen Modus vorkommt,
 * gepunktet unterstrichen, und ein Tippen öffnet direkt dort zwei Zeilen dazu. `forms` sind die
 * Schreibweisen im Text (die längste zuerst, als ganzes Wort, ohne Rücksicht auf Groß- und
 * Kleinschreibung; deutsche Beugungsformen sind einzeln aufgeführt); `say` beschreibt, was der
 * Begriff ist und was er ermöglicht, nie ein Urteil oder einen Rat.
 */
import type { Glossary } from './types.ts';

export const glossaryDe: Glossary = {
	allowance: {
		forms: ['Genehmigungen', 'Genehmigung', 'genehmigen', 'genehmigt'],
		say: 'Erlaubt einer anderen Adresse, Token aus Ihrem Konto zu übertragen, ohne Sie erneut zu fragen. Die Genehmigung gilt, bis sie aufgebraucht ist, abläuft oder Sie sie widerrufen.'
	},
	unlimited: {
		forms: [
			'in unbegrenzter Höhe',
			'ohne Betragsgrenze',
			'unbegrenzten',
			'unbegrenzte',
			'unbegrenzt'
		],
		say: 'Die Genehmigung hat keine Obergrenze für den Betrag: Alles, was Sie von diesem Token jetzt oder später besitzen, kann übertragen werden.'
	},
	permit2: {
		forms: ['Permit2'],
		say: 'Ein Smart Contract von Uniswap, der Genehmigungen an einer Stelle verwaltet. Apps lassen Sie Permit2 einmal genehmigen; danach können andere per Signatur Token über Permit2 übertragen.'
	},
	signature: {
		forms: ['Signaturen', 'Signatur', 'Signieren', 'signieren'],
		say: 'Damit bestätigen Sie mit Ihrem Schlüssel einen Inhalt. Die Signatur muss nicht selbst on-chain gesendet werden, aber wer sie besitzt, kann sie für das verwenden, was darin steht.'
	},
	contract: {
		forms: ['Smart Contracts', 'Smart Contract'],
		say: 'Ein Programm auf der Chain. Was es tut, bestimmt sein Code; sein Name ist nur der, den es sich selbst gibt.'
	},
	proxy: {
		forms: ['Proxys', 'Proxy'],
		say: 'Ein Smart Contract, der die Adresse anderen Codes speichert und diesen bei jedem Aufruf ausführt. Wer ihn verwaltet, kann die Adresse ändern; später kann er sich also anders verhalten.'
	},
	hook: {
		forms: ['Hooks', 'Hook'],
		say: 'Ein zusätzlicher Aufruf, der an eine CoW-Order angehängt ist und vor oder nach dem Tausch automatisch läuft. Was er tut, hängt vom aufgerufenen Smart Contract ab.'
	},
	simulation: {
		forms: ['Simulation', 'simuliert'],
		say: 'Die Anfrage läuft vorab auf einer Kopie des aktuellen Zustands der Chain, um zu sehen, was passiert. Bis sie gesendet wird, kann sich die Chain verändert haben.'
	},
	order: {
		forms: ['Orders', 'Order'],
		say: 'Ein signiertes Angebot zum Tausch: was Sie geben und was Sie mindestens zurückbekommen. Jemand anderes kann es bis zu seiner Frist ausführen.'
	},
	settlement: {
		forms: ['Abwicklungs-Smart-Contract'],
		say: 'Der Smart Contract, der eine Order ausführt: Er nimmt, was Sie geben, und zahlt aus, was Sie zurückbekommen.'
	},
	reactor: {
		forms: ['Reactor'],
		say: 'Der Smart Contract, über den UniswapX Orders ausführt. Er berechnet aus der Order die Übertragungen und prüft Ihre Signatur.'
	},
	safe: {
		forms: ['Safe'],
		say: 'Eine Multisig-Wallet: Die Vermögenswerte liegen in einem Smart Contract, und eine festgelegte Anzahl seiner Inhaber muss zustimmen, bevor sie bewegt werden.'
	},
	smartAccount: {
		forms: ['Smart-Kontos', 'Smart-Konten', 'Smart-Konto'],
		say: 'Ein Konto, das von Smart-Contract-Code gesteuert wird. Wie es eine Operation ausführt, hängt vom eigenen Code des Kontos ab.'
	},
	entryPoint: {
		forms: ['EntryPoint'],
		say: 'Der gemeinsame Einstiegs-Smart-Contract für Smart-Konten. Bundler übergeben ihm UserOperations; er prüft jede und führt sie dann aus.'
	},
	delegatecall: {
		forms: ['DELEGATECALL'],
		say: 'Führt fremden Code als Aufrufer selbst aus, mit dessen Rechten und Guthaben. Ein Safe bündelt so Aufrufe via MultiSend; zielt er auf anderen Code, hat dieser volle Kontrolle über den Safe.'
	},
	eip7702: {
		forms: ['EIP-7702'],
		say: 'Ein Netzwerk-Upgrade, mit dem ein gewöhnliches Konto den Code eines Smart Contracts ausführen kann. Ist die Delegierung gesetzt, kann dieser Code über alles verfügen, was das Konto hält.'
	},
	nonce: {
		forms: ['Nonce'],
		say: 'Eine Einmalnummer auf jeder Signatur oder Transaktion. Eine verbrauchte Nummer lässt sich nicht erneut verwenden, deshalb kann dieselbe Signatur nicht noch einmal eingespielt werden.'
	},
	deadline: {
		forms: ['Ablaufdatum', 'Frist'],
		say: 'Der letzte Zeitpunkt, zu dem eine Signatur oder Order verwendet werden kann. Danach lehnt die Chain sie ab.'
	},
	minimum: {
		forms: ['Mindestbetrag'],
		say: 'Der kleinste Betrag, den Sie bei einem Tausch annehmen. Bewegt sich der Kurs, wird der Tausch trotzdem ausgeführt, solange Sie mindestens diesen Betrag erhalten.'
	},
	quote: {
		forms: ['Kursangebot'],
		say: 'Die Schätzung der App, was der Tausch einbringt, in die Anfrage geschrieben. Diese Schätzung ist kein Versprechen.'
	},
	gas: {
		forms: ['Netzwerkgebühren', 'Netzwerkgebühr', 'Gasgebühr', 'Gas'],
		say: 'Was das Netzwerk für die Ausführung einer Transaktion berechnet, bezahlt in ETH (oder der nativen Währung der Chain).'
	},
	source: {
		forms: ['Quellcodes', 'Quellcode'],
		say: 'Der Code eines Smart Contracts, so wie Menschen ihn schreiben. Nur wenn er veröffentlicht ist und zum Code on-chain passt, lässt sich nachlesen, was der Smart Contract tut.'
	},
	descriptor: {
		forms: ['ERC-7730-Beschreibung', 'Beschreibung'],
		say: 'Eine Datei (ERC-7730), die festlegt, wie eine Wallet einen Aufruf eines Smart Contracts anzeigen soll. Sie ist die Angabe ihres Verfassers, nicht aus dem Code abgeleitet.'
	},
	explorer: {
		forms: ['Block-Explorer', 'Explorer'],
		say: 'Eine Website, die Adressen, Transaktionen und Smart Contracts on-chain zeigt (Etherscan, Blockscout). Was sie anzeigt, ist ihre eigene Angabe.'
	},
	block: {
		forms: ['Blöcke', 'Block'],
		say: 'Eine Gruppe von Transaktionen auf der Chain, alle paar Sekunden eines. Eine Simulation liest den Zustand an einem Block.'
	},
	universalRouter: {
		forms: ['Universal Router'],
		say: 'Der Smart Contract, über den die App von Uniswap Tauschvorgänge abwickelt. Er nimmt von Ihnen nur, was der von Ihnen gesendete Tausch verlangt.'
	},
	implementation: {
		forms: ['Implementierung'],
		say: 'Der Code, den ein Proxy-Konto (ein Safe, ein aktualisierbarer Smart Contract) ausführt. Wer ihn festlegt, bestimmt, was das Konto tut – mit allem, was es hält.'
	},
	delegate: {
		forms: ['Delegierten', 'Delegierter', 'Delegierte'],
		say: 'Eine Adresse, die innerhalb eines Protokolls für ein Konto handeln darf (leihen, einlösen, Positionen verschieben – so weit der Code des Protokolls es zulässt).'
	},
	attested: {
		forms: ['nicht attestiert', 'attestiert'],
		say: 'Attestiert: Ein Prüfer Ihres Vertrauens steht per Signatur für die Beschreibung ein (ERC-8176). Nicht attestiert: Jeder könnte sie veröffentlicht haben; sie ist die Angabe des Verfassers.'
	},
	selector: {
		forms: ['Funktionsselektor', 'Selektor'],
		say: 'Die ersten 4 Byte eines Aufrufs; sie benennen die Funktion. Verschiedene Funktionen können denselben haben, ein allein daraus gelesener Name ist also eine Vermutung.'
	},
	sourcify: {
		forms: ['Sourcify'],
		say: 'Ein öffentlicher Dienst, der den veröffentlichten Quellcode von Smart Contracts aufbewahrt, abgeglichen mit dem Code on-chain.'
	},
	abi: {
		forms: ['ABI'],
		say: 'Die Liste der Funktionen eines Smart Contracts und ihrer Argumente, mit der sich ein Aufruf lesen lässt. Sie kommt mit dem veröffentlichten Quellcode.'
	}
};
