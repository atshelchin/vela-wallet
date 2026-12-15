/** AirKeys panelinin metinleri, Türkçe (yapı için en.ts’ye bakın). */
import type { AirKeysStrings } from './en.ts';

export const airkeysTr = {
	title: 'Bir AirKeys imza isteği',
	digits: {
		label: 'Telefonunuzla karşılaştırın',
		compare: 'Telefon, imzaladığı şeyin ilk hanelerini gösterir. Bunlar aynı olmalıdır.',
		how: 'Elume tarafından burada istekten hesaplandı'
	},
	what: {
		safeTx: 'Bir Safe işlemi',
		typed: (type: string) => `Türlendirilmiş veri: ${type}`,
		message: 'Bir mesaj (personal_sign)',
		messageHex: 'Bayt olarak bir mesaj (yazdırılabilir metin değil)',
		safe: 'Safe',
		contract: 'Doğrulayan sözleşme',
		chain: 'Ağ',
		chainHow: 'imzalanan chainId’den adlandırıldı',
		safeTxHash: 'Özet, bu işlemin safeTxHash değeridir.',
		safeTxHashHow:
			'Safe’in bir işlem için kendi özeti; sözleşmenin bir Safe (v1.3.0 veya sonrası) olmasına dayanır, bu burada denetlenmez'
	},
	signer: {
		label: (index: number) => `AirKeys hesabı #${index} ile imzalar`,
		eoa: 'sıradan bir hesap (EOA)',
		how: 'istek bunu belirtir; telefon yalnızca bu, o numaradaki kendi hesabıysa imzalar'
	},
	proves: {
		title: 'Aynı hanelerin kanıtladığı',
		yes: 'Telefon, Elume’nin burada okuduğu veriyi imzalamak üzere.',
		no: 'Elume telefonu göremez; bu yüzden telefonun bu kodun aynısını taradığını bilemez. Sekiz hane kısa bir denetimdir: buna kararlı biri, aynı hanelerle başlayan başka bir veri üretebilir.',
		not: 'Haneler, verinin ne yaptığı hakkında hiçbir şey söylemez. Bunu aşağıdaki rapor açıklar.'
	},
	details: {
		title: 'Özet ve Elume’nin açıkladıkları',
		digest: 'Özetin tamamı',
		typedHow: 'EIP-712: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191: keccak256("\\x19Ethereum Signed Message:\\n" ‖ uzunluk ‖ mesaj)',
		copy: 'Özeti kopyala',
		id: 'İstek kimliği',
		checks: (method: string) =>
			`Elume bunu aşağıda bu hesaptan gelen bir ${method} isteği olarak açıklar. O istekten yeniden kurulduğunda özet aynıdır.`,
		checksHow: 'özet, motorun isteğinden yeniden hesaplandı',
		checksFailed:
			'Elume’nin motoruna vereceği istekten yeniden kurulduğunda özet aynı çıkmıyor; bu yüzden Elume onu açıklamaz.',
		threshold:
			'Tek bir sahibin imzası işlemi yürütmez. Safe, yeterli sayıda sahip (eşiği) imzaladığında işlemi yürütür. Aşağıdaki rapor, mümkün olduğunda sahipleri, eşiği ve nonce değerini zincirden okur.',
		request: 'Motora verilen istek',
		below:
			'Aşağıdaki, Elume’nin bu istek için olağan raporudur. İfadelerinin her biri kendi etiketini taşır.'
	},
	stopped: {
		head: 'Bu bir AirKeys isteği, ancak geçerli değil. Telefon bunu reddeder.',
		reason: 'Neden',
		rule: 'Elume tarafından burada AirKeys protokolünün kurallarına göre denetlendi. Hiçbir şey imzalanmaz; bu yüzden karşılaştırılacak hane yoktur.',
		why: {
			too_large: 'İstek 1 MiB’tan büyük.',
			not_json: 'İstek, UTF-8 biçiminde tek bir JSON nesnesi değil.',
			member_twice: 'Bir nesnede aynı üye iki kez var.',
			bad_number:
				'2^53 − 1’e kadar bir tam sayı olmayan bir JSON sayısı (daha büyük bir sayıyı dize olarak yazın).',
			lone_surrogate:
				'Bir metinde tek başına bir vekil (surrogate) kaçışı var; bu bir karakter değildir.',
			null_field: 'Bir alan null.',
			version: 'Protokolün yalnızca 1. sürümü ("airkeys": 1) okunur.',
			type: 'Elume yalnızca AirKeys "evm-sign" isteklerini okur.',
			unknown_field: 'Protokolün tanımlamadığı bir alan.',
			missing_field: 'Protokolün zorunlu tuttuğu bir alan eksik.',
			bad_id: 'id, harf, rakam, "_" veya "-" karakterlerinden oluşan 1 ile 64 karakter olmalıdır.',
			bad_from: '"from", "index" ve "address" içeren bir nesne olmalıdır.',
			bad_index: 'Hesap numarası 0 ile 2147483647 arasında bir tam sayı olmalıdır.',
			bad_address: 'Adres, 0x ve 40 onaltılık haneden oluşmuyor.',
			bad_checksum: 'Adresteki büyük ve küçük harfler, EIP-55 sağlama toplamıyla uyuşmuyor.',
			both_payloads:
				'Hem "typedData" hem "message" var: bir istek bunlardan tam olarak birini taşır.',
			no_payload: 'Ne "typedData" ne de "message" var: imzalanacak bir şey yok.',
			bad_message:
				'Mesaj 0x ve küçük harfli onaltılık olmalıdır; bayt başına iki hane, en az bir bayt.',
			bad_typed_data:
				'Bu türlendirilmiş verinin özeti, eth_signTypedData_v4’ün aldığı şekilde alınamıyor.'
		} as Record<string, string>
	},
	privacy:
		'Bu isteği okumak ve özetini hesaplamak bu sayfada yapılır: istek Elume’nin sunucusuna gönderilmez. Ne yaptığını açıklamak için zincir her istekte olduğu gibi okunur.',
	privacyLink: 'Ne, nereye gönderilir'
} satisfies AirKeysStrings;
