/**
 * Çekirdeğin ilerleme satırları ("Reading the latest block…") ve birkaç sık değer, Türkçe: `{}`
 * çekirdeğin değeridir, `{0}`, `{1}`… yerine olduğu gibi konur. Değerin ardına ek gelmez: ya bir
 * baş isim ("{0} adresi") ya da bir etiket ("ağ: {1}") kullanılır. Bu dosyayı yalnızca Türkçe
 * yerelleştirmenin yazarı düzenler (docs/locales.md).
 */
import type { StepWords } from './steps.ts';

export const STEPS_TR = {
	lines: {
		'Reading the latest block…': 'Son blok okunuyor…',
		'Reading the chain…': 'Zincir verileri okunuyor…',
		'Reading the code on chain…': 'Zincirdeki kod okunuyor…',
		"Reading the implementation's code…": 'Uygulama sözleşmesinin kodu okunuyor…',
		'Reading balances…': 'Bakiyeler okunuyor…',
		"Reading the moved tokens' balances before and after…":
			'Transfer edilen tokenların önceki ve sonraki bakiyeleri okunuyor…',
		'Reading the ERC-7730 registry and rendering with its descriptor…':
			'ERC-7730 kayıt deposu okunuyor ve istek tanımlama dosyasına göre gösteriliyor…',
		"Asking CoW's API for the app data…": 'App data için CoW API sorgulanıyor…',
		'Starting the simulation…': 'Simülasyon başlatılıyor…',
		'Simulating: round {}, {} state reads so far…':
			'Simülasyon: {0}. tur, şu ana kadar okunan durum değeri: {1}…',
		'Reading state: round {}, {} reads so far…':
			'Durum okunuyor: {0}. tur, şu ana kadar yapılan okuma: {1}…',
		'Asking {} for verified sources…': 'Doğrulanmış kaynak kodu için {0} sorgulanıyor…',
		'Asking {} for verified sources for the implementation…':
			'Uygulama sözleşmesinin doğrulanmış kaynak kodu için {0} sorgulanıyor…',
		'Checking whether it is a proxy…': 'Proxy sözleşmesi olup olmadığı kontrol ediliyor…',
		'Looking up the selector on 4byte.sourcify.dev…':
			'Fonksiyon seçicisi 4byte.sourcify.dev üzerinde aranıyor…',
		'Looking up transaction {} on {}…': '{0} işlemi aranıyor (ağ: {1})…',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'{0} işlemi, Elume ara sunucusunun hizmet verdiği {1} ağda aranıyor (şu ana kadar {2} ağ yanıt verdi)…',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'{0} adresinin profili okunuyor (zincir, bir blok gezgini, hizmet sağlayıcılar)…',
		'Reading…': 'Okunuyor…',
		"of the chain's native coin (18 decimals)": 'yerel coin (18 ondalık basamak)',
		none: 'yok',
		'not set': 'belirtilmedi'
	},
	compiling: 'Sözleşmenin kaynak kodu tarayıcıda derleniyor…',
	nativeUnit: '{n} yerel coin (18 ondalık basamak)'
} satisfies StepWords;
