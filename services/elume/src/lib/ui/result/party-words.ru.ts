/**
 * Слова сторон на шаге ①, трёх прочтений вызова и хешей на шаге ⑤ (русские шаблоны;
 * `party-words.ts` выбирает каждую фразу тем же кодом, что и для других языков). `listName`
 * и `answered` — код: названия списков — имена собственные, их не переводят; название протокола
 * берётся из name.ru.ts через `displayName`. Числа, которые приходят строкой (размер, число транзакций), стоят после двоеточия
 * или с единицей «Б»: у строки нет категории множественного числа. Файл автора русской локали.
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

export const PARTY_RU = {
	tag: {
		ListedProtocol: 'в таблице Elume назван {name}{hasCode|true: · {code}|false:}',
		OnBlockList: 'в чёрном списке {list}',
		OnAllowList: 'в списке {list} назван {label}',
		OnTokenList: 'в списке токенов {list}{sym|true: как {symbol}|false:}',
		OnNoList: '{any|false:ни в одном списке|true:ни в одном из проверенных списков ({n}): {lists}}',
		ProviderFlag: '{provider}{day}: {flag}',
		Contract: 'контракт',
		NoCodeAtBlock: 'нет кода на этом блоке',
		DelegatedAccount: 'делегированный аккаунт (EIP-7702)',
		DeployedDaysBefore:
			'{pinned|true:развёрнут за {days} {days|one:день|few:дня|many:дней|other:дня} до этого блока|false:развёрнут {days} {days|one:день|few:дня|many:дней|other:дня} назад}',
		SourceReproduced: 'исходный код воспроизведён здесь',
		SourceByChannel: 'исходный код: {channel}',
		SourceNotFound: 'исходный код не найден'
	},
	cardTag: {
		ListedProtocol: 'назван в таблице Elume{hasCode|true: · {code}|false:}',
		OnAllowList: 'назван в списке {list}'
	},
	tagTitle: {
		OnBlockList:
			'чёрный список (издатель: {publisher}); факт здесь — только то, что адрес внесён в этот список',
		DeployedDaysBefore: 'до блока {block}, на котором прочитан профиль',
		OnNoList: 'ни в одном из включённых списков',
		ListedProtocol:
			'Таблица Elume записывает этот адрес под этим именем в этой сети, а проверка кода сравнивает его код с сохранённым: это говорит, какой это контракт, но не что он сделает с тем, что вы подписываете.',
		OnAllowList:
			'Список собственных контрактов, опубликованный протоколом: он говорит, какой это контракт, но не что он сделает с тем, что вы подписываете.'
	},
	code: {
		Matches: 'код как в сохранённой записи',
		Differs: 'код отличается',
		NotRead: 'код не прочитан',
		NoHashOnFile: 'нет сохранённого хеша'
	},
	listName: (title) => title,
	listSep: ', ',
	flagRecorded: ' (ответ получен при записи{dated|true:, {day}|false:})',
	flagAnswered: ' (ответ получен {dated|true:{day}|false:сегодня})',
	atBlock: 'прочитано на блоке {block}',
	claimBy:
		'{by|GoPlus:по данным GoPlus ({hasHost|true:{host}, |false:}закрытый сервис)|other:по данным Blockscout{hasHost|true: ({host})|false:}}',
	bytes: '{n} Б',
	days: '{pinned|true:за {d} {d|one:день|few:дня|many:дней|other:дня} до этого блока|false:{d} {d|one:день|few:дня|many:дней|other:дня} назад}',
	daysTitle: 'до блока {block}',
	block: 'блок {n}',
	nonce: 'nonce {n}',
	txs: '{more|true:не менее {n|one:{n} транзакции|few:{n} транзакций|many:{n} транзакций|other:{n} транзакции}|false:{n|one:{n} транзакция|few:{n} транзакции|many:{n} транзакций|other:{n} транзакции}}',
	list: {
		BlockList: 'в чёрном списке {list} (издатель: {publisher})',
		AllowList: 'назван в списке {list}{hasLabel|true: как {label}|false:}',
		TokenList: 'в списке токенов {list}{hasLabel|true: как {label}|false:}'
	},
	notLoaded: 'не удалось прочитать: {titles}',
	goplusCreated:
		'создал {n} {n|one:вредоносный контракт|few:вредоносных контракта|many:вредоносных контрактов|other:вредоносного контракта}',
	from: {
		kind: {
			Descriptor: 'файл описания ERC-7730',
			TokenList: 'список токенов и шаблон ERC-20',
			SelectorTemplate: 'шаблон ERC-20 по селектору',
			AbiReproduced: 'исходный код воспроизведён здесь{named|true: ({channel})|false:}',
			Reproduced: 'исходный код воспроизведён здесь{named|true: ({channel})|false:}',
			AbiByChannel:
				'ABI, который отдаёт {named|true:{channel}|false:источник исходного кода}; исходный код здесь не компилировался',
			ChannelWord:
				'ABI, который отдаёт {named|true:{channel}|false:источник исходного кода}; исходный код здесь не компилировался',
			ListedCode: 'ABI контракта из списка Elume',
			SignatureDatabase:
				'публичная база сигнатур, совпадение по селектору: без имён параметров, и тот же селектор может быть у другой функции'
		},
		none: 'ни один источник её не называет',
		via: '; через контракт реализации {via}'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		// A recording's answer is the recording's (its day where the data has it), never "today".
		const when =
			d === 'recorded'
				? 'при записи'
				: recorded
					? `при записи (${d})`
					: d === 'today'
						? 'сегодня'
						: d;
		return `ответ получен ${when}, а не на блоке ${readable(a.after, intl).full}`;
	},
	unlisted:
		'ещё {n} {n|one:токен не входит|few:токена не входят|many:токенов не входят|other:токена не входят} ни в один список',
	likeListed:
		'{kind|Same:символ совпадает с символом токена {symbol} из списка {list}, но адрес другой|CaseDiffers:символ отличается от символа токена {symbol} из списка {list} только регистром букв, адрес другой|HiddenCharacters:если убрать невидимые символы, символ совпадает с символом токена {symbol} из списка {list}; адрес другой|LookAlike:символ похож на символ токена {symbol} из списка {list}; адрес другой|other:символ похож на символ токена {symbol} из списка {list}; адрес другой}',
	disagree: '{list}: {field} — {listed}; в таблице Elume — {elume}',
	gapReasons: {
		NotAnsweredYet: 'ответа ещё нет',
		NoAnswer: 'провайдер не ответил',
		ErrorStatus: 'сервис вернул ошибку',
		RpcNull: 'RPC ничего не вернул',
		NoRecord: 'у провайдера нет данных об этом адресе',
		ChainNotCovered: 'провайдер не поддерживает эту сеть',
		SwitchedOff: 'отключено в настройках',
		SkippedForBudget: 'пропущено, чтобы сократить число запросов',
		NotRead: 'не прочитано',
		IdentifiedByCodeHash: 'не запрашивалось (опознано по хешу кода)',
		SignersOwnAccount: 'не запрашивалось (это собственный аккаунт подписанта)'
	},
	gapReason: ': {reason}',
	proxyNames: 'название взято у контракта реализации: {impl} · сам прокси называет себя {proxy}',
	claimant: {
		Erc7730Descriptor: 'Файл описания ERC-7730',
		Attestation: 'Заверение (ERC-8176)',
		SourceChannel: 'Источник исходного кода',
		TheToken: 'Сам токен',
		ExplorerProfile: 'Профиль в обозревателе блоков',
		ElumeList: 'Списки Elume',
		ChainDirectory: 'Каталог сетей',
		CowApi: 'API CoW',
		ListPublisher: 'Издатель списка',
		GoPlus: 'GoPlus',
		ElumeInference: 'Предположение Elume',
		Other: 'Другие источники'
	},
	profile: 'Профиль адреса',
	deployerOf: 'Профиль того, кто развернул контракт',
	label: {
		kind: 'Тип',
		age: 'Развёрнут',
		deployer: 'Кто развернул',
		activity: 'Активность',
		balance: 'Баланс',
		holdings: 'Активы',
		name: 'Имя в обозревателе',
		mark: 'Метка обозревателя',
		goplus: 'GoPlus',
		lists: 'Списки',
		differences: 'Источники описывают это по-разному'
	},
	word: {
		contract: 'контракт',
		noCode: 'нет кода (обычный аккаунт)',
		noCodeAtBlock: 'нет кода на этом блоке',
		deployerSender: 'кто развернул (отправитель транзакции создания)',
		creatorInTx: 'создатель (адрес, который выполнил создание в этой транзакции)',
		deployerPerSourcify: 'Sourcify: кто развернул (отправитель транзакции создания)',
		creatorPerBlockscout: 'Blockscout: создатель (адрес, который выполнил создание)',
		delegatedTo: 'делегирован адресу',
		goplusOff: 'отключено в настройках',
		goplusPending: 'запрос…',
		goplusNoFlag:
			'в ответе нет ни одной из его пометок (он ставит их только тому, о чём у него есть записи)',
		goplusNoData: 'нет данных по этой сети',
		onNoList: 'ни в одном из включённых списков',
		notOnLoaded: 'ни в одном из прочитанных списков',
		noListEnabled: 'ни один список не включён',
		listsLoading: 'загрузка списков…',
		moreTokens: 'и другие',
		atLeast: 'или больше'
	},
	noProfile: 'Профиля адреса нет',
	gap: 'не определено',
	firstSeen: 'первая транзакция',
	why: 'почему',
	copy: 'Копировать',
	goplusSays: 'GoPlus сообщает: ',
	goplusFlag: {
		Cybercrime: 'связан с киберпреступностью',
		MoneyLaundering: 'связан с отмыванием денег',
		FinancialCrime: 'связан с финансовыми преступлениями',
		DarkwebTransactions: 'связан с транзакциями в даркнете',
		PhishingActivities: 'связан с фишингом',
		StealingAttack: 'связан с атаками с целью кражи средств',
		BlackmailActivities: 'связан с вымогательством',
		Sanctioned: 'под санкциями',
		Mixer: 'миксер',
		FakeKyc: 'связан с поддельным KYC',
		FakeToken: 'связан с поддельными токенами',
		FakeStandardInterface: 'подделывает стандартный интерфейс',
		HoneypotRelatedAddress: 'связан с honeypot-токенами (их можно купить, но нельзя продать)',
		MaliciousMiningActivities: 'связан с вредоносным майнингом',
		GasAbuse: 'злоупотребляет газом',
		Reinit: 'связан с повторной инициализацией (reinit)',
		BlacklistDoubt: 'подозревается во вредоносном поведении'
	},
	views: {
		label: 'Три способа прочитать одни и те же данные вызова',
		key: { descriptor: 'Файл описания', abi: 'ABI', raw: 'Байты' },
		absent: {
			descriptor: 'нет файла описания',
			abi: 'нет ABI для декодирования',
			raw: 'нет данных вызова'
		},
		noDescriptor: {
			NoneRegistered: 'для него не зарегистрирован файл описания',
			NoCodeAtAddress: 'по этому адресу в этой сети нет кода: файл описания неприменим'
		},
		provenance: 'Названия взяты из: ',
		registry: 'реестр ERC-7730',
		official: 'официальный реестр',
		attested: 'с заверением',
		unattested: 'без заверения',
		template: 'по шаблону селектора',
		listed: 'по списку токенов {by} и шаблону ERC-20',
		selector: 'Селектор',
		length: 'Длина',
		hex: 'Данные',
		digest: 'Хеш данных вызова',
		showAll: 'Показать все байты ({n})'
	},
	compare: {
		title: 'Хеши',
		term: {
			calldata: 'Хеш данных вызова (ERC-8213)',
			eip712: 'Хеш EIP-712',
			domain: 'Хеш домена (Domain hash)',
			message: 'Хеш сообщения (Message hash)',
			erc191: 'Хеш для подписи (EIP-191)',
			userOpHash: 'userOpHash',
			authorization: 'Хеш авторизации EIP-7702'
		},
		hint: {
			calldata:
				'Кошелёк или аппаратный кошелёк с поддержкой ERC-8213 показывает этот хеш данных вызова при слепой подписи; он должен совпадать полностью',
			eip712:
				'Хеш, который подписывается на самом деле; кошелёк, показывающий один хеш, должен показать именно его',
			domain:
				'Аппаратные кошельки при слепой подписи структурированных данных показывают его как «Domain hash»; он должен совпадать',
			message:
				'Аппаратные кошельки при слепой подписи структурированных данных показывают его как «Message hash»; он должен совпадать',
			erc191:
				'Хеш, который подписывается на самом деле, с префиксом EIP-191; кошелёк, показывающий хеш, должен показать именно его',
			userOpHash:
				'Хеш, который EntryPoint вычисляет для этой пользовательской операции; кошелёк или бандлер, показывающий userOpHash, должен показать именно его',
			authorization:
				'Хеш, который подписывается на самом деле для этой авторизации; кошелёк или аппаратный кошелёк, показывающий хеш авторизации, должен показать именно его'
		},
		call: 'вызов {n}',
		notComputed: 'не вычислено',
		bytes: '{n} {n|one:байт|few:байта|many:байт|other:байта}'
	},
	claimMark: 'собственное заявление',
	claimTitle: 'собственный символ токена (его symbol()), а не из списка',
	listsLink: 'Списки и источники'
} satisfies PartyText;
