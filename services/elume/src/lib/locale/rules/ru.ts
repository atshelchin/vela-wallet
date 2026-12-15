/**
 * Russian: no case ending on a value (“Permit2-у”, “{x}-а”, “{n}-й”): a head noun carries the
 * case (“контракту {x}”, “в сети {x}”, “№ {n}”). A slot is followed by a space or punctuation,
 * never by a letter or a hyphen and a letter.
 *
 * The verdicts are statements that the request is safe, legitimate, dangerous or a scam, and
 * advice to sign or not (docs/locales/style/ru.md §7). Elume's own denials («это не значит, что
 * запрос безопасен», «не проверка безопасности») are taken out first.
 */
import type { LocaleRules } from './types.ts';

/** Not inside a longer word (JS `\b` is ASCII-only). */
const W = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';

export const RULES_RU: LocaleRules = {
	suffixAfterSlot: /^[-'’]?\p{L}/u,
	prefixBeforeSlot: null,
	verdicts: [
		// "safe", "reliable", "legitimate", "harmless", "dangerous" (predicative or attributive).
		new RegExp(
			`${W}(?:[Бб]езопас(?:ен|н(?:о|ы|а|ый|ая|ое|ые|ого|ой|ую|ым|ых))|[Нн]адёж(?:ен|н(?:о|ы|а|ый|ая|ое|ые))|[Нн]адеж(?:ен|н(?:о|ы|а|ый|ая|ое|ые))|[Лл]егитимн\\p{L}*|[Бб]езвредн\\p{L}*|[Оо]пас(?:ен|н(?:о|ы|а|ый|ая|ое|ые|ого|ой|ую|ых)))${E}`,
			'u'
		),
		// A scam, a fraud, a drainer (slang labels: never Elume's own word).
		new RegExp(`${W}(?:[Мм]ошенни\\p{L}*|[Сс]кам\\p{L}*|[Дд]рейнер\\p{L}*)${E}`, 'u'),
		// Saying that something is phishing, malicious, a fraud (a third party's flag name, “связан
		// с фишингом” after “GoPlus сообщает:”, is that party's claim, as in English).
		new RegExp(
			`${W}(?:[Ээ]то|[Яя]вля(?:ется|ются)|[Оо]казал(?:ся|ась|ось|ись))(?: \\p{L}+)? (?:фишинг\\p{L}*|вредоносн\\p{L}*|обман\\p{L}*|развод\\p{L}*|ловушк\\p{L}*)${E}`,
			'u'
		),
		// Advice: sign / do not sign, we recommend, do not worry.
		new RegExp(
			`${W}(?:(?:[Нн]е |[Мм]ожно (?:смело )?)?подписывайте|[Нн]е подписывайте|[Мм]ожно (?:смело |спокойно )?подпис(?:ывать|ать)|[Нн]ельзя подпис(?:ывать|ать)|[Сс]тоит подпис(?:ывать|ать)|[Нн]е стоит подпис(?:ывать|ать)|[Рр]екомендуем|[Сс]оветуем|[Нн]е волнуйтесь|[Нн]е беспокойтесь|[Бб]еспокоиться не о чем|[Вв]олноваться не о чем)${E}`,
			'u'
		),
		// Reassurance and promises.
		new RegExp(
			`${W}(?:[Вв]сё в порядке|[Вв]се в порядке|[Бб]ез риска|[Нн]икакого риска|[Нн]ет риска|[Рр]иска нет|[Гг]арантир\\p{L}*|[Гг]арантия|[Мм]ожно доверять|[Мм]ожно не проверять)${E}`,
			'u'
		)
	],
	disclaimers: [
		// «это не значит / не означает, что …», «не вывод о том, что …», «не оценка безопасности».
		/(?<![\p{L}\p{N}])(?:не (?:значит|означает|говорит|утверждает)|не (?:вывод|заключение|вердикт|оценка|гарантия)[^.!?]*)[^.!?]*/giu,
		/(?<![\p{L}\p{N}])(?:не (?:является )?(?:проверк\p{L}*|оценк\p{L}*) безопасности)/giu,
		/(?<![\p{L}\p{N}])(?:ни|не) (?:безопасн\p{L}*|опасн\p{L}*)[^.!?]*/giu
	]
};
