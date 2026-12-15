/**
 * Простой режим по-русски: каждая фраза, подпись и условие — шаблон (src/lib/locale/text/template.ts),
 * который выбирает и заполняет `variants.ts`. Выбор перспективы (`{@who|signer:…|observer:…}`)
 * обращается к тому, кто подписывает, или говорит об уже отправленной транзакции.
 *
 * Как здесь собираются фразы. `variants.ts` вставляет одни фразы этой таблицы в другие (актив,
 * аккаунт, сторона), и падеж вставки решает принимающее предложение. Поэтому:
 * - сторона (адрес, название) всегда стоит после русского слова, которое несёт падеж: «адресу {whom}»,
 *   «с адреса {from}», «адрес {spender} может…»; `noone` — уточнение в скобках, которое встаёт
 *   после такого слова в любом падеже;
 * - актив, аккаунт и их сочетания — неодушевлённые именные группы в именительном падеже (он же
 *   винительный): они встают подлежащим, прямым дополнением или после двоеточия;
 * - чей это актив, сказано предложной группой («с вашего аккаунта») или уточнением в скобках
 *   («(владелец: Safe 0x…)»), которые от падежа не зависят;
 * - глаголы при вставленном значении — в настоящем или будущем времени (род значения неизвестен).
 */
import type { BriefTemplates } from './templates.ts';

export const BRIEF_RU = {
	w: {
		noone: '(в этой строке не указан, см. шаг ①)',
		tokens: 'токены',
		you: '{@who|signer:вы|observer:отправитель}',
		yourAccount: '{@who|signer:ваш аккаунт|observer:аккаунт отправителя}',
		balanceAt:
			'{@who|signer:{all|true:все |false:}токены контракта {at}{owned|true: (владелец: {owner})|false: с вашего аккаунта}|observer:{all|true:все |false:}токены контракта {at}{owned|true: (владелец: {owner})|false: с аккаунта отправителя}}',
		assets: 'активы',
		thisAccount: '{safe|true:этот Safe|false:этот аккаунт}',
		nativeNote: 'нативная монета: собственная монета этой сети (сеть не выбрана)',
		prose: '{text} (оригинал, англ.)',
		sep: ' · ',
		contains: 'Что в нём есть (ничего из этого не происходит):',
		notHappening: 'это пытается сделать запрос, но в этой симуляции этого не происходит',
		customError: 'пользовательская ошибка {name}',
		near: '{hasDiff|true:{near} ({diff})|false:{near}}',
		nearDiff:
			'{less|true:меньше|false:больше} на {units} {wei|true:wei|false:в минимальных единицах}',
		callIndex: 'вызов {n}',
		verbatim: '{text} (формулировка Elume)',
		owned: '{asset} (владелец: {owner})',
		yours: '{@who|signer:{asset} с вашего аккаунта|observer:{asset} с аккаунта отправителя}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{digits} (в минимальных единицах{hasAsset|true: {asset}|false:})',
		unlimited: 'без ограничения суммы',
		safe: 'Safe {address}',
		tokenPending: 'токен (название загружается)',
		tokenAt: 'токен по адресу {address}',
		tokensAt: 'токены по адресу {address}',
		describedBy:
			'по файлу описания ERC-7730 от {hasOwner|true:{owner}|false:неназванного издателя}{via|true: для контракта реализации, код которого выполняет этот прокси|false:} · {attested|true:файл заверен|false:файл не заверен}',
		field: '{label}: {value}',
		unresolved: 'единицы не определены (исходное число {raw})',
		undisplayed: 'аргументы, которые файл описания не показывает: {names}',
		notEffective: 'сейчас не вступает в силу',
		controlAny: 'настройки управления',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:DELEGATECALL на адрес {target}{named|true:, {name}|false:}|named:вызов {name} по адресу {target}|selector:вызов адреса {target}, по селектору прочитан как {name}|other:вызов адреса {target}}',
		payment: '{amount} (получатель: {to})',
		payments: '{list}{hasMore|true:; и ещё {more}|false:}',
		giveMany: '{asset} ×{n}',
		gives:
			'{list}{more|=0:|one:, и ещё {more} группа|few:, и ещё {more} группы|many:, и ещё {more} групп|other:, и ещё {more} группы}',
		proceed: '{amount} (получатель: {to}{hasShare|true:, {share}|false:})',
		itemsAbove: 'активы, перечисленные выше',
		aSource: 'источник',
		explorerName: '{name} (так его называет обозреватель блоков)',
		tagged: ' {tag}',
		sentence: '{x^}'
	},
	join: {
		writes: {
			sep: '; ',
			last: '{head}; {last}'
		},
		changes: ', ',
		split: ', ',
		subjects: ', ',
		times: '; ',
		args: ', ',
		allowances: '; ',
		names: ', ',
		payments: '; ',
		gives: ', ',
		proceeds: '; ',
		lead: '; ',
		syms: ', ',
		each: ', '
	},
	allow: {
		unlimitedCapped:
			'{@who|signer:Вы разрешаете адресу {whom} тратить фактически без ограничения суммы: до {amount}{owned|true: (владелец: {owner})|false: с вашего аккаунта}.|observer:Эта транзакция разрешает адресу {whom} тратить фактически без ограничения суммы: до {amount}{owned|true: (владелец: {owner})|false: с аккаунта отправителя}.}',
		upToCapped:
			'{@who|signer:Вы разрешаете адресу {whom} тратить до {amount}{owned|true: (владелец: {owner})|false: с вашего аккаунта}.|observer:Эта транзакция разрешает адресу {whom} тратить до {amount}{owned|true: (владелец: {owner})|false: с аккаунта отправителя}.}',
		unlimitedAll:
			'{@who|signer:Вы разрешаете адресу {whom} тратить {unnamed|true:{balance}|false:все {asset}}.|observer:Эта транзакция разрешает адресу {whom} тратить {unnamed|true:{balance}|false:все {asset}}.}',
		upToAll:
			'{@who|signer:Вы разрешаете адресу {whom} тратить {unnamed|true:{balance}|false:{hasAmount|true:все |false:}{asset}}.|observer:Эта транзакция разрешает адресу {whom} тратить {unnamed|true:{balance}|false:{hasAmount|true:все |false:}{asset}}.}',
		allNote: 'сумма: {amount}',
		all: '{@who|signer:Вы разрешаете адресу {whom} переводить {unnamed|true:{balance}|false:все {asset}}.|observer:Эта транзакция разрешает адресу {whom} переводить {unnamed|true:{balance}|false:все {asset}}.}',
		onceAny:
			'{@who|signer:Вы разрешаете адресу {whom} один раз списать {asset} на любую сумму.|observer:Эта транзакция разрешает адресу {whom} один раз списать {asset} на любую сумму.}',
		onceUpTo:
			'{@who|signer:Вы разрешаете адресу {whom} один раз списать до {amount}{owned|true: (владелец: {owner})|false: с вашего аккаунта}.|observer:Эта транзакция разрешает адресу {whom} один раз списать до {amount}{owned|true: (владелец: {owner})|false: с аккаунта отправителя}.}',
		once: '{@who|signer:Вы разрешаете адресу {whom} один раз списать {asset}.|observer:Эта транзакция разрешает адресу {whom} один раз списать {asset}.}',
		revokeNote: 'лимит разрешения: {amount}',
		revoke:
			'{@who|signer:Вы отзываете у адреса {whom} разрешение на {asset}.|observer:Эта транзакция отзывает у адреса {whom} разрешение на {asset}.}'
	},
	run: {
		unread: 'баланс токена {token} не прочитан',
		balances: 'балансы: {list}',
		changesInAll:
			'всего {n|one:{n} изменение|few:{n} изменения|many:{n} изменений|other:{n} изменения}',
		changesIn: 'аккаунт с изменениями: {owner}',
		controlAny: 'меняется код аккаунта или тот, кто им управляет',
		grants: '{n|one:{n} разрешение|few:{n} разрешения|many:{n} разрешений|other:{n} разрешения}',
		grant:
			'Действует разрешение{hasSpender|true: для адреса {spender}|false:}{unlimited|true:: {unnamed|true:{symbol}|false:{hasSymbol|true:{symbol}|false:токены}} без ограничения суммы|false:{hasAmount|true:: {amount}|false:{hasSymbol|true:: {symbol}|false:}}}',
		readBack: 'разрешение, прочитанное после прогона: {amount}',
		revocations: 'всего {n|one:{n} отзыв|few:{n} отзыва|many:{n} отзывов|other:{n} отзыва}',
		revoked:
			'Разрешение отозвано: {hasSpender|true:адрес {spender}|false:уполномоченный адрес} больше не может тратить {hasSymbol|true:{symbol}|false:этот токен}',
		nonce:
			'nonce авторизации {n}: {used|yes:уже использован (эту подпись использовать нельзя)|no:ещё не использован|other:не удалось определить, использован ли он}'
	},
	order: {
		toYou: '{@who|signer:{n} — вам|observer:{n} — отправителю}',
		toOthers: '{n} — другим адресам',
		pays: 'тот, кто исполнит ордер, отдаст {n|one:{n} предмет|few:{n} предмета|many:{n} предметов|other:{n} предмета}{hasSplit|true:: {split}|false:}',
		paysSplit: 'тот, кто исполнит ордер, отдаст: {split}'
	},
	limits: {
		inlineReason: 40
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:{owner^} отправляет|false:Вы отправляете} {what} на адрес {to}.|observer:{owned|true:{owner^} отправляет|false:Эта транзакция отправляет} {what} на адрес {to}.}',
		ReceiveAsset:
			'{@who|signer:Вы получаете {what}{hasFrom|true: с адреса {from}|false:}.|observer:Отправитель получает {what}{hasFrom|true: с адреса {from}|false:}.}',
		SwapOther: 'другой токен',
		SwapVia: 'через {via}',
		Swap: '{@who|signer:Вы обмениваете {give} на {get}.|observer:Эта транзакция обменивает {give} на {get}.}',
		Order:
			'{@who|signer:Вы выставляете ордер: продать {give}{hasGet|true:, получить {get}|false:}.|observer:Эта транзакция выставляет ордер: продать {give}{hasGet|true:, получить {get}|false:}.}',
		OrderManyItemsFrom:
			'{items|one:{items} предмет|few:{items} предмета|many:{items} предметов|other:{items} предмета} из {kinds|one:{kinds} коллекции|few:{kinds} коллекций|many:{kinds} коллекций|other:{kinds} коллекции}',
		OrderManyItems:
			'{items|one:{items} предмет|few:{items} предмета|many:{items} предметов|other:{items} предмета}',
		OrderManyAmong: 'в том числе {asset}',
		OrderMany:
			'{@who|signer:Вы выставляете ордер: продать сразу {what}{hasGet|true:, получив в сумме {get}|false:}.|observer:Эта транзакция выставляет ордер: продать сразу {what}{hasGet|true:, получив в сумме {get}|false:}.}',
		HandControl:
			'{@who|signer:Вы передаёте {hasWhose|true:{whose}|false:аккаунт} под управление адреса {to}.|observer:Эта транзакция передаёт {hasWhose|true:{whose}|false:аккаунт} под управление адреса {to}.}',
		NameDelegate:
			'{@who|signer:{hasWhose|true:{whose^} разрешает адресу {controller} действовать от своего имени|false:Вы разрешаете адресу {controller} действовать от вашего имени}{hasScope|true: в контракте {scope}|false:}{hasAmount|true: на сумму до {amount}|false:}.|observer:{hasWhose|true:{whose^} разрешает адресу {controller} действовать от своего имени|false:Эта транзакция разрешает адресу {controller} действовать от имени отправителя}{hasScope|true: в контракте {scope}|false:}{hasAmount|true: на сумму до {amount}|false:}.}',
		DelegateAccountThis: 'этот аккаунт',
		DelegateAccount:
			'{@who|signer:Вы передаёте {whose} под управление кода по адресу {delegate}{hasN|true: (в {n|one:{n} авторизации|few:{n} авторизациях|many:{n} авторизациях|other:{n} авторизации})|false:}{hasBefore|true: вместо кода по адресу {before}, который выполняется сейчас|false:}.|observer:Эта транзакция передаёт {whose} под управление кода по адресу {delegate}{hasN|true: (в {n|one:{n} авторизации|few:{n} авторизациях|many:{n} авторизациях|other:{n} авторизации})|false:}{hasBefore|true: вместо кода по адресу {before}, который выполняется сейчас|false:}.}',
		AuthorizeTransfer:
			'{@who|signer:Вы подписываете перевод{hasGive|true:: {give}|false:}{hasOwner|true: (владелец: {owner})|false:} на адрес {to}. Использовать подпись можно один раз{ends|true:, пока не наступит {until}|false:, срок её действия не ограничен}{hasBy|true:; отправить её может только адрес {by}|false:} (EIP-3009).|observer:Подписант подписывает перевод{hasGive|true:: {give}|false:}{hasOwner|true: (владелец: {owner})|false:} на адрес {to}. Использовать подпись можно один раз{ends|true:, пока не наступит {until}|false:, срок её действия не ограничен}{hasBy|true:; отправить её может только адрес {by}|false:} (EIP-3009).}',
		CancelAuthorization:
			'{@who|signer:Вы подписываете отмену неиспользованного подписанного перевода (EIP-3009): после отмены его нельзя будет использовать.|observer:Подписант подписывает отмену неиспользованного подписанного перевода (EIP-3009): после отмены его нельзя использовать.}',
		SignForContract:
			'Это подпись для {hasVerifier|true:контракта {verifier}|false:контракта}{hasType|true: (её тип: {type})|false:}; что этот контракт сделает с подписью, получив её, здесь не определено.',
		ApproveSafeMessage:
			'{named|true:Safe {safe}|false:Safe} будет считать это сообщение{hasType|true: {type}|false:} подписанным{hasThreshold|true: (нужно подписей: {threshold}{hasOwners|true: из {owners|one:{owners} владельца|few:{owners} владельцев|many:{owners} владельцев|other:{owners} владельца}|false:})|false:}.',
		DescribedMessageUnread:
			'{@who|signer:Вы подписываете сообщение{hasType|true: {type}|false:}{hasVerifier|true: для адреса {verifier}|false:}; кто его примет и что будет дальше, Elume определить не может.|observer:Подписант подписывает сообщение{hasType|true: {type}|false:}{hasVerifier|true: для адреса {verifier}|false:}; кто его примет и что будет дальше, Elume определить не может.}',
		PrimaryTypeNote: 'основной тип: {type}',
		DescribedMessage:
			'По файлу описания эта подпись{hasVerifier|true: для адреса {verifier}|false:} означает «{title}».',
		ValueWord: 'средства',
		ValueToPrecompile:
			'{@who|signer:Вы отправляете {what} на предкомпилированный контракт {precompile}: там работает встроенный код, развернуть там ничего нельзя, а отправленное туда вернуть невозможно.|observer:Эта транзакция отправляет {what} на предкомпилированный контракт {precompile}: там работает встроенный код, развернуть там ничего нельзя, а отправленное туда вернуть невозможно.}',
		Precompile:
			'Другая сторона — предкомпилированный контракт {precompile}: там работает встроенный код, развернуть там ничего нельзя, а отправленные туда средства вернуть невозможно.',
		RunCodeAsWithNote: '',
		RunCodeAs:
			'{@who|signer:По этому запросу {hasWhose|true:{whose}|false:ваш аккаунт} выполнит код по адресу {code} от своего имени{hasGive|true:, передавая {give}|false:}.|observer:В этой транзакции {hasWhose|true:{whose}|false:аккаунт отправителя} выполняет код по адресу {code} от своего имени{hasGive|true:, передавая {give}|false:}.}',
		CallAs:
			'{@who|signer:{hasWhose|true:Вы вызываете адрес {to} через {whose}|false:Вы вызываете адрес {to}}{hasGive|true: и передаёте {give}|false:}.|observer:{hasWhose|true:Эта транзакция вызывает адрес {to} через {whose}|false:Эта транзакция вызывает адрес {to}}{hasGive|true: и передаёт {give}|false:}.}',
		CallUnknown:
			'{@who|signer:Вы вызываете адрес {to}; что делает этот вызов, Elume определить не может.|observer:Эта транзакция вызывает адрес {to}; что делает этот вызов, Elume определить не может.}',
		CallFunction:
			'{@who|signer:{hasFn|true:Вы вызываете функцию {fn} по адресу {to}.|false:Вы вызываете адрес {to}.}|observer:{hasFn|true:Эта транзакция вызывает функцию {fn} по адресу {to}.|false:Эта транзакция вызывает адрес {to}.}}',
		Deploy:
			'{@who|signer:Вы развёртываете новый контракт{hasTarget|true:: {target}|false:}.|observer:Эта транзакция развёртывает новый контракт{hasTarget|true:: {target}|false:}.}',
		SignInSite: 'сайт',
		SignIn:
			'{@who|signer:{hasHost|true:Вы входите на {site}, но URI в сообщении ведёт на домен {host}, и сессия откроется там.|false:Вы входите на {site}.}|observer:{hasHost|true:Подписант входит на {site}, но URI в сообщении ведёт на домен {host}, и сессия откроется там.|false:Подписант входит на {site}.}}',
		SignMessageNote: 'кто примет эту подпись и что с ней сделает, Elume определить не может',
		SignMessage:
			'{@who|signer:Вы подписываете сообщение{hasVerifier|true: для адреса {verifier}|false:}.|observer:Подписант подписывает сообщение{hasVerifier|true: для адреса {verifier}|false:}.}',
		SignRawHashNote:
			'это может быть хеш обычной транзакции или транзакции Safe: такая подпись может её подтвердить',
		SignRawHash:
			'{@who|signer:Вы подписываете 32 байта произвольных данных.|observer:Подписант подписывает 32 байта произвольных данных.}',
		Hook: 'Когда ордер исполнят, выполнится и вызов адреса {target}.',
		NothingMoves:
			'{@who|signer:{hasAccount|true:{account^}: ничего не уходит|false:С вашего кошелька ничего не уходит}.|observer:{hasAccount|true:{account^}: ничего не уходит|false:С кошелька отправителя ничего не уходит}.}',
		RevertsCall: 'вызов {n} завершается ошибкой',
		Reverts:
			'В симуляции при текущем состоянии сети эта транзакция завершается ошибкой{short|true:: {why}|false:}.',
		Refused: 'При текущем состоянии сети контракт EntryPoint отклоняет эту операцию.',
		SkippedAuthorization:
			'Сеть пропускает эту авторизацию{hasBy|true: (подписант: {by})|false:}: она не вступает в силу{hasReason|true: ({reason})|false:}.',
		ExpiredNote: 'срок действия истёк: {time}',
		Expired: 'Срок действия этой подписи истёк, использовать её нельзя.',
		DomainMismatch:
			'Этот токен не примет эту подпись: его разделитель домена (domain separator) не совпадает с подписанным.',
		NonceUsed:
			'Nonce этой подписи уже использован: при текущем состоянии сети подпись использовать нельзя.',
		NotYetEffective: 'Эта подпись пока не вступает в силу{hasReason|true:: {reason}|false:}.',
		CanMoveOnlyAsNote: 'разрешение: {amount}',
		CanMoveOnlyAs:
			'{@who|signer:Адрес {spender} {hasRole|true:{role}|false:сам по себе не списывает ваши активы}.|observer:Адрес {spender} {hasRole|true:{role}|false:сам по себе не списывает активы отправителя}.}',
		CanTakeAllUntilRevokedAt:
			'Адрес {spender} может в любой момент списать {balance}{sig|true:: отзыв разрешения не отменяет эту подпись, пока её не использовали; она перестаёт действовать, только когда истечёт её срок действия или будет израсходован её nonce|false:, пока разрешение не будет отозвано}.',
		CanTakeAllUntilRevoked:
			'{@who|signer:Адрес {spender} может в любой момент списать все {symbol}{owned|true: (владелец: {owner})|false: с вашего аккаунта}{sig|true:: отзыв разрешения не отменяет эту подпись, пока её не использовали; она перестаёт действовать, только когда истечёт её срок действия или будет израсходован её nonce|false:, пока разрешение не будет отозвано}.|observer:Адрес {spender} может в любой момент списать все {symbol}{owned|true: (владелец: {owner})|false: с аккаунта отправителя}{sig|true:: отзыв разрешения не отменяет эту подпись, пока её не использовали; она перестаёт действовать, только когда истечёт её срок действия или будет израсходован её nonce|false:, пока разрешение не будет отозвано}.}',
		CanTakeUpToUntil:
			'{@who|signer:Пока действует разрешение, адрес {spender} может списать{owned|true: (владелец: {owner})|false: с вашего аккаунта} не больше разрешённого: {what}.|observer:Пока действует разрешение, адрес {spender} может списать{owned|true: (владелец: {owner})|false: с аккаунта отправителя} не больше разрешённого: {what}.}',
		RevokedCannotMoveAt: 'После отзыва адрес {whom} больше не сможет переводить {balance}.',
		RevokedCannotMove:
			'{@who|signer:После отзыва адрес {whom} больше не сможет переводить {symbol}{owned|true: (владелец: {owner})|false: с вашего аккаунта}.|observer:После отзыва адрес {whom} больше не сможет переводить {symbol}{owned|true: (владелец: {owner})|false: с аккаунта отправителя}.}',
		CounterpartyUnnamed: 'Elume не знает адрес {subject}: названия для него у Elume нет.',
		NoCodeNowMany:
			'Адресов без кода контракта на этом блоке: {n}. Код там ещё могут развернуть позже, и Elume не может знать, каким он будет.',
		NoCodeNow:
			'На адресе {subject} на этом блоке нет кода контракта; код там ещё могут развернуть позже, и Elume не может знать, каким он будет.',
		FirstSeenAt: 'первое появление: {time}',
		BlockReadAt: 'этот блок: {time}',
		NewUnlistedSeen:
			'Другая сторона, адрес {subject}, не входит ни в один список; впервые появляется за {blocks|one:{blocks} блок|few:{blocks} блока|many:{blocks} блоков|other:{blocks} блока}{hasAbout|true: (примерно {about})|false:} до этого блока; транзакция его создания не найдена.',
		NewUnlisted:
			'Другая сторона, контракт {subject}, развёрнут {age|unknown:незадолго до этого блока|zero:менее чем за сутки до этого блока|other:за {days|one:{days} день|few:{days} дня|many:{days} дней|other:{days} дня} до этого блока} и не входит ни в один список.',
		DelegatedAccountOther: 'другой адрес',
		DelegatedAccount:
			'Адрес {subject} — аккаунт, делегированный по EIP-7702: он выполняет код по адресу {to}.'
	},
	role: {
		'Amount.Give': 'к отдаче: {v}',
		'Amount.Get': 'к получению: {v}',
		'Amount.Permitted': 'разрешение: {v}',
		'Amount.Min': 'не менее {v} (минимум к получению, заданный в аргументах вызова)',
		'Amount.Max': 'не более {v} к оплате',
		'Amount.Quoted': 'по котировке: {v}',
		'Amount.Total': 'всего: {v}',
		'Asset.Give': 'к отдаче: {v}',
		'Asset.Get': 'к получению: {v}',
		'Asset.Permitted': 'токен: {v}',
		'Party.Spender': 'уполномоченный адрес: {v}',
		'Party.Recipient': 'получатель: {v}',
		'Party.Sender': 'отправитель: {v}',
		'Party.Operator': 'оператор: {v}',
		'Party.Delegate': 'кому делегировано: {v}',
		'Party.Controller': 'получает управление: {v}',
		'Party.Target': 'вызывается: {v}',
		'Party.Via': 'через: {v}',
		'Party.Verifier': 'проверяет: {v}',
		'Party.Site': 'сайт: {v}',
		'Party.Scope': 'в контракте: {v}',
		'Party.Subject': 'о ком: {v}',
		'Party.PreviousDelegate': 'заменяется текущее делегирование: {v}',
		'Account.Owner': 'аккаунт: {v}',
		'Account.Signer': 'подписант: {v}',
		'Time.Expires': 'истекает: {v}',
		'Time.UsableUntil': 'подпись действует до {v}',
		'Time.ReadAt': 'прочитано: {v}',
		'Time.FirstSeen': 'первое появление: {v}',
		'Time.BlockRead': 'этот блок: {v}',
		'Count.Members': 'всего: {v}',
		'Count.Items': '{v|one:{v} предмет|few:{v} предмета|many:{v} предметов|other:{v} предмета}',
		'Count.Collections':
			'{v|one:{v} коллекция|few:{v} коллекции|many:{v} коллекций|other:{v} коллекции}',
		'Text.Reason': 'причина: {v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': 'делегировано адресу {v}',
		'Text.EventAmount': 'событие фиксирует {v}',
		'Count.CallIndex': 'вызов {v}',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: 'аргументы: {v}',
		NotRun: 'симуляция не проводилась: {v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '{v|one:{v} аргумент|few:{v} аргумента|many:{v} аргументов|other:{v} аргумента}',
		'Count.Changes':
			'{v|one:{v} изменение|few:{v} изменения|many:{v} изменений|other:{v} изменения}',
		'Count.CodeRead':
			'код прочитан для {v|one:{v} контракта|few:{v} контрактов|many:{v} контрактов|other:{v} контракта}',
		'Count.Calls': '{v|one:{v} вызов|few:{v} вызова|many:{v} вызовов|other:{v} вызова}',
		'Count.Statements':
			'{v|one:{v} утверждение|few:{v} утверждения|many:{v} утверждений|other:{v} утверждения}',
		'Count.Descriptors':
			'{v|one:{v} файл описания ERC-7730|few:{v} файла описания ERC-7730|many:{v} файлов описания ERC-7730|other:{v} файла описания ERC-7730}',
		'Count.Generic':
			'{v|one:{v} ограничение, общее для любой симуляции|few:{v} ограничения, общие для любой симуляции|many:{v} ограничений, общих для любой симуляции|other:{v} ограничения, общих для любой симуляции}',
		'Count.Others':
			'ещё {v|one:{v} действие|few:{v} действия|many:{v} действий|other:{v} действия} — в шагах ниже',
		Proceeds: 'выручка: {v}',
		'Text.Function': 'функция {v}',
		'Text.Change': 'изменение: {v}',
		'Text.Selector': 'селектор {v}',
		Abi: '{v}',
		'Count.TokenClaims':
			'{v|=1:{v} заявление токена о себе|one:{v} заявление токенов о себе|few:{v} заявления токенов о себе|many:{v} заявлений токенов о себе|other:{v} заявления токенов о себе}',
		'Count.Consideration':
			'{v|one:к оплате запрошен {v} предмет|few:к оплате запрошено {v} предмета|many:к оплате запрошено {v} предметов|other:к оплате запрошено {v} предмета}',
		'Count.ConsiderationToOfferer':
			'{@who|signer:из них вам: {v}|observer:из них отправителю: {v}}',
		'Count.ConsiderationToOthers': 'из них другим: {v}',
		'Count.FirstSeenBlocks':
			'впервые появляется за {v|one:{v} блок|few:{v} блока|many:{v} блоков|other:{v} блока} до этого блока; транзакция создания не найдена',
		'Text.PrimaryType': 'основной тип: {v}',
		InnerCall: 'транзакция Safe: {v}',
		SafeVersion: '{v}',
		Balance: 'изменение баланса: {v}',
		BalanceUnread: 'баланс токена {v} прочитать не удалось',
		'Count.AgeDays':
			'контракт развёрнут за {v|one:{v} день|few:{v} дня|many:{v} дней|other:{v} дня} до этого блока',
		Payments: 'платежи: {v}',
		Gives: 'к отдаче: {v}',
		Control: 'управление: {v}',
		ControlWrite: '{v}',
		Allowances: 'по каждому: {v}',
		Described: 'по файлу описания: {v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: 'на адресе {v} на этом блоке нет кода',
		CurrentNonce: 'текущий nonce кошелька Safe: {v}',
		AuthorizationNonce: 'nonce авторизации: {v}',
		'Party.Caller': 'отправить её может только адрес {v}',
		'Time.UsableFrom': 'можно использовать с {v}',
		'Count.Contracts': 'контрактов: {v}',
		Precompile: 'предкомпилированный контракт {v}',
		'Text.UriHost': 'URI ведёт на {v}',
		'Count.Threshold': 'нужно подписей: {v}',
		'Count.Owners': 'владельцев: {v}',
		'Count.Specific':
			'{v|=0:неясных моментов, которые касаются только этого запроса, нет|one:{v} неясный момент касается только этого запроса|few:{v} неясных момента касаются только этого запроса|many:{v} неясных моментов касаются только этого запроса|other:{v} неясного момента касаются только этого запроса}',
		'Count.Cited':
			'{v|=0:ни один из них не упомянут в обзоре|one:{v} из них упомянут в обзоре|few:{v} из них упомянуты в обзоре|many:{v} из них упомянуты в обзоре|other:{v} из них упомянуты в обзоре}'
	},
	notRun: {
		NoNetwork: 'сеть не выбрана',
		Pending: 'ещё выполняется',
		Failed: 'провести не удалось: сбой чтения данных или проверка прервалась',
		NotRunnable: 'это не вызов, который можно выполнить',
		Inconclusive: 'результат установить не удалось'
	},
	namedBy: {
		ElumeTable: 'функция и аргументы прочитаны по таблице Elume',
		SignatureDatabase: 'название функции угадано по публичной базе сигнатур',
		ChannelAbi: 'функция и аргументы прочитаны по ABI, который отдаёт источник',
		ReproducedAbi:
			'функция и аргументы прочитаны по исходному коду, который здесь скомпилирован и совпал с кодом в сети',
		ListedCode: 'функция и аргументы прочитаны по контракту из списка Elume'
	},
	validation: {
		InsufficientFunds: 'отправителю нечем за неё заплатить',
		Nonce: 'её nonce не совпадает',
		GasLimit: 'её лимит газа слишком мал',
		Other: 'сеть отклоняет её до выполнения'
	},
	skip: {
		BadSignature: 'по её подписи не восстанавливается ни один ключ',
		WrongNonce: 'её nonce не совпадает',
		WrongChain: 'её сеть не совпадает',
		NonceOrCode: 'её nonce не совпадает, или у подписавшего аккаунта уже есть другой код',
		NotDetermined: 'причину определить не удалось',
		Other: 'причина — в режиме «Подробно»'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:вы ещё не разрешили контракту Permit2 тратить этот токен|observer:отправитель ещё не разрешил контракту Permit2 тратить этот токен}',
		NoApprovalToConduit: 'на продаваемое ещё нет разрешения для Seaport (или его conduit)',
		NotOwner: 'подписавший адрес не владеет этими активами',
		EarlierNonce: 'подпись с более ранним nonce ещё не использована'
	},
	outcome: {
		NonceUsed: 'её nonce уже использован',
		Expired: 'срок действия подписи истёк',
		Skipped: 'авторизация пропускается',
		DomainMismatch: 'её разделитель домена не совпадает с подписанным',
		NotYetEffective: 'она пока не вступает в силу',
		Refused: 'EntryPoint её отклоняет',
		Reverts: 'она завершается ошибкой'
	},
	control: {
		Implementation: 'выполняемый код',
		Owner: 'владение',
		Owners: 'состав владельцев',
		Threshold: 'порог подписей',
		Module: 'модули',
		Guard: 'guard',
		FallbackHandler: 'fallback handler',
		Delegate: 'права делегата',
		Admin: 'права администратора',
		Role: 'роль',
		Assets: 'активы',
		Settings: 'настройки'
	},
	controlSlot: {
		SafeImplementation: 'контракт реализации',
		Eip1967Implementation: 'контракт реализации',
		Eip1967Admin: 'администратор',
		Eip1967Beacon: 'beacon'
	},
	controlEvent: {
		OwnershipTransferred: 'владелец',
		OwnershipTransferStarted: 'новый владелец (ожидает принятия)',
		AdminChanged: 'администратор',
		Upgraded: 'контракт реализации',
		BeaconUpgraded: 'beacon',
		RoleGranted: 'роль',
		RoleRevoked: 'роль',
		AddedOwner: 'владельцы',
		RemovedOwner: 'владельцы',
		ChangedThreshold: 'порог подписей',
		ChangedMasterCopy: 'контракт реализации',
		EnabledModule: 'модули',
		DisabledModule: 'модули',
		ChangedGuard: 'guard',
		ChangedFallbackHandler: 'fallback handler'
	},
	condition: {
		InThisSimulation: 'в этой симуляции',
		NotOnThisState: 'при текущем состоянии сети не происходит',
		IfUnitIsReceivedToken:
			'минимум прочитан в единицах получаемого токена: это верно, только если аргумент вызова задан в этих единицах',
		AssetsBelongTo:
			'{@who|signer:эти активы не ваши: {hasAccount|true:их владелец — {account}|false:они на другом аккаунте}|observer:эти активы не принадлежат отправителю: {hasAccount|true:их владелец — {account}|false:они на другом аккаунте}}',
		OnlyOnceExecuted:
			'сама подпись ничего не меняет: изменения вступят в силу, когда {hasKind|true:{kind}|false:аккаунт} выполнит подписанную операцию',
		AsOfBlock: 'на блоке {block}',
		NoCodeAtThisBlock: 'код там ещё могут развернуть позже',
		RawUnits: 'минимальные единицы: десятичные знаки токена не учтены',
		PerElumeList:
			'название и число десятичных знаков — из списка токенов Elume; сам токен ещё не прочитан',
		OnlyWithZoneApproval:
			'исполнить его может только автор ордера или тот, кого одобрит {hasZone|true:зона {zone}|false:зона}',
		NotStatedWhetherSent: 'во вставленном объекте не сказано, отправлен он или только подписан',
		UsableUntil:
			'{never|true:срок действия подписи не ограничен|false:подпись действует до {time}}',
		AmountsDiffer: 'списываемая сумма немного отличается от запрошенной',
		OnlyIfItBecomesEffective:
			'только когда подпись вступит в силу{hasReason|true: (сейчас: {reason})|false:}',
		AcceptsAnyAmount: 'наименьшая принимаемая сумма — ноль: подойдёт любая сумма взамен',
		FeesAside: 'без учёта комиссий',
		PerChannelAbi: 'прочитано по ABI, который отдаёт {hasChannel|true:{channel}|false:источник}',
		PerChainDirectory: 'название сети и её монеты — по данным каталога сетей',
		DelegationStays:
			'вызов завершается ошибкой, но делегирование всё равно вступает в силу: с этого момента аккаунт выполняет код {hasDelegate|true:адреса {delegate}|false:делегата}',
		AlreadyExpired:
			'срок действия этого разрешения уже истёк{hasAt|true: ({at})|false:}: использовать его нельзя',
		AmountIsWholeBalance:
			'{@who|signer:это {you|true:весь ваш баланс|false:весь баланс плательщика} на тот момент{hasBlock|true: (блок {block})|false:}|observer:это {you|true:весь баланс отправителя|false:весь баланс плательщика} на тот момент{hasBlock|true: (блок {block})|false:}}',
		PerTokenEvent:
			'по событию самого токена{hasToken|true: {token}|false:}, а не по чтению его состояния',
		SignInNoExpiration: 'в сообщении нет срока действия: конец сессии не указан',
		SignInDomainNotChecked:
			'сайт, который оно называет, — лишь утверждение сообщения: какой сайт просит, видит только кошелёк',
		SignInAccountNotSigner:
			'{@who|signer:в сообщении входящим аккаунтом указан {account}, а не вы|observer:в сообщении входящим аккаунтом указан {account}, а не отправитель}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2 — контракт разрешений, общий для многих приложений: он списывает {asset} с вашего аккаунта для приложения только в пределах разрешения или подписи permit, которые вы дали этому приложению, включая выданные раньше.|observer:Permit2 — контракт разрешений, общий для многих приложений: он списывает {asset} с аккаунта отправителя для приложения только в пределах разрешения или подписи permit, которые отправитель дал этому приложению, включая выданные раньше.}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:Universal Router — роутер сделок Uniswap: он может тратить ваши токены только внутри сделки, которую отправляете вы, и только в том объёме, который эта сделка запрашивает.|observer:Universal Router — роутер сделок Uniswap: он может тратить токены отправителя только внутри сделки, которую тот проводит сам, и только в том объёме, который эта сделка запрашивает.}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnly — инструмент Safe для пакетов вызовов: он только выполняет эти вызовы по порядку и не запускает от имени Safe никакой другой код.',
		CowRelayerOnlyForSettlement:
			'{@who|signer:Это vault relayer протокола CoW: он списывает {asset} с вашего аккаунта, только когда CoW исполняет подписанный вами ордер.|observer:Это vault relayer протокола CoW: он списывает {asset} с аккаунта отправителя, только когда CoW исполняет ордер, подписанный отправителем.}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:не списывает {asset} с вашего аккаунта сам по себе: он переводит их только для приложения, которому вы тоже дали разрешение внутри Permit2 (разрешение или подпись permit), и не больше, чем вы там разрешили|observer:не списывает {asset} с аккаунта отправителя сам по себе: он переводит их только для приложения, которому отправитель тоже дал разрешение внутри Permit2 (разрешение или подпись permit), и не больше, чем отправитель там разрешил}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:может тратить ваши токены только внутри сделки, которую отправляете вы, и только в том объёме, который она запрашивает|observer:может тратить токены отправителя только внутри сделки, которую тот проводит сам, и только в том объёме, который она запрашивает}',
		MultiSendCallOnlyCallsOnly:
			'только выполняет эти вызовы по порядку и не запускает от имени Safe никакой другой код',
		CowRelayerOnlyForSettlement:
			'{@who|signer:списывает {asset} с вашего аккаунта, только когда CoW исполняет подписанный вами ордер|observer:списывает {asset} с аккаунта отправителя, только когда CoW исполняет ордер, подписанный отправителем}'
	},
	revertKind: {
		ErrorString: 'причина от контракта: {t}',
		CustomError: 'контракт завершается пользовательской ошибкой {t}',
		Panic: 'в контракте срабатывает panic ({t})',
		Halt: 'выполнение прерывается ({t})',
		NoData: 'контракт завершается ошибкой без указания причины',
		Validation: '{t}',
		Other: '{t}'
	},
	codeRead: {
		Verified: 'код проверен: совпадает с тем, что опубликовал этот протокол',
		Rpc: 'код прочитан из сети',
		Claim: 'код — со слов третьей стороны'
	},
	known: {
		matches: 'Другая сторона — {name} · код совпадает с опубликованным',
		differs:
			'В списке Elume этот адрес значится как {name}, но прочитанный здесь код отличается от записанного.',
		notRead: 'Другая сторона — {name} из списка Elume · её код в этот раз не проверялся',
		noHash: 'Другая сторона — {name} из списка Elume · записанного кода для сравнения нет',
		source:
			'Другая сторона называет себя {name} · название из её исходного кода ({reproduced|true:код скомпилирован здесь и совпал|false:по данным Sourcify})',
		onList:
			'Другая сторона — {name} · {lists|=0:так её называет список|one:так её называет список {names}|few:так её называют списки {names}|many:так её называют списки {names}|other:так её называют списки {names}} ({hasPubs|true:это заявление издателя: {pubs}|false:это заявление издателя списка})'
	},
	tag: {
		Listed: '{matches|true:[протокол из списка Elume]|false:[в списке, код отличается]}',
		NamedBySource: '[название из исходного кода]',
		OnList: '[название по списку]',
		Unnamed: '[Elume не знает]'
	},
	tagNote: {
		Listed:
			'{matches|true:другая сторона: протокол из списка Elume|false:другая сторона: в списке, но код отличается}',
		NamedBySource: 'другая сторона: название из исходного кода',
		OnList:
			'другая сторона: название по данным списков{hasLists|true: ({lists})|false:} — это слова их издателей',
		Unnamed: 'другая сторона: адрес, который Elume не знает'
	},
	namedByChannel: 'функция и аргументы прочитаны по ABI, который отдаёт {channel}',
	source:
		'{standing|Reproduced:исходный код от {channel}, здесь скомпилирован и совпал с кодом в сети|ChannelSays:исходный код отдаёт {channel}|NotFound:исходный код не найден|other:исходный код не проверялся}',
	allowance: {
		token: '{unnamed|true:токен по адресу {at}|false:{symbol}}',
		expired: 'срок истёк ({time})',
		never: 'без срока действия',
		until: 'до {time}'
	},
	compared: {
		same: 'Предположение: прогон дал {received}; если аргумент {argument} задан в единицах этого токена, запрос требует не менее {least}{scaled|true: (в аргументе {argument} записано {rawLeast} — это то же число в минимальных единицах токена)|false:}{hasShort|true:, то есть не хватает {short}|false:}',
		other:
			'прогон дал {received}: {hasShort|true:на {short} меньше минимума {least}|false:меньше минимума {least}}, который требует запрос{scaled|true: (в аргументе {argument} записано {rawLeast} — это то же число в минимальных единицах токена)|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:(по событию контракта) |false:}',
		of: '{@who|signer:{slot} {yours|true:вашего аккаунта|false:аккаунта {account}}|observer:{slot} {yours|true:аккаунта отправителя|false:аккаунта {account}}}',
		add: '{lead}{of}: {hasV|true:добавлен адрес {v}|false:добавлен участник}',
		remove: '{lead}{of}: {hasV|true:удалён адрес {v}|false:удалён участник}',
		transfer:
			'{lead}{of}: {state|both:от адреса {before} к адресу {after}|after:переходит к адресу {after}|before:больше не у адреса {before}|other:переходит к другому адресу}',
		grant: '{lead}{account} выдаёт {role}{hasV|true: адресу {v}|false:}',
		revoke: '{lead}{account} отзывает {role}{hasV|true: у адреса {v}|false:}',
		change:
			'{lead}{of}: {state|both:было {before}, стало {after}|after:теперь {after}|before:больше не {before}|other:есть изменение}',
		role: '{hasRole|true:роль {role}|false:роль}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:вызов описан заверенным файлом описания ERC-7730|false:вызов описан файлом описания ERC-7730 из реестра, без заверения}',
		descriptorTemplate: 'шаблон ERC-20 читает вызов по селектору',
		descriptorListedToken: 'токен назван в списке токенов, а вызов прочитан по шаблону ERC-20',
		descriptorNone: 'для него не зарегистрировано ни одного файла описания ERC-7730',
		descriptorNotRead: 'файл описания ERC-7730 не прочитан',
		descriptor: 'файл описания ERC-7730',
		sourceReproduced: 'его исходный код от {channel} здесь скомпилирован и совпал с кодом в сети',
		sourceChannel: '{channel} отдаёт его исходный код',
		sourceNotFound: 'исходный код для него не опубликован',
		sourceNotChecked: 'его исходный код не проверялся',
		source: 'его исходный код',
		name: {
			ContractName: 'в исходном коде он назван {name}',
			SelfDeclared: 'он называет себя {name}',
			Ens: 'его имя ENS — {name}',
			KnownProtocol: 'он называется {name}',
			ExplorerName:
				'обозреватель блоков называет его {name} (это заявление обозревателя, не проверено)'
		},
		nameOther: 'он называется {name}',
		listsBlocked:
			'{n|=1:он есть в чёрном списке {names}|one:он есть в чёрных списках {names}|few:он есть в чёрных списках {names}|many:он есть в чёрных списках {names}|other:он есть в чёрных списках {names}}',
		listsOn:
			'{n|one:его называет список {names}|few:его называют списки {names}|many:его называют списки {names}|other:его называют списки {names}}',
		coverage: {
			OnNoList: 'ни один список его не называет',
			NotOnLoadedLists: 'загруженные списки его не называют',
			NoListEnabled: 'ни один список не включён',
			Listed: 'его называет один из списков'
		},
		coverageOther: 'его называет один из списков',
		tokensNameThemselves:
			'{n|=1:название одного токена известно только от самого токена|one:названия {n} токена известны только от самих токенов|few:названия {n} токенов известны только от самих токенов|many:названия {n} токенов известны только от самих токенов|other:названия {n} токена известны только от самих токенов}',
		explorerProfiles:
			'обозреватель блоков описывает {n|=1:один адрес|one:{n} адрес|few:{n} адреса|many:{n} адресов|other:{n} адреса}',
		claims:
			'{n|=1:одно заявление третьей стороны|one:{n} заявление третьих сторон|few:{n} заявления третьих сторон|many:{n} заявлений третьих сторон|other:{n} заявления третьих сторон}',
		other: 'третьи стороны что-то о нём утверждают',
		namedReproduced:
			'в его исходном коде от {channel} (здесь скомпилирован и совпал с кодом в сети) он назван {name}',
		namedChannel: '{channel} отдаёт его исходный код, где он назван {name}',
		namedOther: '{clause}; в исходном коде он назван {name}'
	},
	inference: {
		which: '{hasCall|true:вызов {call}|false:вызов}',
		callNamed: {
			ElumeTable: '{which} прочитан как {name} по таблице функций Elume',
			SignatureDatabase: '{which} принят за {name} — это догадка по публичной базе сигнатур',
			ChannelAbi: '{which} прочитан как {name} по ABI, который отдаёт {channel}',
			ReproducedAbi:
				'{which} прочитан как {name} по исходному коду, который здесь скомпилирован и совпал с кодом в сети',
			ListedCode: '{which} прочитан как {name} по ABI контракта из списка Elume'
		},
		callNamedOther: '{which} прочитан как {name}',
		aChannel: 'источник исходного кода',
		selectorUnderDelegatecall:
			'селектор совпадает с селектором {signature}; на деле выполняется код целевого адреса',
		readFromSelector: 'что делает вызов, прочитано по его 4-байтовому селектору',
		requestKind: 'тип запроса определён по его полям',
		runReading: 'события и изменения прогона прочитаны по эмпирическим правилам',
		other:
			'{n|one:ещё {n} предположение|few:ещё {n} предположения|many:ещё {n} предположений|other:ещё {n} предположения}',
		own: 'так запрос читает сам Elume'
	},
	head: {
		CallsFunction:
			'{hasFn|true:Вызов {fn}{hasTo|true: по адресу {to}|false:}|false:Вызов адреса {to}}',
		CallsUnnamed:
			'Вызов неопознанной функции{hasSel|true: {sel}|false:}{hasTo|true: по адресу {to}|false:}',
		SendsValue: 'Отправка нативной монеты на адрес {to}',
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:Вы подписываете структурированные данные{hasType|true: {type}|false:}{hasVerifier|true: для адреса {verifier}|false:}{hasInner|true:; транзакция Safe: {inner}|false:}|observer:Подписант подписывает структурированные данные{hasType|true: {type}|false:}{hasVerifier|true: для адреса {verifier}|false:}{hasInner|true:; транзакция Safe: {inner}|false:}}',
		SignsMessage:
			'{@who|signer:Вы подписываете сообщение|observer:Подписант подписывает сообщение}',
		SignsRawHash:
			'{@who|signer:Вы подписываете только 32-байтовый хеш|observer:Подписант подписывает только 32-байтовый хеш}',
		FactsOnly: 'Что указано в запросе, что прочитано и что вычислено',
		RunReverts: 'Завершается ошибкой{hasWhy|true:: {why}|false:}',
		RunSucceedsPays:
			'платит {n|one:{n} другой стороне|few:{n} другим сторонам|many:{n} другим сторонам|other:{n} другим сторонам}',
		RunSucceedsNone:
			'{power|true:Сама эта транзакция не перемещает активы; что она разрешает потом, указано на карточке в строке {@who|signer:«После подписи»|observer:«После транзакции»}|false:{@who|signer:Выполняется успешно; {other|true:балансы аккаунта {owner} не меняются|false:ваши балансы не меняются}|observer:Выполняется успешно; {other|true:балансы аккаунта {owner} не меняются|false:балансы отправителя не меняются}}}',
		RunSucceedsOther: 'Выполняется успешно; {owner}: {list}',
		RunSucceedsList: 'Выполняется успешно: {list}',
		RunNotRun: '{stopped|true:Прогон прервался|false:Прогона не было}{hasWhy|true:: {why}|false:}',
		NoRunForSignature: 'Подпись не симулируется',
		NotEffectiveNow: '{full|true:Сейчас не вступает в силу: {why}|false:{x^}}',
		DeclaredDefault: 'третьи стороны что-то о нём утверждают',
		NothingDeclared: 'Третьи стороны ничего о нём не утверждают',
		NothingInferred: 'Elume здесь ничего не предполагает',
		SpecificNote:
			'{n|one:{n} пункт касается только этого запроса|few:{n} пункта касаются только этого запроса|many:{n} пунктов касаются только этого запроса|other:{n} пункта касаются только этого запроса}',
		GenericNote:
			'{n|one:{n} ограничение, общее для любой симуляции|few:{n} ограничения, общие для любой симуляции|many:{n} ограничений, общих для любой симуляции|other:{n} ограничения, общих для любой симуляции}',
		SpecificUnknowns: 'Часть того, что делает этот запрос, не определена',
		NothingSpecific: 'Ничего неизвестного, что касалось бы только этого запроса, нет',
		NothingUnknown: 'Ничего не осталось неопределённым'
	},
	overview: {
		each: 'по каждому: {list}',
		manyMore: '{first} и ещё {more}',
		manyOf:
			'{@who|signer:{at|true:{list}|false:{hasList|true:токены {list}|false:токены}}{owned|true: (владелец: {owner})|false: с вашего аккаунта}|observer:{at|true:{list}|false:{hasList|true:токены {list}|false:токены}}{owned|true: (владелец: {owner})|false: с аккаунта отправителя}}',
		many: '{@who|signer:{unlimited|true:Вы разрешаете адресу {whom} тратить {of} без ограничения суммы.|false:Вы разрешаете адресу {whom} тратить {of}.}|observer:{unlimited|true:Эта транзакция разрешает адресу {whom} тратить {of} без ограничения суммы.|false:Эта транзакция разрешает адресу {whom} тратить {of}.}}',
		changesInAll:
			'всего {n|one:{n} изменение|few:{n} изменения|many:{n} изменений|other:{n} изменения}',
		SendManyPays: '{pays}',
		SendManyEach: 'суммы: {list}',
		SendMany:
			'{@who|signer:Вы отправляете {hasTotal|true:{total}|false:{asset}}{hasN|true: {n|one:{n} платежом|few:{n} платежами|many:{n} платежами|other:{n} платежа}|false:}{hasTo|true: на адрес {to}|false:}.|observer:Эта транзакция отправляет {hasTotal|true:{total}|false:{asset}}{hasN|true: {n|one:{n} платежом|few:{n} платежами|many:{n} платежами|other:{n} платежа}|false:}{hasTo|true: на адрес {to}|false:}.}',
		HandControl:
			'{@who|signer:{by|none:Вы передаёте|yours:Вы передаёте со своего аккаунта|other:Вы передаёте через {whose}} контракт {target} под управление адреса {to}{hasControl|true:: {control}|false:}.|observer:{by|none:Эта транзакция передаёт|yours:Отправитель передаёт со своего аккаунта|other:Эта транзакция через {whose} передаёт} контракт {target} под управление адреса {to}{hasControl|true:: {control}|false:}.}',
		RunEmitsApproval:
			'{@who|signer:В прогоне сам токен{hasSymbol|true: ({symbol}{hasTarget|true:, {target}|false:})|false:{hasTarget|true: ({target})|false:}} сообщает событием о вашем разрешении для адреса {spender}{size|unlimited: без ограничения суммы|amount: на {amount}|other:}.|observer:В прогоне сам токен{hasSymbol|true: ({symbol}{hasTarget|true:, {target}|false:})|false:{hasTarget|true: ({target})|false:}} сообщает событием о разрешении отправителя для адреса {spender}{size|unlimited: без ограничения суммы|amount: на {amount}|other:}.}',
		Unclear: 'Ничто в этом запросе не говорит, что он делает.',
		Batch:
			'{hasN|true:{n|one:{n} вызов|few:{n} вызова|many:{n} вызовов|other:{n} вызова}|false:Несколько вызовов} в таком порядке:',
		DescribedCall:
			'По файлу описания это «{title}»{hasFn|true: ({fn})|false:}{hasTo|true:, вызов адреса {to}|false:}.',
		RunSucceeds:
			'{@who|signer:{state|count:Ваш кошелёк: {n|one:{n} изменение|few:{n} изменения|many:{n} изменений|other:{n} изменения}|list:Ваш кошелёк: {list}|power:Сама эта транзакция не перемещает активы; что она разрешает потом, указано в строке «После подписи».|other:Выполняется успешно; ваши балансы не меняются.}|observer:{state|count:Кошелёк отправителя: {n|one:{n} изменение|few:{n} изменения|many:{n} изменений|other:{n} изменения}|list:Кошелёк отправителя: {list}|power:Сама эта транзакция не перемещает активы; что она разрешает потом, указано в строке «После транзакции».|other:Выполняется успешно; балансы отправителя не меняются.}}',
		WhenExecuted:
			'{state|count:После выполнения: {n|one:{n} изменение|few:{n} изменения|many:{n} изменений|other:{n} изменения}|list:После выполнения: {list}|power:После выполнения сама эта транзакция не перемещает активы; что она разрешает потом, указано в строке {@who|signer:«После подписи»|observer:«После транзакции»}.|other:Что изменится в балансах после выполнения, не прочитано.}',
		Reverts:
			'{hasWhy|true:Завершается ошибкой: {why}|false:Завершается ошибкой: контракт отменяет выполнение (revert)}',
		OffChainSignature:
			'{hasSpender|true:Подпись не выполняется и не отправляется в сеть в момент подписания; адрес {spender} может использовать её позже (см. {@who|signer:«После подписи»|observer:«После транзакции»}).|false:Подпись не выполняется и не отправляется в сеть в момент подписания.}',
		Sentence: '{x^}.',
		NotSimulated:
			'{state|Pending:Идёт симуляция…|Inconclusive:Прогон прервался: {why}|other:Симуляции нет: {why}}',
		MaySpendAllAbove:
			'{@who|signer:Адрес {spender} может в любой момент списать{owned|true: (владелец: {owner})|false: с вашего аккаунта} весь баланс каждого токена из списка выше (их {above}){sig|true:: отзыв разрешения не отменяет эту подпись, пока её не использовали; она перестаёт действовать, только когда истечёт её срок действия или будет израсходован её nonce|false:, пока разрешение не будет отозвано}.|observer:Адрес {spender} может в любой момент списать{owned|true: (владелец: {owner})|false: с аккаунта отправителя} весь баланс каждого токена из списка выше (их {above}){sig|true:: отзыв разрешения не отменяет эту подпись, пока её не использовали; она перестаёт действовать, только когда истечёт её срок действия или будет израсходован её nonce|false:, пока разрешение не будет отозвано}.}',
		MaySpendAllMore:
			'{first} и другие — всего {total|one:{total} токен|few:{total} токена|many:{total} токенов|other:{total} токена}',
		MaySpendAllUntilRevoked:
			'{@who|signer:{sig|true:Адрес|false:Пока разрешение не отозвано, адрес} {spender} может в любой момент списать{owned|true: (владелец: {owner})|false: с вашего аккаунта} {at|true:весь баланс каждого из этих токенов|false:все токены}: {list}.{sig|true: Отзыв разрешения не отменяет эту подпись, пока её не использовали: она перестаёт действовать, только когда истечёт её срок действия или будет израсходован её nonce.|false:}|observer:{sig|true:Адрес|false:Пока разрешение не отозвано, адрес} {spender} может в любой момент списать{owned|true: (владелец: {owner})|false: с аккаунта отправителя} {at|true:весь баланс каждого из этих токенов|false:все токены}: {list}.{sig|true: Отзыв разрешения не отменяет эту подпись, пока её не использовали: она перестаёт действовать, только когда истечёт её срок действия или будет израсходован её nonce.|false:}}',
		MaySpendUpToAbove:
			'{@who|signer:Адрес {spender} может списать{owned|true: (владелец: {owner})|false: с вашего аккаунта} по каждому токену не больше разрешённого выше (токенов: {above}).|observer:Адрес {spender} может списать{owned|true: (владелец: {owner})|false: с аккаунта отправителя} по каждому токену не больше разрешённого выше (токенов: {above}).}',
		MayControl:
			'{@who|signer:{hasOwner|true:Когда {owner} передаст управление, {hasT|true:{t}|false:ваш аккаунт} может перейти под управление адреса {controller}{hasControl|true:: {control}|false:}.|false:{hasT|true:{t^}|false:Ваш аккаунт} с этого момента может перейти под управление адреса {controller}{hasControl|true:: {control}|false:}.}|observer:{hasOwner|true:Когда {owner} передаст управление, {hasT|true:{t}|false:аккаунт отправителя} может перейти под управление адреса {controller}{hasControl|true:: {control}|false:}.|false:{hasT|true:{t^}|false:Аккаунт отправителя} с этого момента может перейти под управление адреса {controller}{hasControl|true:: {control}|false:}.}}',
		MayActAsDelegate:
			'{@who|signer:{hasWhose|true:{whose^}: с этого момента адрес {controller} может действовать от имени этого аккаунта|false:С этого момента адрес {controller} может действовать от вашего имени}{hasWhere|true: в контракте {where}|false:}.|observer:{hasWhose|true:{whose^}: с этого момента адрес {controller} может действовать от имени этого аккаунта|false:С этого момента адрес {controller} может действовать от имени отправителя}{hasWhere|true: в контракте {where}|false:}.}',
		MayRunAsAccount:
			'{@who|signer:{called|true:Когда это выполнят, код по адресу {code} будет работать как {hasOwner|true:{owner}|false:ваш аккаунт}: он может делать всё, что может этот аккаунт, в том числе вывести всё, что на нём есть.|false:Код по адресу {code} может работать как {hasOwner|true:{owner}|false:ваш аккаунт}: он может делать всё, что может этот аккаунт, в том числе вывести всё, что на нём есть.}|observer:{called|true:Когда это выполнят, код по адресу {code} будет работать как {hasOwner|true:{owner}|false:аккаунт отправителя}: он может делать всё, что может этот аккаунт, в том числе вывести всё, что на нём есть.|false:Код по адресу {code} может работать как {hasOwner|true:{owner}|false:аккаунт отправителя}: он может делать всё, что может этот аккаунт, в том числе вывести всё, что на нём есть.}}',
		MayFill:
			'{hasUntil|true:До {until} этот ордер|false:Этот ордер} можно исполнить{hasVia|true: через {via}|false:}{hasGives|true:; при исполнении будет списано: {gives}|false:}.',
		MayUseSignature:
			'{@who|signer:{hasSigner|true:Подпись (подписант: {signer}) могут использовать позже.|false:Вашу подпись могут использовать позже.}|observer:{hasSigner|true:Подпись (подписант: {signer}) могут использовать позже.|false:Подпись отправителя могут использовать позже.}}',
		MayMoveEveryToken:
			'{@who|signer:{operator^} может перемещать все токены {collection}, которые держит {hasOwner|true:{owner}|false:ваш аккаунт}, включая полученные позже, пока одобрение не отозвано.|observer:{operator^} может перемещать все токены {collection}, которые держит {hasOwner|true:{owner}|false:аккаунт отправителя}, включая полученные позже, пока одобрение не отозвано.}',
		MayTransferWithSignature:
			'{by|payee:Только получатель, адрес {caller}, может отправить эту подпись в сеть и перевести|caller:Только адрес {caller} может отправить эту подпись в сеть и перевести|other:Любой, у кого есть эта подпись, может перевести} {hasWhat|true:{what}|false:токены}{hasOwner|true: (владелец: {owner})|false:} на адрес {to}{hasFrom|true:{never|true: начиная с {from}|false: с {from}}|false:}{never|true:|false: до {until}}, один раз{never|true: (срок действия не ограничен)|false:}.'
	},
	listNames: {
		'OFAC sanctions': 'OFAC (санкции)',
		'Safe deployments': 'Safe (развёрнутые контракты)',
		'Uniswap deployments': 'Uniswap (развёрнутые контракты)'
	}
} satisfies BriefTemplates;
