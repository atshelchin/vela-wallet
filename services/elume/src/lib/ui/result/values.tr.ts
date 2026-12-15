/**
 * Türkçe: çekirdeğin sabit yanıtları ve değer yuvalı cümle biçimleri, çekirdeğin İngilizcesiyle
 * anahtarlanmış (`values.ts`; `{v0}`, `{v1}`… sırayla değerler). Bir yuvadan sonra ek yok:
 * adres "{v0} adresinin", blok "{v2} numaralı blok", sayı yalın ("{v0} bayt", "{v0} işlem").
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_TR = {
	'yes: signed and sent to the network': 'evet: imzalanır ve ağa gönderilir',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'belirtilmiyor: yalın bir işlem nesnesi, gönderileceğini mi yoksa yalnızca imzalanacağını mı söylemez',
	succeeds: 'başarılı',
	'reverts: Error("{}")': 'başarısız (revert): Error("{v0}")',
	none: 'yok',
	'{} bytes': '{v0} bayt',
	'{}': '{v0}',
	'not set': 'ayarlanmamış',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'hayır: kodda DELEGATECALL yok, bu yüzden yalnızca kendi kodunu çalıştırır',
	'EIP-1967 proxy: runs the code of {}': 'EIP-1967 proxy’si: {v0} adresinin kodunu çalıştırır',
	'Safe proxy: runs the code of {}': 'Safe proxy’si: {v0} adresinin kodunu çalıştırır',
	'every argument of the call is shown or marked hidden by the descriptor':
		'çağrının her argümanı ya gösteriliyor ya da tanımlama dosyasında gizli olarak işaretli',
	'every argument of the message is shown or marked hidden by the descriptor':
		'mesajın her argümanı ya gösteriliyor ya da tanımlama dosyasında gizli olarak işaretli',
	'has code': 'kod var',
	'no code': 'kod yok',
	'{}: has code': '{v0}: kod var',
	'{}: no code': '{v0}: kod yok',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:hesabınızda değişiklik yok: bu çalıştırmada ne yerel coin bakiyesi ne de okunan token bakiyelerinden biri (çalıştırmadaki olaylarda adı geçen her token) değişiyor|observer:gönderenin hesabında değişiklik yok: bu çalıştırmada ne yerel coin bakiyesi ne de okunan token bakiyelerinden biri (çalıştırmadaki olaylarda adı geçen her token) değişiyor}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'Safe hesabında değişiklik yok: bu çalıştırmada ne yerel coin bakiyesi ne de okunan token bakiyelerinden biri (çalıştırmadaki olaylarda adı geçen her token) değişiyor',
	'none: read as a transaction because it has {}':
		'yok: şunları içerdiği için işlem olarak okundu: {v0}',
	'none: read as an EIP-7702 authorization because it has {}':
		'yok: şunları içerdiği için EIP-7702 yetkilendirmesi olarak okundu: {v0}',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0} Gönderenin {v2} sözleşmesindeki tokenları için {v1} adresinin harcama iznini {v3} olarak ayarlar; bu fiilen sınırsızdır ({v4} ham birim ya da daha fazla): bu adres, izin harcanana ya da geri alınana kadar bu tokenları istediği zaman aktarabilir. Fonksiyon, {v5} baytlık seçicisinden {v6} olarak tanındı; başka bir fonksiyon da aynı seçiciyi kullanabilir ve fonksiyonun ne yaptığını sözleşmesinin kodu belirler.',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'Elume, derlemek yerine kaynak kodu sağlayıcısının doğrulamasına güvenecek şekilde ayarlı: {v0} sağlayıcısının doğrulaması ({v1}) ve ABI’si onun beyanına dayanılarak alındı, burada yeniden üretilmedi.',
	'not on any list': 'kontrol edilen listelerin hiçbirinde yok',
	'not checked: {} could not be loaded ({}: no list files here)':
		'kontrol edilmedi: {v0} yüklenemedi ({v1}: burada liste dosyası yok)',
	'{} serves verified sources': '{v0} doğrulanmış kaynak kodu sunuyor',
	'no verified sources found': 'doğrulanmış kaynak kodu bulunamadı',
	'as {} serves it, not reproduced ({} functions)':
		'{v0} tarafından sunulduğu hâliyle, burada yeniden üretilmedi ({v1} fonksiyon)',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0} bayt, Elume RPC hizmetinin döndürdüğü hâliyle (kanıtlanmadı)',
	"none, as returned by Elume's RPC service (not proven)":
		'yok, Elume RPC hizmetinin döndürdüğü hâliyle (kanıtlanmadı)',
	'Deployer: {} sent the creation transaction':
		'Oluşturan adres: oluşturma işlemini {v0} adresi gönderdi',
	'Age: created {} days ({} blocks) before block {}':
		'Oluşturulma zamanı: {v2} numaralı bloktan {v0} gün ({v1} blok) önce',
	'Code: a contract ({} bytes of code)': 'Kod: bir sözleşme ({v0} bayt kod)',
	'Code: no code at this block: an account': 'Kod: bu blokta kodu yok: bir hesap',
	'Nonce: {} transactions sent': 'Nonce: {v0} işlem gönderdi',
	'Native balance: {} wei': 'Yerel coin bakiyesi: {v0} wei',
	'Name: {}': 'Ad: {v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus: yanıtında bu adres için işaretlenmiş bir alan yok',
	'Name not known: Blockscout gives it no name':
		'Ad belirlenemedi: Blockscout bu adrese bir ad vermiyor',
	'Name not known: Blockscout: HTTP {}': 'Ad belirlenemedi: Blockscout: HTTP {v0}',
	'Name not known: Blockscout: no answer in time':
		'Ad belirlenemedi: Blockscout: zamanında yanıt gelmedi',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'oluşturan adres {v0}: Ad belirlenemedi: Blockscout bu adrese bir ad vermiyor',
	"Transactions: {} or more (Blockscout's first page)":
		'İşlemler: {v0} ya da daha fazla (Blockscout sonuçlarının ilk sayfası)',
	'answered ({})': 'yanıtlandı ({v0})',
	'Token holdings: no ERC-20 tokens': 'Token varlıkları: ERC-20 token yok',
	'First transaction: {} in block {} ({})': 'İlk işlem: {v0}, {v1} numaralı blokta ({v2})'
} satisfies ValueTemplates;
