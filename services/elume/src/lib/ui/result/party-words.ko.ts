/**
 * ①단계의 관련 주소, 호출 데이터 보기, ⑤단계 다이제스트의 말, 한국어(`party-words.ts`가 모든 언어에
 * 같은 코드로 문장을 골라요). `listName`, `answered`는 코드로 남아요(프로토콜 이름은 `displayName`을 거쳐 name.ko.ts에서 와요). GoPlus 같은
 * 제3자의 플래그는 그쪽의 주장으로만 옮기고, Elume의 판단처럼 쓰지 않아요. 한국어 작성자의 파일(docs/locales.md).
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

export const PARTY_KO = {
	tag: {
		ListedProtocol: 'Elume 표에 적힌 이름: {name}{hasCode|true: · {code}|false:}',
		OnBlockList: '{list} 목록에 있음',
		OnAllowList: '{list} 목록에 이름이 있음(표시 이름: {label})',
		OnTokenList: '{list} 토큰 목록에 있음{sym|true:(심볼: {symbol})|false:}',
		OnNoList: '{any|false:켜 둔 목록 어디에도 없음|true:확인한 목록 {n}개 어디에도 없음: {lists}}',
		ProviderFlag: '{provider}{day}: {flag}',
		Contract: '컨트랙트',
		NoCodeAtBlock: '이 블록 기준 코드 없음',
		DelegatedAccount: '위임된 계정(EIP-7702)',
		DeployedDaysBefore: '{pinned|true:이 블록보다 {days}일 전 배포|false:{days}일 전 배포}',
		SourceReproduced: '여기서 소스 코드 재현함',
		SourceByChannel: '소스 출처: {channel}',
		SourceNotFound: '소스 코드를 찾지 못함'
	},
	cardTag: {
		ListedProtocol: 'Elume 표에 이름이 있음{hasCode|true: · {code}|false:}',
		OnAllowList: '{list} 목록에 이름이 있음'
	},
	tagTitle: {
		OnBlockList: '{publisher}에서 공개한 차단 목록: 이 주소가 목록에 있다는 사실만 나타내요',
		DeployedDaysBefore: '프로필을 읽은 블록 {block} 기준',
		OnNoList: '켜 둔 목록 어디에도 없음',
		ListedProtocol:
			'Elume 표에는 이 체인의 이 주소가 이 이름으로 기록되어 있고, 코드 확인은 이 주소의 코드를 기록된 코드와 비교해요. 이것은 어떤 컨트랙트인지를 알려 줄 뿐, 서명한 내용으로 그 컨트랙트가 무엇을 할지는 알려 주지 않아요.',
		OnAllowList:
			'프로토콜이 직접 공개한 자기 컨트랙트 목록이에요. 어떤 컨트랙트인지를 알려 줄 뿐, 서명한 내용으로 그 컨트랙트가 무엇을 할지는 알려 주지 않아요.'
	},
	code: {
		Matches: '기록된 코드와 같음',
		Differs: '코드 다름',
		NotRead: '코드를 읽지 않음',
		NoHashOnFile: '보관된 해시 없음'
	},
	listName: (title) => title,
	listSep: ', ',
	flagRecorded: '(기록할 때 받은 응답{dated|true:, {day}|false:})',
	flagAnswered: '({dated|true:{day}에 받은 응답|false:오늘 받은 응답})',
	atBlock: '블록 {block} 기준으로 읽음',
	claimBy:
		'{by|GoPlus:GoPlus에 따르면({hasHost|true:{host}, |false:}소스 비공개 서비스)|other:Blockscout에 따르면{hasHost|true:({host})|false:}}',
	bytes: '{n}바이트',
	days: '{pinned|true:이 블록보다 {d}일 전|false:{d}일 전}',
	daysTitle: '블록 {block} 기준',
	block: '블록 {n}',
	nonce: '논스 {n}',
	txs: '트랜잭션 {n}건{more|true: 이상|false:}',
	list: {
		BlockList: '{list} 목록에 있음({publisher}에서 공개)',
		AllowList: '{list} 목록에 이름이 있음{hasLabel|true:(표시 이름: {label})|false:}',
		TokenList: '{list} 토큰 목록에 있음{hasLabel|true:(표시 이름: {label})|false:}'
	},
	notLoaded: '읽지 못함: {titles}',
	goplusCreated: '악성 컨트랙트 {n}개 생성',
	from: {
		kind: {
			Descriptor: 'ERC-7730 표시 정의 파일',
			TokenList: '토큰 목록(ERC-20 템플릿 적용)',
			SelectorTemplate: '함수 셀렉터로 고른 ERC-20 템플릿',
			AbiReproduced: '여기서 재현한 소스 코드{named|true:({channel})|false:}',
			Reproduced: '여기서 재현한 소스 코드{named|true:({channel})|false:}',
			AbiByChannel: '{named|true:{channel}|false:소스 출처}에서 제공한 ABI(여기서 컴파일하지 않음)',
			ChannelWord: '{named|true:{channel}|false:소스 출처}에서 제공한 ABI(여기서 컴파일하지 않음)',
			ListedCode: 'Elume 목록에 있는 컨트랙트의 ABI',
			SignatureDatabase:
				'함수 셀렉터가 일치하는 공개 시그니처 데이터베이스: 인자 이름이 없고, 다른 함수가 같은 셀렉터를 쓸 수도 있어요'
		},
		none: '이름을 알려 주는 출처 없음',
		via: '; 구현 컨트랙트 {via} 경유'
	},
	// 기록본의 응답은 기록할 때의 것이에요(데이터에 날짜가 있으면 그 날짜). 「오늘」이 되지 않아요.
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		const when =
			d === 'recorded'
				? '기록할 때'
				: recorded
					? `기록할 때(${d})`
					: d === 'today'
						? '오늘'
						: `${d}에`;
		return `${when} 받은 응답(블록 ${readable(a.after, intl).full} 기준 아님)`;
	},
	unlisted: '어느 목록에도 없는 토큰 {n}개 더',
	likeListed:
		'{kind|Same:{list} 목록의 {symbol} 토큰과 같은 심볼, 다른 주소|CaseDiffers:{list} 목록의 {symbol} 토큰과 대소문자만 다른 심볼, 다른 주소|HiddenCharacters:보이지 않는 문자를 빼면 {list} 목록의 {symbol} 토큰과 같은 심볼, 다른 주소|LookAlike:{list} 목록의 {symbol} 토큰과 비슷해 보이는 심볼, 다른 주소|other:{list} 목록의 {symbol} 토큰과 비슷한 심볼, 다른 주소}',
	disagree: '{field}: {list} 기준 {listed}, Elume 표 기준 {elume}',
	gapReasons: {
		NotAnsweredYet: '아직 응답 없음',
		NoAnswer: '제공처가 응답하지 않음',
		ErrorStatus: '오류 상태 코드가 돌아옴',
		RpcNull: 'RPC가 아무것도 반환하지 않음',
		NoRecord: '제공처에 이 주소의 기록이 없음',
		ChainNotCovered: '이 체인은 제공처의 지원 범위 밖',
		SwitchedOff: '설정에서 꺼 둠',
		SkippedForBudget: '요청 수를 줄이려고 건너뜀',
		NotRead: '읽지 않음',
		IdentifiedByCodeHash: '조회하지 않음(코드 해시로 식별함)',
		SignersOwnAccount: '조회하지 않음(서명자 본인의 계정)'
	},
	gapReason: ': {reason}',
	proxyNames: '구현 컨트랙트 기준 이름: {impl} · 프록시 자체 이름: {proxy}',
	claimant: {
		Erc7730Descriptor: 'ERC-7730 표시 정의 파일',
		Attestation: '감사 기관 보증(ERC-8176)',
		SourceChannel: '소스 출처',
		TheToken: '토큰 자체',
		ExplorerProfile: '블록 탐색기 프로필',
		ElumeList: 'Elume 목록',
		ChainDirectory: '체인 디렉터리',
		CowApi: 'CoW API',
		ListPublisher: '목록 게시자',
		GoPlus: 'GoPlus',
		ElumeInference: 'Elume의 추정',
		Other: '기타 출처'
	},
	profile: '주소 프로필',
	deployerOf: '배포자 프로필',
	label: {
		kind: '종류',
		age: '배포 시점',
		deployer: '배포자',
		activity: '활동',
		balance: '잔액',
		holdings: '보유 토큰',
		name: '탐색기 표시 이름',
		mark: '탐색기 표시',
		goplus: 'GoPlus',
		lists: '목록',
		differences: '두 출처의 정의가 달라요'
	},
	word: {
		contract: '컨트랙트',
		noCode: '코드 없음(일반 계정)',
		noCodeAtBlock: '그 블록 기준 코드 없음',
		deployerSender: '배포자(생성 트랜잭션을 보낸 주소)',
		creatorInTx: '생성자(그 트랜잭션에서 생성을 실행한 주소)',
		deployerPerSourcify: 'Sourcify: 배포자(생성 트랜잭션을 보낸 주소)',
		creatorPerBlockscout: 'Blockscout: 생성자(생성을 실행한 주소)',
		delegatedTo: '위임 대상',
		goplusOff: '설정에서 꺼 둠',
		goplusPending: '조회하는 중…',
		goplusNoFlag: '응답에 플래그 하나도 없음(기록이 있는 주소에만 플래그를 붙임)',
		goplusNoData: '이 체인 데이터 없음',
		onNoList: '켜 둔 목록 어디에도 없음',
		notOnLoaded: '읽은 목록 어디에도 없음',
		noListEnabled: '켜 둔 목록 없음',
		listsLoading: '목록을 불러오는 중…',
		moreTokens: '외 더 있음',
		atLeast: '이상'
	},
	noProfile: '주소 프로필 없음',
	gap: '확인되지 않음',
	firstSeen: '첫 트랜잭션',
	why: '이유',
	copy: '복사',
	goplusSays: 'GoPlus 응답: ',
	// GoPlus가 붙인 플래그 이름(그쪽의 주장): 「GoPlus 응답: 」 뒤에 와요.
	goplusFlag: {
		Cybercrime: '사이버 범죄 연루',
		MoneyLaundering: '자금 세탁 연루',
		FinancialCrime: '금융 범죄 연루',
		DarkwebTransactions: '다크웹 거래 이력',
		PhishingActivities: '피싱 활동 연루',
		StealingAttack: '탈취 공격 연루',
		BlackmailActivities: '협박 연루',
		Sanctioned: '제재 대상',
		Mixer: '믹서',
		FakeKyc: '허위 KYC 연루',
		FakeToken: '사칭 토큰 연루',
		FakeStandardInterface: '표준 인터페이스 위장',
		HoneypotRelatedAddress: '허니팟 관련(살 수는 있지만 팔 수 없는 토큰)',
		MaliciousMiningActivities: '악성 마이닝 연루',
		GasAbuse: '가스 악용',
		Reinit: '재초기화(reinit) 연루',
		BlacklistDoubt: '악성 행위 의심'
	},
	views: {
		label: '같은 호출 데이터를 읽는 세 가지 방법',
		key: { descriptor: '표시 정의 파일', abi: 'ABI', raw: '원본' },
		absent: {
			descriptor: '표시 정의 파일 없음',
			abi: '디코딩할 ABI 없음',
			raw: '호출 데이터 없음'
		},
		noDescriptor: {
			NoneRegistered: '등록된 표시 정의 파일이 없어요',
			NoCodeAtAddress: '이 체인에서 이 주소에 코드가 없어서, 적용되는 표시 정의 파일이 없어요'
		},
		provenance: '이름 출처: ',
		registry: 'ERC-7730 레지스트리',
		official: '공식 레지스트리',
		attested: '감사 기관 보증 있음',
		unattested: '감사 기관 보증 없음',
		template: '셀렉터 템플릿 기준',
		listed: '{by} 토큰 목록과 ERC-20 템플릿 기준',
		selector: '셀렉터',
		length: '길이',
		hex: '데이터',
		digest: '호출 데이터 다이제스트',
		showAll: '{n}바이트 모두 보기'
	},
	compare: {
		title: '다이제스트',
		term: {
			calldata: '호출 데이터 다이제스트(ERC-8213)',
			eip712: 'EIP-712 다이제스트',
			domain: '도메인 해시(Domain Hash)',
			message: '메시지 해시(Message Hash)',
			erc191: '서명 다이제스트(EIP-191)',
			userOpHash: 'userOpHash',
			authorization: 'EIP-7702 위임 서명 해시'
		},
		hint: {
			calldata:
				'ERC-8213을 지원하는 지갑이나 하드웨어 지갑은 블라인드 서명할 때 호출 데이터의 이 다이제스트를 보여 줘요. 정확히 일치해야 해요',
			eip712: '실제로 서명되는 해시예요. 해시 하나만 보여 주는 지갑이라면 이 값을 보여 줘야 해요',
			domain:
				'하드웨어 지갑이 구조화 데이터를 블라인드 서명할 때 ‘Domain hash’로 보여 주는 값이에요. 일치해야 해요',
			message:
				'하드웨어 지갑이 구조화 데이터를 블라인드 서명할 때 ‘Message hash’로 보여 주는 값이에요. 일치해야 해요',
			erc191:
				'EIP-191 접두사를 붙여 실제로 서명되는 해시예요. 해시를 보여 주는 지갑이라면 이 값을 보여 줘야 해요',
			userOpHash:
				'EntryPoint가 이 유저 오퍼레이션에 대해 계산하는 해시예요. userOpHash를 보여 주는 지갑이나 번들러라면 이 값을 보여 줘야 해요',
			authorization:
				'이 위임 서명에 대해 실제로 서명되는 해시예요. 위임 서명 해시를 보여 주는 지갑이나 하드웨어 지갑이라면 이 값을 보여 줘야 해요'
		},
		call: '호출 {n}',
		notComputed: '계산하지 않음',
		bytes: '{n}바이트'
	},
	claimMark: '자체 표기',
	claimTitle: '토큰이 스스로 밝힌 심볼(symbol()) · 목록에서 온 표기가 아님',
	listsLink: '목록과 출처'
} satisfies PartyText;
