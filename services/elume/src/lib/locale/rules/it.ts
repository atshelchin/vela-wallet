/**
 * Italian: nothing attaches to a value (“{x}s”, “{x}'s”), and nothing that depends on how a value
 * is pronounced or on its gender comes directly before one: an elided article or preposition
 * (“l'{x}”, “dell'{x}”, “all'{x}”, “un'{x}”), a singular article (“il / lo / la / un / uno / una
 * {x}”), an articulated preposition (“del {x}”, “al {x}”, “nel {x}”, “sul {x}”, “dal {x}”…), a
 * masculine plural article (“i {x}” / “gli {x}”: “i 5 token” but “gli 8 token”), an agreeing
 * demonstrative or possessive (“questo {x}”, “tuo {x}”, “sua {x}”), an apocopated word (“nessun
 * {x}”), or a euphonic “ad” / “ed”. A noun of Italian carries the grammar instead (“il contratto
 * {x}”, “del token {x}”, “all'indirizzo {x}”, “sulla rete {x}”, “il giorno {date}”), or the value
 * sits where Italian needs no article (after a verb, “a”, “di”, “da”, “per”, “con”, “su”, “tra”,
 * “secondo”, “presso”, a colon). The feminine plural (“le {n} chiamate”, “delle {n} reti”) does not
 * change with the next sound and belongs to a count: it is allowed, as is “i tuoi {token}”.
 *
 * The verdicts are statements that the request is safe, trustworthy, legitimate, dangerous or a
 * scam, promises, reassurance, and advice to sign or not (docs/locales/style/it.md §6–§7).
 * “Sicuro” means both “sure” and “safe”: the whole family (sicuro, sicuramente, sicurezza, in
 * sicurezza, al sicuro) is out of Elume's voice, with “senza rischi”, “nessun problema”,
 * “tranquillo” and “garantito”. A third party's flag shown as its words (“GoPlus segnala:
 * coinvolto in phishing”, “ha creato 2 contratti malevoli”) is that party's claim, as in English;
 * saying that something *is* phishing, malicious or a scam is a verdict, and the slang labels
 * (truffa, frode, fregatura) are never Elume's words. Gambling words (scommessa, puntare, azzardo,
 * jackpot) are never used near money (Decreto Dignità). Elume's own denials (“questo non
 * significa che la richiesta sia…”, “Elume non ti dice se firmare”) are taken out first.
 */
import type { LocaleRules } from './types.ts';

/** Not inside a longer word (JS `\b` is ASCII-only). */
const W = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';

export const RULES_IT: LocaleRules = {
	suffixAfterSlot: /^['’]?\p{L}/u,
	// The whole last word before the slot: an elided form, a singular or masculine plural article,
	// an articulated preposition (singular or masculine plural), an agreeing determiner or
	// possessive, an apocopated word, or a euphonic “ad” / “ed” / “od”.
	prefixBeforeSlot:
		/(?:(?<![\p{L}\p{N}])(?:[Ll]|[Dd]ell|[Aa]ll|[Dd]all|[Nn]ell|[Ss]ull|[Cc]oll|[Uu]n|[Qq]uest|[Qq]uell|[Nn]essun|[Aa]lcun|[Cc]iascun|[Bb]ell|[Dd])['’])$|(?<![\p{L}\p{N}])(?:[Ii]l|[Ll][oa]|[Ii]|[Gg]li|[Uu]n[oa]?|[DdNn]e(?:l|ll[oa]|i|gli)|[Aa](?:l|ll[oa]|i|gli)|[Dd]a(?:l|ll[oa]|i|gli)|[Ss]u(?:l|ll[oa]|i|gli)|[Cc]o(?:l|i)|[Qq]uest[oa]|[Qq]uel(?:l[oa]|li|i)?|[Qq]uegli|[TtSs]u[oa]|[Mm]i[oa]|[Nn]ostr[oa]|[Vv]ostr[oa]|[Nn]essun[oa]?|[Aa]lcun[oa]?|[Cc]iascun[oa]?|[Oo]gnun[oa]|[Bb]el|[Aa]d|[Ee]d|[Oo]d)\s$/u,
	verdicts: [
		// "safe" and "sure" (one family), "security", "in safety", "without risk".
		new RegExp(
			`${W}(?:[Ss]icur(?:o|a|i|e|amente|ezza|ezze)|[Ii]nsicur\\p{L}*|[Ii]n (?:tutta )?sicurezza|[Aa]l sicuro|[Ss]enza (?:alcun )?(?:rischi|rischio|pericolo|pericoli|problemi|timore|preoccupazioni)|[Nn]essun (?:rischio|pericolo|problema)|[Rr]ischio (?:zero|nullo))${E}`,
			'u'
		),
		// "trustworthy", "reliable", "legitimate", "harmless", "dangerous", "risky", "fraudulent" (as Elume's words).
		new RegExp(
			`${W}(?:[Aa]ffidabil(?:e|i|ità)|[Dd]i fiducia|[Ll]egittim[oaie]|[Ii]nnocu[oaie]|[Pp]ericolos[oaie]|[Rr]ischios[oaie]|[Ff]raudolent[oaie])${E}`,
			'u'
		),
		// A scam, a fraud, a crook (slang labels: never Elume's own word).
		new RegExp(
			`${W}(?:[Tt]ruff(?:a|e|are|atore|atori|aldin\\p{L}*)|[Ff]rod(?:e|i)|[Ff]regatur\\p{L}*|[Ii]mbrogli\\p{L}*|[Rr]aggir\\p{L}*)${E}`,
			'u'
		),
		// Saying that something is phishing, malicious, a trap or a drainer.
		new RegExp(
			`${W}(?:è|sono|sembra|sembrano|sarebbe|sarebbero|pare|paiono)(?: (?:un|una|di|del|chiaramente|probabilmente|evidentemente))? (?:phishing|malevol[oaie]|dannos[oaie]|una trappola|trappola|un drainer|drainer)${E}`,
			'u'
		),
		// Advice: sign / do not sign, we recommend, it is better to.
		new RegExp(
			`${W}(?:[Pp]uoi (?:anche |pure |tranquillamente )?firmar(?:e|la|lo)|[Nn]on firmar(?:e|la|lo)|[Ff]irma(?:la|lo)? (?:pure|tranquillamente|senza paura|senza timore)|[Ff]irma in sicurezza|(?:[Tt]i |[Vv]i )?[Cc]onsigliamo|(?:[Tt]i |[Vv]i )?[Ss]consigliamo|(?:[Tt]i |[Vv]i )?[Rr]accomandiamo|[Ss]i consiglia|[Ss]i sconsiglia|[Ss]i raccomanda|[Èè] (?:meglio|consigliabile|preferibile|sconsigliato) (?:non )?firmar\\p{L}*|[Cc]onviene (?:non )?firmar\\p{L}*|[Dd]ovresti (?:non )?firmar\\p{L}*|[Nn]on dovresti firmar\\p{L}*|[Dd]a evitare|[Cc]onsigliat[oaie]|[Ss]consigliat[oaie]|[Rr]accomandat[oaie])${E}`,
			'u'
		),
		// Reassurance and promises.
		new RegExp(
			`${W}(?:[Tt]ranquill(?:o|a|i|e|amente)|[Nn]on (?:ti |vi )?preoccupar\\p{L}*|[Nn]iente (?:di cui|da) (?:preoccupar\\p{L}*|temere)|[Tt]utto (?:a posto|ok|bene|in regola)|[Vv]a tutto bene|[Pp]uoi fidarti|[Gg]arantit[oaie]|[Gg]aranzi(?:a|e)|[Gg]arantiamo|[Gg]arantisce|[Pp]rotett[oaie]|[Tt]i protegg\\p{L}*)${E}`,
			'u'
		),
		// Gambling words near money (Decreto Dignità, D.L. 87/2018): never Elume's.
		new RegExp(
			`${W}(?:[Ss]commess\\p{L}*|[Ss]commett\\p{L}*|[Pp]untat[ae]|[Aa]zzardo|[Jj]ackpot)${E}`,
			'u'
		)
	],
	disclaimers: [
		// "questo non significa / non vuol dire / non prova / non indica che …", "Elume non dice se …".
		/(?<![\p{L}\p{N}])non (?:significa|significano|vuol dire|vogliono dire|prova|provano|indica|indicano|mostra|mostrano|garantisce|garantiscono|afferma|dice|dicono|dirà|giudica|decide|stabilisce|certifica|attesta|implica|ti dice|ti dirà)[^.!?;]*/giu,
		// "non è una conclusione / un giudizio / una raccomandazione / una garanzia / un audit …".
		/(?<![\p{L}\p{N}])non (?:è|sono|costituisce|costituiscono|equivale|equivalgono)(?: mai)? (?:una? |un['’])?(?:conclusione|giudizio|verdetto|parere|consiglio|raccomandazione|garanzia|valutazione|prova|promessa|audit|certificazione|conferma|attestazione)[^.!?;]*/giu,
		// "né … né …", "senza dire se …", "nessun giudizio su …".
		/(?<![\p{L}\p{N}])(?:né (?:sicur|pericolos|affidabil|legittim)|senza (?:dire|giudicare|stabilire|decidere) se|nessun (?:giudizio|verdetto|parere))[^.!?;]*/giu
	]
};
