/**
 * Basit görünümün sözlüğü: bir terim Basit görünümde geçtiği yerde noktalı çizgiyle işaretlenir;
 * dokunulunca orada iki satırlık açıklama açılır. `forms`, metinde yazıldığı biçimlerdir (en
 * uzunu önce, bütün sözcük olarak eşleşir). Türkçe sözcükler ek aldığı için çekimli biçimler de
 * listelenir; küçük harfle yazılan bir biçim cümle başında da eşleşir (eşleştirici ilk harfi
 * Türkçe kuralıyla büyütür: “imza” → “İmza”). `say`, ne olduğunu ve neye yol açtığını söyler;
 * asla bir yargı ya da tavsiye değildir.
 */
import type { Glossary } from './types.ts';

export const glossaryTr: Glossary = {
	allowance: {
		forms: [
			'harcama izinlerini',
			'harcama izninin',
			'harcama iznini',
			'harcama iznine',
			'harcama izinleri',
			'harcama izni'
		],
		say: 'Başka bir adresin, size yeniden sormadan tokenlarınızı aktarabilmesini sağlar. Tükenene, süresi dolana ya da siz geri alana kadar geçerlidir.'
	},
	unlimited: {
		forms: ['tutar sınırı olmadan', 'fiilen sınırsız', 'sınırsız'],
		say: 'İzin bir tutarla sınırlı değildir: o token için hesabınızda şimdi ya da ileride ne varsa, tamamı aktarılabilir.'
	},
	permit2: {
		forms: ['Permit2'],
		say: 'Harcama izinlerini tek yerden yöneten, Uniswap tarafından yayımlanan sözleşme. Önce ona bir kez izin verirsiniz; sonra başkaları imzanızla tokenlarınızı onun üzerinden aktarabilir.'
	},
	signature: {
		forms: ['imzanın', 'imzayı', 'imzaya', 'imzası', 'imza'],
		say: 'Anahtarınızla bir içeriği kabul ettiğinizi gösterir. İmzanın kendisinin zincire gitmesi gerekmez; ama onu elinde tutan, içeriğin söylediğini yapmak için kullanabilir.'
	},
	contract: {
		forms: [
			'sözleşmesinin',
			'sözleşmesine',
			'sözleşmesinde',
			'sözleşmesini',
			'sözleşmenin',
			'sözleşmesi',
			'sözleşmeye',
			'sözleşmede',
			'sözleşmeyi',
			'sözleşme'
		],
		say: 'Zincirde çalışan bir program. Ne yaptığını kodu belirler; taşıdığı ad ise yalnızca kendi beyanıdır.'
	},
	proxy: {
		forms: ['proxy'],
		say: 'Başka bir kodun adresini saklayan ve her çağrıda o kodu çalıştıran sözleşme. Sözleşmeyi yöneten taraf bu adresi değiştirebilir; yani sözleşme ileride başka türlü davranabilir.'
	},
	hook: {
		forms: ['hook'],
		say: 'Bir CoW emrine eklenen, takastan önce ya da sonra kendiliğinden çalışan ek çağrı. Ne yaptığı, çağırdığı sözleşmeye bağlıdır.'
	},
	simulation: {
		forms: ['simülasyonda', 'simülasyonun', 'simülasyonu', 'simülasyon', 'simüle'],
		say: 'İsteğin, ne olacağını görmek için önce zincirin şu anki durumunun bir kopyasında çalıştırılması. İstek gönderildiğinde zincir değişmiş olabilir.'
	},
	order: {
		forms: ['emrin', 'emri', 'emre', 'emir'],
		say: 'İmzalı bir takas teklifi: ne verdiğiniz ve karşılığında en az ne alacağınız. Son geçerlilik zamanına kadar başka biri bu emri gerçekleştirebilir.'
	},
	settlement: {
		forms: ['takas sözleşmesine', 'takas sözleşmesinin', 'takas sözleşmesi'],
		say: 'Bir emri yerine getiren sözleşme: verdiğinizi alır, karşılığında alacağınızı öder.'
	},
	reactor: {
		forms: ['reactor sözleşmesi', 'reactor'],
		say: 'UniswapX emirlerinin üzerinden gerçekleştiği sözleşme. Transferleri emirden hesaplar ve imzanızı kontrol eder.'
	},
	safe: {
		forms: ['Safe'],
		say: 'Çoklu imzalı bir cüzdan: varlıklar bir sözleşmede durur ve aktarılmaları için sahiplerinden belirli sayıda kişinin onay vermesi gerekir.'
	},
	smartAccount: {
		forms: ['akıllı hesabın', 'akıllı hesaba', 'akıllı hesap'],
		say: 'Sözleşme koduyla yönetilen bir hesap. Bir işlemi nasıl yürüteceği, hesabın kendi koduna bağlıdır.'
	},
	entryPoint: {
		forms: ['EntryPoint'],
		say: 'Akıllı hesapların ortak giriş sözleşmesi. Bundler’lar kullanıcı işlemlerini ona iletir; o da her birini kontrol edip çalıştırır.'
	},
	delegatecall: {
		forms: ['DELEGATECALL'],
		say: 'Başka bir sözleşmenin kodunu çağıranın yetkileri ve varlıklarıyla çalıştırır. Safe toplu çağrıları MultiSend üzerinden böyle yapar; başka koda yönelirse o koda Safe’in tüm kontrolünü verir.'
	},
	eip7702: {
		forms: ['EIP-7702'],
		say: 'Sıradan bir hesabın bir sözleşmenin kodunu çalıştırmasını sağlayan bir yükseltme. Bir kez ayarlandığında bu kod, hesaptaki varlıkları kontrol edebilir.'
	},
	nonce: {
		forms: ['nonce'],
		say: 'Her imzaya ya da işleme konan, bir kez geçerli bir sayı. Kullanılan sayı geçersiz olur; böylece aynı imza ikinci kez kullanılamaz.'
	},
	deadline: {
		forms: ['son geçerlilik zamanı', 'son geçerlilik tarihi', 'geçerlilik sonu'],
		say: 'Bir imzanın ya da emrin kullanılabileceği son an. Bu andan sonra zincir onu reddeder.'
	},
	minimum: {
		forms: ['kabul ettiği en az tutar', 'alınacak en az tutar', 'en az tutar'],
		say: 'Bir takasta kabul ettiğiniz en düşük tutar. Fiyat değişse de en az bu tutarı aldığınız sürece takas gerçekleşir.'
	},
	quote: {
		forms: ['fiyat teklifinin', 'fiyat teklifi'],
		say: 'Uygulamanın, takastan ne döneceğine dair isteğe yazdığı tahmin. Bir taahhüt değildir.'
	},
	gas: {
		forms: ['ağ ücreti', 'gaz'],
		say: 'Ağın bir işlemi çalıştırmak için aldığı ücret; ETH ile (ya da zincirin kendi coin’i ile) ödenir.'
	},
	source: {
		forms: ['kaynak kodundan', 'kaynak koduyla', 'kaynak kodunu', 'kaynak kodu'],
		say: 'Bir sözleşmenin, insanların yazdığı hâliyle kodu. Sözleşmenin ne yaptığını, kaynak kodu yayımlanmış ve zincirdeki kodla eşleşiyorsa okuyabilirsiniz.'
	},
	descriptor: {
		forms: ['tanımlama dosyasının', 'tanımlama dosyasına', 'tanımlama dosyası'],
		say: 'Bir cüzdanın bir sözleşme çağrısını nasıl göstermesi gerektiğini anlatan dosya (ERC-7730). Yazarının anlatımıdır; koddan türetilmez.'
	},
	explorer: {
		forms: ['blok gezgininde', 'blok gezgininin', 'blok gezgini'],
		say: 'Zincirdeki adresleri, işlemleri ve sözleşmeleri gösteren bir web sitesi (Etherscan, Blockscout). Söyledikleri kendi beyanıdır.'
	},
	block: {
		forms: ['bloğun', 'bloktan', 'blokta', 'bloğa', 'blok'],
		say: 'Zincirdeki işlemlerden oluşan bir grup; birkaç saniyede bir yenisi eklenir. Simülasyon, durumu tek bir bloktan okur.'
	},
	universalRouter: {
		forms: ['Universal Router'],
		say: 'Uniswap uygulamasının takasları üzerinden yaptığı sözleşme. Sizden yalnızca gönderdiğiniz takasın istediği tutarı alır.'
	},
	implementation: {
		forms: [
			'uygulama sözleşmesinin',
			'uygulama sözleşmesine',
			'uygulama sözleşmesini',
			'uygulama sözleşmesi'
		],
		say: 'Bir proxy hesabın (Safe, yükseltilebilir bir sözleşme) çalıştırdığı kod. Bu kodu kim belirlerse, hesabın içindeki her şeyle birlikte ne yapacağına o karar verir.'
	},
	delegate: {
		forms: ['vekile', 'vekilin', 'vekili', 'vekil'],
		say: 'Bir protokol içinde bir hesap adına hareket etmesine izin verilen adres (borç alma, varlık çekme, pozisyon taşıma; o protokolün kodunun izin verdiği ölçüde).'
	},
	attested: {
		forms: ['tasdik edilmemiş', 'tasdikli'],
		say: 'Tasdikli: güvendiğiniz bir denetçi, tanımlama dosyasına kefil olan bir beyan imzaladı (ERC-8176). Tasdik edilmemiş: dosyayı herkes yayımlamış olabilir; yazarının beyanı olarak okuyun.'
	},
	selector: {
		forms: ['fonksiyon seçicisi', 'seçiciyi', 'seçici'],
		say: 'Bir çağrının fonksiyonu belirten ilk 4 baytı. Farklı fonksiyonlar aynı seçiciyi paylaşabilir; yalnızca ondan okunan bir ad bu yüzden bir tahmindir.'
	},
	sourcify: {
		forms: ['Sourcify'],
		say: 'Sözleşmelerin yayımlanmış kaynak kodunu, zincirdeki kodla karşılaştırılmış olarak saklayan herkese açık bir hizmet.'
	},
	abi: {
		forms: ['ABI'],
		say: 'Bir sözleşmenin fonksiyonlarının ve argümanlarının listesi; bir çağrıyı okumak için kullanılır. Yayımlanan kaynak koduyla birlikte gelir.'
	}
};
