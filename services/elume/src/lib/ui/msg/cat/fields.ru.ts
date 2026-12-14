/**
 * Сообщения ядра (fields): русский шаблон каждого id. Входят в `RU` (`../ru.ts`), где
 * `satisfies Templates` требует, чтобы у каждого id был русский текст. Файл редактирует только
 * автор русской локали (docs/locales.md).
 *
 * Порядковый номер транзакции — «№ {nth}»: русское порядковое числительное согласуется в роде и
 * падеже, а слот даёт только число.
 */
import type { MsgKey, Template } from '../types.ts';

export const RU_FIELDS = {
	StatePosFirst:
		'непосредственно перед первой транзакцией (индекс 0) в блоке {block}: состояние после блока {parent} ({hash})',
	StatePosApplied:
		'непосредственно перед транзакцией № {nth} (индекс {index}) в блоке {block}: состояние после блока {parent} ({hash}) с учётом {index} {index|one:предыдущей транзакции|few:предыдущих транзакций|many:предыдущих транзакций|other:предыдущей транзакции} этого блока',
	StatePosNotApplied:
		'состояние после блока {parent} ({hash}) без учёта {index} {index|one:предыдущей транзакции|few:предыдущих транзакций|many:предыдущих транзакций|other:предыдущей транзакции} блока {block} (транзакция № {nth}, индекс {index})',
	StatePosRunIn: 'состояние после блока {parent} ({hash}), прогон в блоке {block}',
	StatePosAfter: 'состояние после блока {parent} ({hash})',
	AbiNamesReproduced:
		'Названия функции и параметров взяты не из файла описания Clear Signing, а из ABI исходного кода: код получен от источника {channel}, скомпилирован здесь и совпал с кодом в сети.',
	AbiNamesReproducedVia:
		'Названия функции и параметров взяты не из файла описания Clear Signing, а из ABI контракта реализации {implementation}: его исходный код получен от источника {channel}, скомпилирован здесь и совпал с кодом в сети.',
	AbiNamesChannel:
		'Названия функции и параметров взяты не из файла описания Clear Signing, а из ABI, который отдаёт источник {channel}; этот ABI принят на слово источника: код здесь не компилировался.',
	AbiNamesChannelVia:
		'Названия функции и параметров взяты не из файла описания Clear Signing, а из ABI контракта реализации {implementation}, который отдаёт источник {channel}; этот ABI принят на слово источника: код здесь не компилировался.',
	AbiTypesFromDatabase:
		'Типы параметров функции взяты из базы сигнатур (4byte) по совпадению селектора: названий параметров нет, а у другой функции селектор может быть тем же.',
	AbiFromListedCode:
		'Сигнатура функции взята из списка контрактов Elume; код по этому адресу совпадает с кодом, записанным в списке для этого контракта.',
	AbiNotDecodedBecause: 'Вызов не декодирован: {why}.',
	NotDecodedCheckRunning: 'проверка контракта ещё идёт',
	NotDecodedNoChain: 'не указана сеть, в которой искать контракт',
	NotCheckedNoChain: 'не указана сеть, в которой искать',
	SourcesNotCheckedBecause: 'исходный код не проверен: {why}',
	NotCheckedNoCode: 'по адресу нет кода',
	NotCheckedUnreadable: 'код не удалось прочитать',
	NotCheckedDelegated:
		'аккаунт делегирован адресу {delegate} (его код — указатель делегирования 0xef0100…): исходный код делегата — на его собственной карточке',
	NoDescriptorNoCode:
		'на прочитанном блоке по адресу нет кода: там не выполняется ни одна функция, поэтому ни один файл описания не разбирает этот вызов',
	NoDescriptorNoneRegistered: 'для этого контракта не зарегистрирован файл описания',
	ReportScope:
		'Это классификация, а не проверка безопасности. Она показывает, какую подпись запрашивают, что буквально содержит запрос, откуда взяты исходный код и ABI вызываемого кода, какие аргументы у вызова по этому ABI, как описывает запрос файл описания ERC-7730, если он есть в реестре, и что меняет выполнение запроса на текущем состоянии, если его удаётся симулировать. Симуляция показывает состояние на одном блоке, а не то, с каким состоянием сети запрос встретится на самом деле, поэтому пустой список рисков не значит, что запрос безопасен.',
	ListLicenceNoneStated: 'в файле списка не указана',
	ListLicenceNotStated: 'не указана',
	ListNoteFileNoLicence: 'в файле списка лицензия не указана',
	ListNoteRepoNoLicence: 'в репозитории лицензия не указана',
	ListNoteOfacNightly: 'формируется каждую ночь из списка Министерства финансов США',
	ListNoteFrozenSince: 'файл адресов больше не обновляется (последнее обновление: {month})',
	ListNoteUserAdded: 'добавлен в ваших настройках',
	ListNoneEnabled: 'ни один список не включён',
	ListsNoneOfLoaded: 'нет ни в одном из загруженных списков; не проверено: {missing}',
	ListCouldNotLoad: 'не удалось загрузить список {title} ({why})',
	BasisTheChannel: 'источник',
	BasisCanonicalAddress:
		'адрес контракта проверки подписи из домена в запросе совпадает с каноническим адресом контракта {name} (по списку Elume; что контракт по этому адресу в этой сети действительно {name}, здесь не проверяется)',
	BasisSafeTargetCode:
		'код цели прочитан в сети, хеширован здесь и найден среди опубликованных развёртываний Safe (safe-deployments, каждое сверено с основной сетью); тип операции вызова прочитан из подписанного сообщения',
	BasisPrecompileTable:
		'таблица правил сетей в Elume (simulate/chains.rs): предкомпилированные контракты последнего форка сети по этой таблице — контракты Ethereum из спецификаций исполнения в том виде, в каком их содержит этот форк (0x01–0x0a, BLS12-381 из EIP-2537 0x0b–0x11, P256VERIFY 0x100), с собственными изменениями сети; для сети, которой нет в таблице, — только исходные девять',
	GapSourcifyFailed: 'Sourcify: {why}',
	GapBlockscoutFailed: 'Blockscout: {why}',
	CoversAuthorization:
		'авторизация делегирования адресу {delegate} в сети с ID {chain}, nonce {nonce}',
	CoversUserOperation: 'пользовательская операция для EntryPoint {entry_point} в сети с ID {chain}',
	DigestGapNoCalldata:
		'у вызова нет данных (это простой перевод монеты): ERC-8213 определяет Calldata Digest только для непустых данных вызова',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'максимальное значение uint{bits}',
	ArgBytes: '{n|one:{n} байт|few:{n} байта|many:{n} байт|other:{n} байта}',
	ArgBytesMaybeCall:
		'{n|one:{n} байт|few:{n} байта|many:{n} байт|other:{n} байта}; в начале стоит {selector}, а это может быть селектор функции: возможно, это вызов, здесь он не декодирован',
	ArgBytesReadBelow: '{n|one:{n} байт|few:{n} байта|many:{n} байт|other:{n} байта}; разбор ниже',
	SchemaRouterPlan: 'План Universal Router: команды выполняются по порядку',
	ItemParts: '{parts}',
	ItemCallTo: 'вызов CALL: {target}',
	ItemDelegatecallTo: 'вызов DELEGATECALL: {target}',
	ItemStaticcallTo: 'вызов STATICCALL: {target}',
	ItemTheContractItself: 'сам этот контракт',
	ItemValueWei: 'сумма: {wei} wei',
	ItemNoCalldata: 'данных вызова нет: это простой перевод',
	ItemCalldataTooShort:
		'{n|one:{n} байт|few:{n} байта|many:{n} байт|other:{n} байта} данных вызова: слишком мало, чтобы указать функцию',
	ItemCallsSeeSection:
		'вызывает функцию с селектором {selector}; см. раздел «{section} › вызов {n}»',
	ItemMayFail: 'может завершиться ошибкой, не откатывая остальные вызовы',
	ItemInputDecoded: 'входные данные декодированы по схеме этой команды',
	ItemSubPlan:
		'вложенный план из {n|one:{n} команды|few:{n} команд|many:{n} команд|other:{n} команды} с номерами вида {number}.n',
	ItemV4Actions: 'действия V4: {actions}',
	ItemPositionManagerCall:
		'данные вызова, которые роутер передаёт своему менеджеру позиций, функция {selector}',
	ItemPositionManagerData: 'данные вызова, которые роутер передаёт своему менеджеру позиций',
	ItemNotInterpreted: 'не интерпретируется',
	ItemDoesNotDecode: 'входные данные не декодируются',
	RowWarnAddressName: 'Не удалось определить название адреса',
	RowWarnToken: 'Не удалось определить токен',
	RowWarnChain: 'Не удалось получить сведения о сети',
	RowWarnTimestamp: 'Не удалось разобрать значение метки времени',
	RowWarnNftCollection: 'Не удалось определить название коллекции NFT',
	RowWarnBlockTimestamp: 'Не удалось определить метку времени блока',
	UntilAllowanceSpentOrRevoked: 'пока разрешение не будет израсходовано или отозвано',
	UntilRevoked: 'до отзыва',
	UntilSpentOrRevoked: 'до израсходования или отзыва',
	UntilAllowanceDoesNotExpire: 'у самого разрешения срока действия нет',
	UntilAnyTime: 'в любой момент',
	UntilNowAndLater: 'сейчас и в будущем',
	UntilRevokedBy:
		'{whose|AccountYours:пока вы его не отзовёте|AccountTheSenders:пока отправитель его не отзовёт|other:пока Safe его не отзовёт}',
	ExplorerNotKnown: 'Elume не знает обозревателя блоков для этой сети',
	NotStated: 'не указан',
	ChainSkippedFormat: 'этот формат Elume не интерпретирует, или его хеш не удалось вычислить',
	ChainSkippedNoSigner: 'в запросе не указан подписант, а эти чтения касаются именно его состояния',
	ChainSkippedNoChain: 'в запросе не указана сеть: введите ID сети выше и проверьте снова',
	CreateByTheTransaction: 'CREATE самой транзакцией, отправитель — {creator}',
	CreateBy: 'CREATE, создатель — {creator}',
	Create2By: 'CREATE2, создатель — {creator}, соль — {salt}',
	CreationHow:
		'{scheme}; код инициализации: {n|one:{n} байт|few:{n} байта|many:{n} байт|other:{n} байта}, keccak {hash}',
	CreationHowSends:
		'{scheme}; код инициализации: {n|one:{n} байт|few:{n} байта|many:{n} байт|other:{n} байта}, keccak {hash}; отправляется {wei} wei',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;
