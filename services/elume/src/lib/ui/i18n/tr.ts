/**
 * Türkçe arayüz. Anahtarlar en.ts ile birebir aynıdır (`satisfies Messages` bunu denetler). Hitap
 * "siz", zamir düşer; düğmeler yalın emir ya da ad ("İncele", "Kopyala"), başlıklar adlaşmış
 * biçimdedir. Elume hiçbir zaman imzalayıp imzalamamanız gerektiğini söylemez.
 *
 * Ek kuralı: bir değerin (`${…}`: adres, sembol, ad, sayı, tarih, ana bilgisayar) hemen ardına harf
 * ya da kesme işaretiyle ek gelmez. Ek bir Türkçe baş isme gelir ("${host} sunucusuna",
 * "${d} tarihine kadar", "${hash} işleminden"), ya da değer bir etiketin ardında durur
 * ("Kopyala: ${what}"). Sayıdan sonra isim tekil kalır ("3 puan"); sayılar ve tarihler format.ts
 * yardımcılarıyla yazılır. "Elume" sözcüğüne de ek gelmez ("Elume sunucusu", "Elume ara sunucusu").
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import type { Messages, TemplateWords } from './en.ts';
import { dateFor, pluralFor } from './format.ts';

const p = pluralFor('tr');
const d = dateFor('tr');

/** "1 puan", "300 puan": the noun stays singular after a number. */
const pts = (n: number) => p.count(n, { one: 'puan', other: 'puan' });

type Template = (item: GistItem, w: TemplateWords) => TicketLine[];

type Leg = { amount: GistItem['amount']; asset: GistItem['asset'] };
/** An amount and its asset, the core's own values; qualifiers as words. */
const value = (leg: Leg, w: TemplateWords, lead: string[] = []): GistPart[] => {
	const a = leg.amount;
	return [
		...lead.map((text) => ({ t: 'word' as const, text })),
		...(a?.at_least && !lead.length ? [{ t: 'word' as const, text: 'en az' }] : []),
		...(a?.at_most && !lead.length ? [{ t: 'word' as const, text: 'en fazla' }] : []),
		...(a?.increase ? [{ t: 'word' as const, text: '+' }] : []),
		...(a ? [{ t: 'amount' as const, amount: a, text: w.amount(a) }] : []),
		...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
		...(a?.raw && !a.unlimited ? [{ t: 'note' as const, text: 'ham birim' }] : [])
	];
};
const action = (text: string): TicketLine => ({ line: 'action', parts: [{ t: 'verb', text }] });
const valueLine = (leg: Leg, w: TemplateWords, lead: string[] = []): TicketLine[] =>
	leg.amount || leg.asset ? [{ line: 'value', parts: value(leg, w, lead) }] : [];
const partyLine = (p: GistItem['party'], w: TemplateWords): TicketLine[] =>
	p ? [{ line: 'party', parts: [{ t: 'party', party: p, label: w.role(p) }] }] : [];
const untilLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.until
		? [{ line: 'until', parts: [{ t: 'until', until: i.until, text: w.until(i.until) }] }]
		: i.usable_until
			? [
					{
						line: 'until',
						parts: [{ t: 'until', until: i.usable_until, text: w.usable(i.usable_until) }]
					}
				]
			: [];
const accountLine = (i: GistItem, w: TemplateWords, label = w.fromAccount): TicketLine[] =>
	i.account ? [{ line: 'account', parts: [{ t: 'account', address: i.account, label }] }] : [];
const viaLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.via ? [{ line: 'via', parts: [{ t: 'note', text: w.hook(i.via.phase) }] }] : [];
/** `sign`: a balance change reads as one ("− 1 ETH", "+ 207,48 USDC"). */
const simple =
	(verb: string, sign?: '−' | '+'): Template =>
	(i, w) => [
		...viaLine(i, w),
		action(verb),
		...valueLine(i, w, sign ? [sign] : []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	];

/** One leg as a label–value row: the amount and asset, with no lead word (the label says it). */
const rowLine = (label: string, leg: Leg, w: TemplateWords, star = false): TicketLine[] =>
	leg.amount || leg.asset
		? [
				{
					line: 'row',
					label,
					parts: [
						...(leg.amount?.increase ? [{ t: 'word' as const, text: '+' }] : []),
						...(leg.amount
							? [{ t: 'amount' as const, amount: leg.amount, text: w.amount(leg.amount) }]
							: []),
						...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
						...(star ? [{ t: 'note' as const, text: '*' }] : []),
						...(leg.amount?.raw && !leg.amount.unlimited && !star
							? [{ t: 'note' as const, text: 'ham birim' }]
							: [])
					]
				}
			]
		: [];

/** A swap's bound (least return, quote) as a row; `*` when its unit is assumed. */
const boundRow = (i: GistItem, bound: GistItem['counter_min'], label: string, w: TemplateWords) =>
	bound
		? rowLine(
				label,
				{
					amount: bound.amount,
					asset: bound.amount.raw && !bound.unit_assumed ? null : (i.counter?.asset ?? null)
				},
				w,
				bound.unit_assumed
			)
		: [];

// Action lines are nominal, like the card titles ("Harcama izni", "Gönderim"): never an imperative.
const templates: Record<GistKind, Template> = {
	Send: simple('Gönderim', '−'),
	Receive: simple('Gelen transfer', '+'),
	Allow: simple('Harcama izni'),
	AllowOnce: simple('Tek seferlik izin'),
	AllowAll: simple('Tüm bakiye için izin'),
	Revoke: simple('İznin geri alınması'),
	Order: (i, w) => [
		action('Emir'),
		...rowLine(i.amount?.at_most ? 'Verilen (en fazla)' : 'Verilen', i, w),
		...(i.counter
			? rowLine(
					`${i.counter_for_all ? 'Karşılığında toplam alınan' : 'Karşılığında alınan'}${i.counter.amount?.at_least ? ' (en az)' : ''}`,
					i.counter,
					w
				)
			: []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	],
	Delegate: simple('Hesap kontrolünün devri'),
	Control: (i, w) => [
		...viaLine(i, w),
		action('Kontrolün devri'),
		...accountLine(i, w, 'Hesap'),
		...partyLine(i.party, w),
		...untilLine(i, w)
	],
	Execute: simple('Yürütülen çağrı'),
	Deploy: simple('Sözleşme oluşturulması'),
	SignMessage: simple('Mesaj imzası'),
	SignIn: (i, w) => simple('Cüzdanla giriş')(signInUntil(i), w),
	Call: simple('Çağrı'),
	NoMovement: simple('Varlık hareketi yok'),
	Hook: simple('Hook çağrısı'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('Takas'),
		...rowLine('Ödenen', i, w),
		...(i.counter ? rowLine('Alınan', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [
					{
						line: 'caption' as const,
						parts: [{ t: 'note' as const, text: 'zincirin şu anki durumunda simüle edildi' }]
					}
				]
			: []),
		...boundRow(i, i.counter_min, 'En az', w),
		...boundRow(i, i.counter_quoted, 'Fiyat teklifi', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [
							{
								t: 'note' as const,
								text: i.counter?.asset?.symbol
									? `* değerin ${i.counter.asset.symbol} biriminde olduğu varsayıldı`
									: '* değerin alınan token biriminde olduğu varsayıldı'
							}
						]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

/** The label before the other party's chip (a noun: Turkish has no preposition to put there). */
const roles: Record<GistRole, string> = {
	Recipient: 'Alıcı',
	Sender: 'Gönderen',
	Spender: 'Harcayan',
	Operator: 'Operatör',
	Delegate: 'Yetki devredilen',
	Verifier: 'Doğrulayan sözleşme',
	Target: 'Hedef',
	Site: 'Site',
	Controller: 'Kontrolü devralan',
	Via: 'Aracı'
};

export const tr = {
	meta: {
		originalShort: 'Orijinal',
		original: 'Orijinal (İngilizce)',
		language: 'Dil',
		offer: 'Bu sayfayı Türkçe okuyun',
		offerDismiss: 'Hayır, teşekkürler'
	},
	common: {
		// A label and the value: "Kopyala: adres" (no accusative on a word that may be a value).
		copy: (what: string) => `Kopyala: ${what}`,
		copied: (what: string) => `Kopyalandı: ${what}`,
		copyFailed: 'Kopyalanamadı: tarayıcı panoya erişime izin vermedi',
		value: 'değer',
		address: 'adres',
		token: 'token',
		account: 'hesap',
		callData: 'çağrı verisi',
		hookTarget: 'hook hedefi',
		slot: 'slot',
		code: 'kod',
		link: 'Bağlantı',
		none: 'Yok.',
		enlargeIcon: 'Simgeyi büyüt',
		close: 'Kapat',
		whole: 'tamamını göster',
		less: 'daha az göster',
		escapes: 'görünmez karakterler kaçış dizisi olarak gösteriliyor',
		/** Üçüncü tarafın metnindeki art arda boş satırlar ya da boşluklar, bu işarete daraltılır (u23 F4). */
		blankLines: (n: number) =>
			`[${p.count(n, { one: 'boş satır', other: 'boş satır' })} daraltıldı]`,
		blankSpaces: (n: number) => `[${p.count(n, { one: 'boşluk', other: 'boşluk' })} daraltıldı]`,
		/** Düğümlerin ham yanıtları bir cümlenin içinde katlanır (u23 D8): ifade ve onları açan düğme. */
		foldedAttempts: 'sorulan düğümlerin hiçbiri bunu yapamadı',
		foldedDetail: 'teknik ayrıntı',
		you: 'siz'
	},
	nav: {
		skip: 'İçeriğe geç',
		home: 'Elume, ana sayfa',
		main: 'Ana menü',
		inspect: 'İncele',
		docs: 'Geliştiriciler',
		account: 'Hesap',
		accountOf: 'Hesap:',
		theme: (which: 'system' | 'light' | 'dark') =>
			`Tema: ${{ system: 'sistem', light: 'açık', dark: 'koyu' }[which]}. Temayı değiştir`,
		footer: 'Alt bilgi',
		principle: 'İmzaladığınızı açıklar, ne yaptığını gösterir.'
	},
	basis: {
		tag: {
			Verified: 'doğrulandı',
			Rpc: 'RPC yanıtı, kanıtlanmadı',
			Claim: 'beyan',
			Simulated: 'simüle edildi',
			Inference: 'çıkarım',
			Inconclusive: 'belirlenemedi'
		},
		short: {
			Inconclusive: 'kesin değil'
		},
		meaning: {
			Verified:
				'Burada, isteğin kendisinden ya da kontrol edilmiş verilerden hesaplandı veya kontrol edildi (ör. hash, çözümleme, derleme).',
			Rpc: 'Bir düğümün zincir hakkında verdiği yanıt. Kanıtlanmadı: düğüm yanılabilir ya da yalan söyleyebilir.',
			Claim:
				'Üçüncü bir tarafın beyanı (ör. kaynak kodu sağlayıcısı, tanımlama dosyası kayıt deposu, token sözleşmesinin kendi olayı). Beyan edenin sözüne dayanılarak kabul edilir.',
			Simulated:
				'İstek, belirtilen bir bloğun durumu üzerinde revm ile çalıştırılarak gözlendi. Bu, o koşullarda alınan bir sonuçtur; zincirde de aynısının olacağı anlamına gelmez.',
			Inference:
				'Elume bunu biçime, fonksiyon seçicisine ya da yerleşik bir kurala bakarak çıkarır. Doğası gereği kesin değildir ve bu belirtilir.',
			Inconclusive:
				'Burada belirlenemedi; nedeni belirtilir. Hiçbir zaman “yok” ile aynı şey değildir.'
		}
	},
	kind: {
		Transaction: 'İşlem',
		'Batch of calls (EIP-5792)': 'Toplu çağrı',
		'Typed data (EIP-712)': 'Yapılandırılmış veri',
		'Message (personal_sign)': 'Mesaj',
		'Raw signature (eth_sign)': 'Ham imza',
		'ERC-4337 user operation': 'Kullanıcı işlemi',
		'EIP-7702 authorization': 'EIP-7702 yetkilendirmesi'
	} as Record<string, string>,
	chain: (id: string) => `zincir kimliği ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `×${p.number(n)}`,
		unlimited: 'Sınırsız',
		never: 'Süresi dolmaz',
		usable: (when: string) => `imza ${when} tarihine kadar kullanılabilir`,
		until: (when: string) => `${when} tarihine kadar`,
		native: 'yerel coin',
		fromAccount: 'Hesap',
		hook: (phase: string): string =>
			phase === 'pre'
				? 'Hook aracılığıyla, takastan önce'
				: phase === 'post'
					? 'Hook aracılığıyla, takastan sonra'
					: 'Hook aracılığıyla'
	},
	ticket: {
		notReduced: 'Elume bunu basit bir eyleme indirgeyemedi',
		editRequest: 'İsteği düzenle',
		copyAddress: (address: string) => `Adresi kopyala: ${address}`
	},
	amount: {
		what: 'tutar',
		copy: (value: string) => `Kopyala: ${value}`
	},
	identity: {
		KnownProtocol: 'Elume listesinde bu adla kayıtlı bir adres',
		ContractName: 'Sözleşmenin doğrulanmış kaynak kodundaki kendi adı',
		Ens: 'Adresin çözümlendiği bir ENS adı',
		SelfDeclared: 'Kendine verdiği bir ad: herkes istediği adı kullanabilir',
		ExplorerName: 'Bir blok gezgininin verdiği ad: gezginin beyanı, burada kontrol edilmedi',
		unnamed: 'adsız'
	},
	details: {
		compare: 'Cüzdanınızla karşılaştırılacaklar',
		compareLede:
			'Cüzdanın onay ekranı tam olarak bu değerleri göstermeli. Bir sayfa Elume ekranında bir istek, cüzdanda başka bir istek gösterebilir: tek bir değerin farklı çıkması bunu ele verir.',
		compareTechnical:
			'Cüzdan teknik alanları da gösteriyorsa (MetaMask’in gelişmiş ayrıntıları ya da Rabby’nin “View Raw” görünümü gibi gelişmiş bir görünüm veya bir donanım cüzdanının ekranı), bunlar da aynı olmalı:',
		compareKey: {
			network: 'Ağ',
			from: 'İmzalayan',
			to: 'Hedef',
			value: 'Değer',
			calldata: 'Çağrı verisi',
			selector: 'Fonksiyon seçicisi',
			verifying: 'Doğrulayan sözleşme',
			domain: 'Domain adı',
			primaryType: 'Birincil tür',
			separator: 'Domain ayırıcısı',
			messageHash: 'Mesaj hash’i',
			digest: 'İmza özeti',
			digestPrefixed: 'Özet (cüzdan mesaj önekini eklerse)',
			digestRaw: 'Özet (cüzdan baytları olduğu gibi imzalarsa)',
			entryPoint: 'EntryPoint',
			nonce: 'Nonce',
			data: 'İmzalanan veri',
			callTo: 'Hedef',
			callValue: 'Değer'
		},
		/** A batch's call, before its row's label ("Çağrı 2 · Hedef"). */
		compareCall: (n: number) => `Çağrı ${p.number(n)}`,
		compareUpgrade:
			'Cüzdanınız hesabınızı akıllı hesaba geçireceğini söylüyorsa, toplu çağrıyı bu yolla çalıştırır. Bu geçiş hesabınızda ayrı bir değişikliktir; bu isteğin parçası değildir.',
		notSet: 'belirtilmedi'
	},
	report: {
		stale:
			'Bu sonuç üretildikten sonra istek ya da ayarlar değişti. Güncellemek için yeniden inceleyin.',
		classification: 'Sınıflandırma',
		classificationPrefix: 'Sınıflandırma: ',
		copyLink: 'Bağlantıyı kopyala',
		linkCopied: 'Bağlantı kopyalandı',
		atBlock: (n: string) => `Geçmişteki ${p.number(Number(n))} numaralı blokta simüle edildi`,
		atTx: (hash: string) =>
			`${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash} işleminden hemen önceki durumda simüle edildi`,
		atClear: 'Geçmiş bloğu kaldır ve en son durumda yeniden çalıştır',
		sections: 'Rapor bölümleri',
		part: {
			signing: 'Ne imzalıyorsunuz',
			sent: 'Ne gönderildi',
			now: 'Şimdi ne yapıyor',
			later: 'Sonradan başkalarına neye izin veriyor',
			unknown: 'Neler bilinmiyor',
			evidence: 'Dayanak'
		},
		/** Before the basis chip that the next rows share. */
		nextShare: (n: number) => `Sonraki ${p.number(n)} satırın dayanağı:`,
		stillChecking: (sections: string[]) =>
			`Hâlâ kontrol ediliyor: ${sections.join(' · ')}. Bölümler, yanıtları geldikçe doluyor.`,
		factsFromRequest: 'İstekten okunan olgular',
		whatIsSigned: 'Ne imzalanıyor',
		notComputed: 'Hesaplanmadı (aşağıya bakın).',
		descriptorSays: 'ERC-7730 tanımlama dosyasının söyledikleri',
		noRendering: 'Gösterim yok.',
		seeWhy: 'Nedenini dayanakta görün',
		inferences: 'Çıkarımlar (kesin değil)',
		effects: 'Etkiler (isteğin yaptıkları)',
		simulation: 'Simülasyon',
		nowEmpty:
			'Bu rapor bu istek için hiçbir etki listelemiyor ve bir simülasyonu da yok. Bu, isteğin hiçbir şey yapmadığı anlamına gelmez: “Neler bilinmiyor” bölümüne bakın.',
		permissions: 'Verilen izinler',
		noneInterpreted: 'Hiçbiri yorumlanmadı: belirlenemeyenler için aşağıya bakın.',
		chainShows: 'Zincirin bu imza hakkında gösterdikleri',
		hooks: 'Emrin app data belgesindeki hook’lar',
		hookBefore: 'Takastan önce:',
		hookAfter: 'Takastan sonra:',
		/** Followed by the call data's value, then `hookFrom`. */
		hookLine: (gas: string) => `Gaz limiti ${gas}; çağrı verisi`,
		hookFrom: (dapp: string) => `; kaynak: ${dapp}`,
		risks: 'Olası riskler',
		noRisks: 'Bu aşamada hiçbiri bulunamadı. Bu, isteğin güvenli olduğu anlamına gelmez.',
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'Şimdiye kadar hiçbir olası risk listelenmedi.',
				notFinished.length ? `Tamamlanmayanlar: ${notFinished.join('; ')}.` : '',
				notChecked.length ? `Kontrol edilmeyenler: ${notChecked.join('; ')}.` : '',
				'Bu, isteğin güvenli olduğu anlamına gelmez.'
			]
				.filter(Boolean)
				.join(' '),
		unknownLede:
			'Raporun belirleyemediği her şey, tüm bölümlerden toplanarak burada bir arada. Her madde dayanak bölümünde kendi yerinde de görünür.',
		notFinished: 'Henüz tamamlanmadı',
		notCheckedHeading: 'Kontrol edilmedi',
		undetermined: 'Belirlenemeyen, sonuç alınamayan ya da modellenmeyen',
		nothingUnknown:
			'Bu raporda hiçbir bölüm bir şeyi “belirlenemedi” ya da “sonuç alınamadı” olarak işaretlemiyor. Bu, her şeyin bilindiği anlamına gelmez: her bölümün neyi kapsadığına bakın.',
		evidenceLede:
			'Raporun her bölümü burada, Elume çekirdeğinin ürettiği hâliyle ve eksiksiz yer alır. Yukarıdaki her ifade bunlardan birinden gelir.',
		expandAll: 'Tümünü aç',
		collapseAll: 'Tümünü kapat',
		request: 'İstek',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				p.count(facts, { one: 'olgu', other: 'olgu' }),
				risks > 0 ? p.count(risks, { one: 'olası risk', other: 'olası risk' }) : '',
				effects > 0 ? p.count(effects, { one: 'etki', other: 'etki' }) : '',
				p.count(inferences, { one: 'çıkarım', other: 'çıkarım' })
			]
				.filter(Boolean)
				.join(' · '),
		showInEvidence: 'Dayanakta göster: ',
		notRun: {
			noChainChecked: 'Kontrol edilmedi: istek bir zincir belirtmiyor.',
			noChainRendered: 'Gösterim oluşturulmadı: istek bir zincir belirtmiyor.',
			noChainSimulated: 'Simüle edilmedi: istek bir zincir belirtmiyor.',
			noChainRead: 'Okunmadı: istek bir zincir belirtmiyor.',
			skippedSimulation: (why: string) => `Simüle edilmedi: ${why}.`,
			skippedChain: (why: string) => `Okunmadı: ${why}.`,
			hint: 'Yukarıya bir zincir kimliği girin ve yeniden inceleyin.',
			hintEmbed: 'İstekle birlikte bir zincir kimliği iletin.'
		},
		panel: {
			signature: 'Bu imzanın izin verdikleri',
			simulation: 'Simülasyon',
			chain: 'Zincirden okunanlar',
			appData: 'Emrin app data belgesi',
			readable: (title: string) => `ERC-7730 · ${title}`
		}
	},
	findings: {
		risks: 'Olası riskler',
		noRisks: 'Bu aşamada hiçbiri bulunamadı. Bu, isteğin güvenli olduğu anlamına gelmez.',
		effects: 'Etkiler (isteğin yaptıkları)',
		inferences: 'Çıkarımlar (kesin değil)',
		factsContract: 'Bu sözleşme için belirlenen olgular',
		factsDescriptor: 'Tanımlama dosyasına dair olgular',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				p.count(facts, { one: 'olgu', other: 'olgu' }),
				risks > 0 ? p.count(risks, { one: 'olası risk', other: 'olası risk' }) : '',
				inferences > 0 ? p.count(inferences, { one: 'çıkarım', other: 'çıkarım' }) : ''
			].filter(Boolean),
		notCheckedContract:
			'Kontrol edilmedi: istek bir zincir belirtmiyor. Yukarıya bir zincir kimliği girin ve yeniden inceleyin.',
		notRenderedReadable:
			'Gösterim oluşturulmadı: istek bir zincir belirtmiyor. Yukarıya bir zincir kimliği girin ve yeniden inceleyin.',
		readableMeta: (intent: string) => `“${intent}” · tanımlama dosyasının anlatımı`,
		noRendering: 'Gösterim yok'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'Ne imzalanıyor',
				grants > 0 ? p.count(grants, { one: 'izin', other: 'izin' }) : '',
				chain ? 'zincirden okunanlar' : '',
				appData ? 'emrin app data belgesi' : '',
				unknowns ? 'belirlenemeyenler' : ''
			].filter(Boolean),
		signed: 'Ne imzalanıyor',
		notComputed: 'Hesaplanmadı (aşağıya bakın).',
		grants: 'Verilen izinler',
		noneInterpreted: 'Hiçbiri yorumlanmadı: belirlenemeyenler için aşağıya bakın.',
		risks: 'Olası riskler (mesajdan okunan)',
		noRisks: 'Mesajda hiçbiri bulunamadı. Bu, imzalamanın güvenli olduğu anlamına gelmez.',
		chain: 'Zincirden okunanlar (kanıtlanmadı)',
		notRead: (why: string) => `Okunmadı: ${why}.`,
		chainFindings: 'Zincirin bu imza hakkında gösterdikleri',
		nothingStops: 'Zincirde bu imzanın kullanılmasını engelleyen bir şey yok.',
		appData: 'Emrin app data belgesi (imzalanan appData hash’inin işaret ettiği belge)',
		askedOutside: 'Dış bir hizmete yapılan sorgular',
		before: 'Takastan önce',
		after: 'Takastan sonra',
		appRisks: 'Olası riskler (app data belgesinden okunan)',
		undetermined: 'Belirlenemedi',
		effects: 'İzin verilen çağrının etkileri (ne yaptığı; kendi başına bir risk değil)',
		unknowns: 'Burada belirlenemeyenler',
		nothingListed: 'Listelenen bir şey yok.'
	},
	simulation: {
		notSimulated: 'Simüle edilmedi',
		notSimulatedNoChain: 'Simüle edilmedi: zincir belirtilmedi',
		skipped: (why: string) => `Simüle edilmedi: ${why}.`,
		noChain:
			'Simüle edilmedi: istek bir zincir belirtmiyor. Yukarıya bir zincir kimliği girin ve yeniden inceleyin.',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'Nasıl çalıştı',
				p.count(observed, { one: 'bakiye değişikliği', other: 'bakiye değişikliği' }),
				p.count(movements, { one: 'token olayı', other: 'token olayı' }),
				storage > 0
					? p.count(storage, { one: 'depolama değişikliği', other: 'depolama değişikliği' })
					: '',
				created > 0
					? p.count(created, { one: 'oluşturulan sözleşme', other: 'oluşturulan sözleşme' })
					: ''
			]
				.filter(Boolean)
				.join(' · '),
		howItRan: 'Nasıl çalıştı',
		problems: 'Gözlenen sorunlar',
		noProblems: 'Bu çalıştırmada hiçbiri gözlenmedi.',
		observed: 'Bakiye değişiklikleri (simüle edilen durumda gözlenen)',
		noObserved: 'Bakiye değişikliği gözlenmedi.',
		movements: 'Token hareketleri (token sözleşmelerinin kaydettiği olaylara göre)',
		noMovements: 'Standart token olayı yok.',
		storage: 'Depolama değişiklikleri (simüle edilen durumda)',
		created: 'Oluşturulan sözleşmeler (simülasyonda)',
		heuristics: 'Sezgisel kontroller (bakmaya değer kalıplar, bulgu değil)',
		noHeuristics: 'Hiçbir kalıp eşleşmedi. Bu, isteğin güvenli olduğu anlamına gelmez.',
		unsupported: 'Simüle edilmeyenler ya da yaklaşık hesaplananlar',
		noUnsupported: 'Aşağıda belirtilen sınırların ötesinde bir şey yok.',
		inferences: 'Varsayımlar ve bir simülasyonun kesin olarak söyleyemeyecekleri',
		col: {
			account: 'Hesap',
			asset: 'Varlık',
			change: 'Değişim',
			readFrom: 'Okunduğu yer',
			event: 'Olay',
			from: 'Gönderen',
			to: 'Alıcı',
			amount: 'Tutar',
			slot: 'Slot',
			before: 'Önce',
			after: 'Sonra',
			holds: 'İçeriği',
			address: 'Adres',
			how: 'Nasıl',
			result: 'Sonuç'
		},
		you: '(siz)',
		notKnown: 'bilinmiyor',
		notDerived: 'türetilmedi',
		token: 'token',
		from: 'gönderen',
		to: 'alıcı',
		more: 'Simülasyonun dayanağında: depolama değişiklikleri ve oluşturulan sözleşmeler'
	},
	args: {
		standing: {
			Reproduced: {
				label: 'Yeniden üretilen ABI ile çözümlenen argümanlar',
				note: 'Baytlar, sözleşmenin kendi türlerine göre okundu. Çağrının ne yaptığını ise kod belirler.'
			},
			Channel: {
				label: 'Kaynak kodu sağlayıcısının ABI’siyle çözümlenen argümanlar (yeniden üretilmedi)',
				note: 'Türler ve adlar sağlayıcının beyanıdır.'
			},
			Database: {
				label: 'Argümanlar (fonksiyonun veritabanındaki bu imza olduğu varsayılırsa)',
				note: '4byte veritabanından, adlar olmadan: seçici başka bir imzaya ait olabilir.'
			},
			ListedCode: {
				label: 'Elume listesinde bu adreste kayıtlı protokolün arayüzüyle çözümlenen argümanlar',
				note: 'Buradaki kod o protokol için kayıtlı olan koddur; bu yüzden onun arayüzü geçerlidir.'
			}
		},
		none: 'Argüman yok.',
		name: 'Ad',
		type: 'Tür',
		value: 'Değer'
	},
	rendering: {
		standing: {
			Attested: {
				label: 'Tanımlama dosyasının anlatımı, güvendiğiniz bir denetçinin tasdikiyle',
				note: 'Tasdik tanımlama dosyasına kefil olur; bu isteğe ya da sonucuna değil.'
			},
			Unattested: {
				label: 'Önizleme: tanımlama dosyasının anlatımı (güvendiğiniz bir denetçinin tasdiki yok)',
				note: 'Herkes kayıt deposuna (registry) bir tanımlama dosyası gönderebilir. Bunu bir beyan olarak okuyun.'
			},
			Template: {
				label: 'Çıkarım: fonksiyon seçicisine göre seçilen Elume ERC-20 şablonu',
				note: 'Sözleşmenin standart bir token gibi davrandığı doğrulanmadı.'
			}
		}
	},
	form: {
		request: 'Cüzdandan kopyalanan bir işlem, imza isteği ya da EIP-7702 yetkilendirmesi',
		placeholder:
			'Cüzdanınızın imzalamanızı istediği şeyi (bir işlem, bir imza isteği, bir EIP-7702 yetkilendirmesi) ya da bir işlem hash’ini veya blok gezgini bağlantısını yapıştırın',
		local:
			'Cüzdan bağlantısı yok, anahtar yok. “İncele”, isteğin adreslerini ve çağrısını listelenen hizmetlere gönderir',
		examplesLink: 'Örnekler →',
		/**
		 * How to copy the request out of a wallet. Each wallet's own Turkish label, verbatim from its
		 * locale file (MetaMask extension and Mobile, Rabby extension and Mobile, Rainbow extension and
		 * Mobile, 26 Nov 2026), then its English label in brackets: a reader may run it in either
		 * language. Safe{Wallet} has only English labels.
		 */
		guide: {
			ask: 'İsteği cüzdanımdan nasıl kopyalarım?',
			sent: 'İşlem zaten gönderildiyse işlem hash’ini ya da bir blok gezginindeki (Etherscan, Blockscout, OKLink…) sayfasının bağlantısını yapıştırın. Elume işlemi zincirden okur; bloğa eklenmeden hemen önceki duruma göre ya da şimdi gönderiliyormuş gibi açıklar.',
			hide: 'Gizle',
			pick: 'Cüzdanınız',
			transaction: 'İşlem',
			signature: 'İmza',
			missing: 'Kopyada olmayanlar:',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'Sağ üstteki kaydırıcı simgesine tıklayın (“Gelişmiş bilgileri göster”, İngilizce arayüzde “Show advanced details”); bu ayar sonraki işlem ekranlarında da açık kalır.',
						'“Veri” (“Data”) bölümüne kaydırın.',
						'“Veri” satırındaki kopyalama simgesine tıklayın: çağrı verisinin (calldata) tamamı kopyalanır (MetaMask bir çağrıyı çözümleyemezse veri “On Altılı” (“Hex”) altında görünür). Buraya yapıştırın.',
						'Gönderildiği adres: “Etkileşimde” (“Interacting with”) altındaki adrese, ardından “Adresi panoya kopyala” (“Copy address to clipboard”) seçeneğine tıklayın.'
					],
					sig: [
						'“Mesaj” (“Message”) satırındaki kopyalama simgesine tıklayın (satır daraltılmış olsa da görünür).',
						'Yapılandırılmış veri: EIP-712 nesnesinin tamamı (domain, types, primaryType, message) kopyalanır. Buraya yapıştırın.',
						'Düz mesaj (personal_sign): çözümlenmiş metin kopyalanır; görünmez karakterler \\uXXXX olarak yazılır, bu yüzden her zaman birebir baytlar değildir. “Giriş talebi” (“Sign-in request”) ekranında ise özgün metin değil, ayrıştırılmış alanlar (JSON) kopyalanır.'
					],
					missing:
						'Bir işlemin kopyası yalnızca çağrı verisidir. Gönderildiği adres ve ağ kopyada yok: Elume önce adresi (4. adım onu kopyalar), sonra ağı sorar. İşlemle birlikte gönderilen yerel coin miktarı da kopyada yok ve burada bunun için bir alan bulunmuyor: miktarı cüzdanın ekranından okuyun. Toplu (EIP-7702) bir işlemin en üst düzeyde “Veri” alanı yoktur: her çağrının kendi “Veri” alanı vardır.'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: [
						'“Gelişmiş bilgiler” (“Advanced details”) satırına dokunun.',
						'“Gelişmiş bilgiler” sayfasında “Veri” (“Data”) satırındaki kopyalama simgesine dokunun. Buraya yapıştırın.'
					],
					sig: [
						'“Mesaj” (“Message”) satırına dokunun.',
						'“Mesaj” sayfasının üstündeki kopyalama simgesine dokunun: yapılandırılmış veri, sitenin gönderdiği hâliyle kopyalanır. Buraya yapıştırın.'
					],
					missing:
						'Bir işlemin kopyası yalnızca çağrı verisidir: Elume gönderildiği adresi ve ağı sorar; işlemle birlikte gönderilen yerel coin miktarı kopyada yok ve burada bunun için bir alan bulunmuyor. EIP-7702 işleminde “Veri” satırı yoktur; toplu bir işlemde her çağrının kendi “Veri” satırı görünür.'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'İşlem kartının sağ üstündeki “Hamı Görüntüle >” (“View Raw >”) seçeneğine tıklayın.',
						'DATA sekmesi işlemin tamamını gösterir (chainId, from, to, value, data ve Rabby tarafından belirlenen nonce ile gaz); HEX sekmesi yalnızca çağrı verisini gösterir.',
						'Açılır pencerede kopyalama düğmesi yok: DATA metnini seçip kopyalayın ve buraya yapıştırın.'
					],
					sig: [
						'Yapılandırılmış veri: “Imzalı Tip Verileri” (“Sign Typed Data”) başlığının yanındaki kopyalama simgesine tıklayın; sitenin gönderdiği veri birebir kopyalanır.',
						'Metin: “Metni İmzala” (“Sign Text”) yanındaki kopyalama simgesi çözümlenmiş metni kopyalar; “Hamı Görüntüle >” → DATA ham parametreyi gösterir (genellikle onaltılık).',
						'Buraya yapıştırın.'
					],
					missing:
						'DATA işlemin tamamını içerir (nonce ve gaz, Rabby tarafından belirlenen değerlerdir). Yalnızca HEX kopyalanırsa elinizde sadece çağrı verisi olur: Elume bu durumda gönderildiği adresi ve ağı sorar; tutar da kopyada yer almaz.'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: [
						'“Ham Veri Görüntüle” (“View Raw”) seçeneğine dokunun.',
						'DATA üzerindeki kopyalama simgesine dokunun (işlemin tamamı; HEX yalnızca çağrı verisidir) ve buraya yapıştırın.'
					],
					sig: [
						'İsteğin başlığı “Tipli Veriyi İmzala” (“Sign Typed Data”) ya da “Metni İmzalayın” (“Sign Text”) olur.',
						'“Ham Veri Görüntüle” seçeneğine, ardından DATA üzerindeki kopyalama simgesine dokunun ve buraya yapıştırın.'
					],
					missing:
						'DATA işlemin tamamını içerir (nonce ve gaz, Rabby tarafından belirlenen değerlerdir). Yalnızca HEX kopyalanırsa elinizde sadece çağrı verisi olur: Elume bu durumda gönderildiği adresi ve ağı sorar; tutar da kopyada yer almaz.'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'İşlemi kuyrukta (ya da “Review details” adımında) açın ve “Transaction details” bölümünü genişletin.',
						'“JSON” sekmesinde SafeTx alanları bir kopyalama düğmesiyle birlikte yer alır: kopyalayıp buraya yapıştırın.',
						'“Data” sekmesi To, Value, Data (kopyalama düğmesiyle), Operation (“0 (call)” / “1 (delegate call)”) ve Nonce alanlarını listeler.',
						'“Hashes” sekmesinde “Domain hash”, “Message hash” ve “safeTxHash” bulunur, her biri kopyalanabilir: bunları Adım ⑤’te karşılaştırın.'
					],
					sig: [
						'Zincir dışı bir mesaj: “Message:” yanındaki kopyalama düğmesine tıklayın. Buraya yapıştırın.',
						'“SafeMessage details” bölümünde “SafeMessage hash”, “Domain hash” ve “Message hash” görünür: bunları Adım ⑤’te karşılaştırın.'
					],
					missing:
						'JSON yalnızca SafeTx alanlarıdır: Safe hesabının adresi ve ağ kopyada yok. (Safe{Wallet} arayüzü yalnızca İngilizcedir.)'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'“Veri” (“Data”) sekmesini açın (“Genel Bakış / Detaylar / Veri” sekmelerinden biri).',
						'“Kopyala” (“Copy”) düğmesine tıklayın: çağrı verisi kopyalanır. Buraya yapıştırın.'
					],
					sig: [
						'Eklenti: “Genel Bakış” (“Overview”) sekmesindeki kopyalama düğmesine tıklayın.',
						'Mobil: “Mesaj” (“Message”) kartında “Kopyala” düğmesi var. Buraya yapıştırın.'
					],
					missing:
						'Bir işlemin kopyası yalnızca çağrı verisidir: Elume gönderildiği adresi ve ağı sorar; işlemle birlikte gönderilen yerel coin miktarı kopyada yok ve burada bunun için bir alan bulunmuyor. Rainbow Mobile uygulamasında işlemler için ham çağrı verisi görünümü yoktur.'
				}
			},
			other: {
				name: 'Başka bir cüzdan',
				says: [
					'Bu kılavuz yalnızca yukarıdaki cüzdanları kapsar; bunların kopyalama düğmeleri kendi kodlarında kontrol edildi. Cüzdanınız bir isteği kopyalamanın hiçbir yolunu sunmuyorsa Elume isteği siz imzalamadan önce okuyamaz.',
					'Yine de yapılabilecek olan: işlem gönderildikten sonra işlem hash’ini ya da blok gezginindeki sayfasını buraya yapıştırın.',
					'Bir site ya da biri söyledi diye tarayıcınızın konsoluna asla kod yapıştırmayın: cüzdan boşaltma vakalarının çoğu böyle başlar.'
				],
				docs: 'Geliştiriciler için: bir isteği kendi bilgisayarınızda yakalama'
			}
		},
		advanced: 'Gelişmiş ayarlar',
		set: {
			chain: (id: string) => `zincir kimliği ${id}`,
			at: 'belirli bir andaki durum',
			rpc: 'kendi RPC’niz',
			trust: 'sağlayıcının doğrulaması kabul ediliyor',
			auditors: 'güvendiğiniz denetçiler',
			appData: 'emrin app data belgesi'
		},
		contractChecks: 'Sözleşme kontrolleri',
		at: 'Bir bloktaki ya da bir işlemden hemen önceki durum (isteğe bağlı; boş bırakılırsa en son durum)',
		atPlaceholder: 'latest, bir blok numarası ya da bir işlem hash’i',
		atByMoment:
			'Hash’iyle girilen bir işlemde bu ayar kullanılmaz: durumu, raporun üstünde gösterilen an belirler.',
		rpc: 'İsteğin zinciri için kendi RPC’niz (isteğe bağlı)',
		verify: 'Kaynak kodu doğrulaması',
		verifyBrowser: 'bu tarayıcıda derleyerek',
		verifyTrust: 'derlemeden: Sourcify ya da Blockscout doğrulaması kabul edilir',
		descriptors: 'ERC-7730 tanımlama dosyaları',
		auditors: 'Güvendiğiniz denetçiler (adresler, isteğe bağlı; ERC-8176)',
		auditorsHint:
			'Varsayılan olarak hiçbir denetçiye güvenilmez. Denetçi belirtilmezse her tanımlama dosyası önizleme olarak gösterilir.',
		appDataLegend: 'Bir CoW emrinin app data belgesi (emrin taşıdığı belge)',
		appData: 'App data belgesi (imza isteyen sayfa gösteriyorsa; isteğe bağlı)',
		appDataHint:
			'Belge yalnızca keccak256 değeri emrin imzalanan appData değeriyle aynıysa kullanılır. Değilse CoW hizmetine yalnızca bu hash gönderilir; gelen yanıt da ancak aynı hash’i veriyorsa kullanılır.',
		inspect: 'İncele',
		clear: 'Temizle'
	},
	inspect: {
		title: 'İmza isteği incelemesi',
		metaTitle: 'İmza isteği incelemesi · Elume',
		badLink:
			'Bu bağlantıdaki istek okunamadı: #r= sonrasındaki kısım bozuk ya da eksik. Bunun yerine isteğin kendisini yapıştırın.',
		description:
			'Bir imza isteğini yapıştırın; ne yaptığını, başkalarına neye izin verdiğini ve neyin bilinmediğini görün. Her ifadenin yanında nasıl bilindiği yazar.'
	},
	privacy: {
		metaTitle: 'Verileriniz nereye gidiyor · Elume',
		title: 'Verileriniz nereye gidiyor',
		description:
			'Bir isteği incelerken tarayıcınızda ne kalır; sayfanın ya da sunucunun bağlandığı her hizmet ve her birine tam olarak ne gönderilir.',
		lede: 'Elume cüzdanınıza hiçbir zaman bağlanmaz ve anahtarlarınıza hiçbir zaman ihtiyaç duymaz. Yapıştırdığınız içerik “İncele” düğmesine basana kadar bu sayfada kalır; bastığınızda, içinde adı geçenler zinciri, sözleşmeleri ve listeleri okumak için gönderilir. Kim neyi alıyor:',
		summary: (data: string) => [
			'“İncele” düğmesine basmadan önce, Elume sayfa istatistikleri (tj.appsdata.org): açtığınız her sayfa için bir görüntüleme kaydı (# işaretinden sonraki kısım olmadan sayfa adresi, başlık, yönlendiren sayfa, dil, ekran boyutu); yapıştırdığınız içerik hiçbir zaman buna dahil değildir. Kapatma düğmesi aşağıdadır.',
			'“İncele” düğmesine bastığınızda, Elume aktarma sunucusu (bu site; istekleri Alchemy’ye iletir): işlemdeki adresler için zincir okumaları ve simülasyon için işlemin tamamı (from, to, value, çağrı verisi); işlem hash’i verdiyseniz yalnızca hash.',
			'“İncele” düğmesine bastığınızda, Sourcify ve Blockscout: işlemdeki adresler (sözleşme kaynak kodları, adlar, adres profilleri); GoPlus: düğmesi açık olduğu sürece raporun adını verdiği en fazla dört adres.',
			`“İncele” düğmesine bastığınızda, ${data}: zincir kimliği ve token adresleri (adlar, logolar); açık bıraktığınız listeler (GitHub, Uniswap) bütün olarak, günde en fazla bir kez ve isteğe ait hiçbir şey içermeden indirilir.`,
			'Yalnızca siz istediğinizde: yapay zekâ açıklaması (openrouter.ai, Elume sunucusu üzerinden) ve giriş (sub3.dev). Sunucuların tam listesi bu sayfanın sonundadır.'
		],
		analytics:
			'İstatistikler (Rybbit; sunucu: `tj.appsdata.org`) yalnızca elume.dev sitesinde yüklenir, `/embed` içinde hiçbir zaman yüklenmez ve yalnızca sayfa görüntülemelerini sayacak şekilde ayarlıdır: Elume yüklemeden önce bu ayarı kontrol eder, ayar farklıysa yüklemez. Oturum kaydı betik etiketinde kapalıdır ve sayfanın güvenlik politikasıyla da engellenir. Betik bu tarayıcıda rastgele bir ziyaretçi kimliği saklar (localStorage `rybbit-visitor-id`). Tarayıcınız Global Privacy Control ya da Do Not Track gönderiyorsa hiçbir şey yüklenmez; göndermiyorsa, istatistikleri bu tarayıcıda kapatmak için aşağıdaki düğmeyi kapatın.',
		countViews: 'Sayfa görüntülemelerim Elume istatistiklerinde sayılsın (bu tarayıcı)',
		countViewsOff: 'Kapalı: bu tarayıcı bundan sonra sayfa görüntüleme kaydı göndermez.',
		staysTitle: 'Sayfada kalanlar',
		stays: [
			'Rapor bu tarayıcıda hesaplanır. Yapıştırdığınız şey yalnızca bu sekmede tutulur (sayfa yenilense de kalır, sekme kapanınca gider).',
			'Bir rapor bağlantısı (`/inspect#r=…`) isteği `#` işaretinden sonra taşır: tarayıcılar bu kısmı hiçbir zaman bir sunucuya göndermez.',
			'Elume hiçbir zaman özel anahtarınıza ya da kurtarma ifadenize ihtiyaç duymaz; incelemek için cüzdanınızdan hiçbir şey istenmez. Giriş yapmak (isteğe bağlı) tek bir mesaj imzalamaktır.',
			'Site, saat diliminizi bu tarayıcıda bir çerezde saklar (`elume.tz`; yalnızca dilimin adı, örneğin `Europe/Berlin`); sunucunun yazdığı saatler sizin diliminizde olsun diye her sayfa isteğiyle gönderilir. Seçtiğiniz dil localStorage içinde (`elume.lang`) tutulur; tek amacı, sitenin size başka bir dil önermeyi bırakmasıdır.'
		],
		rpcTitle: 'Zincirin okunması',
		rpc: 'Zinciri okumak için sayfa, çağrıyı (gönderen, alıcı, değer, çağrı verisi) bir RPC düğümüne gönderir: varsayılan olarak Elume ara sunucusuna. Gelişmiş ayarlar altında kendi düğümünüzü belirlediyseniz önce ona sorulur; o başarısız olursa Elume ara sunucusuna, ardından herkese açık düğümlere sorulur.',
		ownRpc: 'Önce kendi RPC düğümünüze sorulsun',
		listsTitle: 'Adres listeleri ve GoPlus',
		listsLede:
			'Bu ayarlar bu tarayıcıdaki her inceleme için geçerlidir ve tarayıcıda saklanır (localStorage). Bir liste bütün olarak ve günde en fazla bir kez indirilir: listenin sunucusu IP adresinizi görür, istekle ilgili hiçbir şeyi görmez. Kapatılan bir liste indirilmez ve rapor adresleri o listeyle karşılaştırmaz.',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: 'Token listesi; yayıncı: Uniswap Labs. Tokenlara ad verir (sembol, ondalık basamak). Kaynak: tokens.uniswap.org.'
			},
			'safe-deployments': {
				name: 'Safe sözleşmeleri',
				what: 'Beyaz liste; yayıncı: Safe. Safe sözleşmelerinin kendi adresleri. Kaynak: GitHub.'
			},
			'uniswap-deployments': {
				name: 'Uniswap sözleşmeleri',
				what: 'Beyaz liste; yayıncı: Uniswap Labs. Her zincirdeki Uniswap sözleşmeleri. Kaynak: GitHub; zincir kimliği dosya adında yazar.'
			},
			ofac: {
				name: 'OFAC yaptırımları',
				what: 'Kara liste; yayıncı: 0xB10C. Yaptırım uygulanan adresler; her gece ABD Hazine Bakanlığı listesinden üretilir. Kaynak: GitHub.'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: 'Kara liste; yayıncı: ScamSniffer. Kötüye kullanım bildirilen adresler; dosya Şubat 2024 tarihinden beri değişmedi. Kaynak: GitHub.'
			}
		} as Record<string, { name: string; what: string }>,
		goplus: {
			name: 'GoPlus adres güvenlik kontrolü',
			what: 'API anahtarı gerektirmeden yanıt veren, kaynak kodu açık olmayan bir hizmet; yanıtı GoPlus beyanı olarak gösterilir. Varsayılan olarak açık.',
			sent: 'Bu ayar açıkken, profili çıkarılan her adres zincir kimliğiyle birlikte api.gopluslabs.io adresindeki GoPlus hizmetine gönderilir: raporun özetinde adı geçen adresler ve kısıtlı bir Seaport emrinin bölgesi (zone), inceleme başına en fazla dört adres. İmzalayanın kendi hesabı ve bir sözleşmeyi oluşturan adres hiçbir zaman gönderilmez.'
		},
		tokenList: {
			label: 'Kendi token listeniz',
			hint: 'Uniswap Token Lists biçimindeki bir listenin https URL’si. Tarayıcınız listeyi günde en fazla bir kez indirir; listenin sunucusu IP adresinizi görür, istekle ilgili hiçbir şeyi görmez.',
			invalid: 'Kaydedilmedi: URL https:// ile başlamalı ve bir sunucu adı içermeli.',
			save: 'Kaydet',
			remove: 'Kaldır'
		},
		profiles:
			'Adres profilleri için bir ayar yoktur: profili çıkarılan her adres zincirin Blockscout sunucusuna, profili çıkarılan her sözleşme Sourcify hizmetine gider (aşağıdaki tabloya bakın).',
		saved: 'Kaydedildi. Bir sonraki incelemeden itibaren geçerli.',
		hostsTitle: 'Sitenin ya da bir incelemenin bağlanabileceği her hizmet',
		hosts:
			'Sunucunun `/api/v1/config` adresinde yayımladığı listenin aynısı: kodda tek bir yerde tutulur ve motorun gerçekte bağlandığı sunucularla karşılaştırılarak test edilir.',
		cols: { host: 'Sunucu', use: 'Ne için', sends: 'Ne gönderilir', when: 'Ne zaman, nereden' },
		side: {
			browser: 'tarayıcınız',
			server: 'Elume sunucusu',
			both: 'tarayıcınız ya da Elume sunucusu'
		} as Record<string, string>,
		aiTitle: '“Sade bir dille açıkla”',
		ai: (provider: string, writer: string, verifier: string) =>
			`“Sade bir dille açıkla”, raporu (adresinizi ve çağrı verisini içerir) Elume sunucusuna gönderir; sunucu raporu ${provider} hizmeti üzerinden açıklamayı yazan modele (${writer}) ve açıklamayı kontrol eden modele (${verifier}) iletir.`,
		aiOff: 'Bu sunucu sade dilde açıklama sunmuyor.',
		aiUnknown:
			'Sunucunun ayarları alınamadı; bu yüzden bu sayfa “Sade bir dille açıkla” özelliğinin hangi modelleri kullandığını söyleyemiyor.',
		aiCache:
			'Doğrulanmış açıklama satırları sunucuda en fazla 7 gün önbellekte tutulur; anahtar olarak dayanağın hash’i kullanılır, hesap kimliği tutulmaz.',
		csp: 'Sayfanın içerik güvenlik politikası bu sunuculara bağlantıları kısıtlamaz: bu liste sayfanın ne yaptığını söyler, neyin engellendiğini değil.'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: 'Sınırsız token harcama izni',
				blurb:
					'Curve ön yüzünün ele geçirildiği saldırı sırasında (Ağustos 2022) imzalanan USDC harcama izni (approve); zincirin şu anki durumunda simüle edildi.'
			},
			'permit2-approve': {
				title: 'Bilinmeyen bir adrese Permit2 harcama izni',
				blurb:
					'USDC için Permit2.approve: bir test adresine, mümkün olan en yüksek tutarda ve süresi dolmayan bir izin.'
			},
			'uniswapx-order': {
				title: 'UniswapX emri',
				blurb: 'Permit2 ile imzalanmış ve ana ağda gerçekleşmiş gerçek bir V2 Dutch emri.'
			},
			'cow-hooks': {
				title: 'Hook içeren CoW emri',
				blurb:
					'App data belgesinde hook’ların adı geçen gerçek bir CoW Protocol emri; belge hash’iyle getirilir.'
			},
			eip7702: {
				title: 'EIP-7702 yetki devri',
				blurb:
					'29 baytlık bir sözleşmeye yetki devri yapan bir hesap; işlem, bloktaki kendi yerinde simüle edildi.'
			},
			userop: {
				title: 'ERC-4337 kullanıcı işlemi',
				blurb: 'USDC gönderen bir akıllı hesap; işlemin imzasını hesap kabul etmiyor.'
			},
			'safe-multisend': {
				title: 'Safe işlemi',
				blurb:
					'Bir sahibin imzaladığı hâliyle gerçek bir Safe{Wallet} toplu işlemi (MultiSend); ana ağdaki yürütülmesinden yeniden oluşturuldu.'
			},
			'personal-sign': {
				title: 'Ethereum ile giriş (Sign-In with Ethereum)',
				blurb: 'personal_sign ile imzalanan bir giriş mesajı (EIP-4361 biçimi).'
			}
		}
	},
	landing: {
		metaTitle: 'Elume · Ne imzaladığınızı anlayın',
		description:
			'Elume, Ethereum imza isteklerini, her biri nasıl bilindiğiyle etiketlenmiş ifadelerle açıklar: ne imzaladığınızı, bunun başkalarına neye izin verdiğini ve neyin bilinmediğini. İmzalayıp imzalamamanız gerektiğini hiçbir zaman söylemez.',
		title: 'Ne imzaladığınızı anlayın.'
	},
	ai: {
		auto: 'Otomatik açıkla',
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? 'Otomatik olarak açıklandı' : 'Yapay zekâ açıklaması otomatik olarak çalıştı'}${billed && n ? `; yalnızca bir açıklama hazırlandığında ${pts(n)} kullanılır` : ''}`,
		askEachTime: 'Bunun yerine her seferinde sor',
		dismiss: 'Otomatik açıklamaya devam et (bu notu gizle)',
		no: 'Hayır',
		gate: {
			line: (n: number | null) =>
				n
					? `Yapay zekâ açıklaması için giriş gerekir · istek başına ${pts(n)}`
					: 'Yapay zekâ açıklaması için giriş gerekir',
			go: 'Giriş yap ve açıkla',
			details: 'Ayrıntılar',
			points: [
				'sub3.dev sitesinde cüzdanınızla bir giriş mesajı imzalarsınız; bunun hiçbir ücreti yoktur',
				'Bu rapor (adresiniz dahil) Elume sunucusuna ve yapay zekâ modellerine gönderilir',
				'Tarayıcıdaki diğer her şey ücretsizdir, giriş gerekmez'
			],
			privacy: 'Verileriniz nereye gidiyor'
		},
		costTag: (n: number) => pts(n),
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) =>
			`Gönderilenler: adresinizi ve çağrı verisini içeren bu rapor (anahtarlarınız hiçbir zaman gönderilmez). Rapor Elume sunucusuna gider; sunucu onu ${ai?.provider ? `${ai.provider} hizmeti üzerinden ` : ''}${ai?.writer ? `açıklamayı yazan modele (${ai.writer})` : 'açıklamayı yazan modele'} ve ${ai?.verifier ? `açıklamayı kontrol eden modele (${ai.verifier})` : 'açıklamayı kontrol eden modele'} iletir.`,
		sendGo: 'Gönder ve açıkla',
		signin: {
			what: 'Giriş sub3.dev üzerinden yapılır (Elume giriş ve ödeme için sub3 hizmetini kullanır): cüzdanınız imzalamanız için tek bir giriş mesajı gösterir; bu imzayı önce buraya yapıştırıp inceleyebilirsiniz. Giriş yapmak ücretsizdir.',
			window:
				'Düğme sub3.dev sitesinde yeni bir pencere açar. Giriş yaptıktan sonra buraya dönersiniz ve açıklama başlar.',
			cost: (n: number) =>
				`Bir isteğin sade dille açıklaması ${pts(n)} kullanır (puanlar bir planla birlikte verilir); açıklama hazırlanmazsa puan kullanılmaz.`,
			free: 'Tarayıcıda incelemek ücretsizdir ve giriş gerektirmez.',
			go: 'sub3 ile giriş yap ve açıkla',
			back: 'sub3 ile giriş yapıldı: açıklama başlıyor.'
		},
		cancel: 'Vazgeç',
		waiting: 'Raporun tamamlanması bekleniyor…',
		noPoints:
			'Puanınız kalmadı. Bir puan paketi satın alın ya da planınızın bir sonraki dönemini bekleyin.',
		noPlan: (frozen: number) =>
			`Etkin bir planınız yok. Puanlar yalnızca etkin bir planla kullanılabilir; bunun için önce abone olmanız gerekir.${frozen > 0 ? ` Abone olduğunuzda mevcut ${pts(frozen)} yeniden kullanılabilir hâle gelir.` : ''}`,
		subscribe: (price: string) => `Abone ol · aylık ${price}`,
		buy: (price: string) => `Puan paketi satın al · ${price}`,
		yourAccount: 'Hesabınız',
		tooMany: (seconds?: number) =>
			seconds
				? `Çok fazla istek. ${p.number(seconds)} sn sonra yeniden deneyin.`
				: 'Çok fazla istek. Biraz sonra yeniden deneyin.',
		notConfigured: 'Sade dilde açıklama şu anda bu sunucuda kullanılamıyor.',
		noAnswer: 'Elume sunucusundan yanıt yok. İnternet bağlantınızı kontrol edin.',
		retry: 'Yeniden dene',
		ownWording: 'raporun kendi ifadesi',
		recorded: 'Bu yapay zekâ açıklaması vakayla birlikte kaydedildi',
		cost: (n: number) =>
			`Bir isteğin açıklaması ${pts(n)} kullanır; açıklama hazırlanmazsa puan kullanılmaz. Aynı isteği bir gün içinde yeniden açarsanız son sonuç gösterilir ve puan kullanılmaz.`,
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? 'Bu istek için son 24 saat içinde zaten puan kullanılmıştı; bu kez puan kullanılmadı.'
				: c.kind === 'plan' || c.kind === 'pack'
					? `${c.kind === 'plan' ? 'Planınızdan' : 'Bir puan paketinden'} ${pts(c.points)} kullanıldı${typeof c.left === 'number' ? `; ${pts(c.left)} kaldı` : ''}.`
					: ''
	},
	sandbox: {
		badge: 'Test ortamı (sandbox) — test parası',
		hint: 'Faturalandırma sub3 test ortamında (sandbox) çalışır: Arc Testnet ağında test USDC'
	},
	account: {
		metaTitle: 'Hesap · Elume',
		title: 'Hesap',
		lede: 'Tarayıcıda incelemek ücretsizdir ve hesap gerektirmez: istek yapıştırmak, raporun tamamı, simülasyon, dayanak, doğrudan bağlantılar ve gömülü rapor. Hesap yalnızca sade dilde açıklama ve HTTP API için gerekir.',
		yours: 'Hesabınız',
		unavailableTitle: 'Burada kullanılamıyor',
		unavailable: 'Bu sunucuda hesaplar yapılandırılmamış. İncelemek için hesap gerekmez:',
		inspectLink: 'bir isteği inceleyin',
		offTitle: 'Bu sunucuda faturalandırma kapalı',
		off: 'Yerel bir geliştirme kurulumu: API ve açıklamalar, sabit bir geliştirme kimliğiyle açık.',
		signInTitle: 'Giriş',
		signInText:
			'Elume giriş ve ödeme için sub3 hizmetini kullanır. Orada giriş yapmak da bir imzadır: cüzdanınız bir giriş mesajı gösterir; bu mesajı önce buraya yapıştırıp inceleyebilirsiniz. İşlem yok, ücret yok ve Elume hiçbir anahtarı görmez. Oturum bu tarayıcıda en fazla yedi gün tutulur.',
		signIn: 'sub3 ile giriş yap',
		freeNote:
			'Tarayıcınızda incelemek giriş yapmadan ücretsizdir; yapay zekâ açıklaması ve API üzerinden inceleme puan kullanır.',
		signedIn: 'Giriş yapıldı',
		confirming: 'Adres sunucuyla doğrulanıyor…',
		validUntil: (when: number) => `Oturumun geçerlilik sonu: ${d.time(when)}.`,
		refresh: 'Yenile',
		signOut: 'Çıkış yap',
		plan: 'Plan ve puanlar',
		activeUntil: (end: number) => `${d.day(end)} tarihine kadar etkin`,
		ended: (end: number) => `${d.day(end)} tarihinde sona erdi`,
		noPlan: 'Plan yok.',
		balance: (n: number) => `${pts(n)} kaldı`,
		planPart: (n: number, end: number | null) =>
			`Bunların ${p.number(n)} tanesi bu döneme ait plan puanı; ${end ? `süresi ${d.day(end)} tarihinde dolar` : 'süresi dönemle birlikte dolar'}.`,
		frozen: (n: number) =>
			`${pts(n)} daha var; bunlar etkin bir planınız olduğunda kullanılabilir.`,
		rule: (n: number) =>
			`Tarayıcınızda incelemek puan kullanmaz. Bir isteğin yapay zekâ açıklaması ${pts(n)} kullanır; bir isteği API üzerinden incelemek de öyle. Aynı isteği bir gün içinde yeniden açarsanız son sonuç gösterilir ve puan kullanılmaz; yeniden hesaplatırsanız ${pts(n)} daha kullanılır. Açıklama ya da inceleme başarısız olursa puan kullanılmaz.`,
		autoExplain: (n: number) =>
			`Rapor açılınca yapay zekâ açıklaması otomatik başlasın (istek başına ${pts(n)})`,
		pending: 'Bir ödeme hâlâ kesinleşmeyi bekliyor.',
		buyTitle: 'Plan ve puan paketleri',
		buyText: (sandbox: boolean) =>
			`Ödeme, sub3 ödeme sayfası üzerinden USDC ile yapılır${sandbox ? '; test ağında, test USDC ile' : ''}. Ödeme zincirde kesinleştiğinde Elume puanları ekler.`,
		planEyebrow: 'Plan',
		planPoints: (n: number) => `Dönem başına ${pts(n)}`,
		packEyebrow: 'Puan paketi',
		/** After the price ("5 USDC / ay"). */
		perMonth: '/ ay',
		packTitle: (n: string) => `${n} puan`,
		packNeedsPlan: 'Puan paketleri bir plana ek puan yükler: önce abone olun.',
		renew: 'Aboneliği yenile',
		subscribe: 'Abone ol',
		buy: 'Satın al',
		freeTitle: 'Hesapsız ve ücretsiz',
		free: [
			'Her istek için raporun tamamı: sınıflandırma, sözleşmeler ve kaynak kodları, argümanlar, ERC-7730 tanımlama dosyaları, zincirden okunanlar, simülasyon ve belirlenemeyen her şey.',
			'Bir rapora doğrudan bağlantılar (`/inspect#r=…`) ve cüzdanlar ile merkeziyetsiz uygulamalar (dapp) için gömülebilir rapor (`/embed`).',
			'Rapor tarayıcınızda hesaplanır; zincir bir RPC düğümü üzerinden okunur. API için geliştirici belgelerine bakın.'
		],
		docsLink: 'Geliştirici belgeleri',
		apiError: {
			invalid_request: 'Sunucu isteği kabul etmedi.',
			sign_in: 'Yeniden giriş yapın.',
			payment_required: 'Bunun için puan gerekir.',
			not_found: 'Bu sunucuda kullanılamıyor.',
			too_large: 'Rapor gönderilemeyecek kadar büyük.',
			rate_limited: 'Çok fazla istek. Biraz sonra yeniden deneyin.',
			not_configured: 'Bu sunucuda kullanılamıyor.',
			upstream: 'Sunucunun dayandığı bir hizmet yanıt vermedi. Biraz sonra yeniden deneyin.',
			network: 'Sunucudan yanıt yok.',
			other: (status: number) => `Sunucu bir hatayla yanıt verdi (HTTP ${status}).`,
			saidBy: { server: 'sunucunun kendi ifadesi', browser: 'tarayıcının kendi ifadesi' }
		},
		notice: {
			expired: 'Oturumunuzun süresi doldu ya da oturum artık geçerli değil. Yeniden giriş yapın.',
			explainExpired: 'Oturumunuzun süresi doldu. Açıklamak için yeniden giriş yapın.',
			invalid: 'Oturum geçersiz; yeniden giriş yapın.',
			mismatch: 'Giriş bu adres için doğrulanamadı. Yeniden giriş yapın.',
			notConfigured: 'Bu sunucuda giriş yapılandırılmamış.',
			wrongSite: 'Bu bağlantı, bu sunucunun sub3 sitesine gitmiyor.',
			confirmed: 'Ödeme kesinleşti.',
			confirming: 'Ödeme alındı, kesinleşmesi bekleniyor…',
			stillConfirming:
				'Ödeme henüz kesinleşmedi. Bir dakika sonra sayfayı yenileyin: ödeme kesinleşince burada görünür.',
			closed: 'sub3 penceresi süreç tamamlanmadan kapatıldı.',
			cancelled: 'İptal edildi.',
			ignored: 'Bu sayfanın istemediği bir giriş ya da ödeme sonucu yok sayıldı.',
			sub3: 'sub3 süreci tamamlanmadan durdu.',
			sub3By: 'sub3 hizmetinin kendi ifadesi',
			audience: (origin: string, audience: string) =>
				`Bu adres (${origin}) bu sitenin giriş için kullandığı adres değil; giriş yapmak için siteyi ${audience} adresinden açın`
		}
	},
	embed: {
		metaTitle: 'Elume raporu',
		open: 'Elume sitesinde aç',
		waiting: 'Bir istek bekleniyor.',
		waitingHint:
			"İsteği URL parçasında (`#r=…`) ya da `postMessage({ type: 'elume:inspect', request })` ile iletin.",
		foot: 'İmzaladığınızı açıklar, ne yaptığını gösterir.'
	},
	docs: {
		metaTitle: 'Geliştiriciler · Elume',
		description:
			'Yapay zekâ ajanları ve uygulama geliştiricileri için Elume: HTTP API, x402 puan paketleri, gömülebilir rapor, doğrudan bağlantılar ve dayanak modeli.',
		eyebrow: 'Yapay zekâ ajanları ve uygulama geliştiricileri için',
		title: 'Geliştiriciler',
		lede: 'Tek motor, iki giriş yolu: tarayıcıda ücretsiz rapor (gömülü olarak ve doğrudan bağlantıyla da) ve ajanlar ile sunucu tarafı uygulamalar için bir HTTP API. Ajanlar aşağıdakilerin hepsini tek bir istekle `/llms.txt` adresinden, makine tarafından okunabilir şemayı da `/api/v1/openapi.json` adresinden okuyabilir.',
		shortcut: '“İncele” sayfasında incelemeyi başlatmak için ⌘/Ctrl + Enter tuşlarına basın.',
		server: 'Bu sunucu',
		billing: 'faturalandırma',
		billingMode: {
			live: 'canlı',
			sandbox: 'test ortamı',
			off: 'kapalı',
			unconfigured: 'kurulmamış'
		},
		colon: ': ',
		sentenceGap: ' ',
		aiAvailable: 'Yapay zekâ açıklaması',
		available: 'kullanılabilir',
		notConfigured: 'yapılandırılmamış',
		prices: (n: number) => `fiyat: istek başına ${pts(n)}`,
		notAvailable: 'ücretli API burada kullanılamıyor: ',
		onPage: 'Bu sayfada',
		toc: {
			evidence: 'Dayanak modeli',
			deepLink: 'Doğrudan bağlantılar',
			capture: 'Bir isteği yakalama (geliştiriciler)',
			embed: 'Raporun gömülmesi',
			api: 'HTTP API',
			x402: 'Ajan olarak ödeme (x402)',
			errors: 'Hatalar'
		},
		evidenceText:
			'Bir rapor ifadelerden oluşur: olgular (bir etiket ve bir değer) ve bulgular (bir başlık ve bir ayrıntı); bunlar olgular, etkiler, olası riskler, çıkarımlar ve belirlenemeyenler olarak gruplanır. Her biri, nasıl bilindiğini belirten bir `basis` alanı taşır. Hiçbir alanda bir güvenlik hükmü yoktur; bir hüküm türetmeyin.',
		evidencePoints: [
			'En güçlüden en zayıfa: Verified, Rpc, Claim, Simulated, Inference, Inconclusive. Birden fazlasına dayanan bir ifade, en zayıfı kadar değer taşır.',
			'Hâlâ çalışan bir bölüm beklemededir (pending); bekleyen, atlanan ya da kontrol edilmeyen kısımlar belirlenemedi sayılır, hiçbir zaman “yok” değil.',
			'Her rapor ayrıca bir `gist` taşır: Elume çekirdeğinin, isteğin ne yaptığını ve neye izin verdiğini anlatan kendi kısa listesi. Her madde raporun bir ifadesini, o ifadenin dayanağıyla birlikte yeniden söyler.',
			'Bir de `brief`: sade okumanın veri hâli. Her satır, rollerle etiketlenmiş yuvaları ve koşulları olan bir kimliktir. Bir satırın her koşulunu gösterin ya da satırı hiç göstermeyin. Her kimliğin yuvaları ve koşulları: `/api/v1/brief-table.json`.',
			'Yapay zekâ açıklaması bir yeniden anlatımdır: her cümle dayanak kimliklerine (`evidence` içinden `E1`, `E2`, …) atıf yapar, bunlar arasındaki en zayıf dayanağı taşır ve hiçbir şeye atıf yapmıyorsa ya da bir hüküm veriyorsa çıkarılır.'
		],
		deepLinkText:
			'Doğrudan bir rapora bağlantı: `/inspect#r=<base64url JSON>`, içeriği `{ request, chain?, at?, appData? }`. Parçanın kendisi hiçbir zaman bir sunucuya gönderilmez; raporu ziyaretçinin tarayıcısı hesaplar ve zinciri okumak için çağrıyı ve adresleri bir RPC düğümüne (varsayılan olarak Elume ara sunucusu) ve herkese açık kayıtlara gönderir. Bir dil seçmek için yolu o dilin önekiyle başlatın (Türkçe için `/tr/inspect#r=…`). Bir rapordaki “Bağlantıyı kopyala” düğmesi böyle bir bağlantı oluşturur.',
		deepLinkCode: 'Doğrudan bağlantının oluşturulması',
		captureText:
			'Kendi sitesini kendi bilgisayarında, istek kopyalayamayan bir cüzdanla test eden geliştiriciler için: o sayfanın geliştirici konsolunda, sitedeki düğmeye tıklamadan önce aşağıdaki satırı çalıştırın. Bundan sonra sitenin cüzdandan istediği her şey JSON olarak konsola yazılır; eth_sendTransaction, wallet_sendCalls, eth_signTypedData_v4 ya da personal_sign içeren satırı Elume giriş alanına yapıştırın. Bunu yalnızca kontrolü sizde olan bir sitede yapın ve başkasının size gönderdiği kodu asla çalıştırmayın.',
		captureCode: 'Bir sayfanın cüzdandan istediklerini konsola yazdırma',
		captureCaveats: [
			'Bu, cüzdanın imzalayacağını değil, sitenin gönderdiğini gösterir: cüzdan nonce ve gaz değerlerini değiştirebilir.',
			'Konsola hiçbir şey yazılmadıysa site başka bir sağlayıcı nesnesi (EIP-6963) kullanıyor.',
			'“Ağ” (Network) sekmesi cüzdan isteklerini göstermez (bu istekler sayfa içi mesajlaşmayla iletilir): orada görünen bir eth_estimateGas ya da eth_call yalnızca sitenin kendi tahminidir.'
		],
		embedText:
			'`/embed` sayfası raporu sitenin geri kalanı olmadan gösterir; bir cüzdan ya da dapp içindeki iframe için. Raporu son kullanıcının tarayıcısında hesaplar (zinciri bir RPC düğümü üzerinden okur; varsayılan olarak Elume ara sunucusu) ve ücretsizdir. İsteği parçayla (yukarıdaki gibi, `/embed#r=…`) ya da mesajla iletin:',
		embedCode: 'Gömülü rapor ve mesajlar',
		embedTable: {
			message: 'Mesaj',
			direction: 'Yön',
			body: 'İçerik',
			toFrame: 'çerçeveye',
			fromFrame: 'çerçeveden',
			inspect: '`request` (nesne ya da birebir metin), `chain?`, `at?`, `appData?`, `lang?`',
			ready: 'dinlemeye hazır',
			report: '`report`: her bölüm tamamlandığında, Elume çekirdeğinin sonucu düz JSON olarak',
			resize: '`height`, CSS pikseli cinsinden'
		},
		embedNote:
			'Yalnızca gömen pencereden gelen mesajlar okunur; ilk mesaj kaynağı (origin) sabitler ve `elume:report` ile `elume:resize` yalnızca o kaynağa gönderilir. İstek yalnızca URL parçasıyla iletildiyse rapor gösterilir ama üst pencereye gönderilmez. Temayı sabitlemek için `?theme=light` ya da `?theme=dark`, dil için `?lang=tr` ekleyin.',
		apiText:
			'Giriş ve çıkış JSON, CORS açık, büyük tamsayılar ondalık dize olarak. Sunucu tarayıcıdakiyle aynı motoru çalıştırır; `meta` içinde belirttiği iki farkla: sunucuda çalışır (`ranOn`) ve sözleşme kaynak kodlarını hiçbir zaman derlemez, doğrulamayı kaynak kodu sağlayıcısı yapar (`sources: "trusted-channel"`).',
		configNoteStrong: 'Sunucu yapılandırmasına bağlıdır.',
		configNote:
			'Ücretli uç noktalar için sub3 faturalandırmasının yapılandırılmış olması gerekir (canlı ya da test ortamı); aksi hâlde `503 not_configured` yanıtı verirler. Faturalandırma kapalıyken (yalnızca yerel geliştirmede) açıktırlar. Açıklama için ayrıca bir dil modelinin yapılandırılmış olması gerekir (`/api/v1/config` içinde `ai`).',
		endpoints: {
			endpoint: 'Uç nokta',
			auth: 'Kimlik doğrulama',
			what: 'Ne yapar',
			public: 'herkese açık',
			bearerOrX402: 'Bearer (x402 puan paketleri)',
			bearer: 'Bearer',
			config:
				'Faturalandırma modu, sub3 sitesi ve ürünü, yapay zekâ açıklamasının kullanılabilir olup olmadığı, fiyatlar.',
			inspect: 'Tek bir istek için rapor; `explain: true` ile, aynı fiyata bir açıklama da.',
			explain:
				'Bir raporun açıklaması (tarayıcıdan ya da inspect yanıtından). Dayanak sunucuda yeniden hesaplanır.',
			account: 'Plan, puanlar ve satın alma bağlantıları.',
			openapi: 'Şema.'
		},
		inspectTitle: 'İnceleme (inspect)',
		inspectText:
			'İsteğe bağlı alanlar: `chain` (istek bir zincir belirtmiyorsa), `at` (`"latest"`, bir blok numarası ya da bir işlem hash’i: o işlemden hemen önceki durum), `rpc` (yalnızca https), `appData` (bir CoW emrinin belgesi, birebir baytlar), `auditors` (ERC-8176 denetçi adresleri), `explain`, `locale`.',
		request: 'İstek',
		deadline:
			'Çalıştırmayı yarıda kesen bir süre sınırı yine 200 yanıtı verir; `meta.complete: false` ve `meta.pending` içinde tamamlanmayan bölümlerle: bunlar belirlenemedi sayılır, yok değil.',
		explainTitle: 'Açıklama (explain)',
		signInTitle: 'Giriş',
		signInText:
			'Kimlik bir sub3 oturum belirtecidir (audience değeri bu origin olan bir EdDSA JWT) ve `Authorization: Bearer` olarak gönderilir. Kişiler belirteci sub3 giriş sayfasından alır (hesap sayfası bunu yapar); yalnızca bir cüzdan anahtarı olan ajanlar `/llms.txt` içindeki tarayıcısız (headless) girişi izler.',
		x402Cost: (n: number) =>
			`Ücret: istek başına ${pts(n)} (\`explain\` ile ya da olmadan inspect; ya da explain). Önce planın puanları, sonra puan paketleri kullanılır; paketler bir plana ek puan yükler ve yalnızca etkin bir plan varken kullanılabilir. Başarısız olan ya da sonuç üretmeyen bir çalıştırma için puan kullanılmaz. Aynı istek bir gün içinde yeniden gönderilirse geçen seferki saklanan sonuç (\`meta.stored\`) döner ve puan kullanılmaz; yeniden hesaplatmak için \`fresh: true\` gönderin: bu ${pts(n)} daha kullanır.`,
		x402Steps: [
			'API çağrısı yapın. Puan kalmamışsa yanıt `402 payment_required` olur: ya `reason: "no_points"` ile birlikte `purchase` bağlantıları (puan paketleri için sub3 x402 kaynakları) ve barındırılan bir `checkout`; ya da etkin bir plan yoksa `reason: "no_plan"` ve bir kişi için planın barındırılan `subscribe` sayfası.',
			'`pending` > 0 ise bir ödeme hâlâ kesinleşmeyi bekliyordur: bekleyip yeniden deneyin; yeniden ödeme yapmayın.',
			'Aksi hâlde bir x402 istemcisiyle (şema `exact`) bir `purchase[].url` adresine GET isteği gönderin. sub3 ödemeyi sonuçlandırır ve siparişle yanıt verir.',
			'Aynı isteği yineleyin (bir `Idempotency-Key` ücretin tek sefer alınmasını sağlar). Elume siparişi sub3 hizmetinden okur ve siparişin puanlarını hesaba tam olarak bir kez ekler.'
		],
		x402More: 'Adımların tam hâli, başlıklar ve yeniden deneme kuralları `/llms.txt` içinde.',
		errorsShape: '`{ "error": "<kişiler için>", "code": "<programlar için>" }`',
		errorCols: { status: 'Durum', code: 'Kod', meaning: 'Anlamı' },
		errors: {
			invalid_request: 'Gövde bu API için geçerli bir istek değil.',
			sign_in: 'Belirteç eksik, süresi dolmuş ya da başka bir origin için.',
			payment_required:
				'Kullanılacak puan yok: hiç kalmadı (`no_points`) ya da etkin plan yok (`no_plan`); ne satın alınacağı yanıtta yer alır.',
			too_large: 'Gövde çok büyük.',
			conflict: 'Aynı istek bu hesap için zaten çalışıyor; bittiğinde yeniden deneyin.',
			rate_limited:
				'Kısa sürede bu hesaptan ya da adresten çok fazla istek geldi (inspect ve explain için aynı); `Retry-After` başlığındaki saniye kadar bekleyin.',
			unfaithful: 'Hiçbir açıklama dayanak kontrolünden geçmedi. Puan kullanılmadı.',
			not_configured:
				'Burada kurulmamış ya da sub3 / model yanıt vermedi: durum bilinmiyor, bu hiçbir zaman “ödenmedi” anlamına gelmez.'
		}
	},
	error: {
		notFoundTitle: 'Sayfa bulunamadı',
		notFound: 'Bu adreste bir sayfa yok.',
		noCase: 'Bu adreste bir vaka yok.',
		failedTitle: 'Bu sayfa gösterilemedi',
		failed: 'Sayfa gösterilirken bir şeyler ters gitti. Sayfayı yeniden yüklemek işe yarayabilir.',
		status: (code: number) => `Hata ${code}`,
		metaTitle: (title: string) => `${title} · Elume`,
		inspect: 'Bir isteği incele',
		cases: 'Vakalara göz at'
	}
} satisfies Messages;
