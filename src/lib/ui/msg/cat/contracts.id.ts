/**
 * Pesan core, bagian kontrak (kode, kode sumber, kompilasi, proksi): templat Bahasa Indonesia untuk
 * setiap id. Disebarkan ke `ID` (`../id.ts`). “Channel” (Sourcify, Etherscan, Blockscout) adalah
 * “penyedia kode sumber”; jawaban RPC ditulis “menurut {rpc} (belum terbukti)”.
 */
import type { MsgKey, Template } from '../types.ts';

export const ID_CONTRACTS = {
	ValueNone: 'tidak ada',
	ValueUnknown: 'tidak diketahui',
	ItemList: '{items}',
	RpcNameUser: 'RPC Anda ({host})',
	RpcNamePrivate: 'layanan RPC Elume',
	RpcNamePublic: 'RPC publik ({host})',
	RpcAttemptError: '{rpc}: kesalahan {code}: {message}',
	RpcAttemptFailed: '{rpc}: {reason}',
	RpcNoneKnownForChain: 'tidak ada RPC yang dikenal untuk jaringan {chain}: tambahkan RPC untuk jaringan ini',
	LatestBlockReadDropped: 'pembacaan blok terbaru dihentikan',
	NoRpcAnswered: 'tidak ada RPC yang menjawab',
	RpcAnswerUnreadable: '{error}',
	PinTxNotInBlock: 'transaksi ini belum masuk blok',
	PinTxInGenesis: 'transaksi ini ada di blok genesis',
	PinNoBlock: 'node tidak mengembalikan blok',
	RpcSaid: '{rpc}: {what}',
	GetCodeNotString: 'eth_getCode tidak mengembalikan string',
	RpcAttempts: '{attempts}',
	HttpStatus: 'HTTP {status}',
	TransportSaid: '{reason}',
	BytecodeRead: '{bytes} byte, menurut {rpc} (belum terbukti)',
	BytecodeNone: 'tidak ada, menurut {rpc} (belum terbukti)',
	DelegationRunsCodeOf:
		'akun ini menjalankan kode {delegate}: {bytes} byte, menurut {rpc} (belum terbukti)',
	CheckedThroughDelegate:
		'Kode sumber dan ABI di bawah ini milik kontrak delegasi. Akun ini bisa mengganti delegasinya nanti; yang dijelaskan di sini adalah keadaannya sekarang.',
	CodeNotReadByAnyRpc:
		'Tidak ada RPC yang mengembalikan kodenya ({attempts}), jadi tidak ada yang bisa dibandingkan dengannya. Tambahkan RPC untuk jaringan ini agar kodenya bisa diperiksa.',
	LocalCompileExact:
		'solc {version} di browser menghasilkan ulang kode yang ada di blockchain: cocok persis, termasuk metadata',
	LocalCompilePartial:
		'solc {version} di browser menghasilkan ulang kode yang ada di blockchain: cocok, kecuali metadata',
	FilledLibraryAddresses: 'alamat library {addresses}',
	FilledImmutables: '{n} nilai immutable',
	FilledMetadataSections:
		'{n} bagian metadata, ditemukan lewat kompilasi kedua (kode ini menyematkan kontrak lain)',
	PartialMatchSourcesMayDiffer:
		'Kodenya sama, tetapi kode sumbernya bisa berbeda dari yang dipakai saat kontrak dibuat, pada bagian yang tidak mengubah kode: komentar, nama, susunan file.',
	SourcesDoNotReproduce:
		'{channel} menyatakan kode sumber ini terverifikasi, tetapi solc {version} di browser mengompilasinya menjadi kode lain ({reason}). ABI-nya hanya klaim.',
	SourcesDoNotReproduceNoChannel:
		'Penyedia kode sumber menyatakan kode sumber ini terverifikasi, tetapi solc {version} di browser mengompilasinya menjadi kode lain ({reason}). ABI-nya hanya klaim.',
	SourcesNotCompiled:
		'Kode sumber tidak dapat dikompilasi di sini: {reason}. ABI dari {channel} hanya klaim.',
	SourcesNotCompiledNoChannel:
		'Kode sumber tidak dapat dikompilasi di sini: {reason}. ABI dari penyedia kode sumber hanya klaim.',
	NotCompiledTakenOnWord:
		'{reason}: verifikasi dari {channel} ({claim}) dan ABI-nya diterima hanya berdasarkan keterangan {channel}, tidak dihasilkan ulang di sini.',
	AbiFromLocalCompile: 'dari kompilasi lokal ({n} fungsi)',
	AbiAsChannelServes: 'seperti yang disediakan {channel}, tidak dihasilkan ulang ({n} fungsi)',
	AbiAsTheChannelServes:
		'seperti yang disediakan penyedia kode sumber, tidak dihasilkan ulang ({n} fungsi)',
	CompileUnavailable: 'solc tidak dapat dijalankan di browser: {reason}',
	CompileSecondFailed:
		'kompilasi kedua, untuk menemukan metadata yang tersemat, gagal: {reason}',
	CompileNoSources: 'input JSON standar tidak berisi kode sumber',
	CompileInputNotObject: 'input JSON standar bukan objek',
	CompileSettingsNotObject: 'pengaturan JSON standar bukan objek',
	CompileOutputNotJson: 'output kompiler bukan JSON',
	CompileOutputNotObject: 'output kompiler bukan objek',
	CompileReportedErrors: 'kompiler melaporkan kesalahan: {errors}',
	CompileOutputNoContracts: 'output kompiler tidak berisi kontrak',
	CompileOutputNoContract: 'output kompiler tidak berisi kontrak {name}',
	CompileNoDeployedBytecode: 'kontrak {name} tidak memiliki deployed bytecode di output',
	CompileNoBytecodeObject: 'kontrak {name} tidak memiliki objek bytecode',
	CompileReferenceListUnreadable: 'sebuah daftar referensi tidak dapat dibaca',
	CompileSourcesNotInput: 'kode sumber dari penyedia tidak membentuk input kompiler',
	CompileEditedOtherMetadata: 'kompilasi yang diubah menghasilkan bagian metadata yang berbeda',
	MismatchLength:
		'kode hasil kompilasi ulang berukuran {compiled} byte, sedangkan kode di blockchain {on_chain} byte',
	MismatchBytes: 'kode hasil kompilasi ulang berbeda dari kode di blockchain',
	MismatchBadOutput: 'output kompiler tidak dapat dipakai: {reason}',
	BadOutputLibraryNot20: 'sebuah referensi library tidak berukuran 20 byte',
	BadOutputOutsideCode: 'sebuah referensi menunjuk ke luar kode',
	BadOutputTruncatedPlaceholder: 'placeholder library terpotong',
	BadOutputNotHex: 'bytecode ini bukan heksadesimal',
	GetCodeNotHex: 'eth_getCode tidak mengembalikan byte heksadesimal',
	NotAttemptedTrustChannel:
		'Elume diatur untuk memercayai verifikasi dari penyedia kode sumber alih-alih mengompilasi sendiri',
	NotAttemptedNotSolidity: 'Hanya kode sumber Solidity yang dikompilasi secara lokal',
	NotAttemptedNotRelease: 'Kompilernya bukan build rilis Solidity',
	NotAttemptedNoCode:
		'Kode di blockchain tidak dapat dibaca, jadi tidak ada yang bisa dibandingkan',
	ProxyNoDelegatecall:
		'bukan: kodenya tidak memiliki DELEGATECALL, jadi kontrak ini hanya menjalankan kodenya sendiri',
	ProxyUnrecognized:
		'Kode ini bisa mendelegasikan panggilan, tetapi tidak ada susunan proksi standar yang cocok (EIP-1167, EIP-7511, EIP-1967, beacon EIP-1967, EIP-1822, ZeppelinOS, EIP-2535, Safe, EIP-897). Proksi buatan sendiri, atau kode yang mendelegasikan ke library, terlihat seperti ini. Ke mana panggilan delegasinya mengarah tidak ditelusuri di sini (simulasi menunjukkan panggilan yang terjadi selama eksekusinya).',
	ProxyNotRead: 'Apakah kontrak ini proksi tidak dapat dibaca dari blockchain: {reason}.',
	ProxyRunsCodeOf: '{kind}: menjalankan kode {implementation}',
	ProxyKindBeacon: 'proksi beacon EIP-1967 (beacon {beacon})',
	ProxyDiamondFacet: 'diamond EIP-2535: facet untuk {selector} adalah {implementation}',
	ProxyDiamondFacetThisCall: 'diamond EIP-2535: facet untuk panggilan ini adalah {implementation}',
	ProxyEvidenceEmbedded: 'alamat ini tertanam di kode proksi',
	ProxyEvidenceSlot: 'slot storage {name} ({value}…), menurut {rpc} (belum terbukti)',
	ProxyEvidenceBeacon: '{slot}, lalu implementation() pada beacon {beacon}',
	ProxyEvidenceFacet: 'facetAddress({selector}) pada diamond, menurut {rpc} (belum terbukti)',
	ProxyEvidenceGetter: 'jawaban {getter} dari kontrak itu sendiri, menurut {rpc} (belum terbukti)',
	ProxyBeaconNoImplementation: 'beacon {beacon} tidak memberikan implementation()',
	ProxyCodeNotRead: 'kode di blockchain tidak dapat dibaca',
	UpgradeableProxyAtBlock:
		'Kontrak proksi ini menyimpan alamat kode yang dijalankannya (kontrak implementasinya), jadi siapa pun yang mengendalikan proksi bisa mengarahkannya ke kode lain kapan saja. Keterangan berikut menjelaskan keadaannya pada blok yang dibaca.',
	UpgradeableProxyNow:
		'Kontrak proksi ini menyimpan alamat kode yang dijalankannya (kontrak implementasinya), jadi siapa pun yang mengendalikan proksi bisa mengarahkannya ke kode lain kapan saja. Keterangan berikut menjelaskan keadaannya saat ini.',
	ProxyDetectionAgrees: 'sesuai ({kind})',
	NoVerifiedSourcesFound:
		'Dari penyedia yang menjawab, tidak ada yang memiliki kode sumber untuk kode ini, jadi apa yang dilakukannya tidak bisa dibaca.',
	NoVerifiedSourcesSomeNotAsked:
		'Dari penyedia yang menjawab, tidak ada yang memiliki kode sumber untuk kode ini, jadi apa yang dilakukannya tidak bisa dibaca. Tidak semua penyedia bisa ditanya: {channels}.',
	ChannelNoAnswerBecause: '{channel} ({reason})',
	NoSourceChannelForChain: 'Tidak ada penyedia kode sumber untuk jaringan ini.',
	NoChannelUsableAnswer:
		'Tidak ada penyedia yang memberikan jawaban yang bisa dipakai: {channels}. Apakah kode sumber terverifikasi tersedia tidak diketahui.',
	ChannelRateLimited: 'dibatasi karena terlalu banyak permintaan',
	ChannelAnswerUnreadable: 'jawaban yang tidak dapat dibaca',
	ChannelInstanceRefused: 'server instance itu menolak permintaan ini',
	ChannelNoAnswer: 'tidak ada jawaban',
	CalledFunctionCandidates:
		'Dari basis data signature 4byte.sourcify.dev: {list}. Masing-masing menghasilkan hash {selector} (diperiksa di sini), tetapi fungsi yang berbeda bisa memakai selector yang sama, dan tidak ada yang mengaitkan kontrak ini dengan salah satunya.',
	SignatureSeenVerified: '{signature} (terlihat di kontrak terverifikasi)',
	FourByteKnowsNone: '4byte.sourcify.dev tidak mengenal signature untuk selector ini',
	FourByteNotAsked: '4byte.sourcify.dev tidak dapat ditanya: {reason}',
	FunctionNoVerifiedSources: 'tidak ada kode sumber terverifikasi',
	FunctionNoCodeAtAddress: 'tidak ada kode kontrak di alamat ini',
	ReadAtLatestNotPosition:
		'Blok untuk posisi yang diminta tidak dapat dibaca ({reason}), jadi kode, slot, dan panggilan kontrak ini dibaca pada blok terbaru: hasilnya bisa berbeda dari kondisi yang dipakai simulasi.',
	NoCodeAtListedAddress:
		'Tabel Elume mencatat alamat ini sebagai {name}, tetapi tidak ada kode di alamat ini pada jaringan ini: di sini alamat ini bukan kontrak tersebut, dan tidak diberi nama protokol.',
	CodeOnFile:
		'kode di sini adalah kode {name} yang dipublikasikan (hash-nya, {hash}, sama dengan yang tercatat)',
	CodeNotTheOneOnFile:
		'Tabel Elume mencatat alamat ini sebagai {name}, tetapi hash kode di sini {hash}, bukan {expected}: ini bukan kode yang dicatat Elume untuk kontrak tersebut di jaringan ini.',
	ImplementationHasNoCode:
		'Kontrak proksi ini menunjuk ke {implementation}, yang tidak memiliki kode: panggilan ke proksi tidak akan melakukan apa-apa, atau gagal (revert).',
	StepReadingCode: 'Membaca kode di blockchain…',
	StepAskingChannel: 'Meminta kode sumber terverifikasi ke {channel}…',
	StepAskingChannelImplementation:
		'Meminta kode sumber terverifikasi kontrak implementasi ke {channel}…',
	StepCompiling:
		'Mengompilasi {contract}, dari kode sumber yang disediakan {channel}, dengan solc {version} di browser…',
	StepCompilingImplementation:
		'Mengompilasi {contract}, dari kode sumber yang disediakan {channel}, dengan solc {version} di browser untuk kontrak implementasi…',
	StepResolvingProxy: 'Memeriksa apakah kontrak ini proksi…',
	StepReadingImplementation: 'Membaca kode kontrak implementasi…',
	StepLookingUpSignature: 'Mencari selector di 4byte.sourcify.dev…'
} satisfies Partial<Record<MsgKey, Template>>;
