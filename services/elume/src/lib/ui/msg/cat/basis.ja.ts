/**
 * コアのメッセージ（根拠）：各記述が何に基づくかを示す短い行の日本語。`JA`（`../ja.ts`）に展開され、
 * その `satisfies Templates` がすべてのidの存在を保証します。根拠の行は体言止め・連用止めで書きます。
 */
import type { MsgKey, Template } from '../types.ts';

export const JA_BASIS = {
	BasisReadFromRequest: 'リクエストから読み取り',
	BasisSimulatedOn: '{how}（{on}）',
	BasisByContractEvent: '{on}／コントラクトが発行したイベントによる（コントラクト自身による記録）',
	BasisByApprovalEvent:
		'{on}／トークン自身のApprovalイベントによる（承認についてのトークン自身の記録）',
	ReadOnChainAt: '{what}：チェーンID {chain}の{at}時点で読み取り（{rpc}）',
	AtBlockN: 'ブロック{block}',
	AtLatestBlock: '最新ブロック',
	TheRpc: 'RPC',
	ProfileReadCode: 'コード',
	ProfileReadNonce: 'ナンス（eth_getTransactionCount）',
	ProfileReadBalance: '残高（eth_getBalance）',
	ProfileReadCodeNonce: 'コードとナンス',
	ProfileReadCreationTx: '作成トランザクション（eth_getTransactionByHash）',
	ProfileReadTimes: '作成ブロックとこのブロックの時刻',
	BlockscoutAnswerFor: 'このアドレスについてのBlockscoutの応答（{url}）',
	RpcTraceOfBlock: '{rpc}によるブロック{block}のトレース',
	BasisRpcAnswerAboutTx: 'トランザクション{hash}についての{rpc}の応答',
	BasisRpcHeaderOfBlock: '{rpc}が返したブロック{block}のヘッダー',
	BasisRpcTraceOfBlock: '{rpc}が返したブロック{block}のトレース',
	BasisTheRpcAsked: '問い合わせたRPC',
	BasisDecodedWithTheABIOfSourcesCompiled:
		'Elumeでコンパイルし、チェーン上のコードと一致したソースコードのABIでデコード',
	BasisDecodedWithThePublishedSignatureOfThe:
		'ここで実行される登録済みのコードについて、公開されている関数シグネチャでデコード',
	BasisTheTokenSOwnTransferEventIn:
		'今回の実行で、承認先の呼び出しフレーム内でトークン自身が発行したTransferイベント。呼び出し後に読み取った承認額は無制限のまま変わっていません',
	BasisTheAllowanceWasNotReadAfterThe: '呼び出し後の承認額は読み取っていません',
	BasisDecodedWithTheABIASourceChannel: '取得元が提供するABIでデコード（ここでは再現していません）',
	BasisTheABIASourceChannelServes: '取得元が提供するABI',
	BasisAListSPublisher: 'リストの公開者',
	BasisTheExplorerSNameForTheAddress:
		'ブロックエクスプローラー（Blockscout）がこのアドレスに付けている名前（ここでは確認していません）',
	BasisTheReRunComparedWithTheReceipt: '再実行の結果をレシートと照合',
	BasisTheReRunDoesNotReproduceThe: '再実行ではレシートのステータスを再現できていません',
	BasisTheGasIsNotCompared: 'ガスは照合していません',
	BasisStillLooking: '検索中',
	BasisDecodedStrictlyHereWithTheReproducedABI: '再現したABIで、Elumeで厳密にデコード',
	BasisEachCandidateDecodedStrictlyHere: '候補ごとに、Elumeで厳密にデコード',
	BasisReadFromTheCalldataHere: 'ここでコールデータから読み取り',
	BasisReadHereFromTheDecodedArgumentsBy:
		'デコード済みの引数から、転送スキーマに従ってElumeで読み取り',
	BasisDecodedStrictlyHereFromTheRequestS: 'リクエストのバイト列から、Elumeで厳密にデコード',
	BasisTheCodeSHashReadAtThe:
		'このブロック時点で読み取ったコードのハッシュが登録済みのものと一致。関数シグネチャはUniswap自身のもの',
	BasisTheOfficialERC7730Registry: 'ERC-7730の公式レジストリ',
	BasisCheckedHereTheRequestAgainstTheDescriptor: 'Elumeでリクエストを表示定義ファイルと照合',
	BasisSignatureAndHashCheckedHereEASRevocation:
		'署名とハッシュはここで確認。EASでの失効状況はRPCが返したとおり',
	BasisNoAuditorIsTrusted: '信頼済みの監査者が設定されていません',
	BasisEachTrustedAuditorSAttestationCheckedHere:
		'信頼済みの各監査者による裏付けの署名をElumeで確認',
	BasisCrossCheckedHereAgainstAStrictDecoding: 'Elumeでリクエストを厳密にデコードした結果と照合',
	BasisTheTokenSOwnUNDERLYINGASSETADDRESS:
		'呼び出し後のトークン自身のUNDERLYING_ASSET_ADDRESS()、POOL()、borrowAllowance()の応答',
	BasisNotModelledByThisSimulation: 'このシミュレーションでは再現していません',
	BasisTheAccountSAnswersToASafe: 'Safeのview関数に対するアカウントの応答',
	BasisThisSimulationSOwnSetting: 'このシミュレーション自体の設定',
	SimHowReceiptStyleGasUsedRefundsApplied: 'レシートと同じ方式の使用ガス（払い戻し適用後）',
	SimHowTheEntryPointSUserOperationEventAndUserOperationRevert:
		'今回の実行でのEntryPointのUserOperationEventとUserOperationRevertReason',
	SimHowHandleOpsOnTheEntryPointFromAStand:
		'代役のバンドラーから、署名どおりのオペレーションでEntryPointのhandleOpsを実行',
	SimHowThisCallSResultApproximatedTheAccount:
		'この呼び出しの結果（近似：アカウントの検証は実行していません）',
	SimHowThisCallSResult: 'この呼び出しの結果',
	BasisNotConfirmedAgainstTheNetworkSOwn: 'ネットワーク自身の資料とは照合していません',
	SimHowTheFailingCallAndAtomicRequiredAsThe:
		'失敗した呼び出しと、リクエストに記載されたatomicRequiredの値',
	SimHowTheAccountSBalance: 'アカウントの残高',
	SimHowTheTokenSBalanceOfBeforeAndAfter:
		'実行前後のトークンのbalanceOf（応答するのはトークン自身のコード）',
	BasisTheTokenSOwnEvent: 'トークン自身のイベント',
	SimHowTheAccountSBalanceAndBalanceOfFor:
		'アカウントの残高と、今回の実行のイベントに出てくる各トークンのbalanceOf',
	SimHowTheTokenSBalanceOfAgainstItsEvents: 'トークンのbalanceOfとイベントの照合',
	BasisBalanceOfDoesNotAnswerASingleWord: 'balanceOfの応答が1ワードではありません',
	BasisTheTokenSAllowanceDoesNotAnswer:
		'呼び出し後にトークンのallowance()が応答せず、今回の実行で承認額が使われています',
	SimHowAllowanceReadAfterTheCalls: '呼び出し後に読み取ったallowance()',
	BasisTheTokenSOwnApprovalEvent: 'トークン自身のApprovalイベント',
	SimHowIsApprovedForAllReadAfterTheCalls: '呼び出し後に読み取ったisApprovedForAll()',
	BasisTheTokenSOwnApprovalForAllEvent: 'トークン自身のApprovalForAllイベント',
	SimHowPermit2SAllowanceReadAfterTheCalls: '呼び出し後に読み取ったPermit2のallowance()',
	BasisPermit2SOwnApprovalOrPermitEvent: 'Permit2自身のApprovalイベントまたはPermitイベント',
	SimHowCREATEAtTheSenderSCurrentNonce:
		'RPCが返した送信者の現在のナンスでのCREATE。ナンスはウォレットが決めるため、送信者の別のトランザクションが先に取り込まれると、コントラクトは別のアドレスになります',
	BasisTheEngineSAddressDiffersFromCREATE2:
		'エンジンが示したアドレスが、作成者・salt・init codeのハッシュからCREATE2の定義どおりにElumeで再計算したアドレスと異なります',
	SimHowThisCreationItsCREATE2AddressIsRecomputed:
		'このコントラクト作成。CREATE2のアドレスは作成者・salt・init codeのハッシュからElumeで再計算しており、ナンスには左右されません',
	SimHowThisCreationAtTheSenderSNonce:
		'このシミュレーションで使った送信者のナンスによるコントラクト作成（「コントラクトアドレス」の項目を参照）',
	SimHowTheSafeSStorageAfterTheCall: '呼び出し後のSafeのストレージ',
	SimHowTheAccountSStorageAfterTheCall: '呼び出し後のアカウントのストレージ',
	SimHowTheAccountSStorageAfterTheCalls: '一連の呼び出し後のアカウントのストレージ',
	SimHowTheAccountSOwnModuleInstalledModuleUninstalledEvent:
		'今回の実行でアカウント自身が発行したModuleInstalled／ModuleUninstalledイベント',
	SimHowTheAccountSOwnOwnershipTransferredEventIn:
		'今回の実行でアカウント自身が発行したOwnershipTransferredイベント',
	SimHowTheSafeSStorageAfterTheCall2:
		'呼び出し後のSafeのストレージ（Safeが公開しているストレージレイアウトで読み取り）',
	SimHowTheSafeSOwnEventsInThe: '今回の実行でSafe自身が発行したイベント',
	BasisTheGuardSlotCouldNotBeRead: 'ガードのスロットを読み取れませんでした',
	SimHowExecTransactionSReturnValue: 'execTransactionの戻り値',
	SimHowExecTransactionSResult: 'execTransactionの結果',
	SimHowTheAccountSCodeAndNonceAfter: '実行後のアカウントのコードとナンス',
	BasisTheRequestDoesNotSayWhetherIt:
		'送信されるのか署名だけなのか、リクエストには書かれていません',
	BasisCREATESAddressFollowsFromTheSender: 'CREATEのアドレスは送信者とそのナンスから決まります',
	BasisCREATESAddressFollowsFromTheSender2:
		'CREATEのアドレスは、トランザクションが取り込まれる時点の送信者のナンスで決まります。下のシミュレーションでは、現在のナンスで計算したアドレスを使っています',
	BasisRecoveredHereFromTheTupleSSignature:
		'EIP-7702の定義どおり、keccak(0x05 ‖ rlp([chain_id, address, nonce]))に対するタプルの署名からElumeで復元',
	BasisNotDeterminedFromTheRequest: 'リクエストからは判定できません',
	BasisEIP5792LeavesItToTheWallet: 'EIP-5792ではウォレットとアカウントに委ねられています',
	BasisComputedHereKeccak256X19EthereumSignedMessageN:
		'Elumeで計算：personal_signの定義どおりkeccak256("\\x19Ethereum Signed Message:\\n" ‖ length ‖ message)',
	BasisReadHereFromTheMessageSText: 'メッセージの本文からElumeで読み取り',
	BasisReadFromTheMessageSOwnLines: 'EIP-4361の書式に沿って、メッセージ自身の各行から読み取り',
	BasisTheMessageSOwnFirstLine: 'メッセージ自身の1行目',
	BasisComputedHereKeccak2560x05RlpChainId:
		'Elumeで計算：EIP-7702の定義どおりkeccak256(0x05 ‖ rlp([chain_id, address, nonce]))',
	BasisRecoveredHereFromTheTupleSSignature2:
		'EIP-7702の定義どおり、keccak(0x05 ‖ rlp([chain_id, address, nonce]))に対するタプルの署名と、そのsを反転させた署名からElumeで復元',
	BasisComputedHereKeccak256X19EthereumSignedMessageN2:
		'Elumeで計算：EIP-191とgethの定義どおりkeccak256("\\x19Ethereum Signed Message:\\n" ‖ length ‖ bytes)',
	BasisThe32BytesThemselvesAsTheRequest: 'リクエストに含まれる32バイトそのもの',
	BasisTheCaseOfEachLetterComparedHere: 'Elumeで各文字の大文字・小文字をEIP-55のチェックサムと照合',
	BasisReadHereFromTheRequestSJSON: 'リクエストのJSONテキストからElumeで読み取り',
	BasisWhetherTheWalletPrependsTheMessagePrefix:
		'ウォレットがメッセージの接頭辞を付けるかどうかは、リクエストからは判定できません',
	BasisTheAddressIsOneElumeSOwn:
		'このアドレスは、Elume自身の一覧にこのチェーン上のこの名前で載っています',
	BasisElumeSOwnDescriptionOfAListed:
		'一覧に載っているコントラクトについての、公開ソースコードに基づくElume自身の説明',
	BasisTheContractNameInTheSourcesA:
		'Elumeでのコンパイルでチェーン上のコードを再現できたソースコードにあるコントラクト名',
	BasisTheTokenSOwnSymbol: 'トークン自身のsymbol()',
	BasisNotAsked: '問い合わせていません',
	BasisNotAnsweredYet: 'まだ応答がありません',
	BasisTheRevertDataDecodedWithTheError:
		'リバートデータ（再現したソースコードのABIにあるエラー定義でデコード）',
	BasisTheRevertDataDecodedWithTheError2:
		'リバートデータ（取得元が提供するABIのエラー定義でデコード。再現はしていません）',
	BasisTheABIASourceChannelServesNot: '取得元が提供するABI（ここでは再現していません）',
	BasisTheABIOfTheCodeSReproduced: 'このコードについて再現済み、または公開済みのソースコードのABI',
	BasisNoOutcomeFact: '結果についての事実はありません',
	ChainDirectoryAt: '{host}のチェーン一覧',
	BasisStillRunning: '実行中',
	BasisComputedHereFromTheRequestKeccak2560x1901:
		'リクエストからElumeで計算：EIP-712の定義どおりkeccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
	BasisComputedHereHashStructMessage: 'Elumeで計算：hashStruct(message)',
	BasisComparedHereWithTheRequestSOwn: 'Elumeでリクエスト自身の型と照合',
	BasisReadFromTheSignedMessage: '署名されたメッセージから読み取り',
	BasisTheRequestSDomainTypeReadHere: 'リクエストのドメインの型（Elumeで読み取り）',
	BasisTheRequestSDomainComparedHereWith: 'Elumeでリクエストのドメインを標準アドレスと照合',
	BasisTheDomainNamesNone: 'ドメインに記載がありません',
	BasisNamedByTheDomainButNotPart: 'ドメインに記載がありますが、署名の対象には含まれていません',
	BasisTheRequestSSpenderAndChainCompared:
		'Elumeで、リクエストの承認先とチェーンをElumeの一覧と照合',
	BasisNotReducedToTheSummarySItems: '概要の項目にはまとめていません',
	BasisTheTokenSOwnSymbolAndDecimals: 'チェーン上で読み取ったトークン自身のsymbol()とdecimals()',
	BasisTheSafeSOwnVERSIONReadOn: 'チェーン上で読み取ったSafe自身のVERSION()',
	BasisTheCodeSKeccak256ComputedHereEquals:
		'Elumeで計算したコードのkeccak256が、safe-deploymentsがそのデプロイについて公開しているハッシュと一致（いずれもイーサリアムのメインネット上のコードと照合済み、2026年11月）',
	BasisComputedHereFromTheSignedAmountsAnd:
		'署名された金額と時刻から、Seaportの_locateCurrentAmountと同じ方法で、チェーン上で読み取ったブロックの時刻を使ってElumeで計算',
	BasisTheSimulationDoesNotShowTheRequest: 'シミュレーションにはリクエストの影響が表れていません',
	BasisTheAppDataHasNotBeenRead: 'アプリデータはまだ読み取っていません',
	BasisElumeSTokenList: 'Elumeのトークンリスト',
	BasisTheTokenSOwnSymbolComparedHere: 'Elumeでトークン自身のsymbol()をElumeのトークンリストと照合',
	BasisDecodedWithTheABIOfTheCode:
		'このコードについて再現済み、または公開済みのソースコードのABIでデコード',
	BasisElumeSTablesOrTheReportS: 'Elumeの一覧、またはレポートのカード',
	BasisComparedHereWithTheRequest: 'Elumeでリクエストと照合',
	BasisTheSignedAppDataIsZero: '署名されたアプリデータ（appData）はゼロです',
	BasisKeccak256OfTheSuppliedTextComputedHere: '提供されたテキストのkeccak256（Elumeで計算）',
	BasisNoRequestWasMade: '問い合わせていません',
	BasisKeccak256OfTheReturnedBytesComputedHere: '返されたバイト列のkeccak256（Elumeで計算）',
	BasisTheRequestMadeFromThisBrowserIt:
		'このブラウザからの問い合わせ。送ったのは署名されたアプリデータのハッシュだけです（アドレスも注文も送っていません）',
	BasisNoVerifiedAppDataDocument: '検証済みのアプリデータは見つかりませんでした',
	BasisReadFromTheVerifiedDocument: '検証済みのアプリデータから読み取り',
	BasisTheDocumentIsNotJSON: 'アプリデータがJSONではありません',
	BasisTheAppSOwnNameForItself: 'アプリデータ内でアプリ自身が名乗っている名前',
	BasisReadFromTheVerifiedDocumentNotInterpreted:
		'検証済みのアプリデータから読み取り（ここでは解釈していません）',
	BasisAnAnomalousEncoding: '通常とは異なるエンコード',
	BasisNotInCoWSHookFormat: 'CoWのフックの形式ではありません',
	BasisReadFromTheVerifiedDocumentHowIt:
		'検証済みのアプリデータから読み取り。どう課金されるかはCoWのオフチェーンのルールによります',
	BasisCompiledHereAndComparedWithTheCode: 'Elumeでコンパイルし、RPCが返したコードと照合',
	BasisNoRPCReturnedTheCode: 'コードを返したRPCはありません',
	BasisEachChannelSOwnAnswer: '各取得元自身の応答',
	BasisNotCheckedYet: 'まだ確認していません',
	BasisTheBlockThePositionNamesAsThe:
		'指定された位置のブロック（どのブロックかはノードが特定）。以下の読み取りはすべてそのハッシュに固定',
	BasisTheLatestBlockAsTheNodeIdentified:
		'ノードが特定した最新ブロック（シミュレーションを実行するブロック）。以下の読み取りはすべてそのハッシュに固定',
	BasisScannedHereInTheCodeTheRPC: 'RPCが返したコードをElumeで走査',
	BasisHashedHereFromTheReproducedABI: '再現したABIからElumeでハッシュを計算',
	BasisFromSourcesCompiledHereThatReproduceThe:
		'Elumeでコンパイルし、コードを再現できたソースコードによる',
	BasisNoABIWasFound: 'ABIは見つかりませんでした',
	BasisNoReport: 'レポートはありません',
	BasisTheERC7730DescriptorSRendering: 'ERC-7730の表示定義ファイルによる表示',
	BasisNoItemStatesWhatTheRequestDoes: 'リクエストが何をするかを述べた項目はありません',
	BasisTheListsAsked: '問い合わせたリスト',
	BasisTheCodeReadHasNoBasis: '読み取ったコードの裏付けがありません',
	BasisReadFromTheMessageSOwnLines2:
		'EIP-4361の書式に沿ってメッセージ自身の各行から読み取り、RPCが返したブロックの時刻と照合',
	BasisTheSignerSNonceWasNotRead: '署名者のナンスは読み取っていません',
	BasisTheSignerOrItsNonceIsNot: '署名者またはそのナンスが不明です',
	BasisComputedHereFromTheOperationSFields:
		'オペレーションの各フィールドから、そのEntryPointのgetUserOpHashの定義どおりにElumeで計算',
	BasisTheTokenSOwnSymbolAndDecimals2: 'トークン自身のsymbol()とdecimals()',
	BasisSourcifyAndBlockscout: 'SourcifyとBlockscout',
	BasisComputedHereFromTheRequestSOwn:
		'ERC-8213の定義どおり、リクエスト自身のバイト列からElumeで計算',
	BasisGoPlusSAddressSecurityAPIAClosed:
		'GoPlusのアドレスセキュリティAPI（仕組みが公開されていないサービス）',
	AnswerNotJson: '応答がJSONではありません',
	SourcesNotCompiledBasis: 'ここではソースコードをコンパイルできませんでした：{reason}',
	Capitalized: '{text^}',
	UnitsTokenAnswers: 'チェーン上でRPC経由で読み取ったトークン自身のsymbol()とdecimals()',
	NoAbiHasSelector: 'このセレクタの関数を持つABIは見つかりませんでした',
	NotDecoded: 'デコードしていません',
	CalldataNoSelector: 'コールデータにセレクタがありません',
	DescriptorAttestedRendering:
		'信頼済みの監査者が裏付けの署名をしたERC-7730の表示定義ファイル（Elumeで確認）',
	AbiChannelServes: '{channel}が提供するABI',
	DebtTokenConfirmedByPool:
		'呼び出し後のプールのgetReserveData()で、このトークンがそのリザーブの債務トークンとされています',
	OnStateAnd: '{on}／{what}',
	AllowanceFellByTransfer:
		'承認先のフレーム内で発行された、所有者からのTransferイベントと、呼び出し前後に読み取ったallowance()が送付額の分だけ減っていること',
	Permit2AllowanceReadAfter: '呼び出し後に読み取ったPermit2のallowance()',
	TokenAllowanceReadAfter: '呼び出し後に読み取ったトークンのallowance()',
	Permit2AllowanceNoAnswer:
		'呼び出し後、Permit2のallowance()が型の範囲に収まる3ワードを返しませんでした',
	TokenAllowanceNoAnswer: '呼び出し後、トークンのallowance()が1ワードを返しませんでした',
	BasisChannel: '{channel}',
	CodeReadHashed: 'チェーンID {chain}のブロック{block}で読み取り、Elumeでハッシュを計算したコード',
	CodeReadAt: 'チェーンID {chain}のブロック{block}で読み取ったコード',
	RegistryUnreadable:
		'{why}。レジストリを読み取れないため、表示定義ファイルに基づく表示はしていません。',
	ProviderFailed: '{who}：{why}',
	TemplateBasis: '{named}、およびERC-20標準での{signature}の意味',
	ListNamesAddressAs: '{publisher}のリスト{title}で、このアドレスが{symbol}とされていること',
	ListNamesAddressAsS: '{publisher}のリスト{title}で、このアドレスが{symbol}とされていること',
	ElumeListNamesAddressAs:
		'Elumeのトークンリスト（{issuer}）で、このアドレスが{symbol}とされていること',
	SimHowSafeStorageAnd: '呼び出し後のSafeのストレージ／{how}',
	NewImplementationFound:
		'Elumeで計算した新しい実装コントラクトのコードのハッシュが、Safeが公開しているデプロイ（safe-deployments、いずれもメインネットと照合済み）のものと一致',
	NewImplementationCompared: '新しい実装コントラクトのコードを、Safeが公開しているデプロイと照合',
	ImplementationNameReproduced:
		'Elumeで再現したソースコードにある実装コントラクトの名前。プロキシ自身のソースコードでは{proxy}とされています',
	ImplementationNameChannel:
		'取得元が提供するソースコードにある実装コントラクトの名前。プロキシ自身のソースコードでは{proxy}とされています',
	SafeReadRunOn: '{what}（{on}で実行）',
	SafeReadOwnersThreshold: 'SafeのgetOwnersとgetThreshold',
	SafeReadOwners: 'SafeのgetOwners',
	SafeReadNonce: 'Safeのnonce()',
	SafeReadVersion: 'SafeのVERSION()',
	SafeReadGuardSlot: 'Safeのガードのスロット',
	SafeReadViewFunctions: 'Safe自身のview関数',
	SimHowYourObservedChanges: '観測されたこのアカウントの残高の変化',
	SimHowSendersObservedChanges: '観測された送信者の残高の変化',
	SimHowSafesObservedChanges: '観測されたSafeの残高の変化',
	DomainHashTyped: 'Elumeで計算：型{ty}によるドメインのhashStruct',
	VerifyingContractSigned: '署名されたドメインの検証コントラクト：{role}',
	RoleTokenChecksPermit: 'このPermit署名を確認するトークン',
	RoleTokenChecksAuthorization: 'この認可を確認するトークン',
	RoleTokenChecksCancellation: 'この取り消しを確認するトークン',
	RoleContractChecksAuthorization: 'この認可を確認するコントラクト',
	RoleSafeOwnersSignMessage: '所有者がこのメッセージに署名するSafe',
	RoleSafeOwnersSign: '所有者が署名するSafe',
	FormatCheckedPublished:
		'型はこの形式のものと完全に一致（{source}が定義するtypehashによる。2026年11月に確認。デプロイ済みのコードとは照合していません）',
	FormatCheckedUniswapX:
		'型はこの形式のものと完全に一致：Permit2の固定の先頭部分（Permit2のデプロイ済みコードで確認）に、UniswapXの{reactor}がPermit2に渡すwitnessの型が続きます。この型に対するスワップ利用者の署名を、そのリアクターで約定した注文から復元済み（約定したネットワーク：{on}。2026年11月に確認）',
	FilledOnArbitrumOnly: 'Arbitrum（イーサリアムのメインネットでは約定が見つかりませんでした）',
	FormatCheckedIn:
		'型はこの形式のものと完全に一致。このtypehashはイーサリアムのメインネット上の{place}で見つかりました（2026年11月に確認）',
	CheckedInEip2612: 'USDC、UNI、AAVEのデプロイ済みコード',
	CheckedInDai: 'DAIのデプロイ済みコード',
	CheckedInPermit2: 'Permit2のデプロイ済みコード',
	CheckedInPermit2Witness:
		'Permit2のデプロイ済みコード（型の固定の先頭部分。witnessの型は承認先のもの）',
	CheckedInSafeTx: 'Safe 1.1.1、1.3.0、1.4.1のシングルトンのデプロイ済みコード',
	CheckedInSeaport: 'Seaport 1.1、1.4、1.5、1.6のデプロイ済みコード',
	CheckedInCow: 'CoW Protocolの決済コントラクトのデプロイ済みコード',
	CheckedInOneInch: '1inchのAggregationRouterV6のデプロイ済みコード',
	CheckedInFiatToken: 'USDCのFiatTokenV2_2のデプロイ済みコード',
	CheckedInSafeMessage: 'SafeのCompatibilityFallbackHandler 1.3.0と1.4.1のデプロイ済みコード',
	CheckedInComet: 'Compound IIIのCometExt',
	CheckedInMorpho: 'Morpho Blue',
	CheckedInAave: 'Aave V3の債務トークン',
	ProbesRunOn:
		'リクエストの後に{on}で実行した確認用の呼び出し（委任が行われ、確認用アカウントにETHがあると仮定）',
	ChannelContractName:
		'{channel}：提供されたソースコードにあるコントラクト名（ここでは再現していません）',
	WellKnownDeployment:
		'このアドレスは、プロトコルが公開しているデプロイ情報（{url}）をもとにしたElume自身の主要デプロイ一覧に、このチェーン上のこの名前で載っています',
	GapNoExplorerForChain:
		'チェーンID {chain}に対応するBlockscoutのインスタンスをElumeは把握していません',
	GapSignersOwnAccount:
		'問い合わせていません：署名者自身のアカウントです（チェーン上の状態だけを読み取ります）',
	GapBlockscoutUnknownAddress: 'Blockscoutはこのアドレスを把握していません',
	GapBlockscoutNoName: 'Blockscoutでは名前が付いていません',
	GapIdentifiedByCodeHash:
		'問い合わせていません：コードのハッシュから{name}と特定済み（Elumeで読み取ったコードは、Elumeが記録しているコードと一致しています）',
	GapSourcifyNotAnswered: 'Sourcifyからまだ応答がありません',
	GapSourcifyNoRecord: 'Sourcifyにはこのデプロイの記録がありません',
	GapBlockscoutNotAskedSigner: 'Blockscoutには問い合わせていません（署名者自身のアカウント）',
	GapBlockscoutNoCreation: 'Blockscoutには作成トランザクションの記載がありません',
	GapBlockscoutUnknown: 'Blockscoutはこれを把握していません',
	GapBoth: '{first}／{second}',
	GapGoPlusOff: '設定でGoPlusがオフになっています',
	GapBlockTimesNotRead: 'ブロックの時刻は読み取っていません',
	ChainReadOnState:
		'チェーンID {chain}の{on}で読み取り。読み取りはすべてそのハッシュに固定し、呼び出しはeth_callと同じようにrevmで実行。証明（Merkle証明）による検証はしていません',
	ChainReadAtBlock:
		'チェーンID {chain}のブロック{block}（{hash}）を{rpc}から読み取り。読み取りはすべてそのハッシュに固定し、呼び出しはeth_callと同じようにrevmで実行。証明（Merkle証明）による検証はしていません'
} satisfies Partial<Record<MsgKey, Template>>;
