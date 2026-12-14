/**
 * Постоянные ответы и шаблоны фраз ядра (русский): ключ — английский текст ядра (`{}` — его
 * значения), значение — шаблон, который показывает страница (`{v0}`, `{v1}`… — значения по порядку).
 * Размер в байтах — «{v0} Б»: значение приходит строкой, и форма слова «байт» к нему не подбирается.
 * Файл автора русской локали (docs/locales.md).
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_RU = {
	'yes: signed and sent to the network': 'да: подписывается и отправляется в сеть',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'не указано: по одному объекту транзакции не видно, отправляется она или только подписывается',
	succeeds: 'выполняется успешно',
	'reverts: Error("{}")': 'завершается ошибкой: Error("{v0}")',
	none: 'нет',
	'{} bytes': '{v0} Б',
	'{}': '{v0}',
	'not set': 'не задано',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'нет: в коде нет DELEGATECALL, поэтому он выполняет только собственный код',
	'EIP-1967 proxy: runs the code of {}': 'Прокси EIP-1967: выполняет код по адресу {v0}',
	'Safe proxy: runs the code of {}': 'Прокси Safe: выполняет код по адресу {v0}',
	'every argument of the call is shown or marked hidden by the descriptor':
		'каждый аргумент вызова показан или помечен в файле описания как скрытый',
	'every argument of the message is shown or marked hidden by the descriptor':
		'каждый аргумент сообщения показан или помечен в файле описания как скрытый',
	'has code': 'есть код',
	'no code': 'нет кода',
	'{}: has code': '{v0}: есть код',
	'{}: no code': '{v0}: нет кода',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:без изменений для вашего аккаунта: в этом прогоне не меняются ни баланс нативной монеты, ни балансы прочитанных токенов (всех токенов, названных в событиях прогона)|observer:без изменений для аккаунта отправителя: в этом прогоне не меняются ни баланс нативной монеты, ни балансы прочитанных токенов (всех токенов, названных в событиях прогона)}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'без изменений для кошелька Safe: в этом прогоне не меняются ни баланс нативной монеты, ни балансы прочитанных токенов (всех токенов, названных в событиях прогона)',
	'none: read as a transaction because it has {}':
		'нет: прочитано как транзакция, потому что в запросе есть поле {v0}',
	'none: read as an EIP-7702 authorization because it has {}':
		'нет: прочитано как авторизация EIP-7702, потому что в запросе есть поле {v0}',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0} Выдаёт адресу {v1} разрешение на токены отправителя (контракт токена {v2}) в размере {v3}, то есть фактически без ограничения суммы ({v4} в минимальных единицах или больше): после этого этот адрес может переводить их в любой момент, пока разрешение не будет израсходовано или отозвано. Функция определена по селектору длиной {v5} Б как {v6}; такой же селектор может быть у другой функции, а что она делает, определяет код её контракта.',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'В настройках Elume выбрано доверять верификации источника вместо компиляции: верификация ({v1}) и ABI от источника {v0} приняты на слово и здесь не воспроизведены.',
	'not on any list': 'ни в одном списке',
	'not checked: {} could not be loaded ({}: no list files here)':
		'не проверено: не удалось загрузить {v0} ({v1}: файлов списков здесь нет)',
	'{} serves verified sources': '{v0} отдаёт верифицированный исходный код',
	'no verified sources found': 'верифицированный исходный код не найден',
	'as {} serves it, not reproduced ({} functions)':
		'в том виде, в каком его отдаёт {v0}, без воспроизведения (функций: {v1})',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0} Б — так вернул RPC-сервис Elume (не доказано)',
	"none, as returned by Elume's RPC service (not proven)":
		'нет — так вернул RPC-сервис Elume (не доказано)',
	'Deployer: {} sent the creation transaction':
		'Кто развернул: транзакцию создания отправил адрес {v0}',
	'Age: created {} days ({} blocks) before block {}':
		'Возраст: создан до блока {v2} (дней: {v0}, блоков: {v1})',
	'Code: a contract ({} bytes of code)': 'Код: контракт (размер кода: {v0} Б)',
	'Code: no code at this block: an account': 'Код: на этом блоке кода нет — обычный аккаунт',
	'Nonce: {} transactions sent': 'Nonce: {v0} (столько транзакций отправлено)',
	'Native balance: {} wei': 'Баланс нативной монеты: {v0} wei',
	'Name: {}': 'Имя: {v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus: GoPlus не ставит этому адресу ни одной из своих пометок',
	'Name not known: Blockscout gives it no name':
		'Имя: неизвестно — у Blockscout для него нет имени',
	'Name not known: Blockscout: HTTP {}': 'Имя: неизвестно — Blockscout: HTTP {v0}',
	'Name not known: Blockscout: no answer in time':
		'Имя: неизвестно — Blockscout не ответил вовремя',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'кто развернул ({v0}) · Имя: неизвестно — у Blockscout для него нет имени',
	"Transactions: {} or more (Blockscout's first page)":
		'Транзакции: {v0} или больше (первая страница Blockscout)',
	'answered ({})': 'ответ получен ({v0})',
	'Token holdings: no ERC-20 tokens': 'Токены на балансе: токенов ERC-20 нет',
	'First transaction: {} in block {} ({})': 'Первая транзакция: {v0} в блоке {v1} ({v2})'
} satisfies ValueTemplates;
