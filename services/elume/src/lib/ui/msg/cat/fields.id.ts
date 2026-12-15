/**
 * Pesan core, bagian field: templat Bahasa Indonesia untuk setiap id. Disebarkan ke `ID`
 * (`../id.ts`). File ini milik penulis lokal id (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const ID_FIELDS = {
	StatePosFirst:
		'tepat sebelum transaksi pertama (indeks 0) di blok {block}: kondisi setelah blok {parent} ({hash})',
	StatePosApplied:
		'tepat sebelum transaksi {nth} (indeks {index}) di blok {block}: kondisi setelah blok {parent} ({hash}), ditambah {index} transaksi sebelumnya di blok itu',
	StatePosNotApplied:
		'kondisi setelah blok {parent} ({hash}), tanpa {index} transaksi sebelumnya di blok {block} (transaksi {nth}, indeks {index})',
	StatePosRunIn: 'kondisi setelah blok {parent} ({hash}), dijalankan di blok {block}',
	StatePosAfter: 'kondisi setelah blok {parent} ({hash})',
	AbiNamesReproduced:
		'Nama fungsi dan parameter berasal dari ABI kode sumber yang diambil dari {channel}, dikompilasi di sini dan dicocokkan dengan kode di blockchain, bukan dari file deskriptor Clear Signing.',
	AbiNamesReproducedVia:
		'Nama fungsi dan parameter berasal dari ABI (ABI kontrak implementasinya, {implementation}) kode sumber yang diambil dari {channel}, dikompilasi di sini dan dicocokkan dengan kode di blockchain, bukan dari file deskriptor Clear Signing.',
	AbiNamesChannel:
		'Nama fungsi dan parameter berasal dari ABI yang disediakan {channel}, berdasarkan keterangan {channel} saja (tidak dikompilasi di sini), bukan dari file deskriptor Clear Signing.',
	AbiNamesChannelVia:
		'Nama fungsi dan parameter berasal dari ABI (ABI kontrak implementasinya, {implementation}) yang disediakan {channel}, berdasarkan keterangan {channel} saja (tidak dikompilasi di sini), bukan dari file deskriptor Clear Signing.',
	AbiTypesFromDatabase:
		'Tipe fungsi berasal dari basis data signature (4byte) yang cocok dengan selector tersebut: tanpa nama parameter, dan fungsi lain bisa memakai selector yang sama.',
	AbiFromListedCode:
		'Fungsi ini berasal dari signature yang dipublikasikan untuk kontrak dalam daftar Elume, dan kode kontrak di sini cocok dengan kode yang tercatat untuknya.',
	AbiNotDecodedBecause: 'Panggilan ini tidak didekode: {why}.',
	NotDecodedCheckRunning: 'pemeriksaan kontrak masih berjalan',
	NotDecodedNoChain: 'tidak ada jaringan untuk mencari kontraknya',
	NotCheckedNoChain: 'tidak ada jaringan untuk dicari',
	SourcesNotCheckedBecause: 'kode sumber tidak diperiksa: {why}',
	NotCheckedNoCode: 'tidak ada kode di alamat ini',
	NotCheckedUnreadable: 'kodenya tidak dapat dibaca',
	NotCheckedDelegated:
		'akun yang didelegasikan kepada {delegate} (kodenya adalah penanda delegasi 0xef0100…): kode sumber kontrak delegasinya ada di kartunya sendiri',
	NoDescriptorNoCode:
		'alamat ini tidak memiliki kode pada blok yang dibaca: tidak ada fungsi yang berjalan di sana, jadi tidak ada file deskriptor yang membaca panggilan ini',
	NoDescriptorNoneRegistered: 'tidak ada file deskriptor yang terdaftar untuk kontrak ini',
	ReportScope:
		'Ini klasifikasi, bukan pemeriksaan keamanan. Isinya: jenis tanda tangan yang diminta, isi permintaan apa adanya, dari mana kode sumber dan ABI kode yang dipanggil berasal, apa saja argumen panggilan menurut ABI itu, bagaimana file deskriptor ERC-7730 menjelaskan permintaan ini bila registri memilikinya, dan apa yang berubah bila permintaan ini dijalankan pada kondisi saat ini, sejauh bisa disimulasikan. Simulasi menunjukkan kondisi pada blok tersebut, bukan kondisi blockchain yang akan dihadapi permintaan ini nanti, jadi daftar risiko yang kosong tidak berarti permintaan ini aman.',
	ListLicenceNoneStated: 'tidak ada yang disebutkan',
	ListLicenceNotStated: 'tidak disebutkan',
	ListNoteFileNoLicence: 'file daftar ini tidak menyebutkan lisensi',
	ListNoteRepoNoLicence: 'repositorinya tidak menyebutkan lisensi',
	ListNoteOfacNightly: 'dibuat setiap malam dari daftar Departemen Keuangan AS',
	ListNoteFrozenSince: 'file alamatnya tidak berubah sejak {month}',
	ListNoteUserAdded: 'ditambahkan di pengaturan Anda',
	ListNoneEnabled: 'tidak ada daftar yang diaktifkan',
	ListsNoneOfLoaded: 'tidak ada di daftar mana pun yang dimuat; tidak diperiksa: {missing}',
	ListCouldNotLoad: '{title} tidak dapat dimuat ({why})',
	BasisTheChannel: 'penyedia kode sumber',
	BasisCanonicalAddress:
		'kontrak verifikasi domain, yang dibaca dari permintaan, adalah alamat resmi {name} (menurut daftar Elume; apakah kontrak di alamat ini pada jaringan ini memang {name} tidak diperiksa di sini)',
	BasisSafeTargetCode:
		'kode alamat tujuan, dibaca di blockchain, di-hash di sini dan ditemukan di antara deployment Safe yang dipublikasikan (safe-deployments, masing-masing dicocokkan dengan mainnet); jenis operasi panggilan dibaca dari pesan yang ditandatangani',
	BasisPrecompileTable:
		'tabel aturan setiap jaringan milik Elume (simulate/chains.rs): precompile dari fork terbaru jaringan itu menurut tabel, precompile Ethereum dari execution specs sesuai fork tersebut (0x01–0x0a, BLS12-381 EIP-2537 0x0b–0x11, P256VERIFY 0x100) beserta perubahan khas jaringan itu; untuk jaringan yang tidak ada di tabel, hanya sembilan precompile asli',
	GapSourcifyFailed: 'Sourcify: {why}',
	GapBlockscoutFailed: 'Blockscout: {why}',
	CoversAuthorization:
		'otorisasi untuk mendelegasikan akun kepada {delegate} di jaringan {chain}, nonce {nonce}',
	CoversUserOperation: 'UserOperation, untuk EntryPoint {entry_point} di jaringan {chain}',
	DigestGapNoCalldata:
		'panggilan ini tidak membawa calldata (transfer nilai biasa): ERC-8213 hanya mendefinisikan Calldata Digest untuk calldata yang tidak kosong',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'nilai uint{bits} terbesar',
	ArgBytes: '{n} byte',
	ArgBytesMaybeCall:
		'{n} byte; diawali {selector}, yang mungkin selector fungsi: ini mungkin sebuah panggilan, tidak didekode di sini',
	ArgBytesReadBelow: '{n} byte; dibaca di bawah',
	SchemaRouterPlan: 'rencana Universal Router: perintah dijalankan secara berurutan',
	ItemParts: '{parts}',
	ItemCallTo: 'panggilan ke {target}',
	ItemDelegatecallTo: 'delegatecall ke {target}',
	ItemStaticcallTo: 'staticcall ke {target}',
	ItemTheContractItself: 'kontrak itu sendiri',
	ItemValueWei: 'nilai {wei} wei',
	ItemNoCalldata: 'tanpa calldata: transfer biasa',
	ItemCalldataTooShort: 'calldata {n} byte, terlalu pendek untuk menyebut sebuah fungsi',
	ItemCallsSeeSection: 'memanggil {selector}; lihat bagian “{section} › panggilan {n}”',
	ItemMayFail: 'boleh gagal tanpa membuat panggilan lainnya ikut gagal (revert)',
	ItemInputDecoded: 'input didekode dengan susunan milik perintah itu',
	ItemSubPlan: 'sub-rencana berisi {n} perintah, dicantumkan sebagai {number}.n',
	ItemV4Actions: 'aksi V4: {actions}',
	ItemPositionManagerCall:
		'calldata yang dikirim router ke position manager-nya, fungsi {selector}',
	ItemPositionManagerData: 'calldata yang dikirim router ke position manager-nya',
	ItemNotInterpreted: 'tidak ditafsirkan',
	ItemDoesNotDecode: 'input-nya tidak dapat didekode',
	RowWarnAddressName: 'Nama alamat tidak dapat dikenali',
	RowWarnToken: 'Token tidak dapat dikenali',
	RowWarnChain: 'Info jaringan tidak dapat dikenali',
	RowWarnTimestamp: 'Nilai stempel waktu tidak dapat diurai',
	RowWarnNftCollection: 'Nama koleksi NFT tidak dapat dikenali',
	RowWarnBlockTimestamp: 'Stempel waktu blok tidak dapat dikenali',
	UntilAllowanceSpentOrRevoked: 'sampai izinnya habis terpakai atau dicabut',
	UntilRevoked: 'sampai dicabut',
	UntilSpentOrRevoked: 'sampai habis terpakai atau dicabut',
	UntilAllowanceDoesNotExpire: 'izin itu sendiri tidak kedaluwarsa',
	UntilAnyTime: 'kapan saja',
	UntilNowAndLater: 'sekarang maupun nanti',
	UntilRevokedBy:
		'{whose|AccountYours:sampai Anda mencabutnya|AccountTheSenders:sampai pengirim mencabutnya|other:sampai Safe mencabutnya}',
	ExplorerNotKnown: 'Elume tidak mengenal block explorer untuk jaringan ini',
	NotStated: 'tidak disebutkan',
	ChainSkippedFormat:
		'formatnya bukan format yang ditafsirkan Elume, atau digest-nya tidak dapat dihitung',
	ChainSkippedNoSigner:
		'permintaan ini tidak menyebutkan penanda tangannya, padahal pembacaan ini menyangkut kondisi penanda tangan itu',
	ChainSkippedNoChain:
		'permintaan ini tidak menyebut jaringan: masukkan ID jaringan di atas, lalu periksa lagi',
	CreateByTheTransaction: 'CREATE oleh transaksi itu sendiri, dari {creator}',
	CreateBy: 'CREATE oleh {creator}',
	Create2By: 'CREATE2 oleh {creator}, salt {salt}',
	CreationHow: '{scheme}; init code {n} byte, keccak {hash}',
	CreationHowSends: '{scheme}; init code {n} byte, keccak {hash}; mengirim {wei} wei',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;
