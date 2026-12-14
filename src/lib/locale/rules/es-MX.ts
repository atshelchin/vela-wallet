/**
 * Spanish (Mexico): nothing attaches to a value (“{x}s”, “{x}'s”), and no singular article,
 * contraction, demonstrative or “su” comes directly before one (“del {x}”, “al {x}”, “el {x}”,
 * “la {x}”, “un {x}”, “este {x}”, “su {x}”): the article would guess the value's gender, and “su”
 * leaves open whose it is. A head noun carries the article instead (“del token {x}”, “al contrato
 * {x}”, “a la dirección {x}”, “en la red {x}”), or the value sits where Spanish needs none (after
 * “que”, a verb, “para”, “con”, “sin”, “sobre”, “en”, a colon). Plural articles are not flagged:
 * before a slot they belong to a count (“las {n} llamadas”).
 *
 * The verdicts are statements that the request is safe, trustworthy, legitimate, dangerous or a
 * scam, promises, reassurance, and advice to sign or not (docs/locales/style/es-MX.md §6–§7).
 * “Seguro” means both “sure” and “safe” (and “un seguro” is insurance): the whole family is out of
 * Elume's voice, “asegúrate” too. A third party's flag shown as its words (“GoPlus informa:
 * involucrada en phishing”, “creó 2 contratos maliciosos”) is that party's claim, as in English;
 * saying that something *is* phishing, malicious or a drainer is a verdict. Elume's own denials
 * (“esto no significa que la solicitud sea…”, “Elume no te dice si debes firmar”) are taken out
 * first.
 */
import type { LocaleRules } from './types.ts';

/** Not inside a longer word (JS `\b` is ASCII-only). */
const W = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';

export const RULES_ES_MX: LocaleRules = {
	suffixAfterSlot: /^['’]?\p{L}/u,
	// A singular article, a contraction, a demonstrative or “su”, as the whole last word before
	// the slot.
	prefixBeforeSlot:
		/(?<![\p{L}\p{N}])(?:[Ee]l|[Ll][ao]|[Dd]el|[Aa]l|[Uu]n[ao]?|[Ee]st[eao]|[Ee]s[eao]|[Aa]quel(?:la|lo)?|[Ss]u|[Dd]ich[oa]|[Mm]ism[oa])\s$/u,
	verdicts: [
		// "safe" / "sure" (one word), "trustworthy", "legitimate", "harmless", "dangerous", "risky".
		new RegExp(
			`${W}(?:[Ss]egur[oa]s?|[Ii]nsegur[oa]s?|[Ss]eguramente|[Cc]on seguridad|[Ee]n (?:un lugar )?seguro|[Aa]segur\\p{L}*|[Aa]segúr\\p{L}*|[Cc]onfiables?|[Dd]e confianza|[Ll]egítim[oa]s?|[Ii]nofensiv[oa]s?|[Pp]eligros[oa]s?|[Rr]iesgos[oa]s?|[Aa]rriesgad[oa]s?|[Ff]raudulent[oa]s?|[Ss]ospechos[oa]s?)${E}`,
			'u'
		),
		// A scam, a fraud, a trap (never Elume's own word).
		new RegExp(
			`${W}(?:[Ee]stafas?|[Ee]stafador\\p{L}*|[Ee]stafar|[Ff]raudes?|[Tt]imos?|[Ee]ngaños?|[Tt]rampas?)${E}`,
			'u'
		),
		// Saying that something is phishing, malicious or a drainer.
		new RegExp(
			`${W}(?:es|son|parece|parecen|sería|serían|fue|fueron|resulta|resultan)(?: (?:un|una|de|claramente|probablemente|posiblemente))? (?:phishing|malicios[oa]s?|un drainer|drainer|robo)${E}`,
			'u'
		),
		// Advice: sign / do not sign, we recommend, it is better to sign.
		new RegExp(
			`${W}(?:[Pp]uedes firmar(?: (?:tranquil\\p{L}*|sin miedo|sin problema\\p{L}*|con confianza))?|[Nn]o firmes|[Ff]irma (?:tranquil\\p{L}*|sin miedo|con confianza)|[Rr]ecomendamos|[Tt]e recomendamos|[Ss]e recomienda|[Tt]e aconsejamos|[Aa]consejamos|[Tt]e sugerimos|[Ss]ugerimos|[Vv]ale la pena firmar|[Ee]s mejor (?:no )?firmar|[Mm]ejor no firmes|[Dd]ebes firmar|[Nn]o debes firmar|[Dd]eberías (?:no )?firmar|[Nn]o deberías firmar)${E}`,
			'u'
		),
		// Reassurance and promises.
		new RegExp(
			`${W}(?:[Nn]o te preocupes|[Nn]o hay (?:de qué|nada de qué) preocuparse|[Nn]ada (?:de qué|que) preocupar\\p{L}*|[Tt]ranquil[oa]s?|[Nn]o hay problema|[Tt]odo (?:está )?bien|[Tt]odo en orden|[Pp]uedes confiar|[Ss]in riesgos?|[Rr]iesgo cero|[Nn]ingún riesgo|[Ll]ibre de riesgos?|[Gg]arantizad[oa]s?|[Gg]arantía|[Gg]arantizamos|[Tt]e protege\\p{L}*|[Pp]rotegid[oa]s?)${E}`,
			'u'
		)
	],
	disclaimers: [
		// "esto no significa / no quiere decir / no indica que …", "no es una conclusión de que …".
		/(?<![\p{L}\p{N}])no (?:significa|quiere decir|indica|prueba|demuestra|muestra|garantiza|afirma|implica)[^.!?;]*/giu,
		/(?<![\p{L}\p{N}])no (?:es|son|constituye|constituyen) (?:una? )?(?:conclusión|constatación|recomendación|verificación|evaluación|análisis|auditoría|dictamen|garantía|veredicto|opinión)[^.!?;]*/giu,
		// "Elume no te dice si debes firmar", "no dice si es …", "no juzga si …".
		/(?<![\p{L}\p{N}])no (?:te )?(?:dice|decimos|juzga|juzgamos|evalúa|evaluamos|decide|decidimos|califica) si[^.!?;]*/giu,
		// "ni … ni peligrosa".
		/(?<![\p{L}\p{N}])ni (?:segur|insegur|peligros|confiable|legítim)[^.!?;]*/giu
	]
};
