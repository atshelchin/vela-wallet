/**
 * German: nothing attaches to a value. No genitive s or ending (“Permit2s”, “{x}s”), no
 * compound glued to it (“{x}-Genehmigung”, “{x}-Vertrag”), and no article or contraction directly
 * before it (“des {x}”, “vom {x}”, “zum {x}”, “im {x}”, “der {x}”): the article would guess the
 * value's gender and case. A German head noun carries both instead (“des Tokens {x}”, “an die
 * Adresse {x}”, “im Netzwerk {x}”, “dem Smart Contract {x}”), or the value stands where German
 * needs no article (after a preposition alone, a verb, a colon). Before a count, put “alle” or an
 * adjective between the article and the number (“alle {n} Aufrufe”, “die vorherigen {n}
 * Transaktionen”), so a plural article never stands glued to a slot either.
 *
 * The verdicts are statements that a request, an address or a contract is safe, harmless,
 * trustworthy, legitimate, dangerous or a scam, reassurance, promises, and advice to sign or not
 * (docs/locales/style/de.md §6–§7). “Sicher” means both “safe” and “sure”: the whole family is
 * out of Elume's voice, in either sense. A third party's flag shown as that party's words
 * (“GoPlus meldet: mit Phishing in Verbindung gebracht”) is that party's claim, as in English;
 * saying that something *is* phishing, malicious or fraudulent is a verdict. Elume's own denials
 * (“das bedeutet nicht, dass …”, “Elume sagt Ihnen nie, ob Sie signieren sollen”, “kein Urteil
 * darüber, ob …”) are taken out first.
 */
import type { LocaleRules } from './types.ts';

/** Not inside a longer word (JS `\b` is ASCII-only). */
const W = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';

export const RULES_DE: LocaleRules = {
	// A letter (with or without an apostrophe: “{x}s”, “{x}’s”) or a hyphen and a letter (“{x}-Token”).
	suffixAfterSlot: /^(?:['’]?\p{L}|-\p{L})/u,
	// An article or a contraction of one, as the whole last word before the slot.
	prefixBeforeSlot:
		/(?<![\p{L}\p{N}])(?:[Dd](?:er|ie|as|es|em|en)|[Ee]in(?:e|en|em|er|es)?|[Kk]ein(?:e|en|em|er|es)?|[Vv]om|[Zz]um|[Zz]ur|[Ii]m|[Aa]m|[Bb]eim|[Ii]ns|[Aa]ns|[Aa]ufs|[Dd]ies(?:e|er|es|em|en))\s$/u,
	verdicts: [
		// “safe” / “sure” (one word in German), “harmless”, “trustworthy”, “legitimate”, “dangerous”, “risky”.
		new RegExp(
			`${W}(?:[Uu]n)?[Ss]icher(?:e|er|es|em|en|heit\\p{L}*|lich)?${E}|${W}(?:[Aa]bgesichert|[Gg]esichert)\\p{L}*${E}|${W}(?:[Uu]nbedenklich|[Hh]armlos|[Vv]ertrauenswürdig|[Ss]eriös|[Ll]egitim|[Gg]efährlich|[Rr]iskant|[Rr]isikoreich|[Bb]etrügerisch|[Bb]ösartig)\\p{L}*${E}`,
			'u'
		),
		// A scam, a fraud, a fraudster (never Elume's own word).
		new RegExp(
			`${W}(?:[Bb]etrug\\p{L}*|[Bb]etrüger\\p{L}*|[Ss]cam(?![Ss]niffer|-database)\\p{L}*|[Aa]bzocke\\p{L}*)${E}`,
			'u'
		),
		// Saying that something is phishing, malicious or harmful.
		new RegExp(
			`${W}(?:ist|sind|war|waren|wäre|wären|scheint|scheinen|wirkt|wirken)(?: (?:eindeutig|offenbar|wahrscheinlich|vermutlich|klar|ein|eine))? (?:Phishing|schädlich\\p{L}*|eine Falle)${E}`,
			'u'
		),
		// Advice: sign / do not sign, we recommend, we advise.
		new RegExp(
			`${W}(?:(?:Sie )?können (?:Sie )?(?:bedenkenlos |gefahrlos |beruhigt |ruhig |ohne Weiteres )?(?:signieren|unterschreiben)|[Ss]ignieren Sie (?:nicht|bedenkenlos|ruhig)|[Uu]nterschreiben Sie (?:nicht|bedenkenlos|ruhig)|[Nn]icht (?:signieren|unterschreiben)|[Ss]ollten (?:Sie )?(?:nicht )?(?:signieren|unterschreiben)|[Ww]ir empfehlen|[Ee]mpfehl(?:en|ung|ungen|enswert)|[Ee]mpfohlen|[Ww]ir raten|[Rr]aten (?:wir )?Ihnen|[Aa]nlageberatung)${E}`,
			'u'
		),
		// Reassurance and promises.
		new RegExp(
			`${W}(?:[Kk]eine Sorge(?:n)?|[Kk]ein Problem|[Uu]nbesorgt|[Bb]edenkenlos|[Gg]efahrlos|[Aa]lles in Ordnung|[Gg]arantie\\p{L}*|[Gg]arantiert\\p{L}*|[Gg]arantieren|[Rr]isikofrei\\p{L}*|[Oo]hne (?:jedes )?Risiko|[Kk]ein(?: jegliches)? Risiko|[Vv]ertrauen Sie|[Gg]eschützt)${E}`,
			'u'
		)
	],
	disclaimers: [
		// “das bedeutet / heißt / besagt / zeigt nicht, dass …”.
		/(?<![\p{L}\p{N}])(?:bedeutet|bedeuten|heißt|besagt|zeigt|beweist|belegt|garantiert)(?: aber| jedoch| also| allein)? nicht,? (?:dass|ob)[^.!?;]*/giu,
		// “Elume sagt Ihnen nie, ob …”, “entscheidet nicht, ob …”.
		/(?<![\p{L}\p{N}])(?:sagt|sagen|entscheidet|beurteilt|bewertet|urteilt)(?: Ihnen)? (?:nie|niemals|nicht),? ob[^.!?;]*/giu,
		// “kein Urteil / keine Aussage / keine Prüfung darüber, ob …”, “keine Sicherheitsprüfung”.
		/(?<![\p{L}\p{N}])kein(?:e|en)? (?:Urteil|Aussage|Bewertung|Sicherheitsprüfung|Sicherheitsurteil|Garantie|Empfehlung)[^.!?;]*/giu,
		// “weder sicher noch gefährlich”.
		/(?<![\p{L}\p{N}])weder (?:sicher|unbedenklich|gefährlich)[^.!?;]*/giu
	]
};
