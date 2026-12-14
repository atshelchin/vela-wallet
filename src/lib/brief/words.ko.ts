/**
 * 간단히 보기의 한국어: 모든 문장, 캡션, 조건이 템플릿(src/lib/locale/text/template.ts)이고,
 * `variants.ts`가 골라서 값을 채워요. 관점 선택(`{@who|signer:…|observer:…}`)은 서명하려는 사람에게
 * 말하거나, 이미 보낸 트랜잭션을 두고 말해요(보낸 사람). 관찰자 문장은 실패했거나 아직 블록에 포함되지 않은
 * 트랜잭션에도 나오므로, 영어처럼 트랜잭션이 하는 일을 현재형으로 써요(일어난 일로 단정하지 않아요).
 *
 * 문장을 조립하는 방식. `variants.ts`는 이 표의 구절(자산, 계정, 상대방)을 다른 문장에 끼워 넣어요.
 * 끼워 넣은 값의 끝소리는 알 수 없으므로:
 * - 상대방(주소, 이름, `noone`)은 언제나 뒤에 한국어 명사가 붙고, 조사는 그 명사가 받아요:
 *   「{whom} 주소가」「{to} 주소로」「{to} 컨트랙트의」. `noone`은 관형어(「요청에 나와 있지 않은」)라서
 *   그 명사 앞에 그대로 놓여요.
 * - 자산·금액 구절은 끝이 기호(USDT)일 수 있어서 조사를 직접 붙이지 않아요: 「{asset} 전부를」
 *   「{asset} 잔액을」「{asset} 승인을」「최대 {amount}까지」처럼 내 명사나 바뀌지 않는 조사(에, 에서, 의,
 *   도, 까지)를 쓰거나, 금액 뒤 목적격 조사를 생략해요(「0x… 주소로 100 USDT 보내요」).
 * - `balanceAt`은 언제나 목적어 자리에 들어가므로 조사(전부를 / 토큰을)를 구절 안에 넣었어요.
 * - 계정 구절(「내 계정」「이 Safe」「Safe 0x…」)은 「{account}의」「{account}에서」로만 이어요.
 * - Elume 바로 뒤에는 바뀌는 조사를 붙이지 않아요(「Elume에서」「Elume의」「Elume 목록」).
 */
import type { BriefTemplates } from './templates.ts';

export const BRIEF_KO = {
	w: {
		noone: '이 줄에서 밝히지 않은(①단계 참고)',
		tokens: '토큰',
		you: '{@who|signer:내 주소|observer:보낸 사람 주소}',
		yourAccount: '{@who|signer:내 계정|observer:보낸 사람 계정}',
		balanceAt:
			'{@who|signer:{owned|true:{owner}의|false:내} {at} 토큰{all|true: 전부를|false:을}|observer:{owned|true:{owner}의|false:보낸 사람의} {at} 토큰{all|true: 전부를|false:을}}',
		assets: '자산',
		thisAccount: '{safe|true:이 Safe|false:이 계정}',
		nativeNote: '네이티브 코인: 이 체인의 기본 코인(네트워크를 지정하지 않음)',
		prose: '{text}(영어 원문)',
		sep: ' · ',
		contains: '담긴 내용(실제로 일어나지는 않음):',
		notHappening: '요청이 하려는 일이지만, 이번 시뮬레이션에서는 일어나지 않아요',
		customError: '사용자 정의 오류 {name}',
		near: '{hasDiff|true:{near}({diff})|false:{near}}',
		nearDiff: '실제로는 {wei|true:{units} wei|false:최소 단위 {units}} {less|true:적음|false:많음}',
		callIndex: '{n}번째 호출',
		verbatim: '{text}(Elume의 영어 원문)',
		owned: '{owner}의 {asset}',
		yours: '{@who|signer:내 {asset}|observer:보낸 사람의 {asset}}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{hasAsset|true:{asset} |false:}최소 단위 {digits}',
		unlimited: '무제한',
		safe: 'Safe {address}',
		tokenPending: '토큰(이름 읽는 중)',
		tokenAt: '{address} 주소의 토큰',
		tokensAt: '{address} 주소의 토큰',
		describedBy:
			'{hasOwner|true:{owner}에서|false:이름을 밝히지 않은 발행자가} {via|true:이 프록시가 실행하는 구현 컨트랙트용으로 |false:}공개한 표시 정의 파일(ERC-7730) 기준 · {attested|true:감사 기관 보증 있음|false:감사 기관 보증 없음}',
		field: '{label}: {value}',
		unresolved: '단위 확인되지 않음(원래 값 {raw})',
		undisplayed: '표시 정의 파일에 나오지 않는 인자: {names}',
		notEffective: '지금은 효력 없음',
		controlAny: '제어 설정',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:{target} 주소로 DELEGATECALL{named|true:, {name}|false:}|named:{target} 주소의 {name} 호출|selector:{target} 주소 호출(함수 셀렉터로 읽으면 {name})|other:{target} 주소 호출}',
		payment: '{amount} → {to}',
		payments: '{list}{hasMore|true:; 그 외 {more}건|false:}',
		giveMany: '{asset} ×{n}',
		gives: '{list}{more|=0:|other:, 그 외 {more}개 묶음}',
		proceed: '{amount}{hasShare|true:({share})|false:} → {to}',
		itemsAbove: '위에 나온 항목',
		aSource: '어느 출처',
		explorerName: '{name}(블록 탐색기가 붙인 이름)',
		tagged: ' {tag}',
		sentence: '{x}'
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
			'{@who|signer:{whom} 주소가 {owned|true:{owner}의|false:내} 토큰을 사실상 한도 없이, 최대 {amount}까지 옮길 수 있도록 승인해요.|observer:이 트랜잭션은 {whom} 주소가 {owned|true:{owner}의|false:보낸 사람의} 토큰을 사실상 한도 없이, 최대 {amount}까지 옮길 수 있게 승인해요.}',
		upToCapped:
			'{@who|signer:{whom} 주소가 {owned|true:{owner}의|false:내} 토큰을 최대 {amount}까지 옮길 수 있도록 승인해요.|observer:이 트랜잭션은 {whom} 주소가 {owned|true:{owner}의|false:보낸 사람의} 토큰을 최대 {amount}까지 옮길 수 있게 승인해요.}',
		unlimitedAll:
			'{@who|signer:{whom} 주소가 {unnamed|true:{balance}|false:{asset} 전부를} 옮길 수 있도록 승인해요.|observer:이 트랜잭션은 {whom} 주소가 {unnamed|true:{balance}|false:{asset} 전부를} 옮길 수 있게 승인해요.}',
		upToAll:
			'{@who|signer:{whom} 주소가 {unnamed|true:{balance}|false:{hasAmount|true:{asset} 전부를|false:{asset} 토큰을}} 옮길 수 있도록 승인해요.|observer:이 트랜잭션은 {whom} 주소가 {unnamed|true:{balance}|false:{hasAmount|true:{asset} 전부를|false:{asset} 토큰을}} 옮길 수 있게 승인해요.}',
		allNote: '금액 {amount}',
		all: '{@who|signer:{whom} 주소가 {unnamed|true:{balance}|false:{asset} 전부를} 옮길 수 있도록 승인해요.|observer:이 트랜잭션은 {whom} 주소가 {unnamed|true:{balance}|false:{asset} 전부를} 옮길 수 있게 승인해요.}',
		onceAny:
			'{@who|signer:{whom} 주소가 금액 제한 없이 {asset} 한 번 옮길 수 있게 해요.|observer:이 트랜잭션은 {whom} 주소가 금액 제한 없이 {asset} 한 번 옮길 수 있게 해요.}',
		onceUpTo:
			'{@who|signer:{whom} 주소가 {owned|true:{owner}의|false:내} 토큰을 최대 {amount}까지 한 번 옮길 수 있게 해요.|observer:이 트랜잭션은 {whom} 주소가 {owned|true:{owner}의|false:보낸 사람의} 토큰을 최대 {amount}까지 한 번 옮길 수 있게 해요.}',
		once: '{@who|signer:{whom} 주소가 {asset} 한 번 옮길 수 있게 해요.|observer:이 트랜잭션은 {whom} 주소가 {asset} 한 번 옮길 수 있게 해요.}',
		revokeNote: '변경 후 승인 한도: {amount}',
		revoke:
			'{@who|signer:{whom} 주소에 준 {asset} 승인을 철회해요.|observer:이 트랜잭션은 {whom} 주소에 준 {asset} 승인을 철회해요.}'
	},
	run: {
		unread: '{token} 잔액을 읽지 못함',
		balances: '잔액: {list}',
		changesInAll: '총 변화 {n}건',
		changesIn: '변화가 생기는 계정: {owner}',
		controlAny: '계정이 실행하는 코드나 그 계정을 관리하는 주체가 바뀌어요',
		grants: '승인 {n}건',
		grant:
			'유효한 승인: {unlimited|true:{unnamed|true:{symbol} 무제한|false:{hasSymbol|true:{symbol}|false:토큰} 무제한}|false:{hasAmount|true:{amount}|false:{hasSymbol|true:{symbol}|false:토큰 승인}}}{hasSpender|true:, 승인 대상 {spender}|false:}',
		readBack: '실행 후 다시 읽은 승인 한도: {amount}',
		revocations: '승인 철회 총 {n}건',
		revoked:
			'승인 철회: {hasSpender|true:{spender} 주소는|false:승인 대상은} 더 이상 {hasSymbol|true:{symbol}|false:이 토큰} 잔액을 옮길 수 없어요',
		nonce:
			'전송 서명 논스 {n}: {used|yes:이미 사용됨(이 서명은 쓸 수 없음)|no:아직 사용되지 않음|other:사용 여부 확인되지 않음}'
	},
	order: {
		toYou: '{@who|signer:{n}개는 내 주소로|observer:{n}개는 보낸 사람 주소로}',
		toOthers: '{n}개는 다른 주소로',
		pays: '체결하는 쪽이 줘야 하는 항목 {n}개{hasSplit|true:: {split}|false:}',
		paysSplit: '체결하는 쪽이 줘야 하는 항목: {split}'
	},
	limits: {
		inlineReason: 32
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:{owner}에서 {to} 주소로 {what} 보내요.|false:{to} 주소로 {what} 보내요.}|observer:{owned|true:{owner}에서 {to} 주소로 {what} 보내요.|false:이 트랜잭션은 {to} 주소로 {what} 보내요.}}',
		ReceiveAsset:
			'{@who|signer:{hasFrom|true:{from} 주소에서 |false:}{what} 받아요.|observer:이 트랜잭션으로 보낸 사람이 {hasFrom|true:{from} 주소에서 |false:}{what} 받아요.}',
		SwapOther: '다른 토큰',
		SwapVia: '경유: {via}',
		Swap: '{@who|signer:{give} 주고 {get} 받는 스왑을 해요.|observer:이 트랜잭션은 {give} 주고 {get} 받는 스왑을 해요.}',
		Order:
			'{@who|signer:{hasGet|true:{give} 팔고 {get} 받는|false:{give} 파는} 주문을 내요.|observer:이 트랜잭션은 {hasGet|true:{give} 팔고 {get} 받는|false:{give} 파는} 주문을 내요.}',
		OrderManyItemsFrom: '컬렉션 {kinds}개의 항목 {items}개',
		OrderManyItems: '항목 {items}개',
		OrderManyAmong: '그중에 {asset} 포함',
		OrderMany:
			'{@who|signer:{hasGet|true:{what} 한 번에 팔고 모두 합쳐 {get} 받는|false:{what} 한 번에 파는} 주문을 내요.|observer:이 트랜잭션은 {hasGet|true:{what} 한 번에 팔고 모두 합쳐 {get} 받는|false:{what} 한 번에 파는} 주문을 내요.}',
		HandControl:
			'{@who|signer:{hasWhose|true:{whose}|false:계정}의 제어권을 {to} 주소에 넘겨요.|observer:이 트랜잭션은 {hasWhose|true:{whose}|false:계정}의 제어권을 {to} 주소에 넘겨요.}',
		NameDelegate:
			'{@who|signer:{hasScope|true:{scope}에서|false:한 컨트랙트에서} {controller} 주소를 {hasWhose|true:{whose}의|false:내} 대리인으로 지정해요{hasAmount|true:. 한도: 최대 {amount}|false:}.|observer:이 트랜잭션은 {hasScope|true:{scope}에서|false:한 컨트랙트에서} {controller} 주소를 {hasWhose|true:{whose}의|false:보낸 사람의} 대리인으로 지정해요{hasAmount|true:. 한도: 최대 {amount}|false:}.}',
		DelegateAccountThis: '이 계정',
		DelegateAccount:
			'{@who|signer:{whose}의 제어권을 {delegate} 주소의 코드에 넘겨요{hasN|true:(위임 서명 {n}개)|false:}{hasBefore|true:. 지금 실행 중인 {before} 주소의 코드는 이 코드로 바뀌어요|false:}.|observer:이 트랜잭션은 {whose}의 제어권을 {delegate} 주소의 코드에 넘겨요{hasN|true:(위임 서명 {n}개)|false:}{hasBefore|true:. 지금 실행 중인 {before} 주소의 코드는 이 코드로 바뀌어요|false:}.}',
		AuthorizeTransfer:
			'{@who|signer:{hasOwner|true:{owner}에서 |false:}{to} 주소로 {hasGive|true:{give} |false:}보내는 전송 서명을 해요(EIP-3009). 한 번만 쓸 수 있고, {ends|true:{until} 전까지만 유효해요|false:만료되지 않아요}{hasBy|true:. {by} 주소만 제출할 수 있어요|false:}.|observer:서명자가 {hasOwner|true:{owner}에서 |false:}{to} 주소로 {hasGive|true:{give} |false:}보내는 전송 서명을 해요(EIP-3009). 한 번만 쓸 수 있고, {ends|true:{until} 전까지만 유효해요|false:만료되지 않아요}{hasBy|true:. {by} 주소만 제출할 수 있어요|false:}.}',
		CancelAuthorization:
			'{@who|signer:아직 쓰지 않은 전송 서명(EIP-3009)을 취소하는 서명을 해요. 취소된 전송 서명은 쓸 수 없어요.|observer:서명자가 아직 쓰지 않은 전송 서명(EIP-3009)을 취소하는 서명을 해요. 취소된 전송 서명은 쓸 수 없어요.}',
		SignForContract:
			'{hasVerifier|true:{verifier} 컨트랙트|false:한 컨트랙트}에 주는 서명이에요{hasType|true:(타입: {type})|false:}. 서명을 받은 뒤 그 컨트랙트가 서명으로 무엇을 하는지는 여기서 읽지 않았어요.',
		ApproveSafeMessage:
			'{named|true:Safe {safe}|false:이 Safe}에서는 이 {hasType|true:{type} |false:}메시지를 서명된 메시지로 인정해요{hasThreshold|true:({hasOwners|true:소유자 {owners}명 중 {threshold}명이 서명해야 함|false:필요 서명 수 {threshold}})|false:}.',
		DescribedMessageUnread:
			'{@who|signer:{hasVerifier|true:{verifier} 컨트랙트에 주는 |false:}{hasType|true:{type} |false:}메시지에 서명해요. 누가 이 서명을 받아들이고 그다음 무엇을 하는지는 Elume에서 알 수 없어요.|observer:서명자가 {hasVerifier|true:{verifier} 컨트랙트에 주는 |false:}{hasType|true:{type} |false:}메시지에 서명해요. 누가 이 서명을 받아들이고 그다음 무엇을 하는지는 Elume에서 알 수 없어요.}',
		PrimaryTypeNote: '기본 타입 {type}',
		DescribedMessage:
			'표시 정의 파일은 이 서명을 “{title}” 서명으로 설명해요{hasVerifier|true:({verifier} 컨트랙트용)|false:}.',
		ValueWord: '네이티브 코인',
		ValueToPrecompile:
			'{@who|signer:{precompile} 프리컴파일 주소로 {what} 보내요. 이 주소에서는 체인에 내장된 코드가 실행되고, 다른 코드를 배포할 수 없고, 보낸 것은 되찾을 수 없어요.|observer:이 트랜잭션은 {precompile} 프리컴파일 주소로 {what} 보내요. 이 주소에서는 체인에 내장된 코드가 실행되고, 다른 코드를 배포할 수 없고, 보낸 것은 되찾을 수 없어요.}',
		Precompile:
			'상대방은 {precompile} 프리컴파일 주소예요. 이 주소에서는 체인에 내장된 코드가 실행되고, 다른 코드를 배포할 수 없고, 이 주소로 보낸 코인은 되찾을 수 없어요.',
		RunCodeAsWithNote: '',
		RunCodeAs:
			'{@who|signer:{hasWhose|true:{whose}|false:내 계정}에서 {code} 주소의 코드를 자기 코드처럼 실행하게 해요{hasGive|true:. {give}도 함께 보내요|false:}.|observer:이 트랜잭션은 {hasWhose|true:{whose}|false:보낸 사람 계정}에서 {code} 주소의 코드를 자기 코드처럼 실행하게 해요{hasGive|true:. {give}도 함께 보내요|false:}.}',
		CallAs:
			'{@who|signer:{hasWhose|true:{whose}에서 {to} 주소를 호출하게 해요|false:{to} 주소를 호출해요}{hasGive|true:. {give}도 함께 보내요|false:}.|observer:{hasWhose|true:이 트랜잭션은 {whose}에서 {to} 주소를 호출하게 해요|false:이 트랜잭션은 {to} 주소를 호출해요}{hasGive|true:. {give}도 함께 보내요|false:}.}',
		CallUnknown:
			'{@who|signer:{to} 주소를 호출해요. 이 호출이 무엇을 하는지는 Elume에서 알아내지 못했어요.|observer:이 트랜잭션은 {to} 주소를 호출해요. 이 호출이 무엇을 하는지는 Elume에서 알아내지 못했어요.}',
		CallFunction:
			'{@who|signer:{hasFn|true:{to} 컨트랙트의 {fn} 함수를 호출해요.|false:{to} 컨트랙트를 호출해요.}|observer:{hasFn|true:이 트랜잭션은 {to} 컨트랙트의 {fn} 함수를 호출해요.|false:이 트랜잭션은 {to} 컨트랙트를 호출해요.}}',
		Deploy:
			'{@who|signer:새 컨트랙트를 배포해요{hasTarget|true:: {target}|false:}.|observer:이 트랜잭션은 새 컨트랙트를 배포해요{hasTarget|true:: {target}|false:}.}',
		SignInSite: '어떤 사이트',
		SignIn:
			'{@who|signer:{hasHost|true:{site}에 로그인해요. 다만 메시지의 URI가 {host}에 있으니, 로그인 세션은 {host}의 세션이에요.|false:{site}에 로그인해요.}|observer:{hasHost|true:서명자가 {site}에 로그인해요. 다만 메시지의 URI가 {host}에 있으니, 로그인 세션은 {host}의 세션이에요.|false:서명자가 {site}에 로그인해요.}}',
		SignMessageNote: '이 서명을 누가 받아들이고 어떻게 쓰는지는 Elume에서 알 수 없어요',
		SignMessage:
			'{@who|signer:{hasVerifier|true:{verifier} 주소에 주는 |false:}메시지에 서명해요.|observer:서명자가 {hasVerifier|true:{verifier} 주소에 주는 |false:}메시지에 서명해요.}',
		SignRawHashNote:
			'트랜잭션이나 Safe 트랜잭션의 해시일 수 있어요. 서명하면 그 트랜잭션에 동의하는 셈이 될 수 있어요',
		SignRawHash:
			'{@who|signer:32바이트 원시 데이터에 서명해요.|observer:서명자가 32바이트 원시 데이터에 서명해요.}',
		Hook: '주문이 체결되면 {target} 주소 호출도 함께 실행돼요.',
		NothingMoves:
			'{@who|signer:{hasAccount|true:{account}|false:내 지갑}에서 나가는 자산은 없어요.|observer:{hasAccount|true:{account}|false:보낸 사람 지갑}에서 나가는 자산은 없어요.}',
		RevertsCall: '{n}번째 호출에서 실패해요',
		Reverts:
			'현재 체인 상태로 시뮬레이션하면 이 트랜잭션은 실패해요{short|true:. 실패 사유: {why}|false:}.',
		Refused: '현재 체인 상태에서는 EntryPoint가 이 유저 오퍼레이션을 거부해요.',
		SkippedAuthorization:
			'네트워크가 {hasBy|true:{by}에서 서명한 |false:}이 위임 서명을 건너뛰어요. 효력이 생기지 않아요{hasReason|true:(사유: {reason})|false:}.',
		ExpiredNote: '{time}에 만료됨',
		Expired: '이 서명은 만료되어 쓸 수 없어요.',
		DomainMismatch:
			'이 토큰은 이 서명을 받아들이지 않아요. 토큰의 도메인 구분자(domain separator)가 서명한 값과 달라요.',
		NonceUsed: '이 서명의 논스는 이미 사용됐어요. 현재 체인 상태에서는 이 서명을 쓸 수 없어요.',
		NotYetEffective: '이 서명은 아직 효력이 없어요{hasReason|true:. 사유: {reason}|false:}.',
		CanMoveOnlyAsNote: '승인 한도 {amount}',
		CanMoveOnlyAs:
			'{@who|signer:{spender} 주소는 {hasRole|true:{role}|false:스스로 내 자산을 옮기지 않아요}.|observer:{spender} 주소는 {hasRole|true:{role}|false:스스로 보낸 사람의 자산을 옮기지 않아요}.}',
		CanTakeAllUntilRevokedAt:
			'{spender} 주소는 {sig|true:|false:승인이 철회되기 전까지 }언제든 {balance} 옮길 수 있어요.{sig|true: 승인을 철회해도 아직 쓰이지 않은 이 서명은 무효가 되지 않아요. 만료되거나 그 논스가 사용되어야만 더 이상 쓸 수 없어요.|false:}',
		CanTakeAllUntilRevoked:
			'{@who|signer:{spender} 주소는 {sig|true:|false:승인이 철회되기 전까지 }언제든 {owned|true:{owner}의|false:내} {symbol} 전부를 옮길 수 있어요.{sig|true: 승인을 철회해도 아직 쓰이지 않은 이 서명은 무효가 되지 않아요. 만료되거나 그 논스가 사용되어야만 더 이상 쓸 수 없어요.|false:}|observer:{spender} 주소는 {sig|true:|false:승인이 철회되기 전까지 }언제든 {owned|true:{owner}의|false:보낸 사람의} {symbol} 전부를 옮길 수 있어요.{sig|true: 승인을 철회해도 아직 쓰이지 않은 이 서명은 무효가 되지 않아요. 만료되거나 그 논스가 사용되어야만 더 이상 쓸 수 없어요.|false:}}',
		CanTakeUpToUntil:
			'{@who|signer:승인이 유효한 동안 {spender} 주소는 {owned|true:{owner}에서|false:내 계정에서} 최대 {what}까지 옮길 수 있어요.|observer:승인이 유효한 동안 {spender} 주소는 {owned|true:{owner}에서|false:보낸 사람 계정에서} 최대 {what}까지 옮길 수 있어요.}',
		RevokedCannotMoveAt: '철회되면 {whom} 주소는 더 이상 {balance} 옮길 수 없어요.',
		RevokedCannotMove:
			'{@who|signer:철회되면 {whom} 주소는 더 이상 {owned|true:{owner}의|false:내} {symbol} 잔액을 옮길 수 없어요.|observer:철회되면 {whom} 주소는 더 이상 {owned|true:{owner}의|false:보낸 사람의} {symbol} 잔액을 옮길 수 없어요.}',
		CounterpartyUnnamed: 'Elume에서는 {subject} 주소를 알지 못해요. 알려진 이름이 없어요.',
		NoCodeNowMany:
			'주소 {n}개에는 이 블록 시점에 컨트랙트 코드가 없어요. 나중에 코드가 배포될 수 있고, 그 코드가 무엇일지는 Elume에서 알 수 없어요.',
		NoCodeNow:
			'{subject} 주소에는 이 블록 시점에 컨트랙트 코드가 없어요. 나중에 코드가 배포될 수 있고, 그 코드가 무엇일지는 Elume에서 알 수 없어요.',
		FirstSeenAt: '처음 나타난 시각: {time}',
		BlockReadAt: '이 블록의 시각: {time}',
		NewUnlistedSeen:
			'상대방 {subject} 주소는 켜 둔 목록 어디에도 없어요. 이 블록보다 블록 {blocks}개{hasAbout|true:(약 {about})|false:} 전에 처음 나타났고, 생성 기록은 찾지 못했어요.',
		NewUnlisted:
			'상대방 {subject} 주소는 {age|unknown:이 블록 얼마 전에 배포됐고|zero:이 블록 기준으로 배포된 지 하루가 안 됐고|other:이 블록보다 {days}일 전에 배포됐고}, 켜 둔 목록 어디에도 없어요.',
		DelegatedAccountOther: '다른 주소',
		DelegatedAccount: '{subject} 주소는 코드를 {to}에 위임한 계정이에요.'
	},
	role: {
		'Amount.Give': '내주는 것: {v}',
		'Amount.Get': '받는 것: {v}',
		'Amount.Permitted': '승인 한도 {v}',
		'Amount.Min': '{v} 이상(컨트랙트의 최소 수령액 인자)',
		'Amount.Max': '최대 {v} 지불',
		'Amount.Quoted': '견적 {v}',
		'Amount.Total': '총 {v}',
		'Asset.Give': '내주는 것: {v}',
		'Asset.Get': '받는 것: {v}',
		'Asset.Permitted': '대상 자산: {v}',
		'Party.Spender': '승인 대상 {v}',
		'Party.Recipient': '받는 사람 {v}',
		'Party.Sender': '보내는 주소 {v}',
		'Party.Operator': '오퍼레이터 {v}',
		'Party.Delegate': '위임 대상 {v}',
		'Party.Controller': '제어권을 얻는 주소: {v}',
		'Party.Target': '호출 대상 {v}',
		'Party.Via': '경유 {v}',
		'Party.Verifier': '검증 컨트랙트 {v}',
		'Party.Site': '사이트 {v}',
		'Party.Scope': '범위 {v}',
		'Party.Subject': '대상 {v}',
		'Party.PreviousDelegate': '대체되는 현재 위임 대상: {v}',
		'Account.Owner': '계정: {v}',
		'Account.Signer': '서명자 {v}',
		'Time.Expires': '{v}에 만료',
		'Time.UsableUntil': '{v}까지 서명 사용 가능',
		'Time.ReadAt': '{v}에 읽음',
		'Time.FirstSeen': '처음 나타난 시각 {v}',
		'Time.BlockRead': '이 블록의 시각: {v}',
		'Count.Members': '총 {v}개',
		'Count.Items': '항목 {v}개',
		'Count.Collections': '컬렉션 {v}개',
		'Text.Reason': '사유: {v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': '위임 대상 {v}',
		'Text.EventAmount': '이벤트에 기록된 금액 {v}',
		'Count.CallIndex': '{v}번째 호출',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: '인자: {v}',
		NotRun: '시뮬레이션하지 않음: {v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '인자 {v}개',
		'Count.Changes': '변화 {v}건',
		'Count.CodeRead': '컨트랙트 {v}개의 코드를 읽음',
		'Count.Calls': '호출 {v}건',
		'Count.Statements': '항목 {v}개',
		'Count.Descriptors': '표시 정의 파일(ERC-7730) {v}개',
		'Count.Generic': '모든 실행에 공통인 한계 {v}개',
		'Count.Others': '다른 동작 {v}개(아래 단계에 있어요)',
		Proceeds: '대금: {v}',
		'Text.Function': '함수 {v}',
		'Text.Change': '변화 {v}',
		'Text.Selector': '셀렉터 {v}',
		Abi: '{v}',
		'Count.TokenClaims': '토큰 자체 표기 {v}건',
		'Count.Consideration': '지급 항목 {v}개',
		'Count.ConsiderationToOfferer':
			'{@who|signer:그중 {v}개는 내 주소로|observer:그중 {v}개는 보낸 사람 주소로}',
		'Count.ConsiderationToOthers': '그중 {v}개는 다른 주소로',
		'Count.FirstSeenBlocks': '블록 {v}개 전에 처음 나타남, 생성 기록은 찾지 못함',
		'Text.PrimaryType': '기본 타입 {v}',
		InnerCall: 'Safe 트랜잭션: {v}',
		SafeVersion: '{v}',
		Balance: '잔액 변화: {v}',
		BalanceUnread: '{v} 잔액을 읽지 못함',
		'Count.AgeDays': '이 블록보다 {v}일 전에 배포됨',
		Payments: '전송 내역: {v}',
		Gives: '내주는 것: {v}',
		Control: '넘어가는 권한: {v}',
		ControlWrite: '{v}',
		Allowances: '항목별: {v}',
		Described: '표시 정의 파일 기준: {v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: '{v} 주소에는 이 블록 시점에 코드가 없음',
		CurrentNonce: 'Safe의 현재 논스 {v}',
		AuthorizationNonce: '전송 서명 논스 {v}',
		'Party.Caller': '{v} 주소만 제출 가능',
		'Time.UsableFrom': '{v}부터 사용 가능',
		'Count.Contracts': '컨트랙트 {v}개',
		Precompile: '프리컴파일 {v}',
		'Text.UriHost': 'URI 위치: {v}',
		'Count.Threshold': '필요 서명 수 {v}',
		'Count.Owners': '소유자 {v}명',
		'Count.Specific':
			'{v|=0:이 요청에만 해당하는 알 수 없는 점은 없음|other:이 요청에만 해당하는 알 수 없는 점 {v}개}',
		'Count.Cited': '{v|=0:개요에서 인용한 항목은 없음|other:그중 {v}개는 개요에서 인용함}'
	},
	notRun: {
		NoNetwork: '네트워크를 선택하지 않음',
		Pending: '아직 실행 중',
		Failed: '시뮬레이션을 만들지 못함(읽기 실패 또는 확인 중단)',
		NotRunnable: '실행할 수 있는 호출이 아님',
		Inconclusive: '결과를 확정할 수 없음'
	},
	namedBy: {
		ElumeTable: 'Elume의 함수 표로 읽은 함수와 인자',
		SignatureDatabase: '공개 함수 시그니처 데이터베이스로 추정한 함수 이름',
		ChannelAbi: '출처에서 제공한 ABI로 읽은 함수와 인자',
		ReproducedAbi: '여기서 재현한 소스 코드로 읽은 함수와 인자',
		ListedCode: 'Elume 목록에 있는 컨트랙트의 ABI로 읽은 함수와 인자'
	},
	validation: {
		InsufficientFunds: '보내는 계정의 잔액이 비용보다 적음',
		Nonce: '논스가 맞지 않음',
		GasLimit: '가스 한도가 너무 낮음',
		Other: '실행 전에 네트워크가 거부함'
	},
	skip: {
		BadSignature: '서명에서 서명한 주소를 복원하지 못함',
		WrongNonce: '논스가 맞지 않음',
		WrongChain: '체인이 맞지 않음',
		NonceOrCode: '논스가 맞지 않거나, 서명한 계정에 이미 다른 코드가 있음',
		NotDetermined: '이유를 확인할 수 없음',
		Other: '이유는 ‘자세히’ 보기에서 확인'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:아직 이 토큰을 Permit2에 승인하지 않음|observer:보낸 사람이 아직 이 토큰을 Permit2에 승인하지 않음}',
		NoApprovalToConduit: '파는 자산이 아직 Seaport(또는 그 conduit)에 승인되지 않음',
		NotOwner: '서명한 주소가 이 자산의 소유자가 아님',
		EarlierNonce: '논스가 더 앞선 서명이 아직 쓰이지 않음'
	},
	outcome: {
		NonceUsed: '논스가 이미 사용됨',
		Expired: '서명이 만료됨',
		Skipped: '위임 서명을 건너뜀',
		DomainMismatch: '도메인 구분자가 서명한 값과 다름',
		NotYetEffective: '아직 효력이 없음',
		Refused: 'EntryPoint가 거부함',
		Reverts: '실패함'
	},
	control: {
		Implementation: '실행하는 코드',
		Owner: '소유권',
		Owners: '소유자 목록',
		Threshold: '필요 서명 수',
		Module: '모듈',
		Guard: '가드',
		FallbackHandler: '폴백 핸들러',
		Delegate: '대리인 권한',
		Admin: '관리자 권한',
		Role: '역할',
		Assets: '자산',
		Settings: '설정'
	},
	controlSlot: {
		SafeImplementation: '구현 컨트랙트',
		Eip1967Implementation: '구현 컨트랙트',
		Eip1967Admin: '관리자',
		Eip1967Beacon: '비콘'
	},
	controlEvent: {
		OwnershipTransferred: '소유권',
		OwnershipTransferStarted: '대기 중인 새 소유자',
		AdminChanged: '관리자',
		Upgraded: '구현 컨트랙트',
		BeaconUpgraded: '비콘',
		RoleGranted: '역할',
		RoleRevoked: '역할',
		AddedOwner: '소유자 목록',
		RemovedOwner: '소유자 목록',
		ChangedThreshold: '필요 서명 수',
		ChangedMasterCopy: '구현 컨트랙트',
		EnabledModule: '모듈',
		DisabledModule: '모듈',
		ChangedGuard: '가드',
		ChangedFallbackHandler: '폴백 핸들러'
	},
	condition: {
		InThisSimulation: '이번 시뮬레이션 기준',
		NotOnThisState: '현재 체인 상태에서는 일어나지 않음',
		IfUnitIsReceivedToken:
			'최소 수령액을 받는 토큰의 단위로 읽음: 컨트랙트 인자가 그 단위일 때만 맞음',
		AssetsBelongTo:
			'{@who|signer:이 자산의 소유자: {hasAccount|true:{account}|false:다른 계정}(내 계정 아님)|observer:이 자산의 소유자: {hasAccount|true:{account}|false:다른 계정}(보낸 사람 계정 아님)}',
		OnlyOnceExecuted:
			'서명만으로는 아무것도 바뀌지 않음. {hasKind|true:{kind}|false:계정}에서 실행해야 효력이 생김',
		AsOfBlock: '블록 {block} 기준',
		NoCodeAtThisBlock: '나중에 이 주소에 코드가 배포될 수 있음',
		RawUnits: '최소 단위: 토큰의 소수 자릿수를 적용하지 않음',
		PerElumeList: '이름과 소수 자릿수는 Elume 토큰 목록 기준, 토큰 자체는 아직 읽지 않음',
		OnlyWithZoneApproval:
			'주문자 본인이나 {hasZone|true:{zone} 컨트랙트|false:zone 컨트랙트}에서 승인한 쪽만 체결 가능',
		NotStatedWhetherSent: '붙여 넣은 내용에는 전송할 것인지 서명만 할 것인지 나와 있지 않음',
		UsableUntil: '{never|true:서명 만료 없음|false:{time}까지 서명 사용 가능}',
		AmountsDiffer: '실제로 나가는 금액이 요청한 금액과 조금 다름',
		OnlyIfItBecomesEffective: '서명에 효력이 생긴 뒤에만{hasReason|true:(지금: {reason})|false:}',
		AcceptsAnyAmount: '최소 수령액이 0: 돌려받는 금액이 얼마든 받아들임',
		FeesAside: '각종 수수료 제외',
		PerChannelAbi: '{hasChannel|true:{channel}|false:출처}에서 제공한 ABI로 읽음',
		PerChainDirectory: '네트워크 이름과 코인은 체인 목록 사이트의 표기를 따름',
		DelegationStays:
			'호출은 실패하지만 위임은 그대로 효력이 생김: 이후 계정은 {hasDelegate|true:{delegate} 주소|false:위임 대상}의 코드를 실행함',
		AlreadyExpired: '이 승인은 이미 만료됨{hasAt|true:({at})|false:}: 쓸 수 없음',
		AmountIsWholeBalance:
			'{@who|signer:그 시점 {you|true:내|false:지불하는 쪽의} 잔액 전부{hasBlock|true:(블록 {block})|false:}|observer:그 시점 {you|true:보낸 사람의|false:지불하는 쪽의} 잔액 전부{hasBlock|true:(블록 {block})|false:}}',
		PerTokenEvent:
			'토큰{hasToken|true:({token})|false:}이 스스로 낸 이벤트 기준, 상태를 읽은 값이 아님',
		SignInNoExpiration: '메시지에 만료 시각이 없음: 세션이 언제 끝나는지 적혀 있지 않음',
		SignInDomainNotChecked:
			'메시지에 적힌 사이트는 메시지 자체의 주장일 뿐임: 실제로 어느 사이트가 요청하는지는 지갑만 알 수 있음',
		SignInAccountNotSigner:
			'{@who|signer:메시지에 적힌 로그인 계정은 내 계정이 아닌 {account}|observer:메시지에 적힌 로그인 계정은 보낸 사람 계정이 아닌 {account}}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2는 여러 앱이 함께 쓰는 승인 컨트랙트예요. 내가 어떤 앱에 준 승인 한도나 서명한 Permit(이전에 준 것 포함)의 범위 안에서만, 그 앱을 위해 내 {asset} 잔액을 옮겨요.|observer:Permit2는 여러 앱이 함께 쓰는 승인 컨트랙트예요. 보낸 사람이 어떤 앱에 준 승인 한도나 서명한 Permit(이전에 준 것 포함)의 범위 안에서만, 그 앱을 위해 보낸 사람의 {asset} 잔액을 옮겨요.}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:Universal Router는 Uniswap의 거래 라우터예요. 내가 보내는 트랜잭션 안에서만, 그 거래에 필요한 만큼만 내 토큰을 쓸 수 있어요.|observer:Universal Router는 Uniswap의 거래 라우터예요. 보낸 사람이 직접 보내는 트랜잭션 안에서만, 그 거래에 필요한 만큼만 보낸 사람의 토큰을 쓸 수 있어요.}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnly는 Safe의 일괄 호출 도구예요. 이 호출들을 순서대로 실행할 뿐, Safe의 권한으로 다른 코드를 실행하지 않아요.',
		CowRelayerOnlyForSettlement:
			'{@who|signer:CoW Protocol의 Vault Relayer 컨트랙트예요. 내가 서명한 주문을 CoW에서 정산할 때만 내 {asset} 잔액을 옮겨요.|observer:CoW Protocol의 Vault Relayer 컨트랙트예요. 보낸 사람이 서명한 주문을 CoW에서 정산할 때만 보낸 사람의 {asset} 잔액을 옮겨요.}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:내 {asset} 잔액을 스스로 가져가지 않아요. 내가 Permit2 안에서 따로 승인한 앱(승인 한도나 Permit 서명)을 위해서만, 거기서 승인한 만큼까지 옮겨요|observer:보낸 사람의 {asset} 잔액을 스스로 가져가지 않아요. 보낸 사람이 Permit2 안에서 따로 승인한 앱(승인 한도나 Permit 서명)을 위해서만, 거기서 승인한 만큼까지 옮겨요}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:내가 보내는 트랜잭션 안에서만, 그 거래에 필요한 만큼만 내 토큰을 쓸 수 있어요|observer:보낸 사람이 직접 보내는 트랜잭션 안에서만, 그 거래에 필요한 만큼만 보낸 사람의 토큰을 쓸 수 있어요}',
		MultiSendCallOnlyCallsOnly:
			'이 호출들을 순서대로 실행할 뿐, Safe의 권한으로 다른 코드를 실행하지 않아요',
		CowRelayerOnlyForSettlement:
			'{@who|signer:내가 서명한 주문을 CoW에서 정산할 때만 내 {asset} 잔액을 옮겨요|observer:보낸 사람이 서명한 주문을 CoW에서 정산할 때만 보낸 사람의 {asset} 잔액을 옮겨요}'
	},
	revertKind: {
		ErrorString: '컨트랙트가 돌려준 메시지 {t}',
		CustomError: '컨트랙트의 사용자 정의 오류 {t}',
		Panic: '컨트랙트 패닉({t})',
		Halt: '실행 중단({t})',
		NoData: '컨트랙트가 사유 없이 실행을 취소함',
		Validation: '{t}',
		Other: '{t}'
	},
	codeRead: {
		Verified: '코드를 확인했어요. 이 프로토콜이 공개한 코드와 같아요.',
		Rpc: '코드는 체인에서 읽었어요.',
		Claim: '코드 정보는 제3자가 밝힌 내용이에요.'
	},
	known: {
		matches: '상대방은 {name} 컨트랙트예요 · 코드는 공개된 그대로예요',
		differs:
			'Elume 목록에는 이 주소가 {name} 컨트랙트로 올라 있지만, 여기서 읽은 코드는 기록과 달라요.',
		notRead: '상대방은 Elume 목록에 있는 {name} 컨트랙트예요 · 이번에는 코드를 확인하지 않았어요',
		noHash: '상대방은 Elume 목록에 있는 {name} 컨트랙트예요 · 비교할 코드 기록이 없어요',
		source:
			'상대방은 자신을 {name} 컨트랙트라고 밝혀요 · 소스 코드에 적힌 이름이에요({reproduced|true:여기서 재현함|false:Sourcify 기준})',
		onList:
			'상대방 이름: {name} · {lists|=0:어떤 목록|other:{names} 목록}에 나온 이름으로, {hasPubs|true:{pubs}의|false:목록을 낸 쪽의} 주장이에요'
	},
	tag: {
		Listed: '{matches|true:[목록에 있는 프로토콜]|false:[목록에 있음, 코드 다름]}',
		NamedBySource: '[소스 코드의 이름]',
		OnList: '[목록에 나온 이름]',
		Unnamed: '[Elume에서 모르는 상대]'
	},
	tagNote: {
		Listed:
			'{matches|true:상대방: Elume 목록에 있는 프로토콜|false:상대방: Elume 목록에 있지만 코드가 다름}',
		NamedBySource: '상대방: 소스 코드에 적힌 이름',
		OnList: '상대방: {hasLists|true:{lists} 목록|false:어떤 목록}에 나온 이름(목록을 낸 쪽의 주장)',
		Unnamed: '상대방: Elume에서 모르는 주소'
	},
	namedByChannel: '{channel}에서 제공한 ABI로 읽은 함수와 인자',
	source:
		'{standing|Reproduced:{channel}에서 받은 소스 코드, 여기서 재현함|ChannelSays:{channel}에서 받은 소스 코드|NotFound:소스 코드를 찾지 못함|other:소스 코드를 확인하지 않음}',
	allowance: {
		token: '{unnamed|true:{at} 주소의 토큰|false:{symbol}}',
		expired: '만료됨({time})',
		never: '만료 없음',
		until: '{time}까지'
	},
	compared: {
		same: '추정: 실행에서 받은 금액 {received} · {argument} 인자가 이 토큰 단위라면 요구하는 금액은 {least} 이상{scaled|true:({argument} 인자의 {rawLeast} 값은 같은 수를 토큰의 최소 단위로 적은 것)|false:}{hasShort|true: · 부족분 {short}|false:}',
		other:
			'실행에서 받은 금액 {received}: 요청한 최소 수령액 {least}보다 {hasShort|true:{short} 적음|false:적음}{scaled|true:({argument} 인자의 {rawLeast} 값은 같은 수를 토큰의 최소 단위로 적은 것)|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:컨트랙트가 낸 이벤트 기준, |false:}',
		of: '{@who|signer:{yours|true:내 계정의|false:{account}의} {slot}|observer:{yours|true:보낸 사람 계정의|false:{account}의} {slot}}',
		add: '{lead}{hasV|true:{account}의 {slot}에 {v} 추가|false:{of}에 새 항목 추가}',
		remove: '{lead}{hasV|true:{account}의 {slot}에서 {v} 제거|false:{of}에서 항목 제거}',
		transfer:
			'{lead}{of}: {state|both:{before}에서 {after}에게 넘어감|after:{after}에게 넘어감|before:{before}에게서 넘어감|other:넘어감}',
		grant: '{lead}{account}에서 {hasV|true:{v}에게 |false:}{role} 부여',
		revoke: '{lead}{account}에서 {hasV|true:{v}의 |false:}{role} 회수',
		change:
			'{lead}{of}: {state|both:{before} → {after}|after:바뀐 값 {after}|before:{before}에서 바뀜|other:바뀜}',
		role: '{hasRole|true:역할 {role}|false:어떤 역할}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:감사 기관이 보증한 표시 정의 파일(ERC-7730)이 이 호출을 설명해요|false:레지스트리에 있는, 감사 기관 보증이 없는 표시 정의 파일(ERC-7730)이 이 호출을 설명해요}',
		descriptorTemplate: 'ERC-20 템플릿이 함수 셀렉터로 이 호출을 읽어요',
		descriptorListedToken: '토큰 목록에 토큰 이름이 있고, ERC-20 템플릿으로 이 호출을 읽어요',
		descriptorNone: '등록된 표시 정의 파일(ERC-7730)이 없어요',
		descriptorNotRead: '표시 정의 파일(ERC-7730)을 읽지 않았어요',
		descriptor: '표시 정의 파일(ERC-7730)',
		sourceReproduced: '{channel}에서 받은 소스 코드를 여기서 재현했어요',
		sourceChannel: '{channel}에서 소스 코드를 제공해요',
		sourceNotFound: '공개된 소스 코드를 찾지 못했어요',
		sourceNotChecked: '소스 코드를 확인하지 않았어요',
		source: '소스 코드',
		name: {
			ContractName: '소스 코드에 적힌 이름: {name}',
			SelfDeclared: '자체 표기 이름: {name}',
			Ens: 'ENS 이름: {name}',
			KnownProtocol: '이름: {name}',
			ExplorerName: '블록 탐색기에 표시된 이름: {name}(블록 탐색기의 주장, 확인하지 않음)'
		},
		nameOther: '이름: {name}',
		listsBlocked: '{names} 차단 목록에 올라 있어요',
		listsOn: '{names} 목록에 올라 있어요',
		coverage: {
			OnNoList: '켜 둔 목록 어디에도 없어요',
			NotOnLoadedLists: '불러온 목록에는 없어요',
			NoListEnabled: '켜 둔 목록이 없어요',
			Listed: '목록에 올라 있어요'
		},
		coverageOther: '목록에 올라 있어요',
		tokensNameThemselves: '{n|other:토큰 {n}개의 이름은 토큰 자체 표기뿐이에요}',
		explorerProfiles: '블록 탐색기에 주소 {n}개의 정보가 있어요',
		claims: '제3자가 밝힌 내용이 {n}건 있어요',
		other: '이 주소에 관해 제3자가 밝힌 내용이 있어요',
		namedReproduced: '{channel}에서 받아 여기서 재현한 소스 코드에 적힌 이름: {name}',
		namedChannel: '{channel}에서 제공한 소스 코드에 적힌 이름: {name}',
		namedOther: '{clause}; 소스 코드에 적힌 이름: {name}'
	},
	inference: {
		which: '{hasCall|true:{call}번째 호출|false:이 호출}',
		callNamed: {
			ElumeTable: 'Elume의 함수 표로 읽은 {which}의 함수: {name}',
			SignatureDatabase: '공개 함수 시그니처 데이터베이스로 추정한 {which}의 함수: {name}',
			ChannelAbi: '{channel}에서 제공한 ABI로 읽은 {which}의 함수: {name}',
			ReproducedAbi: '여기서 재현한 소스 코드로 읽은 {which}의 함수: {name}',
			ListedCode: 'Elume 목록에 있는 컨트랙트의 ABI로 읽은 {which}의 함수: {name}'
		},
		callNamedOther: '{which}의 함수: {name}',
		aChannel: '소스 출처',
		selectorUnderDelegatecall:
			'함수 셀렉터는 {signature}의 셀렉터와 같지만, 실제로 실행되는 코드는 대상 주소의 코드예요',
		readFromSelector: '이 호출이 하는 일은 4바이트 함수 셀렉터로 읽었어요',
		requestKind: '요청의 종류는 요청의 필드를 보고 읽었어요',
		runReading: '실행의 이벤트와 변화는 경험적 규칙으로 읽었어요',
		other: '다른 추정 {n}건',
		own: 'Elume에서 직접 읽은 요청 내용'
	},
	head: {
		CallsFunction:
			'{hasFn|true:{hasTo|true:{to} 컨트랙트의 |false:}{fn} 함수 호출|false:{to} 주소 호출}',
		CallsUnnamed:
			'{hasTo|true:{to} 컨트랙트의 |false:}이름을 알 수 없는 함수{hasSel|true: {sel}|false:} 호출',
		SendsValue: '{to} 주소로 네이티브 코인 전송',
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:{hasVerifier|true:{verifier} 컨트랙트에 주는 |false:}구조화 데이터(EIP-712){hasType|true: {type}|false:} 서명{hasInner|true:; Safe 트랜잭션: {inner}|false:}|observer:{hasVerifier|true:서명자가 {verifier} 컨트랙트에 주는 |false:서명자의 }구조화 데이터(EIP-712){hasType|true: {type}|false:} 서명{hasInner|true:; Safe 트랜잭션: {inner}|false:}}',
		SignsMessage: '{@who|signer:메시지 서명|observer:서명자의 메시지 서명}',
		SignsRawHash: '{@who|signer:32바이트 원시 해시 서명|observer:서명자의 32바이트 원시 해시 서명}',
		FactsOnly: '요청에 적힌 내용(읽거나 계산한 값)',
		RunReverts: '실패{hasWhy|true:: {why}|false:}',
		RunSucceedsPays: '다른 주소 {n}개에 지급',
		RunSucceedsNone:
			'{power|true:이 트랜잭션 자체로 움직이는 자산 없음. 그 뒤에 허용되는 일은 카드의 ‘이후’ 참고|false:{@who|signer:성공, {other|true:{owner}의|false:내} 잔액 변화 없음|observer:성공, {other|true:{owner}의|false:보낸 사람의} 잔액 변화 없음}}',
		RunSucceedsOther: '성공, {owner}: {list}',
		RunSucceedsList: '성공: {list}',
		RunNotRun: '{stopped|true:중간에 멈춤|false:실행하지 않음}{hasWhy|true:: {why}|false:}',
		NoRunForSignature: '서명은 시뮬레이션하지 않음',
		NotEffectiveNow: '{full|true:지금은 효력 없음: {why}|false:{x}}',
		DeclaredDefault: '이 주소에 관해 제3자가 밝힌 내용이 있어요',
		NothingDeclared: '제3자가 밝힌 내용은 없어요',
		NothingInferred: 'Elume에서 추정한 내용은 없어요',
		SpecificNote: '이 요청에만 해당하는 점 {n}개',
		GenericNote: '모든 실행에 공통인 한계 {n}개',
		SpecificUnknowns: '이 요청이 하는 일 중 일부는 확인되지 않았어요',
		NothingSpecific: '이 요청에만 해당하는 알 수 없는 점은 없어요',
		NothingUnknown: '알 수 없는 점이 없어요'
	},
	overview: {
		each: '항목별: {list}',
		manyMore: '{first} 외 {more}개',
		manyOf:
			'{@who|signer:{at|true:{owned|true:{owner}의|false:내} {list} 잔액|false:{owned|true:{owner}의|false:내} {hasList|true:{list}|false:토큰}}|observer:{at|true:{owned|true:{owner}의|false:보낸 사람의} {list} 잔액|false:{owned|true:{owner}의|false:보낸 사람의} {hasList|true:{list}|false:토큰}}}',
		many: '{@who|signer:{unlimited|true:{whom} 주소가 {of} 전부를 옮길 수 있도록 승인해요.|false:{whom} 주소가 {of}에서 각각의 승인 한도까지 옮길 수 있도록 승인해요.}|observer:{unlimited|true:이 트랜잭션은 {whom} 주소가 {of} 전부를 옮길 수 있게 승인해요.|false:이 트랜잭션은 {whom} 주소가 {of}에서 각각의 승인 한도까지 옮길 수 있게 승인해요.}}',
		changesInAll: '총 변화 {n}건',
		SendManyPays: '{pays}',
		SendManyEach: '각 금액: {list}',
		SendMany:
			'{@who|signer:{hasTo|true:{to} 주소로 |false:}{hasN|true:{n}번에 나눠 |false:}{hasTotal|true:총 {total}|false:{asset}} 보내요.|observer:이 트랜잭션은 {hasTo|true:{to} 주소로 |false:}{hasN|true:{n}번에 나눠 |false:}{hasTotal|true:총 {total}|false:{asset}} 보내요.}',
		HandControl:
			'{@who|signer:{by|none:|yours:{whose}에서 |other:{whose}에서 }{target} 컨트랙트의 제어권을 {to} 주소에 넘겨요{hasControl|true:. 넘기는 권한: {control}|false:}.|observer:{by|none:이 트랜잭션으로 |yours:{whose}에서 |other:{whose}에서 }{target} 컨트랙트의 제어권을 {to} 주소에 넘겨요{hasControl|true:. 넘기는 권한: {control}|false:}.}',
		RunEmitsApproval:
			'{@who|signer:실행 중 토큰{hasSymbol|true: {symbol}|false:}{hasTarget|true:({target})|false:} 컨트랙트가 직접 낸 이벤트에, 내가 {spender} 주소에 준 {size|unlimited:무제한 |amount:{amount} |other:}승인이 기록돼요.|observer:실행 중 토큰{hasSymbol|true: {symbol}|false:}{hasTarget|true:({target})|false:} 컨트랙트가 직접 낸 이벤트에, 보낸 사람이 {spender} 주소에 준 {size|unlimited:무제한 |amount:{amount} |other:}승인이 기록돼요.}',
		Unclear: '이 요청에는 무엇을 하는지 알려 주는 내용이 없어요.',
		Batch: '{hasN|true:호출 {n}건을|false:여러 호출을} 이 순서대로 실행해요:',
		DescribedCall:
			'표시 정의 파일은 이 호출을 “{title}” 호출로 설명해요{hasFn|true:({fn})|false:}{hasTo|true:. 호출 대상은 {to} 컨트랙트예요|false:}.',
		RunSucceeds:
			'{@who|signer:{state|count:내 지갑: 변화 {n}건|list:내 지갑: {list}|power:이 트랜잭션 자체로는 자산이 움직이지 않아요. 그 뒤에 허용되는 일은 ‘이후’에 있어요.|other:실행은 성공하고, 내 잔액에는 변화가 없어요.}|observer:{state|count:보낸 사람 지갑: 변화 {n}건|list:보낸 사람 지갑: {list}|power:이 트랜잭션 자체로는 자산이 움직이지 않아요. 그 뒤에 허용되는 일은 ‘이후’에 있어요.|other:실행은 성공하고, 보낸 사람의 잔액에는 변화가 없어요.}}',
		WhenExecuted:
			'{state|count:실행되면: 변화 {n}건|list:실행되면: {list}|power:실행되어도 이 트랜잭션 자체로는 자산이 움직이지 않아요. 그 뒤에 허용되는 일은 ‘이후’에 있어요.|other:실행 후 읽은 잔액에는 변화가 없어요.}',
		Reverts: '{hasWhy|true:실패: {why}|false:실패: 컨트랙트가 실행을 취소함}',
		OffChainSignature:
			'{hasSpender|true:서명할 때 서명 자체는 실행되지도, 체인에 전송되지도 않아요. 나중에 {spender} 주소에서 이 서명을 쓸 수 있어요(‘이후’ 참고).|false:서명할 때 서명 자체는 실행되지도, 체인에 전송되지도 않아요.}',
		Sentence: '{x}.',
		NotSimulated:
			'{state|Pending:시뮬레이션 중…|Inconclusive:실행이 중간에 멈췄어요: {why}|other:시뮬레이션하지 않았어요: {why}}',
		MaySpendAllAbove:
			'{@who|signer:{spender} 주소는 {sig|true:|false:승인이 철회되기 전까지 }언제든 위에 나온 토큰 {above}개 각각에 대해 {owned|true:{owner}의|false:내} 잔액 전부를 옮길 수 있어요.{sig|true: 승인을 철회해도 아직 쓰이지 않은 이 서명은 무효가 되지 않아요. 만료되거나 그 논스가 사용되어야만 더 이상 쓸 수 없어요.|false:}|observer:{spender} 주소는 {sig|true:|false:승인이 철회되기 전까지 }언제든 위에 나온 토큰 {above}개 각각에 대해 {owned|true:{owner}의|false:보낸 사람의} 잔액 전부를 옮길 수 있어요.{sig|true: 승인을 철회해도 아직 쓰이지 않은 이 서명은 무효가 되지 않아요. 만료되거나 그 논스가 사용되어야만 더 이상 쓸 수 없어요.|false:}}',
		MaySpendAllMore: '{first} 등 총 {total}개 토큰',
		MaySpendAllUntilRevoked:
			'{@who|signer:{spender} 주소는 {sig|true:|false:승인이 철회되기 전까지 }언제든 {owned|true:{owner}의|false:내} {list}{at|true: 잔액|false:} 전부를 옮길 수 있어요.{sig|true: 승인을 철회해도 아직 쓰이지 않은 이 서명은 무효가 되지 않아요. 만료되거나 그 논스가 사용되어야만 더 이상 쓸 수 없어요.|false:}|observer:{spender} 주소는 {sig|true:|false:승인이 철회되기 전까지 }언제든 {owned|true:{owner}의|false:보낸 사람의} {list}{at|true: 잔액|false:} 전부를 옮길 수 있어요.{sig|true: 승인을 철회해도 아직 쓰이지 않은 이 서명은 무효가 되지 않아요. 만료되거나 그 논스가 사용되어야만 더 이상 쓸 수 없어요.|false:}}',
		MaySpendUpToAbove:
			'{@who|signer:{spender} 주소는 {owned|true:{owner}에서|false:내 계정에서} 위에 나온 각 승인 한도(토큰 {above}개)까지 옮길 수 있어요.|observer:{spender} 주소는 {owned|true:{owner}에서|false:보낸 사람 계정에서} 위에 나온 각 승인 한도(토큰 {above}개)까지 옮길 수 있어요.}',
		MayControl:
			'{@who|signer:{hasOwner|true:{owner}에서 넘겨주면 그때부터 {controller} 주소가 {hasT|true:{t}|false:내 계정}의 제어권을 가질 수 있어요|false:이후 {controller} 주소가 {hasT|true:{t}|false:내 계정}의 제어권을 가질 수 있어요}{hasControl|true:. 넘어가는 권한: {control}|false:}.|observer:{hasOwner|true:{owner}에서 넘겨주면 그때부터 {controller} 주소가 {hasT|true:{t}|false:보낸 사람 계정}의 제어권을 가질 수 있어요|false:이후 {controller} 주소가 {hasT|true:{t}|false:보낸 사람 계정}의 제어권을 가질 수 있어요}{hasControl|true:. 넘어가는 권한: {control}|false:}.}',
		MayActAsDelegate:
			'{@who|signer:이후 {controller} 주소가 {hasWhere|true:{where}에서 |false:}{hasWhose|true:{whose}의|false:내} 대리인으로 행동할 수 있어요.|observer:이후 {controller} 주소가 {hasWhere|true:{where}에서 |false:}{hasWhose|true:{whose}의|false:보낸 사람의} 대리인으로 행동할 수 있어요.}',
		MayRunAsAccount:
			'{@who|signer:{called|true:실행되면 {code} 주소의 코드가 {hasOwner|true:{owner}|false:내 계정}의 권한으로 실행돼요. 그 계정이 할 수 있는 일은 무엇이든 할 수 있고, 계정에 있는 자산을 전부 옮길 수도 있어요.|false:이후 {code} 주소의 코드가 {hasOwner|true:{owner}|false:내 계정}의 권한으로 실행될 수 있어요. 그 계정이 할 수 있는 일은 무엇이든 할 수 있고, 계정에 있는 자산을 전부 옮길 수도 있어요.}|observer:{called|true:실행되면 {code} 주소의 코드가 {hasOwner|true:{owner}|false:보낸 사람 계정}의 권한으로 실행돼요. 그 계정이 할 수 있는 일은 무엇이든 할 수 있고, 계정에 있는 자산을 전부 옮길 수도 있어요.|false:이후 {code} 주소의 코드가 {hasOwner|true:{owner}|false:보낸 사람 계정}의 권한으로 실행될 수 있어요. 그 계정이 할 수 있는 일은 무엇이든 할 수 있고, 계정에 있는 자산을 전부 옮길 수도 있어요.}}',
		MayFill:
			'{hasUntil|true:{until}까지 유효해요. |false:}이 주문은 {hasVia|true:{via} 주소를 거쳐 |false:}체결될 수 있어요{hasGives|true:. 체결되면 나가는 자산: {gives}|false:}.',
		MayUseSignature:
			'{@who|signer:{hasSigner|true:{signer}의|false:내} 서명은 나중에 사용될 수 있어요.|observer:{hasSigner|true:{signer}의|false:보낸 사람의} 서명은 나중에 사용될 수 있어요.}',
		MayMoveEveryToken:
			'{@who|signer:{operator} 주소는 {hasOwner|true:{owner}|false:내 계정}에 있는 {collection} 토큰을 나중에 받는 것까지 모두, 승인이 철회될 때까지 옮길 수 있어요.|observer:{operator} 주소는 {hasOwner|true:{owner}|false:보낸 사람 계정}에 있는 {collection} 토큰을 나중에 받는 것까지 모두, 승인이 철회될 때까지 옮길 수 있어요.}',
		MayTransferWithSignature:
			'{by|payee:받는 사람인 {caller} 주소만 이 서명을 제출해서|caller:{caller} 주소만 이 서명을 제출해서|other:이 서명을 가진 누구나} {hasFrom|true:{from} 이후, |false:}{never|true:|false:{until} 전에 }{hasOwner|true:{owner}에서 |false:}{to} 주소로 {hasWhat|true:{what}|false:토큰} 한 번 옮길 수 있어요{never|true:(만료 없음)|false:}.'
	},
	listNames: {
		'OFAC sanctions': 'OFAC 제재',
		'Safe deployments': 'Safe 배포',
		'Uniswap deployments': 'Uniswap 배포'
	}
} satisfies BriefTemplates;
