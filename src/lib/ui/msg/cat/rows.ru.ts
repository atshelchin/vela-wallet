/**
 * Сообщения ядра (rows): русский шаблон каждого id. Входят в `RU` (`../ru.ts`), где
 * `satisfies Templates` требует, чтобы у каждого id был русский текст. Файл редактирует только
 * автор русской локали (docs/locales.md).
 *
 * Время из подписи (`until`, `deadline`, `from`, `to` у аукциона) приходит вложенной фразой и может
 * быть «никогда (…)», поэтому оно стоит после «срок:», а не после «до».
 */
import type { MsgKey, Template } from '../types.ts';

export const RU_ROWS = {
	ElumeTokenList: 'список токенов Elume ({issuer})',
	TemplateUnlimitedInEffect: 'фактически без ограничения суммы ({amount})',
	TemplateUsesOwn: 'суммы указаны по данным самого токена',
	TemplateUsesListed:
		'суммы указаны по данным списка (собственное число знаков после запятой у токена неизвестно)',
	TemplateSymbolDiffers:
		'{per^} указывает символ токена {listed}; сам токен на symbol() отвечает {own}. Приведены оба значения; {uses}.',
	TemplateDecimalsDiffers:
		'{per^} указывает число знаков после запятой {listed}; сам токен на decimals() отвечает {own}. Приведены оба значения; {uses}.',
	UnixTimeRaw: 'время Unix {n}',
	TemplateSend: 'перевести {amount} на адрес {to}',
	TemplateSendFrom: 'перевести {amount} с адреса {from} на адрес {to}',
	TemplateAllow: 'разрешить адресу {spender} тратить {amount}',
	TemplateRaise: 'увеличить разрешение адреса {spender} на {amount}',
	TemplateLower: 'уменьшить разрешение адреса {spender} на {amount}',
	TemplatePermit:
		'передать permit, подписанный адресом {owner}: адресу {spender} разрешается тратить {amount} с адреса {owner}; {deadline|TimeNeverLargest:передать его можно в любой момент (срок действия: {deadline})|other:крайний срок передачи (включительно): {deadline}}',
	TemplateSentence: '{per^}: {action}',
	TokenTemplateSays:
		'{sentence}. Токен назван по списку, функция — по стандарту ERC-20. Что на самом деле делает вызов, решает код токена.',
	TokenTemplateSaysDiffers:
		'{sentence}. Токен назван по списку, функция — по стандарту ERC-20. Что на самом деле делает вызов, решает код токена. {disagreements}',
	CreatorDiffersCalled:
		'По данным Sourcify, контракт развернул адрес {deployer} (отправитель транзакции создания); по данным Blockscout, создатель — адрес {creator} (он создал контракт, когда его вызвала транзакция)',
	CreatorDiffersInside:
		'По данным Sourcify, контракт развернул адрес {deployer} (отправитель транзакции создания); по данным Blockscout, создатель — адрес {creator} (он создал контракт внутри транзакции)',
	ProfileOfDeployer: 'адрес {address}, развернувший контракт: {says}',
	DecodedWithRouterSignature:
		'декодировано по сигнатуре {signature}, опубликованной Uniswap: код здесь — код Universal Router {version}, записанный в Elume для этого адреса',
	NoCandidateSignatureFits:
		'Ни одна сигнатура из базы для этого селектора не подходит к этим байтам, поэтому аргументы показать нельзя.',
	SeveralSignaturesFit:
		'Эти данные вызова декодирует каждая из сигнатур {signatures}, и каждая по-своему. Какую из них использует контракт, неизвестно; показана первая.',
	DecodedWithDatabaseSignature:
		'Декодировано по сигнатуре из 4byte.sourcify.dev, в которой нет названий параметров. Тот же 4-байтовый селектор может принадлежать другим сигнатурам, которые читают те же байты иначе.',
	BytesAfterArguments:
		'После аргументов есть ещё данные ({n} {n|one:байт|few:байта|many:байт|other:байта}): на декодированные аргументы они не влияют, но вызываемый контракт может их прочитать (так интерфейсы часто дописывают реферальную метку или отправителя по ERC-2771)',
	RouterCommandsV2:
		'Прочитано по таблице команд Uniswap, потому что в верифицированном исходном коде контракт называется UniversalRouter; его ABI соответствует роутеру v2 или новее. Обрабатывает ли его код команды так же, как код Uniswap, здесь не проверяется.',
	RouterCommandsUnknownVersion:
		'Прочитано по таблице команд Uniswap, потому что в верифицированном исходном коде контракт называется UniversalRouter; версия роутера не установлена, поэтому прочитаны только команды, общие для всех версий. Обрабатывает ли его код команды так же, как код Uniswap, здесь не проверяется.',
	ForwardingRestsOnSignature:
		'{schema^}. Это верно, только если контракт делает то, что заявлено его сигнатурой: что выполняется на самом деле, решает его код.',
	ForwardedDelegatecall:
		'Вызов № {n} делает DELEGATECALL к адресу {target}: код этого адреса выполняется с хранилищем и средствами этого контракта и поэтому может сделать всё, что может сам контракт.',
	ForwardedDelegatecallItself:
		'Вызов № {n} делает DELEGATECALL к самому контракту: этот код выполняется с хранилищем и средствами этого контракта, поэтому может сделать всё, что может сам контракт.',
	V4ActionsByNameOnly: '{number}. {name}: параметры действий здесь не декодируются.',
	RouterCommandByte: 'команда {byte}',
	SchemaMulticall: 'multicall: каждый элемент — вызов самого контракта',
	SchemaMulticallDeadline: 'multicall со сроком: каждый элемент — вызов самого контракта',
	SchemaMulticallBlockHash:
		'multicall с проверкой хеша блока: каждый элемент — вызов самого контракта',
	SchemaAggregate: 'Multicall aggregate: каждый элемент — вызов своей цели',
	SchemaTryAggregate: 'Multicall tryAggregate: каждый элемент — вызов своей цели',
	SchemaAggregate3: 'Multicall3 aggregate3: каждый элемент — вызов своей цели',
	SchemaAggregate3Value:
		'Multicall3 aggregate3Value: каждый элемент — вызов своей цели с переводом нативной монеты',
	SchemaExecute: 'execute смарт-аккаунта: один вызов цели с переводом нативной монеты',
	SchemaExecuteBatch: 'executeBatch смарт-аккаунта: по одному вызову на каждую цель',
	SchemaExecuteBatchValue:
		'executeBatch смарт-аккаунта: по одному вызову на каждую цель, с переводом нативной монеты',
	SchemaExecuteBatchItems:
		'executeBatch смарт-аккаунта: по одному вызову на каждый элемент, с переводом нативной монеты',
	SchemaErc7579: 'execute по ERC-7579 / ERC-7821: вызовы согласно режиму исполнения',
	SchemaSafeModule: 'исполнение через модуль Safe: один вызов от имени Safe по полномочиям модуля',
	SchemaMultiSend: 'Safe MultiSend: упакованные вызовы, которые выполняются один за другим',
	SchemaSafeExec:
		'Safe execTransaction: один вызов от имени Safe после проверки подписей его владельцев',
	RequestText: '{text}',
	MessageMentions:
		'В тексте упомянуты: {what}. Подпись сообщения сама по себе ничего не переводит; как её использует проверяющая сторона, из запроса неизвестно.',
	MentionsAddress: 'адрес',
	MentionsAmount: 'сумма',
	MentionsWording: 'слова о переводе или разрешении',
	SiweFieldsRead:
		'Сообщение в формате входа через кошелёк; его поля прочитаны и показаны ниже в порядке, который задаёт EIP-4361. Указанный в нём домен не сверялся с сайтом, который просит подпись (этот сайт видит только кошелёк).',
	SiweFieldsNotRead:
		'Первая строка в формате входа через кошелёк, но следующие строки идут не в том порядке, который задаёт EIP-4361 (аккаунт во 2-й строке, пустая 3-я строка, затем «URI: » в 4-й строке или, после однострочного заявления и пустой строки, в 6-й), поэтому поля не прочитаны. Указанный в сообщении домен не сверялся с сайтом, который просит подпись.',
	SiweDomainIsClaim:
		'В сообщении сказано, что подпись запрашивает домен {domain}. Кошелёк сверяет это с сайтом, который действительно её просит (EIP-4361); Elume этот сайт не видит, поэтому домен — лишь то, что написано в сообщении.',
	AppDataNoDocumentZero: 'нет: ни один документ не даёт хеш, равный нулю',
	AppDataZeroIsEmpty:
		'Читать нечего: по собственному соглашению сервисы CoW считают нулевой appData пустым документом (из подписи ордера это не следует).',
	AppDataNotAtApi:
		'В API CoW этого документа нет. Обычно данные приложения (app data) попадают в API вместе с ордером, уже после подписи; они есть у страницы, которая просит подпись. Их можно вставить выше (поле app data): они будут использованы, если их хеш совпадёт с подписанным appData.',
	AppDataNoneAvailable:
		'Нет документа, хеш которого совпадает с подписанным appData. Его можно вставить выше (поле app data): он будет использован, если хеш совпадёт.',
	AppDataHooksUndetermined:
		'{why} Пока не прочитан документ с хешем подписанного appData, хуки (вызовы до и после расчёта) и партнёрская комиссия не определены — это не значит, что их нет.',
	AmountLargest: 'без ограничения суммы (максимальное значение uint{bits})',
	AmountUnlimitedInEffect:
		'{n}: фактически без ограничения суммы (2^128 минимальных единиц или больше)',
	AmountRawUnread:
		'{n} (в минимальных единицах; число знаков после запятой у токена здесь не прочитано)',
	AmountInTokenUnits:
		'{amount} ({raw} в минимальных единицах; знаков после запятой: {decimals}, по ответу контракта токена)',
	TokenPerList:
		'{symbol}, знаков после запятой: {decimals} — по списку токенов Elume ({issuer}), пока сам токен не прочитан',
	TokenSymbolDiffersFromList:
		'Контракт {address} отвечает, что его символ — {own}; в списке токенов Elume ({issuer}) для этого адреса в этой сети указан символ {symbol}.',
	AcceptsLessThanReturned:
		'Параметр {name} в вызове допускает получение всего лишь {least}, если он задан в единицах получаемого токена; этот прогон вернул {returned}.',
	GrantNotNamed: 'не указан',
	GrantFromTheStart: 'с самого начала (validAfter 0)',
	GrantBytes: '{n} {n|one:байт|few:байта|many:байт|other:байта}',
	GrantTheSigner: 'подписант',
	GrantYes: 'да',
	GrantNoRevoked: 'нет: авторизация отзывается',
	GrantTrue: 'true',
	GrantFalse: 'false',
	GrantExpiryZero: 'никогда: срок 0 означает, что подпись бессрочна',
	GrantExpirationZero: 'в конце блока, в котором задано разрешение (expiration 0)',
	GrantAddressTheSigner: '{address} (подписант)',
	GrantUniswapXReactor: '{address} ({reactor} от UniswapX)',
	GrantOfToken: '{amount} в токене {token}',
	GrantGivesAtFirstDecay:
		'{n}, затем меняется по кривой снижения и вместе с базовой комиссией, но не выше максимума',
	GrantGivesAtFirstRising: '{n}, по ходу аукциона растёт до максимума',
	GrantOutput: 'не менее {amount} в токене {token} на адрес {to}',
	GrantOutputStarting: 'не менее {amount} в токене {token} на адрес {to} (в начале — {start})',
	GrantAuction: 'начало: {from}, конец: {to}',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:только адрес {filler}; окончание эксклюзивности: {until}|other:только адрес {filler}; срок: {until}}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler}; окончание эксклюзивности: {until}; другие могут исполнить ордер, только увеличив каждую выплату (надбавка в базисных пунктах: {bps})|other:{filler}, до {until}; до этого другие могут исполнить ордер, только увеличив каждую выплату (надбавка в базисных пунктах: {bps})}',
	GrantCosigner:
		'{cosigner}: при исполнении ордера он задаёт, когда идёт аукцион и кто может исполнить ордер первым, и может улучшить суммы; ничего из этого здесь не подписывается',
	GrantGasAdjustment:
		'суммы меняются вместе с базовой комиссией, начиная с {wei} wei, в пределах указанных выше границ',
	GrantValidationContract:
		'{address}: к нему обращаются перед каждым исполнением; он может отклонить исполнение, но не может переводить токены',
	GrantSignedTransfer: 'до {amount} в токене {token}',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector: '{n} {n|one:байт|few:байта|many:байт|other:байта}, селектор функции {selector}',
	SafeDataShort: '{n} {n|one:байт|few:байта|many:байт|other:байта} (короче селектора)',
	SafeOperationInvalid: '{n}: недопустимая операция (0 — CALL, 1 — DELEGATECALL)',
	WhoeverExecutesIt: 'тот, кто её исполнит',
	RefundAtLeastEth:
		'не менее baseGas × цена газа = {wei} wei (если исполнитель платит такую цену газа; она ограничена его ценой) плюс газ, израсходованный на выполнение, × цена газа, в ETH',
	RefundAtLeastToken:
		'не менее baseGas × цена газа = {n} минимальных единиц токена {token} плюс газ, израсходованный на выполнение, × цена газа (не ограничено ценой газа исполнителя)',
	SafeRefundPaidTo: 'выплачивается из средств Safe, получатель — {receiver}: {refund}',
	SafePaysRefund:
		'При исполнении из средств Safe выплачивается {refund}, получатель — {receiver}; выплата происходит, даже если вызов завершится ошибкой.',
	SafePaysRefundNamed:
		'При исполнении из средств Safe выплачивается {refund}, получатель — {receiver}; выплата происходит, даже если вызов завершится ошибкой. Получатель указан в самой транзакции, поэтому средства уйдут ему, кто бы её ни исполнил.',
	PaymentsToOthers:
		'{n} {n|one:встречную выплату|few:встречные выплаты|many:встречных выплат|other:встречной выплаты} получает не автор ордера, а адрес {to} (так выглядят комиссии и роялти, но так же выглядит и перенаправление средств).',
	RecipientOfItems: '{address} ({n} {n|one:выплата|few:выплаты|many:выплат|other:выплаты})',
	AllowanceEmptyReturn: 'не определено: токен {token} не вернул значение разрешения (пустой ответ)',
	BatchChangesSafe:
		'{n|=1:Вызов в пакете обращается к собственной функции Safe {names}: он меняет|one:Вызовы в пакете обращаются к собственным функциям Safe ({names}): они меняют|few:Вызовы в пакете обращаются к собственным функциям Safe ({names}): они меняют|many:Вызовы в пакете обращаются к собственным функциям Safe ({names}): они меняют|other:Вызовы в пакете обращаются к собственным функциям Safe ({names}): они меняют}, кто управляет кошельком Safe или кто может действовать от его имени.',
	BatchCall: '{op} на адрес {to}',
	BatchCallWithValue: '{op} на адрес {to}, {amount} ({wei} wei)',
	BatchCallNoData: '{call}, без данных',
	BatchCallData:
		'{call}, {n} {n|one:байт|few:байта|many:байт|other:байта} данных (селектор {selector})',
	BatchCallDelegate:
		'{call}, {n} {n|one:байт|few:байта|many:байт|other:байта} данных (селектор {selector}): код адреса {to} выполняется от имени самого Safe (DELEGATECALL) и полностью контролирует его хранилище и активы; значение этого селектора в ABI токена здесь неприменимо',
	BatchCallDataSays:
		'{call}, {n} {n|one:байт|few:байта|many:байт|other:байта} данных (селектор {selector}): {effects}',
	SeaportFullOpen: 'только полное исполнение, исполнить может кто угодно',
	SeaportPartialOpen: 'частичное исполнение, исполнить может кто угодно',
	SeaportFullRestrictedOfferer:
		'только полное исполнение, с ограничением: исполняет автор ордера или кто-то с одобрения зоны (зона может одобрить кого угодно)',
	SeaportPartialRestrictedOfferer:
		'частичное исполнение, с ограничением: исполняет автор ордера или кто-то с одобрения зоны (зона может одобрить кого угодно)',
	SeaportFullRestrictedZone:
		'только полное исполнение, с ограничением: исполняет сама зона или кто-то с её одобрения, включая автора ордера (зона может одобрить кого угодно)',
	SeaportPartialRestrictedZone:
		'частичное исполнение, с ограничением: исполняет сама зона или кто-то с её одобрения, включая автора ордера (зона может одобрить кого угодно)',
	SeaportContractOrder: 'контрактный ордер',
	SeaportUnknownOrderType: 'неизвестно',
	SeaportNoConduit: 'нет: Seaport переводит активы сам',
	SeaportThroughConduit: '{key}: активы идут через этот conduit',
	SeaportItemNative: 'нативная монета (ETH в сети Ethereum)',
	SeaportItemCriteria: '{standard}, любой id, подходящий под корень критериев',
	SeaportItemUnknown: 'неизвестный тип актива',
	SeaportWei: '{n} wei ({eth})',
	SeaportAmountMoving: '{start} в начале, к концу меняется до {end}',
	SeaportItem: '{kind}, токен {token}, количество {amount}',
	SeaportItemId: '{kind}, токен {token}, id или критерий {id}, количество {amount}',
	SeaportItemTo: '{kind}, токен {token}, количество {amount}, получатель {to}',
	SeaportItemIdTo:
		'{kind}, токен {token}, id или критерий {id}, количество {amount}, получатель {to}',
	CowSell: 'продажа',
	CowBuy: 'покупка',
	GrantQuoted: '{text}',
	CowProceedsOwner: 'автор ордера (receiver 0)',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{amount} в токене {asset}',
	OneInchProceedsMaker: 'автор ордера (receiver 0)',
	OneInchNeverExpires: 'никогда (expiration 0)',
	OneInchAnyoneFills: 'кто угодно',
	OneInchOnlySuffix: 'только адрес, который оканчивается на {suffix}',
	GrantList: '{items}',
	OneInchNoPartialFills: 'без частичного исполнения',
	OneInchMultipleFills: 'можно исполнять несколько раз',
	OneInchPreInteraction: 'вызов перед исполнением (pre-interaction)',
	OneInchPostInteraction: 'вызов после исполнения (post-interaction)',
	OneInchEpochManager: 'проверка через epoch manager',
	OneInchHasExtension: 'есть расширение',
	OneInchUsesPermit2: 'использует Permit2',
	OneInchUnwrapsWeth: 'разворачивает WETH в ETH',
	DisplayRows: '{rows}',
	DisplayRow: '{label} {value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label} {value}',
	EthStaysInAccount:
		'остаётся на аккаунте: 1 ETH, отправленный на него с другого адреса, после вызова всё ещё там (проверено пробным вызовом)',
	EthRefusedByAccount:
		'отклоняется: простой перевод 1 ETH на аккаунт не проходит, когда аккаунт выполняет код делегата (проверено пробным вызовом)',
	EthForwardedGone:
		'Когда аккаунт выполняет код адреса {delegate}, 1 ETH, который другой адрес отправляет на аккаунт, на нём не задерживается: он уходит с аккаунта. Так работает код, который сразу выводит все поступления с аккаунта: всё, что приходит на аккаунт, достаётся тому, кто управляет адресом назначения (проверено пробным вызовом).',
	EthForwardedTo:
		'Когда аккаунт выполняет код адреса {delegate}, 1 ETH, который другой адрес отправляет на аккаунт, на нём не задерживается: он уходит на адрес {to}. Так работает код, который сразу выводит все поступления с аккаунта: всё, что приходит на аккаунт, достаётся тому, кто управляет адресом назначения (проверено пробным вызовом).',
	AddressGainedWei: '{address} (+{wei} wei)',
	AnotherAddress: 'другой адрес',
	TokensLeaveAccount:
		'Если на аккаунте есть немного USDC, USDT и WETH (допущение), то, когда аккаунт выполняет код адреса {delegate}, токены {symbols} уходят с него при вызовах (вызывающие: {callers}): то, что на нём лежит, можно забрать без ключа аккаунта (проверено пробным вызовом).',
	ControllerNamedByCode:
		'Адрес {controller}, указанный в коде адреса {delegate}, без подписи аккаунта заставил его отправить ETH через функцию {through}: когда аккаунт выполняет код адреса {delegate}, всем, что на нём есть, распоряжается тот, кто управляет адресом {controller} (проверено пробным вызовом).',
	ControllerIsOwner:
		'Адрес {controller}, который аккаунт называет своим владельцем, без подписи аккаунта заставил его отправить ETH через функцию {through}: когда аккаунт выполняет код адреса {delegate}, всем, что на нём есть, распоряжается тот, кто управляет адресом {controller} (проверено пробным вызовом).',
	OrdersRefused:
		'отклоняет: посторонний адрес не смог заставить аккаунт отправить ему 1 wei (проверенные функции: {tried}; проверено пробным вызовом; другие функции и вызывающие не проверялись)',
	OrdersRefusedNamed:
		'отклоняет: ни посторонний адрес, ни адреса, указанные в коде делегата аккаунта (адресов: {n}), не смогли заставить аккаунт отправить им 1 wei (проверенные функции: {tried}; проверено пробным вызовом; другие функции и вызывающие не проверялись)',
	AnyoneMakesSend:
		'Посторонний адрес без ключа и без подписи аккаунта заставил аккаунт отправить ETH через функцию {through}: после делегирования адресу {delegate} активы аккаунта может забрать кто угодно (проверено пробным вызовом).'
} satisfies Partial<Record<MsgKey, Template>>;
