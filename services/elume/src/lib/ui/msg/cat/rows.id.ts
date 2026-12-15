/**
 * Pesan core, bagian baris (nilai izin, template ERC-20, order, Safe, delegasi EIP-7702):
 * templat Bahasa Indonesia untuk setiap id. Disebarkan ke `ID` (`../id.ts`). Batas jumlah
 * ditulis persis: “paling sedikit” (≥), “paling banyak” (≤); “tanpa batas jumlah” menyangkut
 * jumlah, bukan waktu; “sampai {until}” untuk batas waktu, “paling lambat {deadline}” bila
 * batas itu sendiri masih termasuk.
 */
import type { MsgKey, Template } from '../types.ts';

const PROBED = '(diuji)';

export const ID_ROWS = {
	ElumeTokenList: 'daftar token Elume ({issuer})',
	TemplateUnlimitedInEffect: 'pada praktiknya tanpa batas jumlah ({amount})',
	TemplateUsesOwn: 'jumlah memakai desimal milik token itu sendiri',
	TemplateUsesListed:
		'jumlah memakai desimal dari daftar (desimal milik token itu sendiri tidak diketahui)',
	TemplateSymbolDiffers:
		'{per} mencantumkan simbol token ini sebagai {listed}; symbol() milik token itu sendiri menjawab {own}. Keduanya tetap ditampilkan; {uses}.',
	TemplateDecimalsDiffers:
		'{per} mencantumkan desimal token ini sebagai {listed}; decimals() milik token itu sendiri menjawab {own}. Keduanya tetap ditampilkan; {uses}.',
	UnixTimeRaw: 'waktu unix {n}',
	TemplateSend: 'kirim {amount} kepada {to}',
	TemplateSendFrom: 'kirim {amount} dari {from} kepada {to}',
	TemplateAllow: 'izinkan {spender} memindahkan {amount}',
	TemplateRaise: 'naikkan izin {spender} sebesar {amount}',
	TemplateLower: 'turunkan izin {spender} sebesar {amount}',
	TemplatePermit:
		'kirimkan permit milik {owner} yang mengizinkan {spender} memindahkan {amount}; {deadline|TimeNeverLargest:permit ini dapat dikirimkan kapan saja (batas waktu: {deadline})|other:permit ini dapat dikirimkan sampai dengan {deadline}}',
	TemplateSentence: 'menurut {per}: {action}',
	TokenTemplateSays:
		'{sentence}. Daftar menyebut nama tokennya; standar ERC-20 menyebut fungsinya. Kode token itulah yang menentukan apa yang sebenarnya dilakukan panggilan ini.',
	TokenTemplateSaysDiffers:
		'{sentence}. Daftar menyebut nama tokennya; standar ERC-20 menyebut fungsinya. Kode token itulah yang menentukan apa yang sebenarnya dilakukan panggilan ini; {disagreements}',
	CreatorDiffersCalled:
		'Sourcify menyebut {deployer} sebagai pembuat kontrak (pengirim transaksi pembuatan); Blockscout menyebut {creator} sebagai pembuatnya (alamat yang menjalankan pembuatan kontrak, yang dipanggil oleh transaksi itu)',
	CreatorDiffersInside:
		'Sourcify menyebut {deployer} sebagai pembuat kontrak (pengirim transaksi pembuatan); Blockscout menyebut {creator} sebagai pembuatnya (alamat yang menjalankan pembuatan kontrak, di dalam transaksi itu)',
	ProfileOfDeployer: 'pembuat kontrak {address}: {says}',
	DecodedWithRouterSignature:
		'didekode dengan {signature} yang dipublikasikan Uniswap: kode di sini adalah kode Universal Router {version} yang dicatat Elume untuk alamat ini',
	NoCandidateSignatureFits:
		'Tidak ada signature dari basis data untuk selector ini yang dapat membaca byte ini, jadi argumennya tidak bisa ditampilkan.',
	SeveralSignaturesFit:
		'{signatures} masing-masing mendekode calldata ini dengan hasil berbeda. Mana yang dimiliki kontrak ini tidak diketahui; yang pertama ditampilkan.',
	DecodedWithDatabaseSignature:
		'Didekode dengan signature dari 4byte.sourcify.dev, yang tidak memiliki nama parameter. Selector 4 byte bisa juga milik signature lain yang membaca byte yang sama secara berbeda.',
	BytesAfterArguments:
		'Ada {n} byte setelah argumen: byte ini tidak mengubah argumen yang didekode, dan kontrak yang dipanggil bisa membacanya (antarmuka biasanya menambahkan tag referral atau pengirim ERC-2771)',
	RouterCommandsV2:
		'Dibaca dengan tabel perintah Uniswap karena kode sumber terverifikasinya menamai kontrak ini UniversalRouter; ABI-nya menunjukkan router v2 atau yang lebih baru. Apakah kodenya menangani perintah seperti kode Uniswap tidak diperiksa di sini.',
	RouterCommandsUnknownVersion:
		'Dibaca dengan tabel perintah Uniswap karena kode sumber terverifikasinya menamai kontrak ini UniversalRouter; versi router-nya tidak dapat dipastikan, jadi hanya perintah yang ada di semua versi yang dibaca. Apakah kodenya menangani perintah seperti kode Uniswap tidak diperiksa di sini.',
	ForwardingRestsOnSignature:
		'{schema^}. Penjelasan ini mengasumsikan kontrak melakukan apa yang disebut signature-nya: kodenyalah yang menentukan apa yang sebenarnya berjalan.',
	ForwardedDelegatecall:
		'Panggilan {n} melakukan delegatecall ke {target}: kode itu berjalan dengan storage dan dana milik kontrak ini, jadi kode itu bisa melakukan apa saja yang bisa dilakukan kontrak ini.',
	ForwardedDelegatecallItself:
		'Panggilan {n} melakukan delegatecall ke kontrak ini sendiri: kode itu berjalan dengan storage dan dana milik kontrak ini, jadi kode itu bisa melakukan apa saja yang bisa dilakukan kontrak ini.',
	V4ActionsByNameOnly: '{number}. {name}: parameter aksi-aksinya tidak didekode di sini.',
	RouterCommandByte: 'perintah {byte}',
	SchemaMulticall: 'multicall: setiap butir adalah panggilan ke kontrak itu sendiri',
	SchemaMulticallDeadline:
		'multicall dengan batas waktu: setiap butir adalah panggilan ke kontrak itu sendiri',
	SchemaMulticallBlockHash:
		'multicall dengan pemeriksaan hash blok: setiap butir adalah panggilan ke kontrak itu sendiri',
	SchemaAggregate: 'aggregate Multicall: setiap butir adalah panggilan ke alamat tujuannya',
	SchemaTryAggregate: 'tryAggregate Multicall: setiap butir adalah panggilan ke alamat tujuannya',
	SchemaAggregate3: 'aggregate3 Multicall3: setiap butir adalah panggilan ke alamat tujuannya',
	SchemaAggregate3Value:
		'aggregate3Value Multicall3: setiap butir adalah panggilan ke alamat tujuannya, dengan nilai',
	SchemaExecute: 'execute akun cerdas: satu panggilan ke alamat tujuan, dengan nilai',
	SchemaExecuteBatch: 'executeBatch akun cerdas: satu panggilan per alamat tujuan',
	SchemaExecuteBatchValue:
		'executeBatch akun cerdas: satu panggilan per alamat tujuan, dengan nilai',
	SchemaExecuteBatchItems: 'executeBatch akun cerdas: satu panggilan per butir, dengan nilai',
	SchemaErc7579: 'execute ERC-7579 / ERC-7821: panggilan menurut mode eksekusi',
	SchemaSafeModule: 'eksekusi modul Safe: satu panggilan oleh Safe, atas wewenang sebuah modul',
	SchemaMultiSend: 'MultiSend Safe: panggilan yang dikemas, dijalankan satu per satu',
	SchemaSafeExec:
		'execTransaction Safe: satu panggilan oleh Safe, setelah tanda tangan para pemiliknya lolos pemeriksaan',
	RequestText: '{text}',
	MessageMentions:
		'Teksnya menyebut {what}. Tanda tangan pesan tidak memindahkan apa pun dengan sendirinya; apa yang dilakukan pihak pemeriksa dengan tanda tangan ini tidak diketahui dari permintaan.',
	MentionsAddress: 'sebuah alamat',
	MentionsAmount: 'sebuah jumlah',
	MentionsWording: 'kata-kata tentang transfer atau pemberian izin',
	SiweFieldsRead:
		'Pesan ini berformat sign-in; field-nya dibaca di bawah, sesuai urutan EIP-4361. Domain yang disebutnya belum dicocokkan dengan situs yang meminta tanda tangan (hanya dompet yang melihat situs itu).',
	SiweFieldsNotRead:
		'Baris pertamanya berformat sign-in, tetapi baris-baris berikutnya tidak mengikuti urutan EIP-4361 (akun di baris 2, baris 3 kosong, lalu “URI: ” di baris 4, atau di baris 6 setelah pernyataan satu baris dan satu baris kosong), jadi field-nya tidak dibaca. Domain yang disebutnya belum dicocokkan dengan situs yang meminta tanda tangan.',
	SiweDomainIsClaim:
		'Pesan ini menyatakan bahwa {domain} meminta tanda tangan. Dompet mencocokkan hal itu dengan situs yang benar-benar meminta (EIP-4361); Elume tidak dapat melihat situs tersebut, jadi domain ini hanyalah apa yang dinyatakan pesan.',
	AppDataNoDocumentZero: 'tidak ada: tidak ada dokumen yang hash-nya nol',
	AppDataZeroIsEmpty:
		'Tidak ada dokumen untuk dibaca: layanan CoW memperlakukan appData bernilai nol sebagai dokumen kosong, menurut konvensi mereka sendiri (bukan sesuatu yang ditunjukkan tanda tangan order ini).',
	AppDataNotAtApi:
		'API CoW tidak memiliki dokumen ini. App data sebuah order biasanya sampai ke API bersama order-nya, setelah ditandatangani; halaman yang meminta tanda tangan menyimpannya. Dokumen itu bisa ditempel di atas (field app data) dan akan dipakai jika hash-nya sama dengan appData yang ditandatangani.',
	AppDataNoneAvailable:
		'Tidak tersedia dokumen yang hash-nya sama dengan appData yang ditandatangani. Dokumen itu bisa ditempel di atas (field app data) dan akan dipakai jika hash-nya sama dengan appData yang ditandatangani.',
	AppDataHooksUndetermined:
		'{why} Sampai dokumen yang hash-nya sama dengan appData yang ditandatangani dibaca, hook (panggilan yang dijalankan di sekitar settlement) dan biaya partner tidak dapat ditentukan: bukan berarti tidak ada.',
	AmountLargest: 'tanpa batas jumlah (nilai uint{bits} terbesar)',
	AmountUnlimitedInEffect: '{n}: pada praktiknya tanpa batas jumlah (2^128 unit mentah atau lebih)',
	AmountRawUnread: '{n} (unit mentah; desimal token tidak dibaca di sini)',
	AmountInTokenUnits:
		'{amount} ({raw} unit mentah; desimal {decimals} menurut jawaban kontrak token)',
	TokenPerList:
		'{symbol}, {decimals} desimal: menurut daftar token Elume ({issuer}) sampai token itu dibaca',
	TokenSymbolDiffersFromList:
		'Alamat {address} menjawab {own} sebagai simbolnya; daftar token Elume ({issuer}) mencatat {symbol} untuk alamat ini di jaringan ini.',
	AcceptsLessThanReturned:
		'{name} pada panggilan ini menetapkan batas hasil minimum {least}, jika nilai itu dalam satuan token yang diterima; eksekusi ini menghasilkan {returned}.',
	GrantNotNamed: 'tidak disebutkan',
	GrantFromTheStart: 'sejak awal (validAfter 0)',
	GrantBytes: '{n} byte',
	GrantTheSigner: 'penanda tangan',
	GrantYes: 'ya',
	GrantNoRevoked: 'tidak: dicabut',
	GrantTrue: 'true',
	GrantFalse: 'false',
	GrantExpiryZero: 'tidak pernah: expiry 0 berarti tidak kedaluwarsa',
	GrantExpirationZero: 'pada akhir blok tempat izin ini ditetapkan (expiration 0)',
	GrantAddressTheSigner: '{address} (penanda tangan)',
	GrantUniswapXReactor: '{address} ({reactor} milik UniswapX)',
	GrantOfToken: '{amount} token {token}',
	GrantGivesAtFirstDecay:
		'{n}, lalu bergerak mengikuti kurva penurunannya dan biaya dasar, tidak pernah melebihi jumlah tertinggi',
	GrantGivesAtFirstRising: '{n}, naik sampai jumlah tertinggi selama lelang berjalan',
	GrantOutput: 'paling sedikit {amount} token {token} untuk {to}',
	GrantOutputStarting: 'paling sedikit {amount} token {token} untuk {to} (dimulai dari {start})',
	GrantAuction: 'dari {from} sampai {to}',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:hanya {filler}; hak eksklusifnya berakhir: {until}|other:hanya {filler}, sampai {until}}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler}, secara eksklusif; masa eksklusif berakhir: {until}; pihak lain hanya boleh mengeksekusi order ini jika membayar setiap output {bps} basis poin lebih banyak|other:{filler} sampai {until}; sebelum waktu itu, pihak lain hanya boleh mengeksekusi order ini jika membayar setiap output {bps} basis poin lebih banyak}',
	GrantCosigner:
		'{cosigner}: saat order dieksekusi, pihak ini menetapkan kapan lelang berjalan dan siapa yang boleh mengeksekusi lebih dulu, dan bisa memperbaiki jumlahnya; semua itu tidak ditandatangani di sini',
	GrantGasAdjustment:
		'jumlah bergerak mengikuti biaya dasar, mulai dari {wei} wei, dalam batas-batas di atas',
	GrantValidationContract:
		'{address}, ditanya sebelum setiap eksekusi order: kontrak ini bisa menolak eksekusi, tetapi tidak bisa memindahkan token',
	GrantSignedTransfer: 'paling banyak {amount} token {token}',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector: '{n} byte, selector fungsi {selector}',
	SafeDataShort: '{n} byte (lebih pendek dari selector)',
	SafeOperationInvalid: '{n}: bukan operasi yang valid (0 adalah CALL, 1 adalah DELEGATECALL)',
	WhoeverExecutesIt: 'siapa pun yang mengeksekusinya',
	RefundAtLeastEth:
		'paling sedikit baseGas × harga gas = {wei} wei (jika pengeksekusi membayar harga gas itu; nilainya dibatasi oleh harga gas pengeksekusi), ditambah gas yang dipakai eksekusi × harga gas, dalam ETH',
	RefundAtLeastToken:
		'paling sedikit baseGas × harga gas = {n} unit mentah token {token}, ditambah gas yang dipakai eksekusi × harga gas (tidak dibatasi oleh harga gas pengeksekusi)',
	SafeRefundPaidTo: 'dibayar oleh Safe kepada {receiver}: {refund}',
	SafePaysRefund:
		'Mengeksekusinya membayar {receiver} dari dana Safe, {refund}; pembayaran ini tetap terjadi meskipun panggilannya gagal.',
	SafePaysRefundNamed:
		'Mengeksekusinya membayar {receiver} dari dana Safe, {refund}; pembayaran ini tetap terjadi meskipun panggilannya gagal. Penerimanya disebutkan dalam transaksi, jadi pembayaran itu masuk ke penerima tersebut, siapa pun yang mengeksekusinya.',
	PaymentsToOthers:
		'{n} butir imbalan (consideration) dikirim kepada {to}, bukan kepada pembuat order (biaya dan royalti terlihat seperti ini; begitu pula pengalihan dana).',
	RecipientOfItems: '{address} ({n} butir)',
	AllowanceEmptyReturn:
		'tidak dapat ditentukan: token {token} tidak menjawab nilai izin (jawaban kosong)',
	BatchCall: '{op} ke {to}',
	BatchCallWithValue: '{op} ke {to}, {amount} ({wei} wei)',
	BatchCallNoData: '{call}, tanpa data',
	BatchCallData: '{call}, data {n} byte (selector {selector})',
	BatchCallDelegate:
		'{call}, data {n} byte (selector {selector}): kode milik {to} berjalan sebagai Safe itu sendiri (DELEGATECALL), dengan kendali penuh atas storage dan asetnya; arti selector ini dalam ABI token tidak berlaku',
	BatchCallDataSays: '{call}, data {n} byte (selector {selector}): {effects}',
	SeaportFullOpen: 'hanya bisa dieksekusi utuh, siapa pun boleh mengeksekusi',
	SeaportPartialOpen: 'bisa dieksekusi sebagian, siapa pun boleh mengeksekusi',
	SeaportFullRestrictedOfferer:
		'hanya bisa dieksekusi utuh, terbatas: dieksekusi oleh pembuat order, atau dengan persetujuan zone (zone bisa menyetujui siapa saja)',
	SeaportPartialRestrictedOfferer:
		'bisa dieksekusi sebagian, terbatas: dieksekusi oleh pembuat order, atau dengan persetujuan zone (zone bisa menyetujui siapa saja)',
	SeaportFullRestrictedZone:
		'hanya bisa dieksekusi utuh, terbatas: dieksekusi oleh zone itu sendiri, atau dengan persetujuannya, termasuk eksekusi oleh pembuat order (zone bisa menyetujui siapa saja)',
	SeaportPartialRestrictedZone:
		'bisa dieksekusi sebagian, terbatas: dieksekusi oleh zone itu sendiri, atau dengan persetujuannya, termasuk eksekusi oleh pembuat order (zone bisa menyetujui siapa saja)',
	SeaportContractOrder: 'order kontrak',
	SeaportUnknownOrderType: 'tidak diketahui',
	SeaportNoConduit: 'tidak ada: Seaport sendiri yang mentransfer butir-butirnya',
	SeaportThroughConduit: '{key}: butir dipindahkan lewat conduit tersebut',
	SeaportItemNative: 'koin bawaan (ETH di Ethereum)',
	SeaportItemCriteria: '{standard}, ID mana pun yang cocok dengan criteria root',
	SeaportItemUnknown: 'jenis butir yang tidak dikenal',
	SeaportWei: '{n} wei ({eth})',
	SeaportAmountMoving: '{start} di awal, bergerak menjadi {end} di akhir',
	SeaportItem: '{kind}, token {token}, jumlah {amount}',
	SeaportItemId: '{kind}, token {token}, ID atau criteria {id}, jumlah {amount}',
	SeaportItemTo: '{kind}, token {token}, jumlah {amount}, untuk {to}',
	SeaportItemIdTo: '{kind}, token {token}, ID atau criteria {id}, jumlah {amount}, untuk {to}',
	CowSell: 'jual',
	CowBuy: 'beli',
	GrantQuoted: '{text}',
	CowProceedsOwner: 'pemilik order (receiver 0)',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{amount} {asset}',
	OneInchProceedsMaker: 'pembuat order (receiver 0)',
	OneInchNeverExpires: 'tidak pernah (expiration 0)',
	OneInchAnyoneFills: 'siapa saja',
	OneInchOnlySuffix: 'hanya alamat yang berakhiran {suffix}',
	GrantList: '{items}',
	OneInchNoPartialFills: 'tidak bisa dieksekusi sebagian',
	OneInchMultipleFills: 'boleh dieksekusi beberapa kali',
	OneInchPreInteraction: 'panggilan pre-interaction',
	OneInchPostInteraction: 'panggilan post-interaction',
	OneInchEpochManager: 'pemeriksaan epoch manager',
	OneInchHasExtension: 'memiliki ekstensi',
	OneInchUsesPermit2: 'memakai Permit2',
	OneInchUnwrapsWeth: 'mengubah WETH kembali menjadi ETH',
	DisplayRows: '{rows}',
	DisplayRow: '{label} {value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label} {value}',
	EthStaysInAccount: `tetap di akun: 1 ETH yang dikirim alamat lain ke akun ini masih ada setelah panggilan ${PROBED}`,
	EthRefusedByAccount: `ditolak: transfer biasa 1 ETH ke akun ini gagal setelah akun menjalankan kode kontrak delegasi ${PROBED}`,
	EthForwardedGone:
		'1 ETH yang dikirim alamat lain ke akun ini, setelah akun menjalankan kode milik {delegate}, tidak tetap di sana: ETH itu hilang dari akun. Begitulah cara kerja sweeper; siapa pun yang mengendalikan tujuan ETH itu mendapatkan apa pun yang diterima akun ini (diuji).',
	EthForwardedTo:
		'1 ETH yang dikirim alamat lain ke akun ini, setelah akun menjalankan kode milik {delegate}, tidak tetap di sana: ETH itu diteruskan ke {to}. Begitulah cara kerja sweeper; siapa pun yang mengendalikan tujuan ETH itu mendapatkan apa pun yang diterima akun ini (diuji).',
	AddressGainedWei: '{address} (+{wei} wei)',
	AnotherAddress: 'alamat lain',
	TokensLeaveAccount:
		'Dengan asumsi akun ini memegang sejumlah USDC, USDT, dan WETH, {symbols} keluar dari akun saat {callers} memanggilnya, setelah akun menjalankan kode milik {delegate}: aset yang dipegangnya bisa diambil tanpa kunci akun ini (diuji).',
	ControllerNamedByCode:
		'{controller}, yang disebut dalam kode milik {delegate}, membuat akun ini mengirim ETH lewat {through}, tanpa tanda tangan dari akun: setelah akun menjalankan kode milik {delegate}, siapa pun yang mengendalikan alamat itu mengendalikan aset yang dipegang akun ini (diuji).',
	ControllerIsOwner:
		'{controller}, yang disebut akun ini sebagai pemiliknya, membuat akun ini mengirim ETH lewat {through}, tanpa tanda tangan dari akun: setelah akun menjalankan kode milik {delegate}, siapa pun yang mengendalikan alamat itu mengendalikan aset yang dipegang akun ini (diuji).',
	OrdersRefused:
		'ditolak: saat alamat lain meminta akun ini, lewat {tried}, mengirim 1 wei kepada alamat itu, akun ini tidak melakukannya (diuji; fungsi dan pemanggil lain tidak dicoba)',
	OrdersRefusedNamed:
		'ditolak: saat alamat lain meminta akun ini, lewat {tried}, mengirim 1 wei kepada alamat itu, akun ini tidak melakukannya; begitu pula untuk {n} alamat yang disebut dalam kode kontrak delegasinya (diuji; fungsi dan pemanggil lain tidak dicoba)',
	AnyoneMakesSend:
		'Alamat selain akun ini, tanpa kunci atau tanda tangan, membuat akun ini mengirim ETH lewat {through}: setelah didelegasikan kepada {delegate}, aset akun ini bisa diambil siapa saja (diuji).',
	BatchChangesSafe:
		'{n|=1:Satu panggilan dalam kumpulan ini ditujukan ke {names} milik Safe itu sendiri: panggilan itu mengubah|other:Beberapa panggilan dalam kumpulan ini ditujukan ke {names} milik Safe itu sendiri: panggilan-panggilan itu mengubah} siapa yang mengendalikan Safe atau apa yang dapat bertindak atas namanya.'
} satisfies Partial<Record<MsgKey, Template>>;
