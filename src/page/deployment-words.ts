// The words of a deployment's options (deployment.ts) in the page's 15 languages, beside the
// dictionaries of src/page/i18n/ and with the same rules: "{name}" is a slot, nothing is built
// from pieces of sentences. They live apart so that a build without options does not carry them:
// only code behind the SIGNTHIS_DEPLOYED flag reads this module (deployment.ts says how).

import type { LocaleCode } from "../locale/locales.ts";

export interface DeploymentWords {
  /** The warning above the slip, postMessage channel: {origin}, as the browser reports it. */
  askerOrigin: string;
  /** The same, URL channel, for an app not on the list: {app}. */
  askerApp: string;
  /** The same, URL channel, for a link that names no app. */
  askerNoApp: string;
  /** One item of the acknowledgement's list ({items} of the dictionary's `ack`). */
  ackAsker: string;
  /** Details, "The request": the label of the row, and its value for each standing. */
  listLabel: string;
  list: { known: string; knownDestination: string; unknown: string };
  /** After the dictionary's explain.refused ("This page refuses to sign this request:"). */
  refusedAsker: string;
  /** The explanation of wrong_rp / wrong_host: {rpId}. */
  wrongHost: string;
  /** The line under the bar on a host the page may not sign on: {rpId}, {host}. */
  wrongHostBanner: string;
}

export const DEPLOYMENT_WORDS: Record<LocaleCode, DeploymentWords> = {
  en: {
    askerOrigin: "Unknown requester: {origin} is not on this page's list. Sign only if you know and trust it.",
    askerApp: "Unknown requester: anyone can make a link to this page, and the app “{app}” is not on its list. Sign only if you know where the link came from.",
    askerNoApp: "Unknown requester: anyone can make a link to this page, and this one names no app. Sign only if you know where it came from.",
    ackAsker: "the unknown requester",
    listLabel: "On this page's list",
    list: { known: "yes, this origin", knownDestination: "the app the answer goes to; who made the link is not known", unknown: "no" },
    refusedAsker: "it serves only the requesters on its list, and this one is not on it.",
    wrongHost: "This page signs for {rpId} and runs only on that domain or under it. It is running elsewhere, so it signs nothing.",
    wrongHostBanner: "This page is built to sign for {rpId}, but it is running on {host}. It signs nothing here.",
  },
  "zh-CN": {
    askerOrigin: "请求方不明：{origin} 不在本页的名单上。只有你认识并信任它时才签名。",
    askerApp: "请求方不明：任何人都能做出打开本页的链接，而应用“{app}”不在本页的名单上。只有你知道链接从哪里来时才签名。",
    askerNoApp: "请求方不明：任何人都能做出打开本页的链接，而这个链接没有指明应用。只有你知道它从哪里来时才签名。",
    ackAsker: "不明的请求方",
    listLabel: "在本页名单上",
    list: { known: "是，这个来源", knownDestination: "答复所去的应用在；链接是谁做的则无从得知", unknown: "否" },
    refusedAsker: "本页只为名单上的请求方服务，而这一个不在名单上。",
    wrongHost: "本页为 {rpId} 签名，只在这个域名或它的子域名上运行。它现在运行在别处，所以什么都不签。",
    wrongHostBanner: "本页是为 {rpId} 签名而构建的，却运行在 {host} 上。它在这里什么都不签。",
  },
  "zh-TW": {
    askerOrigin: "請求方不明：{origin} 不在本頁的名單上。只有你認識並信任它時才簽署。",
    askerApp: "請求方不明：任何人都能做出開啟本頁的連結，而 App「{app}」不在本頁的名單上。只有你知道連結從哪裡來時才簽署。",
    askerNoApp: "請求方不明：任何人都能做出開啟本頁的連結，而這個連結沒有指明 App。只有你知道它從哪裡來時才簽署。",
    ackAsker: "不明的請求方",
    listLabel: "在本頁名單上",
    list: { known: "是，這個來源", knownDestination: "回覆送往的 App 在；連結是誰做的則無從得知", unknown: "否" },
    refusedAsker: "本頁只為名單上的請求方服務，而這一個不在名單上。",
    wrongHost: "本頁為 {rpId} 簽署，只在這個網域或其子網域上執行。它現在在別處執行，所以什麼都不簽署。",
    wrongHostBanner: "本頁是為 {rpId} 簽署而建置的，卻在 {host} 上執行。它在這裡什麼都不簽署。",
  },
  "zh-HK": {
    askerOrigin: "請求方不明：{origin} 不在本頁的名單上。只有你認識並信任它時才簽署。",
    askerApp: "請求方不明：任何人都可以製作開啟本頁的連結，而應用程式「{app}」不在本頁的名單上。只有你知道連結從何而來時才簽署。",
    askerNoApp: "請求方不明：任何人都可以製作開啟本頁的連結，而此連結沒有指明應用程式。只有你知道它從何而來時才簽署。",
    ackAsker: "不明的請求方",
    listLabel: "在本頁名單上",
    list: { known: "是，此來源", knownDestination: "回覆傳送至的應用程式在；連結由誰製作則無從得知", unknown: "否" },
    refusedAsker: "本頁只為名單上的請求方服務，而此請求方不在名單上。",
    wrongHost: "本頁為 {rpId} 簽署，只在此網域或其子網域上運行。它現正在別處運行，所以甚麼都不簽署。",
    wrongHostBanner: "本頁是為 {rpId} 簽署而建置的，卻在 {host} 上運行。它在這裡甚麼都不簽署。",
  },
  ja: {
    askerOrigin: "リクエスト元が不明です：{origin} はこのページのリストにありません。知っていて信頼できる場合にだけ署名してください。",
    askerApp: "リクエスト元が不明です：このページへのリンクは誰でも作れます。アプリ「{app}」はこのページのリストにありません。リンクの出どころが分かる場合にだけ署名してください。",
    askerNoApp: "リクエスト元が不明です：このページへのリンクは誰でも作れます。このリンクはアプリを示していません。出どころが分かる場合にだけ署名してください。",
    ackAsker: "不明なリクエスト元",
    listLabel: "このページのリスト",
    list: { known: "あり（このオリジン）", knownDestination: "応答の送り先のアプリはあり。リンクを作ったのが誰かは不明", unknown: "なし" },
    refusedAsker: "このページはリストにあるリクエスト元にだけ応じます。このリクエスト元はリストにありません。",
    wrongHost: "このページは{rpId}のために署名し、そのドメインかその配下でだけ動作します。いまは別の場所で動いているため、何も署名しません。",
    wrongHostBanner: "このページは{rpId}のために署名するよう作られていますが、{host}で動いています。ここでは何も署名しません。",
  },
  ko: {
    askerOrigin: "요청자를 알 수 없어요: {origin}은(는) 이 페이지의 목록에 없어요. 알고 믿을 수 있을 때만 서명하세요.",
    askerApp: "요청자를 알 수 없어요: 이 페이지로 오는 링크는 누구나 만들 수 있고, 앱 “{app}”은(는) 목록에 없어요. 링크가 어디서 왔는지 알 때만 서명하세요.",
    askerNoApp: "요청자를 알 수 없어요: 이 페이지로 오는 링크는 누구나 만들 수 있고, 이 링크는 앱을 밝히지 않아요. 어디서 왔는지 알 때만 서명하세요.",
    ackAsker: "알 수 없는 요청자",
    listLabel: "이 페이지의 목록",
    list: { known: "있음 (이 출처)", knownDestination: "응답 받는 앱은 있음. 링크를 누가 만들었는지는 알 수 없음", unknown: "없음" },
    refusedAsker: "이 페이지는 목록에 있는 요청자에게만 응해요. 이 요청자는 목록에 없어요.",
    wrongHost: "이 페이지는 {rpId}의 패스키로 서명하며, 그 도메인이나 그 하위 도메인에서만 동작해요. 지금은 다른 곳에서 실행 중이라 아무것도 서명하지 않아요.",
    wrongHostBanner: "이 페이지는 {rpId}의 패스키로 서명하도록 만들어졌지만 {host}에서 실행 중이에요. 여기서는 아무것도 서명하지 않아요.",
  },
  vi: {
    askerOrigin: "Không rõ bên yêu cầu: {origin} không có trong danh sách của trang này. Chỉ ký nếu bạn biết và tin tưởng nó.",
    askerApp: "Không rõ bên yêu cầu: ai cũng có thể tạo liên kết tới trang này, và ứng dụng “{app}” không có trong danh sách của trang. Chỉ ký nếu bạn biết liên kết từ đâu đến.",
    askerNoApp: "Không rõ bên yêu cầu: ai cũng có thể tạo liên kết tới trang này, và liên kết này không nêu ứng dụng nào. Chỉ ký nếu bạn biết nó từ đâu đến.",
    ackAsker: "bên yêu cầu không rõ",
    listLabel: "Trong danh sách của trang",
    list: { known: "có, nguồn gốc này", knownDestination: "ứng dụng nhận câu trả lời thì có; không rõ ai đã tạo liên kết", unknown: "không" },
    refusedAsker: "trang chỉ phục vụ các bên yêu cầu có trong danh sách, và bên này không có trong đó.",
    wrongHost: "Trang này ký cho {rpId} và chỉ chạy trên tên miền đó hoặc tên miền con của nó. Nó đang chạy ở nơi khác nên không ký gì cả.",
    wrongHostBanner: "Trang này được tạo để ký cho {rpId}, nhưng đang chạy trên {host}. Ở đây nó không ký gì cả.",
  },
  id: {
    askerOrigin: "Pihak peminta tidak dikenal: {origin} tidak ada di daftar halaman ini. Tanda tangani hanya jika Anda mengenal dan memercayainya.",
    askerApp: "Pihak peminta tidak dikenal: siapa pun bisa membuat tautan ke halaman ini, dan aplikasi “{app}” tidak ada di daftarnya. Tanda tangani hanya jika Anda tahu asal tautan ini.",
    askerNoApp: "Pihak peminta tidak dikenal: siapa pun bisa membuat tautan ke halaman ini, dan tautan ini tidak menyebut aplikasi. Tanda tangani hanya jika Anda tahu asalnya.",
    ackAsker: "pihak peminta yang tidak dikenal",
    listLabel: "Di daftar halaman ini",
    list: { known: "ya, origin ini", knownDestination: "aplikasi tujuan jawaban ada; siapa pembuat tautannya tidak diketahui", unknown: "tidak" },
    refusedAsker: "halaman ini hanya melayani pihak peminta yang ada di daftarnya, dan yang ini tidak ada.",
    wrongHost: "Halaman ini menandatangani untuk {rpId} dan hanya berjalan di domain itu atau subdomainnya. Sekarang ia berjalan di tempat lain, jadi tidak menandatangani apa pun.",
    wrongHostBanner: "Halaman ini dibuat untuk menandatangani bagi {rpId}, tetapi berjalan di {host}. Di sini ia tidak menandatangani apa pun.",
  },
  tr: {
    askerOrigin: "Bilinmeyen istek sahibi: {origin} bu sayfanın listesinde yok. Yalnızca tanıyor ve güveniyorsanız imzalayın.",
    askerApp: "Bilinmeyen istek sahibi: bu sayfaya herkes bağlantı oluşturabilir ve “{app}” uygulaması listede yok. Yalnızca bağlantının nereden geldiğini biliyorsanız imzalayın.",
    askerNoApp: "Bilinmeyen istek sahibi: bu sayfaya herkes bağlantı oluşturabilir ve bu bağlantı bir uygulama belirtmiyor. Yalnızca nereden geldiğini biliyorsanız imzalayın.",
    ackAsker: "bilinmeyen istek sahibi",
    listLabel: "Bu sayfanın listesinde",
    list: { known: "evet, bu köken", knownDestination: "yanıtın gittiği uygulama var; bağlantıyı kimin oluşturduğu bilinmiyor", unknown: "hayır" },
    refusedAsker: "yalnızca listesindeki istek sahiplerine hizmet verir ve bu istek sahibi listede yok.",
    wrongHost: "Bu sayfa {rpId} için imza atar ve yalnızca o alan adında ya da onun altında çalışır. Şu an başka bir yerde çalıştığı için hiçbir şey imzalamaz.",
    wrongHostBanner: "Bu sayfa {rpId} için imza atmak üzere oluşturuldu, ancak {host} üzerinde çalışıyor. Burada hiçbir şey imzalamaz.",
  },
  "es-MX": {
    askerOrigin: "Solicitante desconocido: {origin} no está en la lista de esta página. Firma solo si lo conoces y confías en él.",
    askerApp: "Solicitante desconocido: cualquiera puede crear un enlace a esta página, y la app “{app}” no está en su lista. Firma solo si sabes de dónde viene el enlace.",
    askerNoApp: "Solicitante desconocido: cualquiera puede crear un enlace a esta página, y este no nombra ninguna app. Firma solo si sabes de dónde viene.",
    ackAsker: "el solicitante desconocido",
    listLabel: "En la lista de esta página",
    list: { known: "sí, este origen", knownDestination: "la app a la que va la respuesta, sí; quién creó el enlace no se sabe", unknown: "no" },
    refusedAsker: "solo atiende a los solicitantes de su lista, y este no está en ella.",
    wrongHost: "Esta página firma para {rpId} y solo funciona en ese dominio o bajo él. Está funcionando en otro lugar, así que no firma nada.",
    wrongHostBanner: "Esta página está hecha para firmar para {rpId}, pero está funcionando en {host}. Aquí no firma nada.",
  },
  "pt-BR": {
    askerOrigin: "Solicitante desconhecido: {origin} não está na lista desta página. Assine só se você o conhece e confia nele.",
    askerApp: "Solicitante desconhecido: qualquer pessoa pode criar um link para esta página, e o app “{app}” não está na lista dela. Assine só se você sabe de onde veio o link.",
    askerNoApp: "Solicitante desconhecido: qualquer pessoa pode criar um link para esta página, e este não indica nenhum app. Assine só se você sabe de onde ele veio.",
    ackAsker: "o solicitante desconhecido",
    listLabel: "Na lista desta página",
    list: { known: "sim, esta origem", knownDestination: "o app para onde vai a resposta, sim; quem criou o link não se sabe", unknown: "não" },
    refusedAsker: "ela só atende os solicitantes da sua lista, e este não está nela.",
    wrongHost: "Esta página assina para {rpId} e só funciona nesse domínio ou abaixo dele. Ela está rodando em outro lugar, então não assina nada.",
    wrongHostBanner: "Esta página foi feita para assinar para {rpId}, mas está rodando em {host}. Aqui ela não assina nada.",
  },
  fr: {
    askerOrigin: "Demandeur inconnu : {origin} n’est pas sur la liste de cette page. Ne signez que si vous le connaissez et lui faites confiance.",
    askerApp: "Demandeur inconnu : n’importe qui peut créer un lien vers cette page, et l’application « {app} » n’est pas sur sa liste. Ne signez que si vous savez d’où vient ce lien.",
    askerNoApp: "Demandeur inconnu : n’importe qui peut créer un lien vers cette page, et celui-ci ne nomme aucune application. Ne signez que si vous savez d’où il vient.",
    ackAsker: "le demandeur inconnu",
    listLabel: "Sur la liste de cette page",
    list: { known: "oui, cette origine", knownDestination: "l’application qui reçoit la réponse, oui ; qui a créé le lien, on ne le sait pas", unknown: "non" },
    refusedAsker: "elle ne sert que les demandeurs de sa liste, et celui-ci n’y figure pas.",
    wrongHost: "Cette page signe pour {rpId} et ne fonctionne que sur ce domaine ou en dessous. Elle fonctionne ailleurs, donc elle ne signe rien.",
    wrongHostBanner: "Cette page est faite pour signer pour {rpId}, mais elle fonctionne sur {host}. Ici, elle ne signe rien.",
  },
  de: {
    askerOrigin: "Unbekannter Anfragender: {origin} steht nicht auf der Liste dieser Seite. Signieren Sie nur, wenn Sie ihn kennen und ihm vertrauen.",
    askerApp: "Unbekannter Anfragender: Jeder kann einen Link auf diese Seite erstellen, und die App „{app}“ steht nicht auf ihrer Liste. Signieren Sie nur, wenn Sie wissen, woher der Link kommt.",
    askerNoApp: "Unbekannter Anfragender: Jeder kann einen Link auf diese Seite erstellen, und dieser nennt keine App. Signieren Sie nur, wenn Sie wissen, woher er kommt.",
    ackAsker: "den unbekannten Anfragenden",
    listLabel: "Auf der Liste dieser Seite",
    list: { known: "ja, dieser Ursprung", knownDestination: "die App, an die die Antwort geht, ja; wer den Link erstellt hat, ist unbekannt", unknown: "nein" },
    refusedAsker: "sie bedient nur Anfragende auf ihrer Liste, und dieser steht nicht darauf.",
    wrongHost: "Diese Seite signiert für {rpId} und läuft nur auf dieser Domain oder darunter. Sie läuft gerade woanders und signiert deshalb nichts.",
    wrongHostBanner: "Diese Seite ist dafür gebaut, für {rpId} zu signieren, läuft aber auf {host}. Hier signiert sie nichts.",
  },
  ru: {
    askerOrigin: "Неизвестная запрашивающая сторона: {origin} нет в списке этой страницы. Подписывайте, только если знаете её и доверяете ей.",
    askerApp: "Неизвестная запрашивающая сторона: ссылку на эту страницу может сделать кто угодно, а приложения «{app}» нет в её списке. Подписывайте, только если знаете, откуда эта ссылка.",
    askerNoApp: "Неизвестная запрашивающая сторона: ссылку на эту страницу может сделать кто угодно, а эта ссылка не называет приложение. Подписывайте, только если знаете, откуда она.",
    ackAsker: "неизвестная запрашивающая сторона",
    listLabel: "В списке этой страницы",
    list: { known: "да, этот источник", knownDestination: "приложение, которому уходит ответ, — да; кто сделал ссылку, неизвестно", unknown: "нет" },
    refusedAsker: "она обслуживает только запрашивающие стороны из своего списка, а этой в нём нет.",
    wrongHost: "Эта страница подписывает для {rpId} и работает только на этом домене или под ним. Сейчас она работает в другом месте, поэтому ничего не подписывает.",
    wrongHostBanner: "Эта страница создана, чтобы подписывать для {rpId}, но работает на {host}. Здесь она ничего не подписывает.",
  },
  it: {
    askerOrigin: "Richiedente sconosciuto: {origin} non è nell'elenco di questa pagina. Firma solo se lo conosci e ti fidi.",
    askerApp: "Richiedente sconosciuto: chiunque può creare un link a questa pagina, e l'app “{app}” non è nel suo elenco. Firma solo se sai da dove viene il link.",
    askerNoApp: "Richiedente sconosciuto: chiunque può creare un link a questa pagina, e questo non indica nessuna app. Firma solo se sai da dove viene.",
    ackAsker: "il richiedente sconosciuto",
    listLabel: "Nell'elenco di questa pagina",
    list: { known: "sì, questa origine", knownDestination: "l'app a cui va la risposta, sì; chi ha creato il link non si sa", unknown: "no" },
    refusedAsker: "serve solo i richiedenti del suo elenco, e questo non c'è.",
    wrongHost: "Questa pagina firma per {rpId} e funziona solo su quel dominio o sotto di esso. Ora funziona altrove, quindi non firma nulla.",
    wrongHostBanner: "Questa pagina è fatta per firmare per {rpId}, ma funziona su {host}. Qui non firma nulla.",
  },
};
