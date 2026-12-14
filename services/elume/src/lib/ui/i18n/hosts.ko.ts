/**
 * 호스트 목록(#lib/hosts.ts)의 한국어: `id`마다 하나씩 대응하며, 말만 바꾸고 사실은 바꾸지 않습니다.
 * 무엇을, 누구에게, 언제 보내는지는 영어 원문과 한 구절씩 일치합니다. 영어가 여전히 유일한 원본이고,
 * `/api/v1/config`는 계속 영어로 제공합니다. 항목이 하나라도 빠지거나 남으면 타입 검사를 통과하지 못합니다.
 *
 * 개인정보 처리방침 페이지의 표 칸이라 모든 칸을 명사형(~음, 명사)으로 끝냅니다. 호스트 이름, 경로, 메서드 이름은 백틱으로 감쌉니다
 * (페이지에서 코드로 표시). `host`는 영어 호스트 칸에 설명 문구가 있을 때만 둡니다.
 */
import { ETHEREUM_DATA_REQUESTS as R, type HostId, type HostWords } from '#lib/hosts.ts';

/** 영어의 `CHAIN_READS`에 해당: 여러 번 나오는 구절은 같은 말로 씁니다. */
const CHAIN_READS =
	'JSON-RPC 읽기 요청: 관련된 주소의 코드, 스토리지 슬롯, 잔액, 논스, 그 주소들에 대한 조회 호출(`eth_call`), 블록 헤더; 해시나 링크로 입력한 트랜잭션(또는 어떤 트랜잭션 직전의 상태)이라면, 그 트랜잭션과 영수증(receipt), 블록을 읽기 위한 그 트랜잭션의 해시';

/** 영어의 `BLOCK_TRACE`에 해당: 공개 RPC에만 요청하고, Elume 중계 서버에는 절대 요청하지 않습니다(트레이스를 제공하지 않음). */
const BLOCK_TRACE =
	'트랜잭션 직전의 상태가 필요할 때(해시로 입력한 트랜잭션, 또는 ‘상태 기준’에 트랜잭션 해시를 넣은 경우) 그 블록의 트레이스: 블록 해시를 넣은 `debug_traceBlockByHash`';

const NOTHING_ABOUT_YOU = '이용자나 요청에 관한 정보는 없음';
const ONCE_A_DAY = '하루에 최대 한 번, 저장된 목록이 하루보다 오래됐을 때';
const AFTER_INSPECT = '브라우저에서만, ‘분석하기’를 누른 뒤에 보냄';
const FIVE_INSTANCES = '(Blockscout) 위의 인스턴스 5곳';

export const hostsKo = {
	'site-rpc-relay': {
		host: '(이 사이트) `/api/rpc`',
		use: 'Elume RPC 중계 서버: 체인 읽기와 시뮬레이션용 액세스 리스트',
		sends: `${CHAIN_READS}; 시뮬레이션을 위해 \`eth_createAccessList\` 호출에 담은 트랜잭션 전체(보내는 주소, 대상, 금액, 호출 데이터); 네트워크를 지정하지 않고 입력한 트랜잭션 해시라면, 그 트랜잭션을 찾으려고 중계 서버가 지원하는 네트워크마다 보내는 그 해시(\`eth_getTransactionByHash\`)`,
		when: '지원하는 체인에서 하는 모든 분석. 단, 직접 지정한 RPC가 응답하면 보내지 않음'
	},
	'alchemy-relay-node': {
		use: 'Elume RPC 중계 서버 뒤에 있는 노드(중계 서버는 읽기 호출만 전달함)',
		sends: `중계 서버가 받은 내용: ${CHAIN_READS}; \`eth_createAccessList\`에 담긴 트랜잭션 전체; 트레이스는 절대 보내지 않음`,
		when: 'Elume RPC 중계 서버가 체인을 읽거나 Elume 서버에서 하는 분석이 체인을 읽을 때마다'
	},
	'own-rpc': {
		host: '(직접 지정한 RPC가 있는 경우 그 RPC)',
		use: '체인 읽기와 액세스 리스트. 가장 먼저 요청함',
		sends: `${CHAIN_READS}; \`eth_createAccessList\`에 담긴 트랜잭션 전체; ${BLOCK_TRACE}`,
		when: 'RPC를 직접 지정했을 때'
	},
	'ethereum-data-chain': {
		use: '체인 데이터: 그 체인의 공개 RPC 목록과 체인 이름, 네이티브 코인(이름, 심볼, 소수점 자릿수). ERC-7730 표시 정의 파일에는 절대 쓰지 않음',
		sends: `URL에 담긴 체인 ID(\`${R.chain}\`)`,
		when: '코어에 공개 RPC가 필요할 때(Elume 중계 서버를 쓸 수 없거나 다른 체인인 경우), 그리고 체인과 코인의 이름을 표시할 때'
	},
	'ethereum-data-logos': {
		use: `네트워크와 토큰의 로고(\`${R.logos}\`)`,
		sends: `URL에 담긴 체인 ID와, 토큰 로고라면 토큰 주소; ${AFTER_INSPECT}`,
		when: '체인이나 토큰이 나오는 보고서를 표시할 때'
	},
	'ethereum-data-tokens': {
		use: `토큰 데이터: 토큰의 이름, 심볼, 소수점 자릿수(\`${R.token}\`)`,
		sends: `URL에 담긴 체인 ID와 토큰 주소; ${AFTER_INSPECT}`,
		when: '보고서에 토큰이 나올 때'
	},
	'ethereum-data-chain-index': {
		use: `디렉터리에 있는 모든 체인의 목록(체인 ID, 이름, 약칭, 코인 심볼). 네트워크 선택기에서 이름으로 네트워크를 찾는 데 씀(\`${R.index}\`)`,
		sends: `${NOTHING_ABOUT_YOU}: 목록 파일 전체를 받아 브라우저가 하루 동안 보관(그 서비스 자체의 캐시 헤더에 따름); 선택기에 입력한 내용은 페이지 안에서만 검색하며 절대 보내지 않음`,
		when: '한 페이지에서 네트워크 선택기 ‘기타’의 입력란에 처음 커서가 놓일 때. 브라우저에 저장된 사본이 하루가 지나지 않았으면 그 사본으로 응답함'
	},
	'chain-data-public-rpcs': {
		host: '(체인 데이터에 있는 공개 RPC)',
		use: '체인 읽기(대체 수단)',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE}. Elume 중계 서버는 트레이스를 제공하지 않으므로 이것은 공개 RPC에만 요청; 트랜잭션 전체는 절대 보내지 않음(공개 RPC에는 액세스 리스트를 요청하지 않음)`,
		when: '직접 지정한 RPC와 Elume 중계 서버가 모두 응답하지 않을 때만, 그리고 블록의 트레이스를 요청할 때. 어느 RPC가 응답했는지는 보고서에 표시함'
	},
	'publicnode-fallback': {
		use: '코어에 내장된 공개 RPC(Ethereum, OP, BNB Chain, Gnosis, Unichain, Polygon, Soneium, Tempo, Robinhood Chain, Mantle, Arc, Base, Arbitrum, Celo, Avalanche, Sepolia). 마지막 대체 수단',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE}(대부분 거부함); 트랜잭션 전체는 절대 보내지 않음`,
		when: '체인 데이터에 있는 공개 RPC가 하나도 응답하지 않을 때만'
	},
	'sourcify-sources': {
		use: '검증된 컨트랙트 소스 코드, ABI, 프록시 확인(Sourcify 서버)',
		sends: '체인 ID와 각 컨트랙트 주소(`GET /server/v2/contract/<chain>/<address>`)',
		when: '요청에 관련된 컨트랙트마다'
	},
	'blockscout-address': {
		use: '보고서 요약에 나오는 모든 주소(받는 사람 포함)의 주소 프로필(누구인지, 코드가 있는지). 그 체인의 인스턴스에 요청함',
		sends: '그런 주소 각각(`GET /api/v2/addresses/<address>`)',
		when: 'Ethereum, OP Mainnet, Base, Arbitrum One, Sepolia에서 하는 모든 분석'
	},
	'blockscout-profile': {
		host: `${FIVE_INSTANCES}, 그리고 \`explorer.testnet.arc.io\`, \`api-explorer.linea.build\`, \`celo.blockscout.com\`, \`unichain.blockscout.com\`, \`soneium.blockscout.com\`, \`explorer.inkonchain.com\`, \`worldchain-mainnet.explorer.alchemy.com\``,
		use: '주소 프로필의 나머지: 트랜잭션 첫 페이지(오래된 순: 첫 트랜잭션과 건수), ERC-20 보유 내역(요청에 나오는 주소의 경우), 배포자 자신의 주소와 트랜잭션',
		sends:
			'프로필을 만드는 주소 각각(`GET /api/v2/addresses/<address>`, `…/transactions?sort=block_number&order=asc`, `…/tokens?type=ERC-20`)',
		when: 'Elume에서 아는 인스턴스가 있는 체인에서 하는 모든 분석. 보고서 요약에 나오는 주소 최대 4개와, 호출된 컨트랙트의 배포자'
	},
	'sourcify-deployment': {
		use: '프로필에 쓸 컨트랙트 배포 기록(생성 트랜잭션, 블록, 배포자)',
		sends: '체인 ID와 컨트랙트 주소(`GET /server/v2/contract/<chain>/<address>?fields=deployment`)',
		when: '프로필을 만드는 주소 중 코드가 있는 주소마다'
	},
	'goplus-address-security': {
		use: 'GoPlus의 주소 보안 API. 소스 코드가 공개되지 않은 서비스로 API 키 없이 응답하며, 그 응답은 GoPlus의 주장으로 표시함(기본으로 켜져 있고, 목록 설정에서 끌 수 있음)',
		sends:
			'프로필을 만드는 주소 각각과 체인 ID(`GET /api/v1/address_security/<address>?chain_id=<id>`): 보고서 요약에 나오는 주소와 제한된 Seaport 주문의 zone, 분석 한 번에 최대 4개; 서명자 자신의 계정은 절대 보내지 않으며, 컨트랙트의 배포자도 절대 보내지 않음',
		when: '설정이 켜져 있는 동안, 체인을 지정한 모든 분석'
	},
	'uniswap-token-list': {
		use: 'Uniswap Labs Default 토큰 목록(Uniswap Token Lists 형식)과 직접 추가한 토큰 목록(각 목록의 호스트에서 받음)',
		sends: `${NOTHING_ABOUT_YOU}: 목록 파일 전체(\`GET /\`), 하루 동안 캐시`,
		when: ONCE_A_DAY
	},
	'github-address-lists': {
		use: '주소 목록: Safe와 Uniswap의 배포 목록(허용 목록), 0xB10C의 OFAC 제재 파일과 ScamSniffer의 주소 파일(차단 목록)',
		sends: `${NOTHING_ABOUT_YOU}: 목록 파일 전체(\`safe-global/safe-deployments\`, \`Uniswap/contracts\`의 \`deployments/json/<chain>.json\`, \`0xB10C/ofac-sanctioned-digital-currency-addresses\`, \`scamsniffer/scam-database\`), 하루 동안 캐시; Uniswap 파일 이름에는 체인 ID가 들어감`,
		when: ONCE_A_DAY
	},
	'blockscout-sources': {
		host: FIVE_INSTANCES,
		use: '검증된 컨트랙트 소스 코드(Sourcify에 없을 때)',
		sends: '컨트랙트 주소(`GET /api/v2/smart-contracts/<address>`)',
		when: '그 체인들에서 Sourcify에 없는 컨트랙트'
	},
	'sourcify-4byte': {
		use: '검증된 ABI로 설명되지 않는 셀렉터의 함수 시그니처 이름(4byte 데이터베이스)',
		sends: '4바이트 셀렉터만(`GET …/lookup?function=<selector>`)',
		when: '호출의 셀렉터가 검증된 ABI에 없을 때'
	},
	'github-erc7730-registry': {
		use: 'ERC-7730 클리어 사이닝 표시 정의 파일(`ethereum/clear-signing-erc7730-registry`)',
		sends:
			'레지스트리의 인덱스 파일 2개, 그다음 인덱스가 이 요청의 컨트랙트나 EIP-712 도메인에 대해 지정한 표시 정의 파일(파일 이름으로 어느 프로토콜인지 드러남)',
		when: '컨트랙트 호출이나 EIP-712 메시지를 분석할 때마다'
	},
	'cow-app-data': {
		use: 'CoW 주문의 app data 문서',
		sends: '주문의 appData 해시만(`GET /<network>/api/v1/app_data/<hash>`)',
		when: 'app data를 직접 제공하지 않은 CoW 주문'
	},
	'solc-binaries': {
		use: '브라우저에서 컨트랙트의 검증된 소스 코드를 다시 컴파일하기 위한 solc 컴파일러',
		sends: '컴파일러 버전(`GET list.json`, 그다음 그 빌드); 소스 코드는 절대 보내지 않음',
		when: '브라우저에서 소스 코드를 컴파일할 때(서버에서는 절대 컴파일하지 않음)'
	},
	'explain-sources': {
		host: `\`sourcify.dev\`, ${FIVE_INSTANCES}`,
		use: '설명용: 호출된 컨트랙트의 전체 소스 파일. 보고서가 소스 코드를 가져온 서비스에서 받으며, 호출된 함수가 무엇을 하는지 읽는 데 씀(검증을 통과한 해석은 함수 버전마다 하나씩 보관)',
		sends:
			'체인 ID와 호출된 컨트랙트 주소(`GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation` 또는 `/api/v2/smart-contracts/<address>`); Elume 서버에서 보내며, 요청 자체는 절대 보내지 않음',
		when: '설명을 요청했을 때만, 그 함수 버전을 처음 읽을 때'
	},
	'openrouter-explain': {
		use: 'AI 설명(작성 모델과 검증 모델)',
		sends:
			'보고서의 근거 항목(사실과 발견 내용을 텍스트로, 그 안에 나오는 주소와 금액 포함)과 언어',
		when: '설명을 요청했을 때만'
	},
	'sub3-account': {
		use: '로그인, 플랜, 결제',
		sends:
			'지갑 주소, 서명한 로그인 메시지, 이용 권한과 주문 내역 조회; 분석하는 요청은 절대 보내지 않음',
		when: '계정, 설명, 유료 API에만'
	},
	'analytics-page-views': {
		use: 'elume.dev의 페이지 방문 통계(Rybbit, Elume 소유자가 운영): 추적 스크립트, 그 설정, 그리고 열어 보는 페이지마다 페이지 뷰 1건',
		sends:
			'페이지 주소(`#` 뒤의 부분은 빼므로, 보고서 링크에 담긴 요청은 절대 포함되지 않음). 쿼리 매개변수는 `?lang=` 같은 Elume 자체 매개변수와 캠페인 태그만 포함(로그인 상태는 절대 포함되지 않음); 페이지 제목, 브라우저가 알려 주는 리퍼러(다른 Elume 페이지에서 온 경우 비어 있음), 언어와 화면 크기, 페이지 안에서 계산한 봇 점수; 다른 모든 요청과 마찬가지로 IP 주소와 사용자 에이전트(user agent). 붙여 넣은 요청, 주소, 보고서는 절대 보내지 않음. 요청: `GET /api/script.js`, `GET /api/site/tracking-config/<site>`(페이지 뷰만 켜져 있는지 확인하려고 Elume에서 먼저 요청), `POST /api/track`. 스크립트는 이 브라우저에 무작위 방문자 ID(localStorage `rybbit-visitor-id`)를 저장함. 이 ID는 페이지 뷰와 함께 보내지 않음',
		when: 'elume.dev에서 페이지를 불러올 때마다, 무엇이든 붙여 넣기 전에; `/embed`나 다른 배포에서는 절대 보내지 않으며, 브라우저가 Global Privacy Control이나 Do Not Track 신호를 보낼 때, 또는 수집을 거부한 뒤에는 보내지 않음'
	},
	'client-sign-in-rpc': {
		host: '(sub3가 요금을 받는 네트워크에 Elume 자체 노드가 있으면 그것, 없으면 sub3가 그 네트워크에 알려 주는 RPC: 샌드박스에서는 `rpc.testnet.arc.io`)',
		use: 'sub3가 요금을 받는 네트워크에서 앱이 로그인할 때 쓰는 서명을 확인 (ERC-1271, 아직 배포되지 않은 계정은 ERC-6492)',
		sends:
			'아무것도 배포하지 않는 `eth_call` 한 번: 서명한 주소, 로그인 메시지의 해시, 서명, ERC-6492 검증 컨트랙트의 코드. 검사하는 요청은 절대 보내지 않음',
		when: '앱이 클라이언트 자격 증명을 받으려고 로그인할 때만 (`POST /api/v1/clients`)'
	}
} satisfies Record<HostId, HostWords>;
