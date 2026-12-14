/**
 * Сообщения ядра, основания: как известно то, что сказано в утверждении. Короткие фрагменты со
 * строчной буквы: что прочитано, где, кем и проверено ли здесь. Входит в `RU` (`../ru.ts`). Этот
 * файл правит только автор русской локали (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const RU_BASIS = {
	BasisReadFromRequest: 'прочитано из запроса',
	BasisSimulatedOn: '{how}; состояние: {on}',
	BasisByContractEvent:
		'{on}; по событию, которое выпустил контракт (его собственное заявление о себе)',
	BasisByApprovalEvent:
		'{on}; по событию Approval, которое выпустил сам токен (это его собственное сообщение о выданном разрешении)',
	ReadOnChainAt: '{what}: чтение в сети {chain}, {at} ({rpc})',
	AtBlockN: 'блок {block}',
	AtLatestBlock: 'последний блок',
	TheRpc: 'RPC',
	ProfileReadCode: 'его код',
	ProfileReadNonce: 'его nonce (eth_getTransactionCount)',
	ProfileReadBalance: 'его баланс (eth_getBalance)',
	ProfileReadCodeNonce: 'его код и nonce',
	ProfileReadCreationTx: 'транзакция создания (eth_getTransactionByHash)',
	ProfileReadTimes: 'время блока создания и время этого блока',
	BlockscoutAnswerFor: 'ответ Blockscout по этому адресу ({url})',
	RpcTraceOfBlock: '{rpc}: трассировка блока {block}',
	BasisDecodedWithTheABIOfSourcesCompiled:
		'декодировано по ABI исходного кода, который скомпилирован здесь и совпал с кодом в сети',
	BasisDecodedWithThePublishedSignatureOfThe:
		'декодировано по опубликованной сигнатуре кода, который здесь выполняется и есть в списке',
	BasisTheTokenSOwnTransferEventIn:
		'событие Transfer, которое выпустил сам токен при вызове от уполномоченного адреса в прогоне; разрешение, прочитанное после вызовов, без ограничения суммы и не изменилось',
	BasisTheAllowanceWasNotReadAfterThe: 'разрешение после вызовов не читалось',
	BasisDecodedWithTheABIASourceChannel:
		'декодировано по ABI, который отдаёт источник исходного кода; здесь не воспроизведено',
	BasisTheABIASourceChannelServes: 'ABI, который отдаёт источник исходного кода',
	BasisAListSPublisher: 'издатель списка',
	BasisTheExplorerSNameForTheAddress:
		'название адреса в обозревателе блоков (Blockscout); здесь не проверялось',
	BasisTheReRunComparedWithTheReceipt: 'повторный прогон, сверенный с квитанцией',
	BasisTheReRunDoesNotReproduceThe: 'повторный прогон не воспроизводит статус из квитанции',
	BasisTheGasIsNotCompared: 'газ не сравнивается',
	BasisStillLooking: 'поиск ещё идёт',
	BasisDecodedStrictlyHereWithTheReproducedABI:
		'декодировано здесь в строгом режиме по воспроизведённому ABI',
	BasisEachCandidateDecodedStrictlyHere: 'каждый вариант декодирован здесь в строгом режиме',
	BasisReadFromTheCalldataHere: 'прочитано здесь из данных вызова',
	BasisReadHereFromTheDecodedArgumentsBy:
		'прочитано здесь из декодированных аргументов по схеме пересылки',
	BasisDecodedStrictlyHereFromTheRequestS: 'декодировано здесь в строгом режиме из байтов запроса',
	BasisTheCodeSHashReadAtThe:
		'хеш кода, прочитанного на этом блоке, совпадает с записанным; сигнатура опубликована самим Uniswap',
	BasisTheOfficialERC7730Registry: 'официальный реестр ERC-7730',
	BasisCheckedHereTheRequestAgainstTheDescriptor:
		'проверено здесь: запрос сверен с файлом описания',
	BasisSignatureAndHashCheckedHereEASRevocation:
		'подпись и хеш проверены здесь; отзыв в EAS — по ответу RPC',
	BasisNoAuditorIsTrusted: 'в списке доверенных аудиторов никого нет',
	BasisEachTrustedAuditorSAttestationCheckedHere:
		'заверение от каждого аудитора, которому вы доверяете, проверено здесь',
	BasisCrossCheckedHereAgainstAStrictDecoding: 'сверено здесь со строгим декодированием запроса',
	BasisTheTokenSOwnUNDERLYINGASSETADDRESS:
		'собственные ответы токена на UNDERLYING_ASSET_ADDRESS(), POOL() и borrowAllowance() после вызовов',
	BasisNotModelledByThisSimulation: 'в этой симуляции это не моделируется',
	BasisTheAccountSAnswersToASafe: 'ответы аккаунта на view-функции Safe',
	BasisThisSimulationSOwnSetting: 'собственная настройка этой симуляции',
	SimHowReceiptStyleGasUsedRefundsApplied:
		'израсходованный газ, как в квитанции, с учётом возвратов',
	SimHowTheEntryPointSUserOperationEventAndUserOperationRevert:
		'события UserOperationEvent и UserOperationRevertReason от EntryPoint в прогоне',
	SimHowHandleOpsOnTheEntryPointFromAStand:
		'handleOps в EntryPoint от подставного бандлера, с операцией в подписанном виде',
	SimHowThisCallSResultApproximatedTheAccount:
		'результат этого вызова, приближённо: проверка аккаунта не выполнялась',
	SimHowThisCallSResult: 'результат этого вызова',
	BasisNotConfirmedAgainstTheNetworkSOwn: 'не сверено с собственными источниками сети',
	SimHowTheFailingCallAndAtomicRequiredAsThe:
		'вызов, завершившийся ошибкой, и atomicRequired в том виде, в каком его указывает запрос',
	SimHowTheAccountSBalance: 'баланс аккаунта',
	SimHowTheTokenSBalanceOfBeforeAndAfter:
		'balanceOf токена до и после (на него отвечает собственный код токена)',
	BasisTheTokenSOwnEvent: 'собственное событие токена',
	SimHowTheAccountSBalanceAndBalanceOfFor:
		'баланс аккаунта и balanceOf по каждому токену, который назван в событиях прогона',
	SimHowTheTokenSBalanceOfAgainstItsEvents: 'balanceOf токена в сравнении с его событиями',
	BasisBalanceOfDoesNotAnswerASingleWord: 'balanceOf не возвращает ровно одно слово',
	BasisTheTokenSAllowanceDoesNotAnswer:
		'allowance() токена после вызовов не отвечает, а прогон использовал разрешение',
	SimHowAllowanceReadAfterTheCalls: 'значение allowance() после вызовов',
	BasisTheTokenSOwnApprovalEvent: 'собственное событие Approval токена',
	SimHowIsApprovedForAllReadAfterTheCalls: 'значение isApprovedForAll() после вызовов',
	BasisTheTokenSOwnApprovalForAllEvent: 'собственное событие ApprovalForAll токена',
	SimHowPermit2SAllowanceReadAfterTheCalls: 'значение allowance() в Permit2 после вызовов',
	BasisPermit2SOwnApprovalOrPermitEvent: 'собственное событие Approval или Permit от Permit2',
	SimHowCREATEAtTheSenderSCurrentNonce:
		'CREATE при текущем nonce отправителя по данным RPC; nonce задаёт кошелёк, и любая транзакция отправителя, попавшая в блок раньше, меняет адрес контракта',
	BasisTheEngineSAddressDiffersFromCREATE2:
		'адрес, который выдал движок, отличается от адреса CREATE2, пересчитанного здесь по определению из создателя, соли и хеша кода инициализации',
	SimHowThisCreationItsCREATE2AddressIsRecomputed:
		'это создание; его адрес CREATE2 пересчитан здесь из создателя, соли и хеша кода инициализации и ни от какого nonce не зависит',
	SimHowThisCreationAtTheSenderSNonce:
		'это создание при том nonce отправителя, который использовала симуляция (см. факт об адресе контракта)',
	SimHowTheSafeSStorageAfterTheCall: 'хранилище кошелька Safe после вызова',
	SimHowTheAccountSStorageAfterTheCall: 'хранилище аккаунта после вызова',
	SimHowTheAccountSStorageAfterTheCalls: 'хранилище аккаунта после вызовов',
	SimHowTheAccountSOwnModuleInstalledModuleUninstalledEvent:
		'собственное событие ModuleInstalled / ModuleUninstalled аккаунта в прогоне',
	SimHowTheAccountSOwnOwnershipTransferredEventIn:
		'собственное событие OwnershipTransferred аккаунта в прогоне',
	SimHowTheSafeSStorageAfterTheCall2:
		'хранилище кошелька Safe после вызова, прочитанное по опубликованной схеме хранилища Safe',
	SimHowTheSafeSOwnEventsInThe: 'собственные события кошелька Safe в прогоне',
	BasisTheGuardSlotCouldNotBeRead: 'слот guard не удалось прочитать',
	SimHowExecTransactionSReturnValue: 'значение, которое вернул execTransaction',
	SimHowExecTransactionSResult: 'результат execTransaction',
	SimHowTheAccountSCodeAndNonceAfter: 'код и nonce аккаунта после прогона',
	BasisTheRequestDoesNotSayWhetherIt:
		'в запросе не сказано, будет он отправлен или только подписан',
	BasisCREATESAddressFollowsFromTheSender: 'адрес CREATE следует из отправителя и его nonce',
	BasisCREATESAddressFollowsFromTheSender2:
		'адрес CREATE следует из nonce отправителя в момент включения транзакции в блок; симуляция ниже показывает его при текущем nonce',
	BasisRecoveredHereFromTheTupleSSignature:
		'восстановлено здесь из подписи кортежа (подписан хеш keccak(0x05 ‖ rlp([chain_id, address, nonce]))), как определяет EIP-7702',
	BasisNotDeterminedFromTheRequest: 'по запросу не определяется',
	BasisEIP5792LeavesItToTheWallet: 'EIP-5792 оставляет это кошельку и аккаунту',
	BasisComputedHereKeccak256X19EthereumSignedMessageN:
		'вычислено здесь: keccak256("\\x19Ethereum Signed Message:\\n" ‖ длина ‖ сообщение), как определяет personal_sign',
	BasisReadHereFromTheMessageSText: 'прочитано здесь из текста сообщения',
	BasisReadFromTheMessageSOwnLines: 'прочитано из строк самого сообщения, по разметке EIP-4361',
	BasisTheMessageSOwnFirstLine: 'первая строка самого сообщения',
	BasisComputedHereKeccak2560x05RlpChainId:
		'вычислено здесь: keccak256(0x05 ‖ rlp([chain_id, address, nonce])), как определяет EIP-7702',
	BasisRecoveredHereFromTheTupleSSignature2:
		'восстановлено здесь из подписи кортежа и её двойника с отражённым s (подписан хеш keccak(0x05 ‖ rlp([chain_id, address, nonce]))), как определяет EIP-7702',
	BasisComputedHereKeccak256X19EthereumSignedMessageN2:
		'вычислено здесь: keccak256("\\x19Ethereum Signed Message:\\n" ‖ длина ‖ байты), как определяют EIP-191 и geth',
	BasisThe32BytesThemselvesAsTheRequest: 'сами 32 байта, как они есть в запросе',
	BasisTheCaseOfEachLetterComparedHere:
		'регистр каждой буквы сверен здесь с контрольной суммой EIP-55',
	BasisReadHereFromTheRequestSJSON: 'прочитано здесь из JSON-текста запроса',
	BasisWhetherTheWalletPrependsTheMessagePrefix:
		'добавит ли кошелёк префикс сообщения, по запросу не определяется',
	BasisTheAddressIsOneElumeSOwn:
		'этот адрес записан под этим названием в собственной таблице Elume для этой сети',
	BasisElumeSOwnDescriptionOfAListed:
		'описание контракта из списка, составленное Elume по его опубликованному исходному коду',
	BasisTheContractNameInTheSourcesA:
		'название контракта в исходном коде, из которого локальная компиляция воспроизвела код в сети',
	BasisTheTokenSOwnSymbol: 'собственный symbol() токена',
	BasisNotAsked: 'не запрашивалось',
	BasisNotAnsweredYet: 'ответа ещё нет',
	BasisTheRevertDataDecodedWithTheError:
		'данные ошибки, декодированные по описаниям ошибок в ABI воспроизведённого исходного кода',
	BasisTheRevertDataDecodedWithTheError2:
		'данные ошибки, декодированные по описаниям ошибок в ABI, который отдаёт источник исходного кода; не воспроизведено',
	BasisTheABIASourceChannelServesNot:
		'ABI, который отдаёт источник исходного кода; здесь не воспроизведено',
	BasisTheABIOfTheCodeSReproduced:
		'ABI из воспроизведённого или опубликованного исходного кода, соответствующего этому коду',
	BasisNoOutcomeFact: 'факта об итоге нет',
	ChainDirectoryAt: 'каталог сетей на {host}',
	BasisStillRunning: 'ещё выполняется',
	BasisComputedHereFromTheRequestKeccak2560x1901:
		'вычислено здесь из запроса: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message)), как определяет EIP-712',
	BasisComputedHereHashStructMessage: 'вычислено здесь: hashStruct(message)',
	BasisComparedHereWithTheRequestSOwn: 'сверено здесь с собственными типами запроса',
	BasisReadFromTheSignedMessage: 'прочитано из подписываемого сообщения',
	BasisTheRequestSDomainTypeReadHere: 'тип домена из запроса, прочитанный здесь',
	BasisTheRequestSDomainComparedHereWith:
		'домен из запроса, сверенный здесь с каноническим адресом',
	BasisTheDomainNamesNone: 'домен его не называет',
	BasisNamedByTheDomainButNotPart: 'назван в домене, но не входит в подписываемые данные',
	BasisTheRequestSSpenderAndChainCompared:
		'уполномоченный адрес и сеть из запроса, сверенные здесь со списком Elume',
	BasisNotReducedToTheSummarySItems: 'не сведено к пунктам сводки',
	BasisTheTokenSOwnSymbolAndDecimals:
		'собственные symbol() и decimals() токена, прочитанные в сети',
	BasisTheSafeSOwnVERSIONReadOn: 'собственный VERSION() кошелька Safe, прочитанный в сети',
	BasisTheCodeSKeccak256ComputedHereEquals:
		'keccak256 кода, вычисленный здесь, равен хешу, который safe-deployments публикует для этого развёртывания (каждое развёртывание из этого списка сверено с его кодом в основной сети Ethereum, ноябрь 2026 г.)',
	BasisComputedHereFromTheSignedAmountsAnd:
		'вычислено здесь из подписанных сумм и времени так же, как это делает _locateCurrentAmount в Seaport, на момент времени блока, прочитанного в сети',
	BasisTheSimulationDoesNotShowTheRequest: 'симуляция не показывает, что делает запрос',
	BasisTheAppDataHasNotBeenRead: 'данные приложения (app data) ещё не прочитаны',
	BasisElumeSTokenList: 'список токенов Elume',
	BasisTheTokenSOwnSymbolComparedHere:
		'собственный symbol() токена, сверенный здесь со списком токенов Elume',
	BasisDecodedWithTheABIOfTheCode:
		'декодировано по ABI из воспроизведённого или опубликованного исходного кода, соответствующего этому коду',
	BasisElumeSTablesOrTheReportS: 'таблицы Elume или карточки отчёта',
	BasisComparedHereWithTheRequest: 'сверено здесь с запросом',
	BasisTheSignedAppDataIsZero: 'подписанный appData равен нулю',
	BasisKeccak256OfTheSuppliedTextComputedHere:
		'keccak256 предоставленного текста, вычисленный здесь',
	BasisNoRequestWasMade: 'запрос не отправлялся',
	BasisKeccak256OfTheReturnedBytesComputedHere: 'keccak256 полученных байтов, вычисленный здесь',
	BasisTheRequestMadeFromThisBrowserIt:
		'запрос из этого браузера: он отправил только хеш подписанного appData (ни адреса, ни ордера)',
	BasisNoVerifiedAppDataDocument: 'проверенного документа app data нет',
	BasisReadFromTheVerifiedDocument: 'прочитано из проверенного документа',
	BasisTheDocumentIsNotJSON: 'документ не в формате JSON',
	BasisTheAppSOwnNameForItself: 'собственное название приложения в документе',
	BasisReadFromTheVerifiedDocumentNotInterpreted:
		'прочитано из проверенного документа; здесь не истолковывается',
	BasisAnAnomalousEncoding: 'нестандартное кодирование',
	BasisNotInCoWSHookFormat: 'не в формате хуков CoW',
	BasisReadFromTheVerifiedDocumentHowIt:
		'прочитано из проверенного документа; как взимается плата, решает внешнее правило CoW',
	BasisCompiledHereAndComparedWithTheCode:
		'скомпилировано здесь и сверено с кодом, который вернул RPC',
	BasisNoRPCReturnedTheCode: 'ни один RPC не вернул код',
	BasisEachChannelSOwnAnswer: 'собственный ответ каждого источника',
	BasisNotCheckedYet: 'ещё не проверено',
	BasisTheBlockThePositionNamesAsThe:
		'блок, указанный в позиции, в том виде, в каком его определил узел; каждое чтение ниже привязано к его хешу',
	BasisTheLatestBlockAsTheNodeIdentified:
		'последний блок в том виде, в каком его определил узел, — на нём идёт симуляция; каждое чтение ниже привязано к его хешу',
	BasisScannedHereInTheCodeTheRPC: 'найдено здесь в коде, который вернул RPC',
	BasisHashedHereFromTheReproducedABI: 'хеш вычислен здесь по воспроизведённому ABI',
	BasisFromSourcesCompiledHereThatReproduceThe:
		'из исходного кода, скомпилированного здесь, который воспроизводит этот код',
	BasisNoABIWasFound: 'ABI не найден',
	BasisNoReport: 'отчёта нет',
	BasisTheERC7730DescriptorSRendering: 'отображение по файлу описания ERC-7730',
	BasisNoItemStatesWhatTheRequestDoes: 'ни один пункт не говорит, что делает запрос',
	BasisTheListsAsked: 'опрошенные списки',
	BasisTheCodeReadHasNoBasis: 'у прочитанного кода не указано, откуда он известен',
	BasisReadFromTheMessageSOwnLines2:
		'прочитано из строк самого сообщения, по разметке EIP-4361, в сравнении со временем блока, которое вернул RPC',
	BasisTheSignerSNonceWasNotRead: 'nonce подписанта не читался',
	BasisTheSignerOrItsNonceIsNot: 'подписант или его nonce неизвестны',
	BasisComputedHereFromTheOperationSFields:
		'вычислено здесь из полей операции, как это определяет getUserOpHash её EntryPoint',
	BasisTheTokenSOwnSymbolAndDecimals2: 'собственные symbol() и decimals() токена',
	BasisSourcifyAndBlockscout: 'Sourcify и Blockscout',
	BasisComputedHereFromTheRequestSOwn:
		'вычислено здесь из собственных байтов запроса, как определяет ERC-8213',
	BasisGoPlusSAddressSecurityAPIAClosed: 'API безопасности адресов GoPlus (закрытый сервис)',
	AnswerNotJson: 'ответ не в формате JSON',
	SourcesNotCompiledBasis: 'исходный код не удалось скомпилировать здесь: {reason}',
	Capitalized: '{text^}',
	UnitsTokenAnswers: 'собственные symbol() и decimals() токена, прочитанные в сети через RPC',
	NoAbiHasSelector: 'ни в одном ABI нет функции с этим селектором',
	NotDecoded: 'не декодировано',
	CalldataNoSelector: 'в данных вызова нет селектора',
	DescriptorAttestedRendering:
		'файл описания ERC-7730, заверенный аудитором, которому вы доверяете (проверено здесь)',
	AbiChannelServes: 'ABI, который отдаёт {channel}',
	DebtTokenConfirmedByPool:
		'getReserveData() пула после вызовов называет этот токен долговым токеном резерва',
	OnStateAnd: '{on}; {what}',
	AllowanceFellByTransfer:
		'событие Transfer токена с адреса владельца при вызове от уполномоченного адреса; значение allowance(), прочитанное до и после вызовов, уменьшилось на переведённую сумму',
	Permit2AllowanceReadAfter: 'значение allowance() в Permit2 после вызовов',
	TokenAllowanceReadAfter: 'значение allowance() токена после вызовов',
	Permit2AllowanceNoAnswer:
		'allowance() в Permit2 после вызовов не вернул три слова в допустимых пределах',
	TokenAllowanceNoAnswer: 'allowance() токена после вызовов не вернул ровно одно слово',
	BasisChannel: '{channel}',
	CodeReadHashed: 'его код, прочитанный в сети {chain} на блоке {block}; хеш вычислен здесь',
	CodeReadAt: 'его код, прочитанный в сети {chain} на блоке {block}',
	RegistryUnreadable:
		'{why^}. Без реестра ERC-7730 здесь ничего не показано в том виде, в каком это описал бы файл описания.',
	ProviderFailed: '{who}: {why}',
	TemplateBasis: '{named} и смысл функции {signature} по стандарту ERC-20',
	ListNamesAddressAs:
		'список {title} (издатель: {publisher}), где этот адрес указан под символом {symbol}',
	ListNamesAddressAsS:
		'список {title} (издатель: {publisher}), где этот адрес указан под символом {symbol}',
	ElumeListNamesAddressAs:
		'список токенов Elume ({issuer}), где этот адрес указан под символом {symbol}',
	SimHowSafeStorageAnd: 'хранилище кошелька Safe после вызова; {how}',
	NewImplementationFound:
		'код новой реализации: хеш вычислен здесь и найден среди опубликованных развёртываний Safe (safe-deployments, каждое сверено с основной сетью)',
	NewImplementationCompared:
		'код новой реализации, сверенный с опубликованными развёртываниями Safe',
	ImplementationNameReproduced:
		'название контракта реализации в исходном коде, воспроизведённом здесь; собственный исходный код прокси называет его {proxy}',
	ImplementationNameChannel:
		'название контракта реализации в исходном коде, который отдаёт источник; собственный исходный код прокси называет его {proxy}',
	SafeReadRunOn: '{what}; состояние: {on}',
	SafeReadOwnersThreshold: 'getOwners и getThreshold кошелька Safe',
	SafeReadOwners: 'getOwners кошелька Safe',
	SafeReadNonce: 'nonce() кошелька Safe',
	SafeReadVersion: 'VERSION() кошелька Safe',
	SafeReadGuardSlot: 'слот guard кошелька Safe',
	SafeReadViewFunctions: 'собственные view-функции кошелька Safe',
	SimHowYourObservedChanges: 'наблюдаемые изменения ваших балансов',
	SimHowSendersObservedChanges: 'наблюдаемые изменения балансов отправителя',
	SimHowSafesObservedChanges: 'наблюдаемые изменения балансов кошелька Safe',
	DomainHashTyped: 'вычислено здесь: hashStruct домена с типом {ty}',
	VerifyingContractSigned: 'контракт проверки подписи, указанный в подписанном домене: {role}',
	RoleTokenChecksPermit: 'токен, который проверяет этот permit',
	RoleTokenChecksAuthorization: 'токен, который проверяет эту авторизацию',
	RoleTokenChecksCancellation: 'токен, который проверяет эту отмену',
	RoleContractChecksAuthorization: 'контракт, который проверяет эту авторизацию',
	RoleSafeOwnersSignMessage: 'кошелёк Safe, владельцы которого подписывают это сообщение',
	RoleSafeOwnersSign: 'кошелёк Safe, владельцы которого подписывают',
	FormatCheckedPublished:
		'его тип в точности соответствует этому формату: именно так typehash определён в источнике {source} (прочитано в ноябре 2026 г.; с развёрнутым кодом не сверялось)',
	FormatCheckedUniswapX:
		'его тип в точности соответствует этому формату: фиксированное начало Permit2 (найдено в развёрнутом коде Permit2), затем тип witness, который реактор {reactor} UniswapX передаёт в Permit2; подписи участников обмена именно с этим типом восстановлены из ордеров, которые этот реактор исполнил в сети {on} (проверено в ноябре 2026 г.)',
	FilledOnArbitrumOnly: 'Arbitrum (в основной сети Ethereum он не исполнил ни одного)',
	FormatCheckedIn:
		'его тип в точности соответствует этому формату; этот typehash найден в основной сети Ethereum: {place} (проверено в ноябре 2026 г.)',
	CheckedInEip2612: 'развёрнутый код USDC, UNI и AAVE',
	CheckedInDai: 'развёрнутый код DAI',
	CheckedInPermit2: 'развёрнутый код Permit2',
	CheckedInPermit2Witness:
		'развёрнутый код Permit2 (фиксированное начало типа; тип witness задаёт уполномоченный адрес)',
	CheckedInSafeTx: 'развёрнутый код синглтонов Safe 1.1.1, 1.3.0 и 1.4.1',
	CheckedInSeaport: 'развёрнутый код Seaport 1.1, 1.4, 1.5 и 1.6',
	CheckedInCow: 'развёрнутый код контракта расчётов CoW Protocol',
	CheckedInOneInch: 'развёрнутый код AggregationRouterV6 от 1inch',
	CheckedInFiatToken: 'развёрнутый код FiatTokenV2_2 (USDC)',
	CheckedInSafeMessage: 'развёрнутый код CompatibilityFallbackHandler 1.3.0 и 1.4.1 от Safe',
	CheckedInComet: 'CometExt в Compound III',
	CheckedInMorpho: 'Morpho Blue',
	CheckedInAave: 'долговые токены Aave V3',
	ProbesRunOn:
		'пробные вызовы после запроса; состояние: {on}; делегирование и ETH у проверяющего адреса приняты как данность',
	ChannelContractName:
		'{channel}: название контракта в исходном коде, который он отдаёт; здесь не воспроизведено',
	WellKnownDeployment:
		'этот адрес записан под этим названием в собственной таблице Elume с известными развёртываниями для этой сети, по опубликованным развёртываниям протокола ({url})',
	GapNoExplorerForChain: 'ни один известный Elume экземпляр Blockscout не охватывает сеть {chain}',
	GapSignersOwnAccount:
		'не запрашивалось: это собственный аккаунт подписанта (читается только его состояние в сети)',
	GapBlockscoutUnknownAddress: 'Blockscout не знает этот адрес',
	GapBlockscoutNoName: 'у Blockscout для него нет названия',
	GapIdentifiedByCodeHash:
		'не запрашивалось: по хешу кода определён как {name} (прочитанный здесь код совпадает с кодом, записанным для него у Elume)',
	GapSourcifyNotAnswered: 'Sourcify ещё не ответил',
	GapSourcifyNoRecord: 'у Sourcify нет записи о его развёртывании',
	GapBlockscoutNotAskedSigner: 'Blockscout не запрашивался (это собственный аккаунт подписанта)',
	GapBlockscoutNoCreation: 'Blockscout не называет транзакцию создания',
	GapBlockscoutUnknown: 'Blockscout его не знает',
	GapBoth: '{first}; {second}',
	GapGoPlusOff: 'GoPlus выключен в настройках',
	GapBlockTimesNotRead: 'время блоков не читалось',
	ChainReadOnState:
		'прочитано в сети {chain}; состояние: {on}; каждое чтение привязано к этому хешу; вызовы выполняются в revm так же, как eth_call; ответы RPC — без доказательства',
	ChainReadAtBlock:
		'прочитано в сети {chain} на блоке {block} ({hash}) через {rpc}; каждое чтение привязано к этому хешу; вызовы выполняются в revm так же, как eth_call; ответы RPC — без доказательства',
	BasisRpcAnswerAboutTx: '{rpc}: ответ по транзакции {hash}',
	BasisRpcHeaderOfBlock: '{rpc}: заголовок блока {block}',
	BasisRpcTraceOfBlock: '{rpc}: трассировка блока {block}',
	BasisTheRpcAsked: 'опрошенный RPC'
} satisfies Partial<Record<MsgKey, Template>>;
