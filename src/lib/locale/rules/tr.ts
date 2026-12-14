/**
 * Turkish: no case suffix, possessive or buffer consonant on a value (“Permit2'ye”, “USDT'yi”,
 * “{n}'ü”, “{x}nin”): it depends on how the value is read aloud, which nothing knows for a
 * symbol, a name or an address. A Turkish head noun carries the suffix instead (“Permit2
 * sözleşmesine”, “0x8c79…b9A9 adresine”, “{n} çağrının”, docs/locales/grammar.md §3). A slot is
 * followed by a space or punctuation, never by a letter or an apostrophe and a letter.
 *
 * The verdicts are statements that a request, an address or a contract is safe, reliable,
 * harmless, legitimate, risky, dangerous or a scam; reassurance and promises; advice to sign or
 * not; and investment-flavoured wording (docs/locales/style/tr.md §6–§7). A third party's flag
 * shown as that party's words (“GoPlus’a göre kimlik avı faaliyetlerine karışmış”) is that
 * party's claim, as in English; saying that something *is* phishing or malicious (“kötü
 * amaçlıdır”) is a verdict. Elume's own denials (“bu, isteğin güvenli olduğu anlamına gelmez”,
 * “imzalayıp imzalamamanız gerektiğini söylemez”, “bir değerlendirme ya da tavsiye değildir”)
 * are taken out first.
 */
import type { LocaleRules } from './types.ts';

/** Not inside a longer word (JS `\b` is ASCII-only). */
const W = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';

export const RULES_TR: LocaleRules = {
	suffixAfterSlot: /^['’]?\p{L}/u,
	prefixBeforeSlot: null,
	verdicts: [
		// "safe", "safely", "reliable", "assurance", "harmless", "danger(ous)", "risky", "risk-free",
		// "legitimate", "trouble-free" with any suffix. Not "güvenlik", "güvenliği" (security, a noun).
		new RegExp(
			`${W}(?:[Gg]üvenli(?![kğ])\\p{L}*|[Gg]üvenle|[Gg]üvenilir\\p{L}*|[Gg]üvence\\p{L}*|[Zz]ararsız\\p{L}*|[Tt]ehlike\\p{L}*|[Rr]iskli\\p{L}*|[Rr]isksiz\\p{L}*|[Mm]eşru\\p{L}*|[Ss]orunsuz\\p{L}*)${E}`,
			'u'
		),
		// A scam, a fraudster, a drainer (never Elume's own label).
		new RegExp(`${W}(?:[Dd]olandır\\p{L}*|[Ss]ahtek[âa]r\\p{L}*|[Dd]rainer\\p{L}*)${E}`, 'u'),
		// Saying that something is phishing, malicious, harmful or a trap (the copula -dir).
		new RegExp(
			`${W}(?:[Kk]imlik avı|[Oo]ltalama|[Kk]ötü amaçlı|[Zz]ararlı|[Tt]uzak)(?: (?:bir )?(?:sözleşme|adres|site|işlem|talep|token|imza)(?:si|sı)?)?[dt][ıiuü]r${E}`,
			'u'
		),
		// Advice: sign / do not sign, you can sign, we recommend, do not worry, be careful.
		new RegExp(
			`${W}(?:[İi]mzalamayın(?:ız)?|[İi]mzalamamalısınız|[İi]mzalamalısınız|[İi]mzalayabilirsiniz|[İi]mzalamanızı öner\\p{L}*|[Gg]önül rahatlığıyla|[Rr]ahatça imzala\\p{L}*|[Öö]neririz|[Öö]neriyoruz|[Öö]nerilir|[Tt]avsiye ed(?:er|iyor|il)\\p{L}*|[Tt]avsiyemiz\\p{L}*|[Ee]ndişe\\p{L}*|[Mm]erak etmeyin(?:iz)?|[Dd]ikkatli olun(?:uz)?|[Gg]üvenebilirsiniz)${E}`,
			'u'
		),
		// Reassurance and promises.
		new RegExp(
			`${W}(?:[Ss]orun (?:yok|olmaz|teşkil etmez)|[Hh]içbir (?:sorun|risk)|[Rr]isk (?:yok|taşımaz)|[Gg]aranti\\p{L}*|[Tt]aahhüt eder\\p{L}*)${E}`,
			'u'
		),
		// Investment flavour: earnings, returns, "earn points", investment advice outside its disclaimer.
		new RegExp(
			`${W}(?:[Pp]uan kazan\\p{L}*|[Kk]azanç\\p{L}*|[Kk]azanın(?:ız)?|[Yy]atırım tavsiye\\p{L}*|[Yy]atırım fırsat\\p{L}*|[Kk]âr (?:edin|elde)\\p{L}*)${E}`,
			'u'
		)
	],
	disclaimers: [
		// “… anlamına gelmez / gelmiyor” (that does not mean …): the whole clause.
		/[^.!?;]*anlamına gel(?:mez|miyor)[^.!?;]*/giu,
		// “… gerekip gerekmediğini / olup olmadığını … söylemez / değerlendirmez / yargılamaz”.
		/[^.!?;]*(?:gerektiğini|gerekip gerekmediğini|olup olmadığını|olduğunu)[^.!?;]*(?:söylemez|söylemiyor|değerlendirmez|yargılamaz|karara bağlamaz|karar vermez|belirtmez|göstermez)[^.!?;]*/giu,
		// “bir değerlendirme / güvenlik denetimi / tavsiye / garanti değildir”, “yatırım tavsiyesi değildir”.
		/[^.!?;]*(?:değerlendirme|denetim|hüküm|yargı|tavsiye|garanti|taahhüt)\p{L}*(?: (?:ya da|veya|ve) \p{L}+)* (?:değildir|değil)[^.!?;]*/giu,
		// “ne güvenli ne tehlikeli …”.
		/(?<![\p{L}\p{N}])ne (?:güvenli|tehlikeli|riskli)[^.!?;]*/giu
	]
};
