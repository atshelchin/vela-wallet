/**
 * コアの決まった答えと文の形の日本語：コア自身の英語をキーに（`{}` はその値）、ページに表示する
 * テンプレートを値にしています（`{v0}`、`{v1}`… は値の順番）。
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_JA = {
	'yes: signed and sent to the network': 'はい：署名してネットワークに送信',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'記載なし：トランザクションオブジェクトだけでは、送信するのか署名だけなのかわかりません',
	succeeds: '成功',
	'reverts: Error("{}")': 'リバート：Error("{v0}")',
	none: 'なし',
	'{} bytes': '{v0}バイト',
	'{}': '{v0}',
	'not set': '未設定',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'いいえ：コードにDELEGATECALLがないため、自身のコードだけを実行します',
	'EIP-1967 proxy: runs the code of {}': 'EIP-1967プロキシ：{v0}のコードを実行します',
	'Safe proxy: runs the code of {}': 'Safeプロキシ：{v0}のコードを実行します',
	'every argument of the call is shown or marked hidden by the descriptor':
		'呼び出しのすべての引数が、表示定義ファイルによって表示されるか、非表示と明示されています',
	'every argument of the message is shown or marked hidden by the descriptor':
		'メッセージのすべての引数が、表示定義ファイルによって表示されるか、非表示と明示されています',
	'has code': 'コードあり',
	'no code': 'コードなし',
	'{}: has code': '{v0}：コードあり',
	'{}: no code': '{v0}：コードなし',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:このアカウントの残高に変化なし：今回のシミュレーションでは、ネイティブコインの残高も、読み取ったトークンの残高（シミュレーションのイベントに現れた各トークン）も変わりません|observer:送信者のアカウントの残高に変化なし：今回のシミュレーションでは、ネイティブコインの残高も、読み取ったトークンの残高（シミュレーションのイベントに現れた各トークン）も変わりません}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'Safeの残高に変化なし：今回のシミュレーションでは、ネイティブコインの残高も、読み取ったトークンの残高（シミュレーションのイベントに現れた各トークン）も変わりません',
	'none: read as a transaction because it has {}':
		'なし：{v0}があるため、トランザクションとして読んでいます',
	'none: read as an EIP-7702 authorization because it has {}':
		'なし：{v0}があるため、EIP-7702の委任の認可として読んでいます',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0}送信者が持つ{v2}のトークンについて、{v1}の承認額を{v3}に設定します。実質的に無制限です（最小単位で{v4}以上）。以後{v1}は、承認額を使い切るか取り消されるまで、いつでもこのトークンを移動できます。この関数を{v5}バイトのセレクタから{v6}と識別していますが、同じセレクタを持つ別の関数もありえます。実際の動作はコントラクトのコードで決まります。',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'Elumeは、コンパイルする代わりに取得元の検証結果を信頼する設定になっています。{v0}による検証（{v1}）とABIは{v0}の主張のまま扱い、ここでは再現していません。',
	'not on any list': 'どのリストにも掲載なし',
	'not checked: {} could not be loaded ({}: no list files here)':
		'確認していません：{v0}を読み込めませんでした（{v1}：リストのファイルがありません）',
	'{} serves verified sources': '{v0}が検証済みソースコードを提供',
	'no verified sources found': '検証済みソースコードは見つかりませんでした',
	'as {} serves it, not reproduced ({} functions)':
		'{v0}が提供したまま、再現していません（関数{v1}個）',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0}バイト（ElumeのRPCサービスが返した値で、証明されていません）',
	"none, as returned by Elume's RPC service (not proven)":
		'なし（ElumeのRPCサービスが返した値で、証明されていません）',
	'Deployer: {} sent the creation transaction': 'デプロイ元：{v0}が作成トランザクションを送信',
	'Age: created {} days ({} blocks) before block {}':
		'経過期間：ブロック{v2}の{v0}日前（{v1}ブロック前）に作成',
	'Code: a contract ({} bytes of code)': 'コード：コントラクト（コード{v0}バイト）',
	'Code: no code at this block: an account':
		'コード：このブロックの時点でコードなし（通常のアカウント）',
	'Nonce: {} transactions sent': 'ナンス：送信済みトランザクション{v0}件',
	'Native balance: {} wei': 'ネイティブコインの残高：{v0} wei',
	'Name: {}': '名前：{v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus：このアドレスについてGoPlusはどのフラグ項目も設定していません',
	'Name not known: Blockscout gives it no name': '名前は不明：Blockscoutに名前の記載がありません',
	'Name not known: Blockscout: HTTP {}': '名前は不明：Blockscout：HTTP {v0}',
	'Name not known: Blockscout: no answer in time':
		'名前は不明：Blockscout：時間内に応答がありませんでした',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'デプロイ元{v0}の名前は不明：Blockscoutに名前の記載がありません',
	"Transactions: {} or more (Blockscout's first page)":
		'トランザクション：{v0}件以上（Blockscoutの最初のページ）',
	'answered ({})': '応答（{v0}）',
	'Token holdings: no ERC-20 tokens': '保有トークン：ERC-20トークンなし',
	'First transaction: {} in block {} ({})': '最初のトランザクション：ブロック{v1}の{v0}（{v2}）'
} satisfies ValueTemplates;
