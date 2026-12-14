/**
 * 코어의 진행 표시(“Reading the latest block…” 등)와 자주 나오는 값 몇 가지의 한국어예요. `{}`는 코어가
 * 넣는 값이고, `{0}`, `{1}`… 자리에 그대로 들어가요. 값 바로 뒤에는 받침에 따라 바뀌는 조사를 붙이지 않아요.
 */
import type { StepWords } from './steps.ts';

export const STEPS_KO = {
	lines: {
		'Reading the latest block…': '최신 블록을 읽는 중…',
		'Reading the chain…': '체인을 읽는 중…',
		'Reading the code on chain…': '체인의 코드를 읽는 중…',
		"Reading the implementation's code…": '구현 컨트랙트의 코드를 읽는 중…',
		'Reading balances…': '잔액을 읽는 중…',
		"Reading the moved tokens' balances before and after…": '옮겨진 토큰의 전후 잔액을 읽는 중…',
		'Reading the ERC-7730 registry and rendering with its descriptor…':
			'ERC-7730 레지스트리를 읽고 표시 정의 파일로 표시하는 중…',
		"Asking CoW's API for the app data…": 'CoW API에 app data를 요청하는 중…',
		"Asking CoW's API…": 'CoW API에 요청하는 중…',
		'Starting the simulation…': '시뮬레이션을 시작하는 중…',
		'Simulating: round {}, {} state reads so far…':
			'시뮬레이션하는 중: {0}번째 라운드, 지금까지 상태 읽기 {1}회…',
		'Reading state: round {}, {} reads so far…': '상태를 읽는 중: {0}번째 라운드, 지금까지 {1}회…',
		'Asking {} for verified sources for the implementation…':
			'{0}에 구현 컨트랙트의 검증된 소스 코드를 요청하는 중…',
		'Asking {} for verified sources…': '{0}에 검증된 소스 코드를 요청하는 중…',
		'Checking whether it is a proxy…': '프록시인지 확인하는 중…',
		'Looking up the selector on 4byte.sourcify.dev…': '4byte.sourcify.dev에서 셀렉터를 찾는 중…',
		'Looking up transaction {} on {}…': '{1}에서 트랜잭션 {0} 조회 중…',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'Elume 중계 서버를 통해 지원하는 네트워크 {1}개에서 트랜잭션 {0} 조회 중(지금까지 {2}개 응답)…',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'{0} 주소의 프로필을 읽는 중(체인, 블록 탐색기, 제공 업체)…',
		'Reading…': '읽는 중…',
		"of the chain's native coin (18 decimals)": '(이 체인의 네이티브 코인, 소수점 18자리)',
		none: '없음',
		'not set': '설정 안 됨'
	},
	compiling: '브라우저에서 컨트랙트 소스 코드를 컴파일하는 중…',
	nativeUnit: '이 체인의 네이티브 코인 {n}(소수점 18자리)'
} satisfies StepWords;
