/**
 * 事例ページ（トップページ、/cases、/scan、Lumen Codeのダイアログ）の日本語。キーはen.tsと同じです。
 * インシデントの事実（経緯、被害額、名称）は、インシデントの記録（fixture）の文面だけを訳し、
 * 足しも引きもしません。判定の言葉は使いません。
 */
import { localTime } from '../../../format/time.ts';
import type { CaseWords, ShowcaseMessages } from './en.ts';

const num = (n: number) => new Intl.NumberFormat('ja').format(n);
/** One time convention for the whole page (#lib/format/time.ts): the reader's zone, its UTC offset stated. */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'ja');
const kib = (bytes: number) =>
	bytes < 1024
		? `${bytes}バイト`
		: `${new Intl.NumberFormat('ja', { maximumFractionDigits: 1 }).format(bytes / 1024)} KiB`;

export const showcaseJa: ShowcaseMessages = {
	nav: { cases: '事例' },

	landing: {
		what: 'ウォレットが求める署名を、わかりやすい言葉で読み解く。',
		scan: 'スキャン',
		scanHint: '別の端末の画面に表示されたリクエストを受け取る',
		privacy:
			'ウォレット接続なし・秘密鍵不要。確認するとき、チェーンを読むためにリクエスト内のアドレスを送信します',
		dataLink: 'データの送信先',
		howTitle: '使い方',
		steps: ['ウォレットでコピー', '貼り付けるか、スキャン', '何が起きるかを確認'],
		principle: '事実・シミュレーション・主張・推定を分けて示します。安全かどうかの判定はしません。',
		examplesTitle: '例',
		examples: [
			['send-usdc', 'USDCを送付'],
			['uniswap-swap', 'Uniswapでスワップ'],
			['bybit-2025', 'Bybit（2025年）']
		] as [string, string][],
		allCases: 'すべての事例',
		shelfIncidents: '過去の被害事例',
		shelfEveryday: '日常的な操作'
	},

	cases: {
		metaTitle: '事例｜Elume',
		description:
			'署名をめぐる代表的な被害事例と日常的な操作。元のリクエストとElumeの読み取りを、記録したレポートで並べて示します。',
		title: '事例',
		lede: '実際の署名リクエストと、Elumeがそれを読み取った記録です。作成したものには「例」と表示しています。',
		filters: '表示',
		filter: { everyday: '日常的な操作', incident: '被害事例' },
		open: '開く',
		example: '例（作成したもの）',
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? `（${example}）` : ''}：${line}${when ? `（日付：${when}）` : ''}`,
		back: 'すべての事例'
	},

	case: {
		metaTitle: (title: string) => `${title}｜Elumeの事例`,
		recordingTitle: 'この記録',
		rawTitle: '署名されたリクエスト',
		rawSub:
			'ウォレットに署名が求められた内容そのものです。特定のウォレットがそれをどう表示したかは、ここには記録していません。',
		rawVerbatim: '署名された内容そのまま',
		rawUnfold: 'リクエスト全体を表示',
		rawFold: '折りたたむ',
		rawUnfolded: '構造化データ（展開）',
		rawUnfoldedNote:
			'同じメッセージを、読みやすいようにインデントし直しただけです。params[1]を解析して出力し直しています。',
		elumeTitle: 'Elumeの表示',
		elumeSub:
			'すぐに開けるよう記録したものです。「同じブロックで再実行」を押すと、チェーンをその場で読み取りながら、もう一度実行します。',
		mode: '表示',
		simple: 'シンプル',
		pro: '詳細',
		sourcesTitle: '出典と詳細',
		happenedTitle: '何が起きたか',
		usedForTitle: '用途：',
		/** After a bold label that ends in a colon (none after a full-width one). */
		labelGap: '',
		fields: {
			date: '日付',
			who: '事例',
			chain: 'チェーン',
			loss: '被害額',
			noLoss: '被害事例の記録に記載なし',
			sources: '出典',
			tx: 'トランザクション',
			attribution: '被害事例との対応づけ'
		},
		attribution: {
			published: 'このトランザクションを公表した情報源による（チェーン上で確認済み）',
			matched: '日付・トークン・金額の一致による。このトランザクションを公表した情報源はありません',
			weak: '月・トークン・種類・おおよその規模の一致のみによる。このトランザクションを公表した情報源はありません'
		} as Record<string, string>,
		readingShows: 'Elumeの読み取りに表示されている項目：',
		readingMissing: (titles: string[]) =>
			`この記録の読み取りには含まれていない項目：${titles.map((t) => `「${t}」`).join('、')}。`,
		readingNote:
			'これらの項目は、事後に選んだものです。新しい攻撃は別の手口を使うことがあり、ふつうのリクエストでも同じ項目が表示されることがあります。Elumeは内容を説明しますが、判断はしません。',
		devTitle: '開発者向け：このリクエストの再構成方法',
		rebuild: '再構成の検証',
		signerNote: '署名者',
		notKnowable: 'リクエストだけではわからないこと',
		sourceOf: '出典',
		/** The recording's source line, in these words (#lib/ui/showcase/source.ts). */
		source: {
			corpus: (name: string, entry: string | null) =>
				`Elumeのテストコーパス（${name}${entry ? `、エントリ${entry}` : ''}）`,
			examples: (note: string | null) => `Elumeの例${note ? `（${note}）` : ''}`,
			mined: (hash: string, block: number) =>
				`ブロックに取り込まれたトランザクション${hash}（ブロック${num(block)}）を、送信者のウォレットが送ったeth_sendTransactionとして再構成`,
			permit2: (hash: string, block: number) =>
				`Universal Routerのトランザクション${hash}（ブロック${num(block)}）に含まれるPERMIT2_PERMITコマンドを、所有者が署名した構造化データとして再構成（含まれている署名は、ここでは再検証していません）`,
			filled: (hash: string, block: number, file: string) =>
				`${hash}（ブロック${num(block)}）で約定（${file}による）`,
			join: (a: string, b: string) => `${a}／${b}`
		},
		constructed: 'コーパスにある作成例で、チェーン上で見られたリクエストではありません。',
		recorded: (when: string) => `記録日時：${dateTime(when)}`,
		/** "About this recording", in plain words: when, at which block, and that it can run live. */
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`このレポートは${dateTime(when)}に記録しました${block != null ? `。ブロック${num(block)}${tx ? 'でこのトランザクションが実行される直前' : ''}の時点のチェーンの状態にもとづいています` : ''}。「同じブロックで再実行」を押すと、同じリクエストを、同じブロックの上でもう一度確認します。`,
		techTitle: '技術的な詳細',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}。サーバーと同じ方法で実行（ソースコードはここではコンパイルせず、取得元の検証結果を使用）。制限時間${deadline}秒、リクエストは最大${requests}件`,
		stateTx: (block: number, index: number) =>
			`このトランザクションの直前の状態（ブロック${num(block)}の${num(index)}番目）`,
		stateBlock: (block: number, missing: number) =>
			missing
				? `ブロック${num(block)}の開始時点の状態（このトランザクションより前の${num(missing)}件のトランザクションは含みません）`
				: `ブロック${num(block)}の開始時点の状態`,
		stateAfter: (block: number) => `ブロック${num(block)}の後の状態`,
		stateNone: 'チェーンの状態は読み取っていません',
		contractsNow:
			'この読み取りに含まれるコントラクトの詳細（名前、ソースコード、プロキシが実行するコード）は、そのブロック時点ではなく、現在のチェーンから読み取ったものです。',
		notIncidentPosition: '被害当時の状態（ブロック内の位置）ではありません',
		aboutRecording: 'この記録について',
		whyNoTx: (method: string, chain: string) =>
			`Elumeが問い合わせたノードは、${chain}上のこのトランザクションについて${method}にnullを返しました。そのため直前の状態を読み取れず、この事例はブロックの開始時点の状態で記録しています。`,
		whyPartial: (n: number, hosts: string[]) =>
			`このブロックのトレースを依頼したノード${hosts.length ? `（${hosts.join('、')}）` : ''}がトレースを返さなかったため、このブロック内でそれより前にある${num(n)}件のトランザクションは、この状態に反映されていません。`,
		whyOther: '被害当時のブロック内の位置を使えませんでした。コアが示した理由は下記のとおりです。',
		original: 'コアの原文',
		engine: 'エンジン',
		runLive: '同じブロックで再実行',
		runLiveHint:
			'同じリクエストを今もう一度シミュレーションします。この記録は使わず、同じブロック（同じトランザクションの直前）のチェーンの状態をその場で読み取ります。',
		showCode: '別の端末に送る',
		copyRequest: 'リクエストをコピー',
		copied: 'コピーしました',
		notRecorded: 'この事例には、まだ記録したレポートがありません。',
		failed: (why: string) => `記録したレポートを読み込めませんでした：${why}`
	},

	scan: {
		metaTitle: 'リクエストをスキャン｜Elume',
		description:
			'Lumen Codeで別の画面から署名リクエストを受け取り、その中身を確認します。カメラの映像がこのページの外に出ることはありません。',
		title: 'リクエストをスキャン',
		back: '戻る',
		lede: '別の端末に表示されたコードにカメラを向けてください。映像はこのページの中だけで読み取り、アップロードはしません。',
		privacyTitle: 'カメラを起動する前に',
		privacy: [
			'ブラウザがカメラの使用許可を求めます。Elumeがカメラを使うのは、別の画面に表示されたコードを読み取るためだけです。',
			'デコードはすべてこのページの中で行います。映像もリクエストのデータも、どこにも送信しません。',
			'受け取ったテキストは、まずそのまま表示します。操作するまで、中身の確認は始まりません。'
		],
		start: 'カメラを起動',
		fromFile: '動画ファイルを使う',
		fromFileHint: 'Lumen Codeの画面収録や、スマートフォンで撮影した動画。',
		stop: '停止',
		again: 'もう一度スキャン',
		starting: 'カメラを起動しています…',
		aim: 'コードにカメラを向けてください。コード全体が画面に入るようにします。斜めからではなく正面から、近づけて撮ると読み取りやすくなります。',
		seen: 'コードを検出しました。受信中…',
		notSeen: 'コードを探しています…',
		progress: (got: number, need: number | null) =>
			need ? `${num(got)}／約${num(need)}パケット` : `${num(got)}パケット（サイズを待っています）`,
		percent: (p: number) => `${p}%`,
		restarted: 'ファイルの検証に失敗したため、転送が自動的にやり直されました（まれに起きます）。',
		stats: (frames: number, ms: number) =>
			`${num(frames)}フレームを読み取り・1フレームあたり${ms}ミリ秒`,
		denied:
			'カメラの使用が許可されませんでした。ブラウザのサイト設定で許可するか、録画した動画を使ってください。',
		noCamera: 'カメラが見つかりませんでした。代わりに、録画した動画を使えます。',
		unsupported:
			'このブラウザでは、ここでカメラを起動できません（ページをhttpsまたはlocalhostで開く必要があります）。代わりに、録画した動画を使えます。',
		failedCamera: (why: string) => `カメラを起動できませんでした：${why}`,
		receivedTitle: '受信した内容',
		receivedLede:
			'届いた内容をそのまま表示しています。送ろうとしたリクエストかどうかを確かめてから、中身を確認してください。',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method}・${kib(bytes)}${name ? `・「${name}」として送信` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `チェーン：${chain}` : '', at ? `状態の時点：${at}` : ''].filter(Boolean).join('・'),
		inspect: 'このリクエストを確認する',
		refusedTitle: '署名リクエストではありません',
		problem: {
			empty: '何も受信していません。',
			'too-large': (bytes: number) =>
				`送信側は${kib(bytes)}と通知しました。リクエストの上限は1 MiBのため、受信していません。`,
			'not-text':
				'届いた内容はUTF-8のテキストではないため、JSON-RPCのリクエストとして読み取れません。',
			'not-json': '届いた内容はテキストですが、JSONではありません。',
			'not-request':
				'届いた内容はJSONですが、JSON-RPCのリクエストではありません（"method"がありません）。',
			method: (method: string) =>
				`「${method}」は、Elumeが読み取る署名メソッド（eth_sendTransaction、eth_signTypedData_v4、personal_sign、eth_sendUserOperationなど）ではありません。`,
			params: 'リクエストに、読み取るparamsがありません。'
		},
		helpTitle: 'ここにリクエストを送る方法',
		help: [
			'別の端末でElumeの事例を開き、「別の端末に送る」を選びます。',
			'または、lumencode.link/sendを開いてリクエストのテキストを貼り付け、コードを表示します。',
			'パソコンからスマートフォンへ送る場合も同じです。パソコンにコードを表示し、スマートフォンでこのページを開きます。'
		],
		sendLink: 'lumencode.link/send',
		protocol:
			'Lumen Codeはオープンなプロトコル（MITライセンス）です。このページでは、その参照実装の受信機能を使っています。'
	},

	show: {
		title: 'Lumen Codeで表示',
		lede: 'Lumen Codeは、色付きのセルが動くグリッドで、画面からカメラへデータを渡す仕組みです。別の端末でelume.dev/scanを開き、カメラをここに向けてください。ネットワークもアカウントも使わずに、リクエストが届きます。',
		close: '閉じる',
		paused: '一時停止中',
		pause: '一時停止',
		resume: '再開',
		size: (bytes: number) => `${kib(bytes)}を送信中`,
		reduced:
			'コードは動きます。動くことでデータを運ぶ仕組みです。このダイアログを開いている間だけ動きます。',
		failed: 'このリクエストは大きすぎるため、ここではコードとして表示できません。'
	},

	items: {
		'bybit-2025': {
			title: 'Bybitのコールドウォレット',
			verb: 'Safeトランザクション',
			asset: 'Safe自体',
			line: '別のコントラクトをDELEGATECALLするSafeトランザクション。呼び出されたコードが、Safeの権限で実行されます。',
			usedFor: null,
			happened:
				'署名者たちは、改ざんされたSafe{Wallet}の画面で通常の送付を目にしていましたが、実際に署名したのは、攻撃者のコントラクトをDELEGATECALLするSafeTxでした。そのコントラクトのtransfer()がSafeの実装コントラクトを書き換え、ウォレットの資金は流出しました。',
			loss: '約14億〜15億ドル',
			name: 'Bybitのコールドウォレット',
			cardTitle: 'Safeのコードが差し替えられる · Bybit 2025',
			cardLine:
				'通常の送付に署名しているつもりでしたが、その署名によって、別のコードがマルチシグウォレット全体を乗っ取れるようになりました。'
		},
		'curve-dns-approve-2022': {
			title: 'Curveのフロントエンド乗っ取り',
			verb: '承認',
			asset: 'USDC',
			line: '乗っ取られたプロジェクトのウェブサイトが求めた、USDCの無制限の承認。',
			usedFor: null,
			happened: '攻撃者のコントラクトに対する、USDCの無制限の承認。',
			loss: '約57万ドル',
			name: 'Curveのフロントエンド乗っ取り（無制限の承認）',
			cardTitle: '見知らぬ相手がUSDCを無制限に動かせる · Curve 2022',
			cardLine: '乗っ取られたウェブサイトが、無制限の承認を求めました。'
		},
		'pepe-permit2-batch-2024': {
			title: 'Permit2の一括署名（PEPE、APU）',
			verb: 'Permit署名',
			asset: 'PEPE、APU',
			line: '一度のオフチェーン署名で、二種類のトークンについて、Permit2での無制限の承認を与えるもの（有効期限なし）。',
			usedFor: null,
			happened:
				'金額も有効期限も最大の値にして、資金を抜き取る側のアドレスに与えるPermit2のPermitBatch。このアドレスには、ブロック20957741（被害のトランザクションのブロック）より前にはコードがなく、その後はコントラクトがあります。レポートが読み取るのはこのブロックの親ブロックの状態で、そこでは「コードなし」となり、その状態としては正しい結果です。',
			loss: '約139万ドル',
			name: 'Permit2 PermitBatchを使ったフィッシング（PEPE、APU）',
			cardTitle: '一度の署名で、二種類のトークンが期限なしに動かせる状態に · PEPE 2024',
			cardLine:
				'一度のオフチェーン署名で、別のアドレスが二種類のトークンを、期限なく全額動かせるようになります。'
		},
		'kevin-rose-seaport-2023': {
			title: 'Kevin RoseのSeaport注文',
			verb: '注文に署名',
			asset: '{n}個のアイテム',
			line: 'ほとんど何も受け取らずに{n}個のアイテムを手放す、Seaportの注文。',
			usedFor: null,
			happened: 'NFT40個とWETHを、合計0.001 ETHで渡すSeaport 1.1の注文。',
			loss: '約110万〜200万ドル相当のNFT',
			name: 'Kevin RoseのSeaport注文',
			cardTitle: '{n}個のアイテムをほぼ無償で手放す · Kevin Rose 2023',
			cardLine: 'マーケットプレイスの注文で、ほとんど何も受け取らずにアイテムを手放します。'
		},
		'bayc-instagram-transfer-2022': {
			title: 'Bored ApeのInstagramを使ったフィッシング',
			verb: '送付',
			asset: 'NFT',
			line: 'プロジェクトのInstagramアカウントに載ったフィッシングリンクの先で署名された、通常のNFTの送付。',
			usedFor: null,
			happened: '被害者たちが、自らNFTを攻撃者に送付しました（safeTransferFrom）。',
			loss: '約280万ドル',
			name: 'Bored ApeのInstagramを使ったフィッシング',
			cardTitle: 'NFTを見知らぬ相手に直接送付 · BAYC 2022',
			cardLine: 'フィッシングリンクの先で署名された、通常の送付。'
		},
		'eip7702-batch-approve-2025': {
			title: 'EIP-7702による一括承認',
			verb: '承認 ×{n}',
			asset: '{n}種類のトークン',
			line: '署名者自身の委任済みアカウントに送るトランザクションで、{n}件の無制限の承認を実行します。',
			usedFor: null,
			happened:
				'被害者自身のEIP-7702委任済みアカウント（MetaMaskのdelegator）に送られたトランザクション1件が、資金を抜き取る側への無制限の承認10件をまとめて実行しました（approveの呼び出し9件とincreaseAllowance 1件で、それぞれ別のトークン）。',
			loss: '約14万6,000ドル',
			name: 'EIP-7702の一括承認を使ったフィッシング',
			cardTitle: '無制限の承認{n}件を一度に · 2025',
			cardLine:
				'署名者自身のアカウントに送るトランザクションで、見知らぬ相手が{n}種類のトークンを動かせるようになります。'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital（Arbitrum）',
			verb: 'Safeトランザクション',
			asset: 'プロトコルのコントラクト',
			line: 'レンディングプールのアドレスプロバイダー（addresses provider）の所有権を移す、Safeトランザクション。',
			usedFor: null,
			happened:
				'マルウェアは署名者に通常のトランザクションを表示していましたが、署名者のハードウェアウォレットが署名したのは、レンディングプールのアドレスプロバイダーの所有権を攻撃者のコントラクトに移すSafeTxでした。そのコントラクトは、その後プールをアップグレードしました。',
			loss: '約5,000万ドル（BNB Chain分を含む）',
			name: 'Radiant Capital（Arbitrum）',
			cardTitle: 'プロトコルの所有権が引き渡される · Radiant 2024',
			cardLine: 'いつものSafeトランザクションとして署名され、コントラクトを新しい所有者に渡します。'
		},
		'venus-update-delegate-2025': {
			title: 'Venusのユーザー（updateDelegate）',
			verb: '委任',
			asset: 'レンディングのポジション',
			line: '別のアドレスが、署名者のレンディングのポジションを操作できるようにする呼び出し。',
			usedFor: null,
			happened:
				'改ざんされたクライアントがredeemをupdateDelegate(attacker, true)にすり替え、攻撃者はそのポジションを担保に借り入れて、資産を抜き取りました。',
			loss: '約1,350万ドル',
			name: 'Venusのユーザー（updateDelegate）',
			cardTitle: '見知らぬ相手がレンディングのポジションを操作できる · Venus 2025',
			cardLine:
				'一度の呼び出しで、別のアドレスがレンディングプロトコル上で代わりに操作できるようになります。'
		},
		'send-usdc': {
			title: 'USDCを送付',
			verb: '送付',
			asset: 'USDC',
			line: '別のアドレスへの、ステーブルコインの送付。',
			usedFor: '支払いや、取引所・別のウォレットへのステーブルコインの移動。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'send-eth': {
			title: 'ETHを送付',
			verb: '送付',
			asset: 'ETH',
			line: 'コントラクトを介さない、通常のETHの送付。',
			usedFor: 'ETHでの支払いや、別のウォレットへのETHの補充。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: 'Uniswap向けにUSDTを承認',
			verb: '承認',
			asset: 'USDT',
			line: 'Uniswapの承認用コントラクトが、このアカウントのUSDTを後から動かせるようにします。',
			usedFor:
				'Uniswapなどのアプリで、あるトークンを初めてスワップする前に、一度だけ承認するとき。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswap-swap': {
			title: 'Uniswapでスワップ',
			verb: 'スワップ',
			asset: 'USDC → USDT',
			line: 'Uniswapでの、二種類のステーブルコインのスワップ。',
			usedFor: 'あるトークンを、市場価格で別のトークンに交換するとき。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'lido-stake': {
			title: 'LidoでETHをステーキング',
			verb: 'ステーキング',
			asset: 'ETH → stETH',
			line: 'ETHをLidoに預け、stETHを受け取ります。',
			usedFor:
				'LidoでETHをステーキングし、その持ち分を表すstETHを受け取るとき。この呼び出しを読み解くElume独自の定義がないため、カードのタイトルはLido DAOが公開しているERC-7730の表示定義ファイルから取り、その旨を示したうえで、シミュレーションを並べて表示します。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'aave-borrow': {
			title: 'AaveでUSDTを借り入れ',
			verb: '借り入れ',
			asset: 'USDT',
			line: 'AaveからUSDTを借り入れ、借入額を記録します。',
			usedFor:
				'Aaveに預け入れた資産を担保に、トークンを借り入れるとき。この呼び出しを読み解くElume独自の定義がないため、カードのタイトルはAave DAOが公開しているERC-7730の表示定義ファイルから取り、その旨を示したうえで、シミュレーションを並べて表示します。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'okx-swap-fails': {
			title: '失敗するスワップ（OKXのルーター）',
			verb: 'スワップ',
			asset: 'トークン',
			line: '受け取れる額が設定した最低受取額を下回るため、呼び出し全体が失敗します。',
			usedFor:
				'スワップ用のコントラクトを通じて、あるトークンを別のトークンに交換するとき。シミュレーションは失敗の理由を示しています。今回の実行で受け取る額が、呼び出しが求める最低額を下回ります。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'utb-swap-fails': {
			title: '失敗するスワップ（UTBのコントラクト）',
			verb: 'スワップ',
			asset: 'トークン',
			line: 'トークンに対する呼び出しの一つが失敗するため、呼び出し全体が失敗します。',
			usedFor:
				'スワップ用のコントラクトを通じて、あるトークンを別のトークンに交換するとき。今回の実行はトークンの送付の時点で失敗し、カードにはそのエラーをそのまま引用しています。その送付が失敗する理由は、Elumeでは判定していません。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'permit2-signature': {
			title: 'Uniswap向けの署名による承認',
			verb: 'Permit署名',
			asset: 'トークン',
			line: 'スワップの前にUniswapが求める、オフチェーンの署名。',
			usedFor:
				'承認のためのトランザクションを別に送らずに、このスワップでUniswapがトークンを使えるようにするとき。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswapx-order': {
			title: 'UniswapXの注文',
			verb: '注文に署名',
			asset: 'USDT → WETH',
			line: '署名した注文を、ほかの誰かが代わりに約定します。',
			usedFor: 'ガス代を自分で払わずにスワップするとき。複数の相手が競って注文に応じます。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Safeでの一括支払い',
			verb: 'Safeトランザクション',
			asset: 'ETH',
			line: '共有のSafeアカウントからの一括支払いに対する、所有者一人の署名。',
			usedFor: 'チームやDAOのように、共有のアカウントから複数の相手へ一度に支払うとき。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: 'イーサリアムアカウントでサインイン（SIWE）',
			verb: 'サインイン',
			asset: 'ウェブサイト',
			line: 'ログイン用のメッセージ。トランザクションもトークンも伴いません。',
			usedFor: 'パスワードの代わりに、ウォレットでウェブサイトにログインするとき。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-revoke': {
			title: 'トークンの承認を取り消す',
			verb: '取り消し',
			asset: 'LBTC',
			line: 'Safeが、あるアプリに与えていたトークンの承認額をゼロに戻します。',
			usedFor: '使わなくなったアプリから、トークンを動かす権限を取り消すとき。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		userop: {
			title: 'スマートアカウントでの支払い',
			verb: '送付',
			asset: 'USDC',
			line: 'スマートウォレットからの、USDCでの支払い。',
			usedFor:
				'パスキーで操作するスマートウォレットや、ガス代を肩代わりしてもらえるスマートウォレットから送るとき。トランザクションの代わりに、この形式の操作を送ります。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	} satisfies Record<string, CaseWords> as Record<string, CaseWords>
};
