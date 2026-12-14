/**
 * The core's messages, signature: each id's Korean template. Spread into `KO` (`../ko.ts`), whose
 * `satisfies Templates` keeps every id worded. This file is the Korean writer's alone
 * (docs/locales.md).
 *
 * No particle that depends on the final sound follows a slot: a head noun carries it
 * (「{spender} 주소가」「{token} 토큰에서」), or the value stands after a label (「다음 논스: {nonce}」).
 * A bracket after a slot belongs to the noun before it (「이 서명(논스 {signed})은」).
 * EIP-3009 transfer authorization = 「전송 서명」, EIP-7702 authorization = 「위임 서명」 (승인 is the token allowance).
 */
import type { MsgKey, Template } from '../types.ts';

export const KO_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: '올바른 JSON이 아니에요.',
	SigWhoSignsIt:
		'요청에 서명자가 나와 있지 않아서, 서명자가 이 토큰이나 주문의 주인인지, 대금이 서명자에게 가는지는 여기서 확인할 수 없어요.',
	SigNoPracticalDeadline: '논스가 사용되기 전까지는 언제든 이 서명을 제출할 수 있어요.',
	SigWhichTokenThisIs:
		'토큰의 이름, 심볼, 소수점 자릿수는 여기서 읽지 않았어요. 금액은 최소 단위로 표시돼요.',
	SigWhetherTheNonceIsCurrent:
		'이 서명은 토큰에 기록된 소유자의 논스가 서명된 논스와 같을 때만 쓸 수 있어요. 여기서는 그 논스를 읽지 않았어요.',
	SigWhoTheSpenderIs:
		'승인 대상이 알려진 컨트랙트인지, 누군가의 계정인지는 여기서 확인하지 않았어요.',
	SigNoPracticalDeadline2: '이 전송 서명은 사용되거나 취소되기 전까지 언제든 제출할 수 있어요.',
	SigWhetherTheTokenHonoursThis:
		'검증 주소에 있는 컨트랙트가 EIP-3009를 명세대로 구현했는지는 그 컨트랙트의 코드가 정해요.',
	SigDataMayBeAHash:
		'안쪽 메시지는 32바이트예요. 무엇이든(트랜잭션, 다른 메시지) 그 해시일 수 있고, 무엇의 해시인지는 요청에 나와 있지 않아요.',
	SigWhatTheInnerMessageIs:
		'바이트는 위에 표시돼 있어요. 그 의미는 요청한 쪽이 정하며, 여기서는 해석하지 않아요.',
	SigNoDeadline: 'expiry 0: 논스가 사용되기 전까지는 언제든 이 서명을 제출할 수 있어요.',
	SigWhichTokenThisIs2: '토큰의 이름과 심볼은 여기서 읽지 않았어요.',
	SigWhetherTheNonceIsCurrent2: '토큰에 기록된 보유자의 논스는 여기서 읽지 않았어요.',
	SigWhetherPermit2MayMoveTheseTokens:
		'Permit2는 서명자가 그 토큰에서 Permit2를 승인해 둔 경우(ERC-20 승인 한도)에만 토큰을 옮길 수 있어요. 여기서는 그 승인을 읽지 않았어요.',
	SigWhetherTheNoncesAreCurrent:
		'서명된 각 논스는 이 소유자, 토큰, 승인 대상에 대한 Permit2의 현재 논스와 같아야 해요. 여기서는 읽지 않았어요.',
	SigWhichTokensTheseAre:
		'이름, 심볼, 소수점 자릿수는 여기서 읽지 않았어요. 금액은 최소 단위로 표시돼요.',
	SigWhetherPermit2MayMoveTheseTokens2:
		'Permit2는 서명자가 그 토큰에서 Permit2를 승인해 둔 경우에만 토큰을 옮길 수 있어요. 여기서는 읽지 않았어요.',
	SigWhetherTheNonceIsUnused:
		'Permit2의 논스는 순서와 상관없이 한 번만 쓸 수 있어요. 이 논스가 이미 쓰였는지는 여기서 읽지 않았어요.',
	SigNothingGuaranteedInReturn:
		'서명자가 받는 항목의 최소 수량이 모두 0이에요. 체결될 때 서명자가 아무것도 받지 못할 수 있어요.',
	SigWhetherPermit2MayMoveTheseTokens3:
		'Permit2는 스왑하는 쪽이 그 토큰에서 Permit2를 승인해 둔 경우에만 토큰을 옮길 수 있어요. 여기서는 읽지 않았어요.',
	SigWhoOwnsTheSafe: '서명자가 소유자인지, Safe의 필요 서명 수가 몇인지는 여기서 읽지 않았어요.',
	SigWhetherTheNonceIsCurrent3:
		'Safe의 현재 논스는 여기서 읽지 않았어요. 서명된 논스가 아직 차례가 오지 않은 값이라면, 이 서명은 나중에도 실행에 쓰일 수 있어요.',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'DELEGATECALL로 실행되는 코드는 Safe 자체로서 동작해요. 시뮬레이션은 한 블록의 상태에서 이 코드를 한 번 실행할 뿐이에요. 다른 상태에서, 또는 나중에 이 코드가 바꿔 놓은 것을 통해 무엇을 하는지는 알 수 없어요.',
	SigNothingComesBackToTheOfferer:
		'주문자에게 지급되는 대가 항목이 없어요. 주문을 체결하는 쪽이 제시된 항목을 가져가고, 지급되는 것은 모두 다른 쪽에게 가요.',
	SigWhatTheItemsAreWorth:
		'가격은 여기서 알 수 없어요. 주문이 내주는 것과 주문자에게 돌아오는 것을 비교해 보세요.',
	SigWhichTokenIdsACriteriaItemCovers:
		'criteria 항목은 Merkle 루트에 포함된 모든 토큰 ID에 해당해요(루트가 0이면 모든 ID). 어떤 ID인지는 여기서 확인할 수 없어요.',
	SigWhetherTheCounterIsCurrent:
		'Seaport에 기록된 주문자의 카운터는 여기서 읽지 않았어요. 주문자가 카운터를 올리면 이 주문이 취소돼요.',
	SigWhetherTheItemsCanMove:
		'Seaport(또는 conduit)가 제시된 각 토큰을 옮기려면 주문자의 승인이 필요해요. 여기서는 읽지 않았어요.',
	SigWhatTheAppDataSays:
		'App data는 체인 밖에 보관된 문서의 해시예요. 이 문서에는 정산 전후에 실행되는 훅과 파트너 수수료가 들어 있을 수 있어요. 그 내용은 여기서 계산한 해시가 서명된 값과 같은 문서에서만 읽어요(app data 항목 참고).',
	SigWhetherTheTokensCanMove:
		'정산하려면 소유자가 매도 토큰을 CoW Protocol의 vault relayer에 승인해 둬야 해요. 여기서는 읽지 않았어요.',
	SigTheOrderNeverExpires: 'maker traits에 만료 시각이 설정되어 있지 않아요.',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'이 주문에는 확장(extension)이나 인터랙션 호출이 들어 있어요(salt에 반영됨). 무엇을 하는지는 여기서 해석하지 않아요.',
	SigWhetherTheTokensCanMove2:
		'라우터가 주문자의 자산(makerAsset)을 옮기려면 주문자의 승인이 필요해요. 여기서는 읽지 않았어요.',
	UnlimitedPermit2Allowance:
		'{spender} 주소가 승인이 만료될 때까지 언제든 서명자가 가진 {token} 토큰을 전부 옮길 수 있게 돼요.',
	AllowanceLastsUntil:
		'{until|TimeNeverLargest:{token} 토큰 승인은 만료되지 않아요. 만료 설정: {until}.|other:{token} 토큰 승인의 유효 기한: {until}.}',
	SpenderCouldTakeAllOwners:
		'{spender} 주소가 소유자의 토큰을 지금 가진 것과 앞으로 받을 것까지 전부 옮길 수 있게 돼요.',
	SpenderCouldTakeAllHolders:
		'{spender} 주소가 보유자의 토큰을 지금 가진 것과 앞으로 받을 것까지 전부 옮길 수 있게 돼요.',
	DelegatecallRunsAsSafe:
		'{to} 주소의 코드가 Safe 자체로서 실행되어, Safe의 스토리지와 자산을 완전히 제어하게 돼요.',
	DelegatecallReadsAsTokenCall:
		'데이터는 {name} 호출이라 평범한 토큰 호출처럼 보여요. 하지만 DELEGATECALL이라서 실행되는 것은 {to} 주소의 코드이고, Safe로서 실행돼요. 함수 이름과 상관없이 그 코드는 Safe의 스토리지(소유자, 구현 컨트랙트)를 고쳐 쓰거나 Safe의 자산을 옮길 수 있어요.',
	ChangesTheSafeItself:
		'이 트랜잭션은 Safe 자체의 {name} 함수를 호출해요. Safe를 누가 제어하는지, 또는 무엇이 Safe를 대신해 실행할 수 있는지가 바뀌어요.',
	OneOwnerAlone:
		'이 호출은 Safe의 필요 서명 수를 1로 정해요. 그 뒤로는 소유자 한 명이 혼자서 Safe로 무엇이든 실행할 수 있어요.',
	OneOwnerAloneAdded:
		'이 호출은 Safe의 필요 서명 수를 1로 정해요. 그 뒤로는 이 호출로 추가되는 소유자({added})를 포함해 소유자 한 명이 혼자서 Safe로 무엇이든 실행할 수 있어요.',
	TokenSymbolDecimals: '{symbol}, 소수점 자릿수 {decimals}',
	TokenSymbolNoDecimals: '{symbol}(소수점 자릿수 응답 없음)',
	TokenNoSymbolDecimals: '심볼 응답 없음, 소수점 자릿수 {decimals}',
	TokenAnswersNeither: 'symbol()과 decimals() 모두 응답 없음: 토큰이 아닐 수 있음',
	AddressNamed: '{address}({name})',
	FormatIs: '{format}',
	AmountUnlimited: '무제한',
	RawUnitsParen: '{n}(최소 단위)',
	AmountAtBlock: '블록 {block} 기준 {amount}',
	SignedIsWholeBalance: '서명된 금액이 블록 {block} 기준 지급인이 가진 이 토큰의 잔액 전체와 같음',
	BalanceUndetermined: '확인되지 않음: 토큰이 balanceOf에 응답하지 않음',
	AuthorizationStateUnused:
		'블록 {block} 기준 미사용: authorizationState가 false라서, 토큰은 이 전송 서명을 한 번 받아들일 수 있음',
	AuthorizationStateUsed:
		'블록 {block} 기준 authorizationState가 true예요. 이 논스는 이미 사용되었거나 취소되어, 토큰이 더 이상 이 서명을 받아들이지 않아요.',
	AuthorizationStateUnanswered:
		'컨트랙트가 authorizationState(authorizer, nonce)에 응답하지 않아요. 이 전송 서명이 사용되었는지는 확인할 수 없고, 컨트랙트가 EIP-3009를 구현하지 않았을 수도 있어요.',
	TokenNonceCurrent: '현재 값: {nonce}, 토큰이 다음으로 기대하는 논스',
	TokenNonceUsed:
		'토큰이 기대하는 다음 논스: {nonce}. 이 서명의 논스({signed})는 이미 사용되어, 더 이상 제출할 수 없어요.',
	TokenNonceLater:
		'토큰이 기대하는 다음 논스: {nonce}. 이 서명(논스 {signed})은 앞선 논스가 모두 사용된 뒤에야 쓸 수 있어요.',
	TokenNonceUnanswered:
		'컨트랙트가 nonces(owner)에 응답하지 않아요. 이 Permit 방식을 구현하지 않았을 수 있어요.',
	DomainMatches:
		'컨트랙트 자체의 {getter} 값과 일치: 요청이 서명하는 도메인이 이 컨트랙트가 확인하는 도메인과 같음(체인을 고정하는지는 위에 적힌 도메인 내용에 따름)',
	DomainDiffers:
		'컨트랙트의 {getter} 값({theirs})이 요청으로 계산한 값({computed})과 달라요. 이 요청에 대한 서명은 그 컨트랙트에서 검증되지 않아요(이름, 버전, 체인 또는 컨트랙트가 다름).',
	DomainUnanswered: '컨트랙트가 {getter}에 응답하지 않아요.',
	Permit2NotApproved:
		'서명자가 {token} 토큰에서 Permit2를 승인하지 않았어요. 이 토큰에서 Permit2를 승인하는 트랜잭션을 보내기 전까지는 이 서명으로 그 토큰을 옮길 수 없어요.',
	NonceCurrent: '현재 값: {nonce}',
	NonceUnused: '미사용',
	Permit2NonceUsed:
		'{who}에서 이 토큰과 승인 대상에 대해 기대하는 논스: {nonce}. 서명된 논스({signed})는 더 이상 쓸 수 없어요.',
	Permit2NonceLater: '{who}에서 기대하는 논스: {nonce}. 서명된 논스({signed})는 아직 쓸 수 없어요.',
	Permit2NonceMarkedUsed: '{who}에서 이 서명의 논스를 사용됨으로 표시했어요. 더 이상 쓸 수 없어요.',
	SignerNotSafeOwner: '{signer} 주소는 Safe 소유자가 아니에요. Safe는 이 서명을 인정하지 않아요.',
	NoGetOwners: '검증 컨트랙트가 getOwners()에 응답하지 않아요.',
	SafeThresholdNeeded: '서명 {n}개 필요',
	SafeNonceCurrent: '현재 값: {nonce}, 다음에 실행할 트랜잭션',
	SafeNonceAlreadyUsed:
		'Safe의 논스: {nonce}. 논스 {signed} 트랜잭션은 이미 실행되어, 이 트랜잭션은 더 이상 실행할 수 없어요.',
	SafeNonceLater:
		'Safe의 논스: {nonce}. 이 트랜잭션(논스 {signed})은 앞선 트랜잭션이 실행된 뒤에야 실행할 수 있어요.',
	NftNotOfferers:
		'{collection} #{id} 소유자는 주문자가 아닌 {owner} 주소예요. 그 상태가 계속되는 동안에는 주문을 체결할 수 없어요.',
	OperatorMayMoveItems: '오퍼레이터 {operator}: 주문자가 가진 이 컬렉션의 항목을 옮길 수 있음',
	OperatorNotApproved:
		'주문자가 {collection} 컬렉션에서 오퍼레이터 {operator}에게 승인하지 않았어요. 승인하기 전까지는 제시된 항목을 옮길 수 없어서, 지금 상태로는 주문을 체결할 수 없어요.',
	OperatorUnanswered:
		'{collection} 컬렉션이 isApprovedForAll에 응답하지 않아요. 항목을 옮길 수 있는지는 알 수 없어요.',
	SeaportCancelled:
		'주문자의 카운터({counter})가 서명된 값({signed})과 달라요. Seaport는 이 주문을 더 이상 받아들이지 않아요.',
	NoGetCounter: '검증 컨트랙트가 getCounter()에 응답하지 않아요.',
	PartyNoCode: '{address}: 블록 {block} 기준 코드 없음',
	PartyNoCodeSigner: '{address}: 블록 {block} 기준 코드 없음(서명자)',
	PartyDelegated: '{address}: {delegate} 주소에 위임(EIP-7702)된 계정',
	PartyContract: '{address}: 컨트랙트(코드 {bytes}바이트)',
	CodeIsPublishedHere: '{name}: 공개된 {kind} 배포({address})와 코드가 같고, 바로 그 주소임',
	CodeIsPublishedElsewhere:
		'{name}: 공개된 {kind} 배포({address})와 코드가 같지만, 이 주소에 다시 배포된 것',
	DeadlineInDays: '블록 {block} 시각({time}, 온체인에서 읽음)부터 약 {days}일',
	DeadlineUnderADay: '블록 {block} 시각({time}, 온체인에서 읽음)부터 하루 미만',
	WhatIsSignedUndetermined:
		'확인되지 않음: 내보낸 데이터에 어느 체인의 어느 Safe인지 나와 있지 않은데({fields} 없음), 소유자가 서명하는 다이제스트는 이 둘을 모두 넣어 계산해요.',
	FieldsNotSigned:
		'어떤 타입에도 선언되지 않은 필드 {n}개: {fields}. 서명 대상에는 포함되지 않지만, 사이트 화면에는 표시될 수 있어요.',
	FormatNotRecognized:
		'이 서명으로 무엇이 허용되는지는 {contract} 주소의 코드가 정해요. 메시지 필드는 위에 표시돼 있지만, 그 의미는 여기서 해석하지 않아요.',
	FormatNotRecognizedNoContract:
		'이 서명으로 무엇이 허용되는지는 서명을 확인하는 컨트랙트의 코드가 정해요. 메시지 필드는 위에 표시돼 있지만, 그 의미는 여기서 해석하지 않아요.',
	DomainNoChainId:
		'도메인에 chainId가 없어서, 검증 컨트랙트가 이 도메인을 받아들이는 모든 체인에서 같은 서명이 유효해요.',
	DomainChainNotSigned:
		'도메인에 체인이 적혀 있지만 타입에 chainId가 없어서, 체인은 서명에 포함되지 않아요. 검증 컨트랙트가 이 도메인을 받아들이는 모든 체인에서 같은 서명이 유효해요.',
	OrderBuysPaidElsewhere: '이 주문으로 사는 것은 서명자가 아닌 {receiver} 주소로 가요.',
	OrderReceivesPaidElsewhere: '이 주문으로 받는 것은 서명자가 아닌 {receiver} 주소로 가요.',
	LibraryMultiSendCallOnly:
		'대상 주소의 코드는 {name} 라이브러리예요(코드 해시가 safe-deployments에 공개된 값과 같아요). Safe에서 DELEGATECALL로 호출하도록 공개한 라이브러리로, 일괄 호출을 하나씩 차례로 Safe에서 실행하고, 그중 하나라도 DELEGATECALL이면 일괄 호출 전체를 거부해요. Safe로서 실행되므로, 이 코드가 하는 일은 Safe가 직접 하는 일이에요.',
	LibraryMultiSend:
		'대상 주소의 코드는 {name} 라이브러리예요(코드 해시가 safe-deployments에 공개된 값과 같아요). Safe에서 DELEGATECALL로 호출하도록 공개한 라이브러리로, 일괄 호출을 하나씩 차례로 Safe에서 실행해요. Safe로서 실행되므로, 이 코드가 하는 일은 Safe가 직접 하는 일이에요.',
	LibrarySignMessageLib:
		'대상 주소의 코드는 {name} 라이브러리예요(코드 해시가 safe-deployments에 공개된 값과 같아요). Safe에서 DELEGATECALL로 호출하도록 공개한 라이브러리로, Safe의 스토리지에 메시지를 Safe가 서명한 것으로 표시해요(EIP-1271 확인용). Safe로서 실행되므로, 이 코드가 하는 일은 Safe가 직접 하는 일이에요.',
	LibraryCreateCall:
		'대상 주소의 코드는 {name} 라이브러리예요(코드 해시가 safe-deployments에 공개된 값과 같아요). Safe에서 DELEGATECALL로 호출하도록 공개한 라이브러리로, Safe를 배포자로 해서 컨트랙트를 배포해요. Safe로서 실행되므로, 이 코드가 하는 일은 Safe가 직접 하는 일이에요.',
	LibrarySafeMigration:
		'대상 주소의 코드는 {name} 라이브러리예요(코드 해시가 safe-deployments에 공개된 값과 같아요). Safe에서 DELEGATECALL로 호출하도록 공개한 라이브러리로, Safe를 공개된 다른 Safe 싱글톤으로 바꾸고 폴백 핸들러를 설정할 수도 있어요. Safe로서 실행되므로, 이 코드가 하는 일은 Safe가 직접 하는 일이에요.',
	LibrarySafeToL2Migration:
		'대상 주소의 코드는 {name} 라이브러리예요(코드 해시가 safe-deployments에 공개된 값과 같아요). Safe에서 DELEGATECALL로 호출하도록 공개한 라이브러리로, Safe를 같은 싱글톤의 L2 버전으로 바꿔요. Safe로서 실행되므로, 이 코드가 하는 일은 Safe가 직접 하는 일이에요.',
	LibraryWithBatch:
		'{library} 일괄 호출에는 호출 {n}건이 있고, DELEGATECALL은 없어요. 각 호출이 무엇을 하는지는 시뮬레이션에서 보여 줘요.',
	UnlimitedPermit2Expired:
		'이 서명은 {token} 토큰에 대해 무제한 승인을 주지만, 그 승인은 읽은 블록보다 앞선 {at}에 만료됐어요. 이 승인으로는 누구도 아무것도 옮길 수 없어요.',
	GrantHolds: '{meaning} 이 설명은 다음을 전제로 해요: {rests}.',
	GrantMeansPermit:
		'이 서명을 가진 사람은 누구나 이 서명을 토큰 컨트랙트에 제출할 수 있어요. 제출하면 {owner} 주소의 토큰에 대한 {spender} 주소의 승인 한도가 {unlimited|true:무제한으로|false:{amount}(최소 단위)로} 설정돼요(기존 승인 한도는 대체돼요). 이후 승인 대상은 언제든 그 한도까지 토큰을 옮길 수 있어요. 승인 자체는 만료되지 않고, 기한은 서명을 제출할 수 있는 시점만 제한해요.',
	GrantMeansTransferAuth:
		'{receive|true:{to} 주소(받는 사람, receiveWithAuthorization 호출자)만|false:이 서명을 가진 사람은 누구나} 이 서명을 토큰 컨트랙트에 제출할 수 있고, 그러면 토큰 컨트랙트가 {unlimited|true:무제한 수량의|false:{amount}(최소 단위)의} 토큰을 {from} 주소에서 {to} 주소로 한 번 옮겨요. 그 뒤 이 논스는 사용된 상태가 돼요. 제출은 “사용 가능 시점(이 시각 이후)”의 시각이 지난 뒤, “사용 기한(이 시각 이전)”의 시각 전에만 할 수 있어요.',
	GrantMeansSafeMessage:
		'Safe(주소: {safe})의 소유자 중 필요 서명 수만큼이 이 메시지에 서명하면, 그 Safe는 ERC-1271 isValidSignature에 안쪽 메시지를 Safe가 서명한 것으로 응답해요. 그 메시지에 대한 Safe의 서명을 받아들이는 컨트랙트는 그에 따라 동작해요. 안쪽 메시지가 무슨 뜻인지는 이 메시지에 나와 있지 않아요.',
	GrantMeansAuthority:
		'이 서명을 가진 사람은 누구나 이 서명을 컨트랙트(주소: {at}, 함수: {function})에 제출할 수 있고, 그러면 {who} 주소가 그곳에서 {signer|true:서명자를|false:{owner} 주소를} 대신해 행동할 수 있게 돼요: {scope}',
	GrantMeansAuthorityRevoked:
		'이 서명을 가진 사람은 누구나 이 서명을 컨트랙트(주소: {at}, 함수: {function})에 제출할 수 있고, 그러면 {who} 주소가 그곳에서 {signer|true:서명자를|false:{owner} 주소를} 대신해 행동할 권한이 철회돼요.',
	ScopeComet:
		'Compound III(Comet. allowBySig는 확장 컨트랙트 CometExt에 있음)에서 대리인은 이 계정의 기본 자산과 담보를 인출하고 옮길 수 있으며, 이 계정의 담보로 대출할 수 있어요(Comet의 hasPermission).',
	ScopeMorpho:
		'Morpho Blue에서 권한을 받은 주소는 이 계정을 대신해 인출, 대출, 담보 인출을 할 수 있어요(Morpho의 _isSenderAuthorized).',
	ScopeAave:
		'Aave V3에서 위임받은 쪽은 서명된 금액까지 위임한 쪽의 신용으로 대출할 수 있어요(신용 위임). 부채는 위임한 쪽이 져요.',
	GrantMeansCancelAuth:
		'이 서명을 가진 사람은 누구나 이 서명을 토큰 컨트랙트에 제출할 수 있고, 그러면 토큰 컨트랙트가 {authorizer} 주소가 이 논스로 만든 전송 서명을 사용된 것으로 표시해요. 그 전송 서명은 더 이상 제출할 수 없어요.',
	GrantMeansDaiAllowed:
		'이 서명을 가진 사람은 누구나 이 서명을 토큰 컨트랙트에 제출할 수 있어요. 제출하면 {holder} 주소의 토큰에 대한 {spender} 주소의 승인 한도가 uint256 최댓값(무제한)으로 설정되고, 승인 대상은 언제든 이 한도를 쓸 수 있어요.',
	GrantMeansDaiRevoked:
		'이 서명을 가진 사람은 누구나 이 서명을 제출해 {holder} 주소의 토큰에 대한 {spender} 주소의 승인 한도를 0으로 만들 수 있어요.',
	GrantMeansPermit2Allowance:
		'이 서명을 가진 사람은 누구나 서명의 기한까지 이 서명을 Permit2에 제출할 수 있어요. 그러면 Permit2는 승인이 만료될 때까지 {spender} 주소가 Permit2를 거쳐 서명자의 {token} 토큰을 {unlimited|true:한도 없이|false:최대 {amount}(최소 단위)까지} 옮길 수 있게 해요. 옮길 때마다 승인 한도가 줄어들어요{largest|true:(단, 무제한 한도는 줄어들지 않아요)|false:}.',
	GrantMeansPermit2Transfer:
		'{spender} 주소만 기한까지 이 서명을 한 번 사용해, 서명자의 {token} 토큰을 {unlimited|true:한도 없이|false:최대 {amount}(최소 단위)까지} 자신이 고른 주소로 옮길 수 있어요. 받는 주소는 서명한 내용에 포함되지 않아요.',
	GrantMeansUniswapXRejected:
		'리액터는 서명된 그대로의 이 주문을 거부해요: {reasons}. 리액터가 이 서명을 쓸 수 없으므로, 이 서명으로 옮겨지는 것은 없어요.',
	GrantMeansUniswapX:
		'주문 기한까지 체결자는 리액터를 통해 이 주문을 한 번 체결할 수 있어요. 리액터는 Permit2를 거쳐 {swapper} 주소에서 {token} 토큰을 {unlimited|true:한도 없이|false:최대 {amount}(최소 단위)까지} 가져와 체결자에게 주고, 체결자는 같은 트랜잭션 안에서 다음을 지급해야 해요: {pays}. 출력 중 하나라도 모자라면 체결 전체가 실패해요. 이 범위 안에서 금액은 체결 시점{cosigner|true:과 공동 서명자|false:}에 따라 달라져요.',
	UniswapXPays:
		'{to} 주소에 {token} 토큰 {unlimited|true:무제한 수량|false:최소 {amount}(최소 단위)}',
	UniswapXPaysNothing: '없음(주문에 출력이 없음)',
	UxRejectInputAbove: '입력의 시작 금액이 종료 금액보다 큼(IncorrectAmounts)',
	UxRejectOutputBelow: '어떤 출력의 시작 금액이 종료 금액보다 작음(IncorrectAmounts)',
	UxRejectBothDecay: '입력과 어떤 출력이 모두 감쇠함(InputAndOutputDecay)',
	UxRejectEndBeforeStart: '감쇠가 시작되기 전에 끝남(OrderEndTimeBeforeStartTime)',
	UxRejectDeadlineBeforeEnd: '기한이 감쇠가 끝나기 전임(DeadlineBeforeEndTime)',
	UxRejectCurve: '점이 16개를 넘는 감쇠 곡선이 있음(InvalidDecayCurve)',
	UxRejectReactor: '주문에 적힌 리액터가 승인 대상이 아니라 {reactor} 주소임(InvalidReactor)',
	UxRejectToken: '서명된 전송은 {signed} 토큰이라 주문의 입력({input} 토큰)과 다름',
	UxRejectAmount:
		'서명된 전송은 최대 {signed}(최소 단위)라 주문의 최대 입력({input}, 최소 단위)과 다름',
	UxRejectNonce: '서명된 논스가 주문의 논스와 다름',
	UxRejectDeadline: '서명된 기한이 주문의 기한과 다름',
	UxRejectedNotFillable:
		'{reasons}. 주문에 보이는 내용은 실제로 실행될 수 있는 내용이 아니에요. 리액터는 주문으로 전송을 구성해 검사하므로, 이 서명은 이 주문에 쓸 수 없어요.',
	GrantMeansSafeTx:
		'이 서명은 이 트랜잭션 자체(이 논스)에 대한 소유자 한 명의 동의예요. 동의한 소유자가 충분해지면(Safe의 필요 서명 수) 누구나 이 트랜잭션을 실행할 수 있고, 그러면 Safe가 {to} 주소를 {data|true:위의 데이터와 함께 |false:}{delegate|true:DELEGATECALL로 호출해요|false:호출해요}{paid|true:. 그다음 {receiver}에게 가스비를 환급해요: {refund}|false:}.',
	GrantMeansSeaportRestricted:
		'{offerer|true:주문자|false:zone 자체}, 또는 {zone} zone 주소가 허용한 상대는 주문이 유효한 동안 이 주문을 체결할 수 있고(제한된 주문: Seaport가 정의한 FULL_RESTRICTED와 PARTIAL_RESTRICTED), 주문자가 내주는 항목을 모두 받아요. 단, 각 지급 항목이 같은 체결 안에서 각자의 받는 사람에게 지급되어야 해요.',
	GrantMeansSeaportOpen:
		'주문이 유효한 동안 이 주문을 체결하는 사람은(누구나 가능: 주문 유형에 제한이 없음) 주문자가 내주는 항목을 모두 받아요. 단, 각 지급 항목이 같은 체결 안에서 각자의 받는 사람에게 지급되어야 해요.',
	GrantMeansCowSell:
		'주문이 만료될 때까지 솔버는 이 주문을 정산할 수 있어요. {sell} 토큰 최대 {sell_amount}(최소 단위, 수수료 최대 {fee} 별도)를 매도하고, 그 대가인 {buy} 토큰 최소 {buy_amount}(최소 단위)는 {owner|true:주문 소유자에게|false:{to} 주소로} 지급돼요.',
	GrantMeansCowBuy:
		'주문이 만료될 때까지 솔버는 이 주문을 정산할 수 있어요. {buy} 토큰 정확히 {buy_amount}(최소 단위)를 매수해 {owner|true:주문 소유자에게|false:{to} 주소로} 지급하고, 그 대가로 {sell} 토큰 최대 {sell_amount}(최소 단위, 수수료 최대 {fee} 별도)를 내줘요.',
	GrantMeansCowKindUnknown:
		'주문 종류: {kind}. sell도 buy도 아니어서 정산 컨트랙트가 이 주문을 거부해요.',
	GrantMeansOneInchExtension:
		'이 주문을 체결할 수 있는 쪽(위 참고)은 만료 전까지 체결하는 쪽의 자산을 내주고 주문자의 자산을 가져갈 수 있어요. 이 주문에는 확장 기능이 있고 확장 기능은 금액을 바꿀 수 있으므로, 서명된 교환 비율은 한도가 되지 않아요(아래 참고).',
	GrantMeansOneInch:
		'이 주문을 체결할 수 있는 쪽(위 참고)은 만료 전까지 서명된 교환 비율로 체결하는 쪽의 자산을 내주고 주문자의 자산을 가져갈 수 있어요. 주문이 부분 체결을 금지하지 않는 한, 부분 체결은 비례하는 만큼 가져가요.',
	RestsEip2612: '토큰이 EIP-2612를 명세대로 구현함',
	RestsEip3009: '토큰이 EIP-3009를 명세대로 구현함',
	RestsSafeFallbackHandler: 'Safe의 폴백 핸들러가 Safe에서 공개한 CompatibilityFallbackHandler임',
	RestsPublishedSource: '컨트랙트가 공개된 소스 코드대로 이 기능을 구현함',
	RestsDaiPermit:
		'토큰이 DAI의 permit을 구현함(allowed: uint256 최댓값, 아니면 0. expiry 0: 만료 없음)',
	RestsPermit2Allowance: '검증 컨트랙트가 공개된 Permit2(AllowanceTransfer)임',
	RestsPermit2Signature: '검증 컨트랙트가 공개된 Permit2(SignatureTransfer)임',
	RestsNotPermit2: '검증 컨트랙트가 Permit2처럼 동작함(여기서는 그렇지 않음, “잠재적 위험” 참고)',
	RestsUniswapX:
		'승인 대상이 공개된 UniswapX {reactor} 컨트랙트이고, UniswapX가 체인 {chain}에 대해 공개한 주소에 있음(Elume 목록 기준. 그 주소의 코드가 이 리액터인지는 여기서 확인하지 않음){canonical|true:|false:, 그리고 검증 컨트랙트가 Permit2처럼 동작함(여기서는 그렇지 않음, “잠재적 위험” 참고)}',
	RestsSafeVersion: '검증 주소의 Safe가 공개된 Safe 1.1.1 이상 버전임',
	RestsSeaport: '검증 컨트랙트가 공개된 Seaport임',
	RestsNotSeaport: '검증 컨트랙트가 Seaport처럼 동작함(여기서는 그렇지 않음, “잠재적 위험” 참고)',
	RestsCow: '검증 컨트랙트가 공개된 CoW Protocol 정산 컨트랙트(GPv2Order)임',
	RestsNotCow:
		'검증 컨트랙트가 CoW Protocol 정산 컨트랙트처럼 동작함(여기서는 그렇지 않음, “잠재적 위험” 참고)',
	RestsOneInch:
		'검증 컨트랙트가 1inch 라우터이고, 그 maker traits가 프로토콜이 공개한 MakerTraitsLib에 적힌 대로 배치됨(소스 코드에서 읽은 것이며, 배포된 코드와 대조하지 않음)',
	RestsNotOneInch:
		'검증 컨트랙트가 1inch 라우터처럼 동작함(여기서는 그렇지 않음, “잠재적 위험” 참고)',
	OrderPaysTheOfferer:
		'이 주문은 {n}개 항목을 내주고, 서명된 대로라면 주문자에게 지급하는 것: {back}. 가격은 여기서 알 수 없어요. 이 항목들의 가치와 이 금액을 비교해 보세요.',
	SigDeadlineFarOff:
		'이 서명의 기한: {time}. 그때까지는 논스가 사용되지 않는 한 언제든 제출할 수 있어요.',
	CancelPermitNonce:
		'제출되기 전까지 이 서명은 기한까지 사용할 수 있어요. 승인 한도를 0으로 바꿔도 취소되지 않아요. 소유자의 permit 논스가 그대로라서 이후에도 이 서명을 제출할 수 있어요. 취소하는 방법은 그 논스를 써 버리는 것뿐이에요. 같은 논스로 소유자의 다른 permit을 제출하면 돼요(EIP-2612와 DAI에는 permit을 취소하는 함수가 없어요).',
	CancelPermit2Allowance:
		'제출되기 전까지 이 서명은 기한까지 사용할 수 있어요. Permit2 승인을 철회해도(approve로 0, 또는 lockdown) 취소되지 않아요. 둘 다 서명된 논스를 바꾸지 않아서, 나중에 제출하면 승인이 다시 설정돼요. 서명자의 계정에서 Permit2의 함수 {function} 호출을 보내면 그 논스가 넘어가서 취소돼요.',
	CancelPermit2Unordered:
		'사용되기 전까지 이 서명은 기한까지 사용할 수 있고, 어떤 승인을 철회해도 마찬가지예요. 서명자의 계정에서 Permit2의 함수 {function} 호출을 보내면 그 논스가 사용됨으로 표시되어 취소돼요.',
	SafeModuleActsAlone:
		'이 호출은 Safe의 모듈로 주소 {module} 항목을 활성화해요. 이후 이 주소는 소유자 서명 없이 Safe에서 어떤 트랜잭션이든 실행할 수 있고(execTransactionFromModule), Safe가 가진 것을 무엇이든 옮길 수 있어요. 모듈이 비활성화될 때까지 계속돼요.',
	UxEveryOutputToOthers:
		'모든 출력이 서명자가 아닌 다른 주소로 지급되며, 서명자에게 가는 출력은 없어요: {outputs}.',
	UxOutputTo: '토큰 {token} 최소 {amount}, 받는 주소 {to}',
	FormatNotContractDetail:
		'이 메시지는 {what}의 형식이지만, 도메인에 적힌 주소: {at} ({what}의 정식 컨트랙트가 아님). 이 서명이 그곳에서 무엇을 하는지는 {at}의 코드만이 정해요.',
	RecipientNotSigned: '서명을 사용할 때 토큰이 어디로 갈지는 spender({spender})가 정해요.',
	WitnessSigned: '{kind}(위 메시지에 표시됨)',
	WitnessNotInterpreted:
		'witness({kind})는 전송과 함께 서명돼요. 그것이 무엇을 약속하는지(주문, 그 출력, 수령인)는 spender의 코드가 정하며 여기서는 해석하지 않아요.'
} satisfies Partial<Record<MsgKey, Template>>;
