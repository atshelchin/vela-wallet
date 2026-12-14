/**
 * 한국어. 키는 en.ts와 같아요(`Messages` 타입이 확인해요). 문장은 해요체, 라벨·버튼·제목은 명사형이에요.
 * Elume에서 확인한 내용과 근거만 말하고, 서명해도 되는지는 판단하지 않아요.
 * 값(주소, 이름, 호스트, 모델 이름) 바로 뒤에는 받침에 따라 바뀌는 조사를 붙이지 않아요: 「주소」「서비스」「모델」 같은
 * 명사를 뒤에 두거나, 에/에서/의/까지처럼 바뀌지 않는 조사만 써요. 포인트는 「3포인트」처럼 붙여 써요.
 * 지갑 화면의 이름은 그 지갑의 한국어 화면에 나오는 그대로 ‘ ’ 안에 적어요(한국어 화면이 없거나 확인하지 못한
 * 이름은 영어 그대로 둬요).
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import type { Messages, TemplateWords } from './en.ts';
import { dateFor, pluralFor } from './format.ts';

const p = pluralFor('ko');
const d = dateFor('ko');

type Template = (item: GistItem, w: TemplateWords) => TicketLine[];

type Leg = { amount: GistItem['amount']; asset: GistItem['asset'] };
/** 금액과 자산은 코어의 값 그대로, 범위는 말로: 「최소 1,000 USDC」「최대 50 DAI」. */
const value = (leg: Leg, w: TemplateWords, lead: string[] = []): GistPart[] => {
	const a = leg.amount;
	return [
		...lead.map((text) => ({ t: 'word' as const, text })),
		...(a?.at_least && !lead.length ? [{ t: 'word' as const, text: '최소' }] : []),
		...(a?.at_most && !lead.length ? [{ t: 'word' as const, text: '최대' }] : []),
		...(a?.increase ? [{ t: 'word' as const, text: '+' }] : []),
		...(a ? [{ t: 'amount' as const, amount: a, text: w.amount(a) }] : []),
		...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
		...(a?.raw && !a.unlimited ? [{ t: 'note' as const, text: '(최소 단위)' }] : [])
	];
};
const action = (text: string): TicketLine => ({ line: 'action', parts: [{ t: 'verb', text }] });
const valueLine = (leg: Leg, w: TemplateWords, lead: string[] = []): TicketLine[] =>
	leg.amount || leg.asset ? [{ line: 'value', parts: value(leg, w, lead) }] : [];
const partyLine = (p: GistItem['party'], w: TemplateWords): TicketLine[] =>
	p ? [{ line: 'party', parts: [{ t: 'party', party: p, label: w.role(p) }] }] : [];
const untilLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.until
		? [{ line: 'until', parts: [{ t: 'until', until: i.until, text: w.until(i.until) }] }]
		: i.usable_until
			? [
					{
						line: 'until',
						parts: [{ t: 'until', until: i.usable_until, text: w.usable(i.usable_until) }]
					}
				]
			: [];
const accountLine = (i: GistItem, w: TemplateWords, label = w.fromAccount): TicketLine[] =>
	i.account ? [{ line: 'account', parts: [{ t: 'account', address: i.account, label }] }] : [];
const viaLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.via ? [{ line: 'via', parts: [{ t: 'note', text: w.hook(i.via.phase) }] }] : [];
/** `sign`: 잔액 변화는 부호로 읽어요(「− 1 ETH」「+ 207.48 USDC」). */
const simple =
	(verb: string, sign?: '−' | '+'): Template =>
	(i, w) => [
		...viaLine(i, w),
		action(verb),
		...valueLine(i, w, sign ? [sign] : []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	];

/** 한쪽 자산을 라벨–값 한 줄로: 범위는 라벨이 말하고, 값 앞에는 아무 말도 붙이지 않아요. */
const rowLine = (label: string, leg: Leg, w: TemplateWords, star = false): TicketLine[] =>
	leg.amount || leg.asset
		? [
				{
					line: 'row',
					label,
					parts: [
						...(leg.amount?.increase ? [{ t: 'word' as const, text: '+' }] : []),
						...(leg.amount
							? [{ t: 'amount' as const, amount: leg.amount, text: w.amount(leg.amount) }]
							: []),
						...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
						...(star ? [{ t: 'note' as const, text: '*' }] : []),
						...(leg.amount?.raw && !leg.amount.unlimited && !star
							? [{ t: 'note' as const, text: '(최소 단위)' }]
							: [])
					]
				}
			]
		: [];

/** 스왑의 하한(최소 수령액)과 견적을 한 줄로: 단위를 가정했으면 `*`. */
const boundRow = (i: GistItem, bound: GistItem['counter_min'], label: string, w: TemplateWords) =>
	bound
		? rowLine(
				label,
				{
					amount: bound.amount,
					asset: bound.amount.raw && !bound.unit_assumed ? null : (i.counter?.asset ?? null)
				},
				w,
				bound.unit_assumed
			)
		: [];

const templates: Record<GistKind, Template> = {
	Send: simple('보내기', '−'),
	Receive: simple('받기', '+'),
	Allow: simple('승인'),
	AllowOnce: simple('1회 승인'),
	AllowAll: simple('전체 승인'),
	Revoke: simple('승인 철회'),
	Order: (i, w) => [
		action('주문'),
		...rowLine(i.amount?.at_most ? '내주는 것(최대)' : '내주는 것', i, w),
		...(i.counter
			? rowLine(
					i.counter_for_all
						? i.counter.amount?.at_least
							? '받는 것(전체 합계, 최소)'
							: '받는 것(전체 합계)'
						: i.counter.amount?.at_least
							? '받는 것(최소)'
							: '받는 것',
					i.counter,
					w
				)
			: []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	],
	Delegate: simple('계정 제어권 넘기기'),
	Control: (i, w) => [
		...viaLine(i, w),
		action('제어권 넘기기'),
		...accountLine(i, w, '대상 계정'),
		...partyLine(i.party, w),
		...untilLine(i, w)
	],
	Execute: simple('실행'),
	Deploy: simple('컨트랙트 배포'),
	SignMessage: simple('메시지 서명'),
	SignIn: (i, w) => simple('로그인')(signInUntil(i), w),
	Call: simple('호출'),
	NoMovement: simple('자산 이동 없음'),
	Hook: simple('호출 실행'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('스왑'),
		...rowLine('내주는 것', i, w),
		...(i.counter ? rowLine('받는 것', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [
					{
						line: 'caption' as const,
						parts: [{ t: 'note' as const, text: '현재 체인 상태로 시뮬레이션한 결과' }]
					}
				]
			: []),
		...boundRow(i, i.counter_min, '최소 수령액', w),
		...boundRow(i, i.counter_quoted, '견적', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [
							{
								t: 'note' as const,
								text: `* 값이 ${i.counter?.asset?.symbol ?? ''} 단위라고 가정함`
							}
						]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

/** 상대방 칩 앞에 붙는 라벨. */
const roles: Record<GistRole, string> = {
	Recipient: '받는 주소',
	Sender: '보내는 주소',
	Spender: '승인 대상',
	Operator: '오퍼레이터',
	Delegate: '위임 대상',
	Verifier: '검증 컨트랙트',
	Target: '호출 대상',
	Site: '사이트',
	Controller: '넘겨받는 주소',
	Via: '경유'
};

export const ko = {
	meta: {
		originalShort: '원문',
		original: '원문(영어)',
		language: '언어',
		offer: '이 페이지를 한국어로 보기',
		offerDismiss: '그대로 볼게요'
	},
	common: {
		copy: (what: string) => `${what} 복사`,
		copied: (what: string) => `${what} 복사했어요`,
		copyFailed: '복사하지 못했어요. 브라우저에서 클립보드 접근을 허용하지 않았어요',
		value: '값',
		address: '주소',
		token: '토큰',
		account: '계정',
		callData: '호출 데이터',
		hookTarget: '훅 대상',
		slot: '슬롯',
		code: '코드',
		link: '링크',
		none: '없어요.',
		enlargeIcon: '아이콘 크게 보기',
		close: '닫기',
		whole: '전체 보기',
		less: '접기',
		escapes: '보이지 않는 문자는 이스케이프로 표시함',
		blankLines: (n: number) => `[빈 줄 ${n}개 접음]`,
		blankSpaces: (n: number) => `[공백 ${n}개 접음]`,
		foldedAttempts: '물어본 노드 모두 처리하지 못함',
		foldedDetail: '기술 정보',
		you: '내 계정'
	},
	nav: {
		skip: '본문으로 건너뛰기',
		home: 'Elume 홈',
		main: '주 메뉴',
		inspect: '분석하기',
		docs: '개발자',
		account: '계정',
		accountOf: '계정:',
		theme: (which: 'system' | 'light' | 'dark') =>
			`테마: ${{ system: '시스템 설정', light: '라이트', dark: '다크' }[which]}. 테마 바꾸기`,
		footer: '사이트 하단',
		principle: '서명할 내용을 풀어서 설명하고, 실제로 어떤 일이 일어나는지 보여 줘요.'
	},
	basis: {
		tag: {
			Verified: '확인함',
			Rpc: 'RPC 응답(검증 안 됨)',
			Claim: '주장',
			Simulated: '시뮬레이션',
			Inference: '추정',
			Inconclusive: '확인되지 않음'
		},
		short: {
			Inconclusive: '확인되지 않음'
		},
		meaning: {
			Verified:
				'여기서 직접 계산하거나 확인한 내용이에요. 요청 자체나, 확인을 거친 데이터(해시, 디코딩, 컴파일)에서 나와요.',
			Rpc: '노드가 체인에 대해 응답한 내용이에요. 검증되지 않았어요. 노드는 틀릴 수도 있고, 사실과 다르게 답할 수도 있어요.',
			Claim:
				'제3자가 밝힌 내용이에요. 소스 출처, 표시 정의 파일 레지스트리, 토큰이 직접 내보낸 이벤트 같은 것들이고, 따로 확인하지 않고 밝힌 그대로 옮겨요.',
			Simulated:
				'지정한 블록의 상태에서 revm으로 요청을 실행해 관찰한 결과예요. 그 조건에서의 결과일 뿐, 약속은 아니에요.',
			Inference:
				'형태, 셀렉터, 관례를 바탕으로 Elume에서 읽어 낸 내용이에요. 원래 불확실한 내용이라 추정이라고 표시해 둬요.',
			Inconclusive:
				'여기서는 확인할 수 없었고, 그 이유를 함께 적어요. 확인할 수 없었다는 것은 “없음”과 같은 뜻이 아니에요.'
		}
	},
	kind: {
		Transaction: '트랜잭션',
		'Batch of calls (EIP-5792)': '일괄 호출',
		'Typed data (EIP-712)': '구조화 데이터',
		'Message (personal_sign)': '메시지',
		'Raw signature (eth_sign)': '원시 해시 서명',
		'ERC-4337 user operation': '유저 오퍼레이션',
		'EIP-7702 authorization': 'EIP-7702 위임 서명'
	} as Record<string, string>,
	chain: (id: string) => `체인 ID ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `${p.number(n)}건`,
		unlimited: '무제한',
		never: '만료 없음',
		usable: (when: string) => `${when}까지 서명 사용 가능`,
		until: (when: string) => `${when}까지 유효`,
		native: '네이티브 코인',
		fromAccount: '대상 계정',
		hook: (phase: string): string =>
			phase === 'pre'
				? '훅으로 실행, 체결 전'
				: phase === 'post'
					? '훅으로 실행, 체결 후'
					: '훅으로 실행'
	},
	ticket: {
		notReduced: 'Elume에서 간단한 동작 하나로 정리하지 못했어요',
		editRequest: '요청 수정',
		copyAddress: (address: string) => `주소 ${address} 복사`
	},
	amount: {
		what: '금액',
		copy: (value: string) => `${value} 복사`
	},
	identity: {
		KnownProtocol: 'Elume 목록에 이 이름으로 올라 있는 주소',
		ContractName: '검증된 소스 코드에 적힌 컨트랙트 자체 이름',
		Ens: '이 주소의 ENS 이름',
		SelfDeclared: '스스로 붙인 이름: 누구나 어떤 이름이든 쓸 수 있어요',
		ExplorerName: '블록 탐색기에서 붙인 이름: 그 탐색기의 주장이고, 여기서 확인하지 않았어요',
		unnamed: '이름 없음'
	},
	details: {
		compare: '지갑과 대조하기',
		compareLede:
			'지갑의 확인 화면에도 정확히 이 값들이 보여야 해요. 웹페이지가 Elume에는 요청 하나를, 지갑에는 다른 요청을 보여 줄 수도 있어요. 값이 하나라도 다르면 두 요청이 서로 다르다는 뜻이에요.',
		compareTechnical:
			'지갑에 기술 항목도 보인다면(MetaMask의 고급 세부 정보, Rabby의 View Raw 같은 고급 보기나 하드웨어 지갑 화면) 그 값들도 같아야 해요:',
		compareKey: {
			network: '네트워크',
			from: '서명자',
			to: '대상',
			value: '금액',
			calldata: '호출 데이터',
			selector: '함수 셀렉터',
			verifying: '검증 컨트랙트',
			domain: '도메인 이름',
			primaryType: '기본 타입(primaryType)',
			separator: '도메인 해시(Domain hash)',
			messageHash: '메시지 해시(Message hash)',
			digest: '서명 다이제스트',
			digestPrefixed: '다이제스트(지갑이 메시지 접두사를 붙일 때)',
			digestRaw: '다이제스트(지갑이 바이트를 그대로 서명할 때)',
			entryPoint: 'EntryPoint',
			nonce: '논스',
			data: '서명하는 데이터',
			callTo: '대상',
			callValue: '금액'
		},
		/** 일괄 호출의 몇 번째 호출인지, 행 라벨 앞에(「호출 2 · 대상」). */
		compareCall: (n: number) => `호출 ${n}`,
		compareUpgrade:
			'지갑에서 계정을 스마트 계정으로 바꾸겠다고 하면, 그건 지갑이 이 일괄 호출을 실행하는 방식이에요. 이 요청에 들어 있는 내용이 아니라 내 계정에 대한 별도의 변경이에요.',
		notSet: '설정되지 않음'
	},
	report: {
		stale: '이 결과가 나온 뒤 요청이나 설정이 바뀌었어요. 다시 분석하면 결과가 업데이트돼요.',
		classification: '분류',
		classificationPrefix: '분류: ',
		copyLink: '링크 복사',
		linkCopied: '링크를 복사했어요',
		atBlock: (n: string) => `과거 블록 ${p.number(Number(n))} 기준으로 시뮬레이션했어요`,
		atTx: (hash: string) =>
			`트랜잭션 ${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash} 직전 상태로 시뮬레이션했어요`,
		atClear: '과거 블록 설정을 지우고 최신 상태로 다시 실행',
		sections: '보고서 구성',
		part: {
			signing: '서명하는 내용',
			sent: '보낸 내용',
			now: '지금 일어나는 일',
			later: '이후 다른 사람이 할 수 있게 되는 일',
			unknown: '아직 확인되지 않은 것',
			evidence: '근거'
		},
		nextShare: (n: number) => `다음 ${n}개:`,
		stillChecking: (sections: string[]) =>
			`아직 확인하는 중: ${sections.join(' · ')}. 응답이 오는 대로 각 부분이 채워져요.`,
		factsFromRequest: '요청에서 읽은 사실',
		whatIsSigned: '서명하는 내용',
		notComputed: '계산하지 않았어요(아래 참고).',
		descriptorSays: 'ERC-7730 표시 정의 파일의 설명',
		noRendering: '표시 결과가 없어요.',
		seeWhy: '이유는 근거에서 보기',
		inferences: '추정(불확실)',
		effects: '일어나는 일(요청이 하는 일)',
		simulation: '시뮬레이션',
		nowEmpty:
			'이 보고서에는 이 요청으로 일어나는 일이 나와 있지 않고, 시뮬레이션도 없어요. 그렇다고 이 요청이 아무 일도 하지 않는다는 뜻은 아니에요. ‘아직 확인되지 않은 것’을 보세요.',
		permissions: '부여하는 권한',
		noneInterpreted: '해석한 권한 없음: 아래 ‘아직 확인되지 않은 것’을 보세요.',
		chainShows: '이 서명에 대해 체인에서 확인한 내용',
		hooks: '주문의 app data에 적힌 훅',
		hookBefore: '체결 전:',
		hookAfter: '체결 후:',
		hookLine: (gas: string) => `가스 한도 ${gas} · 호출 데이터`,
		hookFrom: (dapp: string) => ` · 출처: ${dapp}`,
		risks: '잠재적 위험',
		noRisks: '이 단계에서는 찾지 못했어요. 요청이 안전하다는 뜻은 아니에요.',
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'지금까지 나열된 잠재적 위험이 없어요.',
				notFinished.length ? `아직 끝나지 않음: ${notFinished.join(', ')}.` : '',
				notChecked.length ? `확인하지 않음: ${notChecked.join(', ')}.` : '',
				'요청이 안전하다는 뜻은 아니에요.'
			]
				.filter(Boolean)
				.join(' '),
		unknownLede:
			'보고서에서 확인하지 못한 것을 모든 부분에서 모았어요. 각 항목은 근거의 원래 자리에도 그대로 있어요.',
		notFinished: '아직 끝나지 않음',
		notCheckedHeading: '확인하지 않음',
		undetermined: '확인되지 않음, 결론 나지 않음, 분석 범위 밖',
		nothingUnknown:
			'이 보고서의 어느 부분에도 확인되지 않았거나 결론 나지 않은 항목이 없어요. 그렇다고 모든 것을 안다는 뜻은 아니에요. 분석 범위를 읽어 보세요.',
		evidenceLede:
			'코어가 만든 보고서의 모든 부분을 그대로 보여 줘요. 위의 모든 항목은 이 중 하나에서 나와요.',
		expandAll: '모두 펼치기',
		collapseAll: '모두 접기',
		request: '요청',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				`사실 ${p.number(facts)}개`,
				risks > 0 ? `잠재적 위험 ${p.number(risks)}개` : '',
				effects > 0 ? `일어나는 일 ${p.number(effects)}건` : '',
				`추정 ${p.number(inferences)}건`
			]
				.filter(Boolean)
				.join(' · '),
		showInEvidence: '근거에서 보기: ',
		notRun: {
			noChainChecked: '요청에 체인이 지정되지 않아 확인하지 않았어요.',
			noChainRendered: '요청에 체인이 지정되지 않아 표시하지 않았어요.',
			noChainSimulated: '요청에 체인이 지정되지 않아 시뮬레이션하지 않았어요.',
			noChainRead: '요청에 체인이 지정되지 않아 읽지 않았어요.',
			skippedSimulation: (why: string) => `시뮬레이션하지 않았어요: ${why}.`,
			skippedChain: (why: string) => `체인에서 읽지 않았어요: ${why}.`,
			hint: '위에 체인 ID를 입력하고 다시 분석해 주세요.',
			hintEmbed: '요청과 함께 체인 ID를 넘겨 주세요.'
		},
		panel: {
			signature: '이 서명으로 허용되는 것',
			simulation: '시뮬레이션',
			chain: '체인에서 읽은 내용',
			appData: '주문의 app data',
			readable: (title: string) => `ERC-7730 · ${title}`
		}
	},
	findings: {
		risks: '잠재적 위험',
		noRisks: '이 단계에서는 찾지 못했어요. 요청이 안전하다는 뜻은 아니에요.',
		effects: '일어나는 일(요청이 하는 일)',
		inferences: '추정(불확실)',
		factsContract: '이 컨트랙트에 대해 확인한 사실',
		factsDescriptor: '표시 정의 파일에 대한 사실',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				`사실 ${p.number(facts)}개`,
				risks > 0 ? `잠재적 위험 ${p.number(risks)}개` : '',
				inferences > 0 ? `추정 ${p.number(inferences)}건` : ''
			].filter(Boolean),
		notCheckedContract:
			'요청에 체인이 지정되지 않아 확인하지 않았어요. 위에 체인 ID를 입력하고 다시 분석해 주세요.',
		notRenderedReadable:
			'요청에 체인이 지정되지 않아 표시하지 않았어요. 위에 체인 ID를 입력하고 다시 분석해 주세요.',
		readableMeta: (intent: string) => `“${intent}” · 표시 정의 파일의 설명`,
		noRendering: '표시 결과 없음'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'서명하는 내용',
				grants > 0 ? `권한 ${p.number(grants)}개` : '',
				chain ? '체인에서 읽은 내용' : '',
				appData ? '주문의 app data' : '',
				unknowns ? '확인할 수 없는 것' : ''
			].filter(Boolean),
		signed: '서명하는 내용',
		notComputed: '계산하지 않았어요(아래 참고).',
		grants: '부여하는 권한',
		noneInterpreted: '해석한 권한 없음: 아래 ‘확인할 수 없는 것’을 보세요.',
		risks: '잠재적 위험(메시지에서 읽음)',
		noRisks: '메시지에서 찾지 못했어요. 이 메시지에 서명해도 안전하다는 뜻은 아니에요.',
		chain: '체인에서 읽은 내용(검증 안 됨)',
		notRead: (why: string) => `읽지 않았어요: ${why}.`,
		chainFindings: '이 서명에 대해 체인에서 확인한 내용',
		nothingStops: '이 서명이 쓰이지 못하게 막는 조건은 찾지 못했어요.',
		appData: '주문의 app data(서명한 appData 해시가 가리키는 문서)',
		askedOutside: '외부에 요청함',
		before: '체결 전',
		after: '체결 후',
		appRisks: '잠재적 위험(app data에서 읽음)',
		undetermined: '확인되지 않음',
		effects: '승인된 호출로 일어나는 일(그 자체로 위험이라는 뜻은 아님)',
		unknowns: '여기서 확인할 수 없는 것',
		nothingListed: '나열된 항목이 없어요.'
	},
	simulation: {
		notSimulated: '시뮬레이션하지 않음',
		notSimulatedNoChain: '시뮬레이션하지 않음: 체인 없음',
		skipped: (why: string) => `시뮬레이션하지 않았어요: ${why}.`,
		noChain:
			'요청에 체인이 지정되지 않아 시뮬레이션하지 않았어요. 위에 체인 ID를 입력하고 다시 분석해 주세요.',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'실행 과정',
				`잔액 변화 ${p.number(observed)}건`,
				`토큰 이벤트 ${p.number(movements)}개`,
				storage > 0 ? `스토리지 변경 ${p.number(storage)}건` : '',
				created > 0 ? `생성된 컨트랙트 ${p.number(created)}개` : ''
			]
				.filter(Boolean)
				.join(' · '),
		howItRan: '실행 과정',
		problems: '관찰된 문제',
		noProblems: '이번 실행에서는 관찰되지 않았어요.',
		observed: '잔액 변화(시뮬레이션 상태에서 관찰됨)',
		noObserved: '관찰된 잔액 변화가 없어요.',
		movements: '토큰 이동(토큰 이벤트 기준)',
		noMovements: '표준 토큰 이벤트가 없어요.',
		storage: '스토리지 변경(시뮬레이션 상태 기준)',
		created: '생성된 컨트랙트(시뮬레이션 실행 기준)',
		heuristics: '휴리스틱(눈여겨볼 만한 패턴이며, 결론은 아님)',
		noHeuristics: '일치하는 패턴이 없어요. 요청이 안전하다는 뜻은 아니에요.',
		unsupported: '시뮬레이션하지 않았거나 근사한 부분',
		noUnsupported: '아래에 적힌 한계 외에는 없어요.',
		inferences: '가정, 그리고 시뮬레이션만으로는 확정할 수 없는 것',
		col: {
			account: '계정',
			asset: '자산',
			change: '변화',
			readFrom: '읽은 곳',
			event: '이벤트',
			from: '보낸 곳',
			to: '받는 곳',
			amount: '수량',
			slot: '슬롯',
			before: '이전',
			after: '이후',
			holds: '저장된 내용',
			address: '주소',
			how: '방식',
			result: '결과'
		},
		you: '(내 계정)',
		notKnown: '알 수 없음',
		notDerived: '도출하지 않음',
		token: '토큰',
		from: '보낸 곳',
		to: '받는 곳',
		more: '스토리지 변경과 생성된 컨트랙트는 시뮬레이션 근거에 있어요'
	},
	args: {
		standing: {
			Reproduced: {
				label: '인자(재현한 ABI로 디코딩)',
				note: '컨트랙트 자체의 타입으로 읽은 바이트예요. 호출이 실제로 무엇을 하는지는 코드가 정해요.'
			},
			Channel: {
				label: '인자(소스 출처의 ABI로 디코딩, 재현하지 않음)',
				note: '타입과 이름은 소스 출처의 주장이에요.'
			},
			Database: {
				label: '인자(함수가 이 데이터베이스의 시그니처라면)',
				note: '4byte에서 가져온 시그니처라 인자 이름이 없어요. 이 셀렉터가 다른 시그니처의 셀렉터일 수도 있어요.'
			},
			ListedCode: {
				label: '인자(Elume 목록에 있는 이 주소의 프로토콜 인터페이스로 디코딩)',
				note: '이 주소의 코드가 그 프로토콜로 등록된 코드와 같아서, 그 인터페이스를 적용해요.'
			}
		},
		none: '인자가 없어요.',
		name: '이름',
		type: '타입',
		value: '값'
	},
	rendering: {
		standing: {
			Attested: {
				label: '표시 정의 파일의 설명(신뢰하는 감사 기관이 보증함)',
				note: '이 보증은 표시 정의 파일에 대한 것이고, 이 요청이나 그 결과에 대한 것은 아니에요.'
			},
			Unattested: {
				label: '미리보기: 표시 정의 파일의 설명(신뢰하는 감사 기관이 보증하지 않음)',
				note: '누구나 레지스트리에 표시 정의 파일을 올릴 수 있어요. 주장으로 읽어 주세요.'
			},
			Template: {
				label: '추정: 함수 셀렉터로 고른 Elume의 ERC-20 템플릿',
				note: '이 컨트랙트가 표준 토큰처럼 동작하는지는 확인되지 않았어요.'
			}
		}
	},
	form: {
		request: '지갑에서 복사한 트랜잭션, 서명 요청 또는 EIP-7702 위임 서명',
		placeholder:
			'지갑이 서명을 요청한 내용(트랜잭션, 서명 요청, EIP-7702 위임 서명)이나 트랜잭션 해시, 블록 탐색기 링크를 붙여 넣으세요',
		local:
			'지갑 연결도, 개인 키도 필요 없어요. 분석하기를 누르면 요청의 주소와 호출을 아래 서비스로 보내요',
		examplesLink: '예시 보기 →',
		/**
		 * 지갑에서 요청을 복사하는 방법. 지갑의 한국어 화면 이름은 각 지갑의 ko 번역 파일에서 확인했어요
		 * (MetaMask 확장 프로그램·모바일, Rabby 확장 프로그램, Rainbow 모바일). Safe{Wallet}은 영어 화면뿐이고,
		 * Rabby Mobile과 Rainbow 확장 프로그램의 한국어 이름은 확인하지 못해 영어 그대로 둬요.
		 */
		guide: {
			ask: '지갑에서 요청을 어떻게 복사하나요?',
			sent: '이미 보낸 트랜잭션인가요? 트랜잭션 해시나 블록 탐색기(Etherscan, Blockscout, OKLink…)의 페이지 주소를 붙여 넣으세요. 체인에서 읽어 와서, 블록에 포함되기 직전 상태 기준으로, 또는 지금 보낸다고 가정하고 설명해요.',
			hide: '숨기기',
			pick: '내 지갑',
			transaction: '트랜잭션',
			signature: '서명',
			missing: '복사 내용에 없는 것:',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'오른쪽 위의 슬라이더 아이콘(‘고급 세부 정보 표시’)을 클릭하세요. 이후 확인 화면에서도 계속 켜져 있어요.',
						'‘데이터’ 섹션까지 스크롤하세요.',
						'‘데이터’ 행의 복사 아이콘을 클릭하면 호출 데이터 전체가 복사돼요(MetaMask에서 디코딩하지 못한 호출은 ‘헥스’ 아래에 보여요). 여기에 붙여 넣으세요.',
						'보내는 대상 주소: ‘상호작용 대상’ 아래의 주소를 클릭한 다음 ‘주소를 클립보드에 복사’를 클릭하세요.'
					],
					sig: [
						'‘메시지’ 행의 복사 아이콘을 클릭하세요(접혀 있어도 보여요).',
						'구조화 데이터: EIP-712 객체 전체(domain, types, primaryType, message)가 복사돼요. 여기에 붙여 넣으세요.',
						'일반 메시지(personal_sign): 디코딩된 텍스트가 복사되고 보이지 않는 문자는 \\uXXXX 형태로 적혀서, 원래 바이트와 항상 같지는 않아요. ‘로그인 요청’은 원문이 아니라 파싱된 필드(JSON)가 복사돼요.'
					],
					missing:
						'트랜잭션 복사 내용은 호출 데이터뿐이에요. 보내는 대상 주소와 네트워크는 들어 있지 않아서, 주소(4단계에서 복사)와 네트워크를 차례로 물어봐요. 함께 보내는 네이티브 코인 금액도 들어 있지 않고 여기에는 입력할 칸도 없으니, 지갑 화면에서 확인하세요. 일괄 처리(EIP-7702) 트랜잭션에는 최상위 ‘데이터’가 없고, 호출마다 따로 있어요.'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: [
						'‘고급 세부 정보’ 행을 탭하세요.',
						'‘고급 세부 정보’ 시트에서 ‘데이터’ 행의 복사 아이콘을 탭하세요. 여기에 붙여 넣으세요.'
					],
					sig: [
						'‘메시지’ 행을 탭하세요.',
						'‘메시지’ 시트 위쪽의 복사 아이콘을 탭하세요. 구조화 데이터는 사이트가 보낸 그대로 복사돼요. 여기에 붙여 넣으세요.'
					],
					missing:
						'트랜잭션 복사 내용은 호출 데이터뿐이라, 보내는 대상 주소와 네트워크를 물어봐요. 함께 보내는 네이티브 코인 금액은 들어 있지 않고, 여기에는 입력할 칸도 없어요. EIP-7702 트랜잭션에는 ‘데이터’ 행이 없고, 일괄 처리에서는 호출마다 ‘데이터’가 따로 보여요.'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'작업 카드 오른쪽 위의 ‘원본 보기 >’를 클릭하세요.',
						'DATA 탭은 트랜잭션 전체(chainId, from, to, value, data, Rabby에서 설정한 nonce와 gas)이고, HEX 탭은 호출 데이터만 보여 줘요.',
						'팝업에는 복사 버튼이 없어요. DATA의 텍스트를 선택해 복사한 다음 여기에 붙여 넣으세요.'
					],
					sig: [
						'구조화 데이터: ‘서명된 타입 데이터’ 제목 옆의 복사 아이콘을 클릭하세요. 사이트가 보낸 내용이 그대로 복사돼요.',
						'텍스트: ‘Sign Text’ 옆의 복사 아이콘을 누르면 디코딩된 텍스트가 복사돼요. ‘원본 보기 >’ → DATA에서는 원래 인자(보통 16진수)를 볼 수 있어요.',
						'여기에 붙여 넣으세요.'
					],
					missing:
						'DATA에는 빠진 것이 없어요(nonce와 gas는 Rabby에서 설정한 값이에요). HEX만 복사하면 호출 데이터뿐이라 보내는 대상 주소와 네트워크를 물어보고, 금액은 들어 있지 않아요.'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: [
						'‘View Raw’를 탭하세요.',
						'DATA의 복사 아이콘을 탭하고(트랜잭션 전체예요. HEX는 호출 데이터만 있어요) 여기에 붙여 넣으세요.'
					],
					sig: [
						'요청 제목이 ‘Sign Typed Data’ 또는 ‘Sign Text’예요.',
						'‘View Raw’를 탭한 다음 DATA의 복사 아이콘을 탭하고 여기에 붙여 넣으세요.'
					],
					missing:
						'DATA에는 빠진 것이 없어요(nonce와 gas는 Rabby에서 설정한 값이에요). HEX만 복사하면 호출 데이터뿐이라 보내는 대상 주소와 네트워크를 물어보고, 금액은 들어 있지 않아요.'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'대기열에서(또는 ‘Review details’에서) 트랜잭션을 열고 ‘Transaction details’를 펼치세요.',
						'‘JSON’ 탭에 SafeTx 필드와 복사 버튼이 있어요. 복사해서 여기에 붙여 넣으세요.',
						'‘Data’ 탭에는 To, Value, Data(복사 버튼 있음), Operation(‘0 (call)’ / ‘1 (delegate call)’), Nonce 항목이 나와요.',
						'‘Hashes’ 탭에는 ‘Domain hash’, ‘Message hash’, ‘safeTxHash’ 항목이 있고 각각 복사할 수 있어요. 단계 ⑤에서 대조하세요.'
					],
					sig: [
						'오프체인 메시지: ‘Message:’ 옆의 복사 버튼을 누르고 여기에 붙여 넣으세요.',
						'‘SafeMessage details’에 ‘SafeMessage hash’, ‘Domain hash’, ‘Message hash’ 항목이 나와요. 단계 ⑤에서 대조하세요.'
					],
					missing:
						'JSON에는 SafeTx 필드만 있어요. Safe 주소와 네트워크는 들어 있지 않아요. Safe{Wallet} 화면은 영어로만 제공돼요.'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'‘Data’ 탭(‘Overview / Details / Data’ 중 하나)을 여세요.',
						'‘Copy’를 클릭하면 호출 데이터가 복사돼요. 여기에 붙여 넣으세요.'
					],
					sig: [
						'확장 프로그램: ‘Overview’의 복사 버튼을 클릭하세요.',
						'모바일: ‘메시지’ 카드에 ‘복사’ 버튼이 있어요. 여기에 붙여 넣으세요.'
					],
					missing:
						'트랜잭션 복사 내용은 호출 데이터뿐이라, 보내는 대상 주소와 네트워크를 물어봐요. 함께 보내는 네이티브 코인 금액은 들어 있지 않고, 여기에는 입력할 칸도 없어요. Rainbow 모바일에서는 트랜잭션의 원본 호출 데이터를 볼 수 없어요.'
				}
			},
			other: {
				name: '다른 지갑',
				says: [
					'이 안내는 위에 나온 지갑만 다뤄요. 각 지갑의 복사 버튼은 그 지갑의 코드에서 확인했어요. 지갑에서 요청을 복사할 방법이 없다면, Elume에서는 서명하기 전에 그 요청을 읽을 수 없어요.',
					'그래도 할 수 있는 것: 트랜잭션을 보낸 뒤 그 해시나 블록 탐색기 페이지를 여기에 붙여 넣으세요.',
					'사이트나 누군가가 시킨다고 브라우저 콘솔에 코드를 붙여 넣지 마세요. 지갑 자산이 빠져나가는 일의 상당수가 그렇게 시작돼요.'
				],
				docs: '개발자용: 내 컴퓨터에서 요청 가져오기'
			}
		},
		advanced: '고급 설정',
		set: {
			chain: (id: string) => `체인 ID ${id}`,
			at: '지정한 시점의 상태',
			rpc: '내 RPC',
			trust: '소스 출처의 검증을 신뢰',
			auditors: '신뢰하는 감사 기관',
			appData: '주문 app data'
		},
		contractChecks: '컨트랙트 확인',
		at: '특정 블록의 상태, 또는 특정 트랜잭션 직전의 상태(선택, 비워 두면 최신 상태)',
		atPlaceholder: 'latest, 블록 번호 또는 트랜잭션 해시',
		atByMoment: '해시로 입력한 트랜잭션에는 쓰이지 않아요. 보고서 위의 시점 설정이 상태를 정해요.',
		rpc: '요청한 체인에 쓸 내 RPC(선택)',
		verify: '소스 검증',
		verifyBrowser: '이 브라우저에서 직접 컴파일해 검증',
		verifyTrust: '아니요: Sourcify 또는 Blockscout의 검증을 신뢰',
		descriptors: 'ERC-7730 표시 정의 파일',
		auditors: '신뢰하는 감사 기관(주소, 선택, ERC-8176)',
		auditorsHint:
			'기본으로 신뢰하는 감사 기관은 없어요. 감사 기관이 없으면 모든 표시 정의 파일이 미리보기로 표시돼요.',
		appDataLegend: 'CoW 주문의 app data(주문에 담긴 문서)',
		appData: 'app data 문서(서명을 요청하는 페이지에 나와 있으면, 선택)',
		appDataHint:
			'이 문서의 keccak256 해시가 주문에 서명된 appData와 같을 때만 써요. 다르면 그 해시만 가지고 CoW API에 물어보고, 받은 문서의 해시가 같을 때만 써요.',
		inspect: '분석하기',
		clear: '지우기'
	},
	inspect: {
		title: '서명 요청 분석',
		metaTitle: '서명 요청 분석 · Elume',
		badLink:
			'이 링크의 요청을 읽을 수 없어요. #r= 뒷부분이 손상됐거나 잘렸어요. 요청 내용을 직접 붙여 넣어 주세요.',
		description:
			'서명 요청을 붙여 넣으면 그 요청이 하는 일, 다른 사람이 할 수 있게 되는 일, 아직 알 수 없는 것을 보여 줘요. 모든 항목에 어떻게 알게 된 내용인지 표시돼요.'
	},
	privacy: {
		metaTitle: '내 데이터는 어디로 가나요 · Elume',
		title: '내 데이터는 어디로 가나요',
		description:
			'요청을 분석할 때 브라우저 안에 남는 것과, 페이지나 서버가 연결하는 모든 서비스, 그리고 각 서비스에 정확히 무엇을 보내는지 알려 드려요.',
		lede: 'Elume에서는 지갑에 연결하지 않고, 개인 키도 필요 없어요. 붙여 넣은 내용은 ‘분석하기’를 누르기 전까지 이 페이지 안에만 있어요. 누르면 체인, 컨트랙트, 목록을 읽기 위해 그 안에 적힌 주소와 호출을 보내요. 누가 무엇을 받는지:',
		summary: (data: string) => [
			'‘분석하기’ 전에는 Elume 방문 통계(tj.appsdata.org): 페이지를 열 때마다 조회 한 번(# 뒷부분을 뺀 페이지 주소, 제목, 리퍼러, 언어, 화면 크기). 붙여 넣은 내용은 들어가지 않아요. 아래 스위치로 끌 수 있어요.',
			'‘분석하기’를 누르면 Elume 중계 서버(이 사이트, Alchemy로 전달): 관련 주소의 체인 읽기, 그리고 시뮬레이션에 쓰는 트랜잭션 전체(from, to, value, 호출 데이터). 트랜잭션 해시라면 그 해시.',
			'‘분석하기’를 누르면 Sourcify와 Blockscout: 관련 주소(컨트랙트 소스, 이름, 주소 프로필). GoPlus: 스위치가 켜져 있을 때 보고서에 나오는 주소 최대 4개.',
			`‘분석하기’를 누르면 ${data}: 체인 ID와 토큰 주소(이름, 로고). 켜 둔 목록(GitHub, Uniswap)은 요청 내용 없이 하루에 최대 한 번 통째로 받아요.`,
			'직접 요청할 때만: 쉽게 설명하기(openrouter.ai, Elume 서버 경유)와 로그인(sub3.dev). 전체 호스트 목록은 이 페이지 맨 아래에 있어요.'
		],
		analytics:
			'방문 통계(Rybbit, `tj.appsdata.org`)는 elume.dev에서만 불러오고 `/embed`에서는 불러오지 않으며, 페이지 조회만 세도록 설정되어 있어요. Elume에서 불러오기 전에 이 설정을 확인하고, 설정이 다르면 불러오지 않아요. 세션 녹화는 스크립트 태그에서 꺼져 있고, 페이지 보안 정책으로도 막혀 있어요. 스크립트는 이 브라우저에 임의의 방문자 ID를 저장해요(localStorage `rybbit-visitor-id`). 브라우저가 Global Privacy Control(GPC) 또는 Do Not Track 신호를 보내면 아무것도 불러오지 않아요. 그 밖의 경우 이 브라우저에서 수집을 거부하려면 아래 스위치를 끄세요.',
		countViews: '내 페이지 조회를 Elume 방문 통계에 포함(이 브라우저)',
		countViewsOff: '꺼짐: 지금부터 이 브라우저는 페이지 조회를 보내지 않아요.',
		staysTitle: '페이지 안에 남는 것',
		stays: [
			'보고서는 이 브라우저 안에서 만들어져요. 붙여 넣은 내용은 이 탭에만 저장돼요(새로고침해도 남지만, 탭을 닫으면 사라져요).',
			'보고서 링크(`/inspect#r=…`)는 요청을 `#` 뒤에 담아요. 브라우저는 이 부분을 서버에 보내지 않아요.',
			'Elume에서는 개인 키나 복구 구문이 필요 없고, 분석할 때 지갑에 아무것도 요청하지 않아요. 로그인(선택)할 때는 메시지 하나에 서명해요.',
			'이 브라우저는 시간대를 쿠키(`elume.tz`, `Asia/Seoul` 같은 시간대 이름만)에 저장해요. 페이지를 요청할 때마다 함께 보내서, 서버가 적는 시각을 내 시간대로 표시해요. 직접 고른 언어는 localStorage(`elume.lang`)에 저장되고, 다른 언어로 보기 안내를 다시 띄우지 않는 데만 써요.'
		],
		rpcTitle: '체인 읽기',
		rpc: '체인을 읽기 위해 페이지는 호출 내용(보내는 주소, 받는 주소, 금액, 호출 데이터)을 RPC 노드에 보내요. 기본값은 Elume 중계 서버예요. 고급 설정에서 내 RPC를 지정하면 그 노드에 먼저 묻고, 실패하면 Elume 중계 서버, 그다음 공개 노드에 차례로 물어요.',
		ownRpc: '내 RPC 노드에 먼저 묻기',
		listsTitle: '주소 목록과 GoPlus',
		listsLede:
			'이 스위치는 이 브라우저의 모든 분석에 적용되고, 브라우저(localStorage)에 저장돼요. 목록은 하루에 최대 한 번 통째로 받아 와요. 이때 목록 호스트에는 내 IP 주소가 보이지만, 요청에 관한 정보는 보내지 않아요. 꺼 둔 목록은 받아 오지 않고, 보고서도 그 목록으로 주소를 확인하지 않아요.',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: '토큰 목록, Uniswap Labs 제공: 토큰의 이름(심볼, 소수점 자릿수)을 알려 줘요. tokens.uniswap.org에서 받아 와요.'
			},
			'safe-deployments': {
				name: 'Safe 배포 목록',
				what: '허용 목록, Safe 제공: Safe 자체 컨트랙트의 주소예요. GitHub에서 받아 와요.'
			},
			'uniswap-deployments': {
				name: 'Uniswap 배포 목록',
				what: '허용 목록, Uniswap Labs 제공: 체인별 Uniswap 컨트랙트예요. GitHub에서 받아 오고, 파일 이름에 체인 ID가 들어 있어요.'
			},
			ofac: {
				name: 'OFAC 제재 목록',
				what: '차단 목록, 0xB10C 제공: 제재 대상 주소로, 미국 재무부 목록에서 매일 밤 새로 만들어요. GitHub에서 받아 와요.'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: '차단 목록, ScamSniffer 제공: 피해 신고가 들어온 주소예요. 파일은 2024년 2월 이후 바뀌지 않았어요. GitHub에서 받아 와요.'
			}
		} as Record<string, { name: string; what: string }>,
		goplus: {
			name: 'GoPlus 주소 보안 조회',
			what: '소스 코드가 공개되지 않은 서비스로, API 키 없이 응답해요. 응답은 GoPlus의 주장으로 표시돼요. 기본으로 켜져 있어요.',
			sent: '켜 두면 프로필을 조회하는 주소마다 체인 ID와 함께 api.gopluslabs.io의 GoPlus로 보내요. 보고서 요약에 나오는 주소와 제한된 Seaport 주문의 zone이 대상이고, 분석 한 번에 최대 4개예요. 서명자 본인의 계정과 컨트랙트 배포자는 보내지 않아요.'
		},
		tokenList: {
			label: '내 토큰 목록',
			hint: 'Uniswap Token Lists 형식 목록의 https URL이에요. 브라우저가 하루에 최대 한 번 받아 오고, 그 호스트에는 내 IP 주소만 보이고 요청 내용은 보이지 않아요.',
			invalid: '저장하지 않았어요. URL은 https://로 시작하고 호스트 이름이 있어야 해요.',
			save: '저장',
			remove: '삭제'
		},
		profiles:
			'주소 프로필에는 스위치가 없어요. 프로필을 조회하는 주소는 그 체인의 Blockscout 인스턴스로, 프로필을 조회하는 컨트랙트는 Sourcify로 보내요(아래 표 참고).',
		saved: '저장했어요. 다음 분석부터 적용돼요.',
		hostsTitle: '사이트나 분석에서 연결할 수 있는 모든 서비스',
		hosts:
			'서버가 `/api/v1/config`에 공개하는 목록과 같아요. 코드 한 곳에만 정의되어 있고, 코어가 실제로 연결하는 호스트와 일치하는지 테스트해요.',
		cols: { host: '호스트', use: '용도', sends: '보내는 내용', when: '언제, 어디서' },
		side: {
			browser: '내 브라우저',
			server: 'Elume 서버',
			both: '내 브라우저 또는 Elume 서버'
		} as Record<string, string>,
		aiTitle: '‘쉽게 설명하기’',
		ai: (provider: string, writer: string, verifier: string) =>
			`‘쉽게 설명하기’를 누르면 내 주소와 호출 데이터가 들어 있는 보고서가 Elume 서버로 가고, 서버는 ${provider} 서비스를 거쳐 설명을 쓰는 모델(${writer})과 설명을 검토하는 모델(${verifier})에 전달해요.`,
		aiOff: '이 서버에서는 AI 설명을 제공하지 않아요.',
		aiUnknown:
			'서버 설정을 가져오지 못해서, ‘쉽게 설명하기’에 어떤 모델이 쓰이는지 이 페이지에서 알려 드릴 수 없어요.',
		aiCache:
			'검토를 통과한 설명 문장은 근거의 해시를 키로 서버에 최대 7일간 캐시되고, 계정 정보는 들어가지 않아요.',
		csp: '페이지의 콘텐츠 보안 정책은 이 호스트들로의 연결을 막지 않아요. 여기 적힌 것은 페이지가 실제로 하는 일이지, 하지 못하게 막혀 있는 일이 아니에요.'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: '무제한 토큰 승인',
				blurb:
					'Curve 프런트엔드 탈취 사건(2022년 8월) 때 서명된 USDC 승인을 현재 체인 상태로 시뮬레이션해요.'
			},
			'permit2-approve': {
				title: '모르는 주소에 Permit2 승인',
				blurb:
					'USDC의 Permit2.approve: 표현할 수 있는 가장 큰 금액을 만료 없이 테스트 주소에 승인해요.'
			},
			'uniswapx-order': {
				title: 'UniswapX 주문',
				blurb: 'Permit2로 서명되어 메인넷에서 체결된 실제 V2 더치 옥션 주문이에요.'
			},
			'cow-hooks': {
				title: '훅이 있는 CoW 주문',
				blurb: 'app data에 훅이 적힌 실제 CoW Protocol 주문이에요. 문서는 해시로 받아 와요.'
			},
			eip7702: {
				title: 'EIP-7702 위임',
				blurb:
					'계정이 29바이트 컨트랙트에 위임해 그 코드를 쓰게 하는 트랜잭션을, 블록 안에서 그 트랜잭션이 실제로 있던 위치에서 시뮬레이션해요.'
			},
			userop: {
				title: 'ERC-4337 유저 오퍼레이션',
				blurb: '스마트 계정이 USDC를 보내는 요청으로, 계정이 받아들이지 않는 서명이 붙어 있어요.'
			},
			'safe-multisend': {
				title: 'Safe 트랜잭션',
				blurb:
					'소유자가 서명하는 형태의 실제 Safe{Wallet} 일괄 처리(MultiSend)로, 메인넷 실행 기록에서 다시 만들었어요.'
			},
			'personal-sign': {
				title: '이더리움 계정으로 로그인(Sign-In with Ethereum)',
				blurb: 'personal_sign 로그인 메시지(EIP-4361 형식)예요.'
			}
		}
	},
	landing: {
		metaTitle: 'Elume · 서명하기 전에, 무엇에 서명하는지 이해할 수 있어요',
		description:
			'Elume에서는 이더리움 서명 요청을 근거 등급이 붙은 항목으로 설명해요. 서명하는 내용, 그 서명으로 다른 사람이 할 수 있게 되는 일, 아직 알 수 없는 것을 보여 줘요. 서명해도 되는지는 판단하지 않아요.',
		title: '서명하기 전에, 무엇에 서명하는지 이해할 수 있어요.'
	},
	ai: {
		auto: '자동으로 설명하기',
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? '자동으로 설명했어요' : 'AI 설명이 자동으로 실행됐어요'}${billed && n ? `. 설명이 만들어질 때만 ${p.number(n)}포인트가 차감돼요` : ''}`,
		askEachTime: '매번 물어보기',
		dismiss: '계속 자동으로 설명하기(이 안내 숨기기)',
		no: '아니요',
		gate: {
			line: (n: number | null) =>
				n
					? `AI 설명에는 로그인이 필요해요 · 요청 1건당 ${p.number(n)}포인트`
					: 'AI 설명에는 로그인이 필요해요',
			go: '로그인하고 설명 보기',
			details: '상세 정보',
			points: [
				'sub3.dev에서 지갑으로 로그인 메시지에 서명해요. 비용은 들지 않아요',
				'이 보고서(내 주소 포함)가 Elume 서버와 AI 모델에 전달돼요',
				'브라우저에서 쓰는 나머지 기능은 모두 무료이고, 로그인도 필요 없어요'
			],
			privacy: '내 데이터는 어디로 가나요'
		},
		costTag: (n: number) => `${p.number(n)}포인트`,
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) => {
			const via = ai?.provider ? `${ai.provider} 서비스를 거쳐 ` : '';
			const writer = ai?.writer ? `설명을 쓰는 모델(${ai.writer})` : '설명을 쓰는 모델';
			const verifier = ai?.verifier
				? `설명을 검토하는 모델(${ai.verifier})`
				: '설명을 검토하는 모델';
			return `보내는 내용: 내 주소와 호출 데이터가 들어 있는 이 보고서예요(개인 키는 보내지 않아요). 보고서는 Elume 서버로 가고, 서버는 ${via}두 모델에 전달해요: ${writer}, ${verifier}.`;
		},
		sendGo: '보내고 설명 보기',
		signin: {
			what: '로그인은 Elume에서 쓰는 로그인·결제 서비스인 sub3.dev에서 해요. 지갑에 로그인 메시지 하나가 표시되고, 거기에 서명하면 돼요(이 서명은 먼저 여기에 붙여 넣어 분석해 볼 수 있어요). 로그인에는 비용이 들지 않아요.',
			window:
				'버튼을 누르면 sub3.dev 새 창이 열려요. 로그인하면 이곳으로 돌아오고 설명이 시작돼요.',
			cost: (n: number) =>
				`요청 하나를 쉽게 설명하는 데 ${p.number(n)}포인트가 차감돼요(포인트는 플랜으로 받아요). 설명이 만들어지지 않으면 차감되지 않아요.`,
			free: '브라우저에서 하는 분석은 무료이고 로그인이 필요 없어요.',
			go: 'sub3에서 로그인하고 설명 보기',
			back: 'sub3에서 로그인했어요. 지금 설명하고 있어요.'
		},
		cancel: '취소',
		waiting: '보고서가 완성되기를 기다리는 중…',
		noPoints: '남은 포인트가 없어요. 포인트 팩을 구매하거나 플랜의 다음 주기를 기다려 주세요.',
		noPlan: (frozen: number) =>
			`사용 중인 플랜이 없어요. 포인트는 플랜이 있어야 쓸 수 있으니 먼저 구독해 주세요.${frozen > 0 ? ` 구독하면 내 ${p.number(frozen)}포인트를 다시 쓸 수 있어요.` : ''}`,
		subscribe: (price: string) => `구독 · 월 ${price}`,
		buy: (price: string) => `포인트 팩 구매 · ${price}`,
		yourAccount: '내 계정',
		tooMany: (seconds?: number) =>
			seconds
				? `요청이 너무 많아요. ${p.number(seconds)}초 후에 다시 시도해 주세요.`
				: '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.',
		notConfigured: '지금은 이 서버에서 AI 설명을 제공하지 않아요.',
		noAnswer: 'Elume 서버가 응답하지 않아요. 연결을 확인해 주세요.',
		retry: '다시 시도',
		ownWording: '보고서 원문 그대로',
		recorded: '이 사례와 함께 기록된 AI 설명이에요',
		cost: (n: number) =>
			`요청 하나를 설명할 때 ${p.number(n)}포인트가 차감되고, 설명이 만들어지지 않으면 차감되지 않아요. 하루 안에 같은 요청을 다시 보면 지난 결과가 나오고, 포인트는 차감되지 않아요.`,
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? '최근 24시간 안에 이미 처리한 요청이라 포인트가 차감되지 않았어요.'
				: c.kind === 'plan' || c.kind === 'pack'
					? `${c.kind === 'plan' ? '플랜' : '포인트 팩'}에서 ${p.number(c.points)}포인트가 차감됐어요${typeof c.left === 'number' ? `. ${p.number(c.left)}포인트 남았어요` : ''}.`
					: ''
	},
	sandbox: {
		badge: '샌드박스 · 테스트 자금',
		hint: '결제는 sub3 샌드박스에서 처리돼요: Arc Testnet의 테스트 USDC'
	},
	account: {
		metaTitle: '계정 · Elume',
		title: '계정',
		lede: '브라우저에서 하는 분석은 무료이고 계정도 필요 없어요. 요청 붙여 넣기, 전체 보고서, 시뮬레이션, 근거, 딥 링크, 임베드가 여기에 들어가요. 계정은 쉽게 설명하기와 HTTP API에만 필요해요.',
		yours: '내 계정',
		unavailableTitle: '여기서는 쓸 수 없어요',
		unavailable: '이 서버에는 계정 기능이 설정되어 있지 않아요. 분석에는 계정이 필요 없어요:',
		inspectLink: '요청 분석하기',
		offTitle: '이 서버에서는 결제가 꺼져 있어요',
		off: '로컬 개발 환경이에요. API와 설명이 고정된 개발용 계정으로 열려 있어요.',
		signInTitle: '로그인',
		signInText:
			'sub3는 Elume에서 쓰는 로그인·결제 서비스예요. 그곳에서 로그인하는 것도 하나의 서명이에요. 지갑에 로그인 메시지 하나가 표시되는데, 먼저 여기에 붙여 넣어 분석해 볼 수 있어요. 트랜잭션도 비용도 없고, 개인 키는 Elume에 전달되지 않아요. 세션은 이 브라우저에 최대 7일 동안 유지돼요.',
		signIn: 'sub3로 로그인',
		freeNote:
			'브라우저에서 하는 분석은 로그인 없이 무료예요. AI 설명과 API를 통한 분석에는 포인트가 들어요.',
		signedIn: '로그인됨',
		confirming: '서버에서 주소를 확인하는 중…',
		validUntil: (when: number) => `${d.time(when)}까지 세션이 유효해요.`,
		refresh: '새로고침',
		signOut: '로그아웃',
		plan: '플랜과 포인트',
		activeUntil: (end: number) => `${d.day(end)}까지 유효`,
		ended: (end: number) => `${d.day(end)}에 종료됨`,
		noPlan: '사용 중인 플랜이 없어요.',
		balance: (n: number) => `${p.number(n)}포인트 남음`,
		planPart: (n: number, end: number | null) =>
			`그중 ${p.number(n)}포인트는 이번 주기의 플랜 포인트로, ${end ? `${d.day(end)}에 만료돼요` : '주기가 끝나면 만료돼요'}.`,
		frozen: (n: number) => `플랜이 있으면 ${p.number(n)}포인트를 더 쓸 수 있어요.`,
		rule: (n: number) =>
			`브라우저에서 분석할 때는 포인트가 차감되지 않아요. 요청 하나의 AI 설명에는 ${p.number(n)}포인트가 차감되고, API로 요청을 분석할 때도 마찬가지예요. 하루 안에 같은 요청을 다시 보면 지난 결과가 나오고 포인트는 차감되지 않아요. 다시 계산하면 ${p.number(n)}포인트가 더 차감돼요. 실패하면 차감되지 않아요.`,
		autoExplain: (n: number) =>
			`보고서가 열리면 AI로 자동 설명하기(요청 1건당 ${p.number(n)}포인트)`,
		pending: '아직 확인 중인 결제가 있어요.',
		buyTitle: '플랜과 포인트 팩',
		buyText: (sandbox: boolean) =>
			`${sandbox ? 'sub3 결제 페이지에서 테스트 네트워크의 테스트 USDC로 결제해요.' : 'sub3 결제 페이지에서 USDC로 결제해요.'} 결제가 체인에서 확인되면 포인트가 추가돼요.`,
		planEyebrow: '플랜',
		planPoints: (n: number) => `주기마다 ${p.number(n)}포인트`,
		packEyebrow: '포인트 팩',
		perMonth: '/월',
		packTitle: (n: string) => `${n}포인트`,
		packNeedsPlan: '포인트 팩은 플랜에 포인트를 더하는 상품이에요. 먼저 구독해 주세요.',
		renew: '갱신',
		subscribe: '구독',
		buy: '구매',
		freeTitle: '계정 없이 무료로 쓸 수 있는 것',
		free: [
			'어떤 요청이든 전체 보고서: 분류, 컨트랙트와 소스, 인자, ERC-7730 표시 정의 파일, 체인 읽기, 시뮬레이션, 확인되지 않은 모든 항목.',
			'보고서 딥 링크(`/inspect#r=…`)와 지갑·dapp용 임베드 보고서(`/embed`).',
			'보고서는 브라우저 안에서 만들어지고, 체인은 RPC 노드를 통해 읽어요. API는 개발자 문서를 참고하세요.'
		],
		docsLink: '개발자 문서',
		apiError: {
			invalid_request: '서버가 요청을 받아들이지 않았어요.',
			sign_in: '다시 로그인해 주세요.',
			payment_required: '포인트가 필요해요.',
			not_found: '이 서버에서는 쓸 수 없어요.',
			too_large: '보고서가 너무 커서 보낼 수 없어요.',
			rate_limited: '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.',
			not_configured: '이 서버에서는 쓸 수 없어요.',
			upstream: '서버가 의존하는 서비스가 응답하지 않았어요. 잠시 후 다시 시도해 주세요.',
			network: '서버가 응답하지 않아요.',
			other: (status: number) => `서버가 오류로 응답했어요(HTTP ${status}).`,
			saidBy: { server: '서버가 보낸 원문', browser: '브라우저가 보낸 원문' }
		},
		notice: {
			expired: '세션이 만료됐거나 더 이상 유효하지 않아요. 다시 로그인해 주세요.',
			explainExpired: '세션이 만료됐어요. 설명을 보려면 다시 로그인해 주세요.',
			invalid: '세션이 유효하지 않아요. 다시 로그인해 주세요.',
			mismatch: '이 주소로 로그인을 확인하지 못했어요. 다시 로그인해 주세요.',
			notConfigured: '이 서버에는 로그인이 설정되어 있지 않아요.',
			wrongSite: '이 링크는 이 서버의 sub3 사이트로 연결되지 않아요.',
			confirmed: '결제를 확인했어요.',
			confirming: '결제를 받았어요. 확인을 기다리는 중…',
			stillConfirming:
				'아직 확인 중이에요. 1분 뒤에 새로고침해 주세요. 결제가 확인되면 여기에 표시돼요.',
			closed: '끝나기 전에 sub3 창이 닫혔어요.',
			cancelled: '취소했어요.',
			ignored: '이 페이지에서 요청하지 않은 로그인이나 결제 결과가 와서 무시했어요.',
			sub3: 'sub3에서 로그인이나 결제가 끝나기 전에 중단됐어요.',
			sub3By: 'sub3에서 보낸 원문',
			audience: (origin: string, audience: string) =>
				`이 주소(${origin})에서는 이 사이트에 로그인할 수 없어요. 로그인하려면 ${audience} 주소에서 이 페이지를 여세요.`
		}
	},
	embed: {
		metaTitle: 'Elume 보고서',
		open: 'Elume에서 열기',
		waiting: '요청을 기다리는 중이에요.',
		waitingHint:
			"요청은 URL 프래그먼트(`#r=…`)에 넣거나 `postMessage({ type: 'elume:inspect', request })` 메시지로 넘겨 주세요.",
		foot: '서명할 내용을 풀어서 설명하고, 실제로 어떤 일이 일어나는지 보여 줘요.'
	},
	docs: {
		metaTitle: '개발자 · Elume',
		description:
			'에이전트와 앱 개발자를 위한 Elume: HTTP API, x402 포인트 팩, 임베드 보고서, 딥 링크, 근거 모델.',
		eyebrow: '에이전트와 앱 개발자를 위한 안내',
		title: '개발자',
		lede: '코어 하나를 두 가지 방법으로 쓸 수 있어요. 하나는 브라우저에서 보는 무료 보고서(임베드나 딥 링크로도 열 수 있어요)이고, 다른 하나는 에이전트와 백엔드를 위한 HTTP API예요. 에이전트는 아래 내용 전체를 `/llms.txt`에서 한 번에 가져갈 수 있고, 기계가 읽을 수 있는 스키마는 `/api/v1/openapi.json`에 있어요.',
		shortcut: '분석하기 페이지에서 ⌘/Ctrl + Enter 키를 누르면 분석해요.',
		server: '이 서버',
		billing: '결제',
		billingMode: { live: '운영', sandbox: '샌드박스', off: '꺼짐', unconfigured: '설정 안 됨' },
		colon: ': ',
		sentenceGap: ' ',
		aiAvailable: 'AI 설명',
		available: '사용 가능',
		notConfigured: '설정 안 됨',
		prices: (n: number) => `가격: 요청 1건당 ${p.number(n)}포인트`,
		notAvailable: '여기서는 유료 API를 쓸 수 없어요: ',
		onPage: '이 페이지의 내용',
		toc: {
			evidence: '근거 모델',
			deepLink: '딥 링크',
			capture: '요청 가져오기(개발자)',
			embed: '보고서 임베드',
			api: 'HTTP API',
			x402: '에이전트로 결제하기(x402)',
			errors: '오류'
		},
		evidenceText:
			'보고서는 항목의 모음이에요. 사실(라벨과 값)과 발견(제목과 세부 내용)이 사실, 일어나는 일, 잠재적 위험, 추정, 확인되지 않은 것으로 나뉘어 있어요. 모든 항목에는 어떻게 알게 된 것인지를 나타내는 `basis`가 붙어요. 어느 필드도 안전 여부를 판단하지 않아요. 필드에서 그런 판단을 끌어내지 마세요.',
		evidencePoints: [
			'강한 것부터 약한 것 순서: Verified(확인함), Rpc(RPC 응답), Claim(주장), Simulated(시뮬레이션), Inference(추정), Inconclusive(확인되지 않음). 여러 근거에 기댄 항목은 그중 가장 약한 근거의 등급을 따라요.',
			'아직 실행 중인 부분은 pending 상태예요. pending이거나 건너뛰었거나 확인하지 않은 부분은 확인되지 않은 것이지, “없음”이 아니에요.',
			'모든 보고서에는 `gist`도 있어요. 요청이 무엇을 하고 무엇을 허용하는지 코어가 직접 정리한 짧은 목록이에요. 각 항목은 보고서의 한 항목을 다시 말한 것이고, 그 항목의 basis를 함께 가져요.',
			'그리고 `brief`도 있어요. 쉽게 읽는 설명을 데이터로 담은 것으로, 각 줄은 역할이 표시된 슬롯과 조건을 가진 id예요. 한 줄의 조건을 모두 표시하거나, 그 줄을 아예 표시하지 마세요. id별 슬롯과 조건: `/api/v1/brief-table.json`.',
			'AI 설명은 보고서를 다른 말로 옮긴 것이에요. 문장마다 근거 id(`evidence`의 `E1`, `E2`, …)를 인용하고, 인용한 근거 중 가장 약한 basis를 따르며, 아무것도 인용하지 않거나 판정을 내리는 문장은 빠져요.'
		],
		deepLinkText:
			'보고서로 바로 연결하는 링크예요: `/inspect#r=<base64url JSON>`, 내용은 `{ request, chain?, at?, appData? }`. 프래그먼트 자체는 서버로 전송되지 않아요. 방문자의 브라우저가 보고서를 만들고, 체인을 읽기 위해 호출 내용과 주소를 RPC 노드(기본값은 Elume 중계 서버)와 공개 레지스트리에 보내요. 경로 앞에 언어 접두사를 붙이면 그 언어로 열려요(`/zh-hans/inspect#r=…`는 중국어 간체). 보고서의 ‘링크 복사’로 만들 수 있어요.',
		deepLinkCode: '딥 링크 만들기',
		captureText:
			'내 컴퓨터에서 내 사이트를 테스트하는데 지갑이 요청을 복사하지 못하는 개발자를 위한 방법이에요. 그 페이지의 개발자 콘솔에서, 사이트의 버튼을 누르기 전에 아래 한 줄을 실행하세요. 그러면 사이트가 지갑에 보내는 요청이 하나씩 JSON으로 기록돼요. eth_sendTransaction, wallet_sendCalls, eth_signTypedData_v4, personal_sign 중 하나가 들어 있는 줄을 Elume에 붙여 넣으세요. 내가 관리하는 사이트에서만 이렇게 하고, 다른 사람이 보낸 코드는 절대 실행하지 마세요.',
		captureCode: '페이지가 지갑에 보내는 요청 기록하기',
		captureCaveats: [
			'여기 보이는 것은 사이트가 보낸 내용이에요. 지갑이 서명할 내용을 보여 주는 것은 아니에요. 지갑이 nonce와 gas를 바꿀 수 있어요.',
			'아무것도 기록되지 않으면 사이트가 다른 provider 객체(EIP-6963)를 쓰는 거예요.',
			'‘네트워크’(Network) 탭에는 지갑 요청이 보이지 않아요(페이지 안의 메시지로 오가요). 거기 보이는 eth_estimateGas나 eth_call은 사이트가 직접 낸 추정일 뿐이에요.'
		],
		embedText:
			'`/embed`는 사이트 화면 없이 보고서만 보여 주는 페이지로, 지갑이나 dapp의 iframe에 넣을 수 있어요. 보고서는 최종 사용자의 브라우저에서 만들어지고(체인은 RPC 노드를 통해 읽고, 기본값은 Elume 중계 서버예요) 무료예요. 요청은 프래그먼트(위와 같이 `/embed#r=…`)나 메시지로 넘겨요:',
		embedCode: '임베드하고 메시지 주고받기',
		embedTable: {
			message: '메시지',
			direction: '방향',
			body: '내용',
			toFrame: '프레임으로',
			fromFrame: '프레임에서',
			inspect: '`request`(객체 또는 원문 그대로의 텍스트), `chain?`, `at?`, `appData?`, `lang?`',
			ready: '수신 대기 중',
			report: '`report`: 모든 부분이 끝났을 때 코어의 결과를 일반 JSON으로',
			resize: 'CSS 픽셀 단위 `height`'
		},
		embedNote:
			'임베드한 창에서 온 메시지만 읽어요. 첫 메시지가 출처(origin)를 정하고, `elume:report`, `elume:resize` 메시지는 그 출처로만 보내요. 프래그먼트로만 넘긴 요청은 화면에 보이지만 보고서는 전송되지 않아요. 테마를 고정하려면 `?theme=light` 또는 `?theme=dark`, 언어를 정하려면 `?lang=zh` 파라미터를 붙이세요.',
		apiText:
			'JSON으로 주고받고, CORS가 열려 있고, 큰 정수는 10진수 문자열로 표현해요. 서버는 브라우저와 같은 코어를 실행하지만, `meta`에 밝히는 두 가지가 달라요. 서버에서 실행되고(`ranOn`), 컨트랙트 소스를 컴파일하지 않아요. 검증은 소스 출처의 검증을 따라요(`sources: "trusted-channel"`).',
		configNoteStrong: '서버 설정에 따라 달라요.',
		configNote:
			'유료 엔드포인트는 sub3 결제가 설정되어 있어야 해요(운영 또는 샌드박스). 설정되지 않았으면 `503 not_configured` 응답을 돌려줘요. 결제가 꺼져 있으면(로컬 개발 전용) 열려 있어요. 설명 기능에는 언어 모델 설정도 필요해요(`/api/v1/config`의 `ai`).',
		endpoints: {
			endpoint: '엔드포인트',
			auth: '인증',
			what: '하는 일',
			public: '공개',
			bearerOrX402: 'Bearer(x402 포인트 팩)',
			bearer: 'Bearer',
			config: '결제 모드, sub3 사이트와 상품, AI 사용 가능 여부, 가격.',
			inspect: '요청 하나의 보고서. `explain: true`를 넣으면 같은 가격에 설명도 함께.',
			explain: '보고서(브라우저나 inspect에서 받은 것)의 설명. 근거는 서버에서 다시 계산해요.',
			account: '플랜, 포인트, 구매 링크.',
			openapi: '스키마.'
		},
		inspectTitle: '분석(inspect)',
		inspectText:
			'선택 필드: `chain`(요청에 체인이 없을 때), `at`(`"latest"`, 블록 번호, 또는 트랜잭션 해시: 그 트랜잭션 직전 상태), `rpc`(https만), `appData`(CoW 주문의 문서, 정확한 바이트), `auditors`(ERC-8176 감사 기관 주소), `explain`, `locale`.',
		request: '요청',
		deadline:
			'실행이 기한에 걸려 중간에 끊겨도 200으로 응답하고, `meta.complete: false` 값과 함께 끝나지 않은 부분을 `meta.pending`에 담아요. 이 부분은 확인되지 않은 것이지, 없는 것이 아니에요.',
		explainTitle: '설명(explain)',
		signInTitle: '로그인',
		signInText:
			'신원은 sub3 세션 토큰(audience가 이 origin인 EdDSA JWT)으로 확인하고, `Authorization: Bearer` 헤더로 보내요. 사람은 sub3 호스팅 로그인(계정 페이지가 이 과정을 맡아요)에서 토큰을 받고, 지갑 개인 키만 있는 에이전트는 `/llms.txt`의 헤드리스 로그인 절차를 따르면 돼요.',
		x402Cost: (n: number) =>
			`비용: 요청 1건당 ${p.number(n)}포인트(inspect는 \`explain\`을 넣든 넣지 않든 같은 가격이고, explain도 같은 가격이에요). 플랜 포인트가 먼저 쓰이고, 그다음 포인트 팩이 쓰여요. 포인트 팩은 플랜에 포인트를 더하는 것이라 플랜이 활성일 때만 쓸 수 있어요. 실패하거나 아무 결과도 만들지 못한 실행에는 차감되지 않아요. 하루 안에 같은 요청을 다시 보내면 지난번에 저장된 결과(\`meta.stored\`)를 돌려주고 포인트는 차감되지 않아요. 다시 계산하려면 \`fresh: true\`를 보내세요. 이때 ${p.number(n)}포인트가 더 차감돼요.`,
		x402Steps: [
			'API를 호출해요. 포인트가 없으면 `402 payment_required` 응답이 와요. `reason: "no_points"` 값과 함께 `purchase` 링크(포인트 팩을 위한 sub3의 x402 리소스)와 호스팅된 `checkout`이 오거나, 활성 플랜이 없으면 `reason: "no_plan"` 값과 함께 사람이 쓸 플랜 구독 페이지(`subscribe`)가 와요.',
			'`pending` 값이 0보다 크면 결제가 아직 확인 중이에요. 기다렸다가 다시 시도하고, 다시 결제하지 마세요.',
			'그렇지 않으면 x402 클라이언트(scheme `exact`)로 `purchase[].url` 중 하나에 GET 요청을 보내요. sub3에서 정산하고 주문 정보로 응답해요.',
			'같은 요청을 다시 보내요(`Idempotency-Key` 헤더가 있으면 한 번만 청구돼요). Elume에서 sub3의 주문을 읽어 포인트를 정확히 한 번 추가해요.'
		],
		x402More: '정확한 절차, 헤더, 재시도 규칙은 `/llms.txt`에 있어요.',
		errorsShape: '`{ "error": "<사람이 읽는 메시지>", "code": "<프로그램용 코드>" }`',
		errorCols: { status: '상태', code: '코드', meaning: '의미' },
		errors: {
			invalid_request: '본문이 이 API가 읽을 수 있는 요청이 아니에요.',
			sign_in: '토큰이 없거나, 만료됐거나, 다른 origin용이에요.',
			payment_required:
				'쓸 포인트가 없어요. 남은 포인트가 없거나(`no_points`) 활성 플랜이 없어요(`no_plan`). 무엇을 사야 하는지 함께 알려 줘요.',
			too_large: '본문이 너무 커요.',
			conflict: '같은 요청이 이 계정에서 이미 실행 중이에요. 끝난 뒤 다시 시도하세요.',
			rate_limited:
				'짧은 시간에 이 계정이나 주소에서 요청이 너무 많았어요(inspect와 explain 모두 해당). `Retry-After`에 적힌 초만큼 기다리세요.',
			unfaithful: '근거 검토를 통과한 설명이 없어요. 포인트는 차감되지 않았어요.',
			not_configured:
				'여기에 설정되어 있지 않거나, sub3 또는 모델이 응답하지 않았어요. 알 수 없는 상태이지, “미결제”가 아니에요.'
		}
	},
	error: {
		notFoundTitle: '페이지를 찾을 수 없어요',
		notFound: '이 주소에는 페이지가 없어요.',
		noCase: '이 주소에는 사례가 없어요.',
		failedTitle: '이 페이지를 표시할 수 없어요',
		failed: '페이지를 표시하는 중에 문제가 생겼어요. 새로고침하면 될 수도 있어요.',
		status: (code: number) => `오류 ${code}`,
		metaTitle: (title: string) => `${title} · Elume`,
		inspect: '요청 분석하기',
		cases: '사례 둘러보기'
	}
} satisfies Messages;
