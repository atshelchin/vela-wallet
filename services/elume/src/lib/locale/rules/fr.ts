/**
 * French: nothing attaches to a value (“{x}s”, “{x}'s”, “{n}e”), and nothing that depends on how
 * a value is pronounced or on its gender comes directly before one: an elided article or particle
 * (“l'{x}”, “d'{x}”, “qu'{x}”, “jusqu'{x}”), a definite or indefinite article, a contraction
 * (“du {x}”, “au {x}”), a demonstrative or a possessive that agrees (“ce/cet/cette {x}”,
 * “son/sa {x}”), or “que” (which elides before a vowel). A noun of French carries the grammar
 * instead (“le contrat {x}”, “du jeton {x}”, “à l'adresse {x}”, “sur le réseau {x}”), or the value
 * sits where French needs no article (after “à”, “par”, “pour”, “avec”, “sur”, a verb, a colon).
 * A date is not held to this (it always reads “le 22 nov. 2026…”: “jusqu'au {time}”, “avant le
 * {time}”): the lint exempts the slots that hold a moment, for every locale (`TIME_SLOTS`).
 *
 * The verdicts are statements that the request is safe, trustworthy, legitimate, dangerous or a
 * scam, promises, reassurance, and advice to sign or not (docs/locales/style/fr.md §6–§7).
 * “Sûr” means both “sure” and “safe”: the whole family (sûr, sûrement, sûreté, sécurisé, en
 * sécurité, sans danger, sans risque) is out of Elume's voice. A third party's flag shown as its
 * words (“GoPlus signale: impliqué dans de l'hameçonnage”, “a créé 2 contrats malveillants”,
 * a list of addresses reported for fraud) is that party's claim, as in English; saying that
 * something *is* phishing, malicious or fraudulent is a verdict, and the slang labels (arnaque,
 * escroquerie) are never Elume's words. Elume's own denials (“cela ne signifie pas que la demande
 * soit sans danger”, “Elume ne vous dit jamais s'il faut signer”) are taken out first.
 */
import type { LocaleRules } from './types.ts';

/** Not inside a longer word (JS `\b` is ASCII-only). */
const W = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';

export const RULES_FR: LocaleRules = {
	suffixAfterSlot: /^['’]?\p{L}/u,
	// The whole last word before the slot: an elided form, an article, a contraction, an agreeing
	// determiner, or “que”. Plural articles (“les {n} appels”, “des {n} réseaux”) belong to a count
	// and agree with the noun after it; “votre”, “notre” and “leur” do not agree in gender.
	prefixBeforeSlot:
		/(?:(?<![\p{L}\p{N}])[CcDdJjLlMmNnSsTt]|[Qq]u)['’]$|(?<![\p{L}\p{N}])(?:[Ll][ea]|[Dd]u|[Uu]ne?|[Cc]e|[Cc]ett?e?|[Ss][oa]n?|[Mm][oa]n?|[Tt][oa]n?|[Qq]ue|[Aa]u)\s$/u,
	verdicts: [
		// "safe" and "sure" (one family), "secure", "without danger/risk".
		new RegExp(
			`${W}(?:[Ss]ûr(?:e|s|es|ement|eté)?|[Ss]écuris\\p{L}*|[Ee]n (?:toute )?sécurité|[Ss]ans (?:aucun )?(?:danger|risques?|crainte)|[Aa]ucun risque|[Zz]éro risque|[Rr]isque nul)${E}`,
			'u'
		),
		// "trustworthy", "reliable", "legitimate", "harmless", "dangerous", "risky", "fraudulent" (as Elume's words).
		new RegExp(
			`${W}(?:[Ff]iables?|[Dd]e confiance|[Ll]égitimes?|[Ii]noffensi(?:f|ve|fs|ves)|[Dd]angereu(?:x|se|ses)|[Rr]isqu(?:é|ée|és|ées))${E}`,
			'u'
		),
		// A scam, a crook (slang labels: never Elume's own word).
		new RegExp(
			`${W}(?:[Aa]rnaque\\p{L}*|[Ee]scroc\\p{L}*|[Ee]scroquer\\p{L}*|[Ff]ishing)${E}`,
			'u'
		),
		// Saying that something is phishing, malicious, fraudulent, a trap or a drainer.
		new RegExp(
			`${W}(?:est|sont|semble|semblent|serait|seraient|paraît|c['’]est)(?: (?:un|une|de l['’]|du|de|clairement|probablement|manifestement))? ?(?:hameçonnage|phishing|malveillante?s?|frauduleu(?:x|se|ses)|une fraude|un piège|piégée?s?|drainer)${E}`,
			'u'
		),
		// Advice: sign / do not sign, we recommend, it is better to.
		new RegExp(
			`${W}(?:[Vv]ous pouvez (?:donc |sans crainte |tranquillement )?(?:la |le )?signer|[Nn]e (?:la |le )?signez pas|[Ss]ignez(?:-la|-le)? (?:sans crainte|tranquillement|en toute confiance|sans hésiter)|[Nn]ous (?:vous )?(?:recommandons|conseillons|déconseillons|suggérons)|[Ii]l est (?:recommandé|conseillé|préférable|déconseillé)|[Ii]l vaut mieux|[Mm]ieux vaut|[Vv]ous devriez (?:ne pas )?(?:la |le )?signer|[Vv]ous ne devriez pas (?:la |le )?signer|[Àà] éviter|[Rr]ecommandée?s?|[Cc]onseillée?s?|[Dd]éconseillée?s?)${E}`,
			'u'
		),
		// Reassurance and promises.
		new RegExp(
			`${W}(?:[Pp]as d['’]inquiétude|[Aa]ucune inquiétude|[Nn]e vous inquiétez pas|[Rr]ien à craindre|[Aa]ucun problème|[Tt]out va bien|[Tt]out est en ordre|[Gg]aranti(?:e|s|es|r|t|ssons)?|[Gg]arantissons|[Pp]rotégée?s?|[Vv]ous pouvez (?:lui )?faire confiance)${E}`,
			'u'
		)
	],
	disclaimers: [
		// "cela ne signifie pas / ne veut pas dire / ne prouve pas que …", "Elume ne dit pas si …".
		/(?<![\p{L}\p{N}])(?:ne|n['’]) ?(?:signifie|veut dire|prouve|indique|montre|garantit|affirme|dit|dira|juge|décide|établit|certifie|atteste)(?: (?:pas|jamais|rien))[^.!?;]*/giu,
		// "ce n'est pas un verdict / un avis / un conseil / une garantie / un audit de sécurité".
		/(?<![\p{L}\p{N}])(?:n['’]est|ne (?:sont|constitue|constituent|vaut|valent)) (?:pas|jamais|ni) (?:un |une |des |de )?(?:verdict|jugement|avis|conseil|garantie|constat|audit|recommandation|évaluation|preuve|promesse)[^.!?;]*/giu,
		// "ni sûr ni dangereux", "sans dire si …".
		/(?<![\p{L}\p{N}])(?:ni (?:sûr|sans danger|dangereu|fiable|légitime)|sans (?:dire|juger|décider) si)[^.!?;]*/giu
	]
};
