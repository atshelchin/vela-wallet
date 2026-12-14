/**
 * 繁體中文（香港）介面文字。鍵必須與 en.ts 完全相同（類型 `Messages` 會檢查）。
 * 用詞依照 docs/locales/style/zh-HK.md：書面語、香港用詞，稱讀者為「你」。
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import type { Messages, TemplateWords } from './en.ts';
import { dateFor, pluralFor } from './format.ts';

const p = pluralFor('zh-HK');
const d = dateFor('zh-HK');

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

const templates: Record<GistKind, Template> = {
	Send: simple('發送', '−'),
	Receive: simple('收到', '+'),
	Allow: simple('授權'),
	AllowOnce: simple('一次性授權'),
	AllowAll: simple('全部授權'),
	Revoke: simple('撤銷授權'),
	Order: (i, w) => [
		action('掛單兌換'),
		...rowLine(i.amount?.at_most ? '最多付出' : '付出', i, w),
		...(i.counter
			? rowLine(
					`${i.counter_for_all ? '合共' : ''}${i.counter.amount?.at_least ? '至少收到' : '收到'}`,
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
	Call: simple('調用'),
	NoMovement: simple('沒有資產轉移'),
	Hook: simple('執行調用'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('兌換'),
		...rowLine('付出', i, w),
		...(i.counter ? rowLine('收到', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [{ line: 'caption' as const, parts: [{ t: 'note' as const, text: '按目前鏈上狀態模擬' }] }]
			: []),
		...boundRow(i, i.counter_min, '至少收到', w),
		...boundRow(i, i.counter_quoted, '報價', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [
							{
								t: 'note' as const,
								text: `* 假設這個數值以 ${i.counter?.asset?.symbol ?? ''} 為單位`
							}
						]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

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

export const ZH_HK: Messages = {
	meta: {
		originalShort: '原文',
		original: '原文（英文）',
		language: '語言',
		offer: '以繁體中文（香港）閱讀本頁',
		offerDismiss: '不用了，謝謝'
	},
	common: {
		// 「複製 0x740c…」「複製連結」：拉丁字母或數字前留一個空格，中文前不留。
		copy: (what: string) => `複製${/^[\w(]/.test(what) ? ' ' : ''}${what}`,
		copied: (what: string) => `已複製${/^[\w(]/.test(what) ? ' ' : ''}${what}`,
		copyFailed: '未能複製：瀏覽器拒絕存取剪貼板',
		value: '值',
		address: '地址',
		token: '代幣',
		account: '帳戶',
		callData: '調用數據',
		hookTarget: 'Hook 目標',
		slot: '儲存槽',
		code: '程式碼',
		link: '連結',
		none: '沒有。',
		enlargeIcon: '放大圖示',
		close: '關閉',
		whole: '全文',
		less: '收起',
		escapes: '含不可見字元，已顯示為轉義序列',
		blankLines: (n: number) => `［此處收起了 ${n} 個空行］`,
		blankSpaces: (n: number) => `［此處收起了 ${n} 個空格］`,
		foldedAttempts: '查詢過的節點都未能完成',
		foldedDetail: '技術細節',
		you: '你'
	},
	nav: {
		skip: '跳至主要內容',
		home: 'Elume 主頁',
		main: '主選單',
		inspect: '檢查',
		docs: '開發者',
		account: '帳戶',
		accountOf: 'Elume 帳戶：',
		theme: (which: 'system' | 'light' | 'dark') =>
			`主題：${{ system: '跟隨系統', light: '淺色', dark: '深色' }[which]}。切換主題`,
		footer: '頁尾',
		principle: '簽署之前，看清它會做什麼。'
	},
	basis: {
		tag: {
			Verified: '已核實',
			Rpc: '節點所報，未經核實',
			Claim: '聲明',
			Simulated: '模擬',
			Inference: '推斷',
			Inconclusive: '未能確定'
		},
		short: {
			Inconclusive: '未能確定'
		},
		meaning: {
			Verified: '由 Elume 自行計算或核對：來自請求本身，或來自已核對的數據（哈希、解碼、編譯）。',
			Rpc: '節點就鏈上狀態作出的回應，未經核實：節點可能出錯，也可能提供不實資料。',
			Claim:
				'第三方的說法：源代碼來源、描述檔案註冊表、代幣自己發出的事件。Elume 照其說法採用，未經核實。',
			Simulated:
				'在指定區塊的狀態上以 revm 執行請求所觀察到的結果：只反映這些條件下的結果，並非保證。',
			Inference: 'Elume 按數據結構、選擇器或慣例作出的解讀，本身並不確定，因此會如實標明。',
			Inconclusive: 'Elume 未能確定，並附上原因。未能確定絕不等於「沒有」。'
		}
	},
	kind: {
		Transaction: '交易',
		'Batch of calls (EIP-5792)': '一批調用',
		'Typed data (EIP-712)': '結構化訊息（EIP-712）',
		'Message (personal_sign)': '訊息（personal_sign）',
		'Raw signature (eth_sign)': '原始簽名（eth_sign）',
		'ERC-4337 user operation': '用戶操作（ERC-4337）',
		'EIP-7702 authorization': 'EIP-7702 委託授權'
	},
	chain: (id: string) => `鏈 ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `${p.number(n)} 項`,
		unlimited: '無上限',
		never: '永不到期',
		usable: (when: string) => `簽名可用至 ${when}`,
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
		notReduced: 'Elume 未能把這項請求歸納為一個簡單動作',
		editRequest: '編輯請求',
		copyAddress: (address: string) => `複製地址 ${address}`
	},
	amount: {
		what: '數額',
		copy: (value: string) => `複製 ${value}`
	},
	identity: {
		KnownProtocol: 'Elume 以這個名稱收錄的地址',
		ContractName: '合約本身的名稱，來自其已驗證源代碼',
		Ens: '這個地址對應的 ENS 名稱',
		SelfDeclared: '合約自稱的名稱：任何人都可以取任何名稱',
		ExplorerName: '區塊鏈瀏覽器為這個地址標示的名稱：這是瀏覽器的說法，Elume 未有核實',
		unnamed: '未命名'
	},
	details: {
		compare: '與錢包核對',
		compareLede:
			'錢包的確認畫面應顯示與下列完全相同的值。網站有可能讓 Elume 看到一項請求，交給錢包的卻是另一項：只要有一個值不同，就會露出破綻。',
		compareTechnical:
			'如錢包亦會顯示技術欄位（例如 MetaMask 的進階詳情、Rabby 的 View Raw，或硬件錢包的螢幕），這些欄位亦必須相符：',
		compareKey: {
			network: '網絡',
			from: '簽署人',
			to: '目標地址',
			value: '金額',
			calldata: '調用數據',
			selector: '函數選擇器',
			verifying: '驗證合約',
			domain: '簽名域名稱',
			primaryType: '主類型',
			separator: '簽名域哈希（Domain Separator）',
			messageHash: '訊息哈希',
			digest: '簽名摘要',
			digestPrefixed: '簽名摘要（如錢包加上訊息前綴）',
			digestRaw: '簽名摘要（如錢包按原樣簽署這些字節）',
			entryPoint: 'EntryPoint',
			nonce: 'Nonce',
			data: '簽署的數據',
			callTo: '目標地址',
			callValue: '金額'
		},
		/** 一批調用中的第幾個調用，放在行標籤前（「調用 2 · 目標地址」）。 */
		compareCall: (n: number) => `調用 ${n}`,
		/** 一批調用的行下面：錢包的升級提示是什麼意思。 */
		compareUpgrade:
			'如錢包表示會把你的帳戶切換為智能帳戶，那是錢包執行這批調用的方式，屬於對你帳戶的另一項改動，並不包括在這項請求之內。',
		notSet: '未設定'
	},
	report: {
		stale: '這個結果產生後，請求或設定已有改變。請重新檢查以更新結果。',
		classification: '分類',
		classificationPrefix: '分類：',
		copyLink: '複製連結',
		linkCopied: '已複製連結',
		atBlock: (n: string) => `按歷史區塊 ${p.number(Number(n))} 的狀態模擬`,
		atTx: (hash: string) =>
			`按交易 ${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash} 執行前一刻的狀態模擬`,
		atClear: '清除歷史區塊，按最新狀態重新執行',
		sections: '報告各部分',
		part: {
			signing: '你要簽署的是什麼',
			sent: '發出的是什麼',
			now: '這項請求現在會做什麼',
			later: '日後讓別人可以做什麼',
			unknown: '還有什麼未能確定',
			evidence: '證據'
		},
		nextShare: (n: number) => `以下 ${p.number(n)} 項：`,
		stillChecking: (sections: string[]) =>
			`仍在檢查：${sections.join(' · ')}。各部分會在取得結果後陸續顯示。`,
		factsFromRequest: '從請求讀取的事實',
		whatIsSigned: '簽署的是什麼',
		notComputed: '未有計算（見下文）。',
		descriptorSays: 'ERC-7730 描述檔案的說法',
		noRendering: '沒有呈現結果。',
		seeWhy: '在證據中查看原因',
		inferences: '推斷（不確定）',
		effects: '效果（請求會做什麼）',
		simulation: '模擬',
		nowEmpty:
			'這份報告沒有列出任何效果，也沒有為這項請求提供模擬。這並不表示這項請求不會做任何事：請查看還有什麼未能確定。',
		permissions: '授予的權限',
		noneInterpreted: '未有解讀：見下方無法確定的內容。',
		chainShows: '鏈上數據顯示這個簽名的情況',
		hooks: '訂單 app data 列出的 Hook',
		hookBefore: '成交之前：',
		hookAfter: '成交之後：',
		hookLine: (gas: string) => `Gas 上限 ${gas}；調用數據`,
		hookFrom: (dapp: string) => `；來自 ${dapp}`,
		risks: '潛在風險',
		noRisks: '現階段未有發現。這並不表示這項請求是安全的。',
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'目前尚未列出任何潛在風險。',
				notFinished.length ? `尚未完成：${notFinished.join('；')}。` : '',
				notChecked.length ? `未檢查：${notChecked.join('；')}。` : '',
				'這並不表示這項請求是安全的。'
			]
				.filter(Boolean)
				.join(''),
		unknownLede: '報告中所有未能確定的內容，都從各部分匯集於此；每一項亦保留在證據中原來的位置。',
		notFinished: '尚未完成',
		notCheckedHeading: '未檢查',
		undetermined: '尚未確定、未能確定或未納入模擬',
		nothingUnknown:
			'這份報告沒有任何部分標示為尚未確定或未能確定。這並不表示一切都已知：請閱讀適用範圍。',
		evidenceLede: '以下是 Elume 產生的報告各部分全文；以上每一項陳述都出自其中某一部分。',
		expandAll: '全部展開',
		collapseAll: '全部收起',
		request: '請求',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				`${p.number(facts)} 項事實`,
				risks > 0 ? `${p.number(risks)} 項潛在風險` : '',
				effects > 0 ? `${p.number(effects)} 項效果` : '',
				`${p.number(inferences)} 項推斷`
			]
				.filter(Boolean)
				.join(' · '),
		showInEvidence: '在證據中查看：',
		notRun: {
			noChainChecked: '未檢查：請求沒有指明鏈。',
			noChainRendered: '未呈現：請求沒有指明鏈。',
			noChainSimulated: '未模擬：請求沒有指明鏈。',
			noChainRead: '未讀取：請求沒有指明鏈。',
			skippedSimulation: (why: string) => `未模擬：${why}。`,
			skippedChain: (why: string) => `未讀取：${why}。`,
			hint: '請在上方填入鏈 ID，然後重新檢查。',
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
		noRisks: '現階段未有發現。這並不表示這項請求是安全的。',
		effects: '效果（請求會做什麼）',
		inferences: '推斷（不確定）',
		factsContract: '就這個合約確立的事實',
		factsDescriptor: '關於描述檔案的事實',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				`${p.number(facts)} 項事實`,
				risks > 0 ? `${p.number(risks)} 項潛在風險` : '',
				inferences > 0 ? `${p.number(inferences)} 項推斷` : ''
			].filter(Boolean),
		notCheckedContract: '未檢查：請求沒有指明鏈。請在上方填入鏈 ID，然後重新檢查。',
		notRenderedReadable: '未呈現：請求沒有指明鏈。請在上方填入鏈 ID，然後重新檢查。',
		readableMeta: (intent: string) => `「${intent}」 · 描述檔案的說法`,
		noRendering: '沒有呈現結果'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'簽署的是什麼',
				grants > 0 ? `${p.number(grants)} 項權限` : '',
				chain ? '從鏈上讀取' : '',
				appData ? '訂單的 app data' : '',
				unknowns ? '無法確定的內容' : ''
			].filter(Boolean),
		signed: '簽署的是什麼',
		notComputed: '未有計算（見下文）。',
		grants: '授予的權限',
		noneInterpreted: '未有解讀：見下方無法確定的內容。',
		risks: '潛在風險（從訊息讀出）',
		noRisks: '訊息中未有發現。這並不表示簽署這則訊息是安全的。',
		chain: '從鏈上讀取（未經核實）',
		notRead: (why: string) => `未讀取：${why}。`,
		chainFindings: '鏈上數據顯示這個簽名的情況',
		nothingStops: '未發現任何令這個簽名無法使用的情況。',
		appData: '訂單的 app data（已簽署的 appData 哈希所指的文件）',
		askedOutside: '向外部查詢',
		before: '成交之前',
		after: '成交之後',
		appRisks: '潛在風險（從 app data 讀出）',
		undetermined: '尚未確定',
		effects: '所授權調用的效果（即調用會做什麼；效果本身並非風險）',
		unknowns: 'Elume 無法確定的內容',
		nothingListed: '沒有列出任何項目。'
	},
	simulation: {
		notSimulated: '未模擬',
		notSimulatedNoChain: '未模擬：沒有指明鏈',
		skipped: (why: string) => `未模擬：${why}。`,
		noChain: '未模擬：請求沒有指明鏈。請在上方填入鏈 ID，然後重新檢查。',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'執行情況',
				`${p.number(observed)} 項餘額變化`,
				`${p.number(movements)} 個代幣事件`,
				storage > 0 ? `${p.number(storage)} 項儲存變化` : '',
				created > 0 ? `建立了 ${p.number(created)} 個合約` : ''
			]
				.filter(Boolean)
				.join(' · '),
		howItRan: '執行情況',
		problems: '觀察到的問題',
		noProblems: '這次執行中沒有觀察到。',
		observed: '餘額變化（在模擬狀態中觀察到）',
		noObserved: '模擬中沒有觀察到餘額變化。',
		movements: '代幣轉移（按代幣本身的事件所報）',
		noMovements: '沒有標準代幣事件。',
		storage: '儲存變化（在模擬狀態中）',
		created: '建立的合約（按模擬執行的結果）',
		heuristics: '啟發式提示（值得留意的模式，並非結論）',
		noHeuristics: '沒有符合的模式。這並不表示這項請求是安全的。',
		unsupported: '未模擬或以近似方式處理的部分',
		noUnsupported: '除下文所述的限制外，沒有其他。',
		inferences: '假設，以及模擬無法保證的事項',
		col: {
			account: '帳戶',
			asset: '資產',
			change: '變化',
			readFrom: '讀取自',
			event: '事件',
			from: '由',
			to: '至',
			amount: '數額',
			slot: '儲存槽',
			before: '之前',
			after: '之後',
			holds: '儲存的內容',
			address: '地址',
			how: '方式',
			result: '結果'
		},
		you: '（你）',
		notKnown: '不明',
		notDerived: '未推導',
		token: '代幣',
		from: '由',
		to: '至',
		more: '儲存變化和建立的合約，見模擬的證據'
	},
	args: {
		standing: {
			Reproduced: {
				label: '參數（以重現的 ABI 解碼）',
				note: '按合約本身的類型讀出的字節。調用實際做什麼，由合約的程式碼決定。'
			},
			Channel: {
				label: '參數（以源代碼來源提供的 ABI 解碼，未經重現）',
				note: '類型和名稱是這個來源的說法。'
			},
			Database: {
				label: '參數（假如這個函數就是數據庫中的這個簽名）',
				note: '來自 4byte，沒有參數名稱：這個選擇器可能屬於另一個函數簽名。'
			},
			ListedCode: {
				label: '參數（按 Elume 在這個地址收錄的協議介面解碼）',
				note: '這個地址的程式碼與該協議存檔的程式碼相同，因此適用該協議的介面。'
			}
		},
		none: '沒有參數。',
		name: '名稱',
		type: '類型',
		value: '值'
	},
	rendering: {
		standing: {
			Attested: {
				label: '描述檔案的說法，已有你信任的審計方出具證明',
				note: '證明只為描述檔案作擔保，並不擔保這項請求或其結果。'
			},
			Unattested: {
				label: '預覽：描述檔案的說法，未有你信任的審計方出具證明',
				note: '任何人都可以向註冊表提交描述檔案。請把描述檔案的內容當作聲明來看。'
			},
			Template: {
				label: '推斷：Elume 的 ERC-20 範本，按函數選擇器選用',
				note: '尚未確認這個合約的行為與標準代幣相同。'
			}
		}
	},
	form: {
		// Also the home page's placeholder (plain text): a word joiner keeps "EIP-" with "7702".
		request: '從錢包複製出來的交易、簽名請求或 EIP-\u20607702 委託授權',
		// A word joiner (U+2060) after the hyphen: a placeholder is plain text, and a CJK line may
		// otherwise break "EIP-" from "7702".
		placeholder:
			'貼上錢包要你簽署的內容（一筆交易、一項簽名請求或一項 EIP-\u20607702 委託授權），或交易哈希、區塊鏈瀏覽器連結',
		local: '不連接錢包，毋須私鑰。按「檢查」後，請求中的地址和調用會傳送到下列服務',
		examplesLink: '查看例子 →',
		/**
		 * 如何從錢包複製請求（按各錢包源代碼核實，2026-11-21）。錢包介面上的標籤按其英文原文引用，
		 * 因為無法核實各錢包的香港中文介面字眼；每個錢包最多四步，並說明複製內容缺少什麼。
		 */
		guide: {
			ask: '如何從錢包複製請求？',
			sent: '已經送出？貼上交易哈希，或這筆交易在區塊鏈瀏覽器（Etherscan、Blockscout、OKLink 等）上的頁面：Elume 會從鏈上讀取交易，再按上鏈前一刻的狀態，或假設現在才送出，說明這筆交易會做什麼。',
			hide: '收起',
			pick: '你的錢包',
			transaction: '一筆交易',
			signature: '一個簽名',
			missing: '複製內容沒有包括：',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'按右上角的滑桿圖示（「Show advanced details」）；此後的確認畫面都會保持顯示進階詳情。',
						'捲動至「Data」部分。',
						'按「Data」一行的複製圖示：會複製完整的調用數據（MetaMask 無法解碼的調用會顯示在「Hex」下）。貼到這裡。',
						'發往的地址：在「Interacting with」下按該地址，再按「Copy address to clipboard」。'
					],
					sig: [
						'按「Message」一行的複製圖示（即使該行已收起亦會顯示）。',
						'結構化訊息：會複製整個 EIP-712 物件（domain、types、primaryType、message）。貼到這裡。',
						'普通訊息（personal_sign）：會複製解碼後的文字，不可見字元寫成 \\uXXXX，所以未必是原本的字節。「Sign-in request」複製的是解析後的欄位（JSON），而不是原文。'
					],
					missing:
						'交易的複製內容只有調用數據。發往的地址和網絡都不在其中：Elume 會先請你填寫地址（第 4 步可複製），再選擇網絡。隨交易發送的原生代幣數量亦不在其中，本頁亦沒有欄位可填：請在錢包畫面上查看。批量（EIP-7702）交易沒有頂層的「Data」：每個調用各有自己的一項。'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: [
						'按「Advanced details」一行。',
						'在「Advanced details」頁面中，按「Data」一行的複製圖示。貼到這裡。'
					],
					sig: [
						'按「Message」一行。',
						'按「Message」頁面頂端的複製圖示：結構化訊息會按網站發出的原樣複製。貼到這裡。'
					],
					missing:
						'交易的複製內容只有調用數據：Elume 會請你填寫發往的地址並選擇網絡；隨交易發送的原生代幣數量不在其中，本頁亦沒有欄位可填。EIP-7702 交易沒有「Data」一行；批量交易則每個調用各有自己的「Data」。'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'按操作卡片右上角的「View Raw >」。',
						'DATA 分頁是整筆交易（chainId、from、to、value、data，以及 Rabby 設定的 nonce 和 gas）；HEX 則只有調用數據。',
						'彈出視窗中沒有複製按鈕：選取 DATA 的文字，複製後貼到這裡。'
					],
					sig: [
						'結構化訊息：按「Sign Typed Data」標題旁的複製圖示；會原樣複製網站發出的內容。',
						'文字訊息：「Sign Text」旁的複製圖示會複製解碼後的文字；「View Raw >」→ DATA 會顯示原始參數（通常是十六進制）。',
						'貼到這裡。'
					],
					missing:
						'DATA 沒有遺漏任何內容（其中的 nonce 和 gas 由 Rabby 設定）。如只複製 HEX，就只有調用數據：Elume 會請你填寫發往的地址並選擇網絡，而隨交易發送的原生代幣數量則不在其中。'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: [
						'按「View Raw」。',
						'按 DATA 的複製圖示（整筆交易；HEX 只有調用數據），然後貼到這裡。'
					],
					sig: [
						'請求的標題是「Sign Typed Data」或「Sign Text」。',
						'按「View Raw」，再按 DATA 的複製圖示，然後貼到這裡。'
					],
					missing:
						'DATA 沒有遺漏任何內容（其中的 nonce 和 gas 由 Rabby 設定）。如只複製 HEX，就只有調用數據：Elume 會請你填寫發往的地址並選擇網絡，而隨交易發送的原生代幣數量則不在其中。'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'在「Queue」（待處理交易）或「Review details」中打開這筆交易，再展開「Transaction details」。',
						'「JSON」分頁列出 SafeTx 的各個欄位，並附複製按鈕：複製後貼到這裡。',
						'「Data」分頁列出 To、Value、Data（附複製按鈕）、Operation（「0 (call)」／「1 (delegate call)」）和 Nonce。',
						'「Hashes」分頁有「Domain hash」、「Message hash」和「safeTxHash」，都可以複製：在第 ⑤ 步核對。'
					],
					sig: [
						'鏈下訊息：按「Message:」旁的複製按鈕，然後貼到這裡。',
						'「SafeMessage details」顯示「SafeMessage hash」、「Domain hash」和「Message hash」：在第 ⑤ 步核對。'
					],
					missing: 'JSON 只有 SafeTx 的欄位：Safe 的地址和網絡都不在其中。'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'打開「Data」分頁（「Overview / Details / Data」其中之一）。',
						'按「Copy」：會複製調用數據。貼到這裡。'
					],
					sig: [
						'瀏覽器擴充功能：按「Overview」上的複製按鈕。',
						'手機版：「Message」卡片上有「Copy」。貼到這裡。'
					],
					missing:
						'交易的複製內容只有調用數據：Elume 會請你填寫發往的地址並選擇網絡；隨交易發送的原生代幣數量不在其中，本頁亦沒有欄位可填。Rainbow 手機版沒有為交易提供檢視原始調用數據的地方。'
				}
			},
			other: {
				name: '其他錢包',
				says: [
					'這份指南只涵蓋上述錢包：它們的複製按鈕都已在各自的程式碼中核實。如你的錢包無法複製請求，Elume 便無法在你簽署前讀到它。',
					'仍然可行的做法：交易發出後，把它的交易哈希或它在區塊鏈瀏覽器上的頁面貼到這裡。',
					'不要因為某個網站或某人叫你這樣做，就把程式碼貼到瀏覽器的控制台：很多錢包被盜事件正是這樣開始。'
				],
				docs: '給開發者：在自己的電腦上擷取請求'
			}
		},
		advanced: '進階設定',
		set: {
			chain: (id: string) => `鏈 ${id}`,
			at: '指定狀態時間點',
			rpc: '你的 RPC',
			trust: '採信源代碼來源',
			auditors: '信任的審計方',
			appData: '訂單的 app data'
		},
		contractChecks: '合約檢查',
		at: '狀態時間點：某個區塊，或某筆交易之前（選填；留空即用最新狀態）',
		atPlaceholder: 'latest、區塊編號或交易哈希',
		atByMoment: '以交易哈希輸入的交易不適用這一項：讀取哪個狀態，由報告上方所選的時間點決定。',
		rpc: '你在這項請求所屬鏈上的 RPC（選填）',
		verify: '核實源代碼',
		verifyBrowser: '在這個瀏覽器中編譯核實',
		verifyTrust: '否：採信 Sourcify 或 Blockscout 的驗證',
		descriptors: 'ERC-7730 描述檔案',
		auditors: '你信任的審計方（地址，選填；ERC-8176）',
		auditorsHint: '預設不信任任何審計方。沒有信任的審計方時，所有描述檔案都只以預覽顯示。',
		appDataLegend: 'CoW 訂單的 app data（訂單附帶的文件）',
		appData: 'app data 文件（如要求簽名的頁面有顯示，可在此填入；選填）',
		appDataHint:
			'只有當這份文件的 keccak256 與訂單已簽署的 appData 相同時，才會使用這份文件；否則只會把已簽署的 appData 哈希發送給 CoW 的 API 查詢，並只在 API 回應的文件哈希相同時才採用。',
		inspect: '檢查',
		clear: '清除'
	},
	inspect: {
		title: '檢查簽名請求',
		metaTitle: '檢查簽名請求 · Elume',
		badLink: '無法讀取這個連結中的請求：#r= 之後的部分已損壞或不完整。請改為直接貼上請求本身。',
		description:
			'貼上一項簽名請求，看看這項請求會做什麼、讓別人可以做什麼，以及還有什麼未能確定；每項陳述都標明是如何得知的。'
	},
	privacy: {
		metaTitle: '你的資料去向 · Elume',
		title: '你的資料去向',
		description:
			'說明檢查請求時，哪些內容只留在你的瀏覽器中，以及頁面或伺服器會聯絡哪些服務、各自傳送什麼。',
		lede: 'Elume 從不連接你的錢包，亦從不需要你的私鑰。你貼上的內容在按「檢查」之前只留在這個頁面中；按下之後，內容提到的地址和調用會傳送出去，用於讀取鏈上數據、合約和名單。誰會收到什麼：',
		summary: (data: string) => [
			'按「檢查」之前，Elume 的頁面統計（tj.appsdata.org）：你每打開一個頁面記一次瀏覽（頁面網址不含 # 之後的部分、標題、來源網頁、語言、螢幕尺寸），從不包括你貼上的內容。開關見下文。',
			'按「檢查」後，Elume 的中繼（本網站，轉送至 Alchemy）：相關地址的鏈上讀取，以及模擬所用的整筆交易（from、to、value、調用數據）；如貼上的是交易哈希，則傳送該哈希。',
			'按「檢查」後，Sourcify 和 Blockscout：相關的地址（用於查詢合約源代碼、名稱、地址資料）；GoPlus：開關開啟時，報告提到的最多四個地址。',
			`按「檢查」後，${data}：鏈 ID 和代幣地址（用於查詢名稱、標誌）；你保持開啟的名單（GitHub、Uniswap）會整份下載，最多每日一次，不含請求的任何內容。`,
			'只在你要求時：淺白文字解說（openrouter.ai，經 Elume 的伺服器）和登入（sub3.dev）。完整的主機列表在本頁末尾。'
		],
		analytics:
			"瀏覽統計（Rybbit，位於 `tj.appsdata.org`）只在 elume.dev 載入，從不在 `/embed` 中載入，並設定為只計算頁面瀏覽次數：Elume 載入前會先核對這項設定，設定不符就不會載入。瀏覽過程錄影（session recording）已在 script 標籤中關閉，頁面的安全政策亦會封鎖這項功能。這段程式會在這個瀏覽器中儲存一個隨機訪客 ID（localStorage 的 `rybbit-visitor-id`）。如你的瀏覽器發出 Global Privacy Control 或 Do Not Track 訊號，瀏覽統計便不會載入；否則，如要在這個瀏覽器中停用統計，關閉下方的開關即可。",
		countViews: '在 Elume 的統計中計入我的頁面瀏覽（這個瀏覽器）',
		countViewsOff: '已關閉：由現在起，這個瀏覽器不會再傳送頁面瀏覽紀錄。',
		staysTitle: '留在頁面中的內容',
		stays: [
			'報告在這個瀏覽器中計算出來。你貼上的內容只保存在這個分頁中（重新載入後仍在，關閉分頁就會清除）。',
			'報告連結（`/inspect#r=…`）把請求放在 `#` 之後：瀏覽器從不會把這部分傳送給伺服器。',
			'Elume 從不需要你的私鑰或助記詞，檢查時亦不會要求錢包做任何事。登入（可選）只須簽署一則訊息。',
			'這個瀏覽器會把你的時區儲存在一個 cookie 中（`elume.tz`，只有時區名稱，例如 `Asia/Hong_Kong`），隨每次頁面請求傳送，好讓伺服器寫出的時間按你的時區顯示。你選擇的語言會儲存在 localStorage（`elume.lang`），只用來讓網站不再提議改用其他語言。'
		],
		rpcTitle: '讀取鏈上數據',
		rpc: '為了讀取鏈上數據，頁面會把調用（發送方、接收方、金額、調用數據）傳送到一個 RPC 節點：預設是 Elume 的中繼；如你在「進階設定」中設定了自己的節點，頁面會先查詢你的節點，查詢失敗時才改用 Elume 的中繼，然後是公共節點。',
		ownRpc: '先查詢你自己的 RPC 節點',
		listsTitle: '地址名單與 GoPlus',
		listsLede:
			'這些開關適用於這個瀏覽器中的每一次檢查，並儲存在這個瀏覽器中（localStorage）。每份名單都是整份下載，最多每日一次：提供名單的主機會看到你的 IP 地址，但看不到這項請求的任何內容；關閉的名單不會下載，報告亦不會用該名單核對地址。',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: '代幣列表，由 Uniswap Labs 發布：提供代幣的名稱（符號、小數位數）。來自 tokens.uniswap.org。'
			},
			'safe-deployments': {
				name: 'Safe 合約部署',
				what: '允許名單，由 Safe 發布：Safe 自家合約的地址。來自 GitHub。'
			},
			'uniswap-deployments': {
				name: 'Uniswap 合約部署',
				what: '允許名單，由 Uniswap Labs 發布：Uniswap 在各條鏈上的合約。來自 GitHub，鏈 ID 在檔案名稱中。'
			},
			ofac: {
				name: 'OFAC 制裁名單',
				what: '封鎖名單，由 0xB10C 發布：受制裁的地址，每晚根據美國財政部的名單產生。來自 GitHub。'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: '封鎖名單，由 ScamSniffer 發布：經舉報為詐騙的地址；這個檔案自 2024 年 2 月起沒有再更新。來自 GitHub。'
			}
		},
		goplus: {
			name: 'GoPlus 地址安全',
			what: '一項閉源服務，毋須 API 密鑰即可查詢；其回應會作為 GoPlus 的聲明顯示。預設開啟。',
			sent: '開啟時，每個要查詢概況的地址都會連同鏈 ID 傳送到 GoPlus（api.gopluslabs.io）：即報告摘要提到的地址，以及受限制 Seaport 訂單的 zone，每次檢查最多四個；從不傳送簽署人自己的帳戶，亦從不傳送合約的部署者。'
		},
		tokenList: {
			label: '你自己的代幣列表',
			hint: '一個 https 網址，指向 Uniswap Token Lists 格式的列表。你的瀏覽器最多每日下載一次；該主機會看到你的 IP 地址，但看不到請求的任何內容。',
			invalid: '未儲存：網址必須以 https:// 開頭，並包含主機名稱。',
			save: '儲存',
			remove: '移除'
		},
		profiles:
			'地址概況沒有開關：每個要查詢概況的地址會傳送到該鏈的 Blockscout 實例，每個要查詢概況的合約會傳送到 Sourcify（見下表）。',
		saved: '已儲存，下一次檢查起生效。',
		hostsTitle: '網站或一次檢查可能聯絡的所有服務',
		hosts:
			'下表與伺服器在 `/api/v1/config` 公布的列表相同（該處為英文）：程式碼中只有一份，並已對照引擎實際聯絡的主機測試。',
		cols: { host: '主機', use: '用途', sends: '傳送的內容', when: '何時、由哪一方傳送' },
		side: {
			browser: '你的瀏覽器',
			server: 'Elume 的伺服器',
			both: '你的瀏覽器或 Elume 的伺服器'
		},
		aiTitle: '「用淺白文字解說」',
		ai: (provider: string, writer: string, verifier: string) =>
			`「用淺白文字解說」會把報告（其中包括你的地址和調用數據）傳送到 Elume 的伺服器，再由伺服器經 ${provider} 交給撰寫解說的模型（${writer}）和核對解說的模型（${verifier}）。`,
		aiOff: '這個伺服器不提供淺白文字解說。',
		aiUnknown: '未能取得伺服器的設定，所以本頁無法說明「用淺白文字解說」使用哪些模型。',
		aiCache:
			'已核實的解說句子會在伺服器上快取最多 7 日，以證據的哈希值為索引，不包含任何帳戶身份。',
		csp: '頁面的內容安全政策（CSP）並沒有限制連接這些主機：以上說明的是頁面實際會做什麼，而不是頁面在技術上不能做什麼。'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: '無上限代幣授權',
				blurb: 'Curve 前端遭劫持期間（2022 年 8 月）簽署的 USDC approve，按目前鏈上狀態模擬。'
			},
			'permit2-approve': {
				title: '向未知地址作出 Permit2 授權',
				blurb: 'USDC 的 Permit2.approve：最大額度、永不到期，授權給一個測試地址。'
			},
			'uniswapx-order': {
				title: 'UniswapX 訂單',
				blurb: '一筆真實的 V2 荷蘭式拍賣訂單，透過 Permit2 簽署，已在主網成交。'
			},
			'cow-hooks': {
				title: '帶 Hook 的 CoW 訂單',
				blurb: '一筆真實的 CoW Protocol 訂單，其 app data 列出了 Hook；這份文件按哈希取得。'
			},
			eip7702: {
				title: 'EIP-7702 委託',
				blurb: '一個帳戶委託一個 29 字節的合約作為其程式碼，按該交易在區塊中的位置模擬。'
			},
			userop: {
				title: 'ERC-4337 用戶操作',
				blurb: '一個智能帳戶發送 USDC，但該帳戶不接受所附的簽名。'
			},
			'safe-multisend': {
				title: 'Safe 交易',
				blurb:
					'一批真實的 Safe{Wallet} 交易（MultiSend），根據其在主網上的執行紀錄，重建擁有人簽署時的內容。'
			},
			'personal-sign': {
				title: '以太坊登入（Sign-In with Ethereum）',
				blurb: '一則 personal_sign 登入訊息（EIP-4361 格式）。'
			}
		}
	},
	landing: {
		metaTitle: 'Elume · 看清你要簽署的內容',
		description:
			'Elume 解讀以太坊簽名請求，每項陳述都標明依據：你簽署的是什麼、這項請求讓別人可以做什麼，以及還有什麼未能確定。Elume 只說明這項請求會做什麼，不會判斷你應否簽署。',
		title: '看清你要簽署的內容。'
	},
	ai: {
		auto: '自動解說',
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? '已自動解說' : 'AI 解說已自動執行'}${billed && n ? `；只在產生解說時才會用 ${p.number(n)} 積分` : ''}`,
		askEachTime: '改為每次先問我',
		dismiss: '繼續自動解說（隱藏這則提示）',
		no: '不用',
		/** 登入前的面板：一行說明、一個按鈕，按「詳情」才展開。 */
		gate: {
			line: (n: number | null) =>
				n ? `AI 解說須先登入 · 每項請求 ${p.number(n)} 積分` : 'AI 解說須先登入',
			go: '登入並解說',
			details: '詳情',
			points: [
				'用你的錢包在 sub3.dev 簽署一則登入訊息，不收費',
				'這份報告（包括你的地址）會傳送給 Elume 和 AI 模型',
				'瀏覽器中的其他所有功能都免費，毋須登入'
			],
			privacy: '你的資料去向'
		},
		/** 解說按鈕上顯示的費用。 */
		costTag: (n: number) => `${p.number(n)} 積分`,
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) =>
			`會傳送的內容：這份報告，其中包括你的地址和調用數據（從不包括你的私鑰）。報告會先送到 Elume 的伺服器，再由伺服器${ai?.provider ? `經 ${ai.provider} ` : ''}交給撰寫解說的模型${ai?.writer ? `（${ai.writer}）` : ''}和核對解說的模型${ai?.verifier ? `（${ai.verifier}）` : ''}。`,
		sendGo: '傳送並解說',
		signin: {
			what: '登入透過 sub3.dev（Elume 使用的登入及付款服務）進行：錢包會顯示一則登入訊息讓你簽署（這則訊息你可以先貼到這裡檢查）。登入不收費。',
			window: '按下按鈕會在 sub3.dev 開啟新視窗。登入後返回本頁，解說便會開始。',
			cost: (n: number) =>
				`每解說一項請求需扣除 ${p.number(n)} 積分（積分由訂閱計劃提供）；如沒有產生解說，則不會扣除積分。`,
			free: '在瀏覽器中檢查請求免費，毋須登入。',
			go: '用 sub3 登入並解說',
			back: '已透過 sub3 登入，正在解說。'
		},
		cancel: '取消',
		waiting: '正在等待報告完成……',
		/** 402：訂閱計劃生效中，但積分已用完。 */
		noPoints: '積分已用完。你可以購買積分包，或等待訂閱計劃進入下一個週期。',
		/** 402：沒有生效中的訂閱計劃（積分須配合訂閱計劃使用；積分包只作增值）。 */
		noPlan: (frozen: number) =>
			`沒有生效中的訂閱計劃：積分須在有訂閱計劃時才能使用，請先訂閱。${frozen > 0 ? `屆時你的 ${p.number(frozen)} 積分會恢復可用。` : ''}`,
		subscribe: (price: string) => `訂閱 · 每月 ${price}`,
		buy: (price: string) => `購買積分包 · ${price}`,
		yourAccount: '你的 Elume 帳戶',
		tooMany: (seconds?: number) =>
			seconds ? `請求過多，請在 ${p.number(seconds)} 秒後再試。` : '請求過多，請稍後再試。',
		notConfigured: '這個伺服器目前不提供淺白文字解說。',
		noAnswer: 'Elume 的伺服器沒有回應。請檢查網絡連線。',
		retry: '再試一次',
		ownWording: '報告原文',
		recorded: '這段 AI 解說是隨案例一併記錄的',
		cost: (n: number) =>
			`每解說一項請求需扣除 ${p.number(n)} 積分；沒有產生解說則不扣積分。同一項請求在 24 小時內再看，會顯示上次的結果，不扣積分。`,
		/** 這次用了多少（`charged`）。 */
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? '這項請求在過去 24 小時內已計算過，這次不扣積分。'
				: c.kind === 'plan' || c.kind === 'pack'
					? `已用 ${p.number(c.points)} 積分${c.kind === 'plan' ? '（訂閱計劃）' : '（積分包）'}${typeof c.left === 'number' ? `，尚餘 ${p.number(c.left)} 積分` : ''}。`
					: ''
	},
	sandbox: {
		badge: '沙盒（測試資金）',
		hint: '計費使用 sub3 的沙盒：Arc 測試網上的測試 USDC'
	},
	account: {
		metaTitle: '帳戶 · Elume',
		title: '帳戶',
		lede: '在瀏覽器中檢查是免費的，亦不需要帳戶：貼上請求、完整報告、模擬、證據、深層連結和嵌入。帳戶只用於淺白文字解說和 HTTP API。',
		yours: '你的帳戶',
		unavailableTitle: '此處不提供',
		unavailable: '這個伺服器沒有設定帳戶功能。檢查請求毋須帳戶：',
		inspectLink: '檢查一項請求',
		offTitle: '這個伺服器已關閉計費',
		off: '本機開發環境：API 和解說開放使用，並以固定的開發身份運作。',
		signInTitle: '登入',
		signInText:
			'sub3 是 Elume 使用的登入及付款服務。在那裡登入本身就是一次簽署：錢包會顯示一則登入訊息，你可以先把它貼到這裡檢查。不涉及交易，不收費，Elume 亦不會看到任何私鑰。登入狀態會在這個瀏覽器中保留最多 7 日。',
		signIn: '用 sub3 登入',
		freeNote: '在瀏覽器中檢查毋須登入，完全免費；AI 解說和透過 API 檢查則需要使用積分。',
		signedIn: '已登入',
		confirming: '正在向伺服器確認地址……',
		validUntil: (when: number) => `登入狀態有效至 ${d.time(when)}。`,
		refresh: '重新載入',
		signOut: '登出',
		plan: '訂閱計劃與積分',
		activeUntil: (end: number) => `有效至 ${d.day(end)}`,
		ended: (end: number) => `已於 ${d.day(end)}結束`,
		noPlan: '沒有訂閱計劃。',
		/** 唯一的結餘：現在可以用的積分。 */
		balance: (n: number) => `尚餘 ${p.number(n)} 積分`,
		/** 兩種積分都有時才顯示：其中多少會隨本週期到期，以及何時到期。 */
		planPart: (n: number, end: number | null) =>
			`其中 ${p.number(n)} 積分屬本週期的訂閱計劃積分，${end ? `於 ${d.day(end)}到期` : '於本週期結束時到期'}。`,
		/** 沒有生效中的訂閱計劃時持有的積分包積分。 */
		frozen: (n: number) => `另有 ${p.number(n)} 積分，須有訂閱計劃才可使用。`,
		/** 唯一的規則：一個積分可以換到什麼。 */
		rule: (n: number) =>
			`在瀏覽器中檢查不扣積分。以 AI 解說一項請求需扣除 ${p.number(n)} 積分，透過 API 檢查一項請求亦然。同一項請求在 24 小時內再看，會取得上次的結果，不扣積分；重新計算則會再扣除 ${p.number(n)} 積分。執行失敗不會扣積分。`,
		/** 「自動解說」（由 AI 區塊移到這裡）。 */
		autoExplain: (n: number) => `打開報告時自動以 AI 解說（每項請求 ${p.number(n)} 積分）`,
		pending: '有一筆付款仍在確認中。',
		buyTitle: '訂閱計劃與積分包',
		buyText: (sandbox: boolean) =>
			`透過 sub3 託管的結帳頁面以 USDC 付款${sandbox ? '（在測試網上，使用測試 USDC）' : ''}。付款在鏈上確認後，Elume 會為你增加積分。`,
		planEyebrow: '訂閱計劃',
		/** 每個週期的訂閱計劃積分。 */
		planPoints: (n: number) => `每個週期 ${p.number(n)} 積分`,
		packEyebrow: '積分包',
		perMonth: '每月',
		/** 積分包按積分數目命名（服務商自己的英文名稱在滑鼠停留時顯示）。 */
		packTitle: (n: string) => `${n} 積分`,
		/** 沒有生效中的訂閱計劃時，顯示在積分包卡片上。 */
		packNeedsPlan: '積分包用於為訂閱計劃增值：請先訂閱。',
		renew: '續訂',
		subscribe: '訂閱',
		buy: '購買',
		freeTitle: '免費，毋須帳戶',
		free: [
			'任何請求的完整報告：分類、合約與源代碼、參數、ERC-7730 描述檔案、鏈上讀取、模擬，以及每一項未能確定的內容。',
			'報告的深層連結（`/inspect#r=…`），以及供錢包和 dapp 使用的可嵌入報告（`/embed`）。',
			'報告在你的瀏覽器中計算，透過 RPC 節點讀取鏈上數據。API 詳見開發者文件。'
		],
		docsLink: '開發者文件',
		/** 調用 Elume 伺服器失敗（`apiErrorText`）：按錯誤代碼，否則按狀態碼。 */
		apiError: {
			invalid_request: '伺服器不接受這項請求。',
			sign_in: '請重新登入。',
			payment_required: '這項操作需要積分。',
			not_found: '這個伺服器不提供這項功能。',
			too_large: '報告太大，無法傳送。',
			rate_limited: '請求過多，請稍後再試。',
			not_configured: '這個伺服器不提供這項功能。',
			upstream: '伺服器所依賴的服務沒有回應。請稍後再試。',
			network: '伺服器沒有回應。',
			other: (status: number) => `伺服器回應錯誤（HTTP ${status}）。`,
			saidBy: { server: '伺服器的原文', browser: '瀏覽器的原文' }
		},
		notice: {
			expired: '你的登入已過期或不再有效。請重新登入。',
			explainExpired: '你的登入已過期。請重新登入後再解說。',
			invalid: '登入無效，請重新登入。',
			mismatch: '未能為這個地址確認登入。請重新登入。',
			notConfigured: '這個伺服器沒有設定登入功能。',
			wrongSite: '這個連結並非指向這個伺服器的 sub3 網站。',
			confirmed: '付款已確認。',
			confirming: '已收到付款，正在等待確認……',
			stillConfirming: '仍在確認中。請一分鐘後重新載入：付款確認後會在這裡顯示。',
			closed: 'sub3 視窗在完成前已關閉。',
			cancelled: '已取消。',
			ignored: '已略過一個並非由本頁發出的登入或結帳結果。',
			/** sub3 自己給出原因：先顯示這句，再引用其原文（`sub3By`）。 */
			sub3: 'sub3 未完成便已停止。',
			sub3By: 'sub3 的原文',
			audience: (origin: string, audience: string) =>
				`這個網址（${origin}）並非本網站的登入位置；請從 ${audience} 開啟以登入。`
		}
	},
	embed: {
		metaTitle: 'Elume 報告',
		open: '在 Elume 開啟',
		waiting: '正在等待請求。',
		waitingHint:
			"請透過網址片段（`#r=…`）或 `postMessage({ type: 'elume:inspect', request })` 傳入請求。",
		foot: '簽署之前，看清它會做什麼。'
	},
	docs: {
		metaTitle: '開發者 · Elume',
		description:
			'給 AI 代理和應用程式開發者的 Elume：HTTP API、x402 積分包、可嵌入報告、深層連結和證據模型。',
		eyebrow: '給 AI 代理和應用程式開發者',
		title: '開發者',
		lede: '同一個引擎，兩種用法：瀏覽器中的免費報告（亦可嵌入，或以深層連結開啟），以及給 AI 代理和後端使用的 HTTP API。AI 代理可在 `/llms.txt`（英文）一次過讀取以下全部內容，機器可讀的 schema 則在 `/api/v1/openapi.json`。',
		shortcut: '在檢查頁按 ⌘/Ctrl + Enter 即可檢查。',
		server: '這個伺服器',
		billing: '計費',
		billingMode: { live: '正式', sandbox: '沙盒', off: '關閉', unconfigured: '未設定' },
		colon: '：',
		sentenceGap: '',
		aiAvailable: 'AI 解說',
		available: '可用',
		notConfigured: '未設定',
		prices: (n: number) => `價格：每項請求 ${p.number(n)} 積分`,
		notAvailable: '此處不提供付費 API：',
		onPage: '本頁內容',
		toc: {
			evidence: '證據模型',
			deepLink: '深層連結',
			capture: '擷取請求（開發者）',
			embed: '嵌入報告',
			api: 'HTTP API',
			x402: '以 AI 代理身份付款（x402）',
			errors: '錯誤'
		},
		evidenceText:
			'報告是一組陳述：事實（標籤和值）與發現（標題和詳情），分別歸入事實、效果、潛在風險、推斷和未能確定的項目。每一項都帶有 `basis`：說明該項陳述是如何得知的。任何欄位都不會給出安全與否的結論；請不要自行推導。',
		evidencePoints: [
			'由強至弱：Verified、Rpc、Claim、Simulated、Inference、Inconclusive。建基於多項依據的陳述，以其中最弱的一項為準。',
			'仍在執行的部分是 pending；pending、已略過或未檢查的部分都是未能確定，絕不等於「沒有」。',
			'每份報告亦帶有 `gist`：核心自己列出的簡短清單，說明請求會做什麼、允許什麼；每一項都複述報告中的一項陳述，並帶有該陳述的依據。',
			'每份報告亦帶有一份 `brief`：以數據形式表達的淺白解讀，每一行是一個 id，帶有按角色標註的值和條件。要顯示一行，就須顯示該行的每一個條件，否則不要顯示這一行。每個 id 的值和條件見 `/api/v1/brief-table.json`。',
			'AI 解說是一種複述：每句都引用證據編號（`E1`、`E2`……，來自 `evidence`），帶有其中最弱的依據；沒有引用任何證據的句子，以及作出判斷的句子，都會刪去。'
		],
		deepLinkText:
			'直接連結到一份報告：`/inspect#r=<base64url JSON>`，內容為 `{ request, chain?, at?, appData? }`。片段本身從不會傳送到伺服器；報告由訪客的瀏覽器計算，讀取鏈上數據時會把調用和地址傳送到 RPC 節點（預設為 Elume 的中繼）和公共註冊表。在路徑前加上語言前綴即可選擇語言（香港繁體中文為 `/zh-hk/inspect#r=…`）。報告上的「複製連結」會產生這種連結。',
		deepLinkCode: '建立深層連結',
		captureText:
			'適用於在自己電腦上測試自己網站、而錢包又無法複製請求的開發者：在該頁面的開發者控制台中，先執行下面這一行，然後才按網站上的按鈕。之後網站向錢包發出的每項請求都會以 JSON 記錄在日誌中；把含有 eth_sendTransaction、wallet_sendCalls、eth_signTypedData_v4 或 personal_sign 的那一行貼到 Elume。只在你自己控制的網站上這樣做，亦不要執行別人傳給你的程式碼。',
		captureCode: '記錄頁面向錢包發出的請求',
		captureCaveats: [
			'這顯示的是網站發出的內容，並非錢包最終簽署的內容：錢包可能會更改 nonce 和 gas。',
			'如日誌沒有出現任何內容，即表示這個網站使用另一個錢包提供者物件（EIP-6963）。',
			'「Network」分頁不會顯示錢包請求（這些請求經由頁面內的訊息傳遞）：該分頁中出現的 eth_estimateGas 或 eth_call 只是網站自己的估算。'
		],
		embedText:
			'`/embed` 是不帶網站外框的報告，供錢包或 dapp 以 iframe 嵌入。報告在最終用戶的瀏覽器中計算（透過 RPC 節點讀取鏈上數據，預設為 Elume 的中繼），免費使用。可透過片段（如上，`/embed#r=…`）或訊息傳入請求：',
		embedCode: '嵌入報告並與其通訊',
		embedTable: {
			message: '訊息',
			direction: '方向',
			body: '內容',
			toFrame: '傳給框架',
			fromFrame: '來自框架',
			inspect: '`request`（物件或原文）、`chain?`、`at?`、`appData?`、`lang?`',
			ready: '已開始接收訊息',
			report: '`report`：所有部分完成後，以純 JSON 表示的核心結果',
			resize: '`height`，以 CSS 像素計'
		},
		embedNote:
			'只讀取來自嵌入方視窗（父視窗）的訊息；第一則訊息決定其來源，`elume:report` 和 `elume:resize` 只會發往該來源。只透過片段傳入的請求會顯示，但不會回傳報告。加上 `?theme=light` 或 `?theme=dark` 可固定主題，`?lang=zh-HK` 則可指定語言。',
		apiText:
			'輸入和輸出都是 JSON，CORS 開放，大整數以十進制字串表示。伺服器執行與瀏覽器相同的引擎，有兩點不同，會在 `meta` 中說明：引擎在伺服器上執行（`ranOn`），而且從不編譯合約源代碼，驗證結果直接採用源代碼來源提供的結果（`sources: "trusted-channel"`）。',
		configNoteStrong: '視乎伺服器設定。',
		configNote:
			'付費端點需要設定 sub3 計費（正式或沙盒）；否則會回應 `503 not_configured`。計費關閉時（只限本機開發），這些端點開放使用。解說亦需要設定語言模型（`/api/v1/config` 中的 `ai`）。',
		endpoints: {
			endpoint: '端點',
			auth: '驗證',
			what: '用途',
			public: '公開',
			bearerOrX402: 'Bearer（x402 積分包）',
			bearer: 'Bearer',
			config: '計費模式、sub3 網站和產品、AI 是否可用、價格。',
			inspect: '一項請求的報告；帶 `explain: true` 時另附解說，價格不變。',
			explain: '為一份報告（來自瀏覽器或 inspect）產生解說。證據會在伺服器上重新計算。',
			account: '訂閱計劃、積分和購買連結。',
			openapi: 'Schema。'
		},
		inspectTitle: 'Inspect',
		inspectText:
			'選填欄位：`chain`（請求沒有指明鏈時）、`at`（`"latest"`、區塊編號或交易哈希：即該交易之前的狀態）、`rpc`（只限 https）、`appData`（CoW 訂單的文件，須逐字節相同）、`auditors`（ERC-8176 審計方地址）、`explain`、`locale`。',
		request: '請求',
		deadline:
			'執行因到達時限而中斷時，仍會回應 200，並帶有 `meta.complete: false`，未完成的部分列於 `meta.pending`：這些部分是未能確定，而不是不存在。',
		explainTitle: 'Explain',
		signInTitle: '登入',
		signInText:
			'身份以 sub3 的登入憑證表示（一個 EdDSA JWT，其 audience 為本站來源），以 `Authorization: Bearer` 傳送。用戶可透過 sub3 託管的登入頁面取得（帳戶頁面會代為完成）；只有錢包私鑰的 AI 代理，可按 `/llms.txt`（英文）中的無介面登入步驟操作。',
		x402Cost: (n: number) =>
			`費用：每項請求 ${p.number(n)} 積分（inspect，帶不帶 \`explain\` 都一樣；或 explain）。先用訂閱計劃的積分，再用積分包；積分包用於為訂閱計劃增值，只在有生效中的訂閱計劃時才可使用。執行失敗或沒有產出時不扣積分。同一項請求在 24 小時內再次傳送，會傳回上次儲存的結果（\`meta.stored\`），不用積分；如要重新計算，可傳送 \`fresh: true\`，會再用 ${p.number(n)} 積分。`,
		x402Steps: [
			'調用 API。積分不足時，會回應 `402 payment_required`：附 `reason: "no_points"`、`purchase` 連結（sub3 為積分包提供的 x402 資源）和託管的 `checkout` 頁面；如沒有生效中的訂閱計劃，則附 `reason: "no_plan"` 和訂閱計劃的託管 `subscribe` 頁面，供真人使用。',
			'如 `pending` > 0，表示有付款仍在確認中：請等候後重試，不要再次付款。',
			'否則，用 x402 客戶端（scheme `exact`）GET 其中一個 `purchase[].url`。sub3 完成結算後會傳回訂單。',
			'重複同一項請求（`Idempotency-Key` 確保只收費一次）。Elume 會從 sub3 讀取訂單，並只增加一次積分。'
		],
		x402More: '具體步驟、標頭和重試規則見 `/llms.txt`（英文）。',
		errorsShape: '`{ "error": "<給人看的說明>", "code": "<給程式讀取的錯誤代碼>" }`',
		errorCols: { status: '狀態碼', code: '錯誤代碼', meaning: '含義' },
		errors: {
			invalid_request: '請求內容並非這個 API 能讀取的請求。',
			sign_in: '憑證缺失、已過期，或屬於另一個來源。',
			payment_required:
				'沒有可用的積分：已用完（`no_points`），或沒有生效中的訂閱計劃（`no_plan`）；回應會附上可購買的項目。',
			too_large: '請求內容太大。',
			conflict: '這個帳戶已有同一項請求正在執行；請待該請求完成後再試。',
			rate_limited:
				'這個帳戶或地址在短時間內發出太多請求（inspect 和 explain 一樣計算）；請按 `Retry-After` 所示的秒數等候。',
			unfaithful: '沒有任何解說通過證據核對。不扣積分。',
			not_configured: '此處未設定，或 sub3／模型沒有回應：結果不明，絕不等於「未付款」。'
		}
	},
	/** 錯誤頁（+error.svelte）：網址沒有頁面，或頁面顯示失敗。 */
	error: {
		notFoundTitle: '找不到頁面',
		notFound: '這個網址沒有頁面。',
		noCase: '這個網址沒有案例。',
		failedTitle: '無法顯示這個頁面',
		failed: '顯示頁面時出現錯誤。重新載入或可解決。',
		status: (code: number) => `錯誤 ${code}`,
		metaTitle: (title: string) => `${title} · Elume`,
		inspect: '檢查一項請求',
		cases: '瀏覽案例'
	}
};
