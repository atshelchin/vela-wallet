/**
 * 核心的固定回答與帶值的固定句式（繁體中文，台灣）：以核心的英文原句（`{}` 是值的位置）為索引，每條是頁面顯示的範本
 * （`{v0}`、`{v1}`……依序是那些值）。
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_ZH_TW = {
	'yes: signed and sent to the network': '是：會簽署並發送到網路',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'未寫明：單獨的交易物件沒有說明它是要發送，還是只要簽署',
	succeeds: '成功',
	'reverts: Error("{}")': '回滾：Error("{v0}")',
	none: '沒有',
	'{} bytes': '{v0}位元組',
	'{}': '{v0}',
	'not set': '未設定',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'否：程式碼中沒有 DELEGATECALL，只會執行它自己的程式碼',
	'EIP-1967 proxy: runs the code of {}': 'EIP-1967 代理合約：執行{v0}的程式碼',
	'Safe proxy: runs the code of {}': 'Safe 代理合約：執行{v0}的程式碼',
	'every argument of the call is shown or marked hidden by the descriptor':
		'呼叫的每個參數都已顯示，或由描述檔標為隱藏',
	'every argument of the message is shown or marked hidden by the descriptor':
		'訊息的每個參數都已顯示，或由描述檔標為隱藏',
	'has code': '有程式碼',
	'no code': '沒有程式碼',
	'{}: has code': '{v0}：有程式碼',
	'{}: no code': '{v0}：沒有程式碼',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:你的帳戶沒有變化：這次模擬中，原生代幣餘額和讀到的每個代幣餘額（模擬事件中出現的每種代幣）都沒有改變|observer:發送方的帳戶沒有變化：這次模擬中，原生代幣餘額和讀到的每個代幣餘額（模擬事件中出現的每種代幣）都沒有改變}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'這個 Safe 沒有變化：這次模擬中，原生代幣餘額和讀到的每個代幣餘額（模擬事件中出現的每種代幣）都沒有改變',
	'none: read as a transaction because it has {}': '沒有：因為它有{v0}，所以當作交易讀取',
	'none: read as an EIP-7702 authorization because it has {}':
		'沒有：因為它有{v0}，所以當作 EIP-7702 授權讀取',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0}把{v1}可動用發送方代幣{v2}的授權額度設為{v3}，實際上等於無上限（至少{v4}個原始單位）：之後{v1}隨時可以轉走這些代幣，直到額度用完或被撤銷。這個函式是依{v5}位元組的選擇器辨識為{v6}；其他函式也可能共用這個選擇器，實際做什麼由合約的程式碼決定。',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'Elume 目前設定為採信來源的驗證結果，而不自行編譯：{v0}的驗證（{v1}）和 ABI 都是照{v0}的說法採用，沒有在此重現。',
	'not on any list': '不在任何清單中',
	'not checked: {} could not be loaded ({}: no list files here)':
		'未查核：無法載入{v0}（{v1}：這裡沒有清單檔案）',
	'{} serves verified sources': '{v0}提供已驗證的原始碼',
	'no verified sources found': '找不到已驗證的原始碼',
	'as {} serves it, not reproduced ({} functions)': '{v0}提供的 ABI（{v1}個函式），未在此重現',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0}位元組，由 Elume 的 RPC 服務回傳（未經證實）',
	"none, as returned by Elume's RPC service (not proven)":
		'沒有，由 Elume 的 RPC 服務回傳（未經證實）',
	'Deployer: {} sent the creation transaction': '部署者：{v0}發送了建立合約的交易',
	'Age: created {} days ({} blocks) before block {}':
		'部署時間：在區塊{v2}的{v0}天前建立（相差{v1}個區塊）',
	'Code: a contract ({} bytes of code)': '程式碼：合約（{v0}位元組的程式碼）',
	'Code: no code at this block: an account': '程式碼：在這個區塊時沒有程式碼（一般帳戶）',
	'Nonce: {} transactions sent': 'Nonce：已發送{v0}筆交易',
	'Native balance: {} wei': '原生代幣餘額：{v0} wei',
	'Name: {}': '名稱：{v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus：GoPlus 沒有為這個地址設定任何標記欄位',
	'Name not known: Blockscout gives it no name': '名稱不明：Blockscout 沒有提供名稱',
	'Name not known: Blockscout: HTTP {}': '名稱不明：Blockscout 回傳 HTTP {v0}',
	'Name not known: Blockscout: no answer in time': '名稱不明：Blockscout 沒有及時回覆',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'部署者{v0}：名稱不明：Blockscout 沒有提供名稱',
	"Transactions: {} or more (Blockscout's first page)":
		'交易數：至少{v0}筆（只計算 Blockscout 的第一頁）',
	'answered ({})': '已回覆（{v0}）',
	'Token holdings: no ERC-20 tokens': '持有代幣：沒有 ERC-20 代幣',
	'First transaction: {} in block {} ({})': '第一筆交易：區塊{v1}中的{v0}（{v2}）'
} satisfies ValueTemplates;
