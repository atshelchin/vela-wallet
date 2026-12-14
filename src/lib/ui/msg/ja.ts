/**
 * コアの各メッセージidの日本語（core round 24）。コアのテンプレートと同じ意味（何を読み取ったか、何を
 * 確認していないか、誰の主張か、何が判定できないか）を、強めも弱めもせずに書きます。スロットは同じ
 * （`msg.spec.ts` が照合）。引用は表示側が「」で囲むため、テンプレートでは括弧を付けません。
 *
 * 値には助詞だけを付け、値の種類を言う必要があるときは前に名詞を置きます（「チェーンID {id}」
 * 「ブロック{block}」「トークン{token}」）。入れ子の句（Rpc*、Covers*、Network*）は名詞句です。
 */
import type { Templates } from './types.ts';
import { JA_CONTRACTS } from './cat/contracts.ja.ts';
import { JA_SIMULATION } from './cat/simulation.ja.ts';
import { JA_REPORT } from './cat/report.ja.ts';
import { JA_BASIS } from './cat/basis.ja.ts';
import { JA_TITLES } from './cat/titles.ja.ts';
import { JA_ROWS } from './cat/rows.ja.ts';
import { JA_SIGNATURE } from './cat/signature.ja.ts';
import { JA_FIELDS } from './cat/fields.ja.ts';

/** 実行が成功とも失敗とも示せないときの結び。 */
const NO_EFFECTS = '成功か失敗かを判定できないため、影響は表示していません。';
/** 再実行の前置き（すでに確定したトランザクション）の後半。 */
const REPEATED =
	'一度成功した呼び出しでも、繰り返すと失敗することがあります（注文がすでに約定している、署名やナンスがすでに使われている、期限やブロックの時刻を過ぎているなど）。';

export const JA = {
	...JA_CONTRACTS,
	...JA_SIMULATION,
	...JA_REPORT,
	...JA_SIGNATURE,
	...JA_ROWS,
	...JA_BASIS,
	...JA_TITLES,
	...JA_FIELDS,
	// --- リクエスト ---
	MethodNotStated: '記載なし：リクエストにJSON-RPCの外側の形式（methodなど）がありません',
	EnvelopeReadAsBatch:
		'なし：{fields}があるため、wallet_sendCalls（呼び出しの一括実行、EIP-5792）のパラメータとして読み取りました',
	UnknownObjectFields:
		'このオブジェクトには"method"がなく、トランザクション（{{"to", "data", "value", …}}）、呼び出しの一括実行（wallet_sendCalls：{{"calls", …}}）、EIP-712の構造化データ（{{"types", "primaryType", "domain", "message"}}）、ERC-4337のユーザーオペレーション（{{"sender", "nonce", "callData", …}}）、Safeが書き出す形式のSafeトランザクションのいずれでもありません。フィールド：{fields}。',
	ChosenChainDiffers:
		'リクエストに記載されたチェーンはチェーンID {request}ですが、選択されたのはチェーンID {chosen}です。ウォレットが実際に送信するのはチェーンID {request}のため、そのチェーンで読み取り、シミュレーションしています。',
	// --- 呼び出しの一括実行（EIP-5792） ---
	BatchNoCalls: '一括実行に呼び出しがありません。「calls」が空です。',
	BatchCallsNotList: '「calls」は呼び出しのリストである必要があります。',
	BatchCallNotObject: '呼び出し{call}が、「to」「data」「value」を持つオブジェクトではありません。',
	BatchCallEmpty:
		'呼び出し{call}には宛先（「to」）もデータ（「data」）もないため、送るものがありません。',
	BatchAtomicNotBool: '「atomicRequired」はtrueかfalseである必要があります。',
	BatchChainsDiffer:
		'呼び出しごとに異なるチェーンが指定されています（チェーンID {first}とチェーンID {second}）。1つのリクエストは1つのチェーンで送信されます。',
	BatchUnknownField:
		'呼び出しの一括実行（wallet_sendCalls）と同じく「calls」がありますが、一括実行にはない「{field}」もあります。',
	BatchPreparedCalls:
		'「calls」と「key」があります。これはERC-7836のwallet_prepareCallsで、後で署名する呼び出しを準備するものです。Elumeはまだこの形式の読み取りに対応していません。',
	BatchAtomic:
		'ウォレットは{n}件の呼び出しをすべてまとめて実行する必要があります。すべて反映されるか、どれも反映されないかのどちらかで、間にほかの処理は入りません。',
	BatchNotAtomic:
		'ウォレットは{n}件の呼び出しを1件ずつ送信できます。ある呼び出しが失敗した場合、それより前の呼び出しはすでに反映されている可能性があります。',
	BatchAtomicityNotStated:
		'呼び出しをまとめて実行する必要があるかどうかは、リクエストに書かれていません。',
	BatchExecutionUndetermined:
		'一括実行をどう処理するか（アカウント自身のコードを通じて1件のトランザクションとして実行するか、複数のトランザクションに分けるか）は、このリクエストではなく、ウォレットとアカウントが決めます。',
	BatchVersionUnknown:
		'{version}：Elumeが把握しているバージョン（1.0、2.0.0）ではありません。フィールドは2.0.0として読み取っています。',
	CapabilityPaymaster:
		'ガス代を第三者が支払う可能性があります。リクエストは、{host}のペイマスター（ERC-7677）を使うようウォレットに求めています。誰がどんな条件で支払うかはウォレットとそのサービスの間で決まるため、この部分はシミュレーションしていません。',
	CapabilityPaymasterNoHost:
		'ガス代を第三者が支払う可能性があります。リクエストは、ペイマスター（ERC-7677）を使うようウォレットに求めています。誰がどんな条件で支払うかはウォレットとそのサービスの間で決まるため、この部分はシミュレーションしていません。',
	CapabilityOptional:
		'リクエストはウォレットの機能{name}を求めていますが、任意とされています。この機能に対応していないウォレットは、この指定を無視できます。',
	CapabilityRequired:
		'リクエストはウォレットの機能{name}を必須としています。この機能に対応していないウォレットは、リクエスト全体を拒否しなければなりません（EIP-5792）。この機能が何をするかは、ここでは再現していません。',
	BatchRunInOrder:
		'呼び出しは順番にシミュレーションしています。各呼び出しには、それより前の呼び出しによる変化が反映されています。',
	BatchRunAccountNoCode:
		'アカウントが送信する{n}件のトランザクションとして、順番に実行しています。各呼び出しの送信者（msg.sender）はこのアカウントです。まとめて実行するには、ウォレットがまずこのアカウントをアップグレード（EIP-7702）する必要があります。そのアップグレードはこのリクエストに含まれておらず、シミュレーションもしていません。',
	BatchRunAccountDelegated:
		'このアカウントは{delegate}に委任しており、委任先のコードがこのアカウントのコードとして実行されます。ここでは、呼び出しをアカウントが直接送信したものとして実行しています。実際にはウォレットはこのコードを通して呼び出しを実行しますが、ここではそのコードを実行していません。そのため、ここに表示されていない確認処理や影響が加わる可能性があります。',
	BatchRunAccountContract:
		'このアカウントはコントラクト（スマートアカウント）です。呼び出しは、アカウント自身がそれぞれ送信したものとして実行しています。実際にはアカウント自身のコードが呼び出しを実行するため、ここに表示されていない確認処理、手数料、影響が加わる可能性があります。',
	BatchRunAccountNotRead:
		'各呼び出しは、アカウント自身が送信したものとして順番に実行しています（msg.senderとtx.originはこのアカウント）。このアカウントが通常のアカウントか、委任されたアカウントか、コントラクトかは読み取っていません。スマートアカウントやEIP-7702を使うウォレットは、ここに表示されていない確認処理や影響を加えうるコードを通じて一括実行を処理します。',
	BatchCapabilitiesNotRun: 'リクエストが求めるウォレットの機能（{names}）は実行していません。',
	RunStoppedInBuiltin: `実行は{address}の中で止まりました。このネットワークでは、このアドレスのコードは組み込み関数の代用で、Elumeはその組み込み関数を実行しません。${NO_EFFECTS}`,
	RunStoppedInNamedBuiltin: `実行は{address}の中で止まりました。このネットワークでは、これは{builtin}で、Elumeが実行しない組み込み関数です。${NO_EFFECTS}`,
	RunStoppedAtReservedAddress: `実行中に{address}が呼び出されました。このアドレスにはコードがなく、イーサリアムのプリコンパイルでもありません。このネットワークでは組み込み関数である可能性がありますが、Elumeはそれを実行しません。${NO_EFFECTS}`,
	RunUsedAbsentOpcode: `実行で{opcode}が使われましたが、このネットワークにはこの命令がありません。Elumeはイーサリアムと同じように実行しました。${NO_EFFECTS}`,
	RunReadUnknownValue: `実行中に{opcode}で値を読み取りましたが、このネットワークでのその値をElumeは把握していません。${NO_EFFECTS}`,
	RunOutcomeInconclusive: '判定できません：成功とも失敗ともいえません',
	RunOutcomeNotRun: '未実行：前の呼び出しが成功しませんでした',
	RunOutcomeSucceeds: '成功',
	RunUsedOpcodeNotModelled: `実行で値を伴う{opcode}が使われました。このネットワークはこれを独自の方法で確認・記録しますが、Elumeはそれを再現していません。${NO_EFFECTS}`,
	RunReadL1BlockHash: `実行でBLOCKHASHを読み取りました。このネットワークでは、ArbOSが保持するイーサリアムのブロックハッシュが返されますが、Elumeはそれを再現していません。${NO_EFFECTS}`,
	RunUsedMissingNativeCoin: `実行中にネイティブコインの送付または残高の読み取りがありますが、このネットワークにはネイティブコインがありません。このネットワークはネイティブコインの送付を拒否し、残高はすべて0として読み取られます。${NO_EFFECTS}`,
	RunPrecompileInputTooLarge: `実行でプリコンパイル{address}に{length}バイトの入力を渡しました。このネットワークがそこで受け付ける量（{max}バイト）を超えているため、Elumeの実行では失敗しなくても、チェーン上では失敗する可能性があります。${NO_EFFECTS}`,
	RunValueRefused: `実行で{address}との間でネイティブUSDCを動かしていますが、このネットワークはこれを拒否します（ゼロアドレス、またはブロックリストにあるアカウント）。${NO_EFFECTS}`,
	RunBelowReserve: `実行では、{address}がMONを使った結果、残高が10 MON未満になります。これはMonadの準備残高のルールによってリバートされる可能性があります。${NO_EFFECTS}`,
	RunGasAboveUnconfirmedCap: `リクエストのガス上限{gas}は、このネットワークで1件のトランザクションに認められる上限としてElumeが想定している{cap}を超えています。この上限はネットワークの資料と照合していないため、ネットワークが拒否するかどうかはわかりません。${NO_EFFECTS}`,
	NetworkRules:
		'このブロック時点での{network}独自のルール（Elumeの一覧による）：{fork}（イーサリアムの{spec}ルールがベース）。Elumeで再現していないもの：{gaps}。',
	NetworkRulesComplete:
		'このブロック時点での{network}独自のルール（Elumeの一覧による）：{fork}（イーサリアムの{spec}ルールがベース）。一覧で違いとして挙げているものは、すべて反映しています。',
	NetworkRulesReplayed:
		'このブロック時点での{network}独自のルール（Elumeの一覧による）：{fork}（イーサリアムの{spec}ルールがベース）。2026年11月にこのネットワークのトランザクションを{n}件抽出して再実行し、ネットワーク自身のトレースと照合したところ、手数料を除き、すべてでステータス、実行ガス、ログ、状態の変化がチェーンと一致しました。Elumeで再現していないもの：{gaps}。',
	NetworkRulesBuiltinsReplayed:
		'このブロック時点での{network}独自のルール（Elumeの一覧による）：{fork}（イーサリアムの{spec}ルールがベース）。このネットワークのネイティブコインの組み込み関数もElumeで実行しています。このネットワークのトランザクション{n}件（2026年11月にブロック単位で抽出）を再実行してチェーンのレシートと照合したところ、いずれもチェーンのステータス、使用ガス、ログが一致し、各ブロック終了時の全アカウントのネイティブ残高も手数料を除いて一致しました。Elumeで再現していないもの：{gaps}。',
	NetworkRulesBuiltinsUnreplayed:
		'このブロック時点での{network}独自のルール（Elumeの一覧による）：{fork}（イーサリアムの{spec}ルールがベース）。このネットワークのネイティブコインの組み込み関数もElumeで実行していますが、そのコードは、このネットワークではなくテストネットのレシートとしか照合していません。Elumeで再現していないもの：{gaps}。',
	NetworkRulesUnknown:
		'イーサリアムの現行ルール（{fork}、{spec}がベース）：ElumeはチェーンID {chain}のルールを把握していないため、違いがある点（ガスコスト、手数料、組み込み関数、ブロックの値の読み取り）では、表示される結果がそのネットワークでの結果と異なる可能性があります。',
	NetworkRulesUnknownAtBlock:
		'イーサリアムの現行ルール（{fork}、{spec}がベース）：Elumeの一覧には、{network}のルールはより後のブロック以降の分しかないため、違いがある点では、表示される結果がそのネットワークで実際に起きた結果と異なる可能性があります。',
	RulesUnconfirmed:
		'{network}自身の資料とは照合していないため、次の点で実行結果がチェーンと異なる可能性があります：{items}。',
	// --- ほかの文に埋め込まれる部品 ---
	InCode: '{ident}',
	// --- ERC-7730による表示 ---
	DescriptorInRegistry: '公式レジストリの{path}',
	DescriptorInRegistryViaImplementation:
		'公式レジストリの{path}（プロキシの実装コントラクトに紐付け。コントラクトの確認を参照）',
	DescriptorNoneFoundNoReason: '見つかりませんでした',
	DescriptorNoneForAddress:
		'見つかりませんでした：チェーンID {chain}、アドレス{address}に対応する表示定義ファイルはレジストリに登録されていません',
	DescriptorNoneUnsupportedDomain:
		'照会していません：表示定義ファイルを照会するのは、ドメインにchainIdとverifyingContractがあるEIP-712メッセージだけです',
	RenderedWithErc20Template:
		'レジストリにはこのコントラクトの表示定義ファイルがありませんが、関数セレクタがERC-20のものなので、引数をERC-20の呼び出しとして表示しています。セレクタは4バイトしかなく、それだけでは、このコントラクトが標準的なトークンとして動作するかどうかは確認できません。',
	TemplateSaysWithFields:
		'「{intent}」（内容は下の各項目のとおり）。これは、セレクタが示すERC-20の関数として引数をデコードしたものです。この呼び出しが実際に何をするかは、コントラクトのコードで決まります。',
	TemplateSays:
		'「{intent}」：セレクタが示すERC-20の関数として引数をデコードしたものです。この呼び出しが実際に何をするかは、コントラクトのコードで決まります。',
	DescriptorSaysWithFieldsAttested:
		'「{intent}」（内容は下の各項目のとおり）。これは表示定義ファイルの作成者による説明を、リクエストの引数に当てはめたものです。コントラクトのコードから導いたものではありませんが、信頼済みの監査者が、この表示定義ファイルを証明しています。',
	DescriptorSaysAttested:
		'「{intent}」。これは表示定義ファイルの作成者による説明を、リクエストの引数に当てはめたものです。コントラクトのコードから導いたものではありませんが、信頼済みの監査者が、この表示定義ファイルを証明しています。',
	DescriptorSaysWithFields:
		'「{intent}」（内容は下の各項目のとおり）。これは表示定義ファイルの作成者による説明を、リクエストの引数に当てはめたものです。コントラクトのコードから導いたものではなく、信頼済みの監査者による証明も見つかりませんでした。',
	DescriptorSays:
		'「{intent}」。これは表示定義ファイルの作成者による説明を、リクエストの引数に当てはめたものです。コントラクトのコードから導いたものではなく、信頼済みの監査者による証明も見つかりませんでした。',
	NamesShownForAddresses:
		'トークンの名前とシンボルはトークン自身のコントラクトから、ENS名は逆引きレコードから取得し、正引きで一致を確認したものです。コントラクトはどんな名前でも名乗れます。各名前の横にはアドレスを表示しています。',
	DescriptorAttested:
		'{auditor}がこの表示定義ファイルを証明しています（UID {uid}）：署名から復元されるのはこの監査者で、署名はここに表示している表示定義ファイルのハッシュを対象とし、EASで失効していません',
	NoTrustedAuditors:
		'設定に監査者が登録されていないため、この表示定義ファイルを誰かが裏付けているかどうかは確認していません。この表示は参考としてご覧ください。証明を確認するには、監査者のアドレスを追加してください。',
	DescriptorKeyDiffers:
		'表示定義ファイルの形式キーは{key}ですが、検証済みABIの関数は{abi}です。同じセレクタで型が異なるため、表示定義ファイルはこのバイト列を実際とは別のものとして表示しています。',
	RenderingMisreads:
		'{path}：表示定義ファイルの表示エンジンは{shown}と読み取りましたが、厳密にデコードすると{strict}です。',
	UnshownArgumentsInMessage:
		'{paths}（{n}件）はメッセージに含まれていますが、表示定義ファイルでは表示も、非表示の指定もされていません。',
	UnshownArgumentsInCall:
		'{paths}（{n}件）は呼び出しに含まれていますが、表示定義ファイルでは表示も、非表示の指定もされていません。これらはすべて、コントラクトの確認のデコード済み引数に表示されています。',
	CoverageButTrailing:
		'{whole}の引数はすべて、表示定義ファイルで表示されるか非表示に指定されています。ただし、その後に続く{bytes}バイトはどの表示にも出てきません',
	TrailingBytesNoRendering:
		'表示で読み取る引数の後に、コールデータが{bytes}バイト続いています。このアドレスのコードはそれを読み取れますが、その中身はここではどこにも表示されていません。',
	CoverageComplete: '{whole}の引数はすべて、表示定義ファイルで表示されるか非表示に指定されています',
	HiddenOnPurpose:
		'{paths}：表示定義ファイルの作成者が、表示する必要がないと判断して、常に非表示に指定しています。',
	// --- カード：コード、ソースコード、名前、プロフィール ---
	CardHasCode: '{address}：コードあり',
	CardNoCode: '{address}：コードなし',
	HasCode: 'コードあり',
	NoCode: 'コードなし',
	SourcesReproduced: 'ソースコードからチェーン上のコードをElumeで再現済み',
	ChannelServesSources: '{channel}が検証済みソースコードを提供',
	NoVerifiedSources: '検証済みソースコードは見つかりませんでした',
	SourcesNotCheckedNoCode: 'ソースコードは未確認：このアドレスにはコードがありません',
	SourcesNotCheckedUnreadable: 'ソースコードは未確認：コードを読み取れませんでした',
	SourcesNotCheckedDelegated:
		'ソースコードは未確認：{delegate}に委任しているアカウントです（コードは委任指定子0xef0100…）。委任先のソースコードは委任先のカードにあります',
	Name: '{name}',
	ProfileNotAskedNoExplorer:
		'照会していません：このチェーンのブロックエクスプローラーをElumeは把握していません',
	ProfileAskedNoAnswerYet: '照会済み（{url}）、まだ応答がありません',
	ProfileAnswered: '応答あり（{url}）',
	ProfileAskedNoUsableAnswer: '照会済み（{url}）、使える応答がありません',
	ProfileAskedHttp: '照会済み（{url}）、使える応答がありません：HTTP {status}',
	// --- リスト ---
	OnBlockList:
		'このアドレスは、{publisher}が公開しているブロックリスト{title}に載っています（記載内容：{entry}）',
	TokenListNamesTokenWithDecimals:
		'{publisher}のリスト{title}では、このアドレスをトークン{token}（小数点以下{decimals}桁）としています',
	TokenListNamesTokenWithDecimalsS:
		'{publisher}のリスト{title}では、このアドレスをトークン{token}（小数点以下{decimals}桁）としています',
	TokenListNamesToken: '{publisher}のリスト{title}では、このアドレスをトークン{token}としています',
	TokenListNamesTokenS: '{publisher}のリスト{title}では、このアドレスをトークン{token}としています',
	AllowListNames: '{publisher}のリスト{title}では、このアドレスを{entry}としています',
	AllowListNamesS: '{publisher}のリスト{title}では、このアドレスを{entry}としています',
	OnNoList: 'どのリストにも載っていません',
	ListNotLoaded: '未確認：{title}を読み込めませんでした（{why}）',
	ListNotFetchedYet: 'まだ取得していません',
	ListNotFetchedForChain: 'チェーンID {chain}については取得していません',
	ListTooManyEntries: '{n}件を超える項目',
	ListFileHttp: '{file}：HTTP {status}',
	ListFileTooLarge: '{file}：サイズの上限を超えています',
	ListFileNotJson: '{file}：JSONではありません',
	ListFileFailed: '{file}：{reason}',
	// --- ダイジェスト ---
	DigestOf: '{digest}（{covers}）',
	CoversCalldataTo: 'コールデータ（宛先{to}）、{bytes}バイト',
	CoversCalldataCreation: 'コールデータ（コントラクトの作成）、{bytes}バイト',
	CoversCallTo: '呼び出し{n}（宛先{to}）、{bytes}バイト',
	CoversCallCreation: '呼び出し{n}（コントラクトの作成）、{bytes}バイト',
	CoversTypedData: '構造化データ',
	CoversMessage: 'メッセージ、{bytes}バイト',
	// --- 時刻 ---
	TimeAt: '{time}（{unix}）',
	TimeLargestDate:
		'{time}（{unix}。uint{bits}の最大値ですが、これは日時であり、「期限なし」ではありません）',
	TimeNeverLargest: '期限なし（uint{bits}の最大値）',
	TimeNeverInPractice: '{time}（{unix}）：事実上、期限なし',
	TimeBeyond9999: '{n}（9999年より先）：事実上、期限なし',
	// --- セレクタから読み取った、呼び出しが与える権限 ---
	RawUnitsUnlimitedInEffect: '{n}（最小単位で2^128以上のため、実質的に無制限）',
	RawUnits: '{n}（最小単位）',
	ExpiresEndOfBlock: '承認を設定したブロックの終了時点（expiration 0）',
	Permit2At: 'Permit2（{address}）',
	NotPermit2At: '{address}（Permit2の関数を持っていますが、Permit2の標準アドレスではありません）',
	DelegateScopeComet:
		'Compound III（Comet。allowはCometExt拡張にあります）では、マネージャーはアカウントのベース資産と担保を引き出し・送付でき、アカウントを担保に借り入れもできます（CometのhasPermission）。',
	DelegateScopeMorpho:
		'Morpho Blueでは、認可されたアドレスはアカウントに代わって引き出し、借り入れ、担保の引き出しができます（Morphoの_isSenderAuthorized）。',
	DelegateScopeAave:
		'Aave V3では、委任を受けた側は委任した側の信用で、署名された額まで借り入れができます（信用委任）。債務は委任した側のものになります。',
	DelegateScopeUnknown:
		'委任先がそこで何をできるか（借り入れ、償還、ポジションの移動など）は、コード次第です。',
	SetsAllowance:
		'送信者が保有する{contract}のトークンについて、{spender}の承認額を{amount}に設定します。{spender}はこれ以降、承認額を使い切るか取り消されるまで、いつでもそのトークンを送付できます。',
	RaisesAllowance:
		'送信者が保有する{contract}のトークンについて、{spender}の承認額を{amount}増やします。{spender}はこれ以降、承認額を使い切るか取り消されるまで、いつでもそのトークンを送付できます。',
	ApprovesCollection:
		'送信者が{contract}で保有するトークンを、現在の分も今後の分もすべて{operator}が送付できるようにします。取り消されるまで有効です。',
	MakesOwner:
		'{owner}を{contract}の所有者にします。所有者がそこで何をできるか（アップグレード、パラメータの設定、保有資産の移動など）は、コード次第です。',
	PointsAtNewCode:
		'{contract}が新しいコード{code}を指すようにします。これ以降、{contract}の動作はそのコードで決まります。',
	MakesAdmin:
		'{admin}を{contract}の管理者にします。管理者はこのコントラクトをアップグレードできます。',
	CreditDelegation:
		'{delegatee}が、送信者の信用で、この債務トークンの資産を最大{amount}借り入れられるようにします（Aave V3の信用委任。AaveのDebtTokenBaseの定義どおり、{contract}のapproveDelegation）。債務は送信者のものとなり、借り入れた資産は{delegatee}に渡ります。',
	SubmitsDelegateSignature:
		'{owner}の署名を提出し、{who}が{contract}でそのアカウントに代わって操作できるようにします（{function}）：{scope}',
	GrantsDelegate:
		'{who}が{contract}で送信者に代わって操作できるようにします（{function}）：{scope}',
	GrantsRole:
		'{who}に{contract}のロール{role}を付与します。このロールで何ができるかは、コード次第です。',
	SendsRawUnits: '{contract}のトークン{n}（最小単位）を{recipient}に送付します。',
	SetsAllowanceByPermit:
		'{owner}のPermit署名（{usable}）を使い、{senders|true:送信者|false:{owner}（送信者ではありません）}が保有する{contract}のトークンについて、{spender}の承認額を{amount}に設定します。{spender}はこれ以降、承認額を使い切るか取り消されるまで、いつでもそのトークンを送付できます。',
	SetsAllowanceByDaiPermit:
		'{owner}のPermit署名（{usable}。DAI方式（allowed=true）のPermitで、承認額は無制限）を使い、{senders|true:送信者|false:{owner}（送信者ではありません）}が保有する{contract}のトークンについて、{spender}の承認額を{amount}に設定します。{spender}はこれ以降、承認額を使い切るか取り消されるまで、いつでもそのトークンを送付できます。',
	UsableAnyTimeDai: 'いつでも使用可能：DAIの有効期限0は期限切れになりません',
	UsableUntil: '{time}まで使用可能',
	SelfPermit:
		'{contract}に、送信者のPermit署名（selfPermit）をトークン{token}へ提出させます。その結果、送信者のそのトークンについて{contract}の承認額が{amount}になり、使い切るか取り消されるまで有効です。',
	SelfPermitIfNecessary:
		'{contract}に、送信者のPermit署名（selfPermit）をトークン{token}へ提出させます。その結果、送信者のそのトークンについて{contract}の承認額が{amount}になり、使い切るか取り消されるまで有効です（IfNecessary：現在の承認額がその額を下回っている場合だけ提出します。そうでない場合は何も提出せず、承認額は変わりません）。',
	Permit2Approves:
		'{spender}が、{permit2}を通じて、送信者が保有する{token}のトークンを最大{amount}動かせるようにします。{until|TimeNeverLargest:有効期限：{until}。|other:{until}まで有効です。}Permit2がトークンを動かせるのは、送信者がそのトークンでPermit2を承認している場合だけです。',
	Permit2SubmitsPermit:
		'{owner}のPermit署名（{deadline|TimeNeverLargest:有効期限：{deadline}|other:{deadline}まで使用可能}）を{permit2}に提出します。これにより、{spender}は{senders|true:送信者|false:{owner}（送信者ではありません）}が保有するトークンのうち、{allowances}を動かせるようになります。Permit2がトークンを動かせるのは、所有者がそのトークンでPermit2を承認している場合だけです。',
	UpToAtUntil:
		'最大{amount}（トークン{token}、{until|TimeNeverLargest:有効期限：{until}|other:{until}まで}）',
	Permit2MovesUnderAllowances:
		'{permit2}に、呼び出し元のためにPermit2が保持している承認額の範囲内で、{moves}を送付させます。',
	Permit2MovesBySignature: '{permit2}に、所有者の署名を使って{moves}を送付させます。',
	MovesFromSender: 'トークン{token}の{amount}を送信者から{to}へ',
	MovesFrom: 'トークン{token}の{amount}を{from}から{to}へ',
	MovesAt: '{contract}で、{what}を{from}から{to}へ移します。',
	AmountOfTokenId: 'トークンID {id}を{n}個',
	TokenId: 'トークンID {id}',
	RawUnitsOrTokenId: '{id}（最小単位。またはトークンID {id}）',
	BySelector:
		'{what}関数は4バイトのセレクタから{signature}と判断しています。ほかの関数が同じセレクタを持つ可能性があり、実際の動作はコントラクトのコードで決まります。',
	InCallsBySelector:
		'{path}内：{what}関数は4バイトのセレクタから{signature}と判断しています。ほかの関数が同じセレクタを持つ可能性があり、実際の動作はコントラクトのコードで決まります。',
	InnerCall: '内部呼び出し{n}（{signature}）',
	// --- リクエストの形 ---
	AddressIfIncluded: '{address}（トランザクションが取り込まれた場合）',
	CreateAddressNoSender: '不明：リクエストに送信者の記載がありません',
	CreateAddressNoNonce:
		'不明：ナンスによって決まり、ナンスはリクエストではなくウォレットが決めます',
	PlainTransferByShape:
		'コールデータがないため、関数は指定されていません。宛先がコントラクトの場合は、そのreceiveまたはfallbackのコードが実行されます。この点は確認していません。',
	CallsFunctionOn:
		'{to}の関数{selector}を呼び出します。下のコントラクトの確認では、可能な範囲で関数を特定し、引数をデコードしています。表示定義ファイルがある場合は、ERC-7730の項目でその説明を示しています。',
	CallsFunctionOnRecipient:
		'宛先の関数{selector}を呼び出します。下のコントラクトの確認では、可能な範囲で関数を特定し、引数をデコードしています。表示定義ファイルがある場合は、ERC-7730の項目でその説明を示しています。',
	CallWithoutSelector:
		'コールデータが4バイト未満のため、関数は指定されていません。このデータは宛先のfallbackのコードが受け取ります。',
	DeploymentInitCode:
		'宛先がないため、コールデータは新しいコントラクトの初期化コード（init code）として使われます。そのコントラクトが何をするかは調べていません。',
	// --- 概要 ---
	NotReducedToItems:
		'概要の項目にはまとめていません。わかっていることは、下の詳しいレポートに記載しています。',
	ItemsFromRequestData:
		'シミュレーションには表れないため、ここにある項目はリクエストのデータに書かれている内容で、実行して確かめた結果ではありません。',
	BackNotSplitPerItem:
		'この注文では、注文者に支払われる1つの項目に対して、{given}件の項目をまとめて渡します。受け取る分は渡す項目ごとに分かれていないため、ここでは項目ごとではなく、上の注文の欄に記載しています。',
	// --- 署名 ---
	TokenHonoursPermitUnchecked:
		'検証コントラクトがEIP-2612を仕様どおりに実装しているかどうかは確認していません。動作はそのコードで決まります。',
	// --- 実行で使われる承認 ---
	OnlyLosesAssets:
		'観測した状態では、{account}は資産を失うだけです（ガス代を除く）。支払いや贈与でもこうなりますが、署名者が意図していない送付先へ資産を送るリクエストでも同じようになります。資産の行き先をご確認ください。',
	AllowanceLeftNotDetermined:
		'今回の実行で、{owner}は{spender}に{token}の承認を与え、その後{spender}がそのトークンを動かしました。呼び出し後にトークンのallowance()が応答しないため、承認額の残りは判定できません。',
	// --- コントラクトの確認 ---
	SelectorNotInAbi:
		'セレクタ{selector}は上のABIにありません。この呼び出しは、今回の確認で特定できなかったコード（独自のプロキシやfallback関数）に届く可能性があります。',
	NotAContract:
		'読み取ったブロック時点で、RPCはこのアドレスにコードを返しませんでした。現時点でここで実行される関数はなく、コールデータはただのデータです。ただし、後からここにコードがデプロイされる可能性はあります。ほかには何も照会していません。',
	// --- シミュレーションで再現していないこと ---
	SafeExecViaExecTransaction:
		'署名者がSafeのexecTransactionを呼び出す形で実行しているため、チェーン上と同じくSafe自身のコードが呼び出しを行います（msg.senderはSafe。DELEGATECALLは呼び出し先のコードをSafe自身のコンテキストで実行します）。ここでは署名者が実行者の役を代わりに務めています。ここではtx.originとexecTransactionの呼び出し元は署名者であり、実行者を制限するガードは、別の実行者に対しては異なる判断をする可能性があります。ETHは一緒に送っていません。実行者がETHを送る場合は、その分が呼び出し時にSafeが保有する額に加わります。',
	ApprovalsAsApprovedHashes:
		'所有者の確認は、Safeのapproved-hash方式の署名（v = 1）として与えています。実際のトランザクションには所有者自身の署名が含まれます。Safeの確認処理はどちらも同じように扱いますが、署名のバイト列を調べるガードには、ここでは異なるバイト列が見えます。',
	SafeExecDirect:
		'Safeが呼び出し先を直接呼び出す形で実行しています。msg.senderはチェーン上と同じくSafeですが、ここではtx.originも実行者ではなくSafeです。実行していないもの：所有者の署名と必要署名数、ナンスの確認、呼び出し前後のガードの確認、ガス代の払い戻し（gasPrice）。Safe自身のコードも実行しておらず、呼び出しは、Safe 1.3.0と1.4.1の公開ソースコードに基づき、それらと同じ方法で行っています。',
	NewContractNotExamined:
		'このコードについてはサイズのみを表示しています。何をするコードか、公開されたソースコードと一致するかは、ここでは確認していません。',
	UserOpExecutionContext:
		'アカウントは（実際のオペレーションと同じく）EntryPointから呼び出されます（msg.sender）。ただし、ここではtx.originはバンドラーではなくEntryPointで、callGasLimitも適用していません。',
	RunThroughEntryPoint:
		'バンドラーと同じ方法で送信しています：このオペレーション1件だけのhandleOpsを、受益者を兼ねる代役のバンドラーから送るため、EntryPointの検証（署名、ナンス、前払い、ペイマスター）、実行、postOpはチェーン上と同じように実行されます。ここではガス価格を基本手数料なしで計算しているため、支払う手数料は異なります。同じバンドルに含まれるほかのオペレーションは実行していません。',
	RefusedThenRunDirectly:
		'EntryPointはこのオペレーションを拒否しました（「検証」を参照）。このまま送信しても実行されません。ただし、ここで失敗した原因がバンドラーだけが用意するものである場合は別です。表示しているのは、validateUserOp、前払い、ペイマスターを経ずにアカウントの呼び出しを直接実行した結果です。つまり、呼び出しが実行された場合に何をするかであり、このオペレーションを送信した場合の結果ではありません。',
	FailingOperationStillIncluded:
		'アカウントの呼び出しがリバートしても、EntryPointはオペレーションを取り込み、アカウント（またはそのペイマスター）は手数料を支払います。元に戻るのは呼び出しによる変化だけです。',
	// --- ハッシュやリンクで入力されたトランザクション ---
	RpcYours: '設定したRPC（{host}）',
	RpcRelay: 'Elumeのリレー',
	RpcPublic: '公開RPC（{host}）',
	NetworkById: 'チェーンID {id}',
	NetworkByIdListed: 'チェーンID {id}',
	LinkTestnet:
		'{host}は{network}で、Elumeが対応していないテストネットワークです。ほかのネットワークでトランザクションを探すことはしません。',
	LinkUserOperation:
		'{host}のリンク先はERC-4337のユーザーオペレーションです。そのハッシュはトランザクションのものではなく、Elumeはまだユーザーオペレーションの検索に対応していません。それを含んだバンドルについて説明を見るには、そのトランザクションのハッシュを貼り付けてください。',
	LinkSafeTransaction:
		'{host}のリンク先はSafeトランザクションです。そのハッシュはSafe独自のもので、チェーン上のトランザクションではありません。Elumeはまだこれの検索に対応していません。署名用のリクエストか、それを実行したトランザクションのハッシュを貼り付けてください。',
	LinkNetworkNotRun:
		'{host}が示しているのはチェーンID {chain}で、Elumeが対応していないネットワークです。',
	LinkNotATransaction:
		'{host}はElumeが把握しているブロックエクスプローラーですが、このページはトランザクションのページではありません。トランザクション1件へのリンク（…/tx/0x…）か、そのハッシュを貼り付けてください。',
	LinkHostUnknown:
		'リンク先のサイト{host}はElumeが把握しているサイトではないため、ネットワークはリンクから判断していません。',
	LinkNamesNoNetwork: 'リンク（{host}）にネットワークの指定がありません。',
	LinkUnknownNetwork:
		'リンク（{host}）が示すネットワーク{name}は、Elumeがその名前では把握していないため、ネットワークはリンクから判断していません。',
	TxProbing:
		'Elumeのリレーで、対応している全{n}ネットワークからトランザクション{hash}を探しています（これまでに{answered}件が応答）…',
	TxFetching: '{network}でトランザクション{hash}を探しています…',
	TxNotFound:
		'{network}にハッシュ{hash}のトランザクションはありません。{rpc}は該当なしと応答しました。別のネットワークにある、このノードがまだ把握していない、破棄または置き換えられた（mempool内での出来事のため、記録として残すノードはありません）、あるいはそもそもトランザクションのハッシュではない（ユーザーオペレーション、Safeトランザクション、メッセージ、ブロックのハッシュ）といった可能性があります。',
	TxNotFoundMaybeUserOperation:
		'{host}は、トランザクションと同じ形式のページでERC-4337のユーザーオペレーションもハッシュで表示するサイトです。これがその1つかもしれませんが、Elumeはまだユーザーオペレーションの検索に対応していません。',
	TxIsBlockHash: 'これはトランザクションではなく、{network}のブロック{block}のハッシュです。',
	TxNotOnRelay:
		'Elumeのリレーでは、対応している全{n}ネットワーク（{networks}）で、このハッシュのトランザクションは見つかりませんでした。探すネットワークを選んでください。そのネットワークのRPCに問い合わせます。',
	TxRelayIncomplete:
		'Elumeのリレーは、対応している全{n}ネットワークのうち{answered}件について応答し、そのいずれでもこのハッシュのトランザクションは見つかりませんでした。{unanswered}は応答しませんでした。探すネットワークを選んでください。',
	TxOnSeveral:
		'このハッシュのトランザクションは、次の{n}ネットワークにあります：{networks}。同じハッシュが実際に複数のネットワークにあることがあります（チェーンIDなしで署名されて再利用されたトランザクションや、鍵を使わないデプロイなど）。説明を見るネットワークを選んでください。',
	TxLookupFailed: '{network}でトランザクション{hash}を読み取れませんでした：{why}',
	TxNotRequestDeposit:
		'L1からこのチェーンへの入金トランザクションです（タイプ{kind}）。このチェーン上で誰かが署名したものではないため、説明するリクエストはありません。レシートだけを表示しています。',
	TxNotRequestSystem:
		'チェーン自身が作成したトランザクションです（タイプ{kind}）。誰も署名していないため、説明するリクエストはありません。レシートだけを表示しています。',
	TxNotRequestTempo:
		'Tempoのトランザクション（タイプ0x76：独自の手数料ルールを持つ呼び出しの一括実行）で、Elumeはまだこれを再構成できません。レシートだけを表示しています。',
	TxNotRequestUnknown:
		'タイプ{kind}のトランザクションで、Elumeはこれを再構成しません。レシートだけを表示しています。',
	TxNotRebuilt: '{rpc}が返したトランザクションは、リクエストに再構成できません：{why}',
	MinedSucceeded: '成功：ブロック{block}、{count}件中{position}番目のトランザクション、{time}。',
	MinedFailed:
		'失敗（リバート）：ブロック{block}、{count}件中{position}番目のトランザクション、{time}。リバートしたトランザクションで変わるのは、送信者のナンスと残高（手数料の分）だけです。',
	MinedReceiptUnread:
		'ブロック{block}、{count}件中{position}番目のトランザクション、{time}。レシートを読み取れなかったため、成功したかどうかは不明です：{why}',
	MinedPending:
		'{rpc}の応答では、まだブロックに取り込まれていません（最新ブロックは{head}）。今送信した場合として説明しています。',
	MinedFee: '支払った手数料：{fee}（{gas}ガス、ガスあたり{price}）。',
	MinedFeeL1: '支払った手数料：{fee}（{gas}ガス、ガスあたり{price}。ほかにL1データ手数料{l1}）。',
	MinedConfirmations: 'ブロック{head}の時点で、このトランザクションから{n}ブロック経過しています。',
	MinedFrom: '{rpc}の応答によるトランザクションとそのレシート。',
	MinedSenderIsCoinbase:
		'ブロックのヘッダーによると、送信者{sender}はこのブロックの手数料の受取人（coinbase）でもあります。',
	MinedPre155:
		'チェーンIDなしで署名されています（EIP-155より前）。受け付けるネットワークであればどこでも有効です。ここに表示しているのは、このトランザクションが見つかったネットワークです。',
	MinedRebuilt:
		'下のリクエストは、{rpc}が返したトランザクション{hash}から再構成したものです：送信者、宛先、送付額、データ、ガス上限、ナンス、さらにある場合はアクセスリスト、blobのハッシュ、認可。',
	MinedArbitrumGas:
		'再構成したガス上限は、トランザクションの{limit}から、レシートでL1データに使われたとされる{l1}ガスを引いたもの、つまり実行に使えた分です。',
	MinedBundle:
		'このトランザクションは、{n}件のユーザーオペレーションをまとめたバンドル（ERC-4337のhandleOps）です。以下で説明しているのは、バンドラーの呼び出しです。オペレーション1件について説明を見るにはそのオペレーション自体のリクエストが必要で、ハッシュによる検索にはまだ対応していません。',
	MinedFeeNotIncluded: '再実行の残高には手数料を含めていません。支払った手数料はレシートの値です。',
	MinedFeeNotIncludedBlob:
		'再実行の残高にはガス代を含めていませんが（支払った手数料はレシートの値です）、実行で請求されるblob手数料は含めています。',
	MinedLaterNotChecked:
		'このトランザクションによる変化は、取り込まれる直前の状態で再実行して求めたものです。今も有効かどうかは、ここでは確認していません。',
	MomentBeforeApplied:
		'このトランザクションの直前の状態で再実行：ブロック{parent}の後の状態に、ブロック{block}でそれより前にある{n}件のトランザクションを、{rpc}によるブロックのトレースから適用したもの。',
	MomentBeforeFirst:
		'このトランザクションの直前の状態で再実行：ブロック{block}の最初のトランザクションのため、ブロック{parent}の後の状態をそのまま使っています（その前に適用するものはありません）。',
	MomentBeforeNotApplied:
		'このトランザクションの直前ではなく、ブロック{block}の開始時点の状態で再実行：そのブロックでそれより前にある{n}件のトランザクションによる変化は適用していません（理由：{why}）。',
	MomentBeforeUnread: 'このトランザクションの直前の状態を読み取れませんでした：{why}',
	MomentNow: '最新の状態（ブロック{block}）で、同じ呼び出しを今送信した場合として再実行。',
	NowPreface: `このトランザクションはすでにブロックに取り込まれています（ブロック{block}、チェーン上では{status}）。ナンス{nonce}は使用済みのため、このままでは再送信できません。この実行ではナンスを無視し、呼び出しだけを実行しています。${REPEATED}`,
	NowPrefaceNext: `このトランザクションはすでにブロックに取り込まれています（ブロック{block}、チェーン上では{status}）。ナンス{nonce}は使用済み（送信者の次のナンスは{next}）のため、このままでは再送信できません。この実行ではナンスを無視し、呼び出しだけを実行しています。${REPEATED}`,
	NowAuthorizations:
		'このトランザクションの{n}件の認可は、すでに使用済みのナンス向けに署名されています。プロトコルはこうした認可をスキップするため、この実行では元のトランザクションのようには適用していません。',
	MinedOriginal: '元のトランザクションのチェーン上での結果：{status}（レシート）。',
	RerunAgrees: '再実行の結果は{status}で、チェーン上のトランザクションと同じです（レシート）。',
	RerunNotReproduced:
		'チェーン上では{chain}、ここでの再実行では{run}でした。再実行がこのトランザクションを再現できていないため、再実行で生じた変化を、実際に起きたこととしては表示していません。',
	RerunGasSame: 'ガスは{gas}で、レシートの値と同じです。',
	RerunGasDiffers:
		'ガスが異なります：ここでは{run}、チェーン上では{chain}です。ここでの状態やルールがチェーンとまったく同じではないため、再実行は厳密ではありません。',
	RerunGasNotCompared: 'ガスはレシートの値と照合していません（理由：{why}）。',
	ListNoEntriesForChain:
		'読み込み済みだが、チェーンID {chain}の項目がないため、このチェーンでは何も確認していません',
	DelegateScopeVenus:
		'Venusでは、承認された代理人がアカウントのために借り入れでき（債務はアカウントに、資金は代理人に：borrowBehalf）、アカウントが預けた資産を償還して代理人に支払わせることもできます（redeemBehalf、redeemUnderlyingBehalf）。つまり担保を持ち去り、債務をアカウントに残せます（Venusのマーケットのコードはcomptroller.approvedDelegatesを確認します）。',
	GapRpcFailed: '{method}：{why}'
} satisfies Templates;
