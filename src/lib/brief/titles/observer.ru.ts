/**
 * Заголовки ядра, сказанные об уже отправленной транзакции (читатель — не её отправитель): только
 * те, что обращаются к подписанту на «вы». В третьем лице: «отправитель».
 */
export const OBSERVER_RU: Record<string, string> = {
	'Assets leave your account and nothing comes back':
		'Активы уходят с аккаунта отправителя, и ничего не приходит взамен',
	'Lets another address move all your tokens of a collection':
		'Позволяет другому адресу переводить все токены коллекции с аккаунта отправителя',
	'Lets another address move one of your tokens':
		'Позволяет другому адресу перевести один токен с аккаунта отправителя',
	'Network chosen': 'Сеть, выбранная отправителем'
};
