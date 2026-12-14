/**
 * Pesan core, bagian dasar (bagaimana sebuah pernyataan diketahui): templat Bahasa Indonesia untuk
 * setiap id. Disebarkan ke `ID` (`../id.ts`). Frasa ini berdiri sebagai keterangan (“dibaca dari
 * permintaan”, “dihitung di sini: …”), jadi ditulis dengan huruf kecil dan tanpa subjek.
 */
import type { MsgKey, Template } from '../types.ts';

export const ID_BASIS = {
	BasisReadFromRequest: 'dibaca dari permintaan',
	BasisSimulatedOn: '{how}, pada {on}',
	BasisByContractEvent:
		'{on}; menurut event yang dipancarkan kontrak (pernyataan kontrak itu tentang dirinya sendiri)',
	BasisByApprovalEvent:
		'{on}; menurut event Approval milik token itu sendiri (keterangan token itu tentang sebuah izin)',
	ReadOnChainAt: '{what}, dibaca di jaringan {chain} pada {at} ({rpc})',
	AtBlockN: 'blok {block}',
	AtLatestBlock: 'blok terbaru',
	TheRpc: 'RPC',
	ProfileReadCode: 'kodenya',
	ProfileReadNonce: 'nonce-nya (eth_getTransactionCount)',
	ProfileReadBalance: 'saldonya (eth_getBalance)',
	ProfileReadCodeNonce: 'kode dan nonce-nya',
	ProfileReadCreationTx: 'transaksi pembuatannya (eth_getTransactionByHash)',
	ProfileReadTimes: 'waktu blok pembuatan dan waktu blok ini',
	BlockscoutAnswerFor: 'jawaban Blockscout untuk alamat ini ({url})',
	RpcTraceOfBlock: '{rpc}, trace-nya untuk blok {block}',
	BasisDecodedWithTheABIOfSourcesCompiled:
		'didekode dengan ABI dari kode sumber yang dikompilasi di sini dan dicocokkan dengan kode di blockchain',
	BasisDecodedWithThePublishedSignatureOfThe:
		'didekode dengan signature yang dipublikasikan untuk kode terdaftar yang berjalan di sini',
	BasisTheTokenSOwnTransferEventIn:
		'event Transfer milik token itu sendiri, dalam frame pihak yang diberi izin selama eksekusi; izin yang dibaca setelah panggilan tersebut tetap tanpa batas jumlah dan tidak berubah',
	BasisTheAllowanceWasNotReadAfterThe: 'izin tidak dibaca setelah panggilan dijalankan',
	BasisDecodedWithTheABIASourceChannel:
		'didekode dengan ABI yang disediakan penyedia kode sumber, tidak dihasilkan ulang di sini',
	BasisTheABIASourceChannelServes: 'ABI yang disediakan penyedia kode sumber',
	BasisAListSPublisher: 'penerbit sebuah daftar',
	BasisTheExplorerSNameForTheAddress:
		'nama alamat ini menurut block explorer (Blockscout), tidak diperiksa di sini',
	BasisTheReRunComparedWithTheReceipt: 'eksekusi ulang, dibandingkan dengan bukti transaksi',
	BasisTheReRunDoesNotReproduceThe:
		'eksekusi ulang tidak menghasilkan status yang sama dengan bukti transaksi',
	BasisTheGasIsNotCompared: 'gas tidak dibandingkan',
	BasisStillLooking: 'masih dicari',
	BasisDecodedStrictlyHereWithTheReproducedABI:
		'didekode secara ketat di sini, dengan ABI yang dihasilkan ulang',
	BasisEachCandidateDecodedStrictlyHere: 'setiap kandidat didekode secara ketat di sini',
	BasisReadFromTheCalldataHere: 'dibaca dari calldata di sini',
	BasisReadHereFromTheDecodedArgumentsBy:
		'dibaca di sini dari argumen yang sudah didekode, menurut skema penerusannya',
	BasisDecodedStrictlyHereFromTheRequestS: 'didekode secara ketat di sini, dari byte permintaan',
	BasisTheCodeSHashReadAtThe:
		'hash kode, yang dibaca pada blok tersebut, sama dengan yang tercatat; signature-nya milik Uniswap sendiri',
	BasisTheOfficialERC7730Registry: 'registri ERC-7730 resmi',
	BasisCheckedHereTheRequestAgainstTheDescriptor:
		'diperiksa di sini: permintaan dicocokkan dengan file deskriptor',
	BasisSignatureAndHashCheckedHereEASRevocation:
		'tanda tangan dan hash diperiksa di sini; status pencabutan EAS menurut jawaban RPC',
	BasisNoAuditorIsTrusted: 'tidak ada auditor yang dipercaya',
	BasisEachTrustedAuditorSAttestationCheckedHere:
		'pengesahan dari setiap auditor yang dipercaya diperiksa di sini',
	BasisCrossCheckedHereAgainstAStrictDecoding:
		'diperiksa silang di sini dengan dekode permintaan secara ketat',
	BasisTheTokenSOwnUNDERLYINGASSETADDRESS:
		'jawaban UNDERLYING_ASSET_ADDRESS(), POOL(), dan borrowAllowance() dari token itu sendiri setelah panggilan dijalankan',
	BasisNotModelledByThisSimulation: 'tidak diperhitungkan dalam simulasi ini',
	BasisTheAccountSAnswersToASafe: 'jawaban akun ini atas fungsi view milik Safe',
	BasisThisSimulationSOwnSetting: 'pengaturan simulasi ini sendiri',
	SimHowReceiptStyleGasUsedRefundsApplied:
		'gas terpakai seperti di bukti transaksi, setelah pengembalian gas',
	SimHowTheEntryPointSUserOperationEventAndUserOperationRevert:
		'UserOperationEvent dan UserOperationRevertReason dari EntryPoint selama eksekusi',
	SimHowHandleOpsOnTheEntryPointFromAStand:
		'handleOps pada EntryPoint, dari bundler pengganti, dengan operasi seperti yang ditandatangani',
	SimHowThisCallSResultApproximatedTheAccount:
		'hasil panggilan ini, sebagai perkiraan: validasi akun tidak dijalankan',
	SimHowThisCallSResult: 'hasil panggilan ini',
	BasisNotConfirmedAgainstTheNetworkSOwn:
		'belum dicocokkan dengan sumber resmi jaringan itu sendiri',
	SimHowTheFailingCallAndAtomicRequiredAsThe:
		'panggilan yang gagal, dan atomicRequired seperti yang disebutkan permintaan',
	SimHowTheAccountSBalance: 'saldo akun ini',
	SimHowTheTokenSBalanceOfBeforeAndAfter:
		'balanceOf token, sebelum dan sesudah (dijawab oleh kode token itu sendiri)',
	BasisTheTokenSOwnEvent: 'event milik token itu sendiri',
	SimHowTheAccountSBalanceAndBalanceOfFor:
		'saldo akun ini, dan balanceOf untuk setiap token yang disebut dalam event selama eksekusi',
	SimHowTheTokenSBalanceOfAgainstItsEvents: 'balanceOf token, dicocokkan dengan event-nya',
	BasisBalanceOfDoesNotAnswerASingleWord: 'balanceOf tidak menjawab dengan satu word',
	BasisTheTokenSAllowanceDoesNotAnswer:
		'allowance() token tidak menjawab setelah panggilan dijalankan, dan eksekusi memakai izin tersebut',
	SimHowAllowanceReadAfterTheCalls: 'allowance() dibaca setelah panggilan dijalankan',
	BasisTheTokenSOwnApprovalEvent: 'event Approval milik token itu sendiri',
	SimHowIsApprovedForAllReadAfterTheCalls: 'isApprovedForAll() dibaca setelah panggilan dijalankan',
	BasisTheTokenSOwnApprovalForAllEvent: 'event ApprovalForAll milik token itu sendiri',
	SimHowPermit2SAllowanceReadAfterTheCalls:
		'allowance() milik Permit2 dibaca setelah panggilan dijalankan',
	BasisPermit2SOwnApprovalOrPermitEvent: 'event Approval atau Permit milik Permit2 sendiri',
	SimHowCREATEAtTheSenderSCurrentNonce:
		'CREATE pada nonce pengirim saat ini, menurut RPC; dompet yang menetapkan nonce, dan transaksi lain dari pengirim yang masuk lebih dulu akan memindahkan kontrak ini ke alamat lain',
	BasisTheEngineSAddressDiffersFromCREATE2:
		'alamat dari mesin eksekusi berbeda dari definisi CREATE2, yang dihitung ulang di sini dari pembuat, salt, dan hash init code',
	SimHowThisCreationItsCREATE2AddressIsRecomputed:
		'pembuatan kontrak ini; alamat CREATE2-nya dihitung ulang di sini dari pembuat, salt, dan hash init code, dan tidak bergantung pada nonce',
	SimHowThisCreationAtTheSenderSNonce:
		'pembuatan kontrak ini, pada nonce pengirim yang dipakai simulasi ini (lihat fakta alamat kontrak)',
	SimHowTheSafeSStorageAfterTheCall: 'storage Safe setelah panggilan',
	SimHowTheAccountSStorageAfterTheCall: 'storage akun setelah panggilan',
	SimHowTheAccountSStorageAfterTheCalls: 'storage akun setelah semua panggilan dijalankan',
	SimHowTheAccountSOwnModuleInstalledModuleUninstalledEvent:
		'event ModuleInstalled / ModuleUninstalled milik akun itu sendiri selama eksekusi',
	SimHowTheAccountSOwnOwnershipTransferredEventIn:
		'event OwnershipTransferred milik akun itu sendiri selama eksekusi',
	SimHowTheSafeSStorageAfterTheCall2:
		'storage Safe setelah panggilan, dibaca menurut susunan storage Safe yang dipublikasikan',
	SimHowTheSafeSOwnEventsInThe: 'event milik Safe itu sendiri selama eksekusi',
	BasisTheGuardSlotCouldNotBeRead: 'slot guard tidak dapat dibaca',
	SimHowExecTransactionSReturnValue: 'nilai kembalian execTransaction',
	SimHowExecTransactionSResult: 'hasil execTransaction',
	SimHowTheAccountSCodeAndNonceAfter: 'kode dan nonce akun setelah eksekusi',
	BasisTheRequestDoesNotSayWhetherIt:
		'permintaan ini tidak menyebutkan apakah transaksinya dikirim atau hanya ditandatangani',
	BasisCREATESAddressFollowsFromTheSender: 'alamat CREATE ditentukan oleh pengirim dan nonce-nya',
	BasisCREATESAddressFollowsFromTheSender2:
		'alamat CREATE ditentukan oleh nonce pengirim saat transaksi masuk blok; simulasi di bawah menunjukkannya pada nonce saat ini',
	BasisRecoveredHereFromTheTupleSSignature:
		'dipulihkan di sini dari tanda tangan tuple atas keccak(0x05 ‖ rlp([chain_id, address, nonce])), sesuai definisi EIP-7702',
	BasisNotDeterminedFromTheRequest: 'tidak dapat ditentukan dari permintaan',
	BasisEIP5792LeavesItToTheWallet: 'EIP-5792 menyerahkannya kepada dompet dan akun',
	BasisComputedHereKeccak256X19EthereumSignedMessageN:
		'dihitung di sini: keccak256("\\x19Ethereum Signed Message:\\n" ‖ panjang ‖ pesan), sesuai definisi personal_sign',
	BasisReadHereFromTheMessageSText: 'dibaca di sini dari teks pesan',
	BasisReadFromTheMessageSOwnLines:
		'dibaca dari baris-baris pesan itu sendiri, sesuai susunan EIP-4361',
	BasisTheMessageSOwnFirstLine: 'baris pertama pesan itu sendiri',
	BasisComputedHereKeccak2560x05RlpChainId:
		'dihitung di sini: keccak256(0x05 ‖ rlp([chain_id, address, nonce])), sesuai definisi EIP-7702',
	BasisRecoveredHereFromTheTupleSSignature2:
		'dipulihkan di sini dari tanda tangan tuple dan pasangannya dengan s yang dibalik, atas keccak(0x05 ‖ rlp([chain_id, address, nonce])), sesuai definisi EIP-7702',
	BasisComputedHereKeccak256X19EthereumSignedMessageN2:
		'dihitung di sini: keccak256("\\x19Ethereum Signed Message:\\n" ‖ panjang ‖ byte), sesuai definisi EIP-191 dan geth',
	BasisThe32BytesThemselvesAsTheRequest: '32 byte itu sendiri, seperti yang dibawa permintaan',
	BasisTheCaseOfEachLetterComparedHere:
		'huruf besar-kecil setiap karakter dicocokkan di sini dengan checksum EIP-55',
	BasisReadHereFromTheRequestSJSON: 'dibaca di sini dari teks JSON permintaan',
	BasisWhetherTheWalletPrependsTheMessagePrefix:
		'apakah dompet menambahkan prefiks pesan tidak dapat ditentukan dari permintaan',
	BasisTheAddressIsOneElumeSOwn:
		'alamat ini tercantum dengan nama ini di tabel Elume sendiri untuk jaringan ini',
	BasisElumeSOwnDescriptionOfAListed:
		'keterangan Elume sendiri tentang kontrak terdaftar, dari kode sumbernya yang dipublikasikan',
	BasisTheContractNameInTheSourcesA:
		'nama kontrak dalam kode sumber yang dipakai kompilasi lokal untuk menghasilkan ulang kode di blockchain',
	BasisTheTokenSOwnSymbol: 'symbol() milik token itu sendiri',
	BasisNotAsked: 'tidak ditanyakan',
	BasisNotAnsweredYet: 'belum dijawab',
	BasisTheRevertDataDecodedWithTheError:
		'data revert, didekode dengan entri error dari ABI kode sumber yang dihasilkan ulang',
	BasisTheRevertDataDecodedWithTheError2:
		'data revert, didekode dengan entri error dari ABI yang disediakan penyedia kode sumber, tidak dihasilkan ulang',
	BasisTheABIASourceChannelServesNot:
		'ABI yang disediakan penyedia kode sumber, tidak dihasilkan ulang di sini',
	BasisTheABIOfTheCodeSReproduced:
		'ABI dari kode sumber kode ini, yang dihasilkan ulang atau dipublikasikan',
	BasisNoOutcomeFact: 'tidak ada fakta hasil',
	ChainDirectoryAt: 'direktori jaringan di {host}',
	BasisStillRunning: 'masih berjalan',
	BasisComputedHereFromTheRequestKeccak2560x1901:
		'dihitung di sini dari permintaan: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message)), sesuai definisi EIP-712',
	BasisComputedHereHashStructMessage: 'dihitung di sini: hashStruct(message)',
	BasisComparedHereWithTheRequestSOwn:
		'dicocokkan di sini dengan tipe milik permintaan itu sendiri',
	BasisReadFromTheSignedMessage: 'dibaca dari pesan yang ditandatangani',
	BasisTheRequestSDomainTypeReadHere: 'tipe domain permintaan, dibaca di sini',
	BasisTheRequestSDomainComparedHereWith:
		'domain permintaan, dicocokkan di sini dengan alamat resmi',
	BasisTheDomainNamesNone: 'domain tidak menyebutkannya',
	BasisNamedByTheDomainButNotPart:
		'disebutkan oleh domain, tetapi tidak termasuk yang ditandatangani',
	BasisTheRequestSSpenderAndChainCompared:
		'pihak yang diberi izin dan jaringan dalam permintaan, dicocokkan di sini dengan daftar Elume',
	BasisNotReducedToTheSummarySItems: 'tidak dirangkum ke dalam butir ringkasan',
	BasisTheTokenSOwnSymbolAndDecimals:
		'symbol() dan decimals() milik token itu sendiri, dibaca di blockchain',
	BasisTheSafeSOwnVERSIONReadOn: 'VERSION() milik Safe itu sendiri, dibaca di blockchain',
	BasisTheCodeSKeccak256ComputedHereEquals:
		'keccak256 kode ini, yang dihitung di sini, sama dengan hash yang dipublikasikan safe-deployments untuk deployment tersebut (masing-masing dicocokkan dengan kodenya di mainnet Ethereum, November 2026)',
	BasisComputedHereFromTheSignedAmountsAnd:
		'dihitung di sini dari jumlah dan waktu yang ditandatangani, seperti yang dilakukan _locateCurrentAmount milik Seaport, pada waktu blok yang dibaca di blockchain',
	BasisTheSimulationDoesNotShowTheRequest: 'simulasi tidak menunjukkan dampak permintaan ini',
	BasisTheAppDataHasNotBeenRead: 'app data belum dibaca',
	BasisElumeSTokenList: 'daftar token Elume',
	BasisTheTokenSOwnSymbolComparedHere:
		'symbol() milik token itu sendiri, dicocokkan di sini dengan daftar token Elume',
	BasisDecodedWithTheABIOfTheCode:
		'didekode dengan ABI dari kode sumber kode ini sendiri, yang dihasilkan ulang atau dipublikasikan',
	BasisElumeSTablesOrTheReportS: 'tabel Elume atau kartu dalam laporan',
	BasisComparedHereWithTheRequest: 'dicocokkan di sini dengan permintaan',
	BasisTheSignedAppDataIsZero: 'appData yang ditandatangani bernilai nol',
	BasisKeccak256OfTheSuppliedTextComputedHere:
		'keccak256 dari teks yang diberikan, dihitung di sini',
	BasisNoRequestWasMade: 'tidak ada permintaan yang dikirim',
	BasisKeccak256OfTheReturnedBytesComputedHere:
		'keccak256 dari byte yang dikembalikan, dihitung di sini',
	BasisTheRequestMadeFromThisBrowserIt:
		'permintaan yang dikirim dari browser ini: isinya hanya hash appData yang ditandatangani (tanpa alamat, tanpa order)',
	BasisNoVerifiedAppDataDocument: 'tidak ada dokumen app data yang terverifikasi',
	BasisReadFromTheVerifiedDocument: 'dibaca dari dokumen yang terverifikasi',
	BasisTheDocumentIsNotJSON: 'dokumen ini bukan JSON',
	BasisTheAppSOwnNameForItself:
		'nama yang dipakai aplikasi itu untuk dirinya sendiri, di dalam dokumen',
	BasisReadFromTheVerifiedDocumentNotInterpreted:
		'dibaca dari dokumen yang terverifikasi; tidak ditafsirkan di sini',
	BasisAnAnomalousEncoding: 'encoding yang tidak lazim',
	BasisNotInCoWSHookFormat: 'tidak dalam format hook CoW',
	BasisReadFromTheVerifiedDocumentHowIt:
		'dibaca dari dokumen yang terverifikasi; cara penagihannya mengikuti aturan off-chain CoW',
	BasisCompiledHereAndComparedWithTheCode:
		'dikompilasi di sini dan dicocokkan dengan kode yang dikembalikan RPC',
	BasisNoRPCReturnedTheCode: 'tidak ada RPC yang mengembalikan kodenya',
	BasisEachChannelSOwnAnswer: 'jawaban masing-masing penyedia kode sumber',
	BasisNotCheckedYet: 'belum diperiksa',
	BasisTheBlockThePositionNamesAsThe:
		'blok yang disebut oleh posisi tersebut, sebagaimana diidentifikasi node; setiap pembacaan di bawah dikunci ke hash blok itu',
	BasisTheLatestBlockAsTheNodeIdentified:
		'blok terbaru sebagaimana diidentifikasi node, yaitu blok yang dipakai simulasi; setiap pembacaan di bawah dikunci ke hash blok itu',
	BasisScannedHereInTheCodeTheRPC: 'dipindai di sini, pada kode yang dikembalikan RPC',
	BasisHashedHereFromTheReproducedABI: 'hash-nya dihitung di sini dari ABI yang dihasilkan ulang',
	BasisFromSourcesCompiledHereThatReproduceThe:
		'dari kode sumber yang dikompilasi di sini dan menghasilkan ulang kode tersebut',
	BasisNoABIWasFound: 'tidak ada ABI yang ditemukan',
	BasisNoReport: 'tidak ada laporan',
	BasisTheERC7730DescriptorSRendering: 'tampilan menurut file deskriptor ERC-7730',
	BasisNoItemStatesWhatTheRequestDoes:
		'tidak ada butir yang menyatakan apa yang dilakukan permintaan ini',
	BasisTheListsAsked: 'daftar yang ditanyakan',
	BasisTheCodeReadHasNoBasis: 'kode yang dibaca tidak memiliki dasar',
	BasisReadFromTheMessageSOwnLines2:
		'dibaca dari baris-baris pesan itu sendiri, sesuai susunan EIP-4361, dibandingkan dengan waktu blok yang dikembalikan RPC',
	BasisTheSignerSNonceWasNotRead: 'nonce penanda tangan tidak dibaca',
	BasisTheSignerOrItsNonceIsNot: 'penanda tangan atau nonce-nya tidak diketahui',
	BasisComputedHereFromTheOperationSFields:
		'dihitung di sini dari field operasi, sesuai definisi getUserOpHash milik EntryPoint-nya',
	BasisTheTokenSOwnSymbolAndDecimals2: 'symbol() dan decimals() milik token itu sendiri',
	BasisSourcifyAndBlockscout: 'Sourcify dan Blockscout',
	BasisComputedHereFromTheRequestSOwn:
		'dihitung di sini dari byte permintaan itu sendiri, sesuai definisi ERC-8213',
	BasisGoPlusSAddressSecurityAPIAClosed:
		'API keamanan alamat dari GoPlus (layanan sumber tertutup)',
	AnswerNotJson: 'jawabannya bukan JSON',
	SourcesNotCompiledBasis: 'kode sumber tidak dapat dikompilasi di sini: {reason}',
	Capitalized: '{text^}',
	UnitsTokenAnswers:
		'symbol() dan decimals() milik token itu sendiri, dibaca di blockchain lewat RPC',
	NoAbiHasSelector: 'tidak ada ABI yang memiliki fungsi dengan selector ini',
	NotDecoded: 'tidak didekode',
	CalldataNoSelector: 'calldata ini tidak memiliki selector',
	DescriptorAttestedRendering:
		'file deskriptor ERC-7730, disahkan oleh auditor yang Anda percayai (diperiksa di sini)',
	AbiChannelServes: 'ABI yang disediakan {channel}',
	DebtTokenConfirmedByPool:
		'getReserveData() milik pool setelah panggilan dijalankan menyebut token ini sebagai token utang reserve tersebut',
	OnStateAnd: '{on}; {what}',
	AllowanceFellByTransfer:
		'Transfer token dari pemilik dalam frame pihak yang diberi izin, dan allowance() yang dibaca sebelum dan sesudah panggilan berkurang sebesar jumlah yang dipindahkan',
	Permit2AllowanceReadAfter: 'allowance() milik Permit2 dibaca setelah panggilan dijalankan',
	TokenAllowanceReadAfter: 'allowance() token dibaca setelah panggilan dijalankan',
	Permit2AllowanceNoAnswer:
		'allowance() milik Permit2 tidak menjawab dengan tiga word dalam rentang yang sah setelah panggilan dijalankan',
	TokenAllowanceNoAnswer:
		'allowance() token tidak menjawab dengan satu word setelah panggilan dijalankan',
	BasisChannel: '{channel}',
	CodeReadHashed:
		'kodenya, dibaca di jaringan {chain} pada blok {block}, lalu dihitung hash-nya di sini',
	CodeReadAt: 'kodenya, dibaca di jaringan {chain} pada blok {block}',
	RegistryUnreadable:
		'{why}. Tanpa registri ini, tidak ada yang ditampilkan di sini berdasarkan file deskriptor.',
	ProviderFailed: '{who}: {why}',
	TemplateBasis: '{named}, dan makna {signature} menurut standar ERC-20',
	ListNamesAddressAs: 'daftar {title} dari {publisher} menyebut alamat ini sebagai {symbol}',
	ListNamesAddressAsS: 'daftar {title} dari {publisher} menyebut alamat ini sebagai {symbol}',
	ElumeListNamesAddressAs: 'daftar token Elume ({issuer}) menyebut alamat ini sebagai {symbol}',
	SimHowSafeStorageAnd: 'storage Safe setelah panggilan; {how}',
	NewImplementationFound:
		'kode kontrak implementasi baru dihitung hash-nya di sini dan ditemukan di antara deployment Safe yang dipublikasikan (safe-deployments, masing-masing dicocokkan dengan mainnet)',
	NewImplementationCompared:
		'kode kontrak implementasi baru dicocokkan dengan deployment Safe yang dipublikasikan',
	ImplementationNameReproduced:
		'nama kontrak implementasi, dalam kode sumber yang dihasilkan ulang di sini; kode sumber proksi sendiri menyebutnya {proxy}',
	ImplementationNameChannel:
		'nama kontrak implementasi, dalam kode sumber yang disediakan penyedia kode sumber; kode sumber proksi sendiri menyebutnya {proxy}',
	SafeReadRunOn: '{what}, dijalankan pada {on}',
	SafeReadOwnersThreshold: 'getOwners dan getThreshold milik Safe',
	SafeReadOwners: 'getOwners milik Safe',
	SafeReadNonce: 'nonce() milik Safe',
	SafeReadVersion: 'VERSION() milik Safe',
	SafeReadGuardSlot: 'slot guard milik Safe',
	SafeReadViewFunctions: 'fungsi view milik Safe itu sendiri',
	SimHowYourObservedChanges: 'perubahan saldo Anda yang teramati',
	SimHowSendersObservedChanges: 'perubahan saldo pengirim yang teramati',
	SimHowSafesObservedChanges: 'perubahan saldo Safe yang teramati',
	DomainHashTyped: 'dihitung di sini: hashStruct domain, dengan tipe {ty}',
	VerifyingContractSigned: 'kontrak verifikasi domain, ikut ditandatangani: {role}',
	RoleTokenChecksPermit: 'token yang memeriksa permit ini',
	RoleTokenChecksAuthorization: 'token yang memeriksa otorisasi ini',
	RoleTokenChecksCancellation: 'token yang memeriksa pembatalan ini',
	RoleContractChecksAuthorization: 'kontrak yang memeriksa otorisasi ini',
	RoleSafeOwnersSignMessage: 'Safe yang pemiliknya menandatangani pesan ini',
	RoleSafeOwnersSign: 'Safe yang pemiliknya menandatangani',
	FormatCheckedPublished:
		'tipenya persis tipe format ini, sesuai typehash yang didefinisikan {source} (dibaca November 2026; tidak dicocokkan dengan kode yang ada di blockchain)',
	FormatCheckedUniswapX:
		'tipenya persis tipe format ini: bagian awal tetap milik Permit2 (ditemukan di kode Permit2 di blockchain), lalu tipe witness yang diteruskan {reactor} milik UniswapX ke Permit2; tanda tangan para swapper atas tipe yang persis ini dipulihkan dari order yang dieksekusi reactor itu di {on} (diperiksa November 2026)',
	FilledOnArbitrumOnly:
		'Arbitrum (di mainnet Ethereum, reactor ini belum mengeksekusi order apa pun)',
	FormatCheckedIn:
		'tipenya persis tipe format ini; typehash tersebut ditemukan di {place} di mainnet Ethereum (diperiksa November 2026)',
	CheckedInEip2612: 'kode USDC, UNI, dan AAVE di blockchain',
	CheckedInDai: 'kode DAI di blockchain',
	CheckedInPermit2: 'kode Permit2 di blockchain',
	CheckedInPermit2Witness:
		'kode Permit2 di blockchain (bagian awal tipe yang tetap; tipe witness-nya ditentukan pihak yang diberi izin)',
	CheckedInSafeTx: 'kode singleton Safe 1.1.1, 1.3.0, dan 1.4.1 di blockchain',
	CheckedInSeaport: 'kode Seaport 1.1, 1.4, 1.5, dan 1.6 di blockchain',
	CheckedInCow: 'kode kontrak settlement CoW Protocol di blockchain',
	CheckedInOneInch: 'kode AggregationRouterV6 milik 1inch di blockchain',
	CheckedInFiatToken: 'kode FiatTokenV2_2 milik USDC di blockchain',
	CheckedInSafeMessage:
		'kode CompatibilityFallbackHandler 1.3.0 dan 1.4.1 milik Safe di blockchain',
	CheckedInComet: 'CometExt milik Compound III',
	CheckedInMorpho: 'Morpho Blue',
	CheckedInAave: 'token utang Aave V3',
	ProbesRunOn:
		'pengujian dijalankan setelah permintaan, pada {on}, dengan asumsi delegasi berlaku dan penguji memiliki ETH',
	ChannelContractName:
		'{channel}: nama kontrak dalam kode sumber yang disediakannya, tidak dihasilkan ulang di sini',
	WellKnownDeployment:
		'alamat ini tercantum dengan nama ini di tabel Elume sendiri berisi deployment terkenal untuk jaringan ini, berdasarkan deployment yang dipublikasikan protokolnya ({url})',
	GapNoExplorerForChain: 'tidak ada instance Blockscout yang dikenal Elume untuk jaringan {chain}',
	GapSignersOwnAccount:
		'tidak ditanyakan: akun penanda tangan sendiri (hanya kondisinya di blockchain yang dibaca)',
	GapBlockscoutUnknownAddress: 'Blockscout tidak mengenal alamat ini',
	GapBlockscoutNoName: 'Blockscout tidak memberinya nama',
	GapIdentifiedByCodeHash:
		'tidak ditanyakan: dikenali dari hash kodenya sebagai {name} (kode yang dibaca di sini sama dengan kode yang tercatat di Elume untuknya)',
	GapSourcifyNotAnswered: 'Sourcify belum menjawab',
	GapSourcifyNoRecord: 'Sourcify tidak memiliki catatan deployment untuknya',
	GapBlockscoutNotAskedSigner: 'Blockscout tidak ditanyakan (akun penanda tangan sendiri)',
	GapBlockscoutNoCreation: 'Blockscout tidak menyebutkan transaksi pembuatan',
	GapBlockscoutUnknown: 'Blockscout tidak mengenalnya',
	GapBoth: '{first}; {second}',
	GapGoPlusOff: 'GoPlus dinonaktifkan di pengaturan',
	GapBlockTimesNotRead: 'waktu blok tidak dibaca',
	ChainReadOnState:
		'dibaca di jaringan {chain} pada {on}, setiap pembacaan dikunci ke hash tersebut; panggilan dijalankan di revm seperti eth_call; belum terbukti',
	ChainReadAtBlock:
		'dibaca di jaringan {chain} pada blok {block} ({hash}) dari {rpc}, setiap pembacaan dikunci ke hash tersebut; panggilan dijalankan di revm seperti eth_call; belum terbukti',
	BasisRpcAnswerAboutTx: '{rpc}, jawabannya tentang transaksi {hash}',
	BasisRpcHeaderOfBlock: '{rpc}, header blok {block}',
	BasisRpcTraceOfBlock: '{rpc}, trace blok {block}',
	BasisTheRpcAsked: 'RPC yang ditanya'
} satisfies Partial<Record<MsgKey, Template>>;
