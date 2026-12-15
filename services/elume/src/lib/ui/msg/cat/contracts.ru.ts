/**
 * Сообщения ядра (contracts): русский шаблон каждого id. Входят в `RU` (`../ru.ts`), где
 * `satisfies Templates` требует, чтобы у каждого id был русский текст. Файл редактирует только
 * автор русской локали (docs/locales.md).
 *
 * Названия RPC (`RpcName*`) — мужского рода в именительном падеже («ваш RPC», «RPC-сервис Elume»,
 * «публичный RPC»): шаблоны ставят их подлежащим («так ответил {rpc}») или перед двоеточием.
 */
import type { MsgKey, Template } from '../types.ts';

export const RU_CONTRACTS = {
	ValueNone: 'нет',
	ValueUnknown: 'неизвестно',
	ItemList: '{items}',
	RpcNameUser: 'ваш RPC ({host})',
	RpcNamePrivate: 'RPC-сервис Elume',
	RpcNamePublic: 'публичный RPC ({host})',
	RpcAttemptError: '{rpc}: ошибка {code}: {message}',
	RpcAttemptFailed: '{rpc}: {reason}',
	RpcNoneKnownForChain: 'для сети с ID {chain} не известен ни один RPC: добавьте свой',
	LatestBlockReadDropped: 'чтение последнего блока прервано',
	NoRpcAnswered: 'ни один RPC не ответил',
	RpcAnswerUnreadable: '{error}',
	PinTxNotInBlock: 'транзакция не входит ни в один блок',
	PinTxInGenesis: 'транзакция находится в генезис-блоке',
	PinNoBlock: 'узел не вернул блок',
	RpcSaid: '{rpc}: {what}',
	GetCodeNotString: 'eth_getCode вернул не строку',
	RpcAttempts: '{attempts}',
	HttpStatus: 'HTTP {status}',
	TransportSaid: '{reason}',
	BytecodeRead:
		'{bytes} {bytes|one:байт|few:байта|many:байт|other:байта} — так ответил {rpc} (не доказано)',
	BytecodeNone: 'нет — так ответил {rpc} (не доказано)',
	DelegationRunsCodeOf:
		'аккаунт выполняет код адреса {delegate}: {bytes} {bytes|one:байт|few:байта|many:байт|other:байта} — так ответил {rpc} (не доказано)',
	CheckedThroughDelegate:
		'Исходный код и ABI ниже — это код и ABI адреса, которому делегирован аккаунт. Аккаунт может позже сменить делегирование; здесь описано, как обстоит дело сейчас.',
	CodeNotReadByAnyRpc:
		'Ни один RPC не вернул код ({attempts}), поэтому сравнивать было не с чем. Чтобы проверить код, добавьте RPC для этой сети.',
	LocalCompileExact:
		'solc {version} в браузере воспроизвёл код из сети: точное совпадение, включая метаданные',
	LocalCompilePartial:
		'solc {version} в браузере воспроизвёл код из сети: совпадение везде, кроме метаданных',
	FilledLibraryAddresses: 'адреса библиотек: {addresses}',
	FilledImmutables:
		'{n} {n|one:неизменяемое значение|few:неизменяемых значения|many:неизменяемых значений|other:неизменяемого значения} (immutable)',
	FilledMetadataSections:
		'{n} {n|one:раздел|few:раздела|many:разделов|other:раздела} метаданных: {n|=1:его|one:их|few:их|many:их|other:их} нашла вторая компиляция (код встраивает другие контракты)',
	PartialMatchSourcesMayDiffer:
		'Байт-код совпадает, но исходный код может отличаться от того, из которого собран развёрнутый контракт, в том, что на байт-код не влияет: комментарии, имена, раскладка по файлам.',
	SourcesDoNotReproduce:
		'По словам источника {channel}, этот исходный код верифицирован, но solc {version} в браузере скомпилировал из него другой код ({reason}). Его ABI — лишь заявление.',
	SourcesDoNotReproduceNoChannel:
		'По словам источника, этот исходный код верифицирован, но solc {version} в браузере скомпилировал из него другой код ({reason}). Его ABI — лишь заявление.',
	SourcesNotCompiled:
		'Исходный код не удалось скомпилировать здесь: {reason}. ABI от источника {channel} — лишь заявление.',
	SourcesNotCompiledNoChannel:
		'Исходный код не удалось скомпилировать здесь: {reason}. ABI от источника — лишь заявление.',
	NotCompiledTakenOnWord:
		'{reason}: верификация ({claim}) и ABI от источника {channel} приняты на слово источника, здесь они не воспроизведены.',
	AbiFromLocalCompile:
		'из локальной компиляции ({n} {n|one:функция|few:функции|many:функций|other:функции})',
	AbiAsChannelServes:
		'в том виде, в каком его отдаёт источник {channel}, без воспроизведения ({n} {n|one:функция|few:функции|many:функций|other:функции})',
	AbiAsTheChannelServes:
		'в том виде, в каком его отдаёт источник, без воспроизведения ({n} {n|one:функция|few:функции|many:функций|other:функции})',
	CompileUnavailable: 'solc не удалось запустить в браузере: {reason}',
	CompileSecondFailed:
		'вторая компиляция, которая находит встроенные метаданные, не удалась: {reason}',
	CompileNoSources: 'во входных данных standard JSON нет исходного кода',
	CompileInputNotObject: 'входные данные standard JSON — не объект',
	CompileSettingsNotObject: 'настройки standard JSON — не объект',
	CompileOutputNotJson: 'вывод компилятора — не JSON',
	CompileOutputNotObject: 'вывод компилятора — не объект',
	CompileReportedErrors: 'компилятор сообщил об ошибках: {errors}',
	CompileOutputNoContracts: 'в выводе компилятора нет контрактов',
	CompileOutputNoContract: 'в выводе компилятора нет контракта {name}',
	CompileNoDeployedBytecode: 'в выводе нет развёрнутого байт-кода контракта {name}',
	CompileNoBytecodeObject: 'у контракта {name} нет объекта байт-кода',
	CompileReferenceListUnreadable: 'список ссылок не читается',
	CompileSourcesNotInput: 'исходный код от источника не складывается во входные данные компилятора',
	CompileEditedOtherMetadata: 'у изменённой компиляции другие разделы метаданных',
	MismatchLength:
		'перекомпилированный код — {compiled} {compiled|one:байт|few:байта|many:байт|other:байта}, код в сети — {on_chain} {on_chain|one:байт|few:байта|many:байт|other:байта}',
	MismatchBytes: 'перекомпилированный код отличается от кода в сети',
	MismatchBadOutput: 'вывод компилятора непригоден: {reason}',
	BadOutputLibraryNot20: 'ссылка на библиотеку занимает не 20 байт',
	BadOutputOutsideCode: 'ссылка указывает за пределы кода',
	BadOutputTruncatedPlaceholder: 'обрезанный заполнитель библиотеки',
	BadOutputNotHex: 'байт-код — не шестнадцатеричная строка',
	GetCodeNotHex: 'eth_getCode вернул не шестнадцатеричные байты',
	NotAttemptedTrustChannel:
		'В настройках Elume выбрано доверять верификации источника, а не компилировать код здесь',
	NotAttemptedNotSolidity: 'Локально компилируется только исходный код на Solidity',
	NotAttemptedNotRelease: 'Компилятор — не релизная сборка Solidity',
	NotAttemptedNoCode: 'Код из сети не удалось прочитать, поэтому сравнивать не с чем',
	ProxyNoDelegatecall: 'нет: в коде нет DELEGATECALL, он выполняет только собственный код',
	ProxyUnrecognized:
		'Код умеет делегировать вызовы, но ни одна стандартная схема прокси не подошла (EIP-1167, EIP-7511, EIP-1967, beacon-прокси EIP-1967, EIP-1822, ZeppelinOS, EIP-2535, Safe, EIP-897). Так выглядит нестандартный прокси или код, который делегирует вызовы библиотекам. Куда ведут его делегированные вызовы, здесь не отслеживается (симуляция показывает те, что происходят при её прогоне).',
	ProxyNotRead: 'Не удалось определить, прокси ли это: {reason}.',
	ProxyRunsCodeOf: '{kind^}: выполняет код адреса {implementation}',
	ProxyKindBeacon: 'beacon-прокси EIP-1967 (beacon {beacon})',
	ProxyDiamondFacet: 'diamond-контракт EIP-2535: фасет для селектора {selector} — {implementation}',
	ProxyDiamondFacetThisCall: 'diamond-контракт EIP-2535: фасет для этого вызова — {implementation}',
	ProxyEvidenceEmbedded: 'адрес встроен в код прокси',
	ProxyEvidenceSlot: 'слот хранилища {name} ({value}…) — так ответил {rpc} (не доказано)',
	ProxyEvidenceBeacon: '{slot}, затем implementation() у beacon {beacon}',
	ProxyEvidenceFacet:
		'facetAddress({selector}) у diamond-контракта — так ответил {rpc} (не доказано)',
	ProxyEvidenceGetter: 'ответ самого контракта на {getter} — так ответил {rpc} (не доказано)',
	ProxyBeaconNoImplementation: 'beacon {beacon} не вернул implementation()',
	ProxyCodeNotRead: 'код в сети не удалось прочитать',
	UpgradeableProxyAtBlock:
		'Прокси хранит адрес кода, который выполняется (контракта реализации), поэтому тот, кто управляет прокси, может в любой момент указать в нём другой код. Дальше описано, как было на прочитанном блоке.',
	UpgradeableProxyNow:
		'Прокси хранит адрес кода, который выполняется (контракта реализации), поэтому тот, кто управляет прокси, может в любой момент указать в нём другой код. Дальше описано, как обстоит дело сейчас.',
	ProxyDetectionAgrees: 'совпадает ({kind})',
	NoVerifiedSourcesFound:
		'Ни у одного ответившего источника нет исходного кода для этого байт-кода, поэтому прочитать, что он делает, нельзя.',
	NoVerifiedSourcesSomeNotAsked:
		'Ни у одного ответившего источника нет исходного кода для этого байт-кода, поэтому прочитать, что он делает, нельзя. Опросить удалось не все источники: {channels}.',
	ChannelNoAnswerBecause: '{channel} ({reason})',
	NoSourceChannelForChain: 'Ни один источник исходного кода не охватывает эту сеть.',
	NoChannelUsableAnswer:
		'Ни один источник не дал пригодного ответа: {channels}. Есть ли верифицированный исходный код, неизвестно.',
	ChannelRateLimited: 'превышен лимит запросов',
	ChannelAnswerUnreadable: 'ответ не читается',
	ChannelInstanceRefused: 'сервер отклонил запрос',
	ChannelNoAnswer: 'нет ответа',
	CalledFunctionCandidates:
		'Из базы сигнатур 4byte.sourcify.dev: {list}. Селектор каждой из них — {selector} (проверено здесь), но у разных функций селектор может совпадать, и ничто не связывает этот контракт ни с одной из них.',
	SignatureSeenVerified: '{signature} (встречается в верифицированных контрактах)',
	FourByteKnowsNone: 'в 4byte.sourcify.dev нет сигнатуры для этого селектора',
	FourByteNotAsked: 'к 4byte.sourcify.dev не удалось обратиться: {reason}',
	FunctionNoVerifiedSources: 'нет верифицированного исходного кода',
	FunctionNoCodeAtAddress: 'по этому адресу нет кода контракта',
	ReadAtLatestNotPosition:
		'Блок запрошенной позиции прочитать не удалось ({reason}), поэтому код, слоты и вызовы этого контракта прочитаны на последнем блоке: они могут отличаться от состояния, на котором идёт симуляция.',
	NoCodeAtListedAddress:
		'В таблице Elume этот адрес значится как {name}, но в этой сети по нему нет кода: здесь это не тот контракт, и название протокола ему не присваивается.',
	CodeOnFile:
		'по этому адресу — опубликованный код контракта {name} (его хеш {hash} совпадает с записанным в Elume)',
	CodeNotTheOneOnFile:
		'В таблице Elume этот адрес значится как {name}, но хеш кода здесь — {hash}, а не {expected}: это не тот код, который записан в Elume для этого контракта в этой сети.',
	ImplementationHasNoCode:
		'Прокси указывает на адрес {implementation}, а там нет кода: вызовы прокси ничего не сделают или завершатся ошибкой.',
	StepReadingCode: 'Читаем код из сети…',
	StepAskingChannel: 'Запрашиваем у источника {channel} верифицированный исходный код…',
	StepAskingChannelImplementation:
		'Запрашиваем у источника {channel} верифицированный исходный код контракта реализации…',
	StepCompiling:
		'Компилируем контракт {contract} в браузере (solc {version}) по исходному коду от источника {channel}…',
	StepCompilingImplementation:
		'Компилируем контракт реализации {contract} в браузере, solc {version}, по исходному коду от источника {channel}…',
	StepResolvingProxy: 'Проверяем, не прокси ли это…',
	StepReadingImplementation: 'Читаем код контракта реализации…',
	StepLookingUpSignature: 'Ищем селектор в 4byte.sourcify.dev…'
} satisfies Partial<Record<MsgKey, Template>>;
