/**
 * Teks Bahasa Indonesia untuk setiap id pesan core (core round 24): untuk pembaca yang memakai
 * dompet kripto, dengan kalimat sederhana dan istilah dari glosarium lokal. Maknanya sama dengan
 * templat bahasa Inggris core: apa yang dibaca, apa yang tidak diperiksa, klaim siapa, apa yang
 * tidak dapat ditentukan — tidak lebih kuat dan tidak lebih lemah. Slotnya sama (`msg.spec.ts`
 * mencocokkannya). Tanda kutip untuk slot kutipan dipasang oleh renderer, bukan oleh templat.
 *
 * Nilai di dalam slot tidak pernah diberi imbuhan: kata benda Indonesia diletakkan di depannya
 * (“alamat {address}”, “kontrak {contract}”, “token {token}”), dan kepemilikan ditulis dengan
 * “milik”. ID jaringan berupa angka: “jaringan dengan ID {id}”.
 */
import type { Templates } from './types.ts';
import { ID_CONTRACTS } from './cat/contracts.id.ts';
import { ID_SIMULATION } from './cat/simulation.id.ts';
import { ID_REPORT } from './cat/report.id.ts';
import { ID_BASIS } from './cat/basis.id.ts';
import { ID_TITLES } from './cat/titles.id.ts';
import { ID_ROWS } from './cat/rows.id.ts';
import { ID_SIGNATURE } from './cat/signature.id.ts';
import { ID_FIELDS } from './cat/fields.id.ts';

const NO_EFFECTS =
	'Hasilnya tidak dapat ditunjukkan sebagai berhasil maupun gagal, jadi tidak ada dampak yang ditampilkan.';
const DESCRIPTOR_ACCOUNT =
	'Ini keterangan dari pembuat file deskriptor, yang dipetakan ke argumen permintaan; keterangan ini tidak diturunkan dari kode kontrak';
const NOT_REPEATABLE =
	'Panggilan yang pernah berhasil bisa gagal jika diulang: order yang sudah dieksekusi, tanda tangan atau nonce yang sudah terpakai, batas waktu atau waktu blok yang sudah lewat.';
const NETWORK_RULES =
	'Aturan khas jaringan {network} pada blok ini, menurut tabel Elume: {fork}, di atas aturan {spec} Ethereum';

export const ID = {
	...ID_CONTRACTS,
	...ID_SIMULATION,
	...ID_REPORT,
	...ID_SIGNATURE,
	...ID_ROWS,
	...ID_BASIS,
	...ID_TITLES,
	...ID_FIELDS,
	// --- Permintaan ---
	MethodNotStated: 'tidak disebutkan: permintaan ini tidak memiliki pembungkus JSON-RPC',
	EnvelopeReadAsBatch:
		'tidak ada: dibaca sebagai parameter wallet_sendCalls (kumpulan panggilan, EIP-5792), karena berisi {fields}',
	UnknownObjectFields:
		'Objek ini tidak memiliki "method", dan juga bukan transaksi ({{"to", "data", "value", …}}), kumpulan panggilan (wallet_sendCalls: {{"calls", …}}), data terstruktur EIP-712 ({{"types", "primaryType", "domain", "message"}}), UserOperation ERC-4337 ({{"sender", "nonce", "callData", …}}), ataupun transaksi Safe dalam format ekspor Safe. Field-nya: {fields}.',
	ChosenChainDiffers:
		'Permintaan ini menyebut jaringan dengan ID {request}, sedangkan Anda memilih jaringan dengan ID {chosen}. Permintaan ini dibaca dan disimulasikan di jaringan dengan ID {request}, tempat dompet akan mengirimnya.',
	// --- Kumpulan panggilan (EIP-5792) ---
	BatchNoCalls: 'Kumpulan panggilan ini tidak berisi panggilan: “calls” kosong.',
	BatchCallsNotList: '“calls” harus berupa daftar panggilan.',
	BatchCallNotObject: 'Panggilan {call} bukan objek yang berisi “to”, “data”, atau “value”.',
	BatchCallEmpty:
		'Panggilan {call} tidak memiliki penerima (“to”) maupun data (“data”): tidak ada yang bisa dikirim.',
	BatchAtomicNotBool: '“atomicRequired” harus bernilai true atau false.',
	BatchChainsDiffer:
		'Panggilan-panggilan ini menyebut jaringan yang berbeda ({first} dan {second}), padahal satu permintaan dikirim di satu jaringan.',
	BatchUnknownField:
		'Objek ini berisi “calls”, seperti kumpulan panggilan (wallet_sendCalls), tetapi juga “{field}”, yang tidak dimiliki kumpulan panggilan.',
	BatchPreparedCalls:
		'Objek ini berisi “calls” dan “key”: itu wallet_prepareCalls dari ERC-7836, yang menyiapkan panggilan untuk ditandatangani nanti; Elume belum dapat membacanya.',
	BatchAtomic:
		'Dompet harus menjalankan {n} panggilan ini sekaligus: semuanya berlaku atau tidak satu pun, tanpa ada hal lain di antaranya.',
	BatchNotAtomic:
		'Dompet boleh mengirim {n} panggilan ini satu per satu: jika salah satunya gagal, panggilan sebelumnya mungkin sudah berlaku.',
	BatchAtomicityNotStated:
		'Permintaan ini tidak menyebutkan apakah panggilan-panggilannya harus dijalankan sekaligus.',
	BatchExecutionUndetermined:
		'Cara dompet menjalankan kumpulan panggilan ini (sebagai satu transaksi lewat kode akun itu sendiri, atau sebagai beberapa transaksi) ditentukan oleh dompet dan akun, bukan oleh permintaan ini.',
	BatchVersionUnknown:
		'{version}: bukan versi yang dikenal Elume (1.0, 2.0.0); field-nya dibaca seperti pada versi 2.0.0',
	CapabilityPaymaster:
		'Biaya jaringan mungkin dibayar pihak lain: permintaan ini meminta dompet memakai paymaster di {host} (ERC-7677). Siapa yang membayar, dan dengan syarat apa, adalah urusan dompet dan layanan tersebut; hal ini tidak disimulasikan.',
	CapabilityPaymasterNoHost:
		'Biaya jaringan mungkin dibayar pihak lain: permintaan ini meminta dompet memakai paymaster (ERC-7677). Siapa yang membayar, dan dengan syarat apa, adalah urusan dompet dan layanan tersebut; hal ini tidak disimulasikan.',
	CapabilityOptional:
		'Permintaan ini meminta fitur dompet {name}, yang ditandai opsional: dompet yang tidak memilikinya boleh mengabaikannya.',
	CapabilityRequired:
		'Permintaan ini mewajibkan fitur dompet {name}: dompet yang tidak mendukungnya harus menolak seluruh permintaan (EIP-5792). Apa yang dilakukan fitur ini tidak dianalisis Elume.',
	BatchRunInOrder:
		'Panggilan disimulasikan secara berurutan; setiap panggilan melihat perubahan dari panggilan sebelumnya.',
	BatchRunAccountNoCode:
		'Dijalankan sebagai {n} transaksi yang dikirim akun ini secara berurutan; di setiap panggilan, pengirimnya (msg.sender) adalah akun ini. Untuk menjalankannya sekaligus, dompet harus meng-upgrade akun ini lebih dulu (EIP-7702); upgrade itu tidak ada dalam permintaan ini dan tidak disimulasikan.',
	BatchRunAccountDelegated:
		'Akun ini didelegasikan kepada {delegate} dan menjalankan kode milik {delegate}. Panggilan dijalankan seolah-olah dikirim langsung oleh akun; kode tersebut, yang akan dipakai dompet untuk menjalankannya, tidak dijalankan dan bisa menambahkan pemeriksaan atau dampak yang tidak ditampilkan di sini.',
	BatchRunAccountContract:
		'Akun ini sebuah kontrak (akun cerdas). Panggilan dijalankan seolah-olah akun ini sendiri yang mengirim masing-masing; kenyataannya, kode akun itulah yang menjalankannya, dan kode itu bisa menambahkan pemeriksaan, biaya, atau dampak yang tidak ditampilkan di sini.',
	BatchRunAccountNotRead:
		'Setiap panggilan dijalankan seolah-olah dikirim oleh akun itu sendiri, secara berurutan (msg.sender dan tx.origin adalah akun ini). Apakah akun ini akun biasa, akun yang didelegasikan, atau kontrak tidak dibaca: akun cerdas, atau dompet yang memakai EIP-7702, menjalankan kumpulan panggilan lewat kode yang bisa menambahkan pemeriksaan atau dampak yang tidak ditampilkan di sini.',
	BatchCapabilitiesNotRun: 'Fitur dompet yang diminta permintaan ini ({names}) tidak dijalankan.',
	RunStoppedInBuiltin: `Eksekusi berhenti di dalam alamat {address}, yang kodenya di jaringan ini menggantikan fungsi bawaan jaringan yang tidak dijalankan Elume. ${NO_EFFECTS}`,
	RunStoppedInNamedBuiltin: `Eksekusi berhenti di dalam alamat {address}, yang di jaringan ini adalah {builtin}: fungsi bawaan jaringan yang tidak dijalankan Elume. ${NO_EFFECTS}`,
	RunStoppedAtReservedAddress: `Eksekusi memanggil alamat {address}, yang tidak memiliki kode dan bukan precompile Ethereum: di jaringan ini alamat itu mungkin fungsi bawaan jaringan, yang tidak dijalankan Elume. ${NO_EFFECTS}`,
	RunUsedAbsentOpcode: `Eksekusi menjalankan {opcode}, yang tidak ada di jaringan ini; Elume menjalankannya seperti di Ethereum. ${NO_EFFECTS}`,
	RunReadUnknownValue: `Eksekusi membaca {opcode}, yang nilainya di jaringan ini tidak diketahui Elume. ${NO_EFFECTS}`,
	RunOutcomeInconclusive: 'tidak dapat disimpulkan: tidak berhasil, tetapi juga tidak gagal',
	RunOutcomeNotRun: 'tidak dijalankan: panggilan sebelumnya tidak berhasil',
	RunOutcomeSucceeds: 'berhasil',
	RunUsedOpcodeNotModelled: `Eksekusi menjalankan {opcode} dengan nilai, yang diperiksa dan dicatat jaringan ini dengan caranya sendiri; Elume tidak memperhitungkan hal itu. ${NO_EFFECTS}`,
	RunReadL1BlockHash: `Eksekusi membaca BLOCKHASH, yang di jaringan ini menjawab dengan hash blok Ethereum seperti yang disimpan ArbOS; Elume tidak memperhitungkan hal itu. ${NO_EFFECTS}`,
	RunUsedMissingNativeCoin: `Eksekusi memindahkan atau membaca koin bawaan, padahal jaringan ini tidak memilikinya: jaringan ini menolak transfer nilai dan membaca setiap saldo sebagai 0. ${NO_EFFECTS}`,
	RunPrecompileInputTooLarge: `Eksekusi memberi precompile {address} input sebesar {length} byte, lebih dari yang diterima jaringan ini di sana ({max} byte): di blockchain, panggilan ini bisa gagal meskipun eksekusi Elume tidak gagal. ${NO_EFFECTS}`,
	RunValueRefused: `Eksekusi memindahkan USDC bawaan ke atau dari alamat {address}, yang ditolak jaringan ini (alamat nol, atau akun dalam daftar blokirnya). ${NO_EFFECTS}`,
	RunBelowReserve: `Eksekusi menyisakan kurang dari 10 MON di alamat {address} setelah MON milik alamat itu dipakai, dan aturan saldo cadangan Monad bisa membuat transaksi ini gagal (revert). ${NO_EFFECTS}`,
	RunGasAboveUnconfirmedCap: `Permintaan ini memberi {gas} gas, lebih dari {cap} yang diasumsikan Elume sebagai batas per transaksi di jaringan ini, batas yang belum dicocokkan dengan sumber resmi jaringan itu: apakah jaringan menolaknya tidak diketahui. ${NO_EFFECTS}`,
	NetworkRules: `${NETWORK_RULES}. Tidak diperhitungkan di sini: {gaps}.`,
	NetworkRulesComplete: `${NETWORK_RULES}. Tidak ada perbedaan dalam tabel yang terlewat.`,
	NetworkRulesReplayed: `${NETWORK_RULES}. {n} sampel transaksi jaringan ini, yang dijalankan ulang dan dicocokkan dengan trace-nya sendiri (November 2026), masing-masing menghasilkan status, gas eksekusi, log, dan perubahan state yang sama dengan di blockchain, tidak termasuk biaya. Tidak diperhitungkan di sini: {gaps}.`,
	NetworkRulesBuiltinsReplayed: `${NETWORK_RULES}, dengan fungsi bawaan koin bawaan jaringan ini dijalankan di sini. {n} transaksinya (blok utuh, diambil sampelnya pada November 2026), yang dijalankan ulang dan dicocokkan dengan bukti transaksi di blockchain, masing-masing menghasilkan status, gas terpakai, dan log yang sama, dan saldo koin bawaan setiap akun di akhir bloknya cocok, tidak termasuk biaya. Tidak diperhitungkan di sini: {gaps}.`,
	NetworkRulesBuiltinsUnreplayed: `${NETWORK_RULES}, dengan fungsi bawaan koin bawaan jaringan ini dijalankan di sini oleh kode yang hanya dicocokkan dengan bukti transaksi testnet, bukan jaringan ini. Tidak diperhitungkan di sini: {gaps}.`,
	NetworkRulesUnknown:
		'Aturan Ethereum saat ini ({fork}, di atas {spec}): Elume tidak mengetahui aturan jaringan {chain}, jadi di bagian yang berbeda (biaya gas, biaya jaringan, fungsi bawaan, nilai yang dibaca dari blok), hasil yang ditampilkan mungkin tidak sama dengan yang dilakukan jaringan itu.',
	NetworkRulesUnknownAtBlock:
		'Aturan Ethereum saat ini ({fork}, di atas {spec}): tabel Elume hanya memiliki aturan jaringan {network} mulai dari blok yang lebih baru, jadi di bagian yang berbeda, hasil yang ditampilkan mungkin tidak sama dengan yang dilakukan jaringan itu.',
	RulesUnconfirmed:
		'Belum dicocokkan dengan sumber resmi jaringan {network}, jadi eksekusi di sini bisa berbeda dari blockchain dalam hal: {items}.',
	// --- Potongan yang disisipkan ke kalimat lain ---
	InCode: '{ident}',
	// --- Tampilan ERC-7730 ---
	DescriptorInRegistry: '{path} di registri resmi',
	DescriptorInRegistryViaImplementation:
		'{path} di registri resmi, terikat ke kontrak implementasi proksi (lihat pemeriksaan kontrak)',
	DescriptorNoneFoundNoReason: 'tidak ditemukan',
	DescriptorNoneForAddress:
		'tidak ditemukan: tidak ada file deskriptor untuk jaringan {chain} dan alamat {address}',
	DescriptorNoneUnsupportedDomain:
		'tidak dicari: file deskriptor hanya dicari untuk pesan EIP-712 yang domainnya memiliki chainId dan verifyingContract',
	RenderedWithErc20Template:
		'Registri tidak memiliki file deskriptor untuk kontrak ini, tetapi selector fungsinya termasuk ERC-20, jadi argumennya ditampilkan sebagai panggilan ERC-20. Selector hanya 4 byte: apakah kontrak ini berperilaku seperti token standar belum dipastikan.',
	TemplateSaysWithFields:
		'“{intent}”, dengan field di bawah: argumen didekode sebagai fungsi ERC-20 yang disebut oleh selector. Kode kontraklah yang menentukan apa yang sebenarnya dilakukan panggilan ini.',
	TemplateSays:
		'“{intent}”: argumen didekode sebagai fungsi ERC-20 yang disebut oleh selector. Kode kontraklah yang menentukan apa yang sebenarnya dilakukan panggilan ini.',
	DescriptorSaysWithFieldsAttested: `“{intent}”, dengan field di bawah. ${DESCRIPTOR_ACCOUNT}, meskipun auditor yang Anda percayai telah mengesahkan file deskriptor ini.`,
	DescriptorSaysAttested: `“{intent}”. ${DESCRIPTOR_ACCOUNT}, meskipun auditor yang Anda percayai telah mengesahkan file deskriptor ini.`,
	DescriptorSaysWithFields: `“{intent}”, dengan field di bawah. ${DESCRIPTOR_ACCOUNT}, dan belum disahkan oleh auditor mana pun yang Anda percayai.`,
	DescriptorSays: `“{intent}”. ${DESCRIPTOR_ACCOUNT}, dan belum disahkan oleh auditor mana pun yang Anda percayai.`,
	NamesShownForAddresses:
		'Nama dan simbol token berasal dari kontrak token itu sendiri, dan nama ENS dari reverse record yang sudah diperiksa balik: kontrak bisa menamai dirinya apa saja. Alamatnya ditampilkan di samping setiap nama.',
	DescriptorAttested:
		'{auditor} mengesahkan file deskriptor ini (UID {uid}): tanda tangannya cocok dengan auditor tersebut, mencakup hash file deskriptor seperti yang ditampilkan di sini, dan tidak dicabut di EAS',
	NoTrustedAuditors:
		'Belum ada auditor yang diatur di pengaturan Anda, jadi apakah ada pihak yang mendukung kebenaran file deskriptor ini tidak diperiksa. Anggap tampilan ini sebagai pratinjau: tambahkan alamat auditor untuk memeriksa pengesahannya.',
	DescriptorKeyDiffers:
		'Kunci formatnya {key}, sedangkan fungsi pada ABI terverifikasi adalah {abi}: selector-nya sama, tetapi tipenya berbeda, jadi file deskriptor menampilkan byte ini sebagai sesuatu yang bukan isi sebenarnya.',
	RenderingMisreads:
		'{path}: mesin deskriptor membaca {shown}, sedangkan dekode yang ketat membaca {strict}.',
	UnshownArgumentsInMessage:
		'{n|=1:Argumen {paths} ada|other:{n} argumen ({paths}) ada} di dalam pesan, tetapi tidak ditampilkan dan tidak ditandai tersembunyi oleh file deskriptor.',
	UnshownArgumentsInCall:
		'{n|=1:Argumen {paths} ada|other:{n} argumen ({paths}) ada} di dalam panggilan, tetapi tidak ditampilkan dan tidak ditandai tersembunyi oleh file deskriptor; argumen yang didekode di pemeriksaan kontrak menampilkan semuanya.',
	CoverageButTrailing:
		'setiap argumen {whole} ditampilkan atau ditandai tersembunyi oleh file deskriptor; {bytes} byte setelahnya tidak ditampilkan oleh tampilan mana pun',
	TrailingBytesNoRendering:
		'Ada {bytes} byte calldata setelah semua argumen yang dibaca tampilan ini: kode di alamat tersebut bisa membacanya, dan tidak ada apa pun di sini yang menunjukkan isinya.',
	CoverageComplete:
		'setiap argumen {whole} ditampilkan atau ditandai tersembunyi oleh file deskriptor',
	HiddenOnPurpose:
		'{paths}: ditandai tidak pernah ditampilkan oleh pembuat file deskriptor, yang menilai bagian ini tidak perlu ditampilkan.',
	// --- Kartu: kode, kode sumber, nama, profil ---
	CardHasCode: '{address}: memiliki kode',
	CardNoCode: '{address}: tidak memiliki kode',
	HasCode: 'memiliki kode',
	NoCode: 'tidak memiliki kode',
	SourcesReproduced: 'kode sumber dihasilkan ulang di sini',
	ChannelServesSources: '{channel} menyediakan kode sumber terverifikasi',
	NoVerifiedSources: 'tidak ditemukan kode sumber terverifikasi',
	SourcesNotCheckedNoCode: 'kode sumber tidak diperiksa: tidak ada kode di alamat ini',
	SourcesNotCheckedUnreadable: 'kode sumber tidak diperiksa: kodenya tidak dapat dibaca',
	SourcesNotCheckedDelegated:
		'kode sumber tidak diperiksa: akun yang didelegasikan kepada {delegate} (kodenya adalah penanda delegasi 0xef0100…): kode sumber kontrak delegasinya ada di kartunya sendiri',
	Name: '{name}',
	ProfileNotAskedNoExplorer:
		'tidak ditanyakan: Elume tidak mengenal block explorer untuk jaringan ini',
	ProfileAskedNoAnswerYet: 'sudah ditanyakan ({url}), belum ada jawaban',
	ProfileAnswered: 'sudah dijawab ({url})',
	ProfileAskedNoUsableAnswer: 'sudah ditanyakan ({url}), tidak ada jawaban yang bisa dipakai',
	ProfileAskedHttp: 'sudah ditanyakan ({url}), tidak ada jawaban yang bisa dipakai: HTTP {status}',
	// --- Daftar ---
	OnBlockList:
		'alamat ini ada di {title}, daftar blokir yang diterbitkan {publisher} (entrinya: {entry})',
	TokenListNamesTokenWithDecimals:
		'daftar {title} dari {publisher} menyebut alamat ini sebagai token {token} ({decimals} desimal)',
	TokenListNamesTokenWithDecimalsS:
		'daftar {title} dari {publisher} menyebut alamat ini sebagai token {token} ({decimals} desimal)',
	TokenListNamesToken: 'daftar {title} dari {publisher} menyebut alamat ini sebagai token {token}',
	TokenListNamesTokenS: 'daftar {title} dari {publisher} menyebut alamat ini sebagai token {token}',
	AllowListNames: 'daftar {title} dari {publisher} menyebut alamat ini sebagai {entry}',
	AllowListNamesS: 'daftar {title} dari {publisher} menyebut alamat ini sebagai {entry}',
	OnNoList: 'tidak ada di daftar mana pun',
	ListNotLoaded: 'tidak diperiksa: {title} tidak dapat dimuat ({why})',
	ListNotFetchedYet: 'belum diambil',
	ListNotFetchedForChain: 'tidak diambil untuk jaringan {chain}',
	ListTooManyEntries: 'lebih dari {n} entri',
	ListFileHttp: '{file}: HTTP {status}',
	ListFileTooLarge: '{file}: melebihi batas ukuran',
	ListFileNotJson: '{file}: bukan JSON',
	ListFileFailed: '{file}: {reason}',
	// --- Digest ---
	DigestOf: '{digest} ({covers})',
	CoversCalldataTo: 'calldata (ke {to}), {bytes} byte',
	CoversCalldataCreation: 'calldata (pembuatan kontrak), {bytes} byte',
	CoversCallTo: 'panggilan {n} (ke {to}), {bytes} byte',
	CoversCallCreation: 'panggilan {n} (pembuatan kontrak), {bytes} byte',
	CoversTypedData: 'data terstruktur',
	CoversMessage: 'pesan, {bytes} byte',
	// --- Waktu ---
	TimeAt: '{time} ({unix})',
	TimeLargestDate:
		'{time} ({unix}, nilai uint{bits} terbesar: ini sebuah tanggal, bukan “tidak pernah”)',
	TimeNeverLargest: 'tidak pernah (nilai uint{bits} terbesar)',
	TimeNeverInPractice: '{time} ({unix}): pada praktiknya tidak pernah',
	TimeBeyond9999: '{n}, melewati tahun 9999: pada praktiknya tidak pernah',
	// --- Apa yang diberikan sebuah panggilan, menurut selector-nya ---
	RawUnitsUnlimitedInEffect:
		'{n}, pada praktiknya tanpa batas jumlah (2^128 unit mentah atau lebih)',
	RawUnits: '{n} unit mentah',
	ExpiresEndOfBlock: 'akhir blok tempat izin ini ditetapkan (expiration 0)',
	Permit2At: 'Permit2 ({address})',
	NotPermit2At: '{address} (memiliki fungsi Permit2, tetapi bukan alamat resmi Permit2)',
	DelegateScopeComet:
		'di Compound III (Comet; fungsi allow ada di ekstensi CometExt), manajer dapat menarik dan mentransfer aset dasar serta agunan milik akun ini, dan meminjam atas nama akun ini (hasPermission milik Comet).',
	DelegateScopeMorpho:
		'di Morpho Blue, alamat yang diberi otorisasi dapat menarik dana, meminjam, dan menarik agunan atas nama akun ini (_isSenderAuthorized milik Morpho).',
	DelegateScopeAave:
		'di Aave V3, penerima delegasi dapat meminjam atas kredit pemberi delegasi, paling banyak sejumlah yang ditandatangani (delegasi kredit): utangnya menjadi utang pemberi delegasi.',
	DelegateScopeUnknown:
		'apa yang boleh dilakukan penerima delegasi di sana (meminjam, menukarkan kembali, memindahkan posisi) ditentukan oleh kodenya.',
	SetsAllowance:
		'Menetapkan izin {spender} atas token milik pengirim di kontrak {contract} menjadi {amount}: pihak itu lalu dapat memindahkannya kapan saja, sampai izinnya habis terpakai atau dicabut.',
	RaisesAllowance:
		'Menaikkan izin {spender} atas token milik pengirim di kontrak {contract} sebesar {amount}: pihak itu lalu dapat memindahkannya kapan saja, sampai izinnya habis terpakai atau dicabut.',
	ApprovesCollection:
		'Mengizinkan {operator} memindahkan setiap token milik pengirim di kontrak {contract}, sekarang maupun nanti, sampai izinnya dicabut.',
	MakesOwner:
		'Menjadikan {owner} pemilik kontrak {contract}: apa pun yang boleh dilakukan pemilik di sana (meng-upgrade-nya, mengatur parameternya, memindahkan isinya) ditentukan oleh kodenya.',
	PointsAtNewCode:
		'Mengarahkan kontrak {contract} ke kode baru, {code}: sejak saat itu, kode tersebutlah yang menentukan apa yang dilakukan kontrak {contract}.',
	MakesAdmin: 'Menjadikan {admin} admin kontrak {contract}, yang dapat meng-upgrade kontrak itu.',
	CreditDelegation:
		'Mengizinkan {delegatee} meminjam paling banyak {amount} aset dari token utang ini atas kredit pengirim (delegasi kredit Aave V3, approveDelegation di kontrak {contract}, sesuai definisi DebtTokenBase milik Aave): utangnya menjadi utang pengirim, sedangkan aset yang dipinjam masuk ke {delegatee}.',
	SubmitsDelegateSignature:
		'Mengirimkan tanda tangan {owner} yang mengizinkan {who} bertindak atas nama akun itu di kontrak {contract} ({function}): {scope}',
	GrantsDelegate:
		'Mengizinkan {who} bertindak atas nama pengirim di kontrak {contract} ({function}): {scope}',
	GrantsRole:
		'Memberi {who} peran {role} di kontrak {contract}: apa yang diizinkan peran itu ditentukan oleh kodenya.',
	SendsRawUnits: 'Mengirim {n} unit mentah token di kontrak {contract} kepada {recipient}.',
	SetsAllowanceByPermit:
		'Menetapkan izin {spender} atas token {senders|true:milik pengirim|false:milik {owner} (bukan pengirim)} di kontrak {contract} menjadi {amount}, dengan permit yang ditandatangani {owner} ({usable}): pihak itu lalu dapat memindahkannya kapan saja, sampai izinnya habis terpakai atau dicabut.',
	SetsAllowanceByDaiPermit:
		'Menetapkan izin {spender} atas token {senders|true:milik pengirim|false:milik {owner} (bukan pengirim)} di kontrak {contract} menjadi {amount}, dengan permit yang ditandatangani {owner} ({usable}; permit allowed khas DAI, tanpa batas jumlah): pihak itu lalu dapat memindahkannya kapan saja, sampai izinnya habis terpakai atau dicabut.',
	UsableAnyTimeDai: 'dapat dipakai kapan saja: expiry 0 pada DAI tidak pernah kedaluwarsa',
	UsableUntil: 'dapat dipakai sampai {time}',
	SelfPermit:
		'Membuat kontrak {contract} mengirimkan permit bertanda tangan milik pengirim (selfPermit) ke token di {token}: izin kontrak {contract} atas token milik pengirim di sana menjadi {amount}, sampai habis terpakai atau dicabut.',
	SelfPermitIfNecessary:
		'Membuat kontrak {contract} mengirimkan permit bertanda tangan milik pengirim (selfPermit) ke token di {token}: izin kontrak {contract} atas token milik pengirim di sana menjadi {amount}, sampai habis terpakai atau dicabut (IfNecessary: hanya jika izin yang ada saat itu kurang dari jumlah tersebut; jika tidak, tidak ada yang dikirim dan izinnya tetap seperti semula).',
	Permit2Approves:
		'Mengizinkan {spender} memindahkan paling banyak {amount} token milik pengirim di {token} lewat {permit2}{until|TimeNeverLargest:; kedaluwarsa: {until}|other:, sampai {until}}. Permit2 hanya memindahkan token jika pengirim sudah memberi izin kepada Permit2 untuk token tersebut.',
	Permit2SubmitsPermit:
		'Mengirimkan permit yang ditandatangani {owner} ({deadline|TimeNeverLargest:kedaluwarsa: {deadline}|other:dapat dipakai sampai {deadline}}) ke {permit2}: setelah itu, {spender} dapat memindahkan, dari token {senders|true:milik pengirim|false:milik {owner} (bukan pengirim)}, {allowances}. Permit2 hanya memindahkan token jika pemiliknya sudah memberi izin kepada Permit2 untuk token tersebut.',
	UpToAtUntil:
		'paling banyak {amount} di token {token}{until|TimeNeverLargest:; kedaluwarsa: {until}|other: sampai {until}}',
	Permit2MovesUnderAllowances:
		'Membuat {permit2} memindahkan {moves}, berdasarkan izin yang dipegang Permit2 untuk pemanggilnya.',
	Permit2MovesBySignature:
		'Membuat {permit2} memindahkan {moves}, dengan tanda tangan dari pemilik token itu.',
	MovesFromSender: '{amount} token di {token} dari pengirim kepada {to}',
	MovesFrom: '{amount} token di {token} dari {from} kepada {to}',
	MovesAt: 'Memindahkan {what} dari {from} kepada {to} di kontrak {contract}.',
	AmountOfTokenId: '{n} unit token ID {id}',
	TokenId: 'token ID {id}',
	RawUnitsOrTokenId: '{id} unit mentah (atau token ID {id})',
	BySelector:
		'{what} Fungsi ini dikenali dari selector 4 byte-nya sebagai {signature}; fungsi lain bisa memakai selector yang sama, dan kode kontraknyalah yang menentukan apa yang dilakukannya.',
	InCallsBySelector:
		'Di {path}: {what} Fungsi ini dikenali dari selector 4 byte-nya sebagai {signature}; fungsi lain bisa memakai selector yang sama, dan kode kontraknyalah yang menentukan apa yang dilakukannya.',
	InnerCall: 'panggilan dalam {n} ({signature})',
	// --- Bentuk permintaan ---
	AddressIfIncluded: '{address} (jika transaksinya masuk blok)',
	CreateAddressNoSender: 'tidak diketahui: permintaan ini tidak menyebutkan pengirim',
	CreateAddressNoNonce:
		'tidak diketahui: alamatnya bergantung pada nonce, yang diserahkan permintaan ini kepada dompet',
	PlainTransferByShape:
		'Tidak ada calldata, jadi tidak ada fungsi yang dipanggil. Jika penerimanya kontrak, kode receive atau fallback-nya tetap berjalan; hal ini belum diperiksa.',
	CallsFunctionOn:
		'Memanggil fungsi {selector} di {to}. Pemeriksaan kontrak di bawah mengenali fungsinya dan mendekode argumennya bila bisa; bagian ERC-7730 menunjukkan bagaimana file deskriptor menjelaskannya, bila ada.',
	CallsFunctionOnRecipient:
		'Memanggil fungsi {selector} di alamat penerima. Pemeriksaan kontrak di bawah mengenali fungsinya dan mendekode argumennya bila bisa; bagian ERC-7730 menunjukkan bagaimana file deskriptor menjelaskannya, bila ada.',
	CallWithoutSelector:
		'Calldata ini kurang dari 4 byte, jadi tidak menyebut fungsi apa pun; kode fallback milik penerima yang akan menerimanya.',
	DeploymentInitCode:
		'Tidak ada penerima, jadi calldata dipakai sebagai init code untuk kontrak baru. Apa yang dilakukan kontrak itu belum diperiksa.',
	// --- Ringkasan ---
	NotReducedToItems:
		'Hal ini tidak dirangkum ke dalam butir ringkasan: laporan lengkap di bawah menjelaskan apa yang diketahui tentangnya.',
	ItemsFromRequestData:
		'Simulasi tidak menunjukkannya, jadi butir di sini adalah apa yang disebut oleh data permintaan, bukan apa yang ditunjukkan saat permintaan dijalankan.',
	BackNotSplitPerItem:
		'Order ini memberikan {given} butir sekaligus untuk satu butir yang dibayarkan kepada pembuat order: imbalannya tidak dibagi per butir yang diberikan, jadi imbalan itu dicantumkan pada order di atas, bukan pada setiap butir di sini.',
	// --- Tanda tangan ---
	TokenHonoursPermitUnchecked:
		'Apakah kontrak di alamat verifikasi menerapkan EIP-2612 sesuai spesifikasinya belum diperiksa; kodenya yang menentukan.',
	// --- Izin yang dipakai saat eksekusi ---
	OnlyLosesAssets:
		'Pada kondisi yang teramati, {account} hanya kehilangan aset (tidak termasuk gas). Begitulah bentuk sebuah pembayaran atau pemberian, dan begitu pula bentuk permintaan yang mengirim aset ke tempat yang tidak dimaksud penanda tangan: periksa ke mana aset itu pergi.',
	AllowanceLeftNotDetermined:
		'{owner} memberi {spender} izin atas token {token} dalam eksekusi ini, lalu {spender} memindahkan token tersebut: sisa izinnya tidak dapat ditentukan, karena allowance() milik token itu tidak menjawab setelah panggilan dijalankan.',
	// --- Pemeriksaan kontrak ---
	SelectorNotInAbi:
		'Selector {selector} tidak ada di ABI di atas. Panggilan ini mungkin sampai ke kode yang tidak dikenali pemeriksaan ini (proksi buatan sendiri, atau fungsi fallback).',
	NotAContract:
		'RPC tidak mengembalikan kode di alamat ini pada blok yang dibaca: saat ini tidak ada fungsi yang berjalan di sana, dan calldata hanyalah data; kode tetap bisa dipasang di alamat itu nanti. Tidak ada hal lain yang dicari.',
	// --- Yang tidak diperhitungkan simulasi ---
	SafeExecViaExecTransaction:
		'Dijalankan sebagai penanda tangan yang memanggil execTransaction milik Safe, jadi kode Safe sendiri yang melakukan panggilan, seperti di blockchain (msg.sender adalah Safe; DELEGATECALL menjalankan kode tujuan dalam konteks Safe itu sendiri). Penanda tangan berperan sebagai pengeksekusi di sini, mewakili siapa pun yang nanti mengeksekusinya: di sini tx.origin dan pemanggil execTransaction adalah penanda tangan, dan guard yang membatasi siapa yang boleh mengeksekusi bisa memutuskan lain untuk pengeksekusi lain. Tidak ada ETH yang ikut dikirim: pengeksekusi yang mengirim ETH menambah aset yang dipegang Safe untuk panggilan itu.',
	ApprovalsAsApprovedHashes:
		'Persetujuan para pemilik diberikan sebagai tanda tangan approved-hash Safe (v = 1); transaksi sebenarnya membawa tanda tangan mereka sendiri. Pemeriksaan Safe memperlakukan keduanya sama; guard yang memeriksa byte tanda tangan akan melihat byte yang berbeda di sini.',
	SafeExecDirect:
		'Dijalankan sebagai Safe yang memanggil alamat tujuan secara langsung: msg.sender adalah Safe, seperti di blockchain; tx.origin di sini adalah Safe, bukan siapa pun yang mengeksekusinya. Yang tidak dijalankan: tanda tangan para pemilik dan ambang batas tanda tangan, pemeriksaan nonce, pemeriksaan guard sebelum dan sesudah panggilan, dan pengembalian gas (gasPrice). Kode Safe sendiri juga tidak dijalankan; panggilan dilakukan seperti yang dilakukan Safe 1.3.0 dan 1.4.1 (kode sumber yang dipublikasikan).',
	NewContractNotExamined:
		'Kodenya hanya ditampilkan ukurannya: apa yang dilakukannya, dan apakah kode itu cocok dengan kode sumber yang dipublikasikan, tidak diperiksa di sini.',
	UserOpExecutionContext:
		'Akun ini dipanggil oleh EntryPoint (msg.sender, seperti pada operasi sungguhan), tetapi tx.origin di sini adalah EntryPoint, bukan bundler, dan callGasLimit tidak diterapkan.',
	RunThroughEntryPoint:
		'Dikirim seperti yang dilakukan bundler: handleOps dengan satu operasi ini, dari bundler pengganti yang sekaligus menjadi penerima imbalannya, jadi validasi EntryPoint (tanda tangan, nonce, prefund, paymaster), eksekusi, dan postOp berjalan seperti di blockchain. Di sini gas dihitung tanpa biaya dasar, jadi biaya yang dibayarnya berbeda; operasi lain dari bundler dalam bundle yang sama tidak dijalankan.',
	RefusedThenRunDirectly:
		'EntryPoint menolak operasi ini (lihat Validasi): jika dikirim apa adanya, operasi ini tidak akan dieksekusi, kecuali yang gagal di sini adalah sesuatu yang hanya disediakan bundler. Yang ditampilkan adalah panggilan akun yang dijalankan langsung, tanpa validateUserOp, prefund, atau paymaster: apa yang akan dilakukan panggilan itu jika dieksekusi, bukan apa yang terjadi jika operasi ini dikirim.',
	FailingOperationStillIncluded:
		'Jika panggilan akun gagal (revert), EntryPoint tetap memasukkan operasi ini dan akun (atau paymaster-nya) tetap membayar biayanya; hanya dampak panggilannya yang dibatalkan.',
	// --- Transaksi yang dimasukkan lewat hash atau tautan ---
	RpcYours: 'RPC Anda ({host})',
	RpcRelay: 'relay Elume',
	RpcPublic: 'RPC publik {host}',
	NetworkById: 'jaringan dengan ID {id}',
	NetworkByIdListed: 'jaringan dengan ID {id}',
	LinkTestnet:
		'{host} adalah {network}, jaringan uji yang tidak dijalankan Elume. Transaksinya tidak dicari di jaringan lain.',
	LinkUserOperation:
		'{host} menautkan ke sebuah UserOperation ERC-4337: hash-nya bukan hash transaksi, dan Elume belum bisa mencari UserOperation. Untuk menjelaskan bundle yang membawanya, tempel hash transaksi bundle tersebut.',
	LinkSafeTransaction:
		'{host} menautkan ke transaksi Safe: hash-nya adalah hash milik Safe sendiri, bukan transaksi di blockchain, dan Elume belum bisa mencarinya. Tempel permintaan tanda tangannya, atau hash transaksi yang mengeksekusinya.',
	LinkNetworkNotRun: '{host} menyebut jaringan {chain}, jaringan yang tidak dijalankan Elume.',
	LinkNotATransaction:
		'{host} adalah block explorer yang dikenal Elume, tetapi halaman ini bukan halaman transaksi: tempel tautan ke satu transaksi (…/tx/0x…), atau hash-nya.',
	LinkHostUnknown:
		'Situs tautan ini, {host}, tidak dikenal Elume: jaringannya tidak diambil dari situs itu.',
	LinkNamesNoNetwork: 'Tautan ini ({host}) tidak menyebutkan jaringan.',
	LinkUnknownNetwork:
		'Tautan ini ({host}) menyebut jaringan {name}, yang tidak dikenal Elume dengan nama itu: jaringannya tidak diambil dari tautan.',
	TxProbing:
		'Mencari transaksi {hash} lewat relay Elume di {n} jaringan yang dilayaninya ({answered} sudah menjawab)…',
	TxFetching: 'Mencari transaksi {hash} di {network}…',
	TxNotFound:
		'Tidak ada transaksi dengan hash {hash} di {network}: {rpc} menjawab bahwa transaksi itu tidak ada padanya. Transaksi ini mungkin ada di jaringan lain, belum terlihat oleh node ini, dibuang atau diganti (hal ini hanya terlihat di mempool, dan tidak ada node yang menyimpannya sebagai fakta), atau sama sekali bukan hash transaksi: bisa hash UserOperation, transaksi Safe, pesan, atau blok.',
	TxNotFoundMaybeUserOperation:
		'{host} juga menampilkan UserOperation ERC-4337 berdasarkan hash-nya di halaman transaksinya: ini mungkin salah satunya, dan Elume belum bisa mencari UserOperation.',
	TxIsBlockHash: 'Ini hash blok {block} di {network}, bukan hash transaksi.',
	TxNotOnRelay:
		'Relay Elume tidak menemukan transaksi dengan hash ini di {n} jaringan yang dilayaninya ({networks}). Pilih jaringan tempat mencarinya: transaksi akan dicari di sana, lewat RPC jaringan itu.',
	TxRelayIncomplete:
		'Relay Elume menjawab untuk {answered} dari {n} jaringan yang dilayaninya dan tidak menemukan transaksi dengan hash ini di jaringan-jaringan itu; {unanswered} tidak menjawab. Pilih jaringan tempat mencarinya.',
	TxOnSeveral:
		'Transaksi dengan hash ini ada di {n} jaringan: {networks}. Hash yang sama memang bisa ada di beberapa jaringan (transaksi yang ditandatangani tanpa ID jaringan lalu dijalankan ulang; deployment tanpa kunci): pilih mana yang ingin dijelaskan.',
	TxLookupFailed: 'Transaksi {hash} tidak dapat dibaca di {network}: {why}',
	TxNotRequestDeposit:
		'Deposit yang dibuat jaringan ini dari L1 (tipe {kind}): tidak ada yang menandatanganinya di jaringan ini, jadi tidak ada permintaan yang perlu dijelaskan. Hanya bukti transaksinya yang ditampilkan.',
	TxNotRequestSystem:
		'Transaksi yang dibuat jaringan itu sendiri (tipe {kind}): tidak ada yang menandatanganinya, jadi tidak ada permintaan yang perlu dijelaskan. Hanya bukti transaksinya yang ditampilkan.',
	TxNotRequestTempo:
		'Transaksi Tempo (tipe 0x76: kumpulan panggilan dengan aturan biayanya sendiri), yang belum bisa disusun ulang oleh Elume: hanya bukti transaksinya yang ditampilkan.',
	TxNotRequestUnknown:
		'Transaksi bertipe {kind}, yang tidak disusun ulang oleh Elume: hanya bukti transaksinya yang ditampilkan.',
	TxNotRebuilt:
		'Transaksi seperti yang dikembalikan {rpc} tidak dapat disusun ulang menjadi permintaan: {why}',
	MinedSucceeded:
		'Berhasil: di blok {block}, transaksi nomor {position} dari {count}, pada {time}.',
	MinedFailed:
		'Gagal (revert): di blok {block}, transaksi nomor {position} dari {count}, pada {time}. Transaksi yang gagal (revert) tidak mengubah apa pun selain nonce dan saldo pengirim (biaya jaringan).',
	MinedReceiptUnread:
		'Di blok {block}, transaksi nomor {position} dari {count}, pada {time}; bukti transaksinya tidak dapat dibaca, jadi apakah transaksi ini berhasil tidak diketahui: {why}',
	MinedPending:
		'Belum masuk blok, menurut jawaban {rpc} (blok terbarunya {head}). Transaksi ini dijelaskan seolah-olah dikirim sekarang.',
	MinedFee: 'Biaya yang dibayar: {fee} ({gas} gas dengan harga {price} per gas).',
	MinedFeeL1:
		'Biaya yang dibayar: {fee} ({gas} gas dengan harga {price} per gas, ditambah biaya data L1 sebesar {l1}).',
	MinedConfirmations: '{n} blok sesudahnya, dihitung sampai blok {head}.',
	MinedFrom: 'Menurut jawaban {rpc}: transaksi dan bukti transaksinya.',
	MinedSenderIsCoinbase:
		'Pengirim {sender} juga penerima biaya blok ini (coinbase-nya), menurut header blok.',
	MinedPre155:
		'Ditandatangani tanpa ID jaringan (sebelum EIP-155): transaksi ini berlaku di jaringan mana pun yang menerimanya; ini jaringan tempat transaksi itu ditemukan.',
	MinedRebuilt:
		'Permintaan di bawah disusun ulang dari transaksi {hash} seperti yang dikembalikan {rpc}: pengirim, penerima, nilai, data, batas gas, dan nonce-nya, serta access list, blob hash, dan otorisasinya bila ada.',
	MinedArbitrumGas:
		'Batas gas yang disusun ulang adalah {limit} milik transaksi ini dikurangi {l1} gas yang menurut bukti transaksi dipakai untuk data L1: itulah gas yang tersedia untuk eksekusi.',
	MinedBundle:
		'Transaksi ini adalah bundle berisi {n} UserOperation (handleOps ERC-4337): yang dijelaskan di bawah adalah panggilan dari bundler. Untuk menjelaskan satu operasi, permintaannya sendiri diperlukan; mencarinya berdasarkan hash belum didukung.',
	MinedFeeNotIncluded:
		'Saldo hasil eksekusi ulang tidak memperhitungkan biaya jaringan: biaya yang dibayar adalah yang tercatat di bukti transaksi.',
	MinedFeeNotIncludedBlob:
		'Saldo hasil eksekusi ulang tidak memperhitungkan biaya gas (biaya yang dibayar adalah yang tercatat di bukti transaksi), tetapi memperhitungkan biaya blob, yang ditagih dalam eksekusi ini.',
	MinedLaterNotChecked:
		'Apa yang ditinggalkannya adalah hasil eksekusi ulang, tepat sebelum transaksi ini masuk blok; apakah hal itu masih berlaku hari ini tidak diperiksa di sini.',
	MomentBeforeApplied:
		'Dijalankan ulang tepat sebelum transaksi ini: kondisi setelah blok {parent}, ditambah {n} transaksi sebelumnya di blok {block}, dari trace blok milik {rpc}.',
	MomentBeforeFirst:
		'Dijalankan ulang tepat sebelum transaksi ini, transaksi pertama di blok {block}: kondisi setelah blok {parent}, tanpa transaksi lain sebelumnya.',
	MomentBeforeNotApplied:
		'Dijalankan ulang di awal blok {block}, bukan tepat sebelum transaksi ini: perubahan dari {n} transaksi sebelumnya di blok itu tidak diterapkan ({why}).',
	MomentBeforeUnread: 'Kondisi tepat sebelum transaksi ini tidak dapat dibaca: {why}',
	MomentNow:
		'Dijalankan ulang pada kondisi terbaru (blok {block}) seolah-olah panggilan yang sama dikirim sekarang.',
	NowPreface: `Transaksi ini sudah masuk blok (blok {block}; di blockchain, transaksi ini {status}). Nonce {nonce} miliknya sudah terpakai, jadi transaksi ini tidak bisa dikirim lagi apa adanya; eksekusi ini mengabaikan nonce dan hanya menjalankan panggilannya. ${NOT_REPEATABLE}`,
	NowPrefaceNext: `Transaksi ini sudah masuk blok (blok {block}; di blockchain, transaksi ini {status}). Nonce {nonce} miliknya sudah terpakai (nonce berikutnya milik pengirim adalah {next}), jadi transaksi ini tidak bisa dikirim lagi apa adanya; eksekusi ini mengabaikan nonce dan hanya menjalankan panggilannya. ${NOT_REPEATABLE}`,
	NowAuthorizations:
		'{n} otorisasinya ditandatangani untuk nonce yang kini sudah terpakai: protokol melewati otorisasi seperti itu, jadi eksekusi ini tidak menerapkannya seperti transaksi aslinya.',
	MinedOriginal: 'Transaksi aslinya {status} di blockchain (bukti transaksi).',
	RerunAgrees:
		'Eksekusi ulang {status}, sama seperti transaksi ini di blockchain (bukti transaksi).',
	RerunNotReproduced:
		'Di blockchain, transaksi ini {chain}; eksekusi ulang di sini {run}: eksekusi ulang tidak menghasilkan ulang transaksi ini, jadi apa yang dipindahkannya tidak ditampilkan sebagai apa yang terjadi.',
	RerunGasSame: 'Gas {gas}, sama dengan yang tercatat di bukti transaksi.',
	RerunGasDiffers:
		'Gas berbeda: {run} di sini, {chain} di blockchain. Kondisi atau aturan di sini tidak persis sama dengan di blockchain, jadi eksekusi ulang ini tidak persis sama.',
	RerunGasNotCompared: 'Gas tidak dibandingkan dengan yang tercatat di bukti transaksi: {why}.',
	ListNoEntriesForChain:
		'sudah dimuat, tetapi tidak ada entri untuk jaringan {chain}: di sana tidak ada yang diperiksa olehnya',
	DelegateScopeVenus:
		'di Venus, delegasi yang disetujui dapat meminjam untuk akun ini, dengan utang menjadi milik akun dan dananya dibayarkan kepada delegasi (borrowBehalf), serta menebus aset yang disetor akun ini, dibayarkan kepada delegasi (redeemBehalf, redeemUnderlyingBehalf): delegasi dapat mengambil agunan dan meninggalkan utangnya pada akun (kode pasar Venus memeriksa comptroller.approvedDelegates).',
	GapRpcFailed: '{method}: {why}'
} satisfies Templates;
