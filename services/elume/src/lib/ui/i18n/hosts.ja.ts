/**
 * 接続先の一覧（#lib/hosts.ts）の日本語：`id`ごとに一対一で対応し、変えるのは言語だけで事実は変えません。
 * 何を、どこへ、いつ送るかは英語と一文ずつ一致させています。英語が唯一の情報源で、`/api/v1/config`は
 * 引き続き英語を返します。項目の過不足は型チェックで検出されます。
 *
 * ホスト名、パス、メソッド名はバッククォートで囲みます（ページではコードとして表示）。`host`は、英語の
 * ホスト欄に説明の言葉（「(this site)」など）があるときだけ書きます。
 */
import { ETHEREUM_DATA_REQUESTS as R, type HostId, type HostWords } from '#lib/hosts.ts';

/** 英語の`CHAIN_READS`に対応：繰り返し出てくる行は同じ文にします。 */
const CHAIN_READS =
	'JSON-RPCによる読み取り：関係するアドレスのコード、ストレージスロット、残高、ナンス、それらのアドレスへの読み取り専用の呼び出し（`eth_call`）、ブロックヘッダー。ハッシュやリンクで入力したトランザクション（またはその直前の状態）については、そのトランザクションのハッシュも送り、トランザクション本体、レシート、そのブロックを読み取ります';

/** 英語の`BLOCK_TRACE`に対応：公開RPCだけに問い合わせ、ElumeのRPCリレーには問い合わせません（トレースを提供しないため）。 */
const BLOCK_TRACE =
	'トランザクションの直前の状態を得るため（ハッシュで入力したトランザクション、または「状態の時点」にトランザクションのハッシュを指定した場合）、ブロックのトレース：ブロックハッシュを指定した`debug_traceBlockByHash`';

const NOTHING_ABOUT_YOU = '利用者やリクエストに関する情報は含みません';
const ONCE_A_DAY = '一覧が1日より古くなったときだけ、多くても1日1回';
const AFTER_INSPECT = 'ブラウザからのみ、「確認する」を押した後に送信';
const FIVE_INSTANCES = '（Blockscout）上記の5つのインスタンス';

export const hostsJa = {
	'site-rpc-relay': {
		host: '（このサイト）`/api/rpc`',
		use: 'ElumeのRPCリレー：チェーンの読み取りと、シミュレーション用のアクセスリストの取得',
		sends: `${CHAIN_READS}。シミュレーションでは、トランザクション全体（送信者、宛先、金額、コールデータ）を\`eth_createAccessList\`の呼び出しで送ります。ネットワークを指定せずにトランザクションハッシュを入力した場合は、リレーが対応する各ネットワークにそのハッシュを送り（\`eth_getTransactionByHash\`）、トランザクションを探します`,
		when: '対応しているチェーンでの確認のたびに（独自のRPCが応答した場合を除く）'
	},
	'alchemy-relay-node': {
		use: 'ElumeのRPCリレーの背後にあるノード（リレーが転送するのは読み取りの呼び出しだけです）',
		sends: `リレーが受け取った内容と同じです。${CHAIN_READS}。加えて、\`eth_createAccessList\`でのトランザクション全体。トレースは一切送りません`,
		when: 'ElumeのRPCリレー、またはサーバーでの確認がチェーンを読み取るとき'
	},
	'own-rpc': {
		host: '（独自のRPC。指定した場合）',
		use: 'チェーンの読み取りとアクセスリストの取得。最初に問い合わせます',
		sends: `${CHAIN_READS}。\`eth_createAccessList\`でのトランザクション全体。${BLOCK_TRACE}`,
		when: 'RPCを指定したとき'
	},
	'ethereum-data-chain': {
		use: 'チェーンのデータ：そのチェーンの公開RPCの一覧と、チェーン名、ネイティブコイン（名前、シンボル、小数点以下の桁数）。ERC-7730の表示定義ファイルには一切使いません',
		sends: `URLに含まれるチェーンID（\`${R.chain}\`）`,
		when: 'エンジンが公開RPCを必要とするとき（ElumeのRPCリレーが使えない場合や、別のチェーンの場合）と、チェーンとそのコインの名前を表示するとき'
	},
	'ethereum-data-logos': {
		use: `ネットワークとトークンのロゴ（\`${R.logos}\`）`,
		sends: `URLに含まれるチェーンID。トークンのロゴの場合はトークンのアドレスも含みます。${AFTER_INSPECT}`,
		when: 'チェーンやトークンが記載されたレポートを表示するとき'
	},
	'ethereum-data-tokens': {
		use: `トークンのデータ：トークンの名前、シンボル、小数点以下の桁数（\`${R.token}\`）`,
		sends: `URLに含まれるチェーンIDとトークンのアドレス。${AFTER_INSPECT}`,
		when: 'レポートにトークンが記載されているとき'
	},
	'ethereum-data-chain-index': {
		use: `ディレクトリに載っているすべてのチェーンの一覧（チェーンID、名前、略称、コインのシンボル）。ネットワークの選択欄で名前からネットワークを探すために使います（\`${R.index}\`）`,
		sends: `${NOTHING_ABOUT_YOU}。一覧ファイル全体を受け取り、ブラウザが1日保存します（サービス側のキャッシュヘッダーに従います）。選択欄に入力した内容はページの中で検索するだけで、一切送信しません`,
		when: 'そのページでネットワーク選択欄の「その他」に初めてカーソルを置いたとき。ブラウザに保存した一覧が1日以内であれば、その一覧を使います'
	},
	'chain-data-public-rpcs': {
		host: '（チェーンのデータに載っている公開RPC）',
		use: 'チェーンの読み取り（予備）',
		sends: `${CHAIN_READS}。${BLOCK_TRACE}（ElumeのRPCリレーはトレースを提供しないため、公開RPCにだけ問い合わせます）。トランザクション全体は一切送りません（公開RPCにはアクセスリストを求めません）`,
		when: '独自のRPCもElumeのRPCリレーも応答しなかったとき、およびブロックのトレースを取得するときだけ。どのRPCが応答したかはレポートに記載します'
	},
	'publicnode-fallback': {
		use: 'エンジンに組み込まれた公開RPC（イーサリアム、OP、BNB Chain、Gnosis、Unichain、Polygon、Soneium、Tempo、Robinhood Chain、Mantle、Arc、Base、Arbitrum、Celo、Avalanche、Sepolia）。最後の予備として使います',
		sends: `${CHAIN_READS}。${BLOCK_TRACE}（ほとんどは拒否されます）。トランザクション全体は一切送りません`,
		when: 'チェーンのデータに載っている公開RPCがどれも応答しなかったときだけ'
	},
	'sourcify-sources': {
		use: 'コントラクトの検証済みソースコード、ABI、プロキシの解決（Sourcifyのサーバー）',
		sends: 'チェーンIDと各コントラクトのアドレス（`GET /server/v2/contract/<chain>/<address>`）',
		when: 'リクエストに関係するコントラクトごとに'
	},
	'blockscout-address': {
		use: 'レポートの概要に記載されたすべてのアドレス（受取人を含む）のプロフィール（どんな相手か、コードがあるか）。そのチェーンのインスタンスに問い合わせます',
		sends: '該当する各アドレス（`GET /api/v2/addresses/<address>`）',
		when: 'イーサリアム、OP Mainnet、Base、Arbitrum One、Sepoliaでの確認のたびに'
	},
	'blockscout-profile': {
		host: `${FIVE_INSTANCES}、および\`explorer.testnet.arc.io\`、\`api-explorer.linea.build\`、\`celo.blockscout.com\`、\`unichain.blockscout.com\`、\`soneium.blockscout.com\`、\`explorer.inkonchain.com\`、\`worldchain-mainnet.explorer.alchemy.com\``,
		use: 'アドレスのプロフィールのその他の情報：トランザクションの最初のページ（古い順。最初のトランザクションと件数）、ERC-20トークンの保有状況（リクエストに記載されたアドレスについて）、デプロイしたアドレス自身とそのトランザクション',
		sends:
			'プロフィールを調べる各アドレス（`GET /api/v2/addresses/<address>`、`…/transactions?sort=block_number&order=asc`、`…/tokens?type=ERC-20`）',
		when: '確認のたびに、レポートの概要に記載されたアドレス最大4件と、呼び出したコントラクトのデプロイ元について。Elumeが把握しているインスタンスがあるチェーンのみ'
	},
	'sourcify-deployment': {
		use: 'プロフィール用の、コントラクトのデプロイ記録（作成トランザクション、ブロック、デプロイ元）',
		sends:
			'チェーンIDとコントラクトのアドレス（`GET /server/v2/contract/<chain>/<address>?fields=deployment`）',
		when: 'プロフィールを調べるアドレスのうち、コードがあるものごとに'
	},
	'goplus-address-security': {
		use: 'GoPlusのアドレスセキュリティAPI。キーなしで応答するクローズドなサービスで、その応答はGoPlusの主張として表示します（初期設定ではオン。リストの設定でオフにできます）',
		sends:
			'プロフィールを調べる各アドレスとチェーンID（`GET /api/v1/address_security/<address>?chain_id=<id>`）。対象は、レポートの概要に記載されたアドレスと、制限付きSeaport注文のゾーン。1回の確認につき最大4件。署名者自身のアカウントは一切送らず、コントラクトのデプロイ元も一切送りません',
		when: '設定がオンのとき、チェーンが指定された確認のたびに'
	},
	'uniswap-token-list': {
		use: 'Uniswap Labs Defaultトークンリスト（Uniswap Token Lists形式）と、追加したトークンリスト（それぞれのホストから取得）',
		sends: `${NOTHING_ABOUT_YOU}。リストファイル全体を受け取り（\`GET /\`）、1日キャッシュします`,
		when: ONCE_A_DAY
	},
	'github-address-lists': {
		use: 'アドレスのリスト：SafeとUniswapのデプロイ一覧（許可リスト）、0xB10CのOFAC制裁対象ファイル、ScamSnifferのアドレスファイル（ブロックリスト）',
		sends: `${NOTHING_ABOUT_YOU}。リストファイル全体を受け取り（\`safe-global/safe-deployments\`、\`Uniswap/contracts\`の\`deployments/json/<chain>.json\`、\`0xB10C/ofac-sanctioned-digital-currency-addresses\`、\`scamsniffer/scam-database\`）、1日キャッシュします。Uniswapのファイル名にはチェーンIDが含まれます`,
		when: ONCE_A_DAY
	},
	'blockscout-sources': {
		host: FIVE_INSTANCES,
		use: 'コントラクトの検証済みソースコード（Sourcifyにない場合）',
		sends: 'コントラクトのアドレス（`GET /api/v2/smart-contracts/<address>`）',
		when: 'これらのチェーンで、Sourcifyにないコントラクトについて'
	},
	'sourcify-4byte': {
		use: '検証済みのABIで説明できないセレクタの関数シグネチャ名（4byteデータベース）',
		sends: '4バイトのセレクタのみ（`GET …/lookup?function=<selector>`）',
		when: '呼び出しのセレクタが検証済みのABIにないとき'
	},
	'github-erc7730-registry': {
		use: 'ERC-7730のクリアサイン用表示定義ファイル（`ethereum/clear-signing-erc7730-registry`）',
		sends:
			'レジストリの2つのインデックスファイルと、インデックスがリクエストのコントラクトまたはEIP-712ドメインについて挙げている表示定義ファイル（ファイル名から、どのプロトコルを確認しているかが取得先にわかります）',
		when: 'コントラクトの呼び出しまたはEIP-712メッセージを確認するたびに'
	},
	'cow-app-data': {
		use: 'CoWの注文のアプリデータ',
		sends: '注文のappDataハッシュのみ（`GET /<network>/api/v1/app_data/<hash>`）',
		when: 'アプリデータが入力されていないCoWの注文について'
	},
	'solc-binaries': {
		use: 'solcコンパイラ。コントラクトの検証済みソースコードを、ブラウザで再コンパイルするために使います',
		sends:
			'コンパイラのバージョン（`GET list.json`、続いてそのビルド）。ソースコードは一切送りません',
		when: 'ブラウザでソースコードをコンパイルするとき（サーバーでは一切行いません）'
	},
	'explain-sources': {
		host: `\`sourcify.dev\`、${FIVE_INSTANCES}`,
		use: '説明用：呼び出されたコントラクトのソースファイル一式。レポートがソースコードを取得したサービスから取得し、呼び出された関数が何をするかを読み取ります（検証を通った読み取り結果は、関数のバージョンごとに1つ保存します）',
		sends:
			'チェーンIDと、呼び出されたコントラクトのアドレス（`GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation`、または`/api/v2/smart-contracts/<address>`）。Elumeのサーバーから送信し、リクエストは一切送りません',
		when: '説明を求めたときだけ。その関数のバージョンを初めて読み取るとき'
	},
	'openrouter-explain': {
		use: 'AIによる説明（説明を書くモデルと、それを検証するモデル）',
		sends:
			'レポートの根拠の項目（事実と検出結果をテキストにしたもの。そこに記載されたアドレスと金額を含みます）と、説明の言語',
		when: '説明を求めたときだけ'
	},
	'sub3-account': {
		use: 'サインイン、プラン、支払い',
		sends:
			'ウォレットのアドレス、署名済みのサインイン用メッセージ、利用権限と注文の照会。確認しているリクエストは一切送りません',
		when: 'アカウント、説明、有料APIを使うときだけ'
	},
	'analytics-page-views': {
		use: 'elume.devのページビュー統計（Rybbit。Elumeの運営者が管理）：計測スクリプト、その設定、開いたページごとに1件のページビュー',
		sends:
			'ページのアドレス（`#`以降を除くため、レポートリンクに含まれるリクエストは一切送りません）。クエリパラメータは`?lang=`などElume自身のものとキャンペーンタグだけで、サインインの状態は一切含みません。ページのタイトル、ブラウザが伝えるリファラー（Elumeの別ページから来た場合は空）、言語と画面サイズ、ページ内で算出したボットスコア。ほかのリクエストと同じく、IPアドレスとユーザーエージェント。貼り付けたリクエスト、アドレス、レポートは一切送りません。リクエスト：`GET /api/script.js`、`GET /api/site/tracking-config/<site>`（ページビューだけが有効になっていることを確かめるため、Elumeが先に問い合わせます）、`POST /api/track`。スクリプトはランダムな訪問者IDをこのブラウザに保存しますが（localStorageの`rybbit-visitor-id`）、ページビューと一緒には送りません',
		when: 'elume.devでページを読み込むたびに（何かを貼り付ける前から）。`/embed`やほかのデプロイ先では一切送らず、ブラウザがGlobal Privacy Control（GPC）やDo Not Track（DNT）を送っている場合や、オプトアウトした後も送りません'
	},
	'client-sign-in-rpc': {
		host: '（sub3 が課金するネットワークに Elume 自身のノードがあればそれ、なければ sub3 がそのネットワークに示す RPC。サンドボックスでは `rpc.testnet.arc.io`）',
		use: 'sub3 が課金するネットワークで、アプリがサインインに使う署名を確認する（ERC-1271、未デプロイのアカウントは ERC-6492）',
		sends:
			'何もデプロイしない `eth_call` を 1 回：署名したアドレス、サインインメッセージのハッシュ、署名、ERC-6492 の検証コントラクトのコード。検査するリクエストは送りません',
		when: 'アプリがクライアント認証情報のためにサインインするときだけ（`POST /api/v1/clients`）'
	}
} satisfies Record<HostId, HostWords>;
