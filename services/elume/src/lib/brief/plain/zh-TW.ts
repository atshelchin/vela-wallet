/**
 * 核心發現標題的白話說明（繁體中文，台灣）：一句說它是什麼，一句說這代表什麼（點開才顯示）。
 * 只說它是什麼、會讓什麼發生；不評價、不給建議。動態標題依 CORE_TITLES 的 `{}` 模式撰寫，`v.args` 是它的值。
 */
import type { Catalogue } from './types.ts';

/** 「Implementation: {}」的值是另一個核心標題；這裡把已知的幾個寫成完整句子。 */
const IMPL: Record<string, string> = {
	'No verified sources': '這個代理合約實際執行的程式碼，找不到公開、可查核的原始碼。',
	'Partial match': '這個代理合約實際執行的程式碼和公開的原始碼相符，只是並非逐字相同。',
	Verified: '這個代理合約實際執行的程式碼，有公開、可查核的原始碼。',
	'Code on chain not read': '這個代理合約實際執行的程式碼，這次沒有從鏈上讀取。',
	'The sources do not reproduce the code':
		'這個代理合約實際執行的程式碼，和公開的原始碼編譯出來的結果對不上。',
	'Not verified locally': '這個代理合約實際執行的程式碼，沒有在你的瀏覽器裡重新查核。',
	'Not compiled locally':
		'這個代理合約實際執行的程式碼，它的原始碼沒有在你的瀏覽器裡重新編譯查核。',
	'Sources could not be looked up': '這個代理合約實際執行的程式碼，這次無法查詢它的原始碼。'
};

export const plainZhTw: Catalogue = {
	'What the signed authorization does': {
		say: '簽署之後，只要有交易帶上這份授權，被委託合約的程式碼就能以你的帳戶身分執行。',
		observer: '簽署之後，只要有交易帶上這份授權，被委託合約的程式碼就能以發送方的帳戶身分執行。',
		means:
			'任何人拿到這份已簽署的授權，都能把它放進一筆 EIP-7702 交易，由任何帳戶送出；之後帳戶就改為執行被委託合約的程式碼，帳戶持有的一切都由這段程式碼控制，直到另一份授權取代它。'
	},
	"The authorization's nonce is already used": {
		say: '這份授權的序號已經用過，所以它不會生效。',
		means: '帳戶的序號已經超過簽署時的那一個；序號對不上的授權，協定會直接跳過。'
	},
	'The authorization is for a later nonce': {
		say: '這份授權簽的序號，比帳戶目前的序號還要後面。',
		means: '要等帳戶把前面的序號都用掉，它才可能生效。'
	},
	"Whether the authorization's nonce is current is not determined": {
		say: '這份授權的序號是不是帳戶目前的序號，無法確定。',
		means:
			'未簽署的授權不會指出是哪個帳戶；不知道帳戶，就讀不到它的序號，所以協定會不會套用這份授權，無法確定。'
	},
	"The signature is another account's": {
		say: '這份簽名還原出來的是另一個帳戶，不是被要求簽署的那一個。',
		means: '這份授權是另一把私鑰簽的：它委託的是那個帳戶，而不是請求裡寫的帳戶。'
	},
	"The order's zone has no code": {
		say: '訂單指定的 zone，在讀取的區塊上沒有程式碼。',
		means:
			'受限訂單只能由掛單方自己成交，或經 zone 同意後成交；這個地址上沒有合約程式碼可以表示同意。'
	},
	"The signature may be checked as a contract's": {
		say: '你的帳戶執行的是委託的程式碼，所以這份簽名可能交由那段程式碼核對。',
		observer: '發送方的帳戶執行的是委託的程式碼，所以這份簽名可能交由那段程式碼核對。',
		means:
			'用 ERC-1271 核對簽名的一方，會去詢問帳戶執行的程式碼（EIP-7702），接受哪些簽名，由那段程式碼決定。'
	},
	// 盲測 4（核心）：一批授權中單項的到期時間、另一條鏈、一批呼叫中的 DELEGATECALL、登入訊息。
	'An allowance has already expired': {
		say: '這份簽名裡，有一項授權額度已經到期。',
		means:
			'一批授權裡，每種代幣各有自己的到期時間；這一項已經過了，只有它不能再用，其他各項仍依各自的到期時間。'
	},
	'The typed data is for another chain': {
		say: '結構化資料寫的鏈，和隨請求附上的鏈不一樣。',
		means: '簽名會在結構化資料的簽名域所寫的那條鏈上核對，和錢包目前連在哪條鏈無關。'
	},
	'A call in the batch is a DELEGATECALL': {
		say: '這批呼叫裡，有一個是 DELEGATECALL。',
		means: '那段程式碼會以 Safe 本身的身分執行，可以動用它的儲存資料和資產；第 ① 步寫明是哪個地址。'
	},
	'Data may be a hash': {
		say: '這則訊息是 32 位元組，可能是任何內容的雜湊。',
		means:
			'簽署一個雜湊，就等於簽署它代表的內容（一筆交易、一筆 Safe 交易或一則訊息），而這 32 位元組本身看不出那是什麼。'
	},
	'A key appears twice in the typed data': {
		say: '結構化資料裡，同一個鍵出現了兩次。',
		means: '不同的程式可能讀到不同的值：錢包顯示的，和合約核對的，可能不是同一個。'
	},
	'The message holds hidden or direction-changing characters': {
		say: '訊息裡有隱藏字元，或會改變文字方向的字元。',
		means: '螢幕上看到的文字，可能和實際簽署的不同；Elume 會把這些字元以跳脫字元的形式顯示。'
	},
	'One owner can act alone': {
		say: '這之後，只要一位擁有者簽名，就能代表這個 Safe 執行操作。',
		means: '門檻是 1：任何一位擁有者都能單獨動用這個 Safe 持有的一切。'
	},
	'What the inner message is': {
		say: '內層訊息是什麼，這裡無法確定。',
		means: 'Safe 訊息包著的資料沒有可讀的格式，Elume 只列出它的長度和位元組內容。'
	},
	'The sign-in URI is on another host than its domain': {
		say: '登入訊息裡的 URI，和它寫的網域不在同一個主機上。',
		means: '簽署後登入的工作階段，屬於 URI 所在的主機，而不是訊息寫的網域。'
	},
	'Sign-in resources on other hosts': {
		say: '這則登入訊息也對其他主機上的資源授予權限。',
		means: '除了自己的網域，訊息還列出其他網站的資源；第 ① 步寫明是哪些。'
	},
	'The sign-in has no expiration time': {
		say: '這則登入訊息沒有寫到期時間。',
		means: '簽署後登入的工作階段什麼時候結束，訊息裡沒有寫。'
	},
	'The sign-in expires far in the future': {
		say: '這次登入最長可以有效一年或更久。',
		means: '它的到期時間，在簽發時間的一年或更久之後。'
	},
	"The sign-in domain is the message's claim": {
		say: '登入訊息裡寫的網站，只是訊息自己的說法。',
		means: '錢包會拿它和實際提出請求的網站比對；Elume 看不到那個網站，所以這個網域只是訊息的說法。'
	},
	'Called function: no database name fits': {
		say: '函式簽名資料庫裡，沒有任何名稱符合這次呼叫。',
		means: '資料庫裡有這個選擇器的名稱，但它們的參數都和呼叫資料對不上：Elume 無法辨識這個函式。'
	},
	'On a block list': {
		say: '對方在一份封鎖清單上。',
		means:
			'清單的發布者把這個地址列為應拒絕往來的對象；Elume 說的只是清單上有這個地址，不是 Elume 自己的判斷。第 ① 步寫明是哪份清單。'
	},
	"A token's events and its balance differ by rounding": {
		say: '代幣的事件紀錄和餘額變化，因為捨入誤差而略有差異。',
		means:
			'代幣事件回報的數量，和餘額實際變動的數量，相差大約一個最小單位；以份額記帳的代幣在捨入時會這樣。'
	},
	"A token's events and its balances disagree": {
		say: '代幣的事件紀錄和餘額變化對不上。',
		means:
			'代幣自己的事件回報的數量，和這次執行中餘額實際變動的數量不同（以份額記帳的代幣，捨入時可能差一個最小單位）。'
	},
	'The request fails in simulation': {
		say: '依這次模擬，這個請求會失敗：合約擋下了它，它要做的事都不會發生。',
		means:
			'模擬依讀到的鏈上狀態執行它；在這個狀態下，呼叫會失敗。原因見第 ② 步，照合約給的原文呈現。'
	},
	'The calldata is not encoded canonically': {
		say: '呼叫資料裡有函式讀不到的多餘位元組，或位置不合規範的位元組。',
		means:
			'錢包解碼後顯示的內容，可能和合約實際執行的不同；這些多餘的位元組（填充、尾端資料）函式不會讀，但仍包含在簽署的內容裡。'
	},
	"A router command's input is not encoded canonically": {
		say: '路由合約的其中一個指令，帶有多餘或位置不合規範的位元組。',
		means: '錢包為這個指令顯示的內容，可能和路由合約實際執行的不同。'
	},
	'The calldata does not fit the function': {
		say: '呼叫資料的結構，和函式預期的不一樣。',
		means: 'Elume 無法依函式的定義讀出參數；它實際會做什麼，無法確定。'
	},
	'No candidate signature fits the calldata': {
		say: '已知的函式簽名中，沒有一個符合這些位元組。',
		means: 'Elume 無法判斷呼叫的是哪個函式、帶了哪些參數。'
	},
	'More than one signature fits these bytes': {
		say: '有不只一個已知函式符合這些位元組。',
		means: '光看位元組，無法分辨到底是哪一個函式。'
	},
	'The rendering rests on bytes that do not decode strictly': {
		say: '這段易讀的說明，建立在無法嚴格解碼的位元組上。',
		means: '它顯示的內容，可能和合約實際讀取的不完全一樣。'
	},
	'The rendering shows a value the bytes do not hold': {
		say: '這段易讀的說明，顯示了一個簽署內容裡沒有的值。',
		means: 'Elume 在這裡解碼出來的數值，讀自請求的位元組；那段說明只是它的作者的說法。'
	},
	// 授權與簽名
	'Grants an allowance': {
		say: '這會讓對方可以動用你的代幣，直到你撤銷授權。',
		observer: '這會讓對方可以動用發送方的代幣，直到發送方撤銷授權。',
		means: '授權之後，對方不必再徵求同意，就能在額度內轉走代幣。'
	},
	'Grants a token allowance': {
		say: '這會讓對方可以動用你一定數量的代幣。',
		observer: '這會讓對方可以動用發送方一定數量的代幣。',
		means: '在額度用完或撤銷授權之前，對方隨時可以轉走這些代幣。'
	},
	'Grants an unlimited token allowance': {
		say: '這會讓對方可以動用你的這種代幣，數量無上限。',
		observer: '這會讓對方可以動用發送方的這種代幣，數量無上限。',
		means: '無上限的授權也涵蓋之後才收到的同一種代幣，直到撤銷授權為止。'
	},
	'Grants an unlimited token allowance by permit': {
		say: '這個簽名會讓對方可以動用你的這種代幣，數量無上限，而你不必另外送出交易。',
		observer: '這個簽名會讓對方可以動用發送方的這種代幣，數量無上限，而發送方不必另外送出交易。',
		means: '這種 Permit 簽名任何人都能送上鏈；送出之後，效果就和一筆無上限的授權一樣。'
	},
	'Grants a Permit2 allowance': {
		say: '這會讓對方透過 Permit2 動用你的代幣。',
		observer: '這會讓對方透過 Permit2 動用發送方的代幣。',
		means: '在它設定的額度和期限內，對方可以透過 Permit2 轉走這些代幣，不必再次徵求同意。'
	},
	'Grants an unlimited Permit2 allowance': {
		say: '這會讓對方透過 Permit2 動用你的這種代幣，數量無上限。',
		observer: '這會讓對方透過 Permit2 動用發送方的這種代幣，數量無上限。',
		means: '持有的這種代幣有多少，都能透過 Permit2 被轉走，直到授權到期或被撤銷。'
	},
	'Unlimited Permit2 allowance': {
		say: '對方可以透過 Permit2，轉走你持有的全部這種代幣。',
		observer: '對方可以透過 Permit2，轉走發送方持有的全部這種代幣。',
		means: '額度沒有上限：錢包裡這種代幣有多少，在到期之前都能被轉走。'
	},
	'Unlimited allowance': {
		say: '對方可以轉走你所有的這種代幣，現在持有的和之後收到的都包括在內。',
		observer: '對方可以轉走發送方所有的這種代幣，現在持有的和之後收到的都包括在內。',
		means: '這項授權會一直有效，直到撤銷授權為止。'
	},
	'The allowance never expires': {
		say: '這項授權實際上沒有到期時間。',
		means: '它會一直有效，直到撤銷授權或額度用完。'
	},
	'No practical deadline': {
		say: '這個簽名實際上沒有截止時間。',
		means: '在它被使用之前，隨時都可以送上鏈。'
	},
	'Already expired': {
		say: '這個簽名已經過了截止時間。',
		means: '它的截止時間早於最新區塊，鏈上會拒絕它：它已經不能再使用。'
	},
	'The nonce is already used': {
		say: '這個簽名的序號已經用過了。',
		means: '每個序號只能用一次；這個已經用掉，所以這個簽名不會再生效。'
	},
	'Permit2 cannot move this token yet': {
		say: '你還沒有授權 Permit2 動用這種代幣，所以這個簽名目前還轉不走它。',
		observer: '發送方還沒有授權 Permit2 動用這種代幣，所以這個簽名目前還轉不走它。',
		means: '必須另外先授權 Permit2，這個簽名才可能被使用。'
	},
	'The recipient is not signed': {
		say: '代幣最後轉到哪裡，不在你簽署的內容裡。',
		observer: '代幣最後轉到哪裡，不在發送方簽署的內容裡。',
		means: '代幣轉去哪裡，由使用這個簽名的人決定。'
	},
	'The spender has no code': {
		say: '被授權的地址上沒有合約程式碼。',
		means: '它可能是由私鑰控制的帳戶，也可能是還沒在這條鏈上部署的合約。'
	},
	'Who the spender is': {
		say: 'Elume 沒有查詢被授權方是誰。',
		means: '它是知名合約，還是某個人的帳戶，這次沒有查核。'
	},
	'What it lets someone do': {
		say: '一旦你把簽名交出去，別人就能用它去做簽名裡寫的事。',
		observer: '一旦發送方把簽名交出去，別人就能用它去做簽名裡寫的事。',
		means: '要不要用、什麼時候用，由持有簽名的人決定。'
	},
	'Grants a delegate': {
		say: '這會讓另一個地址在某個合約裡代你操作。',
		observer: '這會讓另一個地址在某個合約裡代發送方操作。',
		means: '被委託方在那個合約裡能做什麼（借款、贖回、轉移部位），取決於這個合約的程式碼。'
	},
	'Transfers ownership': {
		say: '這會把某個合約的擁有權交給另一個地址。',
		means: '新的擁有者能做什麼（升級合約、更改設定、轉走它持有的資產），取決於它的程式碼。'
	},
	'Delegates the account (EIP-7702)': {
		say: '這會讓你的帳戶改為執行另一個合約的程式碼（EIP-7702）。',
		observer: '這會讓發送方的帳戶改為執行另一個合約的程式碼（EIP-7702）。',
		means: '設定之後，那段程式碼可以控制帳戶持有的一切。'
	},
	'Delegation assumed': {
		say: '這項查核假設你會簽署這次委託。',
		observer: '這項查核假設發送方會簽署這次委託。',
		means:
			'請求沒有附上已簽署的委託，所以 Elume 假設它是針對這條鏈、以帳戶的下一個序號簽署的；如果實際的委託不同，結果也會不同。'
	},
	'ETH sent to the account afterwards leaves it': {
		say: '委託之後，轉進你帳戶的 ETH 不會留下，而是被轉到另一個地址。',
		observer: '委託之後，轉進發送方帳戶的 ETH 不會留下，而是被轉到另一個地址。',
		means: '這是模擬中看到的情況：帳戶的新程式碼會把收到的 ETH 轉出去。'
	},
	'Checked through the delegate': {
		say: '這裡查核的是你的帳戶委託的那段程式碼。',
		observer: '這裡查核的是發送方的帳戶委託的那段程式碼。',
		means: '帳戶之後可以更換委託；這裡描述的是它目前的狀態。'
	},
	'Domain has no chain ID': {
		say: '這份簽名請求沒有指定是哪條鏈。',
		means:
			'它的簽名域裡沒有鏈 ID。這個簽名在其他鏈上是否也會被接受，取決於核對它的合約會不會自己加上鏈的資訊；這一點 Elume 未能確定。'
	},
	'Not bound to a chain': {
		say: '這個簽名可能在其他鏈上也能使用。',
		means: '只要其他鏈上的同一個合約接受這個簽名，它在那條鏈上也一樣有效。'
	},
	'Whether the token honours this': {
		say: 'Elume 沒有查核這個代幣是否依標準處理這類簽名。',
		means: '代幣實際怎麼做，由它自己的程式碼決定。'
	},
	'Looks like Sign-In with Ethereum (EIP-4361)': {
		say: '這是一則用你的錢包登入網站的訊息。',
		observer: '這是一則用發送方的錢包登入網站的訊息。',
		means: 'Elume 沒有查核訊息裡寫的網站，是不是正在請你簽署的那個網站。',
		observerMeans: 'Elume 沒有查核訊息裡寫的網站，是不是請發送方簽署的那個網站。'
	},

	// 訂單
	'Part of the proceeds goes to another address': {
		say: '訂單付出的款項中，有一部分會轉到另一個地址。',
		means: '除了付給你的部分，訂單還寫了一筆付給其他人的款項。',
		observerMeans: '除了付給發送方的部分，訂單還寫了一筆付給其他人的款項。'
	},
	'Almost nothing comes back to the offerer': {
		say: '這張訂單會付出資產，但幾乎換不回什麼。',
		means: '訂單付給你的總額非常少；誰來成交，誰就能拿走你付出的資產。',
		observerMeans: '訂單付給發送方的總額非常少；誰來成交，誰就能拿走發送方付出的資產。'
	},
	'What comes back to the offerer': {
		say: '這張訂單寫明了你付出資產後能換回什麼；這裡不知道價格。',
		observer: '這張訂單寫明了發送方付出資產後能換回什麼；這裡不知道價格。',
		means: 'Elume 讀的是數量，不是這些資產值多少：請自己比較兩邊。'
	},
	'Nothing comes back to the signer': {
		say: '你付出資產，而這張訂單付出的一切都會給其他地址。',
		observer: '發送方付出資產，而這張訂單付出的一切都會給其他地址。',
		means: '誰來成交，誰就能拿走你付出的資產；訂單付出的東西，沒有一樣會到你手上。',
		observerMeans: '誰來成交，誰就能拿走發送方付出的資產；訂單付出的東西，沒有一樣會到發送方手上。'
	},
	'Cancelling it before it is used': {
		say: '這個簽名在被使用之前要怎麼取消：靠它的序號，而不是撤銷授權。',
		means: '撤銷授權之後，這個簽名仍然可以使用；只有把它的序號用掉，才能讓它作廢。'
	},
	'The sign-in account is not the signer': {
		say: '這則訊息要登入的帳戶，不是被要求簽署它的那個帳戶。',
		means: '簽名會是你的，但簽的是一則寫著另一個帳戶的訊息。',
		observerMeans: '簽名會是發送方的，但簽的是一則寫著另一個帳戶的訊息。'
	},
	'A module can act for the Safe alone': {
		say: '這會啟用一個模組：之後它不需要任何擁有者簽名，就能從 Safe 轉走任何資產。',
		means: '在這個模組被停用之前，擁有者的簽名門檻對它不適用。'
	},
	"Another account's assets move": {
		say: '在這次執行中，另一個帳戶的資產被轉出。',
		means: '重新執行顯示，有資產離開了發送方以外的某個帳戶。'
	},
	'The data reads as a grant, but the address has no code': {
		say: '資料看起來像一項授權，但被呼叫的地址沒有程式碼，所以那裡什麼都不會執行。',
		means: '在讀取的那個區塊，這個呼叫不會授權、也不會轉走任何東西；之後仍可能有人在那裡部署程式碼。'
	},
	'Nothing comes back to the offerer': {
		say: '這張訂單會付出資產，但完全沒有付給你任何資產。',
		observer: '這張訂單會付出資產，但完全沒有付給發送方任何資產。',
		means: '誰來成交，誰就能拿走付出的資產；如果有付款，也是付給其他人。'
	},
	'Payments to others': {
		say: '這張訂單的付款，會付到你以外的地址。',
		observer: '這張訂單的付款，會付到發送方以外的地址。',
		means: '訂單付出的款項中，有一部分指定付給別人。'
	},
	'What comes back for each item given': {
		say: '這張訂單把幾項資產一起賣出，沒有寫每一項各換回多少。',
		means: '只寫了總共換回多少，沒有逐項拆開。'
	},
	'What the items are worth': {
		say: 'Elume 不知道這些資產值多少。',
		means: '這裡沒有價格，只有給出什麼、換回什麼。'
	},
	'Whether the items can move': {
		say: 'Elume 沒有查核這些資產目前能不能被轉移。',
		means: '要成交，你必須先授權 Seaport（或它的 conduit 合約）；這次沒有讀取這項授權。',
		observerMeans: '要成交，發送方必須先授權 Seaport（或它的 conduit 合約）；這次沒有讀取這項授權。'
	},
	'Whether the tokens can move': {
		say: 'Elume 沒有查核你賣出的代幣是否已授權給結算合約。',
		observer: 'Elume 沒有查核發送方賣出的代幣是否已授權給結算合約。',
		means: 'CoW 的交易需要先授權它的中繼合約（vault relayer）；這次沒有讀取這項授權。',
		observerMeans: 'CoW 的交易需要發送方先授權它的中繼合約（vault relayer）；這次沒有讀取這項授權。'
	},
	'The reactor cannot fill this order as signed': {
		say: '簽名裡的數量和訂單不一致，所以無法照簽署的內容成交。',
		means: '撮合合約會依訂單重新算出轉帳內容並核對簽名；兩者對不上就會拒絕。'
	},
	"UniswapX's order format, but not a reactor Elume lists": {
		say: '這看起來是 UniswapX 訂單，但接收簽名的地址，不在 Elume 列出的 UniswapX 合約之中。',
		means: 'UniswapX 訂單通常交給它公開的撮合合約；這個地址不在那份清單上。'
	},
	'What the witness means': {
		say: '簽名附帶的訂單內容，由對方的合約來解讀。',
		means: 'Elume 沒有解讀它具體承諾了什麼。'
	},
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer": {
		say: '這張訂單的 Hook，會把你的代幣授權或轉給 CoW 中繼合約以外的地址。',
		observer: '這張訂單的 Hook，會把發送方的代幣授權或轉給 CoW 中繼合約以外的地址。',
		means: 'Hook 會在交易前後自動執行；這個 Hook 用你的簽名，把你代幣的使用權交給別人。',
		observerMeans:
			'Hook 會在交易前後自動執行；這個 Hook 用發送方的簽名，把發送方代幣的使用權交給別人。'
	},

	// 兌換
	'Accepts less than this run returned': {
		say: (v) =>
			v.min && v.got
				? `這筆兌換的最少收到數量是 ${v.min}${v.assumed ? '（假設以收到的代幣為單位）' : ''}，而這次模擬收到 ${v.got}。`
				: '這筆兌換的最少收到數量，低於這次模擬收到的數量。',
		means: '如果價格變動，或有人搶先交易，實際收到的可能遠少於現在看到的數量。'
	},

	// 合約
	'Upgradeable proxy': {
		say: (v) => `${v.subject ?? '這個合約'}的程式碼，可以被管理它的人換掉。`,
		means:
			'它存著所執行程式碼的地址：現在看到的是那段程式碼目前的樣子，控制代理合約的人隨時可以把它指向其他程式碼。'
	},
	'Proxy readings disagree': {
		say: (v) => `${v.subject ?? '這個合約'}實際執行的是哪一段程式碼，兩個來源的說法不一致。`,
		means: '代理合約會把每次呼叫交給另一段程式碼執行；不同來源指出的程式碼不一樣。'
	},
	'Not a recognized proxy': {
		say: (v) => `${v.subject ?? '這個合約'}會呼叫其他程式碼，但不是常見的代理合約結構。`,
		means: '它可能是自訂的代理合約，也可能只是使用了程式庫；實際執行什麼，無法完全確定。'
	},
	'No verified sources': {
		say: (v) => `找不到${v.subject ?? '這個合約'}公開、可查核的原始碼。`,
		means: '找不到原始碼，就無法從原始碼看出它會做什麼。'
	},
	'Implementation: {}': {
		say: (v) => IMPL[v.args[0]] ?? `這個代理合約實際執行的程式碼：「${v.args[0]}」。`,
		means: '代理合約會把每次呼叫都交給這段程式碼，所以合約做什麼由它決定。'
	},
	'Partial match': {
		say: (v) => `${v.subject ?? '這個合約'}公開的原始碼和鏈上的程式碼相符，只是並非逐字相同。`,
		means: '程式碼本身相同，差別只在註解、名稱或檔案編排。'
	},
	'Function not in the ABI': {
		say: '呼叫的函式不在這個合約公開的介面（ABI）裡。',
		means: '這次呼叫可能會執行 Elume 沒有辨識出來的程式碼，例如自訂的代理合約或 fallback 函式。'
	},
	'Called function, probably {}': {
		say: (v) => `呼叫的函式可能是 ${v.args[0]}。`,
		means: '這是用函式編號在公開資料庫查到的；不同的函式可能共用同一個編號。'
	},
	'Arguments, if the function is {}': {
		say: (v) => `如果函式是 ${v.args[0]}，參數就是這樣讀的。`,
		means: '沒有合約自己的介面，參數是依查到的函式來解讀。'
	},
	'Not a contract': {
		say: '讀取時，這個地址上沒有合約程式碼（之後仍可能有程式碼部署到這裡）。',
		means: '傳給它的資料目前不會執行任何程式碼；之後這裡會部署什麼，Elume 無從得知。'
	},
	'Address profile': {
		say: 'Elume 向區塊鏈瀏覽器查詢了這個地址的資料。',
		means: '例如是誰建立的、什麼時候建立、有過多少筆交易；這些是區塊鏈瀏覽器的說法。'
	},
	'EntryPoint {}': {
		say: (v) => `這是 EntryPoint ${v.args[0]} 的標準地址。`,
		means: 'EntryPoint 是智能帳戶共用的入口合約；這裡只核對了地址。'
	},
	'Names shown for addresses': {
		say: '這個頁面上的名稱，是代幣和地址對自己的說法。',
		means: '合約可以替自己取任何名稱，所以每個名稱旁邊都附上地址。'
	},
	"Rendered with Elume's ERC-20 template": {
		say: '這裡依標準代幣操作來顯示。',
		means:
			'沒有找到這個合約的描述檔；它的函式編號屬於標準代幣，所以就當作代幣操作來解讀。這個合約不一定會照標準代幣的方式運作。'
	},
	'What the token list and the ERC-20 template say this does': {
		say: '這是依代幣清單和標準代幣範本解讀出的操作。',
		means: '清單提供代幣的名稱，標準說明函式的意思；實際發生什麼，由代幣自己的程式碼決定。'
	},
	'What the template says this does': {
		say: '這是依標準代幣範本解讀出的操作。',
		means: '範本是依函式編號套用的；實際發生什麼，由合約的程式碼決定。'
	},
	'What the descriptor says this does': {
		say: '這是錢包描述檔對這個操作的說法。',
		means: '這個說法來自描述檔的作者，不是從合約程式碼得出的。'
	},
	'Descriptor not attested': {
		say: '沒有你信任的審計方為這份描述檔出具證明。',
		means: '所以它顯示的內容只能當作預覽。'
	},
	'Arguments the descriptor hides on purpose': {
		say: '描述檔刻意隱藏了一些參數。',
		means: '這些參數仍在簽署的內容裡，只是錢包不會顯示。'
	},
	'Arguments this rendering does not show': {
		say: '有些參數在你簽署的內容裡，但這裡的顯示沒有列出它們。',
		observer: '有些參數在發送方簽署的內容裡，但這裡的顯示沒有列出它們。',
		means: '描述檔既沒有顯示它們，也沒有把它們標示為隱藏。'
	},
	'The rendering is incomplete': {
		say: '錢包描述檔沒能讀懂這個請求的全部內容。',
		means: '有一部分沒有對應的顯示格式。'
	},
	'contract call': {
		say: '這是一次合約呼叫。',
		means: '這筆交易會呼叫某個合約的函式；會發生什麼，由合約的程式碼決定。'
	},
	'plain transfer, by shape': {
		say: '這看起來是一筆單純的轉帳。',
		means: '它沒有附帶呼叫資料；但如果接收方是合約，它的程式碼仍可能執行。'
	},
	'Transaction type: not stated': {
		say: '請求沒有指定交易類型，由錢包決定。',
		means: '交易類型決定手續費等欄位如何填入。'
	},
	'Transaction type: set code (EIP-7702)': {
		say: '這筆交易會改變帳戶的程式碼（EIP-7702）。',
		means: '這類交易可以把帳戶的程式碼設成某個合約的程式碼。'
	},
	'Transaction type: legacy': {
		say: '交易類型：傳統交易（legacy）。',
		means: '交易類型決定手續費等欄位如何填入。'
	},
	'Transaction type: access list (EIP-2930)': {
		say: '交易類型：存取清單（EIP-2930）。',
		means: '交易類型決定手續費等欄位如何填入。'
	},
	'Transaction type: dynamic fee (EIP-1559)': {
		say: '交易類型：動態手續費（EIP-1559）。',
		means: '交易類型決定手續費等欄位如何填入。'
	},
	'Transaction type: blob (EIP-4844)': {
		say: '交易類型：blob（EIP-4844）。',
		means: '交易類型決定手續費等欄位如何填入。'
	},
	"The account's own call is interpreted by its code": {
		say: '智能帳戶要執行的內容，由帳戶自己的程式碼解讀。',
		means: '每種智能帳戶都不一樣；只有找到描述檔時，才會顯示它要執行的內容。'
	},
	'What the call forwards, by its signature': {
		say: '從函式名稱看，這個呼叫會轉交其他呼叫。',
		means: '這是從名稱推斷的；實際執行什麼，由合約的程式碼決定。'
	},

	// 智能帳戶與 Safe
	'A failing operation is still included': {
		say: '即使這個操作失敗，它仍會上鏈，手續費照樣要付。',
		means: '失敗只會還原它造成的變化，不會退回手續費。'
	},
	'Refused by the EntryPoint, then run without it': {
		say: 'EntryPoint 拒絕了這個操作；以下是不經過它、直接執行的結果。',
		means: '照現在的樣子送出，它不會執行，除非失敗的原因是只有 Bundler 才會補上的資料。'
	},
	Validation: {
		say: '這個操作沒有通過 EntryPoint 的驗證。',
		means: '沒通過驗證的操作不會執行；Elume 是跳過驗證，用近似的方式執行它。'
	},
	'User operation execution context': {
		say: '這次模擬的執行方式，和 Bundler 實際送出時略有不同。',
		means: '呼叫者和真實情況相同，但送出交易的地址和 Gas 上限是近似值。'
	},
	'Safe execution context': {
		say: '這次模擬以 Safe 本身的身分執行。',
		means: '就和在鏈上一樣，由 Safe 發出呼叫。'
	},
	'Approvals assumed': {
		say: '模擬假設其他擁有者都已經同意。',
		means: 'Safe 需要足夠多的擁有者同意；這裡是假設已經湊齊，沒有拿真正的簽名核對。'
	},
	'Approvals given as approved hashes': {
		say: '模擬以另一種形式提供擁有者的確認。',
		means: '對 Safe 來說效果一樣；但如果有守衛合約（guard）檢查簽名位元組，可能會看出差異。'
	},
	DELEGATECALL: {
		say: '這會讓另一段程式碼以你的 Safe 本身的身分執行。',
		observer: '這會讓另一段程式碼以發送方的 Safe 本身的身分執行。',
		means: '那段程式碼可以完全控制 Safe 的儲存資料和資產。'
	},
	'DELEGATECALL to {}': {
		say: (v) => `這會以你的 Safe 本身的身分，執行 ${v.args[0]} 的程式碼。`,
		observer: (v) => `這會以發送方的 Safe 本身的身分，執行 ${v.args[0]} 的程式碼。`,
		means: 'DELEGATECALL 會在 Safe 內部執行目標程式碼，並擁有 Safe 本身的權限。'
	},
	'DELEGATECALL, emulated': {
		say: '模擬以替代的方式，讓目標程式碼以 Safe 的身分執行，和 Safe 真正執行時不完全相同。',
		means:
			'那段程式碼看到的呼叫者、它在呼叫中讀到的 Safe 本身程式碼，以及 Safe 在外圍的檢查、守衛合約與退款，都可能和實際執行不同。'
	},
	'A DELEGATECALL that reads as a token call': {
		say: '這看起來像代幣轉帳，實際上卻是讓另一段程式碼以 Safe 本身的身分執行。',
		means: '函式名稱只是名稱；實際執行的是目標的程式碼，它可以動用 Safe 擁有的一切。'
	},
	'The Safe would not execute it as signed': {
		say: '照簽署的內容，Safe 不會執行這筆交易。',
		means: '例如它的序號已經用過；所以沒有模擬，也不顯示任何效果。'
	},
	"The Safe's implementation changes": {
		say: '這會更換你的 Safe 執行的程式碼。',
		observer: '這會更換發送方的 Safe 執行的程式碼。',
		means: '從此之後，Safe 做的每一件事都由新的程式碼決定。'
	},
	"What the Safe's call does": {
		say: 'Elume 沒能把這筆 Safe 交易歸納成幾個明確的動作。',
		means: '進階模式的完整報告列出了已知的內容。'
	},
	'Whether the nonce is current': {
		say: 'Elume 沒有查核這筆 Safe 交易的序號是不是目前的序號。',
		means: '如果是還沒輪到的序號，這個簽名日後仍可能被使用。'
	},
	'Who owns the Safe': {
		say: 'Elume 沒有查核你是不是這個 Safe 的擁有者，也沒有查核需要幾位擁有者簽名。',
		observer: 'Elume 沒有查核發送方是不是這個 Safe 的擁有者，也沒有查核需要幾位擁有者簽名。',
		means: '這次沒有從鏈上讀取這些資訊。'
	},
	'What the delegatecall does beyond one run': {
		say: '那段程式碼在其他情況下會做什麼，這次模擬無法呈現。',
		means: '模擬只在一個區塊的狀態上執行了一次。'
	},
	'Who signs it': {
		say: '請求沒有寫明由誰簽署。',
		means: '所以簽署者是否擁有這些資產、是不是收款的一方，這裡無法判斷。'
	},
	"The verifying contract (not Permit2's canonical address)": {
		say: '核對這個簽名的合約，不在 Permit2 的標準地址上。',
		means:
			'它沿用 Permit2 的格式，卻指定另一個地址來核對；這個簽名能做什麼，由那個地址的程式碼決定。'
	},
	'What is signed': {
		say: 'Elume 無法確定簽署的到底是什麼。',
		means: '匯出的資料沒有寫明是哪條鏈上的哪個 Safe，而擁有者簽署的摘要，正是用這兩者算出來的。'
	},
	'Not compiled locally': {
		say: '合約的原始碼沒有在你的瀏覽器裡重新編譯查核。',
		means: '這裡直接採信原始碼平台自己的查核結果，沒有重新驗證一次。'
	},
	"Called function, per {}'s ABI": {
		say: (v) => `這是依 ${v.args[0]} 的介面解讀出的函式。`,
		means: '介面來自那個平台，是它的說法，這裡沒有重新驗證。'
	},
	"Arguments, per {}'s ABI": {
		say: (v) => `這些參數是依 ${v.args[0]} 的介面解讀的。`,
		means: '參數的型別和名稱來自那個平台，是它的說法。'
	},
	'Universal Router commands': {
		say: '這是一組 Uniswap 路由合約的指令，依 Uniswap 公布的指令表逐一解讀。',
		means: '合約是否照這張表執行，由它的程式碼決定。'
	},
	'V4 swap actions are listed by name only': {
		say: 'V4 兌換步驟只列出名稱，沒有讀取參數。',
		means: '每一步兌換多少、為誰兌換，這裡沒有讀取。'
	},
	'Run through the EntryPoint': {
		say: '這次模擬像 Bundler 一樣，透過 EntryPoint 執行這個操作。',
		means: '所以 EntryPoint 的檢查（簽名、手續費）也一併執行了。'
	},
	'An authorization would be skipped': {
		say: '這份委託的簽名、序號或鏈對不上：網路會跳過它，不會發生任何委託。',
		means: '網路只套用簽名、序號和鏈都相符的授權，其他的都會跳過。'
	},
	'An authorization is skipped': {
		say: '模擬中，網路跳過了這份委託：帳戶沒有被委託。',
		means: '被跳過的授權不會改變帳戶的程式碼；交易的其餘部分照常執行。'
	},
	'Whether an authorization applies is not determined': {
		say: 'Elume 無法確定這份委託會不會生效。',
		means: '這取決於簽名、帳戶當時的序號以及鏈，這裡沒有全部查核。'
	},
	'An authorization valid on every chain': {
		say: '這份委託在每一條鏈上都有效。',
		means: '它的鏈 ID 是 0：只要帳戶的序號相符，同一份簽名在任何 EVM 鏈上都會委託這個帳戶。'
	},
	'An address fails its checksum': {
		say: '請求裡有一個地址，大小寫檢查碼對不上。',
		means:
			'打錯字或手動修改都可能造成這種情況；地址照寫的內容讀取，但它是不是原本想要的地址，無法確定。'
	},
	'The account does not answer as a Safe': {
		say: '這個帳戶的回應不像 Safe。',
		means:
			'為它簽署的 Safe 交易，只有在它真的是 Safe（或運作方式和 Safe 一樣）時才會執行；這裡的效果，是假設它是 Safe 模擬出來的。'
	},
	'No approval answered': {
		say: 'Elume 讀不到這些資產有沒有授權給成交方。',
		means: '合約沒有回應授權查詢，所以這些資產能不能轉移，無法確定。'
	},
	'No code at a listed address': {
		say: '這個地址在 Elume 的清單上，但在這條鏈上沒有程式碼。',
		means: '在這條鏈上，它不是清單上的那個合約，所以不顯示名稱。'
	},
	'Read at the latest block, not the position asked for': {
		say: '這個合約是在最新區塊讀取的，而不是在指定的區塊。',
		means: '指定的區塊讀不到，所以它的程式碼和狀態，可能和模擬用的不同。'
	},
	'The message mentions what a transaction would': {
		say: '訊息文字提到了只有交易才會做的事（轉帳、授權）。',
		means: '簽署訊息本身不會轉移任何東西；持有簽名的一方會拿它做什麼，無從得知。'
	},
	'The order cannot be filled yet': {
		say: '訂單要付出的資產還沒有授權給 Seaport（或它的 conduit 合約），所以目前還無法成交。',
		means: '在你授權之前，這些資產無法轉移，所以照目前的狀態，訂單無法成交。',
		observerMeans: '在發送方授權之前，這些資產無法轉移，所以照目前的狀態，訂單無法成交。'
	},
	'What accepts this signature': {
		say: 'Elume 無法得知哪一方會接受這個簽名。',
		means: '訊息簽名由收到它的程式碼或服務來核對；請求沒有寫明是哪一個。'
	},
	'Where this signature is used': {
		say: 'Elume 無法得知這個簽名會用在哪裡。',
		means: '除非訊息文字有寫明，訊息簽名不會綁定任何網站、合約或鏈。'
	},
	'The offerer does not own an offered item': {
		say: '簽署者並不擁有這張訂單要付出的其中一項資產。',
		means: '在簽署者擁有這項資產之前，它無法轉移，所以照目前的狀態，訂單無法成交。'
	},
	ABI: {
		say: '沒有找到這個合約的介面（ABI），所以無法逐項解讀這次呼叫。',
		means: 'ABI 列出合約的函式和參數；沒有它，就只能依函式編號來判讀。'
	},
	// 模擬
	'Fees, nonce and block': {
		say: '模擬不收手續費，也不核對序號。',
		means: '真實的交易要支付手續費；區塊時間等資訊，取自讀取狀態時的那個區塊。'
	},
	'What a simulation cannot promise': {
		say: '在這筆交易上鏈之前，鏈上狀態可能改變，結果也可能不同。',
		means: '餘額、價格、授權額度，以及排在前面的交易，都可能改變結果。'
	},
	"Events are the tokens' own account": {
		say: '這裡顯示的代幣轉帳，是代幣合約自己回報的。',
		means: '合約可以回報任何內容；ETH 的變化則來自模擬本身。'
	},
	'Other events': {
		say: '這筆交易還留下一些不是標準代幣事件的紀錄。',
		means: '這裡沒有顯示這些紀錄的內容。'
	},
	'Assets leave your account and nothing comes back': {
		say: '資產會離開你的帳戶，而且沒有換回任何東西。',
		observer: '資產會離開發送方的帳戶，而且沒有換回任何東西。',
		means: '付款或贈送看起來是這樣，資產被拿走時看起來也一樣；差別在於資產去了哪裡。'
	},
	"Assets leave the sender's account and nothing comes back": {
		say: '資產會離開發送方的帳戶，而且沒有換回任何東西。',
		means: '付款或贈送看起來是這樣，資產被拿走時看起來也一樣；差別在於資產去了哪裡。'
	},
	'Assets leave the Safe and nothing comes back': {
		say: '資產會離開這個 Safe，而且沒有換回任何東西。',
		means: '付款或贈送看起來是這樣，資產被拿走時看起來也一樣；差別在於資產去了哪裡。'
	},
	'The simulation is incomplete': {
		say: '模擬沒有完成，所以不顯示結果。',
		means: 'Elume 寧可什麼都不顯示，也不給只有一半的結果。'
	},
	'The chain could not be read': {
		say: 'Elume 無法從鏈上讀到需要的資料。',
		means: '所以這裡不顯示部分結果。'
	},
	'Whether assets move: the simulation did not run': {
		say: '沒有執行模擬，所以資產會不會轉移，無法確定。',
		means: '請求沒有指定網路，也沒有選擇網路。'
	},
	'What the request moves when it runs': {
		say: '這些是請求資料寫明的內容，不是實際執行後看到的結果。',
		means: '模擬沒有呈現這部分，所以只能讀取請求的資料。'
	},
	'Sends tokens': {
		say: '這會把代幣轉給另一個地址。',
		means: '這是依函式編號辨識出的標準代幣轉帳。'
	},
	'Which tokens these are': {
		say: 'Elume 沒有讀取這些代幣的名稱和小數位數。',
		means: '所以數量是以最小單位表示的原始數字。'
	}
};
