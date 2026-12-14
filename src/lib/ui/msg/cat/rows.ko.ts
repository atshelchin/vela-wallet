/**
 * The core's messages, rows: each id's Korean template. Spread into `KO` (`../ko.ts`), whose
 * `satisfies Templates` keeps every id worded. This file is the Korean writer's alone
 * (docs/locales.md).
 *
 * No particle that depends on the final sound follows a slot: a head noun carries it
 * (「{to} 주소로」「{token} 토큰」), or the value stands after a label (「받는 주소 {to}」「기한: {until}」).
 * Row values and nested phrases are nominal (「…함」「…없음」); whole sentences are 해요체.
 * A time nested from the core can be 「만료 없음(…)」, so it follows 「기한:」, never 「…까지」.
 */
import type { MsgKey, Template } from '../types.ts';

export const KO_ROWS = {
	ElumeTokenList: 'Elume 토큰 목록({issuer})',
	TemplateUnlimitedInEffect: '사실상 무제한({amount})',
	TemplateUsesOwn: '금액은 토큰 자체의 소수점 자릿수를 따라요',
	TemplateUsesListed:
		'금액은 목록의 소수점 자릿수를 따라요(토큰 자체의 소수점 자릿수는 알 수 없어요)',
	TemplateSymbolDiffers:
		'{per}에 적힌 토큰 심볼: {listed}. 토큰 자체의 symbol() 응답: {own}. 두 값을 모두 그대로 보여 줘요. {uses}.',
	TemplateDecimalsDiffers:
		'{per}에 적힌 토큰 소수점 자릿수: {listed}. 토큰 자체의 decimals() 응답: {own}. 두 값을 모두 그대로 보여 줘요. {uses}.',
	UnixTimeRaw: '유닉스 시간 {n}',
	TemplateSend: '{to} 주소로 {amount} 보내기',
	TemplateSendFrom: '{from} 주소에서 {to} 주소로 {amount} 보내기',
	TemplateAllow: '{spender} 주소에 {amount} 한도로 승인',
	TemplateRaise: '{spender} 주소의 승인 한도를 {amount}만큼 늘리기',
	TemplateLower: '{spender} 주소의 승인 한도를 {amount}만큼 줄이기',
	TemplatePermit:
		'{owner} 주소의 Permit 서명 제출: {spender} 주소에 {amount} 한도로 승인. {deadline|TimeNeverLargest:언제든 제출 가능(기한: {deadline})|other:{deadline}까지(그 시각 포함) 제출 가능}',
	TemplateSentence: '{per} 기준: {action}',
	TokenTemplateSays:
		'{sentence}. 토큰은 목록에서, 함수의 의미는 ERC-20 표준에서 가져왔어요. 이 호출이 실제로 무엇을 하는지는 토큰의 코드가 정해요.',
	TokenTemplateSaysDiffers:
		'{sentence}. 토큰은 목록에서, 함수의 의미는 ERC-20 표준에서 가져왔어요. 이 호출이 실제로 무엇을 하는지는 토큰의 코드가 정해요. {disagreements}',
	CreatorDiffersCalled:
		'Sourcify에서는 배포자(생성 트랜잭션을 보낸 주소)를 {deployer} 주소로 봐요. Blockscout에서는 컨트랙트를 만든 주소(생성을 실행한 주소, 즉 트랜잭션이 호출한 주소)를 {creator} 주소로 봐요.',
	CreatorDiffersInside:
		'Sourcify에서는 배포자(생성 트랜잭션을 보낸 주소)를 {deployer} 주소로 봐요. Blockscout에서는 컨트랙트를 만든 주소(트랜잭션 안에서 생성을 실행한 주소)를 {creator} 주소로 봐요.',
	ProfileOfDeployer: '배포자 {address}: {says}',
	DecodedWithRouterSignature:
		'Uniswap에서 공개한 함수 시그니처 {signature} 기준으로 디코딩했어요. 여기 있는 코드는 Elume에 이 주소의 코드로 기록된 Universal Router {version} 코드와 같아요.',
	NoCandidateSignatureFits:
		'데이터베이스에 있는 이 셀렉터의 시그니처 중 이 바이트를 읽을 수 있는 것이 없어서 인자를 보여 줄 수 없어요.',
	SeveralSignaturesFit:
		'시그니처 {signatures} 모두 이 호출 데이터를 디코딩할 수 있지만 결과가 서로 달라요. 컨트랙트가 실제로 어느 것을 쓰는지는 알 수 없어요. 첫 번째 시그니처로 디코딩한 결과를 보여 줘요.',
	DecodedWithDatabaseSignature:
		'4byte.sourcify.dev의 시그니처로 디코딩했어요. 이 시그니처에는 인자 이름이 없어요. 같은 4바이트 셀렉터를 가진 다른 시그니처가 있을 수 있고, 그 시그니처는 같은 바이트를 다르게 읽어요.',
	BytesAfterArguments:
		'인자 뒤에 {n}바이트가 더 있어요. 디코딩한 인자는 바뀌지 않지만, 호출받은 컨트랙트는 이 바이트를 읽을 수 있어요(앱 화면이 레퍼럴 태그나 ERC-2771 방식의 원래 호출자 주소를 흔히 이렇게 덧붙여요).',
	RouterCommandsV2:
		'검증된 소스 코드에서 이 컨트랙트의 이름이 UniversalRouter라서 Uniswap의 명령 표로 읽었어요. ABI로 보면 라우터 v2 이상이에요. 이 코드가 Uniswap과 같은 방식으로 명령을 처리하는지는 여기서 확인하지 않았어요.',
	RouterCommandsUnknownVersion:
		'검증된 소스 코드에서 이 컨트랙트의 이름이 UniversalRouter라서 Uniswap의 명령 표로 읽었어요. 라우터 버전은 확인되지 않아서 모든 버전에 공통인 명령만 읽었어요. 이 코드가 Uniswap과 같은 방식으로 명령을 처리하는지는 여기서 확인하지 않았어요.',
	ForwardingRestsOnSignature:
		'{schema}. 이 설명은 컨트랙트가 시그니처대로 동작한다는 전제에 기대고 있어요. 실제로 무엇이 실행되는지는 코드가 정해요.',
	ForwardedDelegatecall:
		'{n}번째 호출은 {target} 주소의 코드를 delegatecall로 실행해요. 그 코드는 이 컨트랙트의 스토리지와 자산을 그대로 쓰며 실행되므로, 이 컨트랙트가 할 수 있는 일은 무엇이든 할 수 있어요.',
	ForwardedDelegatecallItself:
		'{n}번째 호출은 컨트랙트 자신을 delegatecall로 호출해요. 그 코드는 이 컨트랙트의 스토리지와 자산을 그대로 쓰며 실행되므로, 이 컨트랙트가 할 수 있는 일은 무엇이든 할 수 있어요.',
	V4ActionsByNameOnly: '{number}. {name}: 여기서는 단계의 인자를 디코딩하지 않았어요.',
	RouterCommandByte: '명령 {byte}',
	SchemaMulticall: 'multicall: 각 항목이 컨트랙트 자신을 호출해요',
	SchemaMulticallDeadline: '기한이 있는 multicall: 각 항목이 컨트랙트 자신을 호출해요',
	SchemaMulticallBlockHash: '블록 해시를 확인하는 multicall: 각 항목이 컨트랙트 자신을 호출해요',
	SchemaAggregate: 'Multicall aggregate: 각 항목이 저마다의 대상을 호출해요',
	SchemaTryAggregate: 'Multicall tryAggregate: 각 항목이 저마다의 대상을 호출해요',
	SchemaAggregate3: 'Multicall3 aggregate3: 각 항목이 저마다의 대상을 호출해요',
	SchemaAggregate3Value:
		'Multicall3 aggregate3Value: 각 항목이 저마다의 대상을 호출하고, 금액(value)도 함께 보내요',
	SchemaExecute: '스마트 계정 execute: 대상 하나를 호출하고, 금액(value)도 함께 보내요',
	SchemaExecuteBatch: '스마트 계정 executeBatch: 대상마다 호출 1건이에요',
	SchemaExecuteBatchValue:
		'스마트 계정 executeBatch: 대상마다 호출 1건이고, 금액(value)도 함께 보내요',
	SchemaExecuteBatchItems:
		'스마트 계정 executeBatch: 항목마다 호출 1건이고, 금액(value)도 함께 보내요',
	SchemaErc7579: 'ERC-7579 / ERC-7821 execute: 실행 모드에 따라 호출해요',
	SchemaSafeModule: 'Safe 모듈 실행: 모듈의 권한으로 Safe가 호출 1건을 실행해요',
	SchemaMultiSend: 'Safe MultiSend: 묶인 호출을 하나씩 차례로 실행해요',
	SchemaSafeExec: 'Safe execTransaction: 소유자 서명이 확인되면 Safe가 호출 1건을 실행해요',
	RequestText: '{text}',
	MessageMentions:
		'텍스트에 나오는 것: {what}. 메시지 서명만으로는 아무것도 옮겨지지 않아요. 검증하는 쪽이 이 서명으로 무엇을 할지는 요청만으로 알 수 없어요.',
	MentionsAddress: '주소',
	MentionsAmount: '금액',
	MentionsWording: '전송이나 승인을 뜻하는 표현',
	SiweFieldsRead:
		'이 메시지는 로그인 형식이에요. 아래에서 EIP-4361이 정한 순서대로 필드를 읽었어요. 메시지에 적힌 도메인은 서명을 요청한 사이트와 대조하지 않았어요(그 사이트는 지갑만 볼 수 있어요).',
	SiweFieldsNotRead:
		'첫 줄은 로그인 형식이지만, 그 뒤의 줄이 EIP-4361이 정한 순서가 아니어서 필드를 읽지 않았어요(2번째 줄에 계정, 3번째 줄은 빈 줄, 4번째 줄에 “URI: ”, 또는 한 줄짜리 설명과 빈 줄이 있으면 6번째 줄에 “URI: ”). 메시지에 적힌 도메인은 서명을 요청한 사이트와 대조하지 않았어요.',
	SiweDomainIsClaim:
		'메시지에는 {domain} 도메인에서 서명을 요청한다고 적혀 있어요. EIP-4361에서는 지갑이 이 도메인을 실제로 서명을 요청한 사이트와 대조하도록 정하고 있어요. Elume에서는 그 사이트를 볼 수 없어서, 이 도메인은 메시지에 적힌 내용일 뿐이에요.',
	AppDataNoDocumentZero: '없음: 해시가 0이 되는 문서는 없음',
	AppDataZeroIsEmpty:
		'읽을 문서가 없어요. CoW 서비스는 자체 관례에 따라 값이 0인 appData를 빈 문서로 취급해요(이 주문의 서명에서 알 수 있는 내용은 아니에요).',
	AppDataNotAtApi:
		'CoW API에 이 문서가 없어요. 주문의 app data는 보통 서명한 뒤 주문과 함께 API로 전달되고, 그 전까지는 서명을 요청한 페이지에 있어요. 위의 app data 칸에 붙여 넣을 수 있어요. 해시가 서명된 appData와 같으면 그 문서를 사용해요.',
	AppDataNoneAvailable:
		'해시가 서명된 appData와 같은 문서를 구하지 못했어요. 위의 app data 칸에 붙여 넣을 수 있어요. 해시가 서명된 appData와 같으면 그 문서를 사용해요.',
	AppDataHooksUndetermined:
		'{why} 해시가 서명된 appData와 같은 문서를 읽기 전까지는 훅(정산 전후에 실행되는 호출)과 파트너 수수료가 확인되지 않아요. 없다는 뜻은 아니에요.',
	AmountLargest: '무제한(uint{bits} 최댓값)',
	AmountUnlimitedInEffect: '{n}: 사실상 무제한(최소 단위 2^128 이상)',
	AmountRawUnread: '{n}(최소 단위, 토큰의 소수점 자릿수는 여기서 읽지 않음)',
	AmountInTokenUnits: '{amount}(최소 단위 {raw}, 토큰 컨트랙트가 답한 소수점 자릿수 {decimals})',
	TokenPerList:
		'{symbol}, 소수점 자릿수 {decimals}: 토큰을 읽기 전까지는 Elume 토큰 목록({issuer}) 기준',
	TokenSymbolDiffersFromList:
		'{address} 주소가 심볼로 답한 값: {own}. Elume 토큰 목록({issuer})에는 이 체인의 이 주소가 {symbol} 심볼로 올라 있어요.',
	AcceptsLessThanReturned:
		'이 호출의 {name} 값이 받는 토큰 기준의 수량이라면, {least}만 받아도 호출이 통과해요. 이번 실행에서 받은 수량: {returned}.',
	GrantNotNamed: '지정되지 않음',
	GrantFromTheStart: '처음부터(validAfter 0)',
	GrantBytes: '{n}바이트',
	GrantTheSigner: '서명자',
	GrantYes: '예',
	GrantNoRevoked: '아니요: 권한 철회',
	GrantTrue: '예',
	GrantFalse: '아니요',
	GrantExpiryZero: '기한 없음: expiry 0은 만료가 없다는 뜻',
	GrantExpirationZero: '승인이 설정되는 블록이 끝날 때(expiration 0)',
	GrantAddressTheSigner: '{address}(서명자)',
	GrantUniswapXReactor: '{address}(UniswapX {reactor})',
	GrantOfToken: '{token} 토큰 {amount}',
	GrantGivesAtFirstDecay: '{n}, 이후 감소 곡선을 따라 기본 수수료와 함께 변하며 최대치를 넘지 않음',
	GrantGivesAtFirstRising: '{n}, 경매가 진행되면서 최대치까지 올라감',
	GrantOutput: '{token} 토큰 최소 {amount}, 받는 주소 {to}',
	GrantOutputStarting: '{token} 토큰 최소 {amount}(시작값 {start}), 받는 주소 {to}',
	GrantAuction: '시작 {from}, 종료 {to}',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:{filler}만 체결 가능, 독점 종료: {until}|other:{filler}만 체결 가능, 기한: {until}}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler}, 독점 종료: {until}. 다른 체결자가 체결하려면 받는 항목마다 금액을 {bps}bp 더 지급해야 함|other:{filler}, 기한: {until}. 그 전에 다른 체결자가 체결하려면 받는 항목마다 금액을 {bps}bp 더 지급해야 함}',
	GrantCosigner:
		'{cosigner}: 주문이 체결될 때 경매 시간과 먼저 체결할 수 있는 쪽을 정하고, 금액을 서명자에게 더 유리한 쪽으로 바꿀 수 있음. 이 내용은 여기서 서명하는 데이터에 들어 있지 않음',
	GrantGasAdjustment:
		'기본 수수료에 따라 금액이 위 범위 안에서 조정됨(기준 기본 수수료: {wei} wei)',
	GrantValidationContract:
		'{address}: 체결할 때마다 먼저 심사하는 컨트랙트. 체결을 거부할 수는 있지만 토큰을 옮길 수는 없음',
	GrantSignedTransfer: '{token} 토큰 최대 {amount}',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector: '{n}바이트, 함수 셀렉터 {selector}',
	SafeDataShort: '{n}바이트(셀렉터보다 짧음)',
	SafeOperationInvalid: '{n}: 유효한 operation이 아님(0은 CALL, 1은 DELEGATECALL)',
	WhoeverExecutesIt: '누구든 실행하는 쪽',
	RefundAtLeastEth:
		'{wei} wei 이상의 ETH(baseGas × 가스 가격 = {wei} wei에 실행에 쓴 가스 × 가스 가격을 더한 금액. 실행자가 그 가스 가격을 낼 때 기준이며, 가스 가격은 실행자가 낸 가스 가격을 넘지 않음)',
	RefundAtLeastToken:
		'{token} 토큰 {n}(최소 단위) 이상(baseGas × 가스 가격 = {n}(최소 단위)에 실행에 쓴 가스 × 가스 가격을 더한 금액. 가스 가격은 실행자가 낸 가스 가격으로 제한되지 않음)',
	SafeRefundPaidTo: 'Safe가 {receiver}에게 지급: {refund}',
	SafePaysRefund:
		'실행하면 Safe 자금에서 {receiver}에게 가스비를 환급해요: {refund}. 호출이 실패해도 지급돼요.',
	SafePaysRefundNamed:
		'실행하면 Safe 자금에서 {receiver}에게 가스비를 환급해요: {refund}. 호출이 실패해도 지급돼요. 받는 주소가 트랜잭션에 지정되어 있어서, 누가 실행하든 그 주소로 지급돼요.',
	PaymentsToOthers:
		'대가 항목 {n}개가 주문자가 아닌 {to}에게 가요(수수료나 로열티가 이렇게 보이고, 대가를 다른 주소로 돌리는 주문도 이렇게 보여요).',
	RecipientOfItems: '{address}(항목 {n}개)',
	AllowanceEmptyReturn: '확인되지 않음: {token} 토큰이 승인 한도를 돌려주지 않음(빈 반환값)',
	BatchChangesSafe:
		'일괄 호출 중 {n|=1:하나가|other:여러 건이} Safe 자체의 {names} 함수를 호출해요. Safe를 누가 제어하는지, 또는 무엇이 Safe를 대신해 실행할 수 있는지가 바뀌어요.',
	BatchCall: '{to} 주소로 {op}',
	BatchCallWithValue: '{to} 주소로 {op}, {amount}({wei} wei)',
	BatchCallNoData: '{call}, 데이터 없음',
	BatchCallData: '{call}, 데이터 {n}바이트(셀렉터 {selector})',
	BatchCallDelegate:
		'{call}, 데이터 {n}바이트(셀렉터 {selector}): {to} 주소의 코드가 Safe 자체로서 실행되어(DELEGATECALL) Safe의 스토리지와 자산을 완전히 제어함. 이 셀렉터가 토큰 ABI에서 뜻하는 내용은 적용되지 않음',
	BatchCallDataSays: '{call}, 데이터 {n}바이트(셀렉터 {selector}): {effects}',
	SeaportFullOpen: '전체 체결만 가능, 누구나 체결 가능',
	SeaportPartialOpen: '부분 체결 가능, 누구나 체결 가능',
	SeaportFullRestrictedOfferer:
		'전체 체결만 가능, 제한됨: 주문자가 체결하거나 zone이 허락한 경우에만 체결(zone은 누구든 허락할 수 있음)',
	SeaportPartialRestrictedOfferer:
		'부분 체결 가능, 제한됨: 주문자가 체결하거나 zone이 허락한 경우에만 체결(zone은 누구든 허락할 수 있음)',
	SeaportFullRestrictedZone:
		'전체 체결만 가능, 제한됨: zone이 직접 체결하거나 zone이 허락한 경우에만 체결하며, 주문자의 체결도 마찬가지(zone은 누구든 허락할 수 있음)',
	SeaportPartialRestrictedZone:
		'부분 체결 가능, 제한됨: zone이 직접 체결하거나 zone이 허락한 경우에만 체결하며, 주문자의 체결도 마찬가지(zone은 누구든 허락할 수 있음)',
	SeaportContractOrder: '컨트랙트 주문',
	SeaportUnknownOrderType: '알 수 없음',
	SeaportNoConduit: '없음: Seaport가 항목을 직접 옮김',
	SeaportThroughConduit: '{key}: 항목이 이 conduit을 거쳐 옮겨짐',
	SeaportItemNative: '네이티브 코인(이더리움에서는 ETH)',
	SeaportItemCriteria: '{standard}, criteria 루트에 맞는 모든 토큰 ID',
	SeaportItemUnknown: '알 수 없는 항목 유형',
	SeaportWei: '{n} wei({eth})',
	SeaportAmountMoving: '시작 시 {start}, 종료 시 {end}(그 사이에 변함)',
	SeaportItem: '{kind}, 토큰 {token}, 수량 {amount}',
	SeaportItemId: '{kind}, 토큰 {token}, ID 또는 criteria {id}, 수량 {amount}',
	SeaportItemTo: '{kind}, 토큰 {token}, 수량 {amount}, 받는 주소 {to}',
	SeaportItemIdTo: '{kind}, 토큰 {token}, ID 또는 criteria {id}, 수량 {amount}, 받는 주소 {to}',
	CowSell: '매도',
	CowBuy: '매수',
	GrantQuoted: '{text}',
	CowProceedsOwner: '주문 소유자(receiver 0)',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{asset} 토큰 {amount}',
	OneInchProceedsMaker: '주문자(receiver 0)',
	OneInchNeverExpires: '만료 없음(expiration 0)',
	OneInchAnyoneFills: '누구나',
	OneInchOnlySuffix: '끝자리가 다음과 같은 주소만: {suffix}',
	GrantList: '{items}',
	OneInchNoPartialFills: '부분 체결 불가',
	OneInchMultipleFills: '여러 번 체결 가능',
	OneInchPreInteraction: '체결 전 인터랙션 호출',
	OneInchPostInteraction: '체결 후 인터랙션 호출',
	OneInchEpochManager: 'epoch 관리자 확인',
	OneInchHasExtension: '확장(extension) 있음',
	OneInchUsesPermit2: 'Permit2 사용',
	OneInchUnwrapsWeth: 'WETH 언랩',
	DisplayRows: '{rows}',
	DisplayRow: '{label}: {value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label}: {value}',
	EthStaysInAccount:
		'계정에 남음: 다른 주소가 보낸 1 ETH가 호출 뒤에도 그대로 있음(시험 호출로 확인)',
	EthRefusedByAccount:
		'거부됨: 계정이 위임 대상의 코드를 실행하면, 호출 데이터 없이 1 ETH를 이 계정으로 보내는 단순 전송이 실패함(시험 호출로 확인)',
	EthForwardedGone:
		'계정이 {delegate} 주소의 코드를 실행하면, 다른 주소가 보낸 1 ETH가 계정에 남지 않고 사라져요. 들어온 자금을 바로 빼내는 코드(스위퍼)가 이렇게 동작해요. 자금이 어디로 갈지 제어하는 쪽이 계정에 들어오는 것을 가져가요(시험 호출로 확인).',
	EthForwardedTo:
		'계정이 {delegate} 주소의 코드를 실행하면, 다른 주소가 보낸 1 ETH가 계정에 남지 않고 {to}에게 가요. 들어온 자금을 바로 빼내는 코드(스위퍼)가 이렇게 동작해요. 자금이 어디로 갈지 제어하는 쪽이 계정에 들어오는 것을 가져가요(시험 호출로 확인).',
	AddressGainedWei: '{address}(+{wei} wei)',
	AnotherAddress: '다른 주소',
	TokensLeaveAccount:
		'계정에 USDC, USDT, WETH가 어느 정도 있다고 가정하고 {delegate} 주소의 코드를 실행하게 하자, {callers}에서 계정을 호출했을 때 {symbols} 토큰이 계정에서 빠져나갔어요. 계정의 키가 없는 쪽도 계정이 가진 자산을 가져갈 수 있어요(시험 호출로 확인).',
	ControllerNamedByCode:
		'{delegate} 주소의 코드에 지정된 {controller} 주소가 계정의 서명 없이 {through} 함수를 통해 계정에서 ETH를 보내게 했어요. 계정이 {delegate} 주소의 코드를 실행하게 되면, {controller} 주소를 제어하는 쪽이 계정의 자산을 제어해요(시험 호출로 확인).',
	ControllerIsOwner:
		'계정이 소유자로 지정한 {controller} 주소가 계정의 서명 없이 {through} 함수를 통해 계정에서 ETH를 보내게 했어요. 계정이 {delegate} 주소의 코드를 실행하게 되면, {controller} 주소를 제어하는 쪽이 계정의 자산을 제어해요(시험 호출로 확인).',
	OrdersRefused:
		'거부됨: 계정이 아닌 주소가 {tried} 함수를 통해 1 wei를 보내라고 요청해도 계정이 보내지 않음(시험 호출로 확인, 다른 함수와 호출자는 시험하지 않음)',
	OrdersRefusedNamed:
		'거부됨: 계정이 아닌 주소가 {tried} 함수를 통해 1 wei를 보내라고 요청해도 계정이 보내지 않음. 위임 대상의 코드에 지정된 주소 {n}개가 요청해도 마찬가지(시험 호출로 확인, 다른 함수와 호출자는 시험하지 않음)',
	AnyoneMakesSend:
		'계정이 아닌 주소가 키나 서명 없이 {through} 함수를 통해 계정에서 ETH를 보내게 했어요. {delegate} 주소에 위임되면 이 계정의 자산은 누구나 가져갈 수 있어요(시험 호출로 확인).'
} satisfies Partial<Record<MsgKey, Template>>;
