/**
 * 日本語。en.ts とまったく同じキーを持ちます（型 `Messages` が確認します）。
 * コアが出力する記述（タイトル、詳細、根拠の説明）はここでは扱いません。
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import type { Messages, TemplateWords } from './en.ts';
import { dateFor, pluralFor } from './format.ts';

const p = pluralFor('ja');
const d = dateFor('ja');

type Template = (item: GistItem, w: TemplateWords) => TicketLine[];

type Leg = { amount: GistItem['amount']; asset: GistItem['asset'] };
/** 金額と資産（コアの値のまま）。限定語は単語として前に置きます。 */
const value = (leg: Leg, w: TemplateWords, lead: string[] = []): GistPart[] => {
	const a = leg.amount;
	return [
		...lead.map((text) => ({ t: 'word' as const, text })),
		...(a?.at_least && !lead.length ? [{ t: 'word' as const, text: '最低' }] : []),
		...(a?.at_most && !lead.length ? [{ t: 'word' as const, text: '最大' }] : []),
		...(a?.increase ? [{ t: 'word' as const, text: '+' }] : []),
		...(a ? [{ t: 'amount' as const, amount: a, text: w.amount(a) }] : []),
		...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
		...(a?.raw && !a.unlimited ? [{ t: 'note' as const, text: '最小単位' }] : [])
	];
};
const action = (text: string): TicketLine => ({ line: 'action', parts: [{ t: 'verb', text }] });
const valueLine = (leg: Leg, w: TemplateWords, lead: string[] = []): TicketLine[] =>
	leg.amount || leg.asset ? [{ line: 'value', parts: value(leg, w, lead) }] : [];
const partyLine = (p: GistItem['party'], w: TemplateWords): TicketLine[] =>
	p ? [{ line: 'party', parts: [{ t: 'party', party: p, label: w.role(p) }] }] : [];
const untilLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.until
		? [{ line: 'until', parts: [{ t: 'until', until: i.until, text: w.until(i.until) }] }]
		: i.usable_until
			? [
					{
						line: 'until',
						parts: [{ t: 'until', until: i.usable_until, text: w.usable(i.usable_until) }]
					}
				]
			: [];
const accountLine = (i: GistItem, w: TemplateWords, label = w.fromAccount): TicketLine[] =>
	i.account ? [{ line: 'account', parts: [{ t: 'account', address: i.account, label }] }] : [];
const viaLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.via ? [{ line: 'via', parts: [{ t: 'note', text: w.hook(i.via.phase) }] }] : [];
/** `sign`：残高の増減として読む（「− 1 ETH」「+ 207.48 USDC」）。 */
const simple =
	(verb: string, sign?: '−' | '+'): Template =>
	(i, w) => [
		...viaLine(i, w),
		action(verb),
		...valueLine(i, w, sign ? [sign] : []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	];

/** 1つの取引の側をラベルと値の行にする（限定語はラベルが表す）。 */
const rowLine = (label: string, leg: Leg, w: TemplateWords, star = false): TicketLine[] =>
	leg.amount || leg.asset
		? [
				{
					line: 'row',
					label,
					parts: [
						...(leg.amount?.increase ? [{ t: 'word' as const, text: '+' }] : []),
						...(leg.amount
							? [{ t: 'amount' as const, amount: leg.amount, text: w.amount(leg.amount) }]
							: []),
						...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
						...(star ? [{ t: 'note' as const, text: '*' }] : []),
						...(leg.amount?.raw && !leg.amount.unlimited && !star
							? [{ t: 'note' as const, text: '最小単位' }]
							: [])
					]
				}
			]
		: [];

/** スワップの下限・見積もりの行。単位を仮定した場合は `*`。 */
const boundRow = (i: GistItem, bound: GistItem['counter_min'], label: string, w: TemplateWords) =>
	bound
		? rowLine(
				label,
				{
					amount: bound.amount,
					asset: bound.amount.raw && !bound.unit_assumed ? null : (i.counter?.asset ?? null)
				},
				w,
				bound.unit_assumed
			)
		: [];

const templates: Record<GistKind, Template> = {
	Send: simple('送付', '−'),
	Receive: simple('受取', '+'),
	Allow: simple('承認'),
	AllowOnce: simple('1回限りの承認'),
	AllowAll: simple('すべてを承認'),
	Revoke: simple('承認の取り消し'),
	Order: (i, w) => [
		action('注文'),
		...rowLine(i.amount?.at_most ? '渡す額（最大）' : '渡す額', i, w),
		...(i.counter
			? rowLine(
					`${i.counter_for_all ? '受け取る額の合計' : '受け取る額'}${i.counter.amount?.at_least ? '（最低）' : ''}`,
					i.counter,
					w
				)
			: []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	],
	Delegate: simple('アカウントの管理を委任'),
	Control: (i, w) => [
		...viaLine(i, w),
		action('管理権限を渡す'),
		...accountLine(i, w, '対象'),
		...partyLine(i.party, w),
		...untilLine(i, w)
	],
	Execute: simple('実行'),
	Deploy: simple('コントラクトのデプロイ'),
	SignMessage: simple('メッセージに署名'),
	SignIn: (i, w) => simple('サインイン')(signInUntil(i), w),
	Call: simple('呼び出し'),
	NoMovement: simple('資産の移動なし'),
	Hook: simple('呼び出しを実行'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('スワップ'),
		...rowLine('支払う額', i, w),
		...(i.counter ? rowLine('受け取る額', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [
					{
						line: 'caption' as const,
						parts: [{ t: 'note' as const, text: '現在の状態でのシミュレーション結果' }]
					}
				]
			: []),
		...boundRow(i, i.counter_min, '最低受取額', w),
		...boundRow(i, i.counter_quoted, '見積もり', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [
							{
								t: 'note' as const,
								text: i.counter?.asset?.symbol
									? `* 値の単位を${i.counter.asset.symbol}と仮定した場合`
									: '* 値の単位を仮定した場合'
							}
						]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

/** 相手の前に置くラベル。 */
const roles: Record<GistRole, string> = {
	Recipient: '送付先',
	Sender: '送付元',
	Spender: '承認先',
	Operator: 'オペレーター',
	Delegate: '委任先',
	Verifier: '検証コントラクト',
	Target: '対象',
	Site: 'サイト',
	Controller: '管理権限を渡す相手',
	Via: '経由'
};

export const ja: Messages = {
	meta: {
		originalShort: '原文',
		original: '原文（英語）',
		language: '言語',
		offer: 'このページを日本語で読む',
		offerDismiss: '今はしない'
	},
	common: {
		copy: (what: string) => `${what}をコピー`,
		copied: (what: string) => `${what}をコピーしました`,
		copyFailed: 'ブラウザがクリップボードへのアクセスを拒否したため、コピーできませんでした',
		value: '値',
		address: 'アドレス',
		token: 'トークン',
		account: 'アカウント',
		callData: 'コールデータ',
		hookTarget: 'フックの呼び出し先',
		slot: 'スロット',
		code: 'コード',
		link: 'リンク',
		none: 'なし',
		enlargeIcon: 'アイコンを拡大',
		close: '閉じる',
		whole: 'すべて表示',
		less: '折りたたむ',
		escapes: '不可視文字をエスケープ表記で表示しています',
		blankLines: (n: number) => `［空行${n}行を折りたたみ］`,
		blankSpaces: (n: number) => `［空白${n}個を折りたたみ］`,
		foldedAttempts: '問い合わせたノードはどれも完了できませんでした',
		foldedDetail: '技術的な詳細',
		you: '署名者'
	},
	nav: {
		skip: '本文へ移動',
		home: 'Elumeのホーム',
		main: 'メイン',
		inspect: '確認',
		docs: '開発者向け',
		account: 'アカウント',
		accountOf: 'アカウント：',
		theme: (which: 'system' | 'light' | 'dark') =>
			`テーマ：${{ system: 'システム設定', light: 'ライト', dark: 'ダーク' }[which]}。テーマを切り替える`,
		footer: 'フッター',
		principle: '署名する内容を読み解き、それが何をするかを示します。'
	},
	basis: {
		tag: {
			Verified: '検証済み',
			Rpc: 'RPC（未証明）',
			Claim: '主張',
			Simulated: 'シミュレーション',
			Inference: '推定',
			Inconclusive: '判定不能'
		},
		short: {
			Inconclusive: '未確定'
		},
		meaning: {
			Verified:
				'Elumeで計算または確認したものです。リクエスト自体、または確認済みのデータ（ハッシュ、デコード、コンパイルの結果）にもとづきます。',
			Rpc: 'チェーンについてノードが返した応答です。証明されたものではなく、ノードが誤った値や偽の値を返すこともあります。',
			Claim:
				'第三者の主張です（ソースコードの取得元、表示定義ファイルのレジストリ、トークン自身のイベントなど）。Elumeでは検証せず、そのまま受け取っています。',
			Simulated:
				'指定したブロックの状態でリクエストをrevmで実行し、観測した結果です。その条件での結果であり、実際の結果を保証するものではありません。',
			Inference:
				'形式、セレクタ、慣例にもとづくElumeの解釈です。確実ではないため、推定であることを明記しています。',
			Inconclusive:
				'ここでは判定できなかったもので、理由を添えています。「なし」という意味ではありません。'
		}
	},
	kind: {
		Transaction: 'トランザクション',
		'Batch of calls (EIP-5792)': '呼び出しの一括実行',
		'Typed data (EIP-712)': '構造化データ',
		'Message (personal_sign)': 'メッセージ',
		'Raw signature (eth_sign)': '生データへの署名',
		'ERC-4337 user operation': 'ユーザーオペレーション',
		'EIP-7702 authorization': 'EIP-7702の委任の認可'
	} as Record<string, string>,
	chain: (id: string) => `チェーンID ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `×${p.number(n)}`,
		unlimited: '無制限',
		never: '有効期限なし',
		usable: (when: string) => `${when}まで使用可能`,
		until: (when: string) => `${when}まで`,
		native: 'ネイティブコイン',
		fromAccount: '対象アカウント',
		hook: (phase: string): string =>
			phase === 'pre'
				? 'フック経由（取引の前）'
				: phase === 'post'
					? 'フック経由（取引の後）'
					: 'フック経由'
	},
	ticket: {
		notReduced: 'Elumeでは、単純な操作として要約できませんでした',
		editRequest: 'リクエストを編集',
		copyAddress: (address: string) => `アドレス${address}をコピー`
	},
	amount: {
		what: '金額',
		copy: (value: string) => `${value}をコピー`
	},
	identity: {
		KnownProtocol: 'Elumeがこの名前で登録しているアドレス',
		ContractName: '検証済みソースコードにある、コントラクト自身の名前',
		Ens: 'このアドレスに対応するENS名',
		SelfDeclared: '自己申告の名前（誰でも自由に名乗れます）',
		ExplorerName:
			'ブロックエクスプローラーが付けた名前。エクスプローラー側の主張で、Elumeでは確認していません',
		unnamed: '名前なし'
	},
	details: {
		compare: 'ウォレットの表示と照合する',
		compareLede:
			'ウォレットの確認画面には、これとまったく同じ値が表示されるはずです。サイトがElumeとウォレットに別々のリクエストを渡すこともありますが、値が1つでも違えば、それが手がかりになります。',
		compareTechnical:
			'ウォレットが技術的な項目も表示する場合（MetaMaskの詳細表示、RabbyのView Raw、ハードウェアウォレットの画面など）、それらも一致している必要があります：',
		compareKey: {
			network: 'ネットワーク',
			from: '署名者',
			to: '宛先',
			value: '金額',
			calldata: 'コールデータ',
			selector: '関数セレクタ',
			verifying: '検証コントラクト',
			domain: 'ドメイン名',
			primaryType: 'プライマリタイプ',
			separator: 'ドメインセパレーター',
			messageHash: 'メッセージハッシュ',
			digest: '署名ダイジェスト',
			digestPrefixed: 'ダイジェスト（ウォレットがメッセージのプレフィックスを付ける場合）',
			digestRaw: 'ダイジェスト（ウォレットがバイト列をそのまま署名する場合）',
			entryPoint: 'EntryPoint',
			nonce: 'ナンス',
			data: '署名するデータ',
			callTo: '宛先',
			callValue: '金額'
		},
		compareCall: (n: number) => `呼び出し${n}`,
		compareUpgrade:
			'ウォレットが「アカウントをスマートアカウントに切り替える」と表示する場合、それはこの一括実行を行うための仕組みです。アカウント自体への別の変更で、このリクエストには含まれません。',
		notSet: '未設定'
	},
	report: {
		stale:
			'この結果を作成した後に、リクエストまたは設定が変わりました。更新するには、もう一度確認してください。',
		classification: '分類',
		classificationPrefix: '分類：',
		copyLink: 'リンクをコピー',
		linkCopied: 'リンクをコピーしました',
		atBlock: (n: string) => `過去のブロック${p.number(Number(n))}の時点でシミュレーション`,
		atTx: (hash: string) =>
			`トランザクション${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash}の直前の状態でシミュレーション`,
		atClear: '過去のブロックの指定を解除し、最新の状態で再実行',
		sections: 'レポートの構成',
		part: {
			signing: '署名する内容',
			sent: '送信された内容',
			now: 'すぐに起きること',
			later: 'その後、ほかの人ができるようになること',
			unknown: 'まだわからないこと',
			evidence: '根拠'
		},
		nextShare: (n: number) => `次の${p.number(n)}件：`,
		stillChecking: (sections: string[]) =>
			`確認中：${sections.join('・')}。回答が届きしだい、各セクションに表示されます。`,
		factsFromRequest: 'リクエストから読み取った事実',
		whatIsSigned: '署名する内容',
		notComputed: '算出していません（理由は下記）。',
		descriptorSays: 'ERC-7730の表示定義ファイルの内容',
		noRendering: '表示内容なし。',
		seeWhy: '根拠で理由を見る',
		inferences: '推定（不確か）',
		effects: '効果（リクエストが行うこと）',
		simulation: 'シミュレーション',
		nowEmpty:
			'このレポートには、このリクエストの効果もシミュレーションもありません。何もしないという判定ではありません。「まだわからないこと」をご覧ください。',
		permissions: '付与される権限',
		noneInterpreted: '解釈できたものはありません。判定できない点は下記をご覧ください。',
		chainShows: 'この署名についてチェーンからわかること',
		hooks: '注文のアプリデータが指定するフック',
		hookBefore: '取引の前：',
		hookAfter: '取引の後：',
		hookLine: (gas: string) => `ガス上限${gas}、コールデータ`,
		hookFrom: (dapp: string) => `、${dapp}から`,
		risks: '潜在的なリスク',
		noRisks: 'この段階では見つかっていません。リクエストが安全だという判定ではありません。',
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'潜在的なリスクは、今のところ挙がっていません。',
				notFinished.length ? `未完了：${notFinished.join('／')}。` : '',
				notChecked.length ? `未確認：${notChecked.join('／')}。` : '',
				'リクエストが安全だという判定ではありません。'
			]
				.filter(Boolean)
				.join(''),
		unknownLede:
			'レポートが確定できなかったことを、すべてのセクションから集めました。各項目は、根拠の中の元の位置にも残っています。',
		notFinished: 'まだ完了していないもの',
		notCheckedHeading: '確認していないもの',
		undetermined: '判定できない・結論が出ない・再現していないもの',
		nothingUnknown:
			'このレポートのどのセクションにも、判定できない項目や結論の出ない項目はありません。すべてがわかっているという判定ではありません。対象範囲をお読みください。',
		evidenceLede:
			'Elumeのエンジンが出力したレポートの全セクションです。上に挙げた記述は、すべてこのいずれかにもとづいています。',
		expandAll: 'すべて開く',
		collapseAll: 'すべて閉じる',
		request: 'リクエスト',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				`事実${p.number(facts)}件`,
				risks > 0 ? `潜在的なリスク${p.number(risks)}件` : '',
				effects > 0 ? `効果${p.number(effects)}件` : '',
				`推定${p.number(inferences)}件`
			]
				.filter(Boolean)
				.join('・'),
		showInEvidence: '根拠で表示：',
		notRun: {
			noChainChecked: 'リクエストにチェーンの指定がないため、確認していません。',
			noChainRendered: 'リクエストにチェーンの指定がないため、表示していません。',
			noChainSimulated: 'リクエストにチェーンの指定がないため、シミュレーションしていません。',
			noChainRead: 'リクエストにチェーンの指定がないため、読み取っていません。',
			skippedSimulation: (why: string) => `シミュレーションしていません（${why}）。`,
			skippedChain: (why: string) => `読み取っていません（${why}）。`,
			hint: '上でチェーンIDを入力し、もう一度確認してください。',
			hintEmbed: 'リクエストと一緒にチェーンIDを渡してください。'
		},
		panel: {
			signature: 'この署名で許可されること',
			simulation: 'シミュレーション',
			chain: 'チェーンから読み取った内容',
			appData: '注文のアプリデータ',
			readable: (title: string) => `ERC-7730・${title}`
		}
	},
	findings: {
		risks: '潜在的なリスク',
		noRisks: 'この段階では見つかっていません。リクエストが安全だという判定ではありません。',
		effects: '効果（リクエストが行うこと）',
		inferences: '推定（不確か）',
		factsContract: 'このコントラクトについて確認された事実',
		factsDescriptor: '表示定義ファイルについての事実',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				`事実${p.number(facts)}件`,
				risks > 0 ? `潜在的なリスク${p.number(risks)}件` : '',
				inferences > 0 ? `推定${p.number(inferences)}件` : ''
			].filter(Boolean),
		notCheckedContract:
			'リクエストにチェーンの指定がないため、確認していません。上でチェーンIDを入力し、もう一度確認してください。',
		notRenderedReadable:
			'リクエストにチェーンの指定がないため、表示していません。上でチェーンIDを入力し、もう一度確認してください。',
		readableMeta: (intent: string) => `「${intent}」・表示定義ファイルの作成者による説明`,
		noRendering: '表示内容なし'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'署名する内容',
				grants > 0 ? `権限${p.number(grants)}件` : '',
				chain ? 'チェーンからの読み取り' : '',
				appData ? '注文のアプリデータ' : '',
				unknowns ? '判定できないこと' : ''
			].filter(Boolean),
		signed: '署名する内容',
		notComputed: '算出していません（理由は下記）。',
		grants: '付与される権限',
		noneInterpreted: '解釈できたものはありません。判定できない点は下記をご覧ください。',
		risks: '潜在的なリスク（メッセージから読み取ったもの）',
		noRisks: 'メッセージには見つかっていません。署名して安全だという判定ではありません。',
		chain: 'チェーンから読み取った内容（未証明）',
		notRead: (why: string) => `読み取っていません（${why}）。`,
		chainFindings: 'この署名についてチェーンからわかること',
		nothingStops: 'チェーンの状態からは、この署名の使用を妨げるものは見つかりませんでした。',
		appData: '注文のアプリデータ（署名済みのappDataハッシュが指すもの）',
		askedOutside: '外部に問い合わせて取得',
		before: '取引の前',
		after: '取引の後',
		appRisks: '潜在的なリスク（アプリデータから読み取ったもの）',
		undetermined: '判定できないもの',
		effects: '署名で認める呼び出しの影響（何をするか。それ自体がリスクというわけではありません）',
		unknowns: 'ここで判定できないこと',
		nothingListed: '挙がっているものはありません。'
	},
	simulation: {
		notSimulated: 'シミュレーションしていません',
		notSimulatedNoChain: 'シミュレーションなし（チェーンの指定なし）',
		skipped: (why: string) => `シミュレーションしていません（${why}）。`,
		noChain:
			'リクエストにチェーンの指定がないため、シミュレーションしていません。上でチェーンIDを入力し、もう一度確認してください。',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'実行結果',
				`残高の変化${p.number(observed)}件`,
				`トークンイベント${p.number(movements)}件`,
				storage > 0 ? `ストレージの変更${p.number(storage)}件` : '',
				created > 0 ? `作成されたコントラクト${p.number(created)}件` : ''
			]
				.filter(Boolean)
				.join('・'),
		howItRan: '実行結果',
		problems: '観測された問題',
		noProblems: '今回の実行では観測されていません。',
		observed: '残高の変化（シミュレーション上の状態で観測）',
		noObserved: '残高の変化は観測されていません。',
		movements: 'トークンの移動（トークンのイベントによる）',
		noMovements: '標準的なトークンイベントはありません。',
		storage: 'ストレージの変更（シミュレーション上の状態）',
		created: '作成されたコントラクト（シミュレーション中に作成されたもの）',
		heuristics: 'ヒューリスティック（確認しておきたいパターン。検出結果ではありません）',
		noHeuristics: '一致したパターンはありません。リクエストが安全だという判定ではありません。',
		unsupported: 'シミュレーションしていないもの、または近似したもの',
		noUnsupported: '下記の制約のほかにはありません。',
		inferences: '前提と、シミュレーションでは保証できないこと',
		col: {
			account: 'アカウント',
			asset: '資産',
			change: '変化',
			readFrom: '読み取り元',
			event: 'イベント',
			from: '送付元',
			to: '送付先',
			amount: '金額',
			slot: 'スロット',
			before: '変更前',
			after: '変更後',
			holds: '保有内容',
			address: 'アドレス',
			how: '方法',
			result: '結果'
		},
		you: '（署名者）',
		notKnown: '不明',
		notDerived: '導出できず',
		token: 'トークン',
		from: '送付元',
		to: '送付先',
		more: 'ストレージの変更と作成されたコントラクトは、シミュレーションの根拠に含まれています'
	},
	args: {
		standing: {
			Reproduced: {
				label: '引数（再現したABIでデコード）',
				note: 'コントラクト自身の型で読んだバイト列です。呼び出しが何をするかはコードで決まります。'
			},
			Channel: {
				label: '引数（取得元のABIでデコード。再現はしていません）',
				note: '型と名前は取得元の主張です。'
			},
			Database: {
				label: '引数（この関数がデータベース上のシグネチャである場合）',
				note: '4byteから取得したもので、引数名はありません。セレクタが別のシグネチャのものである可能性があります。'
			},
			ListedCode: {
				label: '引数（Elumeがこのアドレスに登録しているプロトコルのインターフェースでデコード）',
				note: 'このアドレスのコードは、そのプロトコルのものとして登録されているコードと同じなので、そのインターフェースが当てはまります。'
			}
		},
		none: '引数はありません。',
		name: '名前',
		type: '型',
		value: '値'
	},
	rendering: {
		standing: {
			Attested: {
				label: '表示定義ファイルの作成者による説明（信頼する監査者の裏付けあり）',
				note: 'この裏付けの対象は表示定義ファイルであり、このリクエストやその結果ではありません。'
			},
			Unattested: {
				label: 'プレビュー：表示定義ファイルの作成者による説明（信頼する監査者の裏付けなし）',
				note: '表示定義ファイルは誰でもレジストリに登録できます。主張としてお読みください。'
			},
			Template: {
				label: '推定：関数セレクタにもとづいて選んだElumeのERC-20テンプレート',
				note: 'このコントラクトが標準的なトークンとして動作することは確認していません。'
			}
		}
	},
	form: {
		request: 'ウォレットからコピーしたトランザクション、署名リクエスト、またはEIP-7702の委任の認可',
		placeholder:
			'ウォレットが署名を求めている内容（トランザクション、署名リクエスト、EIP-7702の委任の認可）、またはトランザクションハッシュかブロックエクスプローラーのリンクを貼り付けてください',
		local:
			'ウォレットへの接続も秘密鍵も不要です。確認すると、リクエストのアドレスと呼び出しを、ここに挙げたサービスに送信します',
		examplesLink: '例を見る →',
		guide: {
			ask: 'ウォレットからリクエストをコピーするには？',
			sent: 'すでに送信済みの場合は、トランザクションハッシュか、ブロックエクスプローラー（Etherscan、Blockscout、OKLinkなど）のページを貼り付けてください。Elumeがチェーンから読み取り、ブロックに取り込まれる直前の状態、または今送信した場合の状態で説明します。',
			hide: '閉じる',
			pick: 'ウォレット',
			transaction: 'トランザクション',
			signature: '署名',
			missing: 'コピーに含まれないもの：',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'右上のスライダーのアイコン（「Show advanced details」）をクリックします。この設定は、以降の確認画面でもオンのままです。',
						'「Data」セクションまでスクロールします。',
						'「Data」行のコピーアイコンをクリックすると、コールデータ全体がコピーされます（MetaMaskがデコードできない呼び出しでは「Hex」の下に表示されます）。ここに貼り付けてください。',
						'宛先のアドレス：「Interacting with」の下のアドレスをクリックし、「Copy address to clipboard」を選びます。'
					],
					sig: [
						'「Message」行のコピーアイコンをクリックします（折りたたまれていても表示されます）。',
						'構造化データの場合：EIP-712のオブジェクト全体（domain、types、primaryType、message）がコピーされます。ここに貼り付けてください。',
						'通常のメッセージ（personal_sign）の場合：デコードされたテキストがコピーされ、不可視文字は\\uXXXXと表記されるため、元のバイト列と完全に一致するとは限りません。「Sign-in request」では、元のテキストではなく、解析済みのフィールド（JSON）がコピーされます。'
					],
					missing:
						'トランザクションのコピーに含まれるのはコールデータだけです。宛先のアドレスとネットワークは含まれないため、Elumeがアドレス（手順4でコピーしたもの）とネットワークを順に尋ねます。一緒に送るネイティブコインの金額も含まれず、ここには入力欄もありません。ウォレットの画面で確認してください。一括実行（EIP-7702）のトランザクションには最上位の「Data」がなく、呼び出しごとにそれぞれの「Data」があります。'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: [
						'「Advanced details」の行をタップします。',
						'「Advanced details」の画面で、「Data」行のコピーアイコンをタップします。ここに貼り付けてください。'
					],
					sig: [
						'「Message」の行をタップします。',
						'「Message」画面の上部にあるコピーアイコンをタップすると、構造化データがサイトから送られたとおりにコピーされます。ここに貼り付けてください。'
					],
					missing:
						'トランザクションのコピーに含まれるのはコールデータだけです。Elumeが宛先のアドレスとネットワークを尋ねます。一緒に送るネイティブコインの金額は含まれず、ここには入力欄もありません。EIP-7702のトランザクションには「Data」行がなく、一括実行では呼び出しごとに「Data」が表示されます。'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'アクションカード右上の「View Raw >」をクリックします。',
						'DATAタブにはトランザクション全体（chainId、from、to、value、data、Rabbyが設定したナンスとガス）が、HEXタブにはコールデータだけが表示されます。',
						'ポップアップにはコピーボタンがありません。DATAのテキストを選択してコピーし、ここに貼り付けてください。'
					],
					sig: [
						'構造化データ：「Sign Typed Data」の見出しの横にあるコピーアイコンをクリックすると、サイトから送られた内容がそのままコピーされます。',
						'テキスト：「Sign Text」の横のコピーアイコンでは、デコードされたテキストがコピーされます。「View Raw >」→ DATAでは、元のパラメーター（通常は16進数）が表示されます。',
						'ここに貼り付けてください。'
					],
					missing:
						'DATAには漏れがありません（ナンスとガスはRabbyが設定した値です）。HEXだけの場合はコールデータのみなので、Elumeが宛先のアドレスとネットワークを尋ねます。金額は含まれません。'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: [
						'「View Raw」をタップします。',
						'DATA（トランザクション全体。HEXはコールデータだけ）のコピーアイコンをタップし、ここに貼り付けてください。'
					],
					sig: [
						'リクエストの見出しは「Sign Typed Data」または「Sign Text」です。',
						'「View Raw」をタップし、DATAのコピーアイコンをタップして、ここに貼り付けてください。'
					],
					missing:
						'DATAには漏れがありません（ナンスとガスはRabbyが設定した値です）。HEXだけの場合はコールデータのみなので、Elumeが宛先のアドレスとネットワークを尋ねます。金額は含まれません。'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'キューにあるトランザクション（または「Review details」）を開き、「Transaction details」を展開します。',
						'「JSON」タブには、SafeTxのフィールドがコピーボタン付きで表示されます。コピーして、ここに貼り付けてください。',
						'「Data」タブには、To、Value、Data（コピーボタン付き）、Operation（「0 (call)」／「1 (delegate call)」）、Nonceが並びます。',
						'「Hashes」タブには「Domain hash」「Message hash」「safeTxHash」があり、それぞれコピーできます。手順⑤で照合してください。'
					],
					sig: [
						'オフチェーンのメッセージ：「Message:」の横のコピーボタンを使い、ここに貼り付けてください。',
						'「SafeMessage details」に「SafeMessage hash」「Domain hash」「Message hash」が表示されます。手順⑤で照合してください。'
					],
					missing:
						'JSONに含まれるのはSafeTxのフィールドだけで、Safeのアドレスとネットワークは含まれません。'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'「Overview / Details / Data」のうち、「Data」タブを開きます。',
						'「Copy」をクリックすると、コールデータがコピーされます。ここに貼り付けてください。'
					],
					sig: [
						'拡張機能：「Overview」のコピーボタンをクリックします。',
						'モバイル：「Message」カードに「Copy」があります。ここに貼り付けてください。'
					],
					missing:
						'トランザクションのコピーに含まれるのはコールデータだけです。Elumeが宛先のアドレスとネットワークを尋ねます。一緒に送るネイティブコインの金額は含まれず、ここには入力欄もありません。Rainbowのモバイル版には、トランザクションの生のコールデータを表示する画面がありません。'
				}
			},
			other: {
				name: 'その他のウォレット',
				says: [
					'このガイドで扱うのは上記のウォレットだけで、どれもコピーボタンの動作をそれぞれのコードで確かめています。リクエストをコピーする手段がないウォレットの場合、Elumeは署名前にそのリクエストを読み取れません。',
					'それでもできること：トランザクションの送信後に、そのハッシュか、ブロックエクスプローラーのページをここに貼り付けてください。',
					'サイトや人に言われても、ブラウザのコンソールにコードを貼り付けないでください。ウォレットの資産が抜き取られる被害の多くは、そこから始まります。'
				],
				docs: '開発者向け：自分のマシンでリクエストを取得する'
			}
		},
		advanced: '詳細設定',
		set: {
			chain: (id: string) => `チェーンID ${id}`,
			at: '指定した時点の状態',
			rpc: '独自のRPC',
			trust: 'ソースコードの取得元を信頼',
			auditors: '信頼する監査者',
			appData: '注文のアプリデータ'
		},
		contractChecks: 'コントラクトの確認',
		at: 'ブロック時点、またはトランザクション直前の状態（任意。空欄の場合は最新）',
		atPlaceholder: 'latest、ブロック番号、またはトランザクションハッシュ',
		atByMoment:
			'ハッシュで入力したトランザクションには使いません。レポート上部の時点の指定で状態が決まります。',
		rpc: 'リクエストのチェーンで使う独自のRPC（任意）',
		verify: 'ソースコードの検証',
		verifyBrowser: 'このブラウザでコンパイルして検証',
		verifyTrust: 'コンパイルしない（SourcifyまたはBlockscoutの検証結果を信頼）',
		descriptors: 'ERC-7730の表示定義ファイル',
		auditors: '信頼する監査者（アドレス、任意。ERC-8176）',
		auditorsHint:
			'初期設定では、どの監査者も信頼していません。監査者を指定しない場合、表示定義ファイルはすべてプレビューとして表示されます。',
		appDataLegend: 'CoWの注文のアプリデータ（注文に付く情報）',
		appData: 'アプリデータ（署名を求めるページに表示されている場合。任意）',
		appDataHint:
			'そのkeccak256が注文の署名済みappDataと一致する場合にだけ使います。一致しない場合は、ハッシュだけを送ってCoWのAPIに問い合わせ、その回答も同じハッシュになる場合にだけ使います。',
		inspect: '確認する',
		clear: 'クリア'
	},
	inspect: {
		title: '署名リクエストを確認する',
		metaTitle: '署名リクエストを確認する｜Elume',
		badLink:
			'#r=以降の部分が壊れているか途中で切れているため、このリンクのリクエストを読み取れませんでした。リクエストそのものを貼り付けてください。',
		description:
			'署名リクエストを貼り付けると、何が起きるか、ほかの人に何ができるようになるか、何がまだわからないかを示します。各記述には、その根拠の種類を示すラベルが付きます。'
	},
	privacy: {
		metaTitle: 'データの送信先｜Elume',
		title: 'データの送信先',
		description:
			'リクエストの確認時にブラウザ内にとどまるデータと、ページやサーバーが通信するすべてのサービス、それぞれに送信される内容を説明します。',
		lede: 'Elumeがウォレットに接続することはなく、秘密鍵も必要ありません。貼り付けた内容は「確認する」を押すまでこのページの中にとどまり、押すと、チェーン、コントラクト、リストを読むために、そこに書かれたものが送信されます。どこに何が送られるか：',
		summary: (data: string) => [
			'「確認する」の前：Elumeのアクセス統計（tj.appsdata.org）に、開いたページごとにページビュー（#以降を除いたURL、タイトル、リファラー、言語、画面サイズ）。貼り付けた内容は含まれません。オン・オフは下で切り替えられます。',
			'「確認する」を押したとき：Elumeのリレー（このサイト。Alchemyに転送）に、関係するアドレスのチェーンの読み取りと、シミュレーション用のトランザクション全体（from、to、value、コールデータ）。トランザクションハッシュの場合はそのハッシュ。',
			'「確認する」を押したとき：SourcifyとBlockscoutに、関係するアドレス（コントラクトのソース、名前、アドレスのプロフィール）。GoPlusには、スイッチがオンのとき、レポートに出てくるアドレスを最大4件。',
			`「確認する」を押したとき：${data}に、チェーンIDとトークンのアドレス（名前、ロゴ）。オンにしているリスト（GitHub、Uniswap）は、リクエストの内容を一切含めずに、1日1回までリスト全体を取得します。`,
			'求めたときだけ：AIによる説明（openrouter.ai。Elumeのサーバー経由）とサインイン（sub3.dev）。ホストの一覧はこのページの最後にあります。'
		],
		analytics:
			'アクセス統計（Rybbit、`tj.appsdata.org`）はelume.devでのみ読み込まれ、`/embed`では読み込まれません。また、ページビューだけを数える設定にしています。Elumeは読み込む前にこの設定を確認し、その設定になっていない場合は読み込みません。セッション記録はスクリプトタグで無効にしたうえ、ページのセキュリティポリシーでもブロックしています。スクリプトはこのブラウザにランダムな訪問者IDを保存します（localStorageの`rybbit-visitor-id`）。ブラウザがGlobal Privacy ControlまたはDo Not Trackを送信している場合は、何も読み込みません。それ以外の場合にこのブラウザで計測を止めるには、下のスイッチをオフにしてください。',
		countViews: 'このブラウザのページビューをElumeのアクセス統計に含める',
		countViewsOff: 'オフ：これ以降、このブラウザからページビューは送信されません。',
		staysTitle: 'ページ内にとどまるもの',
		stays: [
			'レポートはこのブラウザ内で作成されます。貼り付けた内容はこのタブの中だけに保存されます（再読み込みしても残り、タブを閉じると消えます）。',
			'レポートのリンク（`/inspect#r=…`）は、`#`の後ろにリクエストを含みます。ブラウザがこの部分をサーバーに送ることはありません。',
			'Elumeが秘密鍵やリカバリーフレーズを必要とすることはなく、確認のためにウォレットに何かを求めることもありません。サインイン（任意）では、メッセージに1回署名します。',
			'このブラウザはタイムゾーンをCookie（`elume.tz`。`Asia/Tokyo`のような名前のみ）に保存し、ページのリクエストごとに送信します。サーバーが書き出す時刻を、そのタイムゾーンで表示するためです。選んだ言語はlocalStorage（`elume.lang`）に保存されますが、これはサイトがほかの言語の表示を提案しないようにするためだけのものです。'
		],
		rpcTitle: 'チェーンの読み取り',
		rpc: 'チェーンを読み取るため、ページは呼び出しの内容（送信者、宛先、金額、コールデータ）をRPCノードに送ります。初期設定ではElumeのRPCリレーです。詳細設定で独自のRPCを指定した場合はまずそこに問い合わせ、失敗した場合はElumeのRPCリレー、次に公開ノードに問い合わせます。',
		ownRpc: 'まず独自のRPCノードに問い合わせる',
		listsTitle: 'アドレスリストとGoPlus',
		listsLede:
			'これらの切り替えは、このブラウザでのすべての確認に適用され、ブラウザ内（localStorage）に保存されます。リストはファイル全体を多くても1日1回取得します。取得先のホストにはIPアドレスが伝わりますが、リクエストについては何も伝わりません。オフにしたリストは取得されず、レポートでもそのリストとは照合しません。',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: 'トークンリスト（Uniswap Labs）：トークンの名前（シンボル、小数点以下の桁数）を示します。取得元はtokens.uniswap.org。'
			},
			'safe-deployments': {
				name: 'Safe deployments',
				what: '許可リスト（Safe）：Safe自身のコントラクトのアドレス。取得元はGitHub。'
			},
			'uniswap-deployments': {
				name: 'Uniswap deployments',
				what: '許可リスト（Uniswap Labs）：チェーンごとのUniswapのコントラクト。取得元はGitHubで、チェーンIDはファイル名に含まれます。'
			},
			ofac: {
				name: 'OFAC制裁リスト',
				what: 'ブロックリスト（0xB10C）：米国財務省のリストから毎晩生成される、制裁対象のアドレス。取得元はGitHub。'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: 'ブロックリスト（ScamSniffer）：被害報告のあったアドレス。ファイルは2024年2月以降更新されていません。取得元はGitHub。'
			}
		} as Record<string, { name: string; what: string }>,
		goplus: {
			name: 'GoPlusのアドレスセキュリティ',
			what: 'APIキーなしで応答する非公開（クローズドソース）のサービスで、回答はGoPlusの主張として表示します。初期設定ではオンです。',
			sent: 'オンの間は、調査対象の各アドレスをチェーンIDとともにGoPlus（api.gopluslabs.io）に送信します。送るのは、レポートの概要に出てくるアドレスと、制限付きSeaport注文のゾーンで、1回の確認につき最大4件です。署名者自身のアカウントや、コントラクトのデプロイ者を送ることはありません。'
		},
		tokenList: {
			label: '独自のトークンリスト',
			hint: 'Uniswap Token Lists形式のリストのhttps URL。ブラウザが多くても1日1回取得します。取得先のホストにはIPアドレスが伝わりますが、リクエストについては何も伝わりません。',
			invalid: '保存できませんでした。URLはhttps://で始まり、ホスト名を含む必要があります。',
			save: '保存',
			remove: '削除'
		},
		profiles:
			'アドレスのプロフィール取得には、オン／オフの設定がありません。調査対象の各アドレスはそのチェーンのBlockscoutに、各コントラクトはSourcifyに送られます（下の表を参照）。',
		saved: '保存しました。次回の確認から適用されます。',
		hostsTitle: 'サイトまたは確認処理が通信する可能性のあるすべてのサービス',
		hosts:
			'サーバーが`/api/v1/config`で公開しているものと同じリストです。コード内の1か所で管理し、エンジンが実際に通信するホストと照合するテストをしています。',
		cols: { host: 'ホスト', use: '用途', sends: '送信される内容', when: 'タイミングと送信元' },
		side: {
			browser: 'ブラウザ',
			server: 'Elumeのサーバー',
			both: 'ブラウザまたはElumeのサーバー'
		} as Record<string, string>,
		aiTitle: '「わかりやすく説明」',
		ai: (provider: string, writer: string, verifier: string) =>
			`「わかりやすく説明」を使うと、レポート（アドレスとコールデータを含みます）がElumeのサーバーに送られ、サーバーはそれを${provider}経由で、説明を書くモデル（${writer}）と、それを検証するモデル（${verifier}）に渡します。`,
		aiOff: 'このサーバーでは、AIによる説明を提供していません。',
		aiUnknown:
			'サーバーの設定を取得できなかったため、「わかりやすく説明」がどのモデルを使うかを、このページでは示せません。',
		aiCache:
			'検証を通った説明の文は、根拠のハッシュをキーとして、アカウント情報を含めずに、サーバーに最大7日間キャッシュされます。',
		csp: 'ページのコンテンツセキュリティポリシーは、これらのホストへの接続を制限していません。ここに記載しているのはページが実際に行う通信であり、技術的に禁止されている範囲を示すものではありません。'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: '無制限のトークン承認',
				blurb:
					'Curveのフロントエンド乗っ取り（2022年8月）の際に署名されたUSDCのapproveを、現在のチェーンの状態でシミュレーションしたもの。'
			},
			'permit2-approve': {
				title: '不明なアドレスへのPermit2の承認',
				blurb: 'USDCのPermit2.approve。金額は最大、有効期限なし、承認先はテスト用のアドレスです。'
			},
			'uniswapx-order': {
				title: 'UniswapXの注文',
				blurb: 'Permit2経由で署名され、メインネットで約定した実際のV2 Dutch注文。'
			},
			'cow-hooks': {
				title: 'フック付きのCoWの注文',
				blurb:
					'アプリデータがフックを指定している、実際のCoW Protocolの注文。アプリデータはハッシュから取得します。'
			},
			eip7702: {
				title: 'EIP-7702の委任',
				blurb:
					'アカウントが29バイトのコントラクトにコードを委任するもの。実際のトランザクションと同じ位置（ブロック内の順番）の状態でシミュレーションしています。'
			},
			userop: {
				title: 'ERC-4337のユーザーオペレーション',
				blurb:
					'スマートアカウントからのUSDCの送付。含まれている署名は、このアカウントでは有効と認められないものです。'
			},
			'safe-multisend': {
				title: 'Safeトランザクション',
				blurb:
					'実際のSafe{Wallet}の一括実行（MultiSend）を、所有者が署名する形に再構成したもの。メインネットで実行されたトランザクションから復元しています。'
			},
			'personal-sign': {
				title: 'Sign-In with Ethereum',
				blurb: 'personal_signによるサインインのメッセージ（EIP-4361形式）。'
			}
		}
	},
	landing: {
		metaTitle: 'Elume｜署名する前に、中身を知る',
		description:
			'Elumeは、暗号資産（仮想通貨）ウォレットに届くイーサリアムの署名リクエストについて、署名する内容、それによってほかの人ができるようになること、まだわからないことを、根拠を示すラベル付きで説明します。署名してよいかどうかは判断しません。',
		title: '署名する前に、中身を知る。'
	},
	ai: {
		auto: '自動で説明する',
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? '自動で説明しました' : 'AIによる説明を自動で実行しました'}${billed && n ? `（説明が作成された場合にだけ、${p.number(n)}ポイントを消費します）` : ''}`,
		askEachTime: '毎回確認する',
		dismiss: '自動での説明を続ける（この案内を閉じる）',
		no: 'いいえ',
		gate: {
			line: (n: number | null) =>
				n
					? `AIによる説明にはサインインが必要です（1リクエストにつき${p.number(n)}ポイント）`
					: 'AIによる説明にはサインインが必要です',
			go: 'サインインして説明する',
			details: '詳細',
			points: [
				'sub3.devで、ウォレットを使ってサインイン用のメッセージに署名します。費用はかかりません',
				'このレポート（アドレスを含みます）がElumeとAIモデルに送られます',
				'ブラウザで使うそれ以外の機能はすべて無料で、サインインも不要です'
			],
			privacy: 'データの送信先'
		},
		costTag: (n: number) => `${p.number(n)}ポイント`,
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) =>
			`送信される内容は、このレポートです。アドレスとコールデータを含みます（秘密鍵は含みません）。レポートはElumeのサーバーに送られ、サーバーはそれを${ai?.provider ? `${ai.provider}経由で、` : ''}${ai?.writer ? `説明を書くモデル（${ai.writer}）` : '説明を書くモデル'}と、${ai?.verifier ? `それを検証するモデル（${ai.verifier}）` : 'それを検証するモデル'}に渡します。`,
		sendGo: '送信して説明する',
		signin: {
			what: 'サインインは、Elumeが利用しているサインインと支払いのサービス、sub3.devを経由します。ウォレットにサインイン用のメッセージが1件表示されるので、それに署名します（この署名は、先にここへ貼り付けて確認できます）。サインインに費用はかかりません。',
			window:
				'ボタンを押すと、sub3.devの新しいウィンドウが開きます。サインイン後にこのページに戻ると、説明が始まります。',
			cost: (n: number) =>
				`リクエスト1件のAIによる説明には、${p.number(n)}ポイントを消費します（ポイントはプランで付与されます）。説明が作成されなかった場合、ポイントは消費されません。`,
			free: 'ブラウザでの確認は無料で、サインインも不要です。',
			go: 'sub3でサインインして説明する',
			back: 'sub3でサインインしました。説明を作成しています…'
		},
		cancel: 'キャンセル',
		waiting: 'レポートの完成を待っています…',
		noPoints:
			'ポイントの残高がありません。ポイントパックを購入するか、プランの次の期間（ポイントの付与）をお待ちください。',
		noPlan: (frozen: number) =>
			`有効なプランがありません。ポイントはプランの加入中にのみ使えるため、先にプランに登録してください。${frozen > 0 ? `登録すると、お持ちの${p.number(frozen)}ポイントが再び使えるようになります。` : ''}`,
		subscribe: (price: string) => `プランに登録（月額${price}）`,
		buy: (price: string) => `ポイントパックを購入（${price}）`,
		yourAccount: 'アカウント',
		tooMany: (seconds?: number) =>
			seconds
				? `リクエストが多すぎます。${p.number(seconds)}秒後にもう一度お試しください。`
				: 'リクエストが多すぎます。しばらくしてから、もう一度お試しください。',
		notConfigured: '現在、このサーバーではAIによる説明を利用できません。',
		noAnswer: 'Elumeのサーバーから応答がありません。接続を確認してください。',
		retry: 'もう一度試す',
		ownWording: 'レポート自体の文言',
		recorded: 'このAIによる説明は、事例と一緒に記録されたものです',
		cost: (n: number) =>
			`リクエスト1件の説明には${p.number(n)}ポイントを消費します。説明が作成されなかった場合は消費されません。同じリクエストを1日以内にもう一度見る場合は前回の結果を表示し、ポイントは消費されません。`,
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? 'このリクエストは過去24時間以内に計上済みのため、今回はポイントを消費していません。'
				: c.kind === 'plan' || c.kind === 'pack'
					? `${c.kind === 'plan' ? 'プランの' : 'ポイントパックの'}${p.number(c.points)}ポイントを消費しました${typeof c.left === 'number' ? `。残りは${p.number(c.left)}ポイントです` : ''}。`
					: ''
	},
	sandbox: {
		badge: 'サンドボックス（テスト用の資金）',
		hint: 'sub3のサンドボックス環境で課金しています（Arc TestnetのテストUSDCを使用）'
	},
	account: {
		metaTitle: 'アカウント｜Elume',
		title: 'アカウント',
		lede: 'ブラウザでの確認は無料で、アカウントも不要です。リクエストの貼り付け、すべての項目を含むレポート、シミュレーション、根拠、ディープリンク、埋め込みが含まれます。アカウントが必要なのは、AIによる説明とHTTP APIだけです。',
		yours: 'アカウント',
		unavailableTitle: 'ここでは利用できません',
		unavailable:
			'このサーバーではアカウント機能が設定されていません。確認するだけなら、アカウントは不要です：',
		inspectLink: 'リクエストを確認する',
		offTitle: 'このサーバーでは課金がオフです',
		off: 'ローカルの開発環境です。APIと説明は、固定の開発用IDで利用できます。',
		signInTitle: 'サインイン',
		signInText:
			'sub3は、Elumeが利用しているサインインと支払いのサービスです。そこでサインインすること自体が、ひとつの署名です。ウォレットにサインイン用のメッセージが1件表示され、それを先にここへ貼り付けて確認できます。トランザクションも費用も発生せず、Elumeが秘密鍵にアクセスすることもありません。セッションは、このブラウザに最大7日間保存されます。',
		signIn: 'sub3でサインイン',
		freeNote:
			'ブラウザでの確認は、サインインしなくても無料です。AIによる説明とAPI経由の確認にはポイントを使います。',
		signedIn: 'サインイン済み',
		confirming: 'サーバーでアドレスを確認しています…',
		validUntil: (when: number) => `セッションは${d.time(when)}まで有効です。`,
		refresh: '再読み込み',
		signOut: 'サインアウト',
		plan: 'プランとポイント',
		activeUntil: (end: number) => `${d.day(end)}まで有効`,
		ended: (end: number) => `${d.day(end)}に終了`,
		noPlan: 'プランに登録していません。',
		balance: (n: number) => `残り${p.number(n)}ポイント`,
		planPart: (n: number, end: number | null) =>
			`うち${p.number(n)}ポイントは今期のプランで付与されたもので、${end ? `${d.day(end)}に失効します` : '期間の終了とともに失効します'}。`,
		frozen: (n: number) =>
			`このほかに、現在は使えないポイントが${p.number(n)}ポイントあります。プランに登録すると使えるようになります。`,
		rule: (n: number) =>
			`ブラウザでの確認ではポイントを消費しません。リクエスト1件のAIによる説明には${p.number(n)}ポイントを消費し、APIでリクエストを確認する場合も同じです。同じリクエストを1日以内にもう一度見る場合は前回の結果を表示し、ポイントは消費されません。計算し直す場合は、さらに${p.number(n)}ポイントを消費します。処理に失敗した場合、ポイントは消費されません。`,
		autoExplain: (n: number) =>
			`レポートを開いたときにAIで自動的に説明する（1リクエストにつき${p.number(n)}ポイント）`,
		pending: '確認中のお支払いがあります。',
		buyTitle: 'プランとポイントパック',
		buyText: (sandbox: boolean) =>
			`sub3が提供する決済ページで、USDCでお支払いいただきます${sandbox ? '（テストネットワーク上のテストUSDCを使用）' : ''}。お支払いがチェーン上で確定した時点で、ポイントが付与されます。`,
		planEyebrow: 'プラン',
		planPoints: (n: number) => `請求期間ごとに${p.number(n)}ポイント`,
		packEyebrow: 'ポイントパック',
		perMonth: '／月',
		packTitle: (n: string) => `${n}ポイント`,
		packNeedsPlan: 'ポイントパックはプランへの追加購入です。先にプランに登録してください。',
		renew: '継続する',
		subscribe: '登録する',
		buy: '購入する',
		freeTitle: 'アカウントなしで無料',
		free: [
			'どのリクエストでも、すべての項目を含むレポート：分類、コントラクトとソースコード、引数、ERC-7730の表示定義ファイル、チェーンからの読み取り、シミュレーション、まだわからないことの一覧。',
			'レポートへのディープリンク（`/inspect#r=…`）と、ウォレットやdapp向けの埋め込み用レポート（`/embed`）。',
			'レポートはブラウザ内で作成され、RPCノードを通じてチェーンを読み取ります。APIについては、開発者向けドキュメントをご覧ください。'
		],
		docsLink: '開発者向けドキュメント',
		apiError: {
			invalid_request: 'サーバーがリクエストを受け付けませんでした。',
			sign_in: 'もう一度サインインしてください。',
			payment_required: 'ポイントが不足しています。',
			not_found: 'このサーバーでは利用できません。',
			too_large: 'レポートが大きすぎて送信できません。',
			rate_limited: 'リクエストが多すぎます。しばらくしてから、もう一度お試しください。',
			not_configured: 'このサーバーでは利用できません。',
			upstream:
				'サーバーが利用しているサービスから応答がありませんでした。しばらくしてから、もう一度お試しください。',
			network: 'サーバーから応答がありません。',
			other: (status: number) => `サーバーがエラーを返しました（HTTP ${status}）。`,
			saidBy: { server: 'サーバーからのメッセージ', browser: 'ブラウザからのメッセージ' }
		},
		notice: {
			expired: 'セッションの有効期限が切れたか、無効になりました。もう一度サインインしてください。',
			explainExpired:
				'セッションの有効期限が切れました。説明を見るには、もう一度サインインしてください。',
			invalid: 'セッションが無効です。もう一度サインインしてください。',
			mismatch:
				'このアドレスでのサインインを確認できませんでした。もう一度サインインしてください。',
			notConfigured: 'このサーバーではサインインが設定されていません。',
			wrongSite: 'このリンクは、このサーバーのsub3サイトにつながっていません。',
			confirmed: 'お支払いが確定しました。',
			confirming: 'お支払いを受け付けました。確定を待っています…',
			stillConfirming:
				'まだ確定を待っています。1分ほどしてから再読み込みしてください。お支払いは、確定するとここに表示されます。',
			closed: '完了する前に、sub3のウィンドウが閉じられました。',
			cancelled: 'キャンセルしました。',
			ignored: 'このページが求めていないサインインまたは決済の結果を無視しました。',
			sub3: 'sub3での処理が完了前に中断されました。',
			sub3By: 'sub3からのメッセージ',
			audience: (origin: string, audience: string) =>
				`このURL（${origin}）は、このサイトのサインイン先ではありません。サインインするには、${audience}から開いてください。`
		}
	},
	embed: {
		metaTitle: 'Elumeのレポート',
		open: 'Elumeで開く',
		waiting: 'リクエストを待っています。',
		waitingHint:
			"URLのフラグメント（`#r=…`）か、`postMessage({ type: 'elume:inspect', request })`でリクエストを渡してください。",
		foot: '署名する内容を読み解き、それが何をするかを示します。'
	},
	docs: {
		metaTitle: '開発者向け｜Elume',
		description:
			'エージェントとアプリ開発者のためのElume：HTTP API、x402のポイントパック、埋め込み用レポート、ディープリンク、根拠のモデル。',
		eyebrow: 'エージェントとアプリ開発者向け',
		title: '開発者向け',
		lede: '1つのエンジンを、2つの方法で使えます。ブラウザで使える無料のレポート、その埋め込みとディープリンク、エージェントやバックエンド向けのHTTP APIです。エージェントは以下の内容すべてを`/llms.txt`から1回の取得で読め、機械可読なスキーマは`/api/v1/openapi.json`にあります。',
		shortcut: '確認ページでは、⌘/Ctrl + Enterで確認を実行できます。',
		server: 'このサーバー',
		billing: '課金',
		billingMode: { live: '本番', sandbox: 'サンドボックス', off: 'オフ', unconfigured: '未設定' },
		colon: '：',
		sentenceGap: '',
		aiAvailable: 'AIによる説明',
		available: '利用可能',
		notConfigured: '未設定',
		prices: (n: number) => `料金：1リクエストにつき${p.number(n)}ポイント`,
		notAvailable: 'ここでは有料APIを利用できません：',
		onPage: 'このページの内容',
		toc: {
			evidence: '根拠のモデル',
			deepLink: 'ディープリンク',
			capture: 'リクエストの取得（開発者向け）',
			embed: 'レポートの埋め込み',
			api: 'HTTP API',
			x402: 'エージェントによる支払い（x402）',
			errors: 'エラー'
		},
		evidenceText:
			'レポートは記述の集まりです。事実（ラベルと値）と検出結果（タイトルと詳細）があり、事実、効果、潜在的なリスク、推定、不明点に分けて収められます。そのすべてに、どのようにわかったのかを示す`basis`が付きます。どのフィールドも、安全かどうかを判定するものではありません。そこから判定を導き出さないでください。',
		evidencePoints: [
			'強いものから順に：Verified、Rpc、Claim、Simulated、Inference、Inconclusive。複数の根拠にもとづく記述の強さは、そのうち最も弱いものになります。',
			'実行中のセクションはpendingです。pending、スキップ、未確認の部分は判定できないものであり、決して「なし」ではありません。',
			'すべてのレポートには`gist`も付きます。これは、リクエストが行うことと許可することを、Elumeのエンジン自身がまとめた短い一覧です。各項目はレポート内の記述を言い直したもので、その記述のbasisを持ちます。',
			'さらに`brief`があります。わかりやすい読み方をデータにしたもので、各行は、役割タグ付きのスロットと条件を持つIDです。行のすべての条件を表示するか、その行を表示しないかのどちらかにしてください。各IDのスロットと条件：`/api/v1/brief-table.json`。',
			'AIによる説明は言い直しです。各文は根拠のID（`evidence`の`E1`、`E2`…）を引用し、その中で最も弱いbasisを持ちます。何も引用していない文や、判定を下している文は削除されます。'
		],
		deepLinkText:
			'レポートへ直接リンクできます。形式は`/inspect#r=<base64url JSON>`で、中身は`{ request, chain?, at?, appData? }`です。フラグメント自体がサーバーに送られることはありません。レポートは訪問者のブラウザが作成し、チェーンを読み取るために、呼び出しとアドレスをRPCノード（初期設定ではElumeのRPCリレー）と公開レジストリに送ります。パスの先頭に言語のプレフィックスを付けると、その言語で表示されます（日本語なら`/ja/inspect#r=…`）。レポートの「リンクをコピー」でも作成できます。',
		deepLinkCode: 'ディープリンクを作る',
		captureText:
			'自分のマシンで自分のサイトをテストしていて、ウォレットがリクエストをコピーできない開発者向けです。そのページの開発者コンソールで、サイトのボタンを押す前に、下の1行を実行します。以後、サイトがウォレットに送る各リクエストがJSONでログに出ます。eth_sendTransaction、wallet_sendCalls、eth_signTypedData_v4、personal_signのいずれかを含む行をElumeに貼り付けてください。これは自分が管理するサイトでだけ行い、他人から送られたコードは決して実行しないでください。',
		captureCode: 'ページがウォレットに求める内容をログに出す',
		captureCaveats: [
			'表示されるのはサイトが送った内容で、ウォレットが署名する内容ではありません。ウォレットがナンスやガスを変えることがあります。',
			'何も記録されない場合：サイトは別のプロバイダーオブジェクト（EIP-6963）を使っています。',
			'「ネットワーク」（Network）タブには、ウォレットへのリクエストは表示されません（ページ内のメッセージでやり取りされるためです）。そこに表示されるeth_estimateGasやeth_callは、サイト自身の見積もりにすぎません。'
		],
		embedText:
			'`/embed`は、サイトの外枠を除いたレポートで、ウォレットやdappのiframe向けです。レポートはエンドユーザーのブラウザ内で作成され（チェーンはRPCノード経由で読み取ります。初期設定ではElumeのRPCリレー）、無料です。リクエストはフラグメント（上と同じく`/embed#r=…`）か、メッセージで渡します：',
		embedCode: '埋め込んでメッセージをやり取りする',
		embedTable: {
			message: 'メッセージ',
			direction: '方向',
			body: '内容',
			toFrame: 'フレームへ',
			fromFrame: 'フレームから',
			inspect:
				'`request`（オブジェクトまたはそのままのテキスト）、`chain?`、`at?`、`appData?`、`lang?`',
			ready: '受信準備完了',
			report:
				'`report`：すべてのセクションが完了した時点の、Elumeのエンジンの結果（プレーンなJSON）',
			resize: '`height`（CSSピクセル）'
		},
		embedNote:
			'埋め込み元のウィンドウからのメッセージだけを読み取ります。最初のメッセージでそのオリジンが固定され、`elume:report`と`elume:resize`はそのオリジンにだけ送られます。フラグメントだけで渡されたリクエストは表示されますが、レポートは送信されません。テーマを固定するには`?theme=light`または`?theme=dark`を、言語を指定するには`?lang=ja`を付けてください。',
		apiText:
			'JSONで入出力し、CORSは開放、大きな整数は10進数の文字列です。サーバーはブラウザと同じエンジンを実行しますが、違いが2つあり、`meta`に明記されます。サーバー上で実行されること（`ranOn`）、そしてコントラクトのソースコードをコンパイルしないことです。検証は、ソースコードの取得元によるものになります（`sources: "trusted-channel"`）。',
		configNoteStrong: 'サーバーの設定によって異なります。',
		configNote:
			'有料のエンドポイントを使うには、sub3の課金が設定されている必要があります（本番またはサンドボックス）。設定されていない場合は`503 not_configured`を返します。課金がオフの場合（ローカル開発のみ）は、誰でも使えます。説明には、言語モデルの設定も必要です（`/api/v1/config`の`ai`）。',
		endpoints: {
			endpoint: 'エンドポイント',
			auth: '認証',
			what: '内容',
			public: '公開',
			bearerOrX402: 'Bearer（x402のポイントパック）',
			bearer: 'Bearer',
			config: '課金モード、sub3のサイトとプロダクト、AIの利用可否、料金。',
			inspect: '1件のリクエストのレポート。`explain: true`を付けると、同じ料金で説明も返します。',
			explain:
				'レポート（ブラウザまたはinspectで作成したもの）の説明。根拠はサーバーで再計算します。',
			account: 'プラン、ポイント、購入用のリンク。',
			openapi: 'スキーマ。'
		},
		inspectTitle: 'Inspect',
		inspectText:
			'任意のフィールド：`chain`（リクエストにチェーンの指定がない場合）、`at`（`"latest"`、ブロック番号、またはトランザクションハッシュ。ハッシュの場合はその直前の状態）、`rpc`（httpsのみ）、`appData`（CoWの注文のアプリデータ。バイト列そのまま）、`auditors`（ERC-8176の監査者のアドレス）、`explain`、`locale`。',
		request: 'リクエスト',
		deadline:
			'実行が期限で打ち切られた場合も200を返し、`meta.complete: false`と、未完了のセクションを`meta.pending`に含めます。それらは判定できなかったものであり、「なし」という意味ではありません。',
		explainTitle: 'Explain',
		signInTitle: 'サインイン',
		signInText:
			'IDはsub3のセッショントークン（このオリジンをaudienceとするEdDSAのJWT）で、`Authorization: Bearer`として送ります。人間の利用者はsub3のサインイン画面で取得でき（アカウントページがこれを行います）、ウォレットの秘密鍵しか持たないエージェントは、`/llms.txt`のヘッドレスなサインイン手順に従います。',
		x402Cost: (n: number) =>
			`料金：1リクエストにつき${p.number(n)}ポイント（inspect（\`explain\`の有無を問わず）またはexplainの1回ごと）。まずプランのポイントを消費し、次にポイントパックを消費します。ポイントパックはプランに追加するもので、プランが有効な間だけ使えます。失敗した実行や、何も生成されなかった実行ではポイントを消費しません。同じリクエストを1日以内にもう一度送ると、前回保存した結果（\`meta.stored\`）を返し、ポイントは消費されません。計算し直すには\`fresh: true\`を送ってください（その場合はさらに${p.number(n)}ポイントを消費します）。`,
		x402Steps: [
			'APIを呼び出します。ポイントがない場合は`402 payment_required`を返します。`reason: "no_points"`と、`purchase`のリンク（ポイントパック用のsub3のx402リソース）、ホストされた`checkout`を含みます。有効なプランがない場合は、`reason: "no_plan"`と、人向けのプランの`subscribe`ページを含みます。',
			'`pending` > 0の場合は、確定待ちの支払いがあります。待ってから再試行してください。二重に支払わないでください。',
			'それ以外の場合は、x402クライアント（スキーム`exact`）で`purchase[].url`のいずれか1つにGETします。sub3が決済し、購入情報を返します。',
			'同じリクエストをもう一度送ります（`Idempotency-Key`を付けると、請求は1回に限られます）。Elumeはsub3から購入情報を読み取り、そのポイントを1回だけ追加します。'
		],
		x402More: '正確な手順、ヘッダー、再試行のルールは`/llms.txt`にあります。',
		errorsShape: '`{ "error": "<for people>", "code": "<for programs>" }`',
		errorCols: { status: 'ステータス', code: 'コード', meaning: '意味' },
		errors: {
			invalid_request: '本文が、このAPIで読み取れるリクエストではありません。',
			sign_in: 'トークンがないか、期限切れか、別のオリジン向けです。',
			payment_required:
				'使えるポイントがありません。残りがない（`no_points`）か、有効なプランがない（`no_plan`）場合です。購入できるものの情報を含みます。',
			too_large: '本文が大きすぎます。',
			conflict:
				'このアカウントで同じリクエストがすでに実行中です。完了してから、もう一度お試しください。',
			rate_limited:
				'短時間に、このアカウントまたはアドレスからのリクエストが多すぎます（inspect、explainとも対象）。`Retry-After`が示す秒数だけ待ってください。',
			unfaithful: '根拠のチェックを通った説明がありませんでした。ポイントは消費していません。',
			not_configured:
				'ここで設定されていないか、sub3またはモデルが応答しませんでした。原因は不明で、「未払い」という意味ではありません。'
		}
	},
	error: {
		notFoundTitle: 'ページが見つかりません',
		notFound: 'このURLのページは見つかりませんでした。',
		noCase: 'このURLの事例は見つかりませんでした。',
		failedTitle: 'このページを表示できませんでした',
		failed: '表示中に問題が発生しました。再読み込みすると表示される場合があります。',
		status: (code: number) => `エラー${code}`,
		metaTitle: (title: string) => `${title}｜Elume`,
		inspect: 'リクエストを確認する',
		cases: '事例を見る'
	}
};
