/**
 * 항목의 세부 내용, 한국어(`details.ts`가 모든 언어에 같은 코드로 문장을 고르고 채워요). `fixed`의
 * 키는 코어가 쓰는 영어 제목이에요. 한국어 작성자의 파일(docs/locales.md).
 *
 * EIP-7702 authorization은 「위임 서명」이라고 써요(「승인」은 토큰 승인에만 써요).
 */
import type { DetailsText } from './details.ts';

export const DETAILS_KO = {
	sep: { list: ', ', clause: '; ', comma: ', ', end: '.' },
	field: {
		Code: '코드',
		Nonce: '논스',
		Balance: '네이티브 코인 잔액',
		Name: '이름',
		Creation: '생성',
		Age: '배포 시점',
		Deployer: '배포자',
		Transactions: '트랜잭션',
		FirstTransaction: '첫 트랜잭션',
		Tokens: '보유 토큰',
		ExplorerMark: '탐색기 표시',
		GoPlus: 'GoPlus'
	},
	rawUnits: '{token} 토큰 최소 단위 {n}',
	channelToday: ' (소스 출처의 오늘 기준)',
	profile: {
		delegated: '{delegate}의 코드 실행(EIP-7702 위임)',
		contract: '컨트랙트(코드 {bytes}바이트)',
		account: '이 블록 기준 코드 없음(일반 계정)',
		nonceContract: '{n}(컨트랙트는 생성한 컨트랙트 수 + 1)',
		nonceAccount: '보낸 트랜잭션 {n}건',
		creationTx: '트랜잭션 {hash}',
		creationBlock: '블록 {block}',
		creationCalled: '{address} 주소로 보낸 트랜잭션',
		age: '블록 {block}보다 {days}일(블록 {blocks}개) 전에 생성',
		deployer: '{address} 주소가 생성 트랜잭션을 보냄',
		transactionsAtLeast: '{n}건 이상(Blockscout 첫 페이지 기준)',
		noFirstTransaction: '목록에 없음',
		firstTransaction: '{hash}{inBlock|true: (블록 {block})|false:}{dated|true: ({time})|false:}',
		noTokens: 'ERC-20 토큰 없음',
		moreTokens: ' 외 더 있음',
		goplusSource: ' (data_source: {sources})',
		goplusNoFlag:
			'GoPlus 응답에 이 주소의 플래그 필드가 하나도 없어요. GoPlus는 기록이 있는 주소에만 플래그를 달아요',
		goplusFlag: '{field}: {answer}',
		goplus: 'GoPlus 응답: {flags}{source}',
		row: '{whose}{name}: {value}',
		gap: '{whose}{name} 확인되지 않음: {why}',
		deployerOf: '배포자 {address}: '
	},
	refusal: {
		UsageLimit: '사용 한도 도달',
		MethodNotOffered: '이 메서드를 제공하지 않음',
		StatePruned: '상태 데이터가 정리됨(pruned)',
		AnswerTooLarge: '응답이 너무 큼',
		Timeout: '시간 초과',
		Other: '거부함'
	},
	refusalOf: '{endpoint}: {refusal}',
	more: '{endpoint} 응답{coded|true:(오류 코드 {code})|false:} 원문: “{message}”',
	SignInUriHost:
		'메시지에 적힌 사이트는 {domain} 도메인인데, URI {uri} 주소는 {host} 호스트에 있어요. 로그인되는 세션은 {domain} 도메인이 아니라 {host} 호스트의 세션이에요.',
	SignInResourceHosts: '메시지는 도메인 {domain} 외에 {hosts} 호스트의 리소스 권한도 부여해요.',
	SignInNoExpiry:
		'메시지에 만료 시각(Expiration Time)이 없어서, 시작되는 세션의 종료 시점이 정해져 있지 않아요.',
	SignInLongExpiryFromBlock:
		'메시지에 발급 시각(Issued At)이 없어요. 읽은 블록 {block}{dated|true: ({time})|false:}부터 세면 {expires}에 만료돼요. 로그인되는 세션이 1년 이상 유효할 수 있어요.',
	SignInLongExpiry:
		'{issued}에 발급되어 {expires}에 만료돼요. 로그인되는 세션이 1년 이상 유효할 수 있어요.',
	TypedDataOtherChain:
		'요청에 구조화 데이터와 함께 적힌 체인: {request}. 구조화 데이터의 도메인에 적힌 체인: {domain}. 서명은 지갑이 어느 체인에 있든 체인 {domain}에서 검증돼요.',
	PastDeadline:
		'{forToken|true:{token} 토큰에 적힌|false:적힌} 시각 {deadline}: 블록 {block}의 시각({blockTime})보다 이전이에요.',
	DelegatecallTargets:
		'일괄 호출이 {targets} 주소를 DELEGATECALL로 호출해요. 그 코드는 Safe의 권한으로 실행되고, Safe의 스토리지와 자산을 제어할 수 있어요.',
	InitCode: '컨트랙트를 생성하는 초기화 코드(init code)예요. 길이는 {bytes}바이트예요.',
	NoDatabaseNameFits:
		'시그니처 데이터베이스에 {selector} 셀렉터의 이름이 {n}개 있지만, 호출 데이터 길이에 인자가 맞는 이름은 없어요. 함수를 식별하지 못했어요.',
	ZoneWithoutCode: '주문의 zone {zone} 주소에는 블록 {block} 기준 코드가 없어요.',
	ZoneSeaport11:
		'{head} Seaport 1.1의 공개된 코드에 따르면, 제한 주문은 주문자와 zone 자신을 뺀 모든 체결자를 zone이 허용해야 해요. 코드가 없는 계정은 아무것도 허용하지 않으므로, 주문자나 zone 주소의 키를 가진 사람만 이 주문을 체결할 수 있어요(그 주소에 코드가 배포되기 전까지).',
	ZoneSeaport:
		'{head} Seaport {version}의 공개된 코드에 따르면, 제한 주문은 zone이 직접 보내지 않은 모든 체결을 zone이 허용해야 하고 주문자도 예외가 아니에요. 코드가 없는 계정은 아무것도 허용하지 않으므로, zone 주소의 키를 가지고 zone으로서 보내는 사람만 이 주문을 체결할 수 있어요(그 주소에 코드가 배포되기 전까지).',
	AllowanceAtBlock:
		'블록 {block} 기준 {token} 토큰의 승인 한도: 승인 대상 {spender}, 최소 단위 {amount}{expires|true:, {time}에 만료|false:}.',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock:
			'소스 출처는 오늘 기준으로 답했고, Elume에서는 요청한 블록을 읽었어요.',
		BothNow: '둘 다 현재 시점의 값이에요.',
		Unknown: ''
	},
	proxyNone: '없음',
	ProxyReadingsDisagree:
		'{channel}에 따르면 {kind} 유형이고, 구현 컨트랙트는 {implementations} 주소예요. Elume에서 읽은 구현 컨트랙트: {own}{atBlock|true: (블록 {block})|false:}. {when}',
	earlierWhat: ' (계정 {accounts}개, 스토리지 슬롯 {slots}개)',
	EarlierApplied: '블록 {block}에서 이 트랜잭션보다 앞선 트랜잭션 {n}건을 반영했어요{what}.',
	EarlierNotApplied:
		'블록 {block}에서 이 트랜잭션보다 앞선 트랜잭션 {n}건은 반영하지 않았어요.{why|refused: {refused}|node: 노드 응답 원문: “{node}”|other:}',
	AuthorizationAllChains:
		'이 위임 서명의 chainId는 0이에요. 모든 체인에서 유효하고, 어느 체인에서든 계정을 {delegate}의 코드에 위임해요.',
	nonceAt: '(블록 {block})',
	nonceOnChain:
		' 체인 {chain} 기준이에요. 이 위임 서명은 모든 체인에서 유효하므로, 다른 체인에서는 상황이 다를 수 있어요.',
	nonceStanding: {
		AlreadyUsed:
			'위임 서명의 논스: {signed}. 계정의 현재 논스{atBlock|true:{at}|false:}: {current}. 이미 사용된 논스라서 적용되지 않아요.',
		UsableNow:
			'위임 서명의 논스 {signed}: 계정의 현재 논스{atBlock|true:{at}|false:} 값과 같아요. 다른 사람이 보내면 지금 바로 적용될 수 있어요.',
		UsableInOwnTransaction:
			'위임 서명의 논스 {signed}: 계정의 현재 논스{at} {current}보다 1 커요. 계정이 직접 보내는 트랜잭션에서 적용될 수 있어요.',
		LaterNonce:
			'위임 서명의 논스 {signed}: 계정의 현재 논스{at} {current}보다 뒤예요. 그 앞의 논스가 모두 사용된 뒤에야 적용될 수 있어요.',
		NotDetermined:
			'위임 서명의 논스 {signed}: 계정의 현재 논스는 확인되지 않았어요(서명자를 알 수 없거나 논스를 읽지 못함). 그래서 적용될 수 있는지 알 수 없어요.'
	},
	DelegationAssumed:
		'계정이 {delegate}의 코드를 실행한다고 가정하고 요청을 읽었어요(읽은 값이 아니라 가정이에요).',
	OtherEvents:
		'로그 {n}개는 표준 토큰 이벤트가 아니에요. 이 로그가 알리는 내용은 여기에 표시하지 않아요.',
	RegistryUnread:
		'ERC-7730 레지스트리를 읽지 못했어요({reason}). 여기서는 어떤 내용도 표시 정의 파일에 따라 표시하지 않았어요.',
	envOwnHeader: '블록의 시각, coinbase, 난수는 그 블록 헤더의 값이에요',
	envShifted: '블록의 시각(+{seconds}초), coinbase, 난수는 상태를 읽은 블록에서 가져왔어요',
	envEthereums: ' (이더리움 기준, 체인 {chain} 자체의 규칙은 다를 수 있음)',
	RunEnvironment:
		'가스비를 받지 않아요(GASPRICE와 BASEFEE를 0으로 읽음). 실제 요청에는 가스비도 들어요. 보낸 사람 계정의 논스는 확인하지 않아요. {header}. 규칙: {rules}{other}.',
	ordersNamed: '. 위임 코드에 적힌 주소 {n}개에 대해서도 마찬가지였어요',
	OrdersRefused:
		'거부됨: 이 계정이 아닌 주소가 {tried} 함수로 1 wei를 보내 달라고 요청했지만, 계정은 보내지 않았어요{named}. 탐색해 본 결과이고, 다른 함수와 호출자는 시도하지 않았어요.',
	Precompile:
		'{address} 주소는 프리컴파일({name})이에요. 이 주소에서는 내장 코드가 실행되고, 아무것도 배포할 수 없으며, 이 주소로 보낸 금액은 되찾을 수 없어요.',
	NoCodeAt: '{role} {address} 주소에는 블록 {block} 기준 코드가 없어요.',
	signerIsSender: ', 보낸 사람 본인',
	signerNotSender: ', 보낸 사람 아님: 보낸 사람의 계정이 아니라 이 계정을 위임해요',
	signerForm: {
		YParity: '',
		LegacyV: ' (예전 방식 v 값 {v}, 패리티 v − 27로 읽음)',
		HighS: ' (s 값이 상위 절반에 있어 그대로는 거부되지만, s를 하위 형태로 바꾸면 유효함)'
	},
	AuthorizationSigner: '{signer}{who}{form}.',
	AuthorizationHighS:
		'{index}번 위임 서명은 높은 s 값(high-s)으로 서명됐어요. 프로토콜은 이 형태 그대로는 거부하지만(EIP-2), 이 서명을 가진 누구나 s를 하위 형태로 바꿀 수 있고, 그러면 {signer} 주소의 유효한 위임 서명이 돼요. 위임은 그대로 이어질 수 있어요.{given|true: 이 트랜잭션에는 원래 형태로 들어 있어서 이 위임 서명은 건너뛰어요.|false:}',
	SafeSignsMessage:
		'실행되면 Safe {safe} 계정이 {bytes}바이트 메시지(SafeMessage 해시 {hash})를 서명된 것으로 표시해요. 이후 이 Safe의 ERC-1271 검사는 소유자가 다시 서명하지 않아도 이 메시지를 Safe의 서명으로 받아들여요.{mayBeHash|true: 메시지가 32바이트라서 어떤 데이터의 해시일 수도 있고, Safe가 무엇을 받아들이는지는 메시지만으로 알 수 없어요.|false:}',
	TrailingBytes:
		'호출 데이터에는 표시된 모든 인자 뒤에 {bytes}바이트가 더 있어요. 그 주소의 코드는 이 바이트를 읽을 수 있고, 여기서는 그 내용을 보여 주지 않아요.',
	DutchAuctionAt:
		'블록 {block} 시각{dated|true: ({time})|false:} 기준 {now}. {start}에 {startAmount}에서 시작해 {end}에 {endAmount}까지 바뀌어요{zero|true:(마지막에는 0)|false:}.',
	DutchAuction:
		'지급 항목 {item}: {start}부터 {end}까지 {startAmount}에서 {endAmount}까지 줄어들어요{zero|true:. 끝 무렵에 체결되면 거의 또는 전혀 지급하지 않아요|false:}.',
	proceedsNone: '{@who|signer:나에게는 지급되지 않음|observer:보낸 사람에게는 지급되지 않음}',
	proceedsSome:
		'{@who|signer:내가 받는 금액: {amount} 이상|observer:보낸 사람이 받는 금액: {amount} 이상}',
	proceedsEach:
		'{recipient} 주소에 {other} 이상 지급, 주문이 그 토큰으로 지급하는 금액의 {share}({mine})',
	ProceedsMaterial: '{list}.',
	ProceedsFee:
		'{list}: 1% 이하이고 나머지는 {@who|signer:나에게|observer:보낸 사람에게} 지급되므로, 대금을 나눠 받는 것이 아니라 수수료예요.',
	SignerDelegated:
		'{account} 계정은{atBlock|true: 블록 {block} 기준으로|false:} {delegate}의 코드를 실행해요.',
	readHash: ' ({hash})',
	readChain: ' (체인 {chain})',
	ReadAtFirst:
		'블록 {block}{h}{chain}: 트랜잭션 {tx}의 블록 바로 앞 블록이에요. 시뮬레이션은 이 상태에서 시작해요(이 트랜잭션이 블록의 첫 트랜잭션이에요).',
	ReadAtApplied:
		'트랜잭션 {tx} 직전(블록 {next}의 인덱스 {position}){chain}: 블록 {block} 이후 상태에 같은 블록의 앞선 트랜잭션을 반영한 상태예요.',
	ReadAtNotApplied:
		'블록 {block}{h}{chain} 이후의 상태예요. 트랜잭션 {tx} 직전(블록 {next}의 인덱스 {position})이 아니라서, 그 블록에서 이 트랜잭션보다 앞선{indexed|true: {index}건의|false:} 트랜잭션은 반영되지 않았어요.',
	ReadAt: '블록 {block}{h}{chain}{latest|true:, 분석을 시작할 때의 최신 블록|false:}',
	channel: {
		SaysVerified: '검증됐다고 밝힘{said|true: ({text})|false:}',
		NotVerified: '검증되지 않음',
		NoAnswer: '쓸 수 있는 응답 없음{said|true: ({text})|false:}',
		NotForThisChain: '이 체인을 지원하지 않음',
		NotAsked: '조회하지 않음'
	},
	channelOf: '{channel}: {what}',
	SourcesFound: '{channel}의 {contract}, {language}, 컴파일러 {compiler}{today}',
	calledWhose: { implementation: '구현 컨트랙트의', contract: '컨트랙트의' },
	channelUnnamed: '소스 출처',
	CalledReproduced: '{signature} (여기서 재현한 {whose} ABI로 해시를 계산함)',
	CalledFunction:
		'{signature}: {whose} ABI에서 가져왔어요. 시그니처의 해시는 {selector} 값과 일치하지만, 이 ABI는 {channel} 쪽의 주장이고 여기서 재현하지 않았어요.',
	DecodedReproduced:
		'온체인 코드를 재현한 소스 코드의 ABI로 여기서 디코딩함(이름도 그 소스 코드 기준)',
	Decoded:
		'{channel} 쪽에서 제공한 ABI로 여기서 디코딩했어요. 이 ABI는 여기서 재현하지 않았으므로, 인자 유형과 이름은 그쪽의 주장이에요.',
	fixed: {
		'No verified sources':
			'응답한 소스 출처 중 이 코드의 소스 코드를 가진 곳이 없어서, 코드가 무엇을 하는지 읽을 수 없어요.',
		'What a simulation cannot promise':
			'요청이 블록에 포함되기 전에 체인이 바뀔 수 있어요(잔액, 가격, 승인 한도, 먼저 처리되는 다른 트랜잭션). 그래서 위의 숫자가 시뮬레이션한 상태에서는 모두 정확하더라도 결과는 달라질 수 있어요.',
		"Events are the tokens' own account":
			'토큰 이벤트는 토큰 컨트랙트가 스스로 내보내기로 한 것이고, balanceOf, symbol(), decimals()도 그 컨트랙트의 코드예요. 컨트랙트는 어떤 이벤트든 내보내고 어떤 값이든 답할 수 있어요. 네이티브 코인 변화는 시뮬레이션한 상태 자체에서 나와요.',
		'Upgradeable proxy':
			'어떤 코드를 실행할지가 프록시에 저장되어 있어서, 프록시를 제어하는 쪽은 언제든 다른 코드로 바꿀 수 있어요. 아래 내용은 지금 상태를 기준으로 해요.',
		'Delegates the account (EIP-7702)':
			'이 트랜잭션에는 EIP-7702 위임 서명이 들어 있어요. 프로토콜이 적용하는 위임 서명마다 서명자 계정의 코드를 목록에 적힌 컨트랙트로 설정하고, 그 컨트랙트가 계정이 가진 모든 것을 제어하게 돼요. 각 위임 서명이 적용되는지는 그 옆에 적혀 있어요.',
		'What the signed authorization does':
			'서명하면 이 튜플은 가진 사람 누구나 EIP-7702 트랜잭션(타입 4)에 넣을 수 있는 권한이 돼요. 어느 계정이 보내든 프로토콜은 서명자 계정의 코드를 위임 대상의 코드로 설정하고, 다른 위임 서명이 대신할 때까지 그 코드가 계정이 가진 모든 것을 제어해요.',
		'Transaction type: not stated': '유형도, 유형별 필드도 없어요. 지갑이 정해요.',
		'Names shown for addresses':
			'토큰 이름과 심볼은 토큰 컨트랙트 자체에서, ENS 이름은 정방향으로 다시 확인한 역방향 레코드에서 가져와요. 컨트랙트는 스스로 어떤 이름이든 붙일 수 있어요. 이름마다 옆에 주소를 함께 표시해요.',
		'What the items are worth':
			'여기서는 가격을 알 수 없어요. 주문이 내주는 것과 주문자에게 돌아오는 것을 직접 비교해 보세요.',
		'Who the spender is':
			'승인 대상이 알려진 컨트랙트인지 누군가의 계정인지는 여기서 확인하지 않아요.',
		'What accepts this signature':
			'메시지 서명은 그 서명을 넘겨받은 코드나 서비스가 검증해요. 요청에는 그곳이 어디인지 적혀 있지 않아서, 무엇으로 받아들여지는지 확인할 수 없어요.',
		'Where this signature is used':
			'메시지 서명은 본문에 적혀 있지 않은 한 특정 사이트, 컨트랙트, 체인에 묶이지 않아요. 어디에서 쓰일지는 요청만으로 확인할 수 없어요.',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'첫 줄이 로그인 형식이에요. 적힌 도메인이 서명을 요청한 사이트와 같은지는 확인하지 않았고, 메시지의 나머지 부분은 해석하지 않았어요.'
	}
} satisfies DetailsText;
