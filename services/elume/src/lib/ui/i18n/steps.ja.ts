/**
 * コアの進行状況の表示（「Reading the latest block…」など）といくつかの値の日本語。`{}` はコアの値で、
 * `{0}`、`{1}`…の位置にそのまま入ります。日本語ロケールの作者だけがこのファイルを編集します。
 */
import type { StepWords } from './steps.ts';

export const STEPS_JA = {
	lines: {
		'Reading the latest block…': '最新のブロックを読み取っています…',
		'Reading the chain…': 'チェーンを読み取っています…',
		'Reading the code on chain…': 'チェーン上のコードを読み取っています…',
		"Reading the implementation's code…": '実装コントラクトのコードを読み取っています…',
		'Reading balances…': '残高を読み取っています…',
		"Reading the moved tokens' balances before and after…":
			'動いたトークンの前後の残高を読み取っています…',
		'Reading the ERC-7730 registry and rendering with its descriptor…':
			'ERC-7730のレジストリを読み取り、表示定義ファイルで表示しています…',
		"Asking CoW's API for the app data…": 'CoWのAPIにアプリデータを問い合わせています…',
		"Asking CoW's API…": 'CoWのAPIに問い合わせています…',
		'Starting the simulation…': 'シミュレーションを開始しています…',
		'Simulating: round {}, {} state reads so far…':
			'シミュレーション中：ラウンド{0}、これまでに状態を{1}回読み取り…',
		'Reading state: round {}, {} reads so far…': '状態を読み取り中：ラウンド{0}、これまでに{1}回…',
		'Asking {} for verified sources for the implementation…':
			'{0}に実装コントラクトの検証済みソースコードを問い合わせています…',
		'Asking {} for verified sources…': '{0}に検証済みソースコードを問い合わせています…',
		'Checking whether it is a proxy…': 'プロキシかどうかを確認しています…',
		'Looking up the selector on 4byte.sourcify.dev…':
			'4byte.sourcify.devでセレクタを検索しています…',
		'Looking up transaction {} on {}…': '{1}でトランザクション{0}を検索しています…',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'ElumeのRPCリレーが対応する全{1}ネットワークで、トランザクション{0}を検索しています（これまでに{2}件が応答）…',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'{0}のプロフィールを読み取っています（チェーン、ブロックエクスプローラー、プロバイダー）…',
		'Reading…': '読み取っています…',
		"of the chain's native coin (18 decimals)":
			'（このチェーンのネイティブコイン単位、小数点以下18桁）',
		none: 'なし',
		'not set': '未設定'
	},
	compiling: 'コントラクトのソースコードをブラウザでコンパイルしています…',
	nativeUnit: 'このチェーンのネイティブコインで{n}（小数点以下18桁）'
} satisfies StepWords;
