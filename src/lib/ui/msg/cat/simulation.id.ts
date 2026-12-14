/**
 * Pesan core, bagian simulasi (eksekusi, kondisi blok, izin yang dihasilkan, Safe, UserOperation,
 * EIP-7702): templat Bahasa Indonesia untuk setiap id. Disebarkan ke `ID` (`../id.ts`).
 *
 * `HowMuch*` disisipkan di depan token: “{spender} lalu dapat memindahkan {how_much} token
 * {token} Anda”, jadi setiap bentuknya berakhir dengan “dari”. Simulasi menunjukkan kondisi
 * pada satu blok; apa yang terjadi di blockchain nanti tidak pernah dijanjikan.
 */
import type { MsgKey, Template } from '../types.ts';

const OWNER_CHECK = 'jika factory berperilaku sama di sana';

export const ID_SIMULATION = {
	RunOutcomeReverts: 'gagal (revert): {reason}',
	RunOutcomeHalts: 'berhenti ({reason}), menghabiskan seluruh gasnya',
	RunOutcomeRefused: 'ditolak sebelum dijalankan: {reason}',
	RunOutcomeApproximated: '{outcome} (dalam perkiraan)',
	ThroughEntryPointSucceeds:
		'handleOps menjalankannya: validasi lolos (milik akun, dan paymaster bila ada, dengan tanda tangan operasi itu sendiri) dan panggilan akun berhasil',
	ThroughEntryPointReverts:
		'handleOps menjalankannya: validasi lolos, tetapi panggilan akun gagal (revert)',
	ThroughEntryPointRevertsBecause:
		'handleOps menjalankannya: validasi lolos, tetapi panggilan akun gagal (revert): {reason}',
	OperationCallFails:
		'EntryPoint memvalidasinya, jadi operasi ini dimasukkan dan membayar biayanya, tetapi panggilan akun gagal (revert): dampaknya dibatalkan.',
	OperationCallFailsBecause:
		'EntryPoint memvalidasinya, jadi operasi ini dimasukkan dan membayar biayanya, tetapi panggilan akun gagal (revert) ({reason}): dampaknya dibatalkan.',
	ValidationFailsHere:
		'tidak lolos di sini: {why}. Panggilan akun di bawah dijalankan tanpa validasi ini, sebagai perkiraan (validasi bisa gagal di sini karena tidak ada hal yang biasanya disediakan bundler: paymaster, dana, aggregator)',
	CallArgs: '{signature}: {args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:kosong|other:{n} butir}',
	SimBlockUnread: 'blok {block} tidak dapat dibaca: {why}',
	SimLatestBlockUnread: 'blok terbaru tidak dapat dibaca: {why}',
	SimTheBlockUnread: 'blok tersebut tidak dapat dibaca: {why}',
	SimParentBlockUnread: 'blok induk tidak dapat dibaca: {why}',
	SimNotRun: 'tidak dijalankan',
	SimTooManyRounds:
		'simulasi masih memerlukan state tambahan setelah {n} putaran pembacaan, jadi hasilnya tidak lengkap; panggilan ini menyentuh terlalu banyak hal untuk disimulasikan di sini',
	SimTooManyReads:
		'simulasi memerlukan lebih dari {n} pembacaan state, jadi hasilnya tidak lengkap; terlalu banyak untuk disimulasikan di sini',
	RpcAnsweredNotJson: '{method} menjawab dengan sesuatu yang bukan JSON',
	RpcAnsweredNull: '{method} menjawab null: node tidak memilikinya',
	FieldNotHexQuantity: '{what} bukan kuantitas heksadesimal',
	FieldTooLarge: '{what} terlalu besar',
	FieldNotNBytes: '{what} tidak berukuran {n} byte',
	SimCodeNotHex: 'kode ini bukan heksadesimal',
	SimStorageWordTooLong: 'sebuah nilai slot storage lebih panjang dari 32 byte',
	SimBlockHashOutOfRange: 'blok {block} berada di luar 256 blok yang bisa dibaca BLOCKHASH',
	SimAncestorNotChained: 'sebuah blok leluhur tidak tersambung ke blok yang dikunci',
	TraceNotAddress: '{key} di trace bukan alamat',
	TraceNotHex: '{v} di trace bukan heksadesimal',
	TraceLongerThanWord: '{v} di trace lebih panjang dari satu word',
	TraceNonceNotCount: 'sebuah nonce di trace bukan bilangan cacah',
	TraceCodeNotHex: 'kode di trace bukan heksadesimal',
	TraceStorageNotString: 'sebuah nilai storage di trace bukan string',
	TraceTxIndex: 'transaksi {k}',
	TraceTxIndexHash: 'transaksi {k} ({hash})',
	TraceTxNotTraced: 'node tidak dapat membuat trace untuk {tx}: {err}',
	TraceNotPrestateDiff: 'trace untuk {tx} bukan prestate diff',
	TraceInconsistentAccount:
		'trace ini tidak konsisten: {tx} memulai akun {key} dari kondisi yang berbeda dengan yang ditinggalkan transaksi-transaksi sebelumnya',
	TraceInconsistentSlot:
		'trace ini tidak konsisten: {tx} memulai slot {slot} milik {key} dari nilai yang berbeda dengan yang ditinggalkan transaksi-transaksi sebelumnya',
	TraceNodeDidNotTrace: 'node tidak membuat trace untuk blok ini ({why})',
	TraceNotList: 'trace blok ini bukan daftar',
	TraceIndexTooLarge: 'indeksnya terlalu besar',
	TraceTooShort: 'trace blok ini berisi {n} transaksi, tidak ada transaksi di indeks {index}',
	TraceOtherTxAtIndex: 'trace blok ini berisi {hash} di indeks {index}, bukan transaksi ini',
	PosTxOnOtherChain:
		'transaksi {hash} ada di jaringan dengan ID {chain}, bukan di jaringan dengan ID {asked}',
	PosTxUnread: 'transaksi {hash} tidak dapat dibaca di jaringan dengan ID {chain}: {why}',
	PosTxBlockHashNot32: 'hash blok transaksi ini tidak berukuran 32 byte',
	PosTxNotInBlockYet: 'transaksi {hash} belum masuk blok',
	PosTxBlockUnread: 'blok transaksi ini tidak dapat dibaca: {why}',
	PosTxBlockNotRead: 'blok transaksi ini bukan blok yang dibaca',
	PosTxBlockNumberMismatch: 'nomor blok transaksi ini tidak sama dengan nomor bloknya',
	PositionJustBefore:
		'tepat sebelum transaksi {tx}, transaksi {nth} (indeks {index}) di blok {block}: kondisi setelah blok {parent}, ditambah transaksi-transaksi sebelumnya di blok itu',
	PositionJustBeforeOnChain:
		'tepat sebelum transaksi {tx}, transaksi {nth} (indeks {index}) di blok {block} di jaringan {chain}: kondisi setelah blok {parent}, ditambah transaksi-transaksi sebelumnya di blok itu',
	PositionBlockStart:
		'kondisi setelah blok {parent}, bukan tepat sebelum transaksi {tx} (transaksi {nth}, indeks {index}, di blok {block}): tanpa {index} transaksi sebelumnya di blok itu',
	PositionBlockStartOnChain:
		'kondisi setelah blok {parent} di jaringan {chain}, bukan tepat sebelum transaksi {tx} (transaksi {nth}, indeks {index}, di blok {block}): tanpa {index} transaksi sebelumnya di blok itu',
	StateReadAtPosition:
		'{heading}; kondisi blok {block} (hash {hash}), menurut {rpc} (belum terbukti); setiap pembacaan dikunci ke hash tersebut',
	StateReadAtBlock:
		'blok {block} (hash {hash}), menurut {rpc} (belum terbukti); setiap pembacaan dikunci ke hash tersebut',
	EarlierApplied:
		'perubahan dari {n} transaksi sebelumnya ({accounts} akun, {slots} slot storage), diterapkan di atas kondisi itu: dari trace blok {block} milik node itu sendiri (debug_traceBlockByHash, prestateTracer), dengan kondisi awal setiap transaksi dicocokkan dengan yang ditinggalkan transaksi sebelumnya; tidak dijalankan di sini',
	RoundsPlain: 'setelah {n} putaran pembacaan ({reads} butir state)',
	RoundsListed:
		'setelah {n} putaran pembacaan ({reads} butir state, {listed} di antaranya dibaca lebih dulu karena disebut dalam access list untuk panggilan ini (panggilan untuk access list itu hanya dikirim ke {by}, tidak pernah ke RPC publik))',
	RoundsHinted:
		'setelah {n} putaran pembacaan ({reads} butir state, {hinted} dibaca lebih awal karena disebut dalam permintaan)',
	RoundsListedHinted:
		'setelah {n} putaran pembacaan ({reads} butir state, {listed} di antaranya dibaca lebih dulu karena disebut dalam access list untuk panggilan ini (panggilan untuk access list itu hanya dikirim ke {by}, tidak pernah ke RPC publik), {hinted} dibaca lebih awal karena disebut dalam permintaan)',
	YourRpcOrElumes: 'RPC Anda atau RPC Elume',
	RunInBlock: 'blok {run}, pada kondisi setelah blok {state} ({time}), {rounds}',
	RunInBlockHeader:
		'blok {run}, dengan header-nya sendiri (waktu, batas gas, penerima biaya), pada {state}, {rounds}',
	TimeSameSecond: 'waktunya diasumsikan sama detiknya dengan blok tersebut',
	TimeSecondsAfter: 'waktunya diasumsikan {n} detik setelah blok tersebut',
	StateEarlierApplied: 'kondisi setelah transaksi-transaksi sebelumnya di blok itu diterapkan',
	StateEarlierNotApplied:
		'kondisi setelah blok {block}, tanpa transaksi-transaksi sebelumnya di blok itu',
	AnRpc: 'sebuah RPC',
	ChainNotRead:
		'{reason^}. Daripada menampilkan jawaban yang tidak lengkap, tidak ada yang ditampilkan.',
	InconclusiveNoEffects:
		'{reason^}. Hasilnya tidak dapat ditunjukkan sebagai berhasil maupun gagal, jadi tidak ada dampak yang ditampilkan.',
	InconclusiveUserOpCallFails:
		'panggilan akun gagal dalam perkiraan ini, tetapi validasinya (validateUserOp) tidak dijalankan, dan sebuah akun bisa bergantung pada state yang ditetapkan validasinya: pada sampel operasi di mainnet, akun seperti itu gagal di sini padahal operasi aslinya berhasil',
	InconclusiveFactoryCallFails:
		'panggilan factory gagal dalam perkiraan ini (EntryPoint sungguhan akan menolak operasi ini, AA13), tetapi panggilan itu dijalankan tanpa batas gas verifikasi milik operasi dan sebelum validasi apa pun, jadi ini tidak menunjukkan bahwa operasinya gagal',
	FactoryReturnedNoAddress: `factory tidak mengembalikan alamat, padahal EntryPoint menunggu pengirim {sender} (AA13 atau AA14 di blockchain, ${OWNER_CHECK})`,
	FactoryReturnedOther: `factory mengembalikan {returned}, bukan pengirim {sender}: EntryPoint sungguhan menolak hal itu (AA14), ${OWNER_CHECK}`,
	FactoryCreatedNone:
		'factory tidak membuat akun di alamat pengirim {sender} dalam eksekusi ini: akun itu mungkin sudah ada (dan EntryPoint sungguhan akan menolak operasi ini, AA10), atau factory memasangnya dengan cara lain',
	FactoryCreatedNoCode:
		'factory membuat pengirim {sender} tanpa kode: EntryPoint sungguhan menolak hal itu (AA15)',
	NonceNotCurrent:
		'nonce permintaan ini, {n}, bukan nonce pengirim saat ini (menurut RPC): transaksi ini baru bisa berjalan setelah transaksi lain dari pengirim, atau tidak akan pernah berjalan jika nonce {n} sudah terpakai. Karena itu, transaksi ini tidak dijalankan pada kondisi yang nanti dihadapinya',
	AtSenderCurrentNonce: '{address} (pada nonce pengirim saat ini)',
	CallDoesNotSucceed: 'Panggilan {n} tidak berhasil (lihat fakta).',
	RequestDoesNotSucceed: 'Permintaan ini tidak berhasil (lihat fakta).',
	BatchAtomicRevertsWhole:
		'kumpulan panggilan ini atomik, jadi seluruhnya gagal (revert): tidak satu pun panggilannya berlaku',
	BatchTakenAsAtomic:
		'dianggap atomik, jadi tidak ada yang ditampilkan sebagai berlaku (permintaan ini tidak menyebutkannya)',
	BatchAtomicityNotStatedRun:
		'Permintaan ini tidak menyebutkan apakah kumpulan panggilan ini harus atomik. Jika dijalankan secara tidak atomik, panggilan sebelum panggilan yang gagal akan berlaku, dan panggilan sesudahnya mungkin tetap dikirim.',
	BatchNotAtomicCallsAfter:
		'Kumpulan panggilan ini tidak atomik: panggilan sebelum panggilan {n} berlaku (ditampilkan), dan apakah dompet mengirim panggilan sesudahnya ditentukan oleh dompet; panggilan-panggilan itu tidak disimulasikan.',
	SafeExecutionRevertsWhole:
		'eksekusi Safe gagal seluruhnya (revert) (safeTxGas dan gasPrice bernilai 0, sesuai aturan Safe 1.3.0 dan 1.4.1: GS013; Safe versi lama bisa berbeda): tidak ada yang terjadi, dan nonce-nya tetap belum terpakai',
	SafeMarksFailed:
		'Safe menandai transaksi ini gagal (ExecutionFailure): dampak panggilannya dibatalkan, tetapi nonce-nya terpakai dan pengembalian gas, bila ada, tetap dibayar',
	SimulationCannotPromise:
		'Kondisi blockchain bisa berubah sebelum permintaan ini masuk blok (saldo, harga, izin, transaksi lain yang masuk lebih dulu), jadi hasilnya bisa berbeda meskipun setiap angka di atas tepat untuk kondisi tempat simulasi dijalankan.',
	EventsAreTokensOwn:
		'Event token dipancarkan sesuai pilihan kontrak token itu sendiri, dan balanceOf, symbol(), serta decimals() juga kode milik token itu: kontrak bisa memancarkan atau menjawab apa saja. Perubahan koin bawaan berasal dari state hasil simulasi itu sendiri.',
	BalancesUnchanged:
		'tidak berubah untuk {account}: dalam eksekusi ini, baik saldo koin bawaan maupun saldo token yang dibaca (setiap token yang disebut event dalam eksekusi ini) tidak berubah',
	EventsDifferByRounding:
		'{token}: event melaporkan {reported} untuk {holder}, sedangkan balanceOf-nya berubah sebesar {read} (selisih {diff}, {units} unit dasar): pembulatan pada token yang menyimpan saldo dalam bentuk share.',
	EventsDisagreeWithBalance:
		'{token}: event melaporkan {reported} untuk {holder}, sedangkan balanceOf-nya berubah sebesar {read}. Token fee-on-transfer dan token rebasing berperilaku seperti ini; begitu pula kontrak yang memancarkan event yang tidak sesuai dengan yang benar-benar dilakukannya. Perubahan yang teramati diambil dari balanceOf.',
	BalanceOfUnanswered:
		'balanceOf milik {token} untuk {holder} tidak menjawab dengan satu word, jadi event-nya tidak bisa dicocokkan dengan state-nya; untuk token ini hanya event-nya yang ditampilkan.',
	KnownByAllowanceRead: 'allowance() dibaca setelah panggilan dijalankan',
	KnownByApprovalEventOnly: 'hanya dari event Approval: allowance() tidak menjawab',
	KnownByOperatorRead: 'isApprovedForAll() dibaca setelah panggilan dijalankan',
	KnownByOperatorEventOnly: 'hanya dari event ApprovalForAll',
	KnownByPermit2Read: 'allowance() milik Permit2 dibaca setelah panggilan dijalankan',
	KnownByPermit2EventOnly: 'hanya dari event Permit2: allowance() milik Permit2 tidak menjawab',
	MayTransferNft: '{approved} boleh memindahkan token #{id} dari koleksi {token} (event Approval).',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: 'tanpa batas jumlah (nilai uint256 terbesar)',
	MoveUnlimitedUint160: 'tanpa batas jumlah (nilai uint160 terbesar)',
	MoveUnlimitedInEffect:
		'{amount}: pada praktiknya tanpa batas jumlah (2^128 unit mentah atau lebih)',
	MoveNftToken: 'token #{id}',
	MoveMultiOf: '{n} unit #{id}',
	MovePermit2Until:
		'{amount}{until|TimeNeverLargest:; kedaluwarsa: {until}|other:, sampai {until}}',
	MoveAllGranted: 'semua token: izin diberikan',
	MoveAllRevoked: 'semua token: izin dicabut',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: 'token {token}',
	MoveAssetNftOf: 'NFT koleksi {token}',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: '{event} dipancarkan oleh {emitter}',
	RowControlEventBefore: '{event} dipancarkan oleh {emitter}, sebelumnya {before}',
	RowControlEventAfter: '{event} dipancarkan oleh {emitter}, sesudahnya {after}',
	RowControlEventBeforeAfter:
		'{event} dipancarkan oleh {emitter}, sebelumnya {before}, sesudahnya {after}',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: 'kondisi blok {block} ({hash}) seperti yang dikembalikan {rpc}',
	StateOfBlockAsReturned: 'kondisi blok {block} ({hash}) seperti yang dikembalikan {rpc}',
	StateJustBeforeFirst:
		'kondisi tepat sebelum transaksi {tx}, transaksi pertama di blok {block}: {base}',
	StateJustBeforeApplied:
		'kondisi tepat sebelum transaksi {tx} di blok {block}: {base}, ditambah perubahan dari {n} transaksi sebelumnya, dari trace blok milik node',
	StateAtBlockStart:
		'kondisi di awal blok {block}, bukan tepat sebelum transaksi {tx}: {base}, tanpa {n} transaksi sebelumnya',
	SafeHashDiffers:
		'Safe menghitung {computed} untuk transaksi ini; yang ditandatangani adalah {signed}. Tanda tangan atas hash itu tidak mengotorisasi transaksi ini di Safe ini (domain, jaringan, atau versinya berbeda).',
	SafeNonceUsed:
		'Safe berada pada nonce {nonce}; nonce transaksi ini, {tx_nonce}, sudah terpakai, jadi transaksi ini tidak akan pernah bisa dieksekusi.',
	SafeTooFewOwners:
		'Safe ini memerlukan {threshold} persetujuan, sedangkan jumlah pemiliknya {owners}.',
	OwnersThreshold: '{threshold} dari {owners} pemilik harus menyetujui: {list}',
	OwnersThresholdVersion:
		'{threshold} dari {owners} pemilik harus menyetujui (Safe {version}): {list}',
	ExecutorIsOwner:
		'{executor}, penanda tangan, berperan sebagai pengeksekusi di sini, mewakili siapa pun yang nanti mengeksekusinya; alamat ini salah satu pemilik, jadi dengan mengirim transaksi ini persetujuannya ikut terhitung',
	ExecutorNotOwner:
		'{executor}, penanda tangan, berperan sebagai pengeksekusi di sini, mewakili siapa pun yang nanti mengeksekusinya; alamat ini bukan pemilik Safe ini',
	SignerNotAnOwner:
		'{executor} tidak termasuk pemilik Safe, jadi tanda tangannya tidak dihitung untuk ambang batas tanda tangan. Eksekusi di bawah mengasumsikan ada {n} pemilik lain yang menyetujuinya.',
	NoOtherApprovalNeeded:
		'tidak perlu persetujuan lain: ambang batasnya 1 dan penanda tangan adalah pemilik',
	ApprovalsAssumed:
		'Eksekusi ini mengasumsikan {owners} menyetujui persis transaksi ini (hash-nya, yaitu digest yang ditandatangani): persetujuan itu ditulis ke approvedHashes milik Safe untuk transaksi ini, tanpa mengubah hal lain pada Safe (Safe yang menghapus persetujuan saat memakainya juga melakukannya di sini; penulisan itu tidak ditampilkan sebagai perubahan). Tanpa persetujuan yang cukup, Safe sama sekali tidak mengeksekusinya. Pemilik mana yang menyetujui tidak mengubah apa yang dilakukannya, kecuali ada guard yang memeriksa siapa mereka.',
	SafeNonceNext: '{nonce}, nonce berikutnya milik Safe: transaksi ini bisa dieksekusi sekarang',
	EarlierSafeTxsAssumed:
		'Safe berada pada nonce {nonce}; nonce transaksi ini {n} langkah di depan, jadi {n} transaksi yang mengantre sebelumnya harus dieksekusi lebih dulu. Eksekusi ini menetapkan nonce Safe ke nonce transaksi ini dan tidak mengasumsikan hal lain: perubahan dari transaksi-transaksi itu tidak disimulasikan.',
	GuardNoneByVersion: 'tidak ada: versi Safe ini tidak memiliki guard',
	GuardRuns:
		'{guard}: pemeriksaannya, sebelum dan sesudah panggilan, ikut dijalankan dalam simulasi ini',
	GuardNoneSet: 'tidak diatur',
	GuardNotRead:
		'tidak dibaca (getStorageAt tidak menjawab); guard, bila ada, tetap dijalankan dalam simulasi ini',
	SafeExecutesCallFails:
		'Safe menandai transaksi ini gagal (ExecutionFailure): dampak panggilannya dibatalkan, tetapi nonce-nya terpakai dan pengembalian gas, bila ada, tetap dibayar (ditampilkan di bawah).',
	SafeRevertMeaning: '{revert}: {meaning}',
	SafeRevertNotOwnError:
		'{revert} (bukan salah satu error milik Safe sendiri: guard-nya, atau panggilan itu sendiri, mungkin menolaknya)',
	SafeWouldNotExecute:
		'execTransaction gagal (revert) dengan {why}. Tidak ada yang terjadi, dan nonce-nya tetap belum terpakai; tidak ada dampak yang ditampilkan.',
	SafeExecutionFailsHere:
		'execTransaction gagal (revert) dengan {why}, seperti dijalankan di sini: dieksekusi oleh penanda tangan, tanpa ETH yang ikut dikirim (execTransaction bersifat payable, dan ETH yang dikirim pengeksekusi menjadi milik Safe untuk panggilan itu), pada kondisi ini. Pengeksekusi lain, ETH yang ikut dikirim, gas yang lebih banyak, atau kondisi yang lebih baru bisa membuatnya berhasil; tidak ada yang ditampilkan sebagai terjadi.',
	SafeRefusedNothingSimulated:
		'{why} Tidak ada yang disimulasikan, dan tidak ada dampak yang ditampilkan.',
	NothingSimulated: ' Tidak ada yang disimulasikan, dan tidak ada dampak yang ditampilkan.',
	RevocationAssumed:
		'Permintaan ini tidak membawa otorisasi yang ditandatangani, jadi eksekusi ini mengasumsikan pengirim menandatanganinya, untuk jaringan ini, dengan nonce berikutnya milik akun: otorisasi ke alamat nol menghapus delegasi akun, dan sejak itu akun tidak menjalankan kode apa pun. Nonce atau jaringan yang salah membuat delegasinya tetap seperti semula.',
	SafeRefundAtZeroGasPrice:
		'Transaksi ini menetapkan harga gas, jadi Safe membayar pengembalian gas, dan kodenya untuk itu dijalankan di sini. Namun GASPRICE bernilai 0 dalam simulasi ini: pengembalian dalam ETH (dibayar dengan harga gas yang lebih rendah antara yang ditandatangani dan milik transaksi) tidak membayar apa pun di sini dan ditampilkan terlalu rendah; pengembalian dalam token gas dibayar seperti di blockchain.',
	DelegatecallEmulated:
		'Kode alamat tujuan dijalankan sebagai Safe (alamat, storage, dan saldonya) dengan memanggil Safe yang kodenya diganti dengan kode tersebut, khusus untuk panggilan ini. Bedanya dengan eksekusi sebenarnya: pemanggil yang dilihat kode itu adalah penanda tangan, yang berperan sebagai pengeksekusi di sini, mewakili siapa pun yang nanti mengeksekusinya; kode Safe sendiri, bila dibaca dari dalam panggilan (EXTCODESIZE, EXTCODECOPY atas alamatnya sendiri), di sini adalah kode tujuan, sedangkan di blockchain adalah kode proksi Safe; dan pemeriksaan, guard, serta pengembalian gas Safe di sekitarnya tidak dijalankan.',
	SafeRefundNotSimulated:
		'Transaksi ini menetapkan harga gas, jadi mengeksekusinya juga membuat Safe membayar pengembalian gas (jumlah minimum dan penerimanya ada di bagian tanda tangan di atas); pembayaran itu tidak termasuk perubahan yang ditampilkan di sini.',
	AccountDeploymentApproximated:
		'Factory dipanggil dengan datanya oleh {caller}, yang dianggap sebagai SenderCreator milik EntryPoint (kontrak pertamanya; diperiksa di mainnet Ethereum untuk EntryPoint resmi, tidak di jaringan lain), jadi tx.origin adalah kontrak itu dan tidak ada batas gas verifikasi yang berlaku. Pemeriksaan EntryPoint sendiri diterapkan pada hasilnya (pengirim belum boleh ada, dan factory harus membuatnya serta mengembalikan alamatnya); eksekusi yang melanggar salah satunya dianggap tidak dapat disimpulkan, bukan gagal.',
	AccountDeploymentApproximatedUnnamed:
		'Factory dipanggil dengan datanya oleh sebuah kontrak, yang dianggap sebagai SenderCreator milik EntryPoint (kontrak pertamanya; diperiksa di mainnet Ethereum untuk EntryPoint resmi, tidak di jaringan lain), jadi tx.origin adalah kontrak itu dan tidak ada batas gas verifikasi yang berlaku. Pemeriksaan EntryPoint sendiri diterapkan pada hasilnya (pengirim belum boleh ada, dan factory harus membuatnya serta mengembalikan alamatnya); eksekusi yang melanggar salah satunya dianggap tidak dapat disimpulkan, bukan gagal.',
	ExecuteUserOpCalled:
		'callData diawali executeUserOp, jadi akun dipanggil dengan seluruh operasi beserta hash-nya, yang dihitung di sini seperti yang dilakukan EntryPoint; field signature-nya diambil dari permintaan (kosong untuk operasi yang belum ditandatangani).',
	ValidationNotRun:
		'validateUserOp milik akun (tanda tangan, nonce) dan prefund-nya ke EntryPoint tidak dijalankan, begitu pula paymaster: prefund adalah perubahan saldo yang tidak ditampilkan, dan operasi yang gagal validasi sama sekali tidak dieksekusi.',
	BalancesTruncated:
		'Jumlah pemegang token yang saldonya berubah melebihi {n} pembacaan balanceOf yang dilakukan simulasi; sisanya hanya ditampilkan lewat event-nya.',
	AddressPublishedOf: '{address} (alamat {name} yang dipublikasikan)',
	OwnersAdded: 'menambahkan {owners}',
	OwnersRemoved: 'menghapus {owners}',
	OwnersCountChanges: 'dari {from} menjadi {to} pemilik',
	ThresholdChanges: 'dari {from} menjadi {to} persetujuan pemilik',
	ModulesEnabled:
		'mengaktifkan {modules}: modul dapat mengeksekusi transaksi apa pun dari Safe tanpa persetujuan para pemilik',
	ModulesDisabled: 'menonaktifkan {modules}',
	ModulesDuringRun:
		'mengaktifkan {modules} lalu menonaktifkannya lagi sebelum selesai (event EnabledModule dan DisabledModule milik Safe): selama transaksi ini berjalan, {n|=1:modul tersebut|other:modul-modul tersebut} dapat bertindak atas nama Safe tanpa persetujuan para pemilik; sesudahnya tidak lagi',
	GuardChanges:
		'dari {from} menjadi {to}: guard memeriksa setiap transaksi yang dieksekusi para pemilik, sebelum dan sesudah transaksi itu berjalan, dan dapat menolaknya',
	FallbackHandlerChanges:
		'dari {from} menjadi {to}: kontrak yang menjawab panggilan ke fungsi yang tidak dimiliki Safe sendiri (termasuk pemeriksaan tanda tangan EIP-1271)',
	SingletonAtPublished: '{address} ({name}, di alamatnya yang dipublikasikan)',
	SafeImplementationToSingleton:
		'dari {from} menjadi {to}: kodenya adalah kode {name}, menurut hash-nya. Sejak itu Safe menjalankan versi kode Safe tersebut; pemilik, ambang batas, dan modulnya tetap sesuai isi storage-nya.',
	SafeImplementationChanges:
		'Slot 0, tempat proksi Safe menyimpan kontrak implementasinya, berubah dari {from} menjadi {to}: sejak itu Safe menjalankan kode di alamat tersebut, yang menentukan siapa yang mengendalikan Safe dan aset yang dipegangnya. {what}',
	NewCodeNotSingleton:
		'Kodenya adalah kode {name}, yang bukan singleton Safe: Safe ini tidak lagi berjalan sebagai Safe.',
	NewCodeNone:
		'Alamat itu tidak memiliki kode: sejak itu Safe tidak menjalankan apa pun, dan panggilan ke Safe tidak akan melakukan apa-apa.',
	NewCodeUnknown:
		'Kodenya ({bytes} byte) bukan salah satu singleton Safe yang dipublikasikan (safe-deployments, menurut hash kode).',
	NewCodeUnread: 'Kodenya tidak dapat dibaca ({why}).',
	NewCodeNotRead: 'Kodenya tidak dibaca.',
	SafeStateUnread:
		'Kondisi Safe tidak dapat dibaca, jadi execTransaction miliknya tidak dijalankan: {reason}. Sebagai gantinya, panggilan ini diemulasikan (lihat di bawah): pemeriksaan Safe tidak termasuk di dalamnya.',
	NotRunAsSafe:
		'Akun {account} tidak dijalankan sebagai Safe: akun ini {check|SafeCheckOwners:tidak mengembalikan daftar pemilik seperti Safe (getOwners)|SafeCheckThreshold:tidak mengembalikan ambang batas seperti Safe (getThreshold)|SafeCheckNonce:tidak mengembalikan nonce seperti Safe (nonce)|SafeCheckHash:tidak menghitung hash transaksi seperti Safe (getTransactionHash)}. Sebagai gantinya, panggilan ini diemulasikan (lihat di bawah).',
	AccountNotASafe:
		'Akun {account} {check|SafeCheckOwners:tidak mengembalikan daftar pemilik seperti Safe (getOwners)|SafeCheckThreshold:tidak mengembalikan ambang batas seperti Safe (getThreshold)|SafeCheckNonce:tidak mengembalikan nonce seperti Safe (nonce)|SafeCheckHash:tidak menghitung hash transaksi seperti Safe (getTransactionHash)}. Transaksi Safe yang ditandatangani untuk akun ini hanya dieksekusi jika akun ini memang Safe, atau bekerja seperti Safe: dampak di bawah adalah panggilan yang diemulasikan seolah-olah dilakukan oleh Safe, bukan bukti bahwa hal itu terjadi.',
	SimulationIncomplete:
		'{reason^}. Daripada menampilkan hasil yang tidak lengkap, tidak ada yang ditampilkan.',
	EarlierNotApplied:
		'tidak diterapkan: {n} transaksi sebelumnya di blok {block} tidak ada dalam kondisi ini ({reason}); apa pun yang diubahnya, tidak terlihat di sini',
	HandleOpsRunIncomplete: 'eksekusi tidak selesai ({why})',
	HandleOpsNoUserOperationEvent: 'handleOps tidak memancarkan UserOperationEvent untuk operasi ini',
	EntryPointRefuses: 'EntryPoint menolaknya: {reason}',
	EntryPointRefusesWithRevert: 'EntryPoint menolaknya: {reason} ({inner})',
	EntryPointRefusesBundlerNotAllowed:
		'EntryPoint menolaknya: {reason} (BundlerNotAllowed: paymaster hanya menerima operasi dari bundler yang diizinkannya, dan bundler pengganti di sini bukan salah satunya)',
	HandleOpsReverts: 'handleOps gagal (revert) ({reason})',
	HandleOpsDidNotComplete: 'handleOps tidak selesai ({outcome})',
	HandleOpsDidNotRun: 'handleOps tidak dijalankan',
	RevertDecodedChannel:
		'gagal (revert): custom error {signature} ({selector}, sesuai definisi ABI kontrak {contract} dari penyedia kode sumber)',
	RevertDecodedChannelArgs:
		'gagal (revert): custom error {signature} ({selector}, sesuai definisi ABI kontrak {contract} dari penyedia kode sumber): {args}',
	RevertDecodedReproduced:
		'gagal (revert): custom error {signature} ({selector}, sesuai definisi ABI dari kode sumber kontrak {contract} yang dihasilkan ulang)',
	RevertDecodedReproducedArgs:
		'gagal (revert): custom error {signature} ({selector}, sesuai definisi ABI dari kode sumber kontrak {contract} yang dihasilkan ulang): {args}',
	DecodedCustomError: '{signature}: custom error milik kontrak {contract}, sesuai definisi ABI-nya',
	DecodedCustomErrorArgs:
		'{signature} ({args}): custom error milik kontrak {contract}, sesuai definisi ABI-nya',
	RevertedIn: '{address}, pada kedalaman panggilan {depth} (1: kontrak yang dipanggil itu sendiri)',
	RevertedInRunning:
		'{address} yang menjalankan kode {code}, pada kedalaman panggilan {depth} (1: kontrak yang dipanggil itu sendiri)',
	RevertNoReason: 'tidak ada alasan yang diberikan',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code}): {what}',
	RevertKnownCustom: 'custom error {error} ({selector}, milik {whose}), {bytes} byte',
	RevertCustom: 'custom error {selector} ({bytes} byte)',
	RevertNotAnError: '{bytes} byte yang bukan error',
	CreatedNoCode: 'dibuat, tanpa kode',
	CreatedWithCode: 'dibuat: kode {bytes} byte',
	CreatedThenDestroyed:
		'dihapus: dibuat, lalu dihapus oleh SELFDESTRUCT miliknya sendiri dalam transaksi yang sama',
	CreatedThenUndone: 'dibatalkan: dibuat, lalu dibatalkan (revert) oleh pemanggilnya',
	NotCreatedReverts: 'tidak dibuat: init code gagal (revert)',
	NotCreatedHalts: 'tidak dibuat: init code berhenti ({reason})',
	NotCreatedCollision: 'tidak dibuat: alamat itu sudah memiliki kode atau nonce (tabrakan alamat)',
	NotCreatedNeverRuns: 'tidak dibuat: tidak pernah dijalankan ({reason})',
	NotEveryCreationListed:
		'Panggilan ini mencoba {n} pembuatan kontrak; {max} yang pertama dicantumkan.',
	AccountCreatedWithImplementation:
		'akun ini dibuat dalam eksekusi ini, dengan slot implementasi EIP-1967 diisi {implementation} (dari kosong: inisialisasi pertamanya, bukan perubahan kendali)',
	AccountImplementationChanges:
		'Slot implementasi EIP-1967 miliknya berubah dari {from} menjadi {to}: sejak itu akun ini menjalankan kode di alamat tersebut, yang menentukan siapa yang mengendalikan akun dan aset yang dipegangnya.',
	ModuleBecomesValidator:
		'{module} menjadi validator (ERC-7579): modul ini dapat mengotorisasi operasi untuk akun, seperti kunci pemiliknya.',
	ModuleBecomesExecutor:
		'{module} menjadi executor (ERC-7579): modul ini dapat membuat akun memanggil apa saja, tanpa melibatkan pemiliknya.',
	ModuleInstalledFallback:
		'{module}, fallback handler (ERC-7579): modul ini menjawab panggilan ke fungsi yang tidak dimiliki akun',
	ModuleInstalledHook:
		'{module}, hook (ERC-7579): modul ini berjalan sebelum dan sesudah panggilan akun, dan dapat menolaknya',
	ModuleInstalledOther:
		'{module}, modul (ERC-7579): apa yang boleh dilakukannya ditentukan oleh tipenya, yang tidak didefinisikan ERC-7579',
	ModuleRemovedValidator: '{module}, validator (ERC-7579)',
	ModuleRemovedExecutor: '{module}, executor (ERC-7579)',
	ModuleRemovedFallback: '{module}, fallback handler (ERC-7579)',
	ModuleRemovedHook: '{module}, hook (ERC-7579)',
	ModuleRemovedOther: '{module}, modul (ERC-7579)',
	AccountOwnerChanges:
		'Akun ini melaporkan pemiliknya berganti dari {from} menjadi {to} (OwnershipTransferred): pemilik baru mengendalikannya.',
	AuthorizationAppliedCleared:
		'diterapkan: delegasi milik {who} dihapus (nonce dan kodenya mengizinkan hal itu pada blok tersebut)',
	AuthorizationApplied:
		'diterapkan: sejak itu {who} menjalankan kode milik {to} (nonce dan kodenya mengizinkan hal itu pada blok tersebut)',
	AuthorizationNonceSender:
		'nonce-nya {nonce}, dan {who} (pengirim) memiliki nonce {n} pada blok tersebut, yang naik menjadi {next} oleh transaksinya sendiri sebelum otorisasi diterapkan, jadi hanya nonce {next} yang diterima',
	AuthorizationNonceOther: 'nonce-nya {nonce}, dan {who} memiliki nonce {n} pada blok tersebut',
	AuthorizationNonceUnread:
		'nonce-nya ({nonce}) bukan nonce milik {who} pada blok tersebut, atau {who} memegang kode selain delegasi (eksekusi tidak menunjukkan delegasi yang diterapkan; nonce akun itu tidak dibaca di sini)',
	AuthorizationSkipped:
		'Otorisasi kepada {to}, yang ditandatangani {who}, dilewati oleh protokol dalam eksekusi ini: {why}. Otorisasi ini tidak mendelegasikan akun tersebut, dan eksekusi ini menampilkannya demikian.',
	MaySpend:
		'Setelah itu, {spender} dapat memindahkan {unlimited|true:{largest|true:berapa pun jumlahnya, tanpa batas (nilai uint{bits} terbesar), dari|false:jumlah yang pada praktiknya tanpa batas (paling banyak {amount}: 2^128 unit mentah atau lebih) dari}|false:paling banyak {amount} dari} saldo {token} {whose|AccountYours:Anda|AccountTheSenders:milik pengirim|other:milik Safe} kapan saja, sampai {whose|AccountYours:Anda mencabut|AccountTheSenders:pengirim mencabut|other:Safe mencabut} izinnya ({known}).',
	BecomesOperator:
		'{operator} menjadi operator atas setiap token koleksi {token} yang {whose|AccountYours:Anda pegang|AccountTheSenders:dipegang pengirim|other:dipegang Safe}, sekarang maupun nanti ({known}).',
	MayMoveThroughPermit2:
		'Setelah itu, {spender} dapat memindahkan {unlimited|true:{largest|true:berapa pun jumlahnya, tanpa batas (nilai uint{bits} terbesar), dari|false:jumlah yang pada praktiknya tanpa batas (paling banyak {amount}: 2^128 unit mentah atau lebih) dari}|false:paling banyak {amount} dari} saldo {token} {whose|AccountYours:Anda|AccountTheSenders:milik pengirim|other:milik Safe} lewat Permit2, {until|TimeNeverLargest:(kedaluwarsa: {until}), sampai|other:sampai {until}, atau sampai} {whose|AccountYours:Anda mencabut|AccountTheSenders:pengirim mencabut|other:Safe mencabut} izinnya ({known}). Permit2 hanya memindahkan token jika {whose|AccountYours:akun Anda|AccountTheSenders:akun pengirim|other:Safe} sudah memberi izin kepada Permit2 untuk token tersebut.',
	StorageSafeSingleton:
		'kontrak implementasi proksi Safe (masterCopy), variabel storage pertamanya menurut kode sumber yang dipublikasikan',
	StorageSafeNonce: 'nonce Safe (Safe 1.1.1 sampai 1.4.1 menyimpannya di slot 5)'
} satisfies Partial<Record<MsgKey, Template>>;
