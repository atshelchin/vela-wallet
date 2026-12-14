/**
 * 核心發現標題的簡單說法（繁體中文，香港）：一句說明是什麼，一句說明代表什麼（按一下才顯示）。
 * 只說它是什麼、會令什麼發生；不評價，不提供建議。動態標題按 CORE_TITLES 的 `{}` 模式寫，`v.args` 是它的值。
 */
import type { Catalogue } from './types.ts';

/** 插入值前後的半形空格：值以拉丁字母或數字開頭或結尾時才加（純文字表，沒有排版處理）。 */
const before = (s: string) => (/^[\w(]/.test(s) ? ' ' : '');
const after = (s: string) => (/[\w)]$/.test(s) ? ' ' : '');
const pad = (s: string) => `${before(s)}${s}${after(s)}`;
/** 句首的合約稱呼（`subject`，例如「USDC 這個代幣合約」），沒有時用「這個合約」。 */
const head = (s?: string) => (s ? `${s}${after(s)}` : '這個合約');

/** 「Implementation: {}」：核心在這裡傳入的每個標題（contracts.rs 的 role.title），都有一句本地說法。 */
const IMPL: Record<string, string> = {
	'No verified sources': '找不到這個代理合約實際執行的程式碼所對應的公開、可核對源代碼。',
	'Partial match': '這個代理合約實際執行的程式碼，與公開的源代碼相符，但並非逐字一致。',
	Verified: '這個代理合約實際執行的程式碼，有公開、可核對的源代碼。',
	'Code on chain not read': '這個代理合約實際執行的程式碼，未能從鏈上讀取。',
	'The sources do not reproduce the code':
		'這個代理合約實際執行的程式碼，公開的源代碼重新編譯後與鏈上的程式碼不符。',
	'Not verified locally':
		'這個代理合約實際執行的程式碼，其源代碼未能在你的瀏覽器裡編譯，所以未能核對。',
	'Not compiled locally': '這個代理合約實際執行的程式碼，其源代碼沒有在你的瀏覽器裡重新編譯核對。',
	'Sources could not be looked up':
		'這個代理合約實際執行的程式碼，未能查詢是否有公開、可核對的源代碼。'
};

export const plainZhHk: Catalogue = {
	'What the signed authorization does': {
		say: '簽署這項委託授權後，任何交易只要附上這項授權，獲委託合約的程式碼便會以你帳戶的身份執行。',
		observer:
			'簽署這項委託授權後，任何交易只要附上這項授權，獲委託合約的程式碼便會以發送方帳戶的身份執行。',
		means:
			'任何人取得這項已簽署的委託授權，都可以把它放進一筆 EIP-7702 交易，由任何帳戶發送；之後簽署這項委託授權的帳戶會執行獲委託合約的程式碼，那段程式碼可控制該帳戶內的一切，直至另一項委託授權取代現有的委託。'
	},
	"The authorization's nonce is already used": {
		say: '這項委託授權的序號已經用過，所以不會生效。',
		means: '帳戶的序號已經超過所簽的那個；序號對不上的委託授權，協議會直接略過。'
	},
	'The authorization is for a later nonce': {
		say: '這項委託授權所簽的序號，比帳戶目前的序號靠後。',
		means: '要等帳戶用完之前的序號，這項委託授權才會生效。'
	},
	"Whether the authorization's nonce is current is not determined": {
		say: '這項委託授權的序號是否為帳戶目前的序號，未能確定。',
		means:
			'未簽署的委託授權不含帳戶；沒有帳戶，就讀不到其序號，所以未能確定協議會否套用這項委託授權。'
	},
	"The signature is another account's": {
		say: '由這個簽名推算出的簽署帳戶，並非被要求簽署的那個帳戶。',
		means: '這項委託授權由另一把私鑰簽署，所以委託的會是那個帳戶，而不是請求中寫明的帳戶。'
	},
	"The order's zone has no code": {
		say: '訂單指定的 zone，在讀取的區塊上沒有程式碼。',
		means:
			'受限訂單只可由掛單方自己成交，或經 zone 同意才可成交；這個地址上沒有合約程式碼可以給予同意。'
	},
	"The signature may be checked as a contract's": {
		say: '你的帳戶執行委託的程式碼，所以這個簽名可能由那段程式碼核對。',
		observer: '發送方的帳戶執行委託的程式碼，所以這個簽名可能由那段程式碼核對。',
		means:
			'以 ERC-1271 核對簽名的一方，會向你帳戶執行的程式碼（EIP-7702）查詢，由那段程式碼決定接受什麼。',
		observerMeans:
			'以 ERC-1271 核對簽名的一方，會向發送方帳戶執行的程式碼（EIP-7702）查詢，由那段程式碼決定接受什麼。'
	},
	// 盲測 4（核心）：一批授權中某一項各自的到期時間、另一條鏈、一批調用中的 DELEGATECALL、登入訊息。
	'An allowance has already expired': {
		say: '這個簽名內有一項授權已過期。',
		means:
			'一批授權裡每種代幣都有各自的到期時間；這一項已過，只有這一項不能再用，其餘各項按各自的時間計算。'
	},
	'The typed data is for another chain': {
		say: '這段結構化訊息寫明的鏈，與請求一併提供的鏈不同。',
		means: '簽名會在簽名域寫明的鏈上核對，與錢包目前連接哪條鏈無關。'
	},
	'A call in the batch is a DELEGATECALL': {
		say: '這批調用中有一個是 DELEGATECALL。',
		means:
			'那段程式碼會以 Safe 本身的身份執行，可以控制 Safe 的儲存內容和資產；第 ① 步寫明是哪個地址。'
	},
	'Data may be a hash': {
		say: '這段訊息是 32 字節，可能是任何內容的哈希值。',
		means:
			'簽署一個哈希值，就等於簽署它所代表的內容（一筆交易、一筆 Safe 交易或一段訊息），而單看這 32 字節，看不出那是什麼。'
	},
	'A key appears twice in the typed data': {
		say: '結構化訊息裡同一個鍵出現了兩次。',
		means: '不同程式可能讀到不同的值，錢包顯示的和合約核對的，可能不是同一個。'
	},
	'The message holds hidden or direction-changing characters': {
		say: '訊息裡有隱藏字元，或會改變文字方向的字元。',
		means: '螢幕上看到的文字，可能與實際簽署的不同；Elume 會把這些字元顯示為轉義序列。'
	},
	'One owner can act alone': {
		say: '執行之後，這個 Safe 只需一個擁有人簽署就可以操作。',
		means: '門檻是 1，即任何一個擁有人都可以單獨動用這個 Safe 持有的一切。'
	},
	'What the inner message is': {
		say: '內層訊息是什麼，在這裡無法確定。',
		means: 'Safe 訊息包裹的數據沒有可讀的格式，所以 Elume 列出這些數據的長度和字節內容。'
	},
	'The sign-in URI is on another host than its domain': {
		say: '登入訊息的 URI，與訊息寫明的網域不在同一主機上。',
		means: '這次登入屬於 URI 所在的主機，而不是訊息寫明的網域。'
	},
	'Sign-in resources on other hosts': {
		say: '登入訊息亦授予其他主機上資源的存取權。',
		means: '除了訊息本身的網域，訊息亦列出其他網站上的資源；第 ① 步寫明是哪些。'
	},
	'The sign-in has no expiration time': {
		say: '登入訊息沒有寫明到期時間。',
		means: '訊息沒有寫明這次登入何時結束。'
	},
	'The sign-in expires far in the future': {
		say: '這次登入的有效期可長達一年或以上。',
		means: '這次登入的到期時間在簽發時間之後一年或以上。'
	},
	"The sign-in domain is the message's claim": {
		say: '登入訊息裡寫的網站，只是訊息本身的說法。',
		means:
			'錢包會把這個網站與實際發出請求的網站比對；Elume 看不到後者，所以這個網域只是訊息的聲明。'
	},
	'Called function: no database name fits': {
		say: '簽名數據庫裡沒有任何名稱與這次調用相符。',
		means: '數據庫裡有這個函數編號的名稱，但沒有一個的參數與調用數據相符，所以未能識別是哪個函數。'
	},
	'On a block list': {
		say: '對方在一份封鎖名單上。',
		means:
			'名單的發布者把這個地址列為應拒絕往來的地址；這是關於這份名單的事實，並非 Elume 的判斷。第 ① 步寫明是哪份名單。'
	},
	"A token's events and its balance differ by rounding": {
		say: '代幣事件報告的數量與餘額的實際變化，因捨入而相差少許。',
		means:
			'代幣事件報告的數量，與餘額實際變動的數量相差約一個最小單位；以份額記帳的代幣在捨入時會出現這種情況。'
	},
	"A token's events and its balances disagree": {
		say: '代幣事件報告的數量與餘額的實際變化不一致。',
		means:
			'代幣自己發出的事件所報告的數量，並非這次模擬中餘額實際變動的數量（以份額記帳的代幣在捨入時，可能相差一個最小單位）。'
	},
	'The request fails in simulation': {
		say: '按這次模擬，這項請求會失敗：合約會中止執行，請求要做的事都不會發生。',
		means:
			'模擬按讀取到的鏈上狀態執行這項請求；在這個狀態下，調用會失敗，所有改動都會還原。第 ② 步列出合約給出的原因。'
	},
	'The calldata is not encoded canonically': {
		say: '調用數據裡有函數不會讀取的多餘字節，或位置不規範的字節。',
		means:
			'錢包解讀後顯示的內容，可能與合約實際執行的不同；這些多餘字節（填充、尾隨數據）函數會略過，但仍是簽署內容的一部分。'
	},
	"A router command's input is not encoded canonically": {
		say: '路由合約的其中一條指令帶有多餘或位置不規範的字節。',
		means: '錢包為這條指令顯示的內容，可能與路由合約實際執行的不同。'
	},
	'The calldata does not fit the function': {
		say: '調用數據的結構與函數要求的不符。',
		means: 'Elume 未能按函數的方式讀出參數；這個調用實際會做什麼，未能確定。'
	},
	'No candidate signature fits the calldata': {
		say: '已知的函數簽名之中，沒有一個與這些字節相符。',
		means: 'Elume 無法判斷調用的是哪個函數，參數又是什麼。'
	},
	'More than one signature fits these bytes': {
		say: '有多於一個已知函數與這些字節相符。',
		means: '單憑字節，無法判斷是哪一個函數。'
	},
	'The rendering rests on bytes that do not decode strictly': {
		say: '這段可讀說明所依據的字節，未能嚴格解碼。',
		means: '這段說明顯示的內容，未必與合約實際讀取的完全一致。'
	},
	'The rendering shows a value the bytes do not hold': {
		say: '這段可讀說明顯示了一個所簽字節中沒有的值。',
		means: 'Elume 在這裡解碼出的數值，讀自請求的字節；那段說明只是其作者的說法。'
	},
	// 授權與簽名
	'Grants an allowance': {
		say: '這會讓對方可以動用你的代幣，直至你撤銷授權。',
		observer: '這會讓對方可以動用發送方的代幣，直至發送方撤銷授權。',
		means: '授權之後，對方毋須再經你同意，就可以在授權額度內轉走代幣。',
		observerMeans: '授權之後，對方毋須再經發送方同意，就可以在授權額度內轉走代幣。'
	},
	'Grants a token allowance': {
		say: '這會讓對方可以動用你一定數量的代幣。',
		observer: '這會讓對方可以動用發送方一定數量的代幣。',
		means: '直至額度用完或你撤銷授權，對方隨時都可以轉走這些代幣。',
		observerMeans: '直至額度用完或發送方撤銷授權，對方隨時都可以轉走這些代幣。'
	},
	'Grants an unlimited token allowance': {
		say: '這會讓對方可以動用你這種代幣，數量無上限。',
		observer: '這會讓對方可以動用發送方這種代幣，數量無上限。',
		means: '無上限的授權亦包括你日後收到的這種代幣，直至你撤銷授權。',
		observerMeans: '無上限的授權亦包括發送方日後收到的這種代幣，直至發送方撤銷授權。'
	},
	'Grants an unlimited token allowance by permit': {
		say: '這個簽名會讓對方可以動用你的這種代幣，數量無上限，而你毋須發送任何交易。',
		observer: '這個簽名會讓對方可以動用發送方的這種代幣，數量無上限，而發送方毋須發送任何交易。',
		means: '這類 Permit 簽名任何人都可以提交上鏈；提交之後，效果與一項無上限的授權相同。'
	},
	'Grants a Permit2 allowance': {
		say: '這會讓對方可以透過 Permit2 轉走你的代幣。',
		observer: '這會讓對方可以透過 Permit2 轉走發送方的代幣。',
		means: '在授權設定的額度和期限內，對方可以透過 Permit2 轉走你的代幣，毋須再經你同意。',
		observerMeans:
			'在授權設定的額度和期限內，對方可以透過 Permit2 轉走發送方的代幣，毋須再經發送方同意。'
	},
	'Grants an unlimited Permit2 allowance': {
		say: '這會讓對方可以透過 Permit2 轉走這種代幣，數量無上限。',
		means: '這種代幣你持有多少，都可以透過 Permit2 轉走，直至授權到期或被撤銷。',
		observerMeans: '這種代幣發送方持有多少，都可以透過 Permit2 轉走，直至授權到期或被撤銷。'
	},
	'Unlimited Permit2 allowance': {
		say: '對方可以透過 Permit2 轉走你持有的全部這種代幣。',
		observer: '對方可以透過 Permit2 轉走發送方持有的全部這種代幣。',
		means: '額度沒有上限：你錢包裡這種代幣有多少，直至到期為止都可以全數轉走。',
		observerMeans: '額度沒有上限：發送方錢包裡這種代幣有多少，直至到期為止都可以全數轉走。'
	},
	'Unlimited allowance': {
		say: '對方可以轉走你全部這種代幣，包括現在持有的和日後收到的。',
		observer: '對方可以轉走發送方全部這種代幣，包括現在持有的和日後收到的。',
		means: '這項授權會一直有效，直至你撤銷授權。',
		observerMeans: '這項授權會一直有效，直至發送方撤銷授權。'
	},
	'The allowance never expires': {
		say: '這項授權實際上沒有到期時間。',
		means: '這項授權會一直有效，直至你撤銷授權或額度用完。',
		observerMeans: '這項授權會一直有效，直至發送方撤銷授權或額度用完。'
	},
	'No practical deadline': {
		say: '這個簽名實際上沒有截止時間。',
		means: '在使用之前，這個簽名隨時都可以提交上鏈。'
	},
	'Already expired': {
		say: '這個簽名已經過了截止時間。',
		means: '截止時間早於最新區塊的時間，鏈上會拒絕這個簽名，所以已不能再使用。'
	},
	'The nonce is already used': {
		say: '這個簽名的序號已經用過。',
		means: '每個序號只能用一次；這個已經用過，所以這個簽名不會再生效。'
	},
	'Permit2 cannot move this token yet': {
		say: '你尚未授權 Permit2 動用這種代幣，所以這個簽名暫時無法轉走這種代幣。',
		observer: '發送方並沒有授權 Permit2 動用這種代幣，所以這個簽名暫時無法轉走這種代幣。',
		means: '要另外授權 Permit2 之後，這個簽名才可以被使用。'
	},
	'The recipient is not signed': {
		say: '代幣最終轉到哪裡，並不在你簽署的內容裡。',
		observer: '代幣最終轉到哪裡，並不在發送方簽署的內容裡。',
		means: '使用這個簽名的人，可以自行決定代幣轉到哪裡。'
	},
	'The spender has no code': {
		say: '獲授權的地址上沒有合約程式碼。',
		means: '這個地址可能是由私鑰控制的普通帳戶，也可能是一個尚未在這條鏈上部署的合約。'
	},
	'Who the spender is': {
		say: 'Elume 沒有查詢獲授權方是誰。',
		means: '獲授權方是已知的合約還是某人的帳戶，這次沒有核實。'
	},
	'What it lets someone do': {
		say: '你把這個簽名交出之後，任何取得簽名的人都可以按簽名所寫的內容行事。',
		observer: '發送方把這個簽名交出之後，任何取得簽名的人都可以按簽名所寫的內容行事。',
		means: '會否使用、何時使用，由持有這個簽名的人決定。'
	},
	'Grants a delegate': {
		say: '這會讓另一個地址在某個合約內代你操作。',
		observer: '這會讓另一個地址在某個合約內代發送方操作。',
		means: '獲委託方在那個合約內可以做什麼（借入、贖回、轉移倉位等），取決於那個合約的程式碼。'
	},
	'Transfers ownership': {
		say: '這會把一個合約的擁有權交給另一個地址。',
		means: '新擁有人可以做什麼（升級合約、更改設定、轉走合約持有的資產），取決於合約的程式碼。'
	},
	'Delegates the account (EIP-7702)': {
		say: '這會讓你的帳戶改為執行另一個合約的程式碼（EIP-7702）。',
		observer: '這會讓發送方的帳戶改為執行另一個合約的程式碼（EIP-7702）。',
		means: '設定之後，那段程式碼可以控制帳戶持有的一切。'
	},
	'Delegation assumed': {
		say: '這次檢查假設你會簽署這項委託。',
		observer: '這次檢查假設發送方會簽署這項委託。',
		means:
			'請求沒有附上已簽署的委託，所以 Elume 假設委託按這條鏈和你的下一個序號簽署；實際簽署的如有不同，結果亦會不同。',
		observerMeans:
			'請求沒有附上已簽署的委託，所以 Elume 假設委託按這條鏈和發送方的下一個序號簽署；實際簽署的如有不同，結果亦會不同。'
	},
	'ETH sent to the account afterwards leaves it': {
		say: '委託之後，轉入你帳戶的 ETH 不會留下，而會轉到另一個地址。',
		observer: '委託之後，轉入發送方帳戶的 ETH 不會留下，而會轉到另一個地址。',
		means: '模擬顯示，帳戶的新程式碼會把收到的 ETH 轉走。'
	},
	'Checked through the delegate': {
		say: '這裡檢查的是你的帳戶所委託的程式碼。',
		observer: '這裡檢查的是發送方的帳戶所委託的程式碼。',
		means: '帳戶日後可以更改委託；這裡描述的是委託目前的狀態。'
	},
	'Domain has no chain ID': {
		say: '這項簽名請求沒有寫明是哪條鏈。',
		means:
			'這項請求的簽名域沒有鏈 ID。這個簽名在其他鏈上會否同樣被接受，取決於核對簽名的合約會否自行加入鏈 ID；Elume 未有確定這一點。'
	},
	'Not bound to a chain': {
		say: '這個簽名可能在其他鏈上同樣可以使用。',
		means: '只要其他鏈上的同一個合約接受這個簽名，簽名在那條鏈上同樣有效。'
	},
	'Whether the token honours this': {
		say: 'Elume 沒有核對這種代幣是否按標準處理這類簽名。',
		means: '代幣實際怎樣處理，由代幣本身的程式碼決定。'
	},
	'Looks like Sign-In with Ethereum (EIP-4361)': {
		say: '這是一段用你的錢包登入網站的訊息。',
		observer: '這是一段用發送方的錢包登入網站的訊息。',
		means: 'Elume 沒有核對訊息寫明的網站，是否就是請你簽署的那個網站。',
		observerMeans: 'Elume 沒有核對訊息寫明的網站，是否就是請發送方簽署的那個網站。'
	},

	// 訂單
	'Part of the proceeds goes to another address': {
		say: '訂單支付的款項有一部分會轉到另一個地址。',
		means: '除了付給你的部分，訂單亦寫明有一筆款項付給其他人。',
		observerMeans: '除了付給發送方的部分，訂單亦寫明有一筆款項付給其他人。'
	},
	'Almost nothing comes back to the offerer': {
		say: '這筆訂單付出資產，換回的卻幾乎沒有。',
		means: '訂單付給你的總數非常少；誰成交這筆訂單，誰就可以取得你付出的資產。',
		observerMeans: '訂單付給發送方的總數非常少；誰成交這筆訂單，誰就可以取得發送方付出的資產。'
	},
	'What comes back to the offerer': {
		say: '這筆訂單寫明你付出資產後可換回什麼；這裡不知道價格。',
		observer: '這筆訂單寫明發送方付出資產後可換回什麼；這裡不知道價格。',
		means: 'Elume 讀取的是數額，而不是這些資產值多少：請自行比較兩者。'
	},
	'Nothing comes back to the signer': {
		say: '你付出資產，而這筆訂單付出的一切都會給其他地址。',
		observer: '發送方付出資產，而這筆訂單付出的一切都會給其他地址。',
		means: '誰成交這筆訂單，誰就可以取得你付出的資產；訂單付出的，沒有一樣會到你手上。',
		observerMeans: '誰成交這筆訂單，誰就可以取得發送方付出的資產；訂單付出的，沒有一樣會到發送方手上。'
	},
	'Cancelling it before it is used': {
		say: '這個簽名在使用之前要怎樣取消：靠它的序號，而不是撤銷授權。',
		means: '撤銷授權之後，這個簽名仍然可以使用；只有用掉它的序號，才能令它作廢。'
	},
	'The sign-in account is not the signer': {
		say: '這則訊息要登入的帳戶，並非被要求簽署它的那個帳戶。',
		means: '簽名會是你的，但所簽的是一則寫著另一個帳戶的訊息。',
		observerMeans: '簽名會是發送方的，但所簽的是一則寫著另一個帳戶的訊息。'
	},
	'A module can act for the Safe alone': {
		say: '這會啟用一個模組：此後它毋須任何擁有人簽署，就能從 Safe 轉走任何資產。',
		means: '在這個模組被停用之前，擁有人的簽署門檻對它並不適用。'
	},
	"Another account's assets move": {
		say: '在這次執行中，另一個帳戶的資產被轉出。',
		means: '重新執行顯示，有資產離開了發送方以外的某個帳戶。'
	},
	'The data reads as a grant, but the address has no code': {
		say: '數據看來像一項授權，但被調用的地址沒有程式碼，所以那裡什麼都不會執行。',
		means: '在所讀取的區塊，這次調用不會授權，亦不會轉走任何東西；之後仍有可能有人在那裡部署程式碼。'
	},
	'Nothing comes back to the offerer': {
		say: '這筆訂單付出資產，卻不會付給你任何東西。',
		observer: '這筆訂單付出資產，卻不會付給發送方任何東西。',
		means: '誰成交這筆訂單，誰就可以取得你付出的資產；如有任何付款，都會付給其他人。',
		observerMeans: '誰成交這筆訂單，誰就可以取得發送方付出的資產；如有任何付款，都會付給其他人。'
	},
	'Payments to others': {
		say: '這筆訂單的款項會付給你以外的地址。',
		observer: '這筆訂單的款項會付給發送方以外的地址。',
		means: '訂單中有部分款項指定付給其他人。'
	},
	'What comes back for each item given': {
		say: '這筆訂單把多項資產一併出售，但沒有寫明每一項換回多少。',
		means: '訂單只寫明換回的總數，沒有按項目分開。'
	},
	'What the items are worth': {
		say: 'Elume 不知道這些資產值多少。',
		means: '這裡沒有價格，只有付出什麼和換回什麼。'
	},
	'Whether the items can move': {
		say: 'Elume 沒有檢查這些資產目前能否轉移。',
		means: '成交需要你授權 Seaport（或 Seaport 的通道合約）；這次沒有讀取這項授權。',
		observerMeans: '成交需要發送方授權 Seaport（或 Seaport 的通道合約）；這次沒有讀取這項授權。'
	},
	'Whether the tokens can move': {
		say: 'Elume 沒有檢查你出售的代幣是否已授權給結算合約。',
		observer: 'Elume 沒有檢查發送方出售的代幣是否已授權給結算合約。',
		means: 'CoW 成交需要你授權 CoW 的中轉合約（vault relayer）；這次沒有讀取這項授權。',
		observerMeans: 'CoW 成交需要發送方授權 CoW 的中轉合約（vault relayer）；這次沒有讀取這項授權。'
	},
	'The reactor cannot fill this order as signed': {
		say: '簽名中的數量與訂單不符，所以按目前簽署的內容無法成交。',
		means: '撮合合約會按訂單重新計算轉帳內容並核對簽名；兩者不符就會拒絕。'
	},
	"UniswapX's order format, but not a reactor Elume lists": {
		say: '這看來是一筆 UniswapX 訂單，但接收簽名的地址並不在 Elume 所列的 UniswapX 合約之中。',
		means: 'UniswapX 訂單一般交由 UniswapX 公開的撮合合約處理；這個地址不在那份名單上。'
	},
	'What the witness means': {
		say: '簽名附帶的訂單內容，由對方的合約解讀。',
		means: 'Elume 沒有解讀這些訂單內容具體承諾了什麼。'
	},
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer": {
		say: '這筆訂單裡有一個 Hook，會把你的代幣授權或轉給 CoW 中轉合約以外的地址。',
		observer: '這筆訂單裡有一個 Hook，會把發送方的代幣授權或轉給 CoW 中轉合約以外的地址。',
		means: 'Hook 會在成交前後自動執行；這個 Hook 會憑你的簽名，把你代幣的使用權交出去。',
		observerMeans:
			'Hook 會在成交前後自動執行；這個 Hook 會憑發送方的簽名，把發送方代幣的使用權交出去。'
	},

	// 兌換
	'Accepts less than this run returned': {
		say: (v) =>
			v.min && v.got
				? `這筆兌換的最少收到數量是 ${v.min}${v.assumed ? '（假設以收到的代幣為單位）' : ''}；這次模擬換到 ${v.got}。`
				: '這筆兌換的最少收到數量，低於這次模擬換到的數量。',
		means: '如價格變動或有人搶先交易，你收到的數量可能遠少於現在顯示的。',
		observerMeans: '如價格變動或有人搶先交易，發送方收到的數量可能遠少於現在顯示的。'
	},

	// 合約
	'Upgradeable proxy': {
		say: (v) => `${head(v.subject)}的程式碼可以由管理它的人更換。`,
		means:
			'它儲存了所執行程式碼的地址：你看到的是那段程式碼目前的樣子，控制代理合約的人可以隨時把它指向其他程式碼。'
	},
	'Proxy readings disagree': {
		say: (v) => `${head(v.subject)}實際執行的是哪段程式碼，兩個來源說法不一。`,
		means: '代理合約會把每次調用交給另一段程式碼執行；不同來源指出的程式碼並不相同。'
	},
	'Not a recognized proxy': {
		say: (v) => `${head(v.subject)}會調用其他程式碼，但並非常見的代理合約結構。`,
		means: '這個合約可能是自訂的代理合約，或是使用程式庫的程式碼；實際執行什麼，未能完全確定。'
	},
	'No verified sources': {
		say: (v) => `找不到${v.subject ? pad(v.subject) : '這個合約'}公開、可核對的源代碼。`,
		means: '沒有源代碼，就無法讀出合約會做什麼。'
	},
	'Implementation: {}': {
		say: (v) =>
			IMPL[v.args[0]] ?? '關於這個代理合約實際執行的程式碼，另有一項說明，詳見專業模式的完整報告。',
		means: '代理合約會把每次調用交給那段程式碼，所以由那段程式碼決定合約會做什麼。'
	},
	'Partial match': {
		say: (v) => `${head(v.subject)}公開的源代碼與鏈上程式碼相符，但並非逐字一致。`,
		means: '程式碼相同，只是註釋、名稱或檔案結構可能有差異。'
	},
	'Function not in the ABI': {
		say: '調用的函數不在這個合約公開的介面裡。',
		means: '這次調用可能會執行 Elume 未能識別的程式碼，例如自訂的代理合約或後備函數（fallback）。'
	},
	'Called function, probably {}': {
		say: (v) => `調用的函數可能是${before(v.args[0])}${v.args[0]}。`,
		means: '這是按函數編號在公開數據庫中查到的；不同函數可能共用同一個編號。'
	},
	'Arguments, if the function is {}': {
		say: (v) => `如果函數是${before(v.args[0])}${v.args[0]}，參數會這樣解讀。`,
		means: '由於沒有合約本身的介面，參數按查到的函數解讀。'
	},
	'Not a contract': {
		say: '讀取時這個地址上沒有合約程式碼（日後仍可能有程式碼部署到這裡）。',
		means: '發送到這個地址的數據目前不會執行任何程式碼；日後這裡會部署什麼，Elume 無法得知。'
	},
	'Address profile': {
		say: 'Elume 向區塊鏈瀏覽器查詢了這個地址的資料。',
		means: '例如由誰建立、何時建立、有過多少筆交易；這些都是區塊鏈瀏覽器的說法。'
	},
	'EntryPoint {}': {
		say: (v) => `這是 EntryPoint ${v.args[0]}${after(v.args[0])}的標準地址。`,
		means: 'EntryPoint 是智能帳戶共用的入口合約；這裡只核對了地址。'
	},
	'Names shown for addresses': {
		say: '這頁顯示的名稱，是代幣和地址自己設定的名稱。',
		means: '合約可以隨意為自己命名，所以每個名稱旁邊都附上地址。'
	},
	"Rendered with Elume's ERC-20 template": {
		say: '這裡按標準代幣操作顯示。',
		means:
			'找不到這個合約的描述檔案；這個合約的函數編號屬於代幣函數，所以按代幣操作解讀。但合約的行為未必與標準代幣相同。'
	},
	'What the token list and the ERC-20 template say this does': {
		say: '這是按代幣列表和標準代幣範本解讀出的操作。',
		means: '列表提供代幣的名稱，標準說明函數的作用；實際會發生什麼，由代幣本身的程式碼決定。'
	},
	'What the template says this does': {
		say: '這是按標準代幣範本解讀出的操作。',
		means: '範本按函數編號套用；實際會發生什麼，由合約的程式碼決定。'
	},
	'What the descriptor says this does': {
		say: '這是錢包描述檔案對這項操作的說法。',
		means: '這個說法來自描述檔案的作者，並非從合約程式碼推導出來。'
	},
	'Descriptor not attested': {
		say: '沒有你信任的審計方為這份描述檔案出具證明。',
		means: '所以這份描述檔案顯示的內容只可作預覽。'
	},
	'Arguments the descriptor hides on purpose': {
		say: '描述檔案刻意隱藏了部分參數。',
		means: '這些參數仍在你簽署的內容裡，只是錢包不會顯示。',
		observerMeans: '這些參數仍在發送方簽署的內容裡，只是錢包不會顯示。'
	},
	'Arguments this rendering does not show': {
		say: '有些參數在你簽署的內容裡，但這次的顯示沒有列出。',
		observer: '有些參數在發送方簽署的內容裡，但這次的顯示沒有列出。',
		means: '描述檔案既沒有顯示這些參數，也沒有把它們標為隱藏。'
	},
	'The rendering is incomplete': {
		say: '錢包描述檔案未能解讀這項請求的全部內容。',
		means: '其中一部分沒有對應的顯示格式。'
	},
	'contract call': {
		say: '這是一次合約調用。',
		means: '這筆交易會調用合約的函數；會發生什麼，由合約的程式碼決定。'
	},
	'plain transfer, by shape': {
		say: '這看來是一筆普通轉帳。',
		means: '這筆交易沒有附帶調用數據；如接收方是合約，合約的程式碼仍可能執行。'
	},
	'Transaction type: not stated': {
		say: '請求沒有寫明交易類型，由錢包決定。',
		means: '交易類型決定網絡費用等欄位如何填寫。'
	},
	'Transaction type: set code (EIP-7702)': {
		say: '這筆交易會更改帳戶的程式碼（EIP-7702）。',
		means: '這類交易可以把你帳戶的程式碼設定為某個合約的程式碼。',
		observerMeans: '這類交易可以把發送方帳戶的程式碼設定為某個合約的程式碼。'
	},
	'Transaction type: legacy': {
		say: '交易類型：傳統交易。',
		means: '交易類型決定網絡費用等欄位如何填寫。'
	},
	'Transaction type: access list (EIP-2930)': {
		say: '交易類型：存取列表（EIP-2930）。',
		means: '交易類型決定網絡費用等欄位如何填寫。'
	},
	'Transaction type: dynamic fee (EIP-1559)': {
		say: '交易類型：動態費用（EIP-1559）。',
		means: '交易類型決定網絡費用等欄位如何填寫。'
	},
	'Transaction type: blob (EIP-4844)': {
		say: '交易類型：blob（EIP-4844）。',
		means: '交易類型決定網絡費用等欄位如何填寫。'
	},
	"The account's own call is interpreted by its code": {
		say: '智能帳戶要執行的內容，由帳戶本身的程式碼解讀。',
		means: '每種智能帳戶各有不同；只有找到描述檔案時，才會顯示其解讀。'
	},
	'What the call forwards, by its signature': {
		say: '按函數名稱看，這個調用會轉而執行其他調用。',
		means: '這只是從名稱推斷；實際執行什麼，由合約的程式碼決定。'
	},

	// 智能帳戶與 Safe
	'A failing operation is still included': {
		say: '即使這個操作失敗，仍會被納入區塊，網絡費用照付。',
		means: '失敗只會還原操作的效果，網絡費用不會退回。'
	},
	'Refused by the EntryPoint, then run without it': {
		say: 'EntryPoint 拒絕了這個操作；以下是不經 EntryPoint、直接執行這個操作的結果。',
		means: '按原樣提交，這個操作不會執行，除非失敗的原因是只有 Bundler 才會提供的內容。'
	},
	Validation: {
		say: '這個操作未能通過 EntryPoint 的驗證。',
		means: '未通過驗證的操作不會執行；Elume 略過驗證執行了這個操作，所以結果只屬近似。'
	},
	'User operation execution context': {
		say: '這次模擬的執行方式，與真正由 Bundler 提交時略有不同。',
		means: '調用方與真實情況一致，但發送交易的地址和 Gas 上限是近似值。'
	},
	'Safe execution context': {
		say: '這次模擬以 Safe 本身的身份執行。',
		means: '與鏈上一樣，由 Safe 發出調用。'
	},
	'Approvals assumed': {
		say: '模擬假設其他擁有人已經確認。',
		means: 'Safe 需要足夠數目的擁有人確認；這裡假設已經足夠，並沒有用真實簽名核對。'
	},
	'Approvals given as approved hashes': {
		say: '模擬以另一種形式提供擁有人確認。',
		means: '對 Safe 而言效果相同；但如有 Guard（守衛合約）檢查簽名的字節，可能會看到分別。'
	},
	DELEGATECALL: {
		say: '這會以你的 Safe 本身的身份執行其他程式碼。',
		observer: '這會以發送方的 Safe 本身的身份執行其他程式碼。',
		means: '那段程式碼可以完全控制 Safe 的儲存內容和資產。'
	},
	'DELEGATECALL to {}': {
		say: (v) => `這會以你的 Safe 本身的身份執行${pad(v.args[0])}的程式碼。`,
		observer: (v) => `這會以發送方的 Safe 本身的身份執行${pad(v.args[0])}的程式碼。`,
		means: 'DELEGATECALL 會在 Safe 內部執行目標程式碼，並擁有 Safe 本身的權限。'
	},
	'DELEGATECALL, emulated': {
		say: '模擬以替代方式，讓目標程式碼以 Safe 的身份執行，與 Safe 真正執行時並不完全相同。',
		means:
			'那段程式碼看到的調用方、在調用中讀到的 Safe 本身的程式碼，以及 Safe 在調用前後的檢查、Guard（守衛合約）和退款，都可能與真實執行時不同。'
	},
	'A DELEGATECALL that reads as a token call': {
		say: '這看來是一次代幣轉帳，實際上卻是以 Safe 本身的身份執行其他程式碼。',
		means: '函數名稱只是名稱；執行的是目標的程式碼，那段程式碼可以動用 Safe 擁有的一切。'
	},
	'The Safe would not execute it as signed': {
		say: '按目前簽署的內容，Safe 不會執行這筆交易。',
		means: '原因可能是序號已經用過；所以沒有模擬，也沒有顯示任何效果。'
	},
	"The Safe's implementation changes": {
		say: '這會更換你的 Safe 所執行的程式碼。',
		observer: '這會更換發送方的 Safe 所執行的程式碼。',
		means: '更換之後，Safe 的一切行為都由新的程式碼決定。'
	},
	"What the Safe's call does": {
		say: 'Elume 未能把這筆 Safe 交易歸納為幾項清楚的操作。',
		means: '專業模式的完整報告列出了已知的內容。'
	},
	'Whether the nonce is current': {
		say: 'Elume 沒有檢查這筆 Safe 交易的序號是否為目前的序號。',
		means: '如果是將來的序號，這個簽名日後仍可能被使用。'
	},
	'Who owns the Safe': {
		say: 'Elume 沒有檢查你是否這個 Safe 的擁有人，也沒有檢查需要多少個擁有人簽署。',
		observer: 'Elume 沒有檢查發送方是否這個 Safe 的擁有人，也沒有檢查需要多少個擁有人簽署。',
		means: '這次沒有從鏈上讀取這些資料。'
	},
	'What the delegatecall does beyond one run': {
		say: '那段程式碼在其他情況下會做什麼，這次模擬無法顯示。',
		means: '模擬只按一個區塊的狀態執行了一次。'
	},
	'Who signs it': {
		say: '請求沒有寫明由誰簽署。',
		means: '所以簽署人是否擁有這些資產、會否收到款項，在這裡無法判斷。'
	},
	"The verifying contract (not Permit2's canonical address)": {
		say: '核對這個簽名的合約，並不在 Permit2 的標準地址。',
		means:
			'這個合約使用 Permit2 的格式，卻指定另一個地址核對簽名；那個地址的程式碼決定這個簽名可以做什麼。'
	},
	'What is signed': {
		say: 'Elume 未能確定實際簽署的是什麼。',
		means: '匯出的數據沒有寫明是哪條鏈上的哪個 Safe，而擁有人簽署的摘要正是按這兩項計算的。'
	},
	'Not compiled locally': {
		say: '這個合約的源代碼沒有在你的瀏覽器裡重新編譯核對。',
		means: '這裡採信源代碼平台本身的核對結果，沒有自行重現。'
	},
	"Called function, per {}'s ABI": {
		say: (v) => `按${pad(v.args[0])}提供的介面，調用的函數解讀如下。`,
		means: '介面來自這個平台，是平台的說法，並沒有在這裡重現。'
	},
	"Arguments, per {}'s ABI": {
		say: (v) => `參數按${pad(v.args[0])}提供的介面解讀。`,
		means: '參數的類型和名稱來自這個平台，是平台的說法。'
	},
	'Universal Router commands': {
		say: '這是一組 Uniswap 路由合約的指令，按 Uniswap 公布的指令表逐條解讀。',
		means: '合約是否按這張表執行，由合約的程式碼決定。'
	},
	'V4 swap actions are listed by name only': {
		say: '其中的 V4 兌換步驟只列出名稱，沒有解讀參數。',
		means: '每一步兌換多少、為誰兌換，這裡沒有解讀。'
	},
	'Run through the EntryPoint': {
		say: '這次模擬像 Bundler 一樣，透過 EntryPoint 執行了這個操作。',
		means: '所以 EntryPoint 的檢查（簽名、網絡費用）亦一併執行了。'
	},
	'An authorization would be skipped': {
		say: '這項委託授權的簽名、序號或鏈不相符，所以網絡會略過這項授權，不會產生任何委託。',
		means: '網絡只會套用簽名、序號和鏈都相符的委託授權；其他的都會被略過。'
	},
	'An authorization is skipped': {
		say: '在模擬中，網絡略過了這項委託授權，所以帳戶沒有被委託。',
		means: '被略過的委託授權不會改變帳戶的程式碼；交易的其餘部分照常執行。'
	},
	'Whether an authorization applies is not determined': {
		say: 'Elume 未能確定這項委託授權會否生效。',
		means: '這取決於簽名、帳戶當時的序號和鏈，這裡未能全部核對。'
	},
	'An authorization valid on every chain': {
		say: '這項委託授權在所有鏈上都有效。',
		means:
			'這項委託授權的鏈 ID 是 0，所以只要帳戶的序號相符，同一個簽名在任何 EVM 鏈上都會委託這個帳戶。'
	},
	'An address fails its checksum': {
		say: '請求中有一個地址的大小寫校驗不符。',
		means:
			'打錯字或手動修改都可能造成這種情況；地址按寫法讀取，但這是否就是原本想要的地址，無法得知。'
	},
	'The account does not answer as a Safe': {
		say: '這個帳戶的回應不像 Safe。',
		means:
			'為這個帳戶簽署的 Safe 交易，只有在帳戶確實是 Safe（或運作方式與 Safe 相同）時才會執行；這裡的效果是假設帳戶是 Safe 而模擬出來的。'
	},
	'No approval answered': {
		say: 'Elume 未能讀取這些資產是否已授權給成交方。',
		means: '合約沒有回應授權查詢，所以這些資產能否轉移，未能確定。'
	},
	'No code at a listed address': {
		say: '這個地址在 Elume 的名單上，但在這條鏈上沒有程式碼。',
		means: '在這條鏈上，這個地址並非名單上的那個合約，所以不會為它顯示名稱。'
	},
	'Read at the latest block, not the position asked for': {
		say: '這個合約按最新區塊讀取，而非按所要求的區塊。',
		means: '所要求的區塊無法讀取，所以合約的程式碼和狀態，可能與模擬所用的不同。'
	},
	'The message mentions what a transaction would': {
		say: '訊息文字提到只有交易才會做的事（例如轉帳、授權）。',
		means: '簽署訊息本身不會轉移任何資產；持有簽名的一方會用這個簽名做什麼，無法得知。'
	},
	'The order cannot be filled yet': {
		say: '訂單付出的資產尚未授權給 Seaport（或其 conduit 合約），所以暫時無法成交。',
		means: '你授權之前，這些資產無法轉移，所以按目前情況，訂單無法成交。',
		observerMeans: '發送方授權之前，這些資產無法轉移，所以按目前情況，訂單無法成交。'
	},
	'What accepts this signature': {
		say: 'Elume 無法判斷這個簽名由誰接受。',
		means: '訊息簽名由收到簽名的程式碼或服務核對；請求沒有寫明是哪一個。'
	},
	'Where this signature is used': {
		say: 'Elume 無法判斷這個簽名會在哪裡使用。',
		means: '除非訊息文字寫明，否則訊息簽名不會與任何網站、合約或鏈綁定。'
	},
	'The offerer does not own an offered item': {
		say: '簽署人並不擁有這筆訂單付出的其中一項資產。',
		means: '簽署人擁有這項資產之前，資產無法轉移，所以按目前情況，訂單無法成交。'
	},
	ABI: {
		say: '找不到這個合約的介面（ABI），所以無法逐項解讀這次調用。',
		means: 'ABI 列出合約的函數和參數；沒有 ABI，就只有函數編號可以參考。'
	},
	// 模擬
	'Fees, nonce and block': {
		say: '模擬不收取網絡費用，也不核對序號。',
		means: '真實交易還須支付網絡費用（Gas 費）；區塊時間等資料，取自讀取鏈上狀態時的那個區塊。'
	},
	'What a simulation cannot promise': {
		say: '交易納入區塊之前，鏈上狀態可能改變，結果亦可能不同。',
		means: '餘額、價格、授權，以及排在你之前的交易，都可能改變結果。',
		observerMeans: '餘額、價格、授權，以及排在這筆交易之前的交易，都可能改變結果。'
	},
	"Events are the tokens' own account": {
		say: '顯示的代幣轉帳，是代幣合約自己報告的。',
		means: '合約可以報告任何內容；ETH 的變動則來自模擬本身。'
	},
	'Other events': {
		say: '這筆交易亦留下一些並非標準代幣事件的紀錄。',
		means: '這些紀錄可能報告了什麼，這裡沒有顯示。'
	},
	'Assets leave your account and nothing comes back': {
		say: '資產會離開你的帳戶，卻沒有任何資產轉回來。',
		observer: '資產會離開發送方的帳戶，卻沒有任何資產轉回來。',
		means: '付款或贈送是這樣，資產被拿走也是這樣；分別在於資產去了哪裡。'
	},
	"Assets leave the sender's account and nothing comes back": {
		say: '資產會離開發送方的帳戶，卻沒有任何資產轉回來。',
		means: '付款或贈送是這樣，資產被拿走也是這樣；分別在於資產去了哪裡。'
	},
	'Assets leave the Safe and nothing comes back': {
		say: '資產會離開這個 Safe，卻沒有任何資產轉回來。',
		means: '付款或贈送是這樣，資產被拿走也是這樣；分別在於資產去了哪裡。'
	},
	'The simulation is incomplete': {
		say: '模擬沒有完成，所以沒有顯示結果。',
		means: 'Elume 寧可不顯示，也不會給出只有一半的結果。'
	},
	'The chain could not be read': {
		say: 'Elume 未能從鏈上讀取所需的數據。',
		means: '所以這裡不顯示部分結果。'
	},
	'Whether assets move: the simulation did not run': {
		say: '沒有執行模擬，所以未能確定資產會否轉移。',
		means: '請求沒有寫明網絡，也沒有選擇網絡。'
	},
	'What the request moves when it runs': {
		say: '這裡列出的是請求數據寫明的內容，並非執行後顯示的結果。',
		means: '模擬沒有顯示這些內容，所以只按請求的數據解讀。'
	},
	'Sends tokens': {
		say: '這會把代幣轉給另一個地址。',
		means: '按函數編號，這被識別為標準的代幣轉帳。'
	},
	'Which tokens these are': {
		say: 'Elume 沒有讀取這些代幣的名稱和小數位數。',
		means: '所以數量以最小單位的原始數字顯示。'
	}
};
