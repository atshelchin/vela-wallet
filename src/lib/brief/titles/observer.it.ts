/**
 * I titoli del core detti di una transazione già inviata (chi legge non è il mittente): solo quelli
 * che si rivolgono a chi firma con il tu. In terza persona, con «il mittente».
 */
export const OBSERVER_IT: Record<string, string> = {
	'Assets leave your account and nothing comes back':
		'Gli asset escono dall’account del mittente e non torna nulla',
	'Lets another address move all your tokens of a collection':
		'Permette a un altro indirizzo di spostare tutti i token che il mittente ha in una collezione',
	'Lets another address move one of your tokens':
		'Permette a un altro indirizzo di spostare uno dei token del mittente',
	'Network chosen': 'Rete scelta dal mittente'
};
