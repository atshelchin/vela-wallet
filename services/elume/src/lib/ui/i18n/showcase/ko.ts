/**
 * 사례 페이지(첫 화면, /cases, /scan, Lumen Code 창)의 한국어예요. 키는 en.ts와 같아요(showcase.spec.ts).
 * 사고의 사실(경위, 피해 규모, 이름)은 사고 기록(fixture)의 문장만 옮기고, 더하거나 빼지 않아요.
 * 판정하는 말은 쓰지 않아요. 카드 제목과 한 줄 설명은 템플릿이라 `{n}` 바로 뒤에 조사를 붙이지 않아요.
 */
import { localTime } from '../../../format/time.ts';
import type { CaseWords, ShowcaseMessages } from './en.ts';

const num = (n: number) => new Intl.NumberFormat('ko').format(n);
/** One time convention for the whole page (#lib/format/time.ts): the reader's zone, its UTC offset stated. */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'ko');
const kib = (bytes: number) =>
	bytes < 1024
		? `${bytes}바이트`
		: `${new Intl.NumberFormat('ko', { maximumFractionDigits: 1 }).format(bytes / 1024)} KiB`;

export const showcaseKo: ShowcaseMessages = {
	nav: { cases: '사례' },

	landing: {
		what: '지갑이 서명을 요청하는 내용을 쉬운 말로 풀어서 보여 드려요.',
		scan: '스캔',
		scanHint: '다른 기기 화면에 표시된 요청 받기',
		privacy: '지갑 연결도 개인 키도 없이. 분석하면 체인을 읽으려고 요청의 주소를 보내요',
		dataLink: '데이터가 가는 곳',
		howTitle: '사용 방법',
		steps: ['지갑에서 요청 복사하기', '붙여 넣거나 스캔하기', '무엇을 하는지 확인하기'],
		principle: '사실, 시뮬레이션, 주장, 추정을 나눠서 보여 줘요. 안전한지는 판단하지 않아요.',
		examplesTitle: '예시',
		examples: [
			['send-usdc', 'USDC 보내기'],
			['uniswap-swap', 'Uniswap에서 스왑'],
			['bybit-2025', 'Bybit, 2025']
		] as [string, string][],
		allCases: '전체 사례',
		shelfIncidents: '지난 사고',
		shelfEveryday: '자주 하는 작업'
	},

	cases: {
		metaTitle: '사례 · Elume',
		description:
			'잘 알려진 서명 사고와 자주 하는 작업을 모았어요. 기록된 보고서로 원본 요청과 Elume의 분석을 나란히 보여 줘요.',
		title: '사례',
		lede: '실제 서명 요청과, 요청마다 Elume에서 분석해 기록해 둔 결과예요. 직접 만든 요청은 예시라고 표시했어요.',
		filters: '표시',
		filter: { everyday: '자주 하는 작업', incident: '사고' },
		open: '열기',
		example: '예시(가상)',
		/** A card's accessible name: its title, the example badge, its line and its date, apart. */
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? `, ${example}` : ''}: ${line}${when ? ` 날짜: ${when}.` : ''}`,
		back: '전체 사례'
	},

	case: {
		metaTitle: (title: string) => `${title} · Elume 사례`,
		recordingTitle: '이 기록',
		rawTitle: '서명한 그대로의 요청',
		rawSub:
			'지갑에 서명을 요청한 내용 그대로예요. 특정 지갑이 이 요청을 어떻게 보여 줬는지는 여기에 기록되어 있지 않아요.',
		rawVerbatim: '서명한 그대로',
		rawUnfold: '요청 전체 보기',
		rawFold: '다시 접기',
		rawUnfolded: '구조화 데이터(펼침)',
		rawUnfoldedNote:
			'같은 메시지를 읽기 쉽게 들여쓰기만 다시 했어요. params[1] 값을 파싱해서 다시 출력한 거예요.',
		elumeTitle: 'Elume에서 보여 주는 내용',
		elumeSub:
			'바로 열리도록 기록해 둔 결과예요. ‘같은 블록에서 다시 실행’을 누르면 체인을 실시간으로 읽어 지금 다시 실행해요.',
		mode: '보기',
		simple: '간단히',
		pro: '자세히',
		sourcesTitle: '출처와 세부 정보',
		happenedTitle: '무슨 일이 있었나요',
		usedForTitle: '용도:',
		/** After a bold label that ends in a colon (none after a full-width one). */
		labelGap: ' ',
		fields: {
			date: '날짜',
			who: '사고',
			chain: '체인',
			loss: '피해 규모',
			noLoss: '사고 기록에 나와 있지 않음',
			sources: '출처',
			tx: '트랜잭션',
			attribution: '사고와 연결한 근거'
		},
		attribution: {
			published: '이 트랜잭션을 공개한 출처가 있고, 체인에서 확인함',
			matched: '날짜, 토큰, 금액이 일치함. 이 트랜잭션을 공개한 출처는 없음',
			weak: '월, 토큰, 종류, 대략적인 규모만 일치함. 이 트랜잭션을 공개한 출처는 없음'
		} as Record<string, string>,
		readingShows: 'Elume의 분석에 나온 항목:',
		readingMissing: (titles: string[]) =>
			`이 기록된 분석에 없는 항목: ${titles.map((t) => `“${t}”`).join(', ')}.`,
		readingNote:
			'이 항목들은 사고가 난 뒤에 고른 거예요. 새로운 공격은 다른 점을 이용할 수 있고, 평범한 요청에도 같은 항목이 나올 수 있어요. Elume에서는 설명만 하고 판단하지 않아요.',
		devTitle: '개발자용: 이 요청을 재구성한 방법',
		rebuild: '재구성 확인',
		signerNote: '서명자',
		notKnowable: '요청만으로는 알 수 없는 것',
		sourceOf: '출처',
		/** The recording's source line, in these words (#lib/ui/showcase/source.ts). */
		source: {
			corpus: (name: string, entry: string | null) =>
				`Elume 테스트 코퍼스(${name}${entry ? `, 항목 ${entry}` : ''})`,
			examples: (note: string | null) =>
				`Elume 예시${note ? `(${note === 'constructed' ? '가상' : note.replace(/^adversarial /, '적대적 예시 ')})` : ''}`,
			mined: (hash: string, block: number) =>
				`블록 ${num(block)}에 포함된 트랜잭션 ${hash}. 보낸 사람의 지갑이 보낸 eth_sendTransaction 요청으로 재구성함`,
			permit2: (hash: string, block: number) =>
				`Universal Router 트랜잭션 ${hash}(블록 ${num(block)})의 PERMIT2_PERMIT 명령. 소유자가 서명한 구조화 데이터로 재구성함. 여기 담긴 서명은 여기서 다시 검증하지 않음`,
			filled: (hash: string, block: number, file: string) =>
				`트랜잭션 ${hash}(블록 ${num(block)})에서 체결됨(근거: ${file})`,
			join: (a: string, b: string) => `${a} · ${b}`
		},
		constructed: '테스트 코퍼스에서 만든 가상의 예시예요. 체인에서 관측된 요청이 아니에요.',
		recorded: (when: string) => `${dateTime(when)} 기록`,
		/** "About this recording", in plain words: when, at which block, and that it can run live. */
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`이 보고서는 ${dateTime(when)}에 기록했어요${block != null ? `. ${tx ? `블록 ${num(block)}에서 이 트랜잭션 직전` : `블록 ${num(block)} 시점`}의 체인 상태를 기준으로 했어요` : ''}. ‘같은 블록에서 다시 실행’을 누르면 같은 요청을 같은 블록에서 지금 다시 확인해요.`,
		techTitle: '기술 정보',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}, 서버와 같은 방식으로 실행(여기서 소스 코드를 컴파일하지 않고 소스 출처의 검증 결과를 사용), 시간 제한 ${deadline}초, 요청 최대 ${requests}회`,
		stateTx: (block: number, index: number) =>
			`이 트랜잭션 직전의 상태(블록 ${num(block)}의 ${num(index)}번 트랜잭션)`,
		stateBlock: (block: number, missing: number) =>
			missing
				? `블록 ${num(block)} 시작 시점의 상태(이 트랜잭션 앞에 있는 트랜잭션 ${num(missing)}건은 반영하지 않음)`
				: `블록 ${num(block)} 시작 시점의 상태`,
		stateAfter: (block: number) => `블록 ${num(block)} 이후의 상태`,
		stateNone: '체인 상태를 읽지 않음',
		contractsNow:
			'이 분석에 나온 컨트랙트 정보(이름, 소스 코드, 프록시가 실행하는 코드)는 그 블록 시점이 아니라 오늘의 체인에서 읽었어요.',
		notIncidentPosition: '사고 당시 시점이 아님',
		aboutRecording: '이 기록에 대해',
		whyNoTx: (method: string, chain: string) =>
			`Elume에서 질의한 노드가 ${chain} 네트워크에서 이 트랜잭션의 ${method} 요청에 null로 응답했어요. 그래서 이 트랜잭션 직전의 상태는 읽을 수 없었고, 이 사례는 블록 시작 시점의 상태를 기준으로 기록했어요.`,
		whyPartial: (n: number, hosts: string[]) =>
			`이 블록의 트레이스를 요청한 노드${hosts.length ? `(${hosts.join(', ')})` : ''}에서 트레이스를 받지 못했어요. 그래서 이 블록 안의 앞선 트랜잭션 ${num(n)}건은 이 상태에 반영되지 않았어요.`,
		whyOther: '사고 당시 시점의 상태를 쓸 수 없었어요. 코어가 밝힌 이유는 아래에 있어요.',
		original: '코어 메시지 원문',
		engine: '코어',
		runLive: '같은 블록에서 다시 실행',
		runLiveHint:
			'같은 요청을 지금 다시 시뮬레이션해요. 이 기록본이 아니라, 같은 블록(같은 트랜잭션 직전)의 체인 상태를 실시간으로 읽어요.',
		showCode: '다른 기기로 보내기',
		copyRequest: '요청 복사',
		copied: '복사했어요',
		notRecorded: '이 사례에는 아직 기록된 보고서가 없어요.',
		failed: (why: string) => `기록된 보고서를 읽지 못했어요. 이유: ${why}`
	},

	scan: {
		metaTitle: '요청 스캔 · Elume',
		description:
			'Lumen Code로 다른 화면의 서명 요청을 받아 분석해요. 카메라 영상은 이 페이지 밖으로 나가지 않아요.',
		title: '요청 스캔',
		back: '뒤로',
		lede: '다른 기기에 표시된 코드에 카메라를 비춰 주세요. 영상은 이 페이지 안에서만 읽고, 업로드하지 않아요.',
		privacyTitle: '카메라를 켜기 전에',
		privacy: [
			'브라우저에서 카메라 권한을 물어요. Elume에서는 다른 화면의 코드를 읽는 데에만 카메라를 써요.',
			'디코딩은 모두 이 페이지 안에서 이루어져요. 이미지도, 요청의 바이트 하나도 어디로도 보내지 않아요.',
			'받은 텍스트를 먼저 보여 드려요. 분석하겠다고 할 때까지는 아무것도 분석하지 않아요.'
		],
		start: '카메라 켜기',
		fromFile: '동영상 파일 사용',
		fromFileHint: 'Lumen Code를 화면 녹화한 영상이나 휴대폰으로 찍은 영상.',
		stop: '중지',
		again: '다시 스캔',
		starting: '카메라를 켜는 중…',
		aim: '카메라를 코드에 비춰 주세요. 코드 전체가 화면에 들어와야 해요. 기울이는 것보다 가까이 대는 편이 나아요.',
		seen: '코드를 찾았어요. 받는 중…',
		notSeen: '코드를 찾는 중…',
		progress: (got: number, need: number | null) =>
			need
				? `패킷 ${num(got)}개 받음(전체 약 ${num(need)}개)`
				: `패킷 ${num(got)}개 받음, 전체 크기 확인 중`,
		percent: (p: number) => `${p}%`,
		restarted: '파일 검증에 실패해서 전송을 자동으로 다시 시작했어요(드문 경우예요).',
		stats: (frames: number, ms: number) => `${num(frames)}프레임 읽음 · 프레임당 ${ms}ms`,
		denied:
			'카메라 사용이 허용되지 않았어요. 브라우저의 사이트 설정에서 허용하거나, 녹화한 동영상을 쓸 수 있어요.',
		noCamera: '카메라를 찾지 못했어요. 대신 녹화한 동영상을 쓸 수 있어요.',
		unsupported:
			'이 브라우저에서는 여기서 카메라를 켤 수 없어요(페이지가 https나 localhost에 있어야 해요). 대신 녹화한 동영상을 쓸 수 있어요.',
		failedCamera: (why: string) => `카메라를 켜지 못했어요. 이유: ${why}`,
		receivedTitle: '받은 내용',
		receivedLede: '도착한 내용 그대로예요. 보내려던 요청이 맞는지 확인한 뒤 분석해 주세요.',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method} · ${kib(bytes)}${name ? ` · 보낸 이름: “${name}”` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `체인 ${chain}` : '', at ? `상태 기준 ${at}` : ''].filter(Boolean).join(' · '),
		inspect: '이 요청 분석하기',
		refusedTitle: '서명 요청이 아니에요',
		problem: {
			empty: '받은 내용이 없어요.',
			'too-large': (bytes: number) =>
				`보내는 쪽에서 알린 크기: ${kib(bytes)}. 요청은 최대 1 MiB까지라서 받지 않았어요.`,
			'not-text': '도착한 내용이 UTF-8 텍스트가 아니어서 JSON-RPC 요청이 아니에요.',
			'not-json': '도착한 내용은 텍스트지만 JSON이 아니에요.',
			'not-request': '도착한 내용은 JSON이지만 JSON-RPC 요청이 아니에요("method"가 없어요).',
			method: (method: string) =>
				`“${method}” 메서드는 Elume에서 읽는 서명 메서드가 아니에요(eth_sendTransaction, eth_signTypedData_v4, personal_sign, eth_sendUserOperation…).`,
			params: '이 요청에는 읽을 params가 없어요.'
		},
		helpTitle: '여기로 요청을 보내는 방법',
		help: [
			'다른 기기에서 Elume의 사례를 열고 ‘다른 기기로 보내기’를 선택하세요.',
			'또는 lumencode.link/send 페이지를 열고 요청 텍스트를 붙여 넣은 뒤 코드를 띄우세요.',
			'컴퓨터에서 휴대폰으로 보낼 때도 같아요. 컴퓨터에 코드를 띄우고, 휴대폰에서 이 페이지를 여세요.'
		],
		sendLink: 'lumencode.link/send',
		protocol:
			'Lumen Code는 오픈 프로토콜(MIT)이에요. 이 페이지는 Lumen Code의 레퍼런스 수신기를 써요.'
	},

	show: {
		title: 'Lumen Code로 보여 주기',
		lede: 'Lumen Code는 색이 칠해진 칸으로 된 움직이는 격자로, 한 화면의 데이터를 카메라에 전달해요. 다른 기기에서 elume.dev/scan 페이지를 열고 카메라를 여기에 비추면, 네트워크도 계정도 없이 요청이 전달돼요.',
		close: '닫기',
		paused: '일시 정지됨',
		pause: '일시 정지',
		resume: '계속',
		size: (bytes: number) => `${kib(bytes)} 보내는 중`,
		reduced:
			'코드는 계속 움직여요. 그렇게 움직이면서 데이터를 전달해요. 이 창이 열려 있는 동안에만 움직여요.',
		failed: '이 요청은 너무 커서 여기서 코드로 보여 줄 수 없어요.'
	},

	items: {
		'bybit-2025': {
			title: 'Bybit 콜드 월렛',
			verb: 'Safe 트랜잭션',
			asset: 'Safe 자체',
			line: 'DELEGATECALL로 다른 컨트랙트를 호출하는 Safe 트랜잭션이에요. 그 코드가 Safe 안에서 Safe의 권한으로 실행돼요.',
			usedFor: null,
			happened:
				'서명자들은 변조된 Safe{Wallet} 화면에서 평범한 전송을 봤지만, 실제로 서명한 것은 공격자 컨트랙트를 DELEGATECALL로 호출하는 SafeTx였어요. 그 컨트랙트의 transfer()가 Safe의 구현 컨트랙트 주소를 덮어썼고, 지갑의 자산이 빠져나갔어요.',
			loss: '약 14억~15억 달러',
			name: 'Bybit 콜드 월렛',
			cardTitle: 'Safe의 코드가 교체됨 · Bybit 2025',
			cardLine:
				'평범한 전송에 동의한다고 생각했지만, 그 서명으로 다른 코드가 멀티시그 지갑 전체의 제어권을 가져가게 됐어요.'
		},
		'curve-dns-approve-2022': {
			title: 'Curve 프런트엔드 탈취',
			verb: '승인',
			asset: 'USDC',
			line: '탈취된 프로젝트 웹사이트가 요청한 USDC 무제한 승인이에요.',
			usedFor: null,
			happened: '공격자 컨트랙트에 USDC를 무제한으로 승인했어요.',
			loss: '약 57만 달러',
			name: 'Curve 프런트엔드 탈취(무제한 승인)',
			cardTitle: '모르는 주소에 USDC 무제한 승인 · Curve 2022',
			cardLine: '탈취된 웹사이트가 무제한 승인을 요청했어요.'
		},
		'pepe-permit2-batch-2024': {
			title: 'Permit2 일괄 서명(PEPE, APU)',
			verb: 'Permit 서명',
			asset: 'PEPE, APU',
			line: '오프체인 서명 하나로 두 토큰에 만료 없는 Permit2 무제한 승인을 줘요.',
			usedFor: null,
			happened:
				'Permit2 PermitBatch 서명으로, 자산을 빼 간 주소에 가장 큰 금액을 가장 먼 만료 시각까지 승인했어요. 이 주소는 블록 20957741(사고 트랜잭션이 담긴 블록) 전에는 코드가 없었고, 그 뒤로는 컨트랙트가 있어요. 보고서는 그 블록의 부모 블록 시점을 읽어서 코드가 없다고 나오는데, 그 상태에서는 맞는 결과예요.',
			loss: '약 139만 달러',
			name: 'Permit2 PermitBatch 피싱(PEPE, APU)',
			cardTitle: '서명 하나로 두 토큰을 만료 없이 승인 · PEPE 2024',
			cardLine: '오프체인 서명 하나로 다른 주소가 두 토큰을 전부, 만료 없이 옮길 수 있게 돼요.'
		},
		'kevin-rose-seaport-2023': {
			title: 'Kevin Rose의 Seaport 주문',
			verb: '주문 서명',
			asset: '항목 {n}개',
			line: '항목 {n}개를 거의 아무 대가 없이 내주는 Seaport 주문 하나예요.',
			usedFor: null,
			happened:
				'모두 합쳐 0.001 ETH만 받고 NFT 40개와 WETH 토큰을 내주는 Seaport 1.1 주문 하나예요.',
			loss: '약 110만~200만 달러 상당의 NFT',
			name: 'Kevin Rose의 Seaport 주문',
			cardTitle: '거의 대가 없이 내주는 항목 {n}개 · Kevin Rose 2023',
			cardLine: '마켓플레이스 주문으로, 받는 것이 거의 없이 항목을 내줘요.'
		},
		'bayc-instagram-transfer-2022': {
			title: '보어드 에이프 Instagram 피싱',
			verb: '보내기',
			asset: 'NFT 한 개',
			line: '프로젝트의 Instagram 계정에 올라온 피싱 링크에서 서명한 평범한 NFT 전송이에요.',
			usedFor: null,
			happened: '피해자들이 직접 공격자에게 NFT를 보냈어요(safeTransferFrom).',
			loss: '약 280만 달러',
			name: '보어드 에이프 Instagram 피싱',
			cardTitle: '모르는 주소로 바로 보낸 NFT · BAYC 2022',
			cardLine: '피싱 링크에서 서명한 평범한 전송이에요.'
		},
		'eip7702-batch-approve-2025': {
			title: 'EIP-7702 일괄 승인',
			verb: '승인 ×{n}',
			asset: '토큰 {n}개',
			line: '서명자 자신의 위임된 계정으로 보내는 트랜잭션 하나가 무제한 승인 {n}건을 실행해요.',
			usedFor: null,
			happened:
				'피해자 자신의 EIP-7702 위임 계정(MetaMask의 delegator)으로 보낸 트랜잭션 하나가, 자산을 빼 가는 주소에 주는 무제한 승인 10건을 한 번에 실행했어요(approve 호출 9건과 increaseAllowance 호출 1건, 각각 다른 토큰).',
			loss: '약 14만 6천 달러',
			name: 'EIP-7702 일괄 승인 피싱',
			cardTitle: '한 번에 무제한 승인 {n}건 · 2025',
			cardLine:
				'서명자 자신의 계정으로 보내는 트랜잭션 하나로, 모르는 주소가 토큰 {n}개를 옮길 수 있게 돼요.'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital(Arbitrum)',
			verb: 'Safe 트랜잭션',
			asset: '프로토콜 컨트랙트',
			line: '렌딩 풀의 addresses provider 소유권을 넘기는 Safe 트랜잭션이에요.',
			usedFor: null,
			happened:
				'멀웨어가 서명자들에게 일상적인 트랜잭션을 보여 주는 동안, 하드웨어 지갑은 렌딩 풀의 addresses provider 소유권을 공격자 컨트랙트로 넘기는 SafeTx에 서명했어요. 그 컨트랙트는 이후 풀을 업그레이드했어요.',
			loss: '약 5천만 달러(BNB Chain 포함)',
			name: 'Radiant Capital(Arbitrum)',
			cardTitle: '프로토콜 소유권을 넘겨줌 · Radiant 2024',
			cardLine:
				'일상적인 Safe 트랜잭션처럼 서명했지만, 이 트랜잭션은 컨트랙트를 새 소유자에게 넘겨요.'
		},
		'venus-update-delegate-2025': {
			title: 'Venus 사용자(updateDelegate)',
			verb: '대리인 지정',
			asset: '렌딩 포지션',
			line: '다른 주소가 서명자의 렌딩 포지션을 대신 다룰 수 있게 하는 호출 하나예요.',
			usedFor: null,
			happened:
				'변조된 클라이언트가 redeem 호출을 updateDelegate(attacker, true)로 바꿔서, 공격자가 그 포지션을 담보로 대출을 받고 포지션의 자산을 빼 갈 수 있게 했어요.',
			loss: '약 1,350만 달러',
			name: 'Venus 사용자(updateDelegate)',
			cardTitle: '모르는 주소가 내 대출 포지션을 다룰 수 있음 · Venus 2025',
			cardLine: '호출 하나로 다른 주소가 렌딩 프로토콜에서 나 대신 움직일 수 있게 돼요.'
		},
		'send-usdc': {
			title: 'USDC 보내기',
			verb: '보내기',
			asset: 'USDC',
			line: '스테이블코인을 다른 주소로 보내는 전송이에요.',
			usedFor: '누군가에게 돈을 보내거나, 스테이블코인을 거래소나 다른 지갑으로 옮길 때 써요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'send-eth': {
			title: 'ETH 보내기',
			verb: '보내기',
			asset: 'ETH',
			line: '컨트랙트를 거치지 않는 평범한 ETH 전송이에요.',
			usedFor: '누군가에게 ETH를 보내거나, 다른 지갑에 잔액을 채울 때 써요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: 'Uniswap용 USDT 승인',
			verb: '승인',
			asset: 'USDT',
			line: 'Uniswap의 승인 컨트랙트가 나중에 내 USDT 토큰을 옮길 수 있게 해요.',
			usedFor: 'Uniswap 같은 앱에서 어떤 토큰을 처음 스왑하기 전에 한 번 승인할 때 써요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswap-swap': {
			title: 'Uniswap에서 스왑',
			verb: '스왑',
			asset: 'USDC → USDT',
			line: 'Uniswap에서 한 스테이블코인을 다른 스테이블코인으로 스왑해요.',
			usedFor: '시장 가격으로 한 토큰을 다른 토큰으로 바꿀 때 써요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'lido-stake': {
			title: 'Lido에 ETH 스테이킹',
			verb: '스테이킹',
			asset: 'ETH → stETH',
			line: 'ETH를 Lido에 맡기고 stETH를 돌려받아요.',
			usedFor:
				'Lido에 ETH를 스테이킹하고, 그 스테이킹 몫을 나타내는 stETH를 돌려받을 때 써요. Elume에는 이 호출에 대한 자체 모델이 없어요. 그래서 카드 제목은 Lido DAO가 공개한 ERC-7730 표시 정의 파일에서 가져오고, 그 사실을 밝히며, 옆에 시뮬레이션 결과를 함께 보여 줘요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'aave-borrow': {
			title: 'Aave에서 USDT 대출',
			verb: '대출',
			asset: 'USDT',
			line: 'Aave에서 USDT를 빌리고, 갚아야 할 금액을 기록해요.',
			usedFor:
				'Aave에 예치한 자산을 담보로 토큰을 빌릴 때 써요. Elume에는 이 호출에 대한 자체 모델이 없어요. 그래서 카드 제목은 Aave DAO가 공개한 ERC-7730 표시 정의 파일에서 가져오고, 그 사실을 밝히며, 옆에 시뮬레이션 결과를 함께 보여 줘요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'okx-swap-fails': {
			title: '실패하는 스왑(OKX 라우터)',
			verb: '스왑',
			asset: '토큰',
			line: '받는 금액이 내가 정한 최소 금액보다 적어서 호출 전체가 실패해요.',
			usedFor:
				'스왑 컨트랙트를 거쳐 한 토큰을 다른 토큰으로 바꿀 때 써요. 시뮬레이션은 실패하는 이유를 보여 줘요. 실행에서 받는 금액이 호출이 요구하는 최소 금액보다 적어요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'utb-swap-fails': {
			title: '실패하는 스왑(UTB 컨트랙트)',
			verb: '스왑',
			asset: '토큰',
			line: '토큰 호출 중 하나가 실패해서 호출 전체가 실패해요.',
			usedFor:
				'스왑 컨트랙트를 거쳐 한 토큰을 다른 토큰으로 바꿀 때 써요. 실행은 토큰 전송에서 실패하고, 카드는 그 오류를 그대로 인용해요. 그 전송이 왜 실패하는지는 Elume에서 확인하지 않아요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'permit2-signature': {
			title: 'Uniswap에 주는 승인 서명',
			verb: 'Permit 서명',
			asset: '토큰',
			line: 'Uniswap이 스왑 전에 요청하는 오프체인 서명이에요.',
			usedFor:
				'따로 승인 트랜잭션을 보내지 않고, 이번 스왑에서 Uniswap이 토큰을 쓸 수 있게 할 때 써요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswapx-order': {
			title: 'UniswapX 주문',
			verb: '주문 서명',
			asset: 'USDT → WETH',
			line: '다른 누군가가 대신 체결해 주는 서명된 주문이에요.',
			usedFor:
				'네트워크 수수료를 직접 내지 않고 스왑할 때 써요. 여러 체결자가 경쟁해서 주문을 체결해요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Safe 일괄 지급',
			verb: 'Safe 트랜잭션',
			asset: 'ETH',
			line: '공동 Safe 계정에서 여러 건을 한 번에 지급하는 트랜잭션에, 소유자 한 명이 남긴 서명이에요.',
			usedFor: '팀이나 DAO처럼 공동 계정에서 여러 사람에게 한 번에 지급할 때 써요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: '이더리움 계정으로 로그인',
			verb: '로그인',
			asset: '웹사이트',
			line: '로그인 메시지예요. 트랜잭션도 토큰도 없어요.',
			usedFor: '비밀번호 대신 지갑으로 웹사이트에 로그인할 때 써요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-revoke': {
			title: '토큰 승인 철회',
			verb: '승인 철회',
			asset: 'LBTC',
			line: 'Safe에서 어떤 앱의 토큰 승인 한도를 영으로 되돌려요.',
			usedFor: '더 이상 쓰지 않는 앱이 내 토큰을 옮길 수 있는 권한을 철회할 때 써요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		userop: {
			title: '스마트 계정 지급',
			verb: '보내기',
			asset: 'USDC',
			line: '스마트 계정에서 보내는 USDC 지급이에요.',
			usedFor:
				'스마트 계정(패스키, 수수료 대납)에서 보낼 때 써요. 스마트 계정은 트랜잭션 대신 이런 요청을 보내요.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	} satisfies Record<string, CaseWords> as Record<string, CaseWords>
};
