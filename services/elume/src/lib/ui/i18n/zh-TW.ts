/**
 * 繁體中文（台灣）。鍵必須與 en.ts 完全相同（型別 `Messages` 會檢查）。
 * 純文字表，不經排版處理：漢字與英文、數字之間的空格，連同插入值的前後，都由這裡親手加上。
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import type { Messages, TemplateWords } from './en.ts';
import { dateFor, pluralFor } from './format.ts';

const p = pluralFor('zh-TW');
const d = dateFor('zh-TW');

type Template = (item: GistItem, w: TemplateWords) => TicketLine[];

type Leg = { amount: GistItem['amount']; asset: GistItem['asset'] };
const value = (leg: Leg, w: TemplateWords, lead: string[] = []): GistPart[] => {
	const a = leg.amount;
	return [
		...lead.map((text) => ({ t: 'word' as const, text })),
		...(a?.at_least && !lead.length ? [{ t: 'word' as const, text: '至少' }] : []),
		...(a?.at_most && !lead.length ? [{ t: 'word' as const, text: '最多' }] : []),
		...(a?.increase ? [{ t: 'word' as const, text: '+' }] : []),
		...(a ? [{ t: 'amount' as const, amount: a, text: w.amount(a) }] : []),
		...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
		...(a?.raw && !a.unlimited ? [{ t: 'note' as const, text: '原始單位' }] : [])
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
/** `sign`: a balance change reads as one ("− 1 ETH", "+ 207.48 USDC"). */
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

/** One leg as a label–value row: the amount and asset, with no lead word (the label says it). */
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
							? [{ t: 'note' as const, text: '原始單位' }]
							: [])
					]
				}
			]
		: [];

/** A swap's bound (least return, quote) as a row; `*` when its unit is assumed. */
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

/** "* 假設這個數值以 USDC 為單位"; without a symbol, the sentence still reads. */
const assumedUnit = (symbol: string | null | undefined) =>
	symbol ? `* 假設這個數值以 ${symbol} 為單位` : '* 假設這個數值以兌換所得代幣為單位';

const templates: Record<GistKind, Template> = {
	Send: simple('發送', '−'),
	Receive: simple('收到', '+'),
	Allow: simple('授權'),
	AllowOnce: simple('單次授權'),
	AllowAll: simple('全部授權'),
	Revoke: simple('撤銷授權'),
	Order: (i, w) => [
		action('下單'),
		...rowLine(i.amount?.at_most ? '最多支付' : '支付', i, w),
		...(i.counter
			? rowLine(
					`${i.counter_for_all ? '合計' : ''}${i.counter.amount?.at_least ? '至少收到' : '收到'}`,
					i.counter,
					w
				)
			: []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	],
	Delegate: simple('交出帳戶控制權'),
	Control: (i, w) => [
		...viaLine(i, w),
		action('交出控制權'),
		...accountLine(i, w, '帳戶'),
		...partyLine(i.party, w),
		...untilLine(i, w)
	],
	Execute: simple('執行'),
	Deploy: simple('部署合約'),
	SignMessage: simple('簽署訊息'),
	SignIn: (i, w) => simple('登入')(signInUntil(i), w),
	Call: simple('呼叫'),
	NoMovement: simple('不轉移任何資產'),
	Hook: simple('執行呼叫'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('兌換'),
		...rowLine('支付', i, w),
		...(i.counter ? rowLine('收到', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [{ line: 'caption' as const, parts: [{ t: 'note' as const, text: '依目前鏈上狀態模擬' }] }]
			: []),
		...boundRow(i, i.counter_min, '最少收到', w),
		...boundRow(i, i.counter_quoted, '報價', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [{ t: 'note' as const, text: assumedUnit(i.counter?.asset?.symbol) }]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

/** The direction word before the other party. */
const roles: Record<GistRole, string> = {
	Recipient: '給',
	Sender: '來自',
	Spender: '給',
	Operator: '給',
	Delegate: '給',
	Verifier: '合約',
	Target: '合約',
	Site: '網站',
	Controller: '給',
	Via: '透過'
};

/** A space before a Latin word, a digit or "(": "複製 0x740c…", but "複製連結". */
const gap = (what: string) => (/^[\w(]/.test(what) ? ' ' : '');

export const ZH_TW: Messages = {
	meta: {
		originalShort: '原文',
		original: '原文（英文）',
		language: '語言',
		offer: '用繁體中文閱讀這個頁面',
		offerDismiss: '不用了，謝謝'
	},
	common: {
		copy: (what: string) => `複製${gap(what)}${what}`,
		copied: (what: string) => `已複製${gap(what)}${what}`,
		copyFailed: '無法複製：瀏覽器不允許存取剪貼簿',
		value: '數值',
		address: '地址',
		token: '代幣',
		account: '帳戶',
		callData: '呼叫資料',
		hookTarget: 'Hook 目標',
		slot: '儲存槽',
		code: '程式碼',
		link: '連結',
		none: '無。',
		enlargeIcon: '放大圖示',
		close: '關閉',
		whole: '全文',
		less: '收合',
		escapes: '含不可見字元，已用跳脫序列顯示',
		blankLines: (n: number) => `［這裡收合了 ${n} 個空行］`,
		blankSpaces: (n: number) => `［這裡收合了 ${n} 個空格］`,
		foldedAttempts: '詢問過的節點都沒能完成',
		foldedDetail: '技術細節',
		you: '你'
	},
	nav: {
		skip: '跳到主要內容',
		home: 'Elume 首頁',
		main: '主要導覽',
		inspect: '檢查',
		docs: '開發者',
		account: '帳號',
		accountOf: '帳號：',
		theme: (which: 'system' | 'light' | 'dark') =>
			`主題：${{ system: '跟隨系統', light: '淺色', dark: '深色' }[which]}。切換主題`,
		footer: '頁尾',
		principle: '簽署前，看懂它會做什麼。'
	},
	basis: {
		tag: {
			Verified: '已查核',
			Rpc: '節點回報，未經證實',
			Claim: '聲明',
			Simulated: '模擬',
			Inference: '推斷',
			Inconclusive: '無法確定'
		},
		short: {
			Inconclusive: '不確定'
		},
		meaning: {
			Verified: '在這裡算出或核對過：依據請求本身，或依據已經核對的資料（雜湊、解碼、編譯）。',
			Rpc: '節點對鏈上狀態的回報。未經證實：節點可能出錯，也可能說謊。',
			Claim: '第三方的說法：原始碼來源、描述檔註冊表、代幣自己發出的事件。照它的說法採用。',
			Simulated:
				'在指定區塊的狀態上用 revm 執行請求所觀察到的結果。這是那些條件下的結果，不是保證。',
			Inference: 'Elume 依結構、選擇器或慣例所做的判讀。本質上不確定，也會明白標示。',
			Inconclusive: '這裡無法確定，並附上原因。絕不等於「沒有」。'
		}
	},
	kind: {
		Transaction: '交易',
		'Batch of calls (EIP-5792)': '一批呼叫',
		'Typed data (EIP-712)': '結構化資料',
		'Message (personal_sign)': '訊息',
		'Raw signature (eth_sign)': '原始簽名',
		'ERC-4337 user operation': '使用者操作',
		'EIP-7702 authorization': 'EIP-7702 授權'
	},
	chain: (id: string) => `鏈 ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `${p.number(n)} 項`,
		unlimited: '無上限',
		never: '永不到期',
		usable: (when: string) => `簽名可使用至 ${when}`,
		until: (when: string) => `有效至 ${when}`,
		native: '原生代幣',
		fromAccount: '從帳戶',
		hook: (phase: string) =>
			phase === 'pre'
				? '透過 Hook，在成交之前'
				: phase === 'post'
					? '透過 Hook，在成交之後'
					: '透過 Hook'
	},
	ticket: {
		notReduced: 'Elume 無法把它歸納成一個簡單的動作',
		editRequest: '編輯請求',
		copyAddress: (address: string) => `複製地址 ${address}`
	},
	amount: {
		what: '數量',
		copy: (value: string) => `複製 ${value}`
	},
	identity: {
		KnownProtocol: 'Elume 以這個名稱收錄的地址',
		ContractName: '合約自己的名稱，取自已驗證的原始碼',
		Ens: '這個地址對應的 ENS 名稱',
		SelfDeclared: '它自稱的名稱：任何人都能取任何名稱',
		ExplorerName: '區塊鏈瀏覽器給它的名稱：這是瀏覽器的說法，這裡沒有查核',
		unnamed: '未命名'
	},
	details: {
		compare: '與錢包核對',
		compareLede:
			'錢包確認畫面上顯示的值，應該和這裡完全一樣。網頁可以給 Elume 看一個請求，卻給錢包另一個：只要有一個值不同，就看得出來。',
		compareTechnical:
			'如果錢包也會顯示技術欄位（例如 MetaMask 的進階詳細資料、Rabby 的 View Raw，或硬體錢包的螢幕），這些也必須一致：',
		compareKey: {
			network: '網路',
			from: '簽署者',
			to: '目標地址',
			value: '金額',
			calldata: '呼叫資料',
			selector: '函式選擇器',
			verifying: '驗證合約',
			domain: '簽名域名稱',
			primaryType: '主要型別',
			separator: '簽名域雜湊（Domain Hash）',
			messageHash: '訊息雜湊',
			digest: '簽名摘要',
			digestPrefixed: '簽名摘要（錢包加上訊息前綴時）',
			digestRaw: '簽名摘要（錢包依原樣簽署這些位元組時）',
			entryPoint: 'EntryPoint',
			nonce: 'Nonce',
			data: '簽署的資料',
			callTo: '目標地址',
			callValue: '金額'
		},
		/** A batch's call, before its row's label ("第 2 個呼叫 · 目標地址"). */
		compareCall: (n: number) => `第 ${n} 個呼叫`,
		compareUpgrade:
			'如果錢包說要把你的帳戶切換成智能帳戶，那是它執行這批呼叫的方式：這是對你帳戶的另一項變更，不屬於這筆請求。',
		notSet: '未設定'
	},
	report: {
		stale: '這個結果產生之後，請求或設定已經變更。請重新檢查以更新結果。',
		classification: '分類',
		classificationPrefix: '分類：',
		copyLink: '複製連結',
		linkCopied: '已複製連結',
		atBlock: (n: string) => `依歷史區塊 ${p.number(Number(n))} 模擬`,
		atTx: (hash: string) =>
			`依交易 ${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash} 執行前一刻的狀態模擬`,
		atClear: '清除歷史區塊，改用最新狀態重新執行',
		sections: '報告各段落',
		part: {
			signing: '你要簽署什麼',
			sent: '送出的是什麼',
			now: '現在會做什麼',
			later: '之後讓別人能做什麼',
			unknown: '仍然未知的部分',
			evidence: '證據'
		},
		nextShare: (n: number) => `以下 ${n} 項：`,
		stillChecking: (sections: string[]) =>
			`仍在檢查：${sections.join(' · ')}。各段落會在取得結果後陸續補上。`,
		factsFromRequest: '從請求讀出的事實',
		whatIsSigned: '簽署的內容',
		notComputed: '未計算（見下方）。',
		descriptorSays: 'ERC-7730 描述檔的說法',
		noRendering: '沒有呈現結果。',
		seeWhy: '到證據中查看原因',
		inferences: '推斷（不確定）',
		effects: '效果（請求會做什麼）',
		simulation: '模擬',
		nowEmpty:
			'這份報告沒有列出效果，也沒有模擬這個請求。這不代表它什麼都不做：請看仍然未知的部分。',
		permissions: '授予的權限',
		noneInterpreted: '未能解讀出任何一項：請看下方無法確定的內容。',
		chainShows: '鏈上關於這個簽名的資訊',
		hooks: '訂單 app data 列出的 Hook',
		hookBefore: '成交之前：',
		hookAfter: '成交之後：',
		hookLine: (gas: string) => `Gas 上限 ${gas}；呼叫資料`,
		hookFrom: (dapp: string) => `；來自 ${dapp}`,
		risks: '潛在風險',
		noRisks: '目前沒有發現。這不代表這個請求是安全的。',
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'目前尚未列出潛在風險。',
				notFinished.length ? `尚未完成：${notFinished.join('；')}。` : '',
				notChecked.length ? `未檢查：${notChecked.join('；')}。` : '',
				'這不代表這個請求是安全的。'
			]
				.filter(Boolean)
				.join(''),
		unknownLede:
			'這份報告中所有無法確定的內容，都從各段落彙整到這裡。每一項也都留在證據中原本的位置。',
		notFinished: '尚未完成',
		notCheckedHeading: '未檢查',
		undetermined: '未確定、無法確定或未納入模擬',
		nothingUnknown:
			'這份報告沒有任何段落標示未確定或無法確定的內容。這不代表一切都已知：請閱讀檢查範圍。',
		evidenceLede: '報告每個段落的完整內容，依核心產生的原樣呈現。上面的每一項陳述都出自其中。',
		expandAll: '全部展開',
		collapseAll: '全部收合',
		request: '請求',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				`${p.number(facts)} 項事實`,
				risks > 0 ? `${p.number(risks)} 個潛在風險` : '',
				effects > 0 ? `${p.number(effects)} 項效果` : '',
				`${p.number(inferences)} 項推斷`
			]
				.filter(Boolean)
				.join(' · '),
		showInEvidence: '在證據中查看：',
		notRun: {
			noChainChecked: '未檢查：請求沒有指定鏈。',
			noChainRendered: '未呈現：請求沒有指定鏈。',
			noChainSimulated: '未模擬：請求沒有指定鏈。',
			noChainRead: '未讀取：請求沒有指定鏈。',
			skippedSimulation: (why: string) => `未模擬：${why}。`,
			skippedChain: (why: string) => `未讀取：${why}。`,
			hint: '在上方輸入鏈 ID，再重新檢查。',
			hintEmbed: '請隨請求一併傳入鏈 ID。'
		},
		panel: {
			signature: '這個簽名允許什麼',
			simulation: '模擬',
			chain: '從鏈上讀取',
			appData: '訂單的 app data',
			readable: (title: string) => `ERC-7730 · ${title}`
		}
	},
	findings: {
		risks: '潛在風險',
		noRisks: '目前沒有發現。這不代表這個請求是安全的。',
		effects: '效果（請求會做什麼）',
		inferences: '推斷（不確定）',
		factsContract: '這個合約已確立的事實',
		factsDescriptor: '關於描述檔的事實',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				`${p.number(facts)} 項事實`,
				risks > 0 ? `${p.number(risks)} 個潛在風險` : '',
				inferences > 0 ? `${p.number(inferences)} 項推斷` : ''
			].filter(Boolean),
		notCheckedContract: '未檢查：請求沒有指定鏈。在上方輸入鏈 ID，再重新檢查。',
		notRenderedReadable: '未呈現：請求沒有指定鏈。在上方輸入鏈 ID，再重新檢查。',
		readableMeta: (intent: string) => `「${intent}」· 描述檔的說法`,
		noRendering: '沒有呈現結果'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'簽署的內容',
				grants > 0 ? `${p.number(grants)} 項權限` : '',
				chain ? '從鏈上讀取' : '',
				appData ? '訂單的 app data' : '',
				unknowns ? '無法確定的內容' : ''
			].filter(Boolean),
		signed: '簽署的內容',
		notComputed: '未計算（見下方）。',
		grants: '授予的權限',
		noneInterpreted: '未能解讀出任何一項：請看下方無法確定的內容。',
		risks: '潛在風險（從訊息中讀出）',
		noRisks: '訊息中沒有發現。這不代表簽署它是安全的。',
		chain: '從鏈上讀取（未經證實）',
		notRead: (why: string) => `未讀取：${why}。`,
		chainFindings: '鏈上關於這個簽名的資訊',
		nothingStops: '沒有找到任何會讓它無法被使用的狀況。',
		appData: '訂單的 app data（簽名中的 appData 雜湊所指的文件）',
		askedOutside: '向外部查詢取得',
		before: '成交之前',
		after: '成交之後',
		appRisks: '潛在風險（從 app data 中讀出）',
		undetermined: '未確定',
		effects: '被授權呼叫的效果（說明它會做什麼，本身不是風險）',
		unknowns: '這裡無法確定的內容',
		nothingListed: '沒有列出任何項目。'
	},
	simulation: {
		notSimulated: '未模擬',
		notSimulatedNoChain: '未模擬：沒有指定鏈',
		skipped: (why: string) => `未模擬：${why}。`,
		noChain: '未模擬：請求沒有指定鏈。在上方輸入鏈 ID，再重新檢查。',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'執行情形',
				`${p.number(observed)} 項餘額變化`,
				`${p.number(movements)} 個代幣事件`,
				storage > 0 ? `${p.number(storage)} 項儲存變化` : '',
				created > 0 ? `建立了 ${p.number(created)} 個合約` : ''
			]
				.filter(Boolean)
				.join(' · '),
		howItRan: '執行情形',
		problems: '觀察到的問題',
		noProblems: '這次執行沒有觀察到。',
		observed: '餘額變化（在模擬狀態中觀察到）',
		noObserved: '沒有觀察到餘額變化。',
		movements: '代幣轉移（依代幣自己發出的事件）',
		noMovements: '沒有標準的代幣事件。',
		storage: '儲存變化（在模擬狀態中）',
		created: '建立的合約（依模擬的執行）',
		heuristics: '經驗法則提示（值得留意的模式，不是結論）',
		noHeuristics: '沒有符合的模式。這不代表這個請求是安全的。',
		unsupported: '未模擬或以近似方式處理的部分',
		noUnsupported: '除了下方說明的限制，沒有其他。',
		inferences: '假設，以及模擬無法保證的事',
		col: {
			account: '帳戶',
			asset: '資產',
			change: '變化',
			readFrom: '讀取來源',
			event: '事件',
			from: '從',
			to: '到',
			amount: '數量',
			slot: '儲存槽',
			before: '之前',
			after: '之後',
			holds: '存放的內容',
			address: '地址',
			how: '方式',
			result: '結果'
		},
		you: '（你）',
		notKnown: '未知',
		notDerived: '未推導',
		token: '代幣',
		from: '從',
		to: '到',
		more: '儲存變化與建立的合約，見模擬的證據'
	},
	args: {
		standing: {
			Reproduced: {
				label: '參數，以重現的 ABI 解碼',
				note: '依合約自己的型別讀出這些位元組。呼叫實際做什麼，由它的程式碼決定。'
			},
			Channel: {
				label: '參數，以原始碼來源提供的 ABI 解碼（未重現）',
				note: '型別與名稱是該來源的說法。'
			},
			Database: {
				label: '參數（假設函式就是資料庫中的這個函式簽名）',
				note: '來自 4byte，沒有參數名稱：這個選擇器可能屬於另一個函式簽名。'
			},
			ListedCode: {
				label: '參數，以 Elume 在這個地址收錄的協定介面解碼',
				note: '這裡的程式碼與該協定登記在案的一致，所以適用它的介面。'
			}
		},
		none: '沒有參數。',
		name: '名稱',
		type: '型別',
		value: '值'
	},
	rendering: {
		standing: {
			Attested: {
				label: '描述檔的說法，你信任的審計方已出具證明',
				note: '這份證明擔保的是描述檔，不是這個請求或它的結果。'
			},
			Unattested: {
				label: '預覽：描述檔的說法，沒有你信任的審計方出具證明',
				note: '任何人都能向註冊表提交描述檔。請把它當作聲明來看。'
			},
			Template: {
				label: '推斷：Elume 的 ERC-20 範本，依函式選擇器選用',
				note: '尚未確認這個合約的行為與標準代幣一致。'
			}
		}
	},
	form: {
		// Also the home page's placeholder (plain text): a word joiner keeps "EIP-" with "7702".
		request: '從錢包複製出來的交易、簽名請求或 EIP-\u20607702 授權',
		// A word joiner (U+2060) after the hyphen: a placeholder is plain text, and a CJK line may
		// otherwise break "EIP-" from "7702".
		placeholder:
			'貼上錢包要你簽署的內容（交易、簽名請求、EIP-\u20607702 授權），或交易雜湊、區塊鏈瀏覽器連結',
		local: '不連接錢包，也不需要私鑰。按下「檢查」時，請求中的地址和呼叫會送到下列服務',
		examplesLink: '看範例 →',
		/**
		 * Wallet labels as a Taiwan reader sees them (checked in each wallet's locale files, 23 Nov
		 * 2026): MetaMask's zh_TW has only 訊息 and 複製到剪貼簿 of these; MetaMask Mobile and Rainbow
		 * have no Traditional Chinese; Rabby's is zh-HK. Otherwise the English label, verbatim.
		 */
		guide: {
			ask: '怎麼從錢包複製請求？',
			sent: '已經送出了？貼上交易雜湊，或這筆交易在區塊鏈瀏覽器（Etherscan、Blockscout、OKLink……）上的頁面：Elume 會從鏈上讀取，依上鏈前一刻的狀態，或假設現在才送出，來說明這筆交易。',
			hide: '收合',
			pick: '你的錢包',
			transaction: '交易',
			signature: '簽名',
			missing: '複製內容沒有包含：',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'點右上角的滑桿圖示（「Show advanced details」）；之後的確認畫面也會維持開啟。',
						'捲動到「Data」區塊。',
						'點「Data」那一列的複製圖示：會複製完整的 calldata（MetaMask 無法解碼的呼叫，會顯示在「Hex」底下）。貼到這裡。',
						'發送目標地址：在「Interacting with」底下點那個地址，再點「複製到剪貼簿」（英文介面為「Copy address to clipboard」）。'
					],
					sig: [
						'點「訊息」（Message）那一列的複製圖示（收合時也會顯示）。',
						'結構化資料：會複製整個 EIP-712 物件（domain、types、primaryType、message）。貼到這裡。',
						'一般訊息（personal_sign）：會複製解碼後的文字，不可見字元寫成 \\uXXXX，所以不一定是原始位元組。「Sign-in request」複製的是解析後的欄位（JSON），不是原文。'
					],
					missing:
						'交易只複製出 calldata，發送目標地址和網路都不在裡面：Elume 會先請你填地址（第 4 步可以複製），再請你選網路。隨交易發送的原生代幣數量也不在裡面，這裡也沒有欄位可填：請看錢包畫面。一批呼叫的交易（EIP-7702）沒有最上層的「Data」：每個呼叫各有自己的「Data」。'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: [
						'點「Advanced details」那一列。',
						'在「Advanced details」頁面中，點「Data」那一列的複製圖示。貼到這裡。'
					],
					sig: [
						'點「Message」那一列。',
						'點「Message」頁面上方的複製圖示：結構化資料會依網站送來的原樣複製。貼到這裡。'
					],
					missing:
						'交易只複製出 calldata：Elume 會請你填發送目標地址、選網路；隨交易發送的原生代幣數量不在裡面，這裡也沒有欄位可填。EIP-7702 交易沒有「Data」那一列；一批呼叫則每個呼叫各有自己的「Data」。'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'點操作卡片右上角的「View Raw >」（繁體中文介面為「查看原始資料」）。',
						'DATA 分頁是整筆交易（chainId、from、to、value、data，以及 Rabby 設定的 nonce 和 gas）；HEX 只有 calldata。',
						'彈出視窗裡沒有複製按鈕：選取 DATA 的文字，複製後貼到這裡。'
					],
					sig: [
						'結構化資料：點「Sign Typed Data」標題旁的複製圖示，會原樣複製網站送來的內容。',
						'文字：「Sign Text」（繁體中文介面為「簽署文字」）旁的複製圖示會複製解碼後的文字；「View Raw >」→ DATA 會顯示原始參數（通常是十六進位）。',
						'貼到這裡。'
					],
					missing:
						'DATA 什麼都沒少（其中的 nonce 和 gas 是 Rabby 設定的）。只有 HEX 就只是 calldata：Elume 會再請你填發送目標地址、選網路，金額也不在裡面。'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: ['點「View Raw」。', '點 DATA 的複製圖示（整筆交易；HEX 只有 calldata），貼到這裡。'],
					sig: [
						'請求的標題是「Sign Typed Data」或「Sign Text」。',
						'點「View Raw」，再點 DATA 的複製圖示，貼到這裡。'
					],
					missing:
						'DATA 什麼都沒少（其中的 nonce 和 gas 是 Rabby 設定的）。只有 HEX 就只是 calldata：Elume 會再請你填發送目標地址、選網路，金額也不在裡面。'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'在佇列中（或在「Review details」）打開這筆交易，展開「Transaction details」。',
						'「JSON」分頁有 SafeTx 的各個欄位和複製按鈕：複製後貼到這裡。',
						'「Data」分頁列出 To、Value、Data（附複製按鈕）、Operation（「0 (call)」/「1 (delegate call)」）和 Nonce。',
						'「Hashes」分頁有「Domain hash」、「Message hash」和「safeTxHash」，都可以複製：在第 ⑤ 步核對。'
					],
					sig: [
						'鏈下訊息：點「Message:」旁的複製按鈕，貼到這裡。',
						'「SafeMessage details」會顯示「SafeMessage hash」、「Domain hash」和「Message hash」：在第 ⑤ 步核對。'
					],
					missing:
						'JSON 只有 SafeTx 的欄位：Safe 的地址和網路都不在裡面。（Safe{Wallet} 只有英文介面。）'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'打開「Data」分頁（「Overview / Details / Data」其中之一）。',
						'點「Copy」：會複製 calldata。貼到這裡。'
					],
					sig: [
						'擴充功能：點「Overview」上的複製按鈕。',
						'行動版：「Message」卡片上有「Copy」。貼到這裡。'
					],
					missing:
						'交易只複製出 calldata：Elume 會請你填發送目標地址、選網路；隨交易發送的原生代幣數量不在裡面，這裡也沒有欄位可填。Rainbow 行動版沒有可以查看交易原始 calldata 的地方。'
				}
			},
			other: {
				name: '其他錢包',
				says: [
					'這份指南只涵蓋上面這些錢包：它們的複製按鈕都已在各自的程式碼中核對過。如果你的錢包沒有辦法複製請求，Elume 就無法在你簽署之前讀到它。',
					'仍然可行的做法：交易送出之後，把它的交易雜湊，或它在區塊鏈瀏覽器上的頁面，貼到這裡。',
					'不要因為某個網站或某個人叫你這麼做，就把程式碼貼進瀏覽器的主控台：許多錢包被盜就是這樣開始的。'
				],
				docs: '給開發者：在自己的電腦上擷取請求'
			}
		},
		advanced: '進階設定',
		set: {
			chain: (id: string) => `鏈 ${id}`,
			at: '指定的狀態時間點',
			rpc: '你的 RPC',
			trust: '採信原始碼來源',
			auditors: '信任的審計方',
			appData: '訂單的 app data'
		},
		contractChecks: '合約檢查',
		at: '某個區塊的狀態，或某筆交易執行前的狀態（選填；留空則用最新狀態）',
		atPlaceholder: 'latest、區塊編號或交易雜湊',
		atByMoment: '以雜湊輸入的交易不使用這一項：由報告上方的時間點決定狀態。',
		rpc: '你在請求所屬鏈上的 RPC（選填）',
		verify: '驗證原始碼',
		verifyBrowser: '在這個瀏覽器中編譯驗證',
		verifyTrust: '否：採信 Sourcify 或 Blockscout 的驗證',
		descriptors: 'ERC-7730 描述檔',
		auditors: '你信任的審計方（地址，選填；ERC-8176）',
		auditorsHint: '預設不信任任何審計方。沒有審計方時，所有描述檔都以預覽顯示。',
		appDataLegend: 'CoW 訂單的 app data（訂單附帶的文件）',
		appData: '要求簽名的頁面若有顯示 app data 文件，可以貼在這裡（選填）',
		appDataHint:
			'只有在它的 keccak256 等於訂單簽署的 appData 時才會使用。否則只拿這個雜湊去詢問 CoW 的 API，而且只有在回傳文件的雜湊相同時才會採用。',
		inspect: '檢查',
		clear: '清除'
	},
	inspect: {
		title: '檢查簽名請求',
		metaTitle: '檢查簽名請求 · Elume',
		badLink: '這個連結裡的請求無法讀取：#r= 後面的部分已損壞或被截斷。請直接貼上請求本身。',
		description:
			'貼上簽名請求，看看它會做什麼、讓別人能做什麼，以及還有哪些未知；每項陳述都標明是怎麼得知的。'
	},
	privacy: {
		metaTitle: '你的資料去了哪裡 · Elume',
		title: '你的資料去了哪裡',
		description:
			'檢查請求時，哪些內容只留在你的瀏覽器裡，以及頁面或伺服器會連線到哪些服務、各自送出什麼。',
		lede: 'Elume 從不連接你的錢包，也從不需要你的私鑰。你貼上的內容，在按下「檢查」之前只留在這個頁面裡；按下之後，內容中寫到的地址和呼叫會被送出，用來讀取鏈上資料、合約和清單。誰會收到什麼：',
		summary: (data: string) => [
			'按下「檢查」之前，Elume 的頁面統計（tj.appsdata.org）：你開啟的每個頁面記一筆瀏覽（頁面網址不含 # 之後的部分、標題、來源網頁、語言、螢幕尺寸），從不包含你貼上的內容。開關在下方。',
			'按下「檢查」時，Elume 的中繼（本站，轉送給 Alchemy）：相關地址的鏈上讀取，以及模擬用的整筆交易（from、to、value、呼叫資料）；如果貼上的是交易雜湊，就送出這個雜湊。',
			'按下「檢查」時，Sourcify 和 Blockscout：相關的地址（用來查合約原始碼、名稱、地址概況）；GoPlus：開關開啟時，報告中提到的最多四個地址。',
			`按下「檢查」時，${data}：鏈 ID 和代幣地址（用來查名稱、圖示）；你保持開啟的清單（GitHub、Uniswap）會整份下載，每天最多一次，不含請求的任何內容。`,
			'只有在你要求時：白話說明（openrouter.ai，經由 Elume 的伺服器）和登入（sub3.dev）。完整的主機清單在本頁最後。'
		],
		analytics:
			'流量統計（Rybbit，位於 `tj.appsdata.org`）只在 elume.dev 上載入，絕不在 `/embed` 中載入，而且設定成只計算頁面瀏覽：Elume 載入前會先核對這項設定，不符合就不載入。工作階段錄製已在 script 標籤中關閉，也會被頁面的安全政策擋下。這段指令碼會在這個瀏覽器裡存放一個隨機訪客 ID（localStorage 的 `rybbit-visitor-id`）。瀏覽器送出全球隱私控制（GPC）或「不要追蹤」（DNT）訊號時，什麼都不會載入；否則若要在這個瀏覽器中停用，關閉下方的開關即可。',
		countViews: '在 Elume 的統計中計入我的頁面瀏覽（這個瀏覽器）',
		countViewsOff: '已關閉：從現在起，這個瀏覽器不會再送出頁面瀏覽紀錄。',
		staysTitle: '留在頁面裡的',
		stays: [
			'報告在這個瀏覽器中算出。你貼上的內容只留在這個分頁裡（重新整理後還在，關閉分頁就消失）。',
			'報告連結（`/inspect#r=…`）把請求放在 `#` 後面：瀏覽器從不會把這一段送到任何伺服器。',
			'Elume 從不需要你的私鑰或助記詞，檢查時也不會要求錢包做任何事。登入（選用）只需簽署一則訊息。',
			'這個瀏覽器會把你的時區存在一個 cookie 中（`elume.tz`，只有時區名稱，例如 `Asia/Taipei`），隨每次頁面請求送出，讓伺服器寫出的時間是你所在時區的時間。你選擇的語言會存在 localStorage（`elume.lang`），只用來讓網站不再提示切換語言。'
		],
		rpcTitle: '讀取鏈上資料',
		rpc: '為了讀取鏈上資料，頁面會把這次呼叫（發送方、接收方、金額、呼叫資料）送到 RPC 節點：預設是 Elume 的中繼；如果你在「進階設定」中設定了自己的節點，會先詢問它，它失敗時再依序詢問 Elume 的中繼和公開節點。',
		ownRpc: '先詢問你自己的 RPC 節點',
		listsTitle: '地址清單與 GoPlus',
		listsLede:
			'這些開關套用到這個瀏覽器中的每一次檢查，也存在這個瀏覽器裡（localStorage）。清單會整份下載，最多一天一次：清單的主機看得到你的 IP 地址，看不到這個請求的任何內容；關閉的清單不會下載，報告也不會用它核對地址。',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: '代幣清單，由 Uniswap Labs 發布：標示代幣的符號與小數位數。來自 tokens.uniswap.org。'
			},
			'safe-deployments': {
				name: 'Safe 部署清單',
				what: '允許清單，由 Safe 發布：Safe 自家合約的地址。來自 GitHub。'
			},
			'uniswap-deployments': {
				name: 'Uniswap 部署清單',
				what: '允許清單，由 Uniswap Labs 發布：Uniswap 在各條鏈上的合約。來自 GitHub，鏈 ID 寫在檔名裡。'
			},
			ofac: {
				name: 'OFAC 制裁名單',
				what: '封鎖清單，由 0xB10C 發布：受制裁的地址，每晚依美國財政部的名單產生。來自 GitHub。'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: '封鎖清單，由 ScamSniffer 發布：被回報為詐騙的地址；這個檔案自 2024 年 2 月起就沒有更新。來自 GitHub。'
			}
		},
		goplus: {
			name: 'GoPlus 地址安全',
			what: '一個不公開原始碼的服務，不需要金鑰就能查詢；它的回覆會以 GoPlus 的說法呈現。預設開啟。',
			sent: '開啟時，每個要查詢概況的地址都會連同鏈 ID 送到 GoPlus（api.gopluslabs.io）：報告摘要提到的地址，以及受限 Seaport 訂單的 zone，每次檢查最多四個；絕不會送出簽署者自己的帳戶，也絕不會送出合約的部署者。'
		},
		tokenList: {
			label: '你自己的代幣清單',
			hint: '一個指向 Uniswap Token Lists 格式清單的 https 網址。你的瀏覽器最多一天下載一次；它的主機看得到你的 IP，看不到請求的任何內容。',
			invalid: '沒有儲存：網址必須以 https:// 開頭，並包含主機名稱。',
			save: '儲存',
			remove: '移除'
		},
		profiles:
			'地址概況沒有開關：每個要查詢概況的地址會送到該鏈的 Blockscout 執行個體，每個要查詢概況的合約會送到 Sourcify（見下表）。',
		saved: '已儲存，從下一次檢查開始套用。',
		hostsTitle: '網站或一次檢查可能連線的所有服務',
		hosts:
			'與伺服器在 `/api/v1/config` 公布的是同一份清單（那裡是英文）：程式碼裡只維護這一份，並以引擎實際連線的主機做過測試。',
		cols: { host: '主機', use: '用途', sends: '送出的內容', when: '何時、從哪裡送出' },
		side: {
			browser: '你的瀏覽器',
			server: 'Elume 的伺服器',
			both: '你的瀏覽器或 Elume 的伺服器'
		},
		aiTitle: '「用白話說明」',
		ai: (provider: string, writer: string, verifier: string) =>
			`「用白話說明」會把報告（其中包含你的地址和呼叫資料）送到 Elume 的伺服器，再由伺服器透過 ${provider} 交給撰寫說明的模型（${writer}）和核對說明的模型（${verifier}）。`,
		aiOff: '這台伺服器沒有提供白話說明。',
		aiUnknown: '無法取得伺服器的設定，所以這裡無法說明「用白話說明」使用哪些模型。',
		aiCache:
			'核對通過的說明句子會在伺服器上快取最多 7 天，以證據的雜湊值為索引，不含任何帳號身分。',
		csp: '頁面的內容安全政策（CSP）並沒有限制連線到這些主機：這裡說的是頁面會做什麼，而不是它被禁止做什麼。'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: '無上限代幣授權',
				blurb: 'Curve 前端遭劫持期間（2022 年 8 月）被簽署的 USDC approve，依鏈上目前的狀態模擬。'
			},
			'permit2-approve': {
				title: '對未知地址的 Permit2 授權',
				blurb: '對 USDC 的 Permit2.approve：額度最大、永不到期，授權給一個測試地址。'
			},
			'uniswapx-order': {
				title: 'UniswapX 訂單',
				blurb: '一筆真實的 V2 荷蘭式拍賣訂單，透過 Permit2 簽署，已在主網成交。'
			},
			'cow-hooks': {
				title: '附 Hook 的 CoW 訂單',
				blurb: '一筆真實的 CoW Protocol 訂單，它的 app data 列出了 Hook；文件依雜湊取得。'
			},
			eip7702: {
				title: 'EIP-7702 委託',
				blurb: '一個帳戶把程式碼委託給一個 29 位元組的合約，依這筆交易在區塊中的位置模擬。'
			},
			userop: {
				title: 'ERC-4337 使用者操作',
				blurb: '一個智能帳戶發送 USDC，但附上的簽名不被該帳戶接受。'
			},
			'safe-multisend': {
				title: 'Safe 交易',
				blurb:
					'一筆真實的 Safe{Wallet} 批次交易（MultiSend），依擁有者簽署時的樣子，從它在主網上的執行重建。'
			},
			'personal-sign': {
				title: '以太坊登入（Sign-In with Ethereum）',
				blurb: '一則 personal_sign 登入訊息（EIP-4361 格式）。'
			}
		}
	},
	landing: {
		metaTitle: 'Elume · 看懂你要簽署的內容',
		description:
			'Elume 說明以太坊簽名請求，每句話都標明依據：你簽署的是什麼、它讓別人能做什麼，還有哪些未知。Elume 不會替你判斷該不該簽。',
		title: '看懂你要簽署的內容。'
	},
	ai: {
		auto: '自動說明',
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? '已自動說明' : 'AI 說明已自動執行'}${billed && n ? `；只有產生說明時才會用掉 ${p.number(n)} 點` : ''}`,
		askEachTime: '改成每次先問我',
		dismiss: '繼續自動說明（隱藏這則提示）',
		no: '不用',
		gate: {
			line: (n: number | null) =>
				n ? `AI 說明需要登入 · 每筆請求 ${p.number(n)} 點` : 'AI 說明需要登入',
			go: '登入並說明',
			details: '詳細資訊',
			points: [
				'用錢包在 sub3.dev 簽署一則登入訊息，不需要任何費用',
				'這份報告（含你的地址）會送到 Elume 和 AI 模型',
				'瀏覽器中的其他功能都免費，不需要登入'
			],
			privacy: '你的資料去了哪裡'
		},
		costTag: (n: number) => `${p.number(n)} 點`,
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) =>
			`送出的內容：這份報告，其中包含你的地址和呼叫資料（絕不包含你的私鑰）。它會先送到 Elume 的伺服器，再${ai?.provider ? `透過 ${ai.provider} ` : ''}交給撰寫說明的模型${ai?.writer ? `（${ai.writer}）` : ''}和核對說明的模型${ai?.verifier ? `（${ai.verifier}）` : ''}。`,
		sendGo: '送出並說明',
		signin: {
			what: '登入透過 sub3.dev（Elume 使用的登入與付款服務）：錢包會顯示一則登入訊息讓你簽署（這則訊息你可以先貼到這裡檢查）。登入不需要任何費用。',
			window: '按鈕會在 sub3.dev 開啟新視窗。登入後回到這裡，說明就會開始。',
			cost: (n: number) =>
				`用白話說明一筆請求會用掉 ${p.number(n)} 點（訂閱方案會提供點數）；沒有產生說明就不扣點。`,
			free: '在瀏覽器中檢查請求免費，也不需要登入。',
			go: '用 sub3 登入並說明',
			back: '已用 sub3 登入，正在說明。'
		},
		cancel: '取消',
		waiting: '正在等待報告完成……',
		noPoints: '點數已用完。你可以購買點數包，或等方案進入下一個週期。',
		noPlan: (frozen: number) =>
			`你目前沒有有效的訂閱方案：點數必須搭配方案使用，請先訂閱。${frozen > 0 ? `訂閱後，你的 ${p.number(frozen)} 點就能再次使用。` : ''}`,
		subscribe: (price: string) => `訂閱 · 每月 ${price}`,
		buy: (price: string) => `購買點數包 · ${price}`,
		yourAccount: '你的帳號',
		tooMany: (seconds?: number) =>
			seconds ? `請求次數太多，請在 ${p.number(seconds)} 秒後再試。` : '請求次數太多，請稍後再試。',
		notConfigured: '這台伺服器目前不提供白話說明。',
		noAnswer: 'Elume 的伺服器沒有回應，請檢查網路連線。',
		retry: '再試一次',
		ownWording: '報告原文',
		recorded: '這段 AI 說明是和案例一起記錄的',
		cost: (n: number) =>
			`說明一筆請求會用掉 ${p.number(n)} 點；沒有產生說明就不扣點。一天內再看同一筆請求，會顯示上次的結果，不扣點。`,
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? '這筆請求在過去 24 小時內已經計過點數，這次不扣點。'
				: c.kind === 'plan' || c.kind === 'pack'
					? `已從${c.kind === 'plan' ? '方案' : '點數包'}用掉 ${p.number(c.points)} 點${typeof c.left === 'number' ? `，剩下 ${p.number(c.left)} 點` : ''}。`
					: ''
	},
	sandbox: {
		badge: '沙箱——測試幣',
		hint: '計費使用 sub3 的沙箱：Arc 測試網上的測試 USDC'
	},
	account: {
		metaTitle: '帳號 · Elume',
		title: '帳號',
		lede: '在瀏覽器中檢查免費，也不需要帳號：貼上請求、完整報告、模擬、證據、深層連結和嵌入。帳號只用於白話說明和 HTTP API。',
		yours: '你的帳號',
		unavailableTitle: '這裡無法使用',
		unavailable: '這台伺服器沒有設定帳號功能。檢查請求不需要帳號：',
		inspectLink: '檢查一個請求',
		offTitle: '這台伺服器已關閉計費',
		off: '本機開發環境：API 和說明都開放使用，以固定的開發用身分執行。',
		signInTitle: '登入',
		signInText:
			'sub3 是 Elume 使用的登入與付款服務。在那裡登入本身就是一次簽署：錢包會顯示一則登入訊息，你可以先把它貼到這裡檢查。不會產生交易、不需要費用，Elume 也絕不會看到任何私鑰。登入狀態會在這個瀏覽器中保留最多七天。',
		signIn: '用 sub3 登入',
		freeNote: '在瀏覽器中檢查免費，不必登入；AI 說明和透過 API 檢查會用到點數。',
		signedIn: '已登入',
		confirming: '正在向伺服器確認地址……',
		validUntil: (when: number) => `登入狀態有效至 ${d.time(when)}。`,
		refresh: '重新整理',
		signOut: '登出',
		plan: '方案與點數',
		activeUntil: (end: number) => `有效至 ${d.day(end)}`,
		ended: (end: number) => `已於 ${d.day(end)} 結束`,
		noPlan: '沒有方案。',
		balance: (n: number) => `剩下 ${p.number(n)} 點`,
		planPart: (n: number, end: number | null) =>
			`其中 ${p.number(n)} 點是這個週期的方案點數，${end ? `將於 ${d.day(end)}到期` : '會在週期結束時到期'}。`,
		frozen: (n: number) => `另有 ${p.number(n)} 點，訂閱方案後即可使用。`,
		rule: (n: number) =>
			`在瀏覽器中檢查不會用到點數。用 AI 說明一筆請求會用掉 ${p.number(n)} 點，透過 API 檢查一筆請求也一樣。一天內再看同一筆請求，會給你上次的結果，不扣點；若要重新計算，會再用掉 ${p.number(n)} 點。失敗時不扣點。`,
		autoExplain: (n: number) => `報告開啟時自動用 AI 說明（每筆請求 ${p.number(n)} 點）`,
		pending: '有一筆付款仍在確認中。',
		buyTitle: '方案與點數包',
		buyText: (sandbox: boolean) =>
			`透過 sub3 代管的結帳頁面以 USDC 付款${sandbox ? '（在測試網上，使用測試 USDC）' : ''}。付款在鏈上確認後，Elume 就會加入點數。`,
		planEyebrow: '方案',
		planPoints: (n: number) => `每個週期 ${p.number(n)} 點`,
		packEyebrow: '點數包',
		perMonth: '每月',
		/** A pack's title by its points (the provider's own title, in English, on hover). */
		packTitle: (n: string) => `${n} 點`,
		packNeedsPlan: '點數包用來替方案加值：請先訂閱方案。',
		renew: '續訂',
		subscribe: '訂閱',
		buy: '購買',
		freeTitle: '免費，不需要帳號',
		free: [
			'任何請求的完整報告：分類、合約與原始碼、參數、ERC-7730 描述檔、鏈上讀取、模擬，以及每一項未知。',
			'報告的深層連結（`/inspect#r=…`），以及給錢包和 dapp 使用的可嵌入報告（`/embed`）。',
			'報告在你的瀏覽器中算出，透過 RPC 節點讀取鏈上資料。API 請見開發者文件。'
		],
		docsLink: '開發者文件',
		apiError: {
			invalid_request: '伺服器不接受這個請求。',
			sign_in: '請重新登入。',
			payment_required: '這項功能需要點數。',
			not_found: '這台伺服器不提供這項功能。',
			too_large: '報告太大，無法送出。',
			rate_limited: '請求次數太多，請稍後再試。',
			not_configured: '這台伺服器不提供這項功能。',
			upstream: '伺服器依賴的服務沒有回應，請稍後再試。',
			network: '伺服器沒有回應。',
			other: (status: number) => `伺服器回應了錯誤（HTTP ${status}）。`,
			saidBy: { server: '伺服器的原話', browser: '瀏覽器的原話' }
		},
		notice: {
			expired: '你的登入已過期或失效，請重新登入。',
			explainExpired: '你的登入已過期，請重新登入後再說明。',
			invalid: '登入狀態無效，請重新登入。',
			mismatch: '無法確認這個地址的登入，請重新登入。',
			notConfigured: '這台伺服器沒有設定登入功能。',
			wrongSite: '這個連結不是通往這台伺服器的 sub3 網站。',
			confirmed: '付款已確認。',
			confirming: '已收到付款，正在等待確認……',
			stillConfirming: '仍在確認中。請一分鐘後重新整理：付款確認後會顯示在這裡。',
			closed: 'sub3 視窗在完成前就被關閉了。',
			cancelled: '已取消。',
			ignored: '已略過一個不是這個頁面發出的登入或結帳結果。',
			sub3: 'sub3 在完成前就停止了。',
			sub3By: 'sub3 的原話',
			audience: (origin: string, audience: string) =>
				`這個網址（${origin}）不是本站登入的位置；請從 ${audience} 開啟後再登入。`
		}
	},
	embed: {
		metaTitle: 'Elume 報告',
		open: '在 Elume 中開啟',
		waiting: '正在等待請求。',
		waitingHint:
			"透過 URL 片段（`#r=…`）或 `postMessage({ type: 'elume:inspect', request })` 傳入。",
		foot: '簽署前，看懂它會做什麼。'
	},
	docs: {
		metaTitle: '開發者 · Elume',
		description:
			'給 AI 代理與應用程式開發者的 Elume：HTTP API、x402 點數包、可嵌入報告、深層連結與證據模型。',
		eyebrow: '給 AI 代理與應用程式開發者',
		title: '開發者',
		lede: '同一個引擎，兩種使用方式：瀏覽器中的免費報告（也可以嵌入、用深層連結開啟），以及給 AI 代理和後端使用的 HTTP API。AI 代理只要取得一次 `/llms.txt`（英文），就能讀到以下全部內容；機器可讀的 OpenAPI 規格在 `/api/v1/openapi.json`。',
		shortcut: '在檢查頁按 ⌘/Ctrl + Enter 即可檢查。',
		server: '這台伺服器',
		billing: '計費',
		billingMode: { live: '正式', sandbox: '沙箱', off: '關閉', unconfigured: '未設定' },
		colon: '：',
		sentenceGap: '',
		aiAvailable: 'AI 說明',
		available: '可用',
		notConfigured: '未設定',
		prices: (n: number) => `價格：每筆請求 ${p.number(n)} 點`,
		notAvailable: '這裡無法使用付費 API：',
		onPage: '本頁內容',
		toc: {
			evidence: '證據模型',
			deepLink: '深層連結',
			capture: '擷取請求（開發者）',
			embed: '嵌入報告',
			api: 'HTTP API',
			x402: 'AI 代理付款（x402）',
			errors: '錯誤'
		},
		evidenceText:
			'報告是一組陳述：事實（標籤與值）和發現（標題與細節），分別歸入事實、效果、潛在風險、推斷和未知。每一項都帶有 `basis`：說明它是怎麼得知的。任何欄位都沒有安全與否的結論，也請不要自行推導。',
		evidencePoints: [
			'由強到弱：Verified、Rpc、Claim、Simulated、Inference、Inconclusive。建立在多項依據上的陳述，以其中最弱的一項計。',
			'仍在執行的段落是 pending；pending、略過或未檢查的部分都是未確定，絕不是「沒有」。',
			'每份報告還帶有 `gist`：核心自己整理的簡短清單，列出請求會做什麼、允許什麼；每一項都重述報告中的一項陳述，並附上那項陳述的依據。',
			'還有 `brief`：以資料形式呈現的白話解讀，每一行是一個 id，帶有依角色標記的槽位和條件。一行的每個條件都要顯示，否則就不要顯示這一行。每個 id 的槽位與條件：`/api/v1/brief-table.json`。',
			'AI 說明是一種重述：每一句都引用證據編號（`E1`、`E2`……，來自 `evidence`），帶有其中最弱的依據；沒有引用任何證據或做出判斷的句子會被刪除。'
		],
		deepLinkText:
			'直接連結到一份報告：`/inspect#r=<base64url JSON>`，內容為 `{ request, chain?, at?, appData? }`。片段本身絕不會送到伺服器；報告由訪客的瀏覽器算出，讀取鏈上資料時會把呼叫和地址送到 RPC 節點（預設是 Elume 的中繼）和公開的註冊表。在路徑前加上語言前綴即可指定語言，例如繁體中文（台灣）是 `/zh-tw/inspect#r=…`。報告上的「複製連結」會產生這種連結。',
		deepLinkCode: '產生深層連結',
		captureText:
			'給在自己電腦上測試自己網站、而錢包又無法複製請求的開發者：在那個頁面的開發者主控台中，先執行下面這一行，再點網站上的按鈕。之後網站向錢包發出的每個請求都會以 JSON 印出；把含有 eth_sendTransaction、wallet_sendCalls、eth_signTypedData_v4 或 personal_sign 的那一行貼到 Elume。只在你自己控制的網站上這麼做，也絕不要執行別人傳給你的程式碼。',
		captureCode: '記錄頁面向錢包發出的請求',
		captureCaveats: [
			'這裡顯示的是網站送出的內容，不是錢包最後要簽署的內容：錢包可能會改動 nonce 和 gas。',
			'如果什麼都沒有印出來，表示這個網站用的是另一個錢包提供者物件（EIP-6963）。',
			'「Network」（網路）分頁看不到錢包請求（它們透過頁面內的訊息傳遞）：那裡的 eth_estimateGas 或 eth_call 只是網站自己的估算。'
		],
		embedText:
			'`/embed` 是去掉網站外框的報告，供錢包或 dapp 放進 iframe。它在終端使用者的瀏覽器中算出報告（透過 RPC 節點讀取鏈上資料，預設是 Elume 的中繼），免費使用。可以透過片段（如上，`/embed#r=…`）或訊息傳入請求：',
		embedCode: '嵌入並與它通訊',
		embedTable: {
			message: '訊息',
			direction: '方向',
			body: '內容',
			toFrame: '傳給 iframe',
			fromFrame: '來自 iframe',
			inspect: '`request`（物件或原文）、`chain?`、`at?`、`appData?`、`lang?`',
			ready: '已開始監聽',
			report: '`report`：所有段落完成後，核心結果的純 JSON',
			resize: '`height`，單位為 CSS 像素'
		},
		embedNote:
			'只接受嵌入它的那個視窗傳來的訊息；第一則訊息決定它的來源（origin），`elume:report` 和 `elume:resize` 只會傳給這個來源。只透過片段傳入的請求會顯示，但不會回傳報告。加上 `?theme=light` 或 `?theme=dark` 可固定主題，加上 `?lang=zh-TW` 可指定語言。',
		apiText:
			'JSON 輸入與輸出，開放 CORS，大整數以十進位字串表示。伺服器執行的引擎與瀏覽器相同，只有兩點不同，並在 `meta` 中註明：它在伺服器上執行（`ranOn`），而且從不編譯合約原始碼：驗證採用原始碼來源的結果（`sources: "trusted-channel"`）。',
		configNoteStrong: '依伺服器設定而定。',
		configNote:
			'付費端點需要設定 sub3 計費（正式或沙箱）；否則會回傳 `503 not_configured`。關閉計費時（僅限本機開發），這些端點是開放的。說明功能還需要設定語言模型（`/api/v1/config` 中的 `ai`）。',
		endpoints: {
			endpoint: '端點',
			auth: '驗證',
			what: '用途',
			public: '公開',
			bearerOrX402: 'Bearer（x402 點數包）',
			bearer: 'Bearer',
			config: '計費模式、sub3 網站與產品、AI 是否可用、價格。',
			inspect: '單一請求的報告；加上 `explain: true` 時也附上說明，價格相同。',
			explain: '一份報告（來自瀏覽器或 inspect）的說明。證據會在伺服器上重新計算。',
			account: '方案、點數與購買連結。',
			openapi: 'OpenAPI 規格。'
		},
		inspectTitle: 'Inspect',
		inspectText:
			'選填欄位：`chain`（請求沒有指定鏈時）、`at`（`"latest"`、區塊編號或交易雜湊：該交易執行前的狀態）、`rpc`（僅限 https）、`appData`（CoW 訂單的文件，須逐位元組相同）、`auditors`（ERC-8176 審計方地址）、`explain`、`locale`。',
		request: '請求',
		deadline:
			'執行因超過截止時間而中斷時，仍會回傳 200，並附上 `meta.complete: false`，未完成的段落列在 `meta.pending` 中：它們是未確定，不是不存在。',
		explainTitle: 'Explain',
		signInTitle: '登入',
		signInText:
			'身分是一個 sub3 工作階段權杖（audience 為本站來源的 EdDSA JWT），以 `Authorization: Bearer` 送出。一般使用者從 sub3 代管的登入頁取得（帳號頁面會處理這一步）；只有錢包私鑰的 AI 代理，請依 `/llms.txt`（英文）中的無介面登入步驟操作。',
		x402Cost: (n: number) =>
			`費用：每筆請求 ${p.number(n)} 點（inspect，不論有沒有 \`explain\`；或 explain）。先使用方案的點數，再使用點數包；點數包用來替方案加值，只在方案有效時可用。執行失敗或沒有產出時不扣點。一天內再送出同一筆請求，會回傳上次儲存的結果（\`meta.stored\`），不扣點；若要重新計算，請送出 \`fresh: true\`，會再用掉 ${p.number(n)} 點。`,
		x402Steps: [
			'呼叫 API。點數不足時會回傳 `402 payment_required`：附上 `reason: "no_points"`、`purchase` 連結（sub3 提供的點數包 x402 資源）和代管的 `checkout`；沒有有效方案時，則附上 `reason: "no_plan"` 和方案的代管 `subscribe` 頁面，供真人使用。',
			'若 `pending` > 0，表示有付款仍在確認中：請等待後重試，不要重複付款。',
			'否則用 x402 用戶端（scheme `exact`）對其中一個 `purchase[].url` 發出 GET。sub3 完成結算後會回傳訂單。',
			'重送同一筆請求（`Idempotency-Key` 確保只扣一次）。Elume 會從 sub3 讀取訂單，點數只會加入一次。'
		],
		x402More: '確切的步驟、標頭和重試規則，請見 `/llms.txt`（英文）。',
		errorsShape: '`{ "error": "<給人看的>", "code": "<給程式看的>" }`',
		errorCols: { status: '狀態碼', code: '代碼', meaning: '意義' },
		errors: {
			invalid_request: '請求內容不是這個 API 能讀取的請求。',
			sign_in: '權杖缺少、已過期，或屬於其他來源。',
			payment_required:
				'沒有可用的點數：點數已用完（`no_points`），或沒有有效方案（`no_plan`）；回應中會附上可購買的項目。',
			too_large: '請求內容太大。',
			conflict: '這個帳號已經有同一筆請求在執行；請等它完成後再試。',
			rate_limited:
				'短時間內來自這個帳號或地址的請求太多（inspect 和 explain 都算）；請依 `Retry-After` 指示的秒數等待。',
			unfaithful: '沒有任何說明通過證據查核。不扣點。',
			not_configured: '這裡尚未設定，或 sub3／模型沒有回應：結果未知，絕不代表「未付款」。'
		}
	},
	error: {
		notFoundTitle: '找不到頁面',
		notFound: '這個網址沒有頁面。',
		noCase: '這個網址沒有案例。',
		failedTitle: '無法顯示這個頁面',
		failed: '顯示時發生錯誤，請重新整理頁面再試一次。',
		status: (code: number) => `錯誤 ${code}`,
		metaTitle: (title: string) => `${title} · Elume`,
		inspect: '檢查一個請求',
		cases: '瀏覽案例'
	}
};
