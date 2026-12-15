/**
 * The core's titles said of a transaction already sent (a reader who is not its sender), only
 * those that speak to the one about to sign. In the third person: "gönderen" ("gönderenin
 * hesabı", "gönderenin tokenları"), in the present / aorist as English does (the transaction may
 * be mined, failed or pending).
 */
export const OBSERVER_TR: Record<string, string> = {
	'Assets leave your account and nothing comes back':
		'Varlıklar gönderenin hesabından çıkıyor ve karşılığında hiçbir şey gelmiyor',
	'Lets another address move all your tokens of a collection':
		'Başka bir adrese, gönderenin bir koleksiyondaki tüm tokenlarını aktarma izni',
	'Lets another address move one of your tokens':
		'Başka bir adrese gönderenin tokenlarından birini aktarma izni'
};
