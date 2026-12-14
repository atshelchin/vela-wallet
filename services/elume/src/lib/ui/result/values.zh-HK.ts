/**
 * 核心的固定回答和帶值的固定句式（繁體中文（香港））：按核心的英文原句（`{}` 是值的位置）索引，每條是頁面顯示的
 * 範本（`{v0}`、`{v1}`…… 依次是那些值）。只由香港繁體中文的作者編輯（docs/locales.md）。
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_ZH_HK = {
	'yes: signed and sent to the network': '是：簽署並發送到網絡',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'未有列明：單獨一個交易物件不會說明這筆交易是要發送還是只簽署',
	succeeds: '成功',
	'reverts: Error("{}")': '回滾：Error("{v0}")',
	none: '沒有',
	'{} bytes': '{v0}字節',
	'{}': '{v0}',
	'not set': '未設定',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'否：程式碼中沒有 DELEGATECALL，所以只會執行自己的程式碼',
	'EIP-1967 proxy: runs the code of {}': 'EIP-1967 代理合約：執行{v0}的程式碼',
	'Safe proxy: runs the code of {}': 'Safe 代理合約：執行{v0}的程式碼',
	'every argument of the call is shown or marked hidden by the descriptor':
		'調用的每個參數不是已經顯示，就是已由描述檔案標示為隱藏',
	'every argument of the message is shown or marked hidden by the descriptor':
		'訊息的每個參數不是已經顯示，就是已由描述檔案標示為隱藏',
	'has code': '有程式碼',
	'no code': '沒有程式碼',
	'{}: has code': '{v0}：有程式碼',
	'{}: no code': '{v0}：沒有程式碼',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:你的帳戶沒有變化：這次模擬中，原生代幣餘額和讀取到的每種代幣餘額（模擬事件提及的每種代幣）都沒有改變|observer:發送方的帳戶沒有變化：這次模擬中，原生代幣餘額和讀取到的每種代幣餘額（模擬事件提及的每種代幣）都沒有改變}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'這個 Safe 沒有變化：這次模擬中，原生代幣餘額和讀取到的每種代幣餘額（模擬事件提及的每種代幣）都沒有改變',
	'none: read as a transaction because it has {}': '沒有：因為請求帶有{v0}，所以按交易讀取',
	'none: read as an EIP-7702 authorization because it has {}':
		'沒有：因為請求帶有{v0}，所以按 EIP-7702 委託授權讀取',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0}把{v1}可動用發送方代幣{v2}的授權額度設為{v3}，實際上等同無上限（{v4}個原始單位或以上）：之後{v1}可以隨時轉走這些代幣，直至額度用完或授權被撤銷。這個函數是按{v5}字節的選擇器識別為{v6}的；其他函數可能共用同一個選擇器，實際作用由合約的程式碼決定。',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'Elume 已設定為採用來源的驗證結果，而不自行編譯：{v0}的驗證（{v1}）和 ABI 按其說法採用，未經 Elume 重現。',
	'not on any list': '未列於任何名單',
	'not checked: {} could not be loaded ({}: no list files here)':
		'未核對：未能載入{v0}（{v1}：沒有名單檔案）',
	'{} serves verified sources': '{v0}提供已驗證源代碼',
	'no verified sources found': '找不到已驗證源代碼',
	'as {} serves it, not reproduced ({} functions)': '按{v0}提供的內容，未經重現（{v1}個函數）',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0}字節，按 Elume 的 RPC 服務傳回（未經證明）',
	"none, as returned by Elume's RPC service (not proven)":
		'沒有，按 Elume 的 RPC 服務傳回（未經證明）',
	'Deployer: {} sent the creation transaction': '部署者：{v0}發送了建立交易',
	'Age: created {} days ({} blocks) before block {}':
		'部署時間：在區塊{v2}之前{v0}天（{v1}個區塊）部署',
	'Code: a contract ({} bytes of code)': '程式碼：合約（{v0}字節程式碼）',
	'Code: no code at this block: an account': '程式碼：在這個區塊沒有程式碼（是普通帳戶）',
	'Nonce: {} transactions sent': 'Nonce：已發送{v0}筆交易',
	'Native balance: {} wei': '原生代幣餘額：{v0} wei',
	'Name: {}': '名稱：{v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus：GoPlus 沒有為這個地址設定任何標記欄位',
	'Name not known: Blockscout gives it no name': '名稱未知：Blockscout 沒有提供名稱',
	'Name not known: Blockscout: HTTP {}': '名稱未知：Blockscout：HTTP {v0}',
	'Name not known: Blockscout: no answer in time': '名稱未知：Blockscout 未有及時回應',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'部署者{v0}：名稱未知：Blockscout 沒有提供名稱',
	"Transactions: {} or more (Blockscout's first page)":
		'交易數目：{v0}筆或以上（只計 Blockscout 第一頁）',
	'answered ({})': '已回應（{v0}）',
	'Token holdings: no ERC-20 tokens': '持有代幣：沒有 ERC-20 代幣',
	'First transaction: {} in block {} ({})': '首筆交易：區塊{v1}中的{v0}（{v2}）'
} satisfies ValueTemplates;
