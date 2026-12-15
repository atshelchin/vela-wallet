/**
 * Korean: a particle chosen by the value's last sound (을/를, 이/가, 은/는, 와/과, (으)로) never follows a slot (locales/ko.md §4); the invariant ones (에, 에게, 에서, 의, 도, 까지, 부터, 만) may.
 *
 * The verdicts are statements that the request is safe, normal, legitimate, dangerous or a scam,
 * promises, and advice to sign or not (docs/locales/style/ko.md §7). Elume's own denials
 * («안전하다는 뜻은 아니에요», «서명해도 되는지는 판단하지 않아요», «결과를 보장하지는 않아요») are taken out
 * first. A third party's flag shown as that party's words («GoPlus: 피싱 활동 연루») is its claim,
 * as in English: «피싱», «악성» count only where a sentence says that something IS one.
 */
import type { LocaleRules } from './types.ts';

/** Not inside a longer word (JS `\b` is ASCII-only). */
const W = '(?<![\\p{L}\\p{N}])';

export const RULES_KO: LocaleRules = {
	suffixAfterSlot:
		/^(?:\s?(?:을|를|은|는|와|과|으로)|이|가|로|이에요|예요|이나|랑|이랑)(?=$|[\s\p{P}])/u,
	prefixBeforeSlot: null,
	verdicts: [
		// "safe", "reassuring", "normal", "dangerous", "risky" (any form: 안전해요, 안전한, 위험성…).
		/(?:안전|안심|정상|위험)/u,
		// "nothing wrong", "it's fine", "no need to worry".
		/(?:문제\s?(?:가\s)?없|괜찮|걱정\s?(?:없|하지\s?마|마세요|할\s?필요)|염려\s?(?:없|마))/u,
		// A scam, a fake, a counterfeit (never Elume's own word).
		new RegExp(`${W}(?:사기|가짜|위조|짝퉁|스캠|정품|진품)`, 'u'),
		// Saying that something IS phishing or malicious (a party's flag name is its own claim).
		/(?:피싱|악성|해킹)(?:\s?(?:토큰|컨트랙트|주소|사이트|서명|요청))?(?:이에요|예요|입니다|이다|일\s?가능성|으로\s?(?:보|판단|확인|분류)|로\s?(?:보|판단|확인|분류))/u,
		// Advice: sign / do not sign, we recommend, be careful.
		/(?:서명해도\s?(?:돼|됩|되|괜찮|좋)|서명하지\s?마|서명하면\s?안\s?(?:돼|됩|되)|서명을\s?(?:피하|멈추|중단하세요)|서명하세요|서명하는\s?게\s?좋|추천|권장|권해|주의하세요|조심하세요)/u,
		// Promises and certainty Elume cannot have.
		/(?:보장(?:해요|합니다|돼요|됩니다|된|된다|해\s?드|할\s?수\s?있)|확실히|틀림없|믿을\s?수\s?있|신뢰할\s?수\s?있)/u,
		// Investment framing.
		/(?:투자\s?(?:권유|추천|조언)|수익\s?(?:보장|률))/u
	],
	disclaimers: [
		// «안전하다는 뜻은 아니에요», «안전한지는 판단하지 않아요», «안전 여부는 알려 주지 않아요», «위험한지 판단하지 않아요».
		/(?:안전|안심|위험|정상)(?:하다는|하다고|한지|한지는|한지를|함을|성을|성은|성이나|하거나|\s?여부를|\s?여부는|\s?여부)[^.!?\n]*?(?:아니에요|아닙니다|아니고|아니라|않아요|않습니다|않고|않으며|않는)/gu,
		// «서명해도 되는지는 판단하지 않아요».
		/서명해도\s?되는지[^.!?\n]*?(?:않|아니)/gu,
		// «결과를 보장하지는 않아요», «보장은 없어요».
		/보장(?:하지는|하지|되지는|되지|하는\s?건|하는\s?것은|은|도)?\s?(?:않|아니|못|없)/gu,
		// The report's section «잠재적 위험» ("Potential risks") names a category the core files
		// findings under; a heading naming a category is not a verdict on the request.
		/잠재적\s?위험/gu,
		// «그 자체로 위험이라는 뜻은 아님»: says that something is NOT a risk in itself.
		/위험이라는\s?뜻은\s?아님/gu
	]
};
