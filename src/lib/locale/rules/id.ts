/**
 * Indonesian: nothing attaches to a value. No suffix or clitic after a slot (“{x}-nya”, “{x}nya”,
 * “{x}lah”, “{x}-kah”, “{x}-ku”): a head noun carries the sentence instead (“kontrak {x}”,
 * “token {x} Anda”, “milik {x}”). No prefix glued before one (“di{x}”, “ke-{x}”, “se{x}”,
 * “men-{x}”): the preposition stands apart (“di jaringan {x}”), and a position is the ordinal
 * word (“transaksi {nth}” → “transaksi ke-168”).
 *
 * The verdicts are statements that a request is safe, trustworthy, dangerous or a scam, promises,
 * reassurance and advice to sign or not (docs/locales/style/id.md §7), plus the words the style
 * guide keeps out of Elume's voice whatever the sentence: gambling words (stake is “staking”,
 * never “mempertaruhkan”), religious rulings (halal, haram, syariah), promotion (cuan, imbal
 * hasil) and Malaysian forms a reader takes for machine translation (percuma, sila, kerana…).
 * A third party's flag shown as its words (“GoPlus melaporkan: terlibat phishing”, “ditandai
 * berbahaya”) is that party's claim, as in English; saying that something *is* phishing, fraud
 * or dangerous is a verdict. Elume's own denials (“ini tidak berarti permintaan ini aman”,
 * “Elume tidak memberi tahu Anda apakah harus menandatanganinya”) are taken out first.
 */
import type { LocaleRules } from './types.ts';

/** Not inside a longer word (JS `\b` is ASCII-only). */
const W = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';

export const RULES_ID: LocaleRules = {
	// A letter right after the slot, or a hyphen and a letter: “{x}nya”, “{x}-nya”, “{x}lah”.
	suffixAfterSlot: /^[-'’]?\p{L}/u,
	// An Indonesian prefix glued to the slot, with or without a hyphen: “di{x}”, “ke-{x}”,
	// “men-{x}”, “ber-{x}”, “se-{x}”. (An identifier such as “uint{bits}” is not a prefix.)
	prefixBeforeSlot:
		/(?<![\p{L}\p{N}])(?:[Dd]i|[Kk]e|[Ss]e|[Mm]e|[Mm]e[mn]|[Mm]eng|[Mm]eny|[Bb]e|[Bb]er|[Tt]er|[Pp]e|[Pp]er|[Pp]e[mn]|[Pp]eng|[Pp]eny)[-‑]?$/u,
	verdicts: [
		// "safe", "unsafe", "secure", "trustworthy", "dangerous", "harmful".
		new RegExp(
			`${W}(?:[Aa]man|[Tt]idak aman|[Aa]man-aman saja|[Tt]erpercaya|[Tt]epercaya|[Dd]apat dipercaya|[Bb]isa dipercaya|[Ll]egit|[Ss]ah dan aman)${E}`,
			'u'
		),
		// "dangerous", "harmful": a third party's label (“ditandai berbahaya”, “dilaporkan
		// berbahaya”) is its claim; Elume saying it is a verdict.
		new RegExp(
			`${W}(?<!(?:[Dd]itandai|[Dd]ilaporkan|[Dd]icap|[Dd]isebut|[Dd]ianggap) )(?:[Bb]erbahaya|[Mm]embahayakan|[Bb]erisiko tinggi)${E}`,
			'u'
		),
		// A scam, a fraud, a fake (never Elume's own word).
		// (A slug such as `scamsniffer/scam-database` is a repository's name, not a statement.)
		new RegExp(
			`(?<![\\p{L}\\p{N}/_-])(?:[Pp]enipuan|[Pp]enipu|[Ss]cam|[Ss]cammer|[Dd]rainer|[Kk]ecurangan)(?![\\p{L}\\p{N}/_]|-[\\p{L}\\p{N}])`,
			'u'
		),
		// Saying that something is phishing, malicious or a trap.
		new RegExp(
			`${W}(?:[Aa]dalah|[Mm]erupakan|[Tt]ermasuk|[Jj]elas|[Tt]ernyata|[Ss]epertinya|[Kk]emungkinan besar)(?: (?:sebuah|suatu|upaya|serangan|aksi))? (?:phishing|jebakan|jahat|berbahaya|penipuan|palsu)${E}`,
			'u'
		),
		// Advice: sign / do not sign, we recommend, it is fine to sign.
		new RegExp(
			`${W}(?:[Jj]angan (?:di)?(?:tanda ?tangani|menandatangani|ditandatangani)|[Bb]oleh (?:di)?(?:tanda ?tangani|menandatangani|ditandatangani)|[Ss]ilakan (?:tanda ?tangani|menandatangani)|[Ss]ebaiknya (?:tidak |jangan )?(?:Anda )?(?:tanda ?tangani|menandatangani|ditandatangani)|[Ll]ebih baik (?:tidak |jangan )?(?:menandatangani|ditandatangani)|[Aa]man untuk (?:di)?tandatangani|[Kk]ami (?:sarankan|menyarankan|rekomendasikan|merekomendasikan|anjurkan|menganjurkan)|[Dd]isarankan|[Dd]irekomendasikan|[Dd]ianjurkan|[Rr]ekomendasi(?: kami)?|[Ss]aran investasi|[Nn]asihat keuangan)${E}`,
			'u'
		),
		// Reassurance and promises.
		new RegExp(
			`${W}(?:[Tt]enang saja|[Jj]angan khawatir|[Tt]idak perlu khawatir|[Tt]ak perlu khawatir|[Tt]idak usah khawatir|[Tt]idak apa-apa|[Tt]idak masalah|[Tt]idak ada masalah|[Ss]emuanya beres|[Ss]emua beres|[Dd]ijamin|[Tt]erjamin|[Jj]aminan|[Gg]aransi|[Mm]enjamin|[Tt]anpa risiko|[Bb]ebas risiko|[Rr]isiko nol|100% akurat)${E}`,
			'u'
		),
		// Gambling words: stake is “staking”, never betting; prediction markets are named neutrally.
		new RegExp(
			`${W}(?:[Jj]udi|[Jj]udol|[Tt]aruhan|[Bb]ertaruh|[Mm]empertaruhkan|[Dd]ipertaruhkan|[Gg]acor|[Hh]oki)${E}`,
			'u'
		),
		// Religious rulings, and promotion (OJK: no promise of returns).
		new RegExp(
			`${W}(?:[Hh]alal|[Hh]aram|[Ss]yariah|[Ss]yar'i|[Rr]iba|[Pp]injol|[Cc]uan|[Ii]mbal hasil|[Pp]asti untung|[Uu]ntung besar)${E}`,
			'u'
		),
		// Malaysian forms an Indonesian reader takes for machine translation.
		new RegExp(
			`${W}(?:[Pp]ercuma|[Ss]ila|[Kk]erana|[Pp]autan|[Aa]kaun|[Kk]ata laluan|[Mm]aklumat|[Kk]emas kini|[Mm]engemas kini|[Dd]ikemas kini|[Cc]uba|[Tt]elefon|[Bb]etul-betul|[Ss]emak)${E}`,
			'u'
		)
	],
	disclaimers: [
		// “ini tidak berarti / bukan berarti …”, “tidak menunjukkan bahwa …”.
		/(?<![\p{L}\p{N}])(?:tidak|bukan) (?:berarti|menunjukkan|membuktikan|menyatakan|menjamin)[^.!?;]*/giu,
		// “Elume tidak menilai / tidak memberi tahu Anda / tidak memutuskan apakah …”.
		/(?<![\p{L}\p{N}])tidak (?:menilai|memberi tahu(?: Anda)?|memberitahukan|memutuskan|mengatakan|menyimpulkan|menentukan) apakah[^.!?;]*/giu,
		// “bukan penilaian keamanan”, “bukan rekomendasi”, “bukan pemeriksaan keamanan”.
		/(?<![\p{L}\p{N}])bukan (?:sebuah )?(?:temuan|penilaian|pemeriksaan|jaminan|rekomendasi|saran|kesimpulan|vonis|audit|pernyataan)[^.!?;]*/giu
	]
};
