/**
 * Portuguese (Brazil): nothing attaches to a value (“{x}s”, “{x}'s”), and no article or
 * contraction comes directly before one (“do {x}”, “da {x}”, “no {x}”, “ao {x}”, “pelo {x}”,
 * “o {x}”, “um {x}”, “seu {x}”): the article would guess the value's gender. A head noun carries it instead
 * (“do token {x}”, “no endereço {x}”, “ao contrato {x}”, “na rede {x}”), or the value sits where
 * Portuguese needs no article (after “que”, “para”, “com”, a verb, a colon).
 *
 * The verdicts are statements that the request is safe, trustworthy, legitimate, dangerous or a
 * scam, promises, reassurance, and advice to sign or not (docs/locales/style/pt-BR.md §6–§7).
 * “Seguro” means both “sure” and “safe”: the whole family is out of Elume's voice. A third party's
 * flag shown as its words (“GoPlus informa: envolvido em phishing”, “criou 2 contratos
 * maliciosos”) is that party's claim, as in English; saying that something *is* phishing or
 * malicious is a verdict. Elume's own denials (“isso não significa que a solicitação seja
 * segura”, “o Elume não diz se você deve assinar”) are taken out first.
 */
import type { LocaleRules } from './types.ts';

/** Not inside a longer word (JS `\b` is ASCII-only). */
const W = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';

export const RULES_PT_BR: LocaleRules = {
	suffixAfterSlot: /^['’]?\p{L}/u,
	// A singular article, a contraction of one, a possessive or a demonstrative, as the whole last
	// word before the slot. Plural forms are not flagged: before a slot they belong to a count and
	// agree with the noun after it ("as {n} chamadas", "nas {n} redes"); a cited name or address
	// is singular.
	prefixBeforeSlot:
		/(?<![\p{L}\p{N}])(?:[OoAa]|[DdNn][oa]|[Pp]el[oa]|[Aa]o|[Àà]|[NnDd]?[Uu]ma?|[EeDdNn]?[Ee]st[ea]|[EeDdNn]?[Ee]ss[ea]|[Ss]eu|[Ss]ua)\s$/u,
	verdicts: [
		// "safe", "sure" (the same word), "trustworthy", "legitimate", "harmless", "dangerous", "risky".
		new RegExp(
			`${W}(?:[Ss]egur[oa]s?|[Ii]nsegur[oa]s?|[Cc]om segurança|[Ee]m segurança|[Cc]onfiáve(?:l|is)|[Ll]egítim[oa]s?|[Ii]nofensiv[oa]s?|[Pp]erigos[oa]s?|[Aa]rriscad[oa]s?|[Ff]raudulent[oa]s?)${E}`,
			'u'
		),
		// A scam, a fraud (never Elume's own word).
		new RegExp(`${W}(?:[Gg]olpes?|[Gg]olpista\\p{L}*|[Ff]raudes?|[Cc]ilada\\p{L}*)${E}`, 'u'),
		// Saying that something is phishing, malicious, a trap or a drainer.
		new RegExp(
			`${W}(?:é|são|parece|parecem|seria|seriam|foi|foram)(?: (?:um|uma|de|claramente|provavelmente))? (?:phishing|malicios[oa]s?|armadilha|drainer)${E}`,
			'u'
		),
		// Advice: sign / do not sign, we recommend, it is worth signing.
		new RegExp(
			`${W}(?:[Pp]ode(?:m)? assinar(?: (?:tranquil\\p{L}*|sem medo|sem problemas?))?|[Nn]ão assine|[Aa]ssine (?:tranquil\\p{L}*|sem medo|com confiança)|[Rr]ecomendamos|[Rr]ecomenda-se|[Aa]conselhamos|[Ss]ugerimos|[Vv]ale a pena assinar|[Éé] melhor (?:não )?assinar|[Dd]eve(?:ria)? assinar|[Nn]ão deve(?:ria)? assinar)${E}`,
			'u'
		),
		// Reassurance and promises.
		new RegExp(
			`${W}(?:[Ff]ique tranquil\\p{L}*|[Pp]ode ficar tranquil\\p{L}*|[Nn]ão se preocupe|[Nn]ada (?:com que|a) (?:se )?preocupar|[Nn]ada a temer|[Tt]udo certo|[Ee]stá tudo bem|[Pp]ode confiar|[Ss]em riscos?|[Rr]isco zero|[Nn]enhum risco|[Ll]ivre de riscos?|[Gg]arantid[oa]s?|[Gg]arantia|[Gg]arantimos|[Pp]rotegid[oa]s?)${E}`,
			'u'
		)
	],
	disclaimers: [
		// "isso não significa / não quer dizer / não indica que …", "não é uma conclusão de que …".
		/(?<![\p{L}\p{N}])não (?:significa|quer dizer|indica|prova|mostra|garante|afirma)[^.!?;]*/giu,
		/(?<![\p{L}\p{N}])não (?:é|constitui) (?:uma? )?(?:conclusão|constatação|recomendação|verificação|avaliação|análise|auditoria|parecer|garantia)[^.!?;]*/giu,
		// "o Elume não diz se você deve assinar", "não diz se é seguro".
		/(?<![\p{L}\p{N}])não (?:diz|dizemos|julga|julgamos|avalia|avaliamos|decide|decidimos) se[^.!?;]*/giu,
		// "nem segura nem perigosa".
		/(?<![\p{L}\p{N}])nem (?:segur|insegur|perigos|confiáve|legítim)[^.!?;]*/giu
	]
};
