/**
 * コアのメッセージ（コントラクト）：RPC、コード、ソースコードの再現、プロキシ、関数シグネチャについての
 * 日本語。`JA`（`../ja.ts`）に展開されます。
 */
import type { MsgKey, Template } from '../types.ts';

export const JA_CONTRACTS = {
	ValueNone: 'なし',
	ValueUnknown: '不明',
	ItemList: '{items}',
	RpcNameUser: '設定したRPC（{host}）',
	RpcNamePrivate: 'Elumeのリレー',
	RpcNamePublic: '公開RPC（{host}）',
	RpcAttemptError: '{rpc}：エラー{code}：{message}',
	RpcAttemptFailed: '{rpc}：{reason}',
	RpcNoneKnownForChain: 'チェーンID {chain}のRPCが登録されていません。RPCを追加してください。',
	LatestBlockReadDropped: '最新ブロックの読み取りが打ち切られました',
	NoRpcAnswered: 'どのRPCからも応答がありません',
	RpcAnswerUnreadable: '{error}',
	PinTxNotInBlock: 'トランザクションがブロックに含まれていません',
	PinTxInGenesis: 'トランザクションはジェネシスブロックにあります',
	PinNoBlock: 'ノードがブロックを返しませんでした',
	RpcSaid: '{rpc}：{what}',
	GetCodeNotString: 'eth_getCodeが文字列を返しませんでした',
	RpcAttempts: '{attempts}',
	HttpStatus: 'HTTP {status}',
	TransportSaid: '{reason}',
	BytecodeRead: '{bytes}バイト（{rpc}が返したもの。証明（Merkle証明）による検証はしていません）',
	BytecodeNone: 'なし（{rpc}が返したもの。証明（Merkle証明）による検証はしていません）',
	DelegationRunsCodeOf:
		'このアカウントは{delegate}のコードを実行します：{bytes}バイト（{rpc}が返したもの。証明（Merkle証明）による検証はしていません）',
	CheckedThroughDelegate:
		'以下のソースコードとABIは委任先のものです。アカウントは後から委任先を変更できます。ここでは現時点の状態を示しています。',
	CodeNotReadByAnyRpc:
		'コードを返したRPCがないため（{attempts}）、ソースコードと照合できませんでした。確認するには、このチェーンのRPCを追加してください。',
	LocalCompileExact:
		'ブラウザ上のsolc {version}でチェーン上のコードを再現しました：メタデータを含めて完全に一致',
	LocalCompilePartial:
		'ブラウザ上のsolc {version}でチェーン上のコードを再現しました：メタデータを除いて一致',
	FilledLibraryAddresses: 'ライブラリのアドレス：{addresses}',
	FilledImmutables: '{n|other:{n}個のimmutable値}',
	FilledMetadataSections:
		'{n}個のメタデータ部分（ほかのコントラクトを埋め込んでいるため、2回目のコンパイルで特定）',
	PartialMatchSourcesMayDiffer:
		'コードは同じですが、ソースコードはデプロイされたものと、コードに影響しない部分（コメント、名前、ファイル構成）で異なる可能性があります。',
	SourcesDoNotReproduce:
		'{channel}はこのソースコードを検証済みとしていますが、ブラウザ上のsolc {version}でコンパイルすると別のコードになりました（{reason}）。そのABIは主張にすぎません。',
	SourcesDoNotReproduceNoChannel:
		'取得元はこのソースコードを検証済みとしていますが、ブラウザ上のsolc {version}でコンパイルすると別のコードになりました（{reason}）。そのABIは主張にすぎません。',
	SourcesNotCompiled:
		'ここではソースコードをコンパイルできませんでした：{reason}。{channel}のABIは主張にすぎません。',
	SourcesNotCompiledNoChannel:
		'ここではソースコードをコンパイルできませんでした：{reason}。取得元のABIは主張にすぎません。',
	NotCompiledTakenOnWord:
		'{reason}：{channel}による検証（{claim}）とABIは、その主張をそのまま受け取ったもので、ここでは再現していません。',
	AbiFromLocalCompile: 'Elumeでのコンパイル結果から（関数{n}件）',
	AbiAsChannelServes: '{channel}が提供したまま。再現はしていません（関数{n}件）',
	AbiAsTheChannelServes: '取得元が提供したまま。再現はしていません（関数{n}件）',
	CompileUnavailable: 'ブラウザでsolcを実行できませんでした：{reason}',
	CompileSecondFailed:
		'埋め込まれたメタデータを特定するための2回目のコンパイルに失敗しました：{reason}',
	CompileNoSources: 'standard JSON入力にソースコードがありません',
	CompileInputNotObject: 'standard JSON入力がオブジェクトではありません',
	CompileSettingsNotObject: 'standard JSONの設定がオブジェクトではありません',
	CompileOutputNotJson: 'コンパイラの出力がJSONではありません',
	CompileOutputNotObject: 'コンパイラの出力がオブジェクトではありません',
	CompileReportedErrors: 'コンパイラがエラーを報告しました：{errors}',
	CompileOutputNoContracts: 'コンパイラの出力にコントラクトがありません',
	CompileOutputNoContract: 'コンパイラの出力にコントラクト{name}がありません',
	CompileNoDeployedBytecode:
		'出力の{name}にデプロイ済みバイトコード（deployedBytecode）がありません',
	CompileNoBytecodeObject: '{name}にバイトコードのオブジェクトがありません',
	CompileReferenceListUnreadable: '参照リストを読み取れません',
	CompileSourcesNotInput: '取得元のソースコードがコンパイラの入力の形になっていません',
	CompileEditedOtherMetadata: '入力を編集して再コンパイルしても、メタデータ部分が一致しません',
	MismatchLength:
		'再コンパイルしたコードは{compiled}バイト、チェーン上のコードは{on_chain}バイトです',
	MismatchBytes: '再コンパイルしたコードがチェーン上のコードと異なります',
	MismatchBadOutput: 'コンパイラの出力を使えません：{reason}',
	BadOutputLibraryNot20: 'ライブラリの参照が20バイトではありません',
	BadOutputOutsideCode: '参照がコードの範囲外を指しています',
	BadOutputTruncatedPlaceholder: 'ライブラリのプレースホルダーが途中で切れています',
	BadOutputNotHex: 'バイトコードが16進数ではありません',
	GetCodeNotHex: 'eth_getCodeが16進数のバイト列を返しませんでした',
	NotAttemptedTrustChannel: 'コンパイルせずに取得元の検証を信頼するようにElumeが設定されています',
	NotAttemptedNotSolidity: 'Elumeでコンパイルするのは、Solidityのソースコードだけです',
	NotAttemptedNotRelease: 'コンパイラがSolidityのリリース版ではありません',
	NotAttemptedNoCode: 'チェーン上のコードを読み取れなかったため、照合する対象がありません',
	ProxyNoDelegatecall: 'いいえ：コードにDELEGATECALLがないため、自身のコードだけを実行します',
	ProxyUnrecognized:
		'このコードはDELEGATECALLでほかのコードを実行できますが、標準的なプロキシの構成（EIP-1167、EIP-7511、EIP-1967、EIP-1967ビーコン、EIP-1822、ZeppelinOS、EIP-2535、Safe、EIP-897）のどれにも当てはまりませんでした。独自のプロキシや、ライブラリを呼び出すコードがこれに該当します。DELEGATECALLがどこへ向かうかは、ここでは追っていません（シミュレーションで実際に行われた呼び出しは表示されます）。',
	ProxyNotRead: 'プロキシかどうかを読み取れませんでした：{reason}。',
	ProxyRunsCodeOf: '{kind}：{implementation}のコードを実行します',
	ProxyKindBeacon: 'EIP-1967ビーコンプロキシ（ビーコン{beacon}）',
	ProxyDiamondFacet: 'EIP-2535ダイヤモンド：{selector}のファセットは{implementation}です',
	ProxyDiamondFacetThisCall: 'EIP-2535ダイヤモンド：この呼び出しのファセットは{implementation}です',
	ProxyEvidenceEmbedded: 'アドレスがプロキシのコードに埋め込まれています',
	ProxyEvidenceSlot:
		'ストレージスロット{name}（{value}…）（{rpc}が返したもの。証明（Merkle証明）による検証はしていません）',
	ProxyEvidenceBeacon: '{slot}、続いてビーコン{beacon}のimplementation()',
	ProxyEvidenceFacet:
		'ダイヤモンドのfacetAddress({selector})（{rpc}が返したもの。証明（Merkle証明）による検証はしていません）',
	ProxyEvidenceGetter:
		'コントラクト自身の{getter}の応答（{rpc}が返したもの。証明（Merkle証明）による検証はしていません）',
	ProxyBeaconNoImplementation: 'ビーコン{beacon}がimplementation()を返しませんでした',
	ProxyCodeNotRead: 'チェーン上のコードを読み取れませんでした',
	UpgradeableProxyAtBlock:
		'このプロキシは実行するコード（実装コントラクト）のアドレスを保持しているため、プロキシを管理する者はいつでも別のコードに切り替えられます。以下は、読み取ったブロック時点の状態です。',
	UpgradeableProxyNow:
		'このプロキシは実行するコード（実装コントラクト）のアドレスを保持しているため、プロキシを管理する者はいつでも別のコードに切り替えられます。以下は、現時点の状態です。',
	ProxyDetectionAgrees: '一致（{kind}）',
	NoVerifiedSourcesFound:
		'応答した取得元のどれにも、このコードのソースコードがないため、何をするコードかは読み取れません。',
	NoVerifiedSourcesSomeNotAsked:
		'応答した取得元のどれにも、このコードのソースコードがないため、何をするコードかは読み取れません。問い合わせられなかった取得元があります：{channels}。',
	ChannelNoAnswerBecause: '{channel}（{reason}）',
	NoSourceChannelForChain: 'このチェーンに対応する取得元がありません。',
	NoChannelUsableAnswer:
		'使える応答を返した取得元はありませんでした：{channels}。検証済みソースコードがあるかどうかは不明です。',
	ChannelRateLimited: 'レート制限',
	ChannelAnswerUnreadable: '読み取れない応答',
	ChannelInstanceRefused: 'インスタンスがリクエストを拒否しました',
	ChannelNoAnswer: '応答なし',
	CalledFunctionCandidates:
		'4byte.sourcify.devの関数シグネチャのデータベースより：{list}。いずれもハッシュが{selector}になることはElumeで確認しましたが、異なる関数が同じセレクタを持つことがあり、このコントラクトとどれかを結び付ける根拠はありません。',
	SignatureSeenVerified: '{signature}（検証済みのコントラクトで使用例あり）',
	FourByteKnowsNone: 'このセレクタの関数シグネチャは4byte.sourcify.devに登録されていません',
	FourByteNotAsked: '4byte.sourcify.devに問い合わせられませんでした：{reason}',
	FunctionNoVerifiedSources: '検証済みソースコードなし',
	FunctionNoCodeAtAddress: 'このアドレスにはコントラクトのコードがありません',
	ReadAtLatestNotPosition:
		'指定された位置のブロックを読み取れなかったため（{reason}）、このコントラクトのコード、スロット、呼び出しは最新ブロックで読み取りました。シミュレーションを実行する状態とは異なる可能性があります。',
	NoCodeAtListedAddress:
		'Elumeの一覧ではこのアドレスを{name}としていますが、このチェーン上のこのアドレスにはコードがありません。このチェーン上ではそのコントラクトではないため、プロトコル名は付けていません。',
	CodeOnFile: 'ここにあるコードは公開されている{name}のコードです（ハッシュ{hash}が記録と一致）',
	CodeNotTheOneOnFile:
		'Elumeの一覧ではこのアドレスを{name}としていますが、ここにあるコードのハッシュは{expected}ではなく{hash}です。このチェーン上のそのコントラクトとしてElumeが記録しているコードではありません。',
	ImplementationHasNoCode:
		'プロキシは{implementation}を指していますが、そこにはコードがありません。プロキシへの呼び出しは何もしないか、リバートします。',
	StepReadingCode: 'チェーン上のコードを読み取っています…',
	StepAskingChannel: '{channel}に検証済みソースコードを問い合わせています…',
	StepAskingChannelImplementation:
		'{channel}に実装コントラクトの検証済みソースコードを問い合わせています…',
	StepCompiling:
		'{channel}が提供するソースコードで、{contract}をブラウザ上のsolc {version}でコンパイルしています…',
	StepCompilingImplementation:
		'{channel}が提供するソースコードで、実装コントラクト{contract}をブラウザ上のsolc {version}でコンパイルしています…',
	StepResolvingProxy: 'プロキシかどうかを確認しています…',
	StepReadingImplementation: '実装コントラクトのコードを読み取っています…',
	StepLookingUpSignature: '4byte.sourcify.devでセレクタを検索しています…'
} satisfies Partial<Record<MsgKey, Template>>;
