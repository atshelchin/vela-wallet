/**
 * コアのメッセージ（項目）：状態の時点、関数名の出どころ、未確認の理由、リスト、レポートの範囲などの
 * 短い行の日本語。`JA`（`../ja.ts`）に展開されます。
 */
import type { MsgKey, Template } from '../types.ts';

export const JA_FIELDS = {
	StatePosFirst:
		'ブロック{block}の最初のトランザクション（インデックス0）の直前：ブロック{parent}（{hash}）の後の状態',
	StatePosApplied:
		'ブロック{block}の{nth}番目のトランザクション（インデックス{index}）の直前：ブロック{parent}（{hash}）の後の状態に、このブロックでそれより前の{index}件のトランザクションを適用したもの',
	StatePosNotApplied:
		'ブロック{parent}（{hash}）の後の状態。ブロック{block}でそれより前にある{index}件のトランザクションは適用していません（{nth}番目のトランザクション、インデックス{index}）',
	StatePosRunIn: 'ブロック{parent}（{hash}）の後の状態（ブロック{block}として実行）',
	StatePosAfter: 'ブロック{parent}（{hash}）の後の状態',
	AbiNamesReproduced:
		'関数名と引数名は、{channel}から取得し、Elumeでコンパイルしてチェーン上のコードと一致を確かめたソースコードのABIによるものです。Clear Signingの表示定義ファイルによるものではありません。',
	AbiNamesReproducedVia:
		'関数名と引数名は、{channel}から取得し、Elumeでコンパイルしてチェーン上のコードと一致を確かめたソースコードのABI（実装コントラクト{implementation}のABI）によるものです。Clear Signingの表示定義ファイルによるものではありません。',
	AbiNamesChannel:
		'関数名と引数名は、{channel}が提供するABIを{channel}の主張どおりにそのまま受け取ったもので、ここではコンパイルして確かめていません。Clear Signingの表示定義ファイルによるものではありません。',
	AbiNamesChannelVia:
		'関数名と引数名は、{channel}が提供するABI（実装コントラクト{implementation}のABI）を{channel}の主張どおりにそのまま受け取ったもので、ここではコンパイルして確かめていません。Clear Signingの表示定義ファイルによるものではありません。',
	AbiTypesFromDatabase:
		'関数の型は、セレクタが一致する関数シグネチャのデータベース（4byte）によるものです。引数名はなく、別の関数が同じセレクタを持つこともあります。',
	AbiFromListedCode:
		'関数は、Elumeの一覧にあるコントラクトの公開されたシグネチャによるものです。ここにあるコードは、そのコントラクトとして記録しているコードと一致しています。',
	AbiNotDecodedBecause: 'この呼び出しはデコードしていません（理由：{why}）。',
	NotDecodedCheckRunning: 'コントラクトの確認がまだ終わっていない',
	NotDecodedNoChain: 'コントラクトを調べるチェーンが指定されていない',
	NotCheckedNoChain: '調べるチェーンが指定されていない',
	SourcesNotCheckedBecause: 'ソースコードは未確認：{why}',
	NotCheckedNoCode: 'このアドレスにはコードがない',
	NotCheckedUnreadable: 'コードを読み取れなかった',
	NotCheckedDelegated:
		'{delegate}に委任しているアカウント（コードは委任指定子0xef0100…）。委任先のソースコードは、委任先のカードにあります',
	NoDescriptorNoCode:
		'読み取ったブロック時点で、このアドレスにはコードがありません。ここでは関数が実行されないため、呼び出しを読み解く表示定義ファイルもありません。',
	NoDescriptorNoneRegistered: 'このコントラクトには表示定義ファイルが登録されていません',
	ReportScope:
		'これは分類であり、安全性の確認ではありません。どの種類の署名が求められているか、リクエストにそのまま何が書かれているか、呼び出されるコードのソースコードとABIの出どころ、そのABIでの呼び出しの引数、レジストリに表示定義ファイル（ERC-7730）がある場合はその説明、シミュレーションできる場合は現在の状態で実行したときの変化を示します。シミュレーションが示すのはそのブロック時点の状態であり、リクエストが実際に送られるときのチェーンの状態ではありません。潜在的なリスクの一覧が空でも、リクエストが安全だという意味ではありません。',
	ListLicenceNoneStated: '記載なし',
	ListLicenceNotStated: '記載なし',
	ListNoteFileNoLicence: 'リストのファイルにライセンスの記載がありません',
	ListNoteRepoNoLicence: 'リポジトリにライセンスの記載がありません',
	ListNoteOfacNightly: '米国財務省のリストから毎晩生成',
	ListNoteFrozenSince: 'アドレスのファイルは{month}から更新されていません',
	ListNoteUserAdded: '設定で追加したリスト',
	ListNoneEnabled: '有効になっているリストはありません',
	ListsNoneOfLoaded: '読み込んだリストのどれにも載っていません。未確認：{missing}',
	ListCouldNotLoad: '{title}を読み込めませんでした（{why}）',
	BasisTheChannel: '取得元',
	BasisCanonicalAddress:
		'リクエストから読み取ったドメインの検証コントラクトは、{name}の標準アドレスです（Elumeの一覧による。このチェーン上のこのアドレスにあるコントラクトが{name}であることは、ここでは確認していません）',
	BasisSafeTargetCode:
		'チェーン上で読み取った呼び出し先のコードのハッシュをElumeで計算したところ、Safeが公開しているデプロイ（safe-deployments、いずれもメインネットと照合済み）のものと一致。呼び出しのoperationは署名されたメッセージから読み取り',
	BasisPrecompileTable:
		'ネットワークごとのルールをまとめたElumeの一覧（simulate/chains.rs）：そのネットワークの最新フォークのプリコンパイル。イーサリアムのものは、そのフォークでの実行仕様どおり（0x01–0x0a、EIP-2537のBLS12-381 0x0b–0x11、P256VERIFY 0x100）に、ネットワーク独自の変更を加えたもの。一覧にないネットワークでは、最初の9つだけ',
	GapSourcifyFailed: 'Sourcify：{why}',
	GapBlockscoutFailed: 'Blockscout：{why}',
	CoversAuthorization: 'チェーンID {chain}上で{delegate}に委任する認可（ナンス{nonce}）',
	CoversUserOperation: 'チェーンID {chain}上のEntryPoint {entry_point}向けのユーザーオペレーション',
	DigestGapNoCalldata:
		'この呼び出しにはコールデータがありません（単純な送金）。ERC-8213がCalldata Digestを定義しているのは、空でないコールデータだけです',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'uint{bits}の最大値',
	ArgBytes: '{n}バイト',
	ArgBytesMaybeCall:
		'{n}バイト。先頭が{selector}で、関数セレクタの可能性があります。呼び出しかもしれませんが、ここではデコードしていません',
	ArgBytesReadBelow: '{n}バイト。下で読み解いています',
	SchemaRouterPlan: 'Universal Routerの実行計画：コマンドを順に実行',
	ItemParts: '{parts}',
	ItemCallTo: '{target}への呼び出し',
	ItemDelegatecallTo: '{target}へのdelegatecall',
	ItemStaticcallTo: '{target}へのstaticcall',
	ItemTheContractItself: 'このコントラクト自身',
	ItemValueWei: '送金額{wei} wei',
	ItemNoCalldata: 'コールデータなし：単純な送金',
	ItemCalldataTooShort: 'コールデータ{n}バイト（関数を特定するには短すぎる長さ）',
	ItemCallsSeeSection: '{selector}を呼び出し。「{section} › 呼び出し{n}」の項を参照',
	ItemMayFail: '失敗が許容されている（失敗してもほかの呼び出しはリバートしない）',
	ItemInputDecoded: '入力はこのコマンド自身の形式でデコード',
	ItemSubPlan: '{n}件のコマンドからなるサブプラン（番号は{number}.n）',
	ItemV4Actions: 'V4のアクション：{actions}',
	ItemPositionManagerCall: 'ルーターがポジションマネージャーに渡すコールデータ（関数{selector}）',
	ItemPositionManagerData: 'ルーターがポジションマネージャーに渡すコールデータ',
	ItemNotInterpreted: '未解釈',
	ItemDoesNotDecode: '入力をデコードできません',
	RowWarnAddressName: 'アドレスの名前を解決できませんでした',
	RowWarnToken: 'トークンを特定できませんでした',
	RowWarnChain: 'チェーンの情報を取得できませんでした',
	RowWarnTimestamp: 'タイムスタンプの値を解析できませんでした',
	RowWarnNftCollection: 'NFTコレクションの名前を解決できませんでした',
	RowWarnBlockTimestamp: 'ブロックのタイムスタンプを取得できませんでした',
	UntilAllowanceSpentOrRevoked: '承認額を使い切るか、取り消すまで',
	UntilRevoked: '取り消すまで',
	UntilSpentOrRevoked: '使い切るか、取り消すまで',
	UntilAllowanceDoesNotExpire: '承認そのものには有効期限なし',
	UntilAnyTime: 'いつでも',
	UntilNowAndLater: '今もこの先も',
	UntilRevokedBy:
		'{whose|AccountYours:このアカウントが取り消すまで|AccountTheSenders:送信者が取り消すまで|other:Safeが取り消すまで}',
	ExplorerNotKnown: 'このチェーンのブロックエクスプローラーをElumeは把握していません',
	NotStated: '記載なし',
	ChainSkippedFormat: 'Elumeが解釈する形式ではないか、ダイジェストを計算できませんでした',
	ChainSkippedNoSigner:
		'リクエストに署名者が書かれていません。これらの読み取りは署名者の状態についてのものです',
	ChainSkippedNoChain:
		'リクエストにチェーンが書かれていません。上でチェーンIDを入力して、もう一度確認してください',
	CreateByTheTransaction: 'トランザクション自体によるCREATE（送信者{creator}）',
	CreateBy: '{creator}によるCREATE',
	Create2By: '{creator}によるCREATE2、ソルト{salt}',
	CreationHow: '{scheme}／初期化コード{n}バイト、keccak {hash}',
	CreationHowSends: '{scheme}／初期化コード{n}バイト、keccak {hash}／{wei} weiを送金',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;
