/**
 * Die Titel der Befunde des Kerns in einfachen Worten: ein Satz dazu, was es ist, eine Zeile dazu,
 * was es bedeutet (beim Antippen sichtbar). Nur was es ist und was es ermöglicht; nie „sicher“,
 * „gefährlich“ oder „Betrug“, nie ein Rat. „Nicht ermittelt“ heißt nie „keine“. Dynamische
 * Titel stehen unter ihrem Muster aus CORE_TITLES (`{}`), die Werte in `v.args`; ein Wert steht
 * hinter einem deutschen Nomen oder einer Präposition („von {x}“) und wird nie gebeugt.
 *
 * Ein Satz am Satzanfang beginnt nie mit „Sie“ oder „Ihr(e)“ in der Bedeutung „sie“/„ihr(e)“:
 * Das läse sich als Anrede. Die berechtigte Adresse heißt „die berechtigte Adresse“, eine andere beteiligte Adresse „das Gegenüber“, nie „sie“.
 */
import type { Catalogue } from './types.ts';

const IMPL: Record<string, string> = {
	'No verified sources':
		'Für den Code, den dieser Proxy tatsächlich ausführt, gibt es keinen veröffentlichten, überprüfbaren Quellcode.',
	'Partial match':
		'Der Code, den dieser Proxy tatsächlich ausführt, stimmt mit seinem veröffentlichten Quellcode überein, wenn auch nicht Wort für Wort.',
	Verified:
		'Für den Code, den dieser Proxy tatsächlich ausführt, gibt es veröffentlichten, überprüfbaren Quellcode.',
	'Code on chain not read':
		'Der Code, den dieser Proxy tatsächlich ausführt, wurde diesmal nicht on-chain gelesen.',
	'The sources do not reproduce the code':
		'Der Code, den dieser Proxy tatsächlich ausführt, stimmt nicht mit dem überein, was sein veröffentlichter Quellcode beim Kompilieren ergibt.',
	'Not verified locally':
		'Der Code, den dieser Proxy tatsächlich ausführt, wurde in Ihrem Browser nicht erneut geprüft.',
	'Not compiled locally':
		'Der Quellcode des Codes, den dieser Proxy tatsächlich ausführt, wurde zur Prüfung nicht in Ihrem Browser neu kompiliert.',
	'Sources could not be looked up':
		'Der Quellcode des Codes, den dieser Proxy tatsächlich ausführt, konnte diesmal nicht abgefragt werden.'
};

/** Welcher Smart Contract gemeint ist, falls der Code ihn nennt; sonst „Dieser Smart Contract“. */
const it = (s: string | undefined) => s ?? 'Dieser Smart Contract';
/** Dasselbe mitten im Satz (der Artikel klein). */
const itInside = (s: string | undefined) =>
	s ? s.replace(/^(Der|Die|Das) /, (m) => m.toLowerCase()) : 'dieser Smart Contract';

const TX_TYPE = 'Vom Typ hängt ab, wie Gebühren und ähnliche Felder ausgefüllt werden.';
const OUTFLOW =
	'So sieht eine Zahlung oder ein Geschenk aus – und ebenso, wenn Vermögenswerte abgezogen werden; der Unterschied liegt darin, wohin sie gehen.';

export const plainDe: Catalogue = {
	'What the signed authorization does': {
		say: 'Wenn Sie das signieren, kann der delegierte Code als Ihr Konto laufen – in jeder Transaktion, die diese Autorisierung enthält.',
		observer:
			'Mit dieser Signatur kann der delegierte Code als das Konto des Absenders laufen – in jeder Transaktion, die diese Autorisierung enthält.',
		means:
			'Wer das signierte Tupel hat, kann es in eine EIP-7702-Transaktion aufnehmen, die von einem beliebigen Konto gesendet wird; das signierende Konto führt dann den delegierten Code aus, der über alles verfügen kann, was das Konto hält – bis eine andere Autorisierung ihn ersetzt.'
	},
	"The authorization's nonce is already used": {
		say: 'Die Nonce dieser Autorisierung ist bereits verbraucht; die Autorisierung wird nicht wirksam.',
		means:
			'Die Nonce des Kontos ist bereits höher als die signierte Nonce; das Protokoll überspringt eine Autorisierung, deren Nonce nicht passt.'
	},
	'The authorization is for a later nonce': {
		say: 'Diese Autorisierung ist für eine Nonce signiert, die nach der aktuellen Nonce des Kontos kommt.',
		means: 'Wirksam werden kann sie erst, wenn das Konto die Nonces davor verbraucht hat.'
	},
	"Whether the authorization's nonce is current is not determined": {
		say: 'Ob die Nonce dieser Autorisierung aktuell ist, wurde nicht ermittelt.',
		means:
			'Ohne das Konto (ein unsigniertes Tupel nennt keines) ließ sich seine Nonce nicht lesen; ob das Protokoll die Autorisierung anwenden würde, ist daher unbekannt.'
	},
	"The signature is another account's": {
		say: 'Aus der Signatur ergibt sich ein anderes Konto als das, das signieren soll.',
		means:
			'Das Tupel ist mit einem anderen Schlüssel signiert: Es würde jenes Konto delegieren, nicht das genannte.'
	},
	"The order's zone has no code": {
		say: 'Die Order nennt eine Zone, die im gelesenen Block keinen Code hat.',
		means:
			'Eine eingeschränkte Order wird nur vom Ersteller der Order oder mit Zustimmung der Zone ausgeführt; an dieser Adresse gibt es keinen Smart-Contract-Code, der diese Zustimmung erteilen könnte.'
	},
	"The signature may be checked as a contract's": {
		observerMeans:
			'Ein Smart Contract, der Signaturen nach ERC-1271 prüft, fragt dazu den Code, den das Konto des Absenders ausführt (EIP-7702); welche Signaturen gelten, entscheidet dieser Code.',
		say: 'Ihr Konto führt delegierten Code aus, daher kann diese Signatur von diesem Code geprüft werden.',
		observer:
			'Das Konto des Absenders führt delegierten Code aus, daher kann diese Signatur von diesem Code geprüft werden.',
		means:
			'Ein Smart Contract, der Signaturen nach ERC-1271 prüft, fragt dazu den Code, den Ihr Konto ausführt (EIP-7702); welche Signaturen gelten, entscheidet dieser Code.'
	},
	// Blind test 4 (core): a batch item's own expiry, another chain, a DELEGATECALL in a batch, sign-in.
	'An allowance has already expired': {
		say: 'Eine der Genehmigungen in dieser Signatur ist bereits abgelaufen.',
		means:
			'In einer gebündelten Genehmigung hat jeder Token sein eigenes Ablaufdatum; dieses ist überschritten, daher kann nur diese eine Genehmigung nicht mehr verwendet werden. Für die anderen gilt weiterhin ihr eigenes Ablaufdatum.'
	},
	'The typed data is for another chain': {
		say: 'Die strukturierte Nachricht nennt eine andere Chain als die daneben angegebene.',
		means:
			'Eine Signatur wird auf der Chain geprüft, die ihre Domain nennt – unabhängig davon, mit welcher Chain die Wallet gerade verbunden ist.'
	},
	'A call in the batch is a DELEGATECALL': {
		say: 'Ein Aufruf im Bündel ist ein DELEGATECALL.',
		means:
			'Dieser Code läuft als der Safe selbst und verfügt über dessen Speicher und Vermögenswerte; Schritt ① nennt die Adresse.'
	},
	'Data may be a hash': {
		say: 'Die Nachricht ist 32 Bytes lang und kann der Hash von beliebigem Inhalt sein.',
		means:
			'Wer einen Hash signiert, signiert das, wofür er steht (eine Transaktion, eine Safe-Transaktion, eine Nachricht), und die 32 Bytes zeigen nicht, was das ist.'
	},
	'A key appears twice in the typed data': {
		say: 'Ein Feldname kommt in der strukturierten Nachricht zweimal vor.',
		means:
			'Verschiedene Programme lesen dafür womöglich verschiedene Werte: Was die Wallet anzeigt und was der Smart Contract prüft, kann voneinander abweichen.'
	},
	'The message holds hidden or direction-changing characters': {
		say: 'Die Nachricht enthält versteckte oder richtungsändernde Zeichen.',
		means:
			'Der Text auf dem Bildschirm kann von dem abweichen, was signiert wird; Elume zeigt diese Zeichen als Escape-Sequenzen.'
	},
	'One owner can act alone': {
		say: 'Danach genügt die Signatur eines einzigen Inhabers, um für diesen Safe zu handeln.',
		means:
			'Der Schwellenwert ist 1: Jeder einzelne Inhaber kann über alles verfügen, was der Safe hält.'
	},
	'What the inner message is': {
		say: 'Was die innere Nachricht ist, lässt sich hier nicht ermitteln.',
		means:
			'Die Daten, die die Safe-Nachricht umschließt, haben kein lesbares Format: Elume gibt ihre Länge und ihre Bytes an.'
	},
	'The sign-in URI is on another host than its domain': {
		say: 'Die URI der Anmeldenachricht liegt auf einem anderen Host als die Domain, die sie nennt.',
		means:
			'Die Sitzung, für die diese Anmeldung gilt, gehört zum Host der URI, nicht zur Domain, die die Nachricht nennt.'
	},
	'Sign-in resources on other hosts': {
		say: 'Die Anmeldenachricht gewährt auch Zugriff auf Ressourcen auf anderen Hosts.',
		means:
			'Neben ihrer eigenen Domain führt die Nachricht Ressourcen auf anderen Websites auf; Schritt ① nennt sie.'
	},
	'The sign-in has no expiration time': {
		say: 'Die Anmeldenachricht nennt keine Ablaufzeit.',
		means: 'Für die Sitzung, für die sie gilt, gibt die Nachricht kein Ende an.'
	},
	'The sign-in expires far in the future': {
		say: 'Die Anmeldung kann ein Jahr oder länger gültig bleiben.',
		means: 'Die Ablaufzeit liegt ein Jahr oder mehr nach dem Zeitpunkt der Ausstellung.'
	},
	"The sign-in domain is the message's claim": {
		say: 'Die Website, die die Anmeldenachricht nennt, ist nur eine Angabe der Nachricht.',
		means:
			'Eine Wallet vergleicht sie mit der Website, die tatsächlich anfragt; Elume kann diese Website nicht sehen, daher ist die Domain eine Angabe der Nachricht.'
	},
	'Called function: no database name fits': {
		say: 'Kein Name aus der Signaturdatenbank passt zu diesem Aufruf.',
		means:
			'Die Datenbank kennt Namen für diesen Selektor, aber keinen, dessen Argumente zu den Aufrufdaten passen: Die Funktion ist nicht identifiziert.'
	},
	'On a block list': {
		say: 'Das Gegenüber steht auf einer Sperrliste.',
		means:
			'Der Herausgeber einer Liste führt diese Adresse als abzulehnende Adresse; das ist ein Fakt über die Liste, kein Urteil von Elume. Schritt ① nennt die Liste.'
	},
	"A token's events and its balance differ by rounding": {
		say: 'Die Events des Tokens und die tatsächliche Änderung der Kontostände weichen durch Rundung voneinander ab.',
		means:
			'Der Betrag, den die Events des Tokens melden, und der Betrag, um den sich die Kontostände tatsächlich bewegt haben, unterscheiden sich um etwa eine Einheit – so wie bei einem Token, der mit Anteilen rechnet und rundet.'
	},
	"A token's events and its balances disagree": {
		say: 'Die Events des Tokens und die tatsächliche Änderung der Kontostände weichen voneinander ab.',
		means:
			'Der Betrag, den die eigenen Events des Tokens melden, ist nicht der Betrag, um den sich seine Kontostände in dieser Simulation tatsächlich bewegt haben (ein Token, der mit Anteilen rechnet, kann beim Runden um eine Einheit abweichen).'
	},
	'The request fails in simulation': {
		say: 'In dieser Simulation schlägt die Anfrage fehl: Der Smart Contract bricht sie ab, und nichts von dem, was sie bewirken würde, geschieht.',
		means:
			'Die Simulation hat sie auf dem gelesenen Zustand ausgeführt; auf diesem Zustand schlägt der Aufruf fehl (Revert). Schritt ② nennt den Grund, so wie der Smart Contract ihn angibt.'
	},
	'The calldata is not encoded canonically': {
		say: 'Die Aufrufdaten enthalten zusätzliche oder ungewöhnlich platzierte Bytes, über das hinaus, was die Funktion liest.',
		means:
			'Eine Wallet, die sie dekodiert, zeigt womöglich etwas anderes an, als der Smart Contract ausführt; die zusätzlichen Bytes (Auffüllung, angehängte Daten) ignoriert die Funktion, signiert werden sie trotzdem.'
	},
	"A router command's input is not encoded canonically": {
		say: 'Einer der Befehle des Routers enthält zusätzliche oder ungewöhnlich platzierte Bytes.',
		means:
			'Was eine Wallet für diesen Befehl anzeigt, kann von dem abweichen, was der Router ausführt.'
	},
	'The calldata does not fit the function': {
		say: 'Die Aufrufdaten haben nicht die Form, die die Funktion erwartet.',
		means:
			'Elume konnte die Argumente nicht so lesen, wie die Funktion es täte; was der Aufruf bewirkt, wurde nicht ermittelt.'
	},
	'No candidate signature fits the calldata': {
		say: 'Keine der bekannten Funktionssignaturen passt zu diesen Bytes.',
		means:
			'Elume konnte nicht feststellen, welche Funktion aufgerufen wird und mit welchen Argumenten.'
	},
	'More than one signature fits these bytes': {
		say: 'Mehr als eine bekannte Funktion passt zu diesen Bytes.',
		means: 'Welche Funktion es ist, lässt sich aus den Bytes allein nicht sagen.'
	},
	'The rendering rests on bytes that do not decode strictly': {
		say: 'Die lesbare Darstellung beruht auf Bytes, die sich nicht sauber dekodieren lassen.',
		means: 'Was sie zeigt, ist womöglich nicht genau das, was der Smart Contract liest.'
	},
	'The rendering shows a value the bytes do not hold': {
		say: 'Die lesbare Darstellung zeigt einen Wert, der nicht in den signierten Bytes steht.',
		means:
			'Die Werte, die Elume hier dekodiert hat, stammen aus den Bytes der Anfrage; die Darstellung ist eine Angabe ihres Verfassers.'
	},
	// Allowances and signatures
	'Grants an allowance': {
		observerMeans:
			'Mit einer Genehmigung kann die berechtigte Adresse Token im Rahmen der Genehmigung übertragen, ohne den Absender erneut zu fragen.',
		say: 'Damit darf die berechtigte Adresse Ihre Token ausgeben, bis Sie die Genehmigung widerrufen.',
		observer:
			'Damit darf die berechtigte Adresse die Token des Absenders ausgeben, bis der Absender die Genehmigung widerruft.',
		means:
			'Mit einer Genehmigung kann die berechtigte Adresse Token im Rahmen der Genehmigung übertragen, ohne Sie erneut zu fragen.'
	},
	'Grants a token allowance': {
		observerMeans:
			'Bis der Betrag aufgebraucht ist oder der Absender die Genehmigung widerruft, kann die berechtigte Adresse diese Token jederzeit übertragen.',
		say: 'Damit darf die berechtigte Adresse einen festgelegten Betrag Ihrer Token ausgeben.',
		observer:
			'Damit darf die berechtigte Adresse einen festgelegten Betrag der Token des Absenders ausgeben.',
		means:
			'Bis der Betrag aufgebraucht ist oder Sie die Genehmigung widerrufen, kann die berechtigte Adresse diese Token jederzeit übertragen.'
	},
	'Grants an unlimited token allowance': {
		observerMeans:
			'Eine Genehmigung in unbegrenzter Höhe gilt auch für das, was der Absender später von diesem Token erhält – bis der Absender sie widerruft.',
		say: 'Damit darf die berechtigte Adresse von diesem Token einen unbegrenzten Betrag aus Ihrem Bestand ausgeben.',
		observer:
			'Damit darf die berechtigte Adresse von diesem Token einen unbegrenzten Betrag aus dem Bestand des Absenders ausgeben.',
		means:
			'Eine Genehmigung in unbegrenzter Höhe gilt auch für das, was Sie später von diesem Token erhalten – bis Sie sie widerrufen.'
	},
	'Grants an unlimited token allowance by permit': {
		say: 'Mit dieser Signatur darf die berechtigte Adresse einen unbegrenzten Betrag dieses Tokens ausgeben, ohne dass Sie eine Transaktion senden.',
		observer:
			'Mit dieser Signatur darf die berechtigte Adresse einen unbegrenzten Betrag dieses Tokens ausgeben, ohne dass der Absender eine Transaktion sendet.',
		means:
			'Jeder kann eine solche Permit-Signatur einreichen; sobald sie eingereicht ist, wirkt sie wie eine Genehmigung in unbegrenzter Höhe.'
	},
	'Grants a Permit2 allowance': {
		observerMeans:
			'Innerhalb des Betrags und der Frist, die die Genehmigung festlegt, kann die berechtigte Adresse die Token des Absenders über Permit2 übertragen, ohne den Absender erneut zu fragen.',
		say: 'Damit darf die berechtigte Adresse Ihre Token über Permit2 übertragen.',
		observer: 'Damit darf die berechtigte Adresse die Token des Absenders über Permit2 übertragen.',
		means:
			'Innerhalb des Betrags und der Frist, die die Genehmigung festlegt, kann die berechtigte Adresse Ihre Token über Permit2 übertragen, ohne Sie erneut zu fragen.'
	},
	'Grants an unlimited Permit2 allowance': {
		observerMeans:
			'Alles, was der Absender von diesem Token besitzt, kann über Permit2 übertragen werden, bis die Genehmigung abläuft oder widerrufen wird.',
		say: 'Damit darf die berechtigte Adresse einen unbegrenzten Betrag dieses Tokens über Permit2 übertragen.',
		means:
			'Alles, was Sie von diesem Token besitzen, kann über Permit2 übertragen werden, bis die Genehmigung abläuft oder widerrufen wird.'
	},
	'Unlimited Permit2 allowance': {
		observerMeans:
			'Es gibt keine Obergrenze für den Betrag: Alles, was von diesem Token im Konto des Absenders liegt, kann übertragen werden, bis die Genehmigung abläuft.',
		say: 'Die berechtigte Adresse kann über Permit2 Ihren gesamten Bestand an diesem Token übertragen.',
		observer:
			'Die berechtigte Adresse kann über Permit2 den gesamten Bestand des Absenders an diesem Token übertragen.',
		means:
			'Es gibt keine Obergrenze für den Betrag: Alles, was von diesem Token in Ihrem Konto liegt, kann übertragen werden, bis die Genehmigung abläuft.'
	},
	'Unlimited allowance': {
		observerMeans: 'Die Genehmigung gilt, bis der Absender sie widerruft.',
		say: 'Die berechtigte Adresse kann Ihren gesamten Bestand an diesem Token übertragen, jetzt und später.',
		observer:
			'Die berechtigte Adresse kann den gesamten Bestand des Absenders an diesem Token übertragen, jetzt und später.',
		means: 'Die Genehmigung gilt, bis Sie sie widerrufen.'
	},
	'The allowance never expires': {
		observerMeans:
			'Die Genehmigung gilt, bis der Absender sie widerruft oder bis sie aufgebraucht ist.',
		say: 'Diese Genehmigung hat praktisch kein Ablaufdatum.',
		means: 'Die Genehmigung gilt, bis Sie sie widerrufen oder bis sie aufgebraucht ist.'
	},
	'No practical deadline': {
		say: 'Diese Signatur hat praktisch keine Frist.',
		means: 'Bis sie verwendet wird, kann sie jederzeit eingereicht werden.'
	},
	'Already expired': {
		say: 'Die Frist dieser Signatur ist abgelaufen.',
		means:
			'Die Frist liegt vor dem Zeitpunkt des neuesten Blocks, daher lehnt die Chain die Signatur ab; verwendet werden kann sie nicht mehr.'
	},
	'The nonce is already used': {
		say: 'Die Nonce dieser Signatur wurde bereits verwendet.',
		means:
			'Jede Nonce kann nur einmal verwendet werden; diese ist verbraucht, daher wird die Signatur nicht mehr wirksam.'
	},
	'Permit2 cannot move this token yet': {
		say: 'Sie haben Permit2 für diesen Token nicht genehmigt, daher kann die Signatur ihn noch nicht übertragen.',
		observer:
			'Der Absender hat Permit2 für diesen Token nicht genehmigt, daher kann die Signatur ihn noch nicht übertragen.',
		means:
			'Erst nach einer gesonderten Genehmigung für Permit2 könnte diese Signatur verwendet werden.'
	},
	'The recipient is not signed': {
		say: 'Wohin die Token gehen, ist nicht Teil dessen, was Sie signieren.',
		observer: 'Wohin die Token gehen, ist nicht Teil dessen, was der Absender signiert.',
		means: 'Wer die Signatur verwendet, bestimmt, wohin die Token gehen.'
	},
	'The spender has no code': {
		say: 'Die berechtigte Adresse hat keinen Smart-Contract-Code.',
		means:
			'Es kann ein Konto sein, das von einem Schlüssel gesteuert wird, oder ein Smart Contract, der auf dieser Chain nicht bereitgestellt ist.'
	},
	'Who the spender is': {
		say: 'Elume hat nicht nachgeschlagen, wer die berechtigte Adresse ist.',
		means:
			'Ob es ein bekannter Smart Contract oder das Konto einer Person ist, wurde nicht geprüft.'
	},
	'What it lets someone do': {
		say: 'Sobald Sie diese Signatur weitergeben, kann jemand sie für das verwenden, was darin steht.',
		observer:
			'Sobald der Absender diese Signatur weitergibt, kann jemand sie für das verwenden, was darin steht.',
		means: 'Ob und wann sie verwendet wird, entscheidet, wer sie besitzt.'
	},
	'Grants a delegate': {
		say: 'Damit darf eine andere Adresse innerhalb eines Smart Contracts für Sie handeln.',
		observer:
			'Damit darf eine andere Adresse innerhalb eines Smart Contracts für den Absender handeln.',
		means:
			'Was ein Delegierter dort tun darf (leihen, einlösen, Positionen verschieben), bestimmt der Code dieses Smart Contracts.'
	},
	'Transfers ownership': {
		say: 'Damit wird eine andere Adresse Inhaber eines Smart Contracts.',
		means:
			'Was der neue Inhaber tun darf (den Code austauschen, Einstellungen ändern, übertragen, was der Smart Contract hält), bestimmt dessen Code.'
	},
	'Delegates the account (EIP-7702)': {
		say: 'Damit führt Ihr Konto den Code eines anderen Smart Contracts aus (EIP-7702).',
		observer:
			'Damit führt das Konto des Absenders den Code eines anderen Smart Contracts aus (EIP-7702).',
		means: 'Ist das gesetzt, kann dieser Code über alles verfügen, was das Konto hält.'
	},
	'Delegation assumed': {
		observerMeans:
			'Die Anfrage enthält keine signierte Delegierung, daher nimmt Elume eine für diese Chain und die nächste Nonce des Absenders an; eine andere Delegierung ändert das Ergebnis.',
		say: 'Diese Prüfung geht davon aus, dass Sie die Delegierung signieren.',
		observer: 'Diese Prüfung geht davon aus, dass der Absender die Delegierung signiert.',
		means:
			'Die Anfrage enthält keine signierte Delegierung, daher nimmt Elume eine für diese Chain und Ihre nächste Nonce an; eine andere Delegierung ändert das Ergebnis.'
	},
	'ETH sent to the account afterwards leaves it': {
		say: 'Nach der Delegierung leitet Ihr Konto jeden ETH-Betrag, den es empfängt, an eine andere Adresse weiter.',
		observer:
			'Nach der Delegierung leitet das Konto des Absenders jeden ETH-Betrag, den es empfängt, an eine andere Adresse weiter.',
		means:
			'Das hat die Simulation gezeigt: Der neue Code des Kontos gibt empfangene ETH-Beträge weiter.'
	},
	'Checked through the delegate': {
		say: 'Geprüft wird hier der Code, an den Ihr Konto delegiert.',
		observer: 'Geprüft wird hier der Code, an den das Konto des Absenders delegiert.',
		means:
			'Das Konto kann seine Delegierung später ändern; dies beschreibt sie so, wie sie jetzt ist.'
	},
	'Domain has no chain ID': {
		say: 'Die signierte Anfrage nennt keine Chain.',
		means:
			'Die Domain der Anfrage hat keine Chain-ID. Ob die Signatur auch auf einer anderen Chain akzeptiert wird, hängt davon ab, ob der Smart Contract, der sie prüft, die Chain selbst einbezieht; das hat Elume nicht ermittelt.'
	},
	'Not bound to a chain': {
		say: 'Diese Signatur ist womöglich auch auf anderen Chains verwendbar.',
		means:
			'Akzeptiert derselbe Smart Contract sie auf einer anderen Chain, ist sie auch dort gültig.'
	},
	'Whether the token honours this': {
		say: 'Elume hat nicht geprüft, ob dieser Token solche Signaturen so behandelt, wie der Standard es vorsieht.',
		means: 'Was der Token tatsächlich tut, bestimmt sein eigener Code.'
	},
	'Looks like Sign-In with Ethereum (EIP-4361)': {
		say: 'Das ist eine Nachricht, mit der Sie sich mit Ihrer Wallet bei einer Website anmelden.',
		observer:
			'Das ist eine Nachricht zur Anmeldung bei einer Website mit der Wallet des Absenders.',
		means:
			'Elume hat nicht geprüft, ob die genannte Website diejenige ist, die Sie um die Signatur bittet.',
		observerMeans:
			'Elume hat nicht geprüft, ob die genannte Website diejenige ist, die den Absender um die Signatur gebeten hat.'
	},

	// Orders
	'Part of the proceeds goes to another address': {
		say: 'Ein Teil dessen, was die Order auszahlt, geht an eine andere Adresse.',
		means: 'Neben dem, was Sie erhalten, nennt die Order eine Zahlung an jemand anderen.',
		observerMeans:
			'Neben dem, was der Absender erhält, nennt die Order eine Zahlung an jemand anderen.'
	},
	'Almost nothing comes back to the offerer': {
		say: 'Diese Order gibt Werte fast ohne Gegenleistung ab.',
		means:
			'Was die Order Ihnen insgesamt auszahlt, ist sehr wenig; wer sie ausführt, nimmt, was Sie geben.',
		observerMeans:
			'Was die Order dem Absender insgesamt auszahlt, ist sehr wenig; wer sie ausführt, nimmt, was der Absender gibt.'
	},
	'What comes back to the offerer': {
		say: 'Diese Order nennt, was Sie für das Abgegebene zurückbekommen; Preise sind hier nicht bekannt.',
		observer: 'Diese Order nennt, was der Absender für das Abgegebene zurückbekommt; Preise sind hier nicht bekannt.',
		means: 'Elume liest die Beträge, nicht deren Wert: Beide Seiten zu vergleichen bleibt Ihnen überlassen.'
	},
	'Nothing comes back to the signer': {
		say: 'Sie geben ab, und alles, was diese Order auszahlt, geht an andere Adressen.',
		observer: 'Der Absender gibt ab, und alles, was diese Order auszahlt, geht an andere Adressen.',
		means: 'Wer sie ausführt, nimmt, was Sie geben; nichts von dem, was sie auszahlt, kommt bei Ihnen an.',
		observerMeans:
			'Wer sie ausführt, nimmt, was der Absender gibt; nichts von dem, was sie auszahlt, kommt beim Absender an.'
	},
	'Cancelling it before it is used': {
		say: 'So wird diese Signatur vor ihrer Verwendung annulliert: über ihre Nonce, nicht durch den Widerruf einer Genehmigung.',
		means: 'Ein Widerruf der Genehmigung lässt die Signatur verwendbar; nur das Verbrauchen ihrer Nonce annulliert sie.'
	},
	'The sign-in account is not the signer': {
		say: 'Die Nachricht meldet ein anderes Konto an als das, das sie signieren soll.',
		means: 'Die Signatur wäre Ihre, über eine Nachricht, die ein anderes Konto nennt.',
		observerMeans: 'Die Signatur wäre die des Absenders, über eine Nachricht, die ein anderes Konto nennt.'
	},
	'A module can act for the Safe alone': {
		say: 'Dies aktiviert ein Modul: Danach kann es alles aus dem Safe übertragen, ohne dass ein Inhaber signiert.',
		means: 'Bis das Modul deaktiviert ist, gilt für dieses Modul der Schwellenwert der Inhaber nicht.'
	},
	"Another account's assets move": {
		say: 'In dieser Simulation fließen Vermögenswerte von einem anderen Konto ab.',
		means: 'Die Wiederholung zeigt Vermögenswerte, die ein anderes Konto als das des Absenders verlassen.'
	},
	'The data reads as a grant, but the address has no code': {
		say: 'Die Daten lesen sich wie eine Genehmigung, aber an der aufgerufenen Adresse liegt kein Code, also wird dort nichts ausgeführt.',
		means: 'Am gelesenen Block genehmigt oder überträgt der Aufruf nichts; später könnte dort noch Code bereitgestellt werden.'
	},
	'Nothing comes back to the offerer': {
		say: 'Diese Order gibt Werte ab und zahlt Ihnen nichts.',
		observer: 'Diese Order gibt Werte ab und zahlt dem Absender nichts.',
		means: 'Wer sie ausführt, nimmt, was Sie geben; jede Zahlung geht an andere.',
		observerMeans: 'Wer sie ausführt, nimmt, was der Absender gibt; jede Zahlung geht an andere.'
	},
	'Payments to others': {
		say: 'Zahlungen aus dieser Order gehen an andere Adressen als Ihre.',
		observer: 'Zahlungen aus dieser Order gehen an andere Adressen als die des Absenders.',
		means: 'Ein Teil dessen, was die Order auszahlt, soll an jemand anderen gehen.'
	},
	'What comes back for each item given': {
		say: 'Diese Order verkauft mehrere Positionen zusammen; was jede einzelne einbringt, gibt sie nicht an.',
		means: 'Angegeben ist nur der Gesamtbetrag, der zurückkommt, keine Aufteilung je Position.'
	},
	'What the items are worth': {
		say: 'Elume weiß nicht, was diese Positionen wert sind.',
		means: 'Hier gibt es keine Preise, nur das, was gegeben wird, und das, was zurückkommt.'
	},
	'Whether the items can move': {
		say: 'Elume hat nicht geprüft, ob diese Positionen gerade übertragen werden können.',
		means:
			'Für die Ausführung braucht es Ihre Genehmigung für Seaport (oder seinen Conduit); diese wurde nicht gelesen.',
		observerMeans:
			'Für die Ausführung braucht es eine Genehmigung des Absenders für Seaport (oder seinen Conduit); diese wurde nicht gelesen.'
	},
	'Whether the tokens can move': {
		say: 'Elume hat nicht geprüft, ob der Token, den Sie verkaufen, für die Abwicklung genehmigt ist.',
		observer:
			'Elume hat nicht geprüft, ob der Token, den der Absender verkauft, für die Abwicklung genehmigt ist.',
		means:
			'Ein Handel bei CoW braucht Ihre Genehmigung für den Vault Relayer von CoW; diese wurde nicht gelesen.',
		observerMeans:
			'Ein Handel bei CoW braucht eine Genehmigung des Absenders für den Vault Relayer von CoW; diese wurde nicht gelesen.'
	},
	'The reactor cannot fill this order as signed': {
		say: 'Der Betrag in der Signatur passt nicht zur Order, daher kann die Order nicht wie signiert ausgeführt werden.',
		means:
			'Der Reactor bildet die Übertragung aus der Order nach und prüft die Signatur; eine Abweichung wird abgelehnt.'
	},
	"UniswapX's order format, but not a reactor Elume lists": {
		say: 'Das liest sich wie eine UniswapX-Order, aber die Adresse, die die Signatur entgegennimmt, gehört nicht zu den Smart Contracts von UniswapX auf der Liste von Elume.',
		means:
			'UniswapX-Orders gehen normalerweise an die veröffentlichten Reactor-Smart-Contracts; diese Adresse steht nicht auf dieser Liste.'
	},
	'What the witness means': {
		say: 'Die an die Signatur angehängte Order wird vom Smart Contract des Gegenübers ausgelegt.',
		means: 'Elume hat nicht ausgelegt, wozu genau sie verpflichtet.'
	},
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer": {
		say: 'Ein Hook in dieser Order sendet Ihre Token an eine andere Adresse als den Relayer von CoW oder erteilt dieser Adresse eine Genehmigung dafür.',
		observer:
			'Ein Hook in dieser Order sendet die Token des Absenders an eine andere Adresse als den Relayer von CoW oder erteilt dieser Adresse eine Genehmigung dafür.',
		means:
			'Hooks laufen automatisch rund um den Tausch; dieser Hook nutzt Ihre Signatur, um anderen die Verwendung Ihrer Token zu überlassen.',
		observerMeans:
			'Hooks laufen automatisch rund um den Tausch; dieser Hook nutzt die Signatur des Absenders, um anderen die Verwendung der Token des Absenders zu überlassen.'
	},

	// Swaps
	'Accepts less than this run returned': {
		observerMeans:
			'Bewegt sich der Kurs oder handelt jemand vorher, kann der Absender deutlich weniger erhalten, als jetzt angezeigt wird.',
		say: (v) =>
			v.min && v.got
				? `Der Mindestbetrag, den dieser Tausch akzeptiert, ist ${v.min}${v.assumed ? ' (falls er in den Einheiten des erhaltenen Tokens angegeben ist)' : ''}; diese Simulation ergab ${v.got}.`
				: 'Der Mindestbetrag, den dieser Tausch akzeptiert, liegt unter dem, was diese Simulation ergab.',
		means:
			'Bewegt sich der Kurs oder handelt jemand vorher, können Sie deutlich weniger erhalten, als jetzt angezeigt wird.'
	},

	// Contracts
	'Upgradeable proxy': {
		say: (v) =>
			v.subject
				? `${v.subject}: Wer den Smart Contract verwaltet, kann seinen Code austauschen.`
				: 'Wer diesen Smart Contract verwaltet, kann seinen Code austauschen.',
		means:
			'Der Proxy speichert die Adresse des Codes, den er ausführt: Sie sehen diesen Code im jetzigen Stand, und wer den Proxy kontrolliert, kann jederzeit eine andere Adresse eintragen und ihn so auf anderen Code verweisen lassen.'
	},
	'Proxy readings disagree': {
		say: (v) =>
			`Zwei Quellen sind sich nicht einig, welchen Code ${itInside(v.subject)} tatsächlich ausführt.`,
		means:
			'Ein Proxy gibt jeden Aufruf an anderen Code weiter; die Quellen nennen unterschiedlichen Code.'
	},
	'Not a recognized proxy': {
		say: (v) =>
			`${it(v.subject)} ruft anderen Code auf, aber nicht nach einem gängigen Proxy-Schema.`,
		means:
			'Es kann ein eigener Proxy sein oder Code, der Bibliotheken nutzt; was ausgeführt wird, steht nicht vollständig fest.'
	},
	'No verified sources': {
		say: (v) => `${it(v.subject)} hat keinen veröffentlichten, überprüfbaren Quellcode.`,
		means: 'Ohne den Quellcode lässt sich nicht nachlesen, was der Smart Contract tut.'
	},
	'Implementation: {}': {
		say: (v) => IMPL[v.args[0]] ?? `Der Code, den dieser Proxy ausführt: ${v.args[0]}.`,
		means:
			'Ein Proxy gibt jeden Aufruf an diesen Code weiter; dieser Code bestimmt also, was der Smart Contract tut.'
	},
	'Partial match': {
		say: (v) =>
			v.subject
				? `${v.subject}: Der veröffentlichte Quellcode stimmt mit dem Code on-chain überein, wenn auch nicht Wort für Wort.`
				: 'Der veröffentlichte Quellcode dieses Smart Contracts stimmt mit seinem Code on-chain überein, wenn auch nicht Wort für Wort.',
		means:
			'Der Code ist derselbe; nur Kommentare, Namen oder die Aufteilung auf Dateien können sich unterscheiden.'
	},
	'Function not in the ABI': {
		say: 'Die aufgerufene Funktion steht nicht in der veröffentlichten Schnittstelle (ABI) dieses Smart Contracts.',
		means:
			'Der Aufruf kann Code erreichen, den Elume nicht identifiziert hat, etwa einen eigenen Proxy oder eine Fallback-Funktion.'
	},
	'Called function, probably {}': {
		say: (v) => `Die aufgerufene Funktion ist wahrscheinlich ${v.args[0]}.`,
		means:
			'Nachgeschlagen wurde sie anhand ihrer Nummer (des Selektors) in einer öffentlichen Datenbank; verschiedene Funktionen können dieselbe Nummer haben.'
	},
	'Arguments, if the function is {}': {
		say: (v) => `Falls die Funktion ${v.args[0]} ist, lesen sich ihre Argumente so.`,
		means:
			'Ohne die eigene Schnittstelle des Smart Contracts werden die Argumente nach der nachgeschlagenen Funktion gelesen.'
	},
	'Not a contract': {
		say: 'Diese Adresse hatte beim Lesen keinen Smart-Contract-Code (dort kann später noch Code bereitgestellt werden).',
		means:
			'An sie gesendete Daten führen jetzt keinen Code aus; was dort später bereitgestellt wird, kann Elume nicht wissen.'
	},
	'Address profile': {
		say: 'Elume hat einen Block-Explorer zu dieser Adresse befragt.',
		means:
			'Etwa wer sie erstellt hat, wann und wie viele Transaktionen sie hat; das sind Angaben des Explorers.'
	},
	'EntryPoint {}': {
		say: (v) => `Das ist die Standardadresse von EntryPoint ${v.args[0]}.`,
		means:
			'Der EntryPoint ist der gemeinsame Einstiegs-Smart-Contract für Smart-Konten; geprüft wurde nur seine Adresse.'
	},
	'Names shown for addresses': {
		say: 'Die Namen auf dieser Seite sind das, was Token und Adressen über sich selbst angeben.',
		means:
			'Ein Smart Contract kann sich beliebig nennen, deshalb steht neben jedem Namen die Adresse.'
	},
	"Rendered with Elume's ERC-20 template": {
		say: 'Das wird als Standard-Token-Aktion angezeigt.',
		means:
			'Für diesen Smart Contract wurde keine Beschreibung gefunden; seine Funktionsnummer ist die einer Token-Funktion, daher wird er so gelesen. Der Smart Contract verhält sich womöglich nicht wie ein Standard-Token.'
	},
	'What the token list and the ERC-20 template say this does': {
		say: 'So lesen eine Token-Liste und die Standard-Vorlage für Token diese Aktion.',
		means:
			'Die Liste nennt den Token, der Standard nennt die Funktion; was wirklich geschieht, bestimmt der eigene Code des Tokens.'
	},
	'What the template says this does': {
		say: 'So liest die Standard-Vorlage für Token diese Aktion.',
		means:
			'Die Vorlage folgt der Funktionsnummer; was wirklich geschieht, bestimmt der Code des Smart Contracts.'
	},
	'What the descriptor says this does': {
		say: 'Das ist die Aktion laut der ERC-7730-Beschreibung für Wallets.',
		means:
			'Diese Angabe stammt von dem, der die Beschreibung verfasst hat, nicht aus dem Code des Smart Contracts.'
	},
	'Descriptor not attested': {
		say: 'Kein Prüfer, dem Sie vertrauen, hat diese Beschreibung attestiert.',
		means: 'Was sie anzeigt, ist daher nur eine Vorschau.'
	},
	'Arguments the descriptor hides on purpose': {
		observerMeans:
			'Diese Argumente sind trotzdem Teil dessen, was der Absender signiert hat; eine Wallet zeigt sie nur nicht an.',
		say: 'Die Beschreibung blendet einige Argumente absichtlich aus.',
		means:
			'Diese Argumente sind trotzdem Teil dessen, was Sie signieren; eine Wallet zeigt sie nur nicht an.'
	},
	'Arguments this rendering does not show': {
		say: 'Einige Argumente sind Teil dessen, was Sie signieren, werden in dieser Darstellung aber nicht angezeigt.',
		observer:
			'Einige Argumente sind Teil dessen, was der Absender signiert, werden in dieser Darstellung aber nicht angezeigt.',
		means:
			'Die Beschreibung zeigt diese Argumente nicht an und kennzeichnet sie auch nicht als ausgeblendet.'
	},
	'The rendering is incomplete': {
		say: 'Die ERC-7730-Beschreibung konnte nicht die ganze Anfrage lesen.',
		means: 'Für einen Teil davon gibt es kein Anzeigeformat.'
	},
	'contract call': {
		say: 'Das ist ein Aufruf eines Smart Contracts.',
		means:
			'Die Transaktion ruft eine Funktion eines Smart Contracts auf; was geschieht, bestimmt dessen Code.'
	},
	'plain transfer, by shape': {
		say: 'Das sieht nach einer einfachen Übertragung aus.',
		means:
			'Die Transaktion enthält keine Aufrufdaten; ist der Empfänger ein Smart Contract, kann dessen Code trotzdem laufen.'
	},
	'Transaction type: not stated': {
		say: 'Die Anfrage nennt keinen Transaktionstyp; das entscheidet die Wallet.',
		means: TX_TYPE
	},
	'Transaction type: set code (EIP-7702)': {
		observerMeans:
			'Eine solche Transaktion kann den Code des Kontos des Absenders auf den Code eines Smart Contracts setzen.',
		say: 'Diese Transaktion ändert den Code eines Kontos (EIP-7702).',
		means:
			'Eine solche Transaktion kann den Code Ihres Kontos auf den Code eines Smart Contracts setzen.'
	},
	'Transaction type: legacy': {
		say: 'Transaktionstyp: Legacy.',
		means: TX_TYPE
	},
	'Transaction type: access list (EIP-2930)': {
		say: 'Transaktionstyp: Zugriffsliste (EIP-2930).',
		means: TX_TYPE
	},
	'Transaction type: dynamic fee (EIP-1559)': {
		say: 'Transaktionstyp: dynamische Gebühr (EIP-1559).',
		means: TX_TYPE
	},
	'Transaction type: blob (EIP-4844)': {
		say: 'Transaktionstyp: Blob (EIP-4844).',
		means: TX_TYPE
	},
	"The account's own call is interpreted by its code": {
		say: 'Was das Smart-Konto ausführt, legt der eigene Code des Kontos aus.',
		means: 'Smart-Konten unterscheiden sich; angezeigt wird es nur, wo es eine Beschreibung gibt.'
	},
	'What the call forwards, by its signature': {
		say: 'Dem Funktionsnamen nach gibt dieser Aufruf andere Aufrufe weiter.',
		means:
			'Das ist aus dem Namen abgelesen; was wirklich läuft, bestimmt der Code des Smart Contracts.'
	},

	// Smart accounts and Safes
	'A failing operation is still included': {
		say: 'Auch wenn diese Operation fehlschlägt, wird sie in einen Block aufgenommen, und ihre Gebühren werden gezahlt.',
		means: 'Ein Fehlschlag macht nur die Wirkungen der Operation rückgängig, nicht die Gebühren.'
	},
	'Refused by the EntryPoint, then run without it': {
		say: 'Der EntryPoint hat diese Operation abgelehnt; im Folgenden wird sie ohne ihn direkt ausgeführt.',
		means:
			'So, wie sie ist, würde sie nicht ausgeführt – es sei denn, der fehlgeschlagene Teil ist etwas, das nur ein Bundler liefert.'
	},
	Validation: {
		say: 'Diese Operation besteht die Prüfung des EntryPoint nicht.',
		means:
			'Eine Operation, die daran scheitert, wird nicht ausgeführt; Elume hat sie näherungsweise ohne die Prüfung ausgeführt.'
	},
	'User operation execution context': {
		say: 'Diese Simulation läuft etwas anders ab als ein echtes Bundle.',
		means:
			'Der Aufrufer entspricht einem echten, aber der Absender der Transaktion und das Gaslimit sind angenähert.'
	},
	'Safe execution context': {
		say: 'Die Simulation hat das als der Safe selbst ausgeführt.',
		means: 'Wie on-chain führt der Safe den Aufruf aus.'
	},
	'Approvals assumed': {
		say: 'Die Simulation nimmt an, dass die anderen Inhaber bestätigt haben.',
		means:
			'Ein Safe braucht die Bestätigung von genügend Inhabern; hier wird das angenommen, nicht anhand echter Signaturen geprüft.'
	},
	'Approvals given as approved hashes': {
		say: 'Die Simulation liefert die Bestätigungen der Inhaber in anderer Form.',
		means:
			'Für den Safe ist das dasselbe; ein Guard, der die Signatur-Bytes prüft, kann einen Unterschied sehen.'
	},
	DELEGATECALL: {
		say: 'Damit läuft anderer Code so, als wäre er Ihr Safe selbst.',
		observer: 'Damit läuft anderer Code so, als wäre er der Safe des Absenders selbst.',
		means: 'Dieser Code erhält volle Kontrolle über den Speicher und die Vermögenswerte des Safe.'
	},
	'DELEGATECALL to {}': {
		say: (v) => `Damit läuft der Code von ${v.args[0]} als Ihr Safe selbst.`,
		observer: (v) => `Damit läuft der Code von ${v.args[0]} als der Safe des Absenders selbst.`,
		means:
			'Ein DELEGATECALL führt den Zielcode innerhalb des Safe aus, mit den eigenen Rechten des Safe.'
	},
	'DELEGATECALL, emulated': {
		say: 'Die Simulation führt den Code des Ziels ersatzweise als der Safe aus, nicht genau so, wie der Safe es täte.',
		means:
			'Von der echten Ausführung abweichen können: der Aufrufer, den dieser Code sieht, der Code des Safe, wie er aus dem Aufruf heraus gelesen wird, sowie die Prüfungen, der Guard und die Gaserstattung des Safe rund um den Aufruf.'
	},
	'A DELEGATECALL that reads as a token call': {
		say: 'Das sieht aus wie eine Token-Übertragung, lässt aber anderen Code so laufen, als wäre er der Safe selbst.',
		means:
			'Der Funktionsname ist nur ein Name; es läuft der Code des Ziels, und er kann über alles verfügen, was der Safe hat.'
	},
	'The Safe would not execute it as signed': {
		say: 'So, wie sie signiert ist, würde der Safe diese Transaktion nicht ausführen.',
		means:
			'Zum Beispiel ist ihre Nonce bereits verbraucht; daher wurde nichts simuliert, und es werden keine Wirkungen angezeigt.'
	},
	"The Safe's implementation changes": {
		say: 'Damit wird der Code ersetzt, den Ihr Safe ausführt.',
		observer: 'Damit wird der Code ersetzt, den der Safe des Absenders ausführt.',
		means: 'Ab dann bestimmt der neue Code alles, was der Safe tut.'
	},
	"What the Safe's call does": {
		say: 'Elume konnte diese Safe-Transaktion nicht auf wenige klare Aktionen zurückführen.',
		means:
			'Der vollständige Bericht in der Ansicht „Ausführlich“ führt auf, was darüber bekannt ist.'
	},
	'Whether the nonce is current': {
		say: 'Elume hat nicht geprüft, ob die Nonce dieser Safe-Transaktion die aktuelle ist.',
		means: 'Ist es eine künftige Nonce, kann die Signatur später noch verwendet werden.'
	},
	'Who owns the Safe': {
		say: 'Elume hat nicht geprüft, ob Sie Inhaber dieses Safe sind oder wie viele Inhaber signieren müssen.',
		observer:
			'Elume hat nicht geprüft, ob der Absender Inhaber dieses Safe ist oder wie viele Inhaber signieren müssen.',
		means: 'Das wurde diesmal nicht von der Chain gelesen.'
	},
	'What the delegatecall does beyond one run': {
		say: 'Was dieser Code in anderen Situationen tut, kann diese Simulation nicht zeigen.',
		means: 'Die Simulation hat ihn einmal ausgeführt, auf dem Zustand eines einzigen Blocks.'
	},
	'Who signs it': {
		say: 'Die Anfrage sagt nicht, wer sie signiert.',
		means:
			'Ob der Unterzeichner die Vermögenswerte besitzt oder die Erlöse erhält, lässt sich hier daher nicht sagen.'
	},
	"The verifying contract (not Permit2's canonical address)": {
		say: 'Der Smart Contract, der diese Signatur prüft, liegt nicht an der kanonischen Adresse von Permit2.',
		means:
			'Er nutzt das Format von Permit2, nennt zur Prüfung aber eine andere Adresse; der Code dieser Adresse bestimmt, was die Signatur bewirken kann.'
	},
	'What is signed': {
		say: 'Elume konnte nicht genau ermitteln, was signiert wird.',
		means:
			'Der Export sagt nicht, welcher Safe auf welcher Chain gemeint ist, und der Hash, den die Inhaber signieren, wird über beides berechnet.'
	},
	'Not compiled locally': {
		say: 'Der Quellcode des Smart Contracts wurde nicht in Ihrem Browser neu kompiliert, um ihn zu prüfen.',
		means:
			'Die eigene Prüfung der Quellcode-Plattform wird hier beim Wort genommen, nicht nachvollzogen.'
	},
	"Called function, per {}'s ABI": {
		say: (v) => `Die aufgerufene Funktion, gelesen mit der Schnittstelle (ABI) von ${v.args[0]}.`,
		means:
			'Die Schnittstelle stammt von dieser Plattform: Das ist deren Angabe, hier nicht nachvollzogen.'
	},
	"Arguments, per {}'s ABI": {
		say: (v) => `Die Argumente, gelesen mit der Schnittstelle (ABI) von ${v.args[0]}.`,
		means: 'Typen und Namen der Argumente stammen von dieser Plattform: Das ist deren Angabe.'
	},
	'Universal Router commands': {
		say: 'Eine Liste von Befehlen des Uniswap-Routers, gelesen mit der veröffentlichten Befehlstabelle von Uniswap.',
		means: 'Ob der Smart Contract sie so ausführt, wie die Tabelle sagt, bestimmt sein Code.'
	},
	'V4 swap actions are listed by name only': {
		say: 'Die V4-Tauschschritte sind nur mit Namen aufgeführt; ihre Parameter werden nicht gelesen.',
		means: 'Wie viel jeder Schritt tauscht und für wen, wird hier nicht gelesen.'
	},
	'Run through the EntryPoint': {
		say: 'Diese Simulation hat die Operation über den EntryPoint ausgeführt, wie es ein Bundler täte.',
		means: 'Daher liefen auch die Prüfungen des EntryPoint (Signatur, Gebühren).'
	},
	'An authorization would be skipped': {
		say: 'Signatur, Nonce oder Chain dieser Delegierung passen nicht: Das Netzwerk überspringt sie, und nichts wird delegiert.',
		means:
			'Das Netzwerk wendet nur Autorisierungen an, bei denen Signatur, Nonce und Chain passen; jede andere wird übersprungen.'
	},
	'An authorization is skipped': {
		say: 'In der Simulation hat das Netzwerk diese Delegierung übersprungen: Das Konto wurde nicht delegiert.',
		means:
			'Eine übersprungene Autorisierung ändert den Code des Kontos nicht; der Rest der Transaktion läuft.'
	},
	'Whether an authorization applies is not determined': {
		say: 'Elume konnte nicht ermitteln, ob diese Delegierung wirksam wird.',
		means:
			'Das hängt von der Signatur, der Nonce des Kontos zum jeweiligen Zeitpunkt und der Chain ab, die hier nicht alle geprüft wurden.'
	},
	'An authorization valid on every chain': {
		say: 'Diese Delegierung gilt auf jeder Chain.',
		means:
			'Die Chain-ID ist 0: Wo immer die Nonce des Kontos passt, delegiert dieselbe Signatur das Konto auf jeder EVM-Chain.'
	},
	'An address fails its checksum': {
		say: 'Eine Adresse in der Anfrage besteht die Prüfsumme aus Groß- und Kleinschreibung nicht.',
		means:
			'Ein Tippfehler oder eine Änderung von Hand kann das verursachen; die Adresse wird so gelesen, wie sie geschrieben ist, aber ob es die gemeinte ist, ist unbekannt.'
	},
	'The account does not answer as a Safe': {
		say: 'Dieses Konto antwortet nicht wie ein Safe.',
		means:
			'Eine dafür signierte Safe-Transaktion wird nur ausgeführt, wenn es ein Safe ist (oder wie einer funktioniert); die Wirkungen hier werden so nachgebildet, als wäre es einer.'
	},
	'No approval answered': {
		say: 'Elume konnte nicht lesen, ob diese Positionen für den Ausführenden genehmigt sind.',
		means:
			'Der Smart Contract hat die Abfrage zur Genehmigung nicht beantwortet, daher ist unbekannt, ob die Positionen übertragen werden können.'
	},
	'No code at a listed address': {
		say: 'Diese Adresse steht auf der Liste von Elume, aber auf dieser Chain gibt es dort keinen Code.',
		means: 'Hier ist es nicht der gelistete Smart Contract, daher bekommt die Adresse keinen Namen.'
	},
	'Read at the latest block, not the position asked for': {
		say: 'Dieser Smart Contract wurde im neuesten Block gelesen, nicht an der angefragten Position.',
		means:
			'Der angefragte Block ließ sich nicht lesen, daher können Code und Zustand von dem abweichen, was die Simulation verwendet hat.'
	},
	'The message mentions what a transaction would': {
		say: 'Der Text der Nachricht erwähnt Dinge, die nur eine Transaktion tut (eine Übertragung, eine Genehmigung).',
		means:
			'Das Signieren einer Nachricht bewegt für sich genommen nichts; was derjenige, der die Signatur hält, damit macht, ist unbekannt.'
	},
	'The order cannot be filled yet': {
		say: 'Was die Order abgibt, ist für Seaport (oder seinen Conduit) nicht genehmigt, daher kann die Order noch nicht ausgeführt werden.',
		means:
			'Solange Sie das nicht genehmigen, können die Positionen nicht übertragen werden; beim jetzigen Stand kann die Order also nicht ausgeführt werden.',
		observerMeans:
			'Solange der Absender das nicht genehmigt, können die Positionen nicht übertragen werden; beim jetzigen Stand kann die Order also nicht ausgeführt werden.'
	},
	'What accepts this signature': {
		say: 'Elume kann nicht feststellen, was diese Signatur akzeptiert.',
		means:
			'Eine Nachrichtensignatur wird von dem Code oder Dienst geprüft, an den sie übergeben wird; die Anfrage sagt nicht, welcher das ist.'
	},
	'Where this signature is used': {
		say: 'Elume kann nicht feststellen, wo diese Signatur verwendet wird.',
		means:
			'Sofern ihr Text es nicht sagt, ist eine Nachrichtensignatur an keine Website, keinen Smart Contract und keine Chain gebunden.'
	},
	'The offerer does not own an offered item': {
		say: 'Der Unterzeichner besitzt eine der Positionen nicht, die diese Order abgibt.',
		means:
			'Solange das so ist, kann diese Position nicht übertragen werden; beim jetzigen Stand kann die Order also nicht ausgeführt werden.'
	},
	ABI: {
		say: 'Für diesen Smart Contract wurde keine Schnittstelle (ABI) gefunden, daher lässt sich der Aufruf nicht im Einzelnen lesen.',
		means:
			'Ein ABI führt die Funktionen und Argumente eines Smart Contracts auf; ohne ABI bleibt nur die Funktionsnummer als Anhaltspunkt.'
	},
	// Simulation
	'Fees, nonce and block': {
		say: 'Die Simulation berechnet keine Gebühren und prüft die Nonce nicht.',
		means:
			'Eine echte Transaktion zahlt außerdem Gas; die Zeit des Blocks und Ähnliches stammen aus dem Block, an dem der Zustand gelesen wurde.'
	},
	'What a simulation cannot promise': {
		observerMeans:
			'Kontostände, Kurse, Genehmigungen und Transaktionen, die vor dieser liegen, können es verändern.',
		say: 'Die Chain kann sich ändern, bevor das in einen Block aufgenommen wird; das Ergebnis kann daher abweichen.',
		means:
			'Kontostände, Kurse, Genehmigungen und Transaktionen, die vor Ihrer liegen, können es verändern.'
	},
	"Events are the tokens' own account": {
		say: 'Die angezeigten Token-Übertragungen sind das, was die Token-Smart-Contracts melden.',
		means:
			'Ein Smart Contract kann alles Mögliche melden; ETH-Änderungen stammen aus der Simulation selbst.'
	},
	'Other events': {
		say: 'Die Transaktion hinterlässt außerdem Einträge, die keine Standard-Token-Events sind.',
		means: 'Was diese Einträge melden könnten, wird hier nicht angezeigt.'
	},
	'Assets leave your account and nothing comes back': {
		say: 'Vermögenswerte verlassen Ihr Konto, und nichts kommt zurück.',
		observer: 'Vermögenswerte verlassen das Konto des Absenders, und nichts kommt zurück.',
		means: OUTFLOW
	},
	"Assets leave the sender's account and nothing comes back": {
		say: 'Vermögenswerte verlassen das Konto des Absenders, und nichts kommt zurück.',
		means: OUTFLOW
	},
	'Assets leave the Safe and nothing comes back': {
		say: 'Vermögenswerte verlassen den Safe, und nichts kommt zurück.',
		means: OUTFLOW
	},
	'The simulation is incomplete': {
		say: 'Die Simulation wurde nicht abgeschlossen, daher wird kein Ergebnis angezeigt.',
		means: 'Elume zeigt lieber nichts als ein halbes Ergebnis.'
	},
	'The chain could not be read': {
		say: 'Elume konnte nicht von der Chain lesen, was es brauchte.',
		means: 'Daher wird keine Teilantwort angezeigt.'
	},
	'Whether assets move: the simulation did not run': {
		say: 'Es lief keine Simulation, daher ist unbekannt, ob Vermögenswerte bewegt werden.',
		means: 'Die Anfrage nennt kein Netzwerk, und es wurde keines gewählt.'
	},
	'What the request moves when it runs': {
		say: 'Das ist, was die Daten der Anfrage nennen, nicht, was ihre Ausführung zeigt.',
		means: 'Die Simulation zeigt es nicht, daher werden nur die Daten der Anfrage gelesen.'
	},
	'Sends tokens': {
		say: 'Damit werden Token an eine andere Adresse gesendet.',
		means: 'Erkannt wurde das an der Funktionsnummer als Standard-Token-Übertragung.'
	},
	'Which tokens these are': {
		say: 'Elume hat Namen und Dezimalstellen dieser Token nicht gelesen.',
		means: 'Die Beträge sind daher Rohwerte in der kleinsten Einheit.'
	}
};
