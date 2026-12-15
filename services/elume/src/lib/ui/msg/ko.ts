/**
 * 핵심 메시지 id마다의 한국어 문장(core round 24)이에요. 지갑을 쓰는 사람이 읽기 쉬운 말과 이 로케일의 용어집
 * 단어로 써요. 뜻은 핵심 영어 템플릿과 같아요: 무엇을 읽었는지, 무엇을 확인하지 않았는지, 누구의 말인지, 무엇이
 * 확인되지 않았는지를 더 세게도 더 약하게도 말하지 않아요. 슬롯도 같아요(`msg.spec.ts`가 대조해요). 인용 슬롯의
 * 따옴표는 렌더러가 붙이므로 템플릿에서 따로 붙이지 않아요.
 *
 * 슬롯 값은 바꾸지 않아요. 받침에 따라 모양이 바뀌는 조사(이/가, 을/를, 은/는, 와/과, (으)로, 이에요/예요)는 슬롯
 * 바로 뒤에 붙이지 않고, 한국어 명사(「{x} 주소가」「{x} 컨트랙트를」)나 라벨(「실패 사유: {x}」), 또는 바뀌지 않는
 * 조사(에, 에서, 의, 까지, 만, 도)를 써요. 중첩 문구(`Rpc*`, `Covers*`, `NetworkById`)는 명사구예요.
 */
import type { Templates } from './types.ts';
import { KO_CONTRACTS } from './cat/contracts.ko.ts';
import { KO_SIMULATION } from './cat/simulation.ko.ts';
import { KO_REPORT } from './cat/report.ko.ts';
import { KO_BASIS } from './cat/basis.ko.ts';
import { KO_TITLES } from './cat/titles.ko.ts';
import { KO_ROWS } from './cat/rows.ko.ts';
import { KO_SIGNATURE } from './cat/signature.ko.ts';
import { KO_FIELDS } from './cat/fields.ko.ts';

const NO_EFFECTS = '성공도 실패도 보여 줄 수 없어서 효과도 보여 주지 않아요.';

export const KO = {
	...KO_CONTRACTS,
	...KO_SIMULATION,
	...KO_REPORT,
	...KO_SIGNATURE,
	...KO_ROWS,
	...KO_BASIS,
	...KO_TITLES,
	...KO_FIELDS,
	// --- 요청 ---
	MethodNotStated: '명시되지 않음: 요청이 JSON-RPC 형식으로 감싸져 있지 않음',
	EnvelopeReadAsBatch:
		'없음: {fields} 필드가 있어 wallet_sendCalls의 인자(일괄 호출, EIP-5792)로 읽음',
	UnknownObjectFields:
		'이 객체에는 "method"가 없고, 트랜잭션({{"to", "data", "value", …}}), 일괄 호출(wallet_sendCalls: {{"calls", …}}), EIP-712 구조화 데이터({{"types", "primaryType", "domain", "message"}}), ERC-4337 유저 오퍼레이션({{"sender", "nonce", "callData", …}}), Safe에서 내보낸 형식의 Safe 트랜잭션 중 어느 것도 아니에요. 이 객체의 필드: {fields}.',
	ChosenChainDiffers:
		'선택한 체인(체인 ID {chosen})과 요청에 적힌 체인(체인 ID {request})이 달라요. 지갑이 이 요청을 보내게 될 체인 ID {request} 기준으로 읽고 시뮬레이션해요.',
	// --- 일괄 호출(EIP-5792) ---
	BatchNoCalls: '일괄 호출에 호출이 없어요: “calls”가 비어 있어요.',
	BatchCallsNotList: '“calls”는 호출 목록이어야 해요.',
	BatchCallNotObject: '호출 {call}번이 “to”, “data”, “value”를 가진 객체가 아니에요.',
	BatchCallEmpty: '호출 {call}번에는 받는 주소(“to”)도 데이터(“data”)도 없어요. 보낼 것이 없어요.',
	BatchAtomicNotBool: '“atomicRequired”는 true 또는 false여야 해요.',
	BatchChainsDiffer:
		'호출마다 체인이 달라요(체인 ID {first}, 체인 ID {second}). 요청 하나는 한 체인으로만 보내요.',
	BatchUnknownField:
		'일괄 호출(wallet_sendCalls)처럼 “calls”가 있지만, 일괄 호출에는 없는 “{field}” 필드도 있어요.',
	BatchPreparedCalls:
		'“calls”와 “key”가 있어요. ERC-7836의 wallet_prepareCalls 형식으로, 나중에 서명할 호출을 준비하는 요청이에요. Elume에서는 아직 이 형식을 읽지 않아요.',
	BatchAtomic:
		'지갑은 호출 {n}건을 한 번에 실행해야 해요. 전부 반영되거나 하나도 반영되지 않고, 그 사이에 다른 트랜잭션이 끼어들 수 없어요.',
	BatchNotAtomic:
		'지갑이 호출 {n}건을 하나씩 따로 보낼 수 있어요. 중간에 하나가 실패해도 그 앞의 호출은 이미 반영됐을 수 있어요.',
	BatchAtomicityNotStated: '요청에는 호출을 한 번에 실행해야 하는지가 나와 있지 않아요.',
	BatchExecutionUndetermined:
		'지갑이 일괄 호출을 어떻게 실행할지(계정 자체 코드를 거치는 트랜잭션 하나로 할지, 트랜잭션 여러 건으로 할지)는 이 요청이 아니라 지갑과 계정이 정해요.',
	BatchVersionUnknown:
		'{version}: Elume에서 아는 버전(1.0, 2.0.0)이 아니에요. 필드는 2.0.0 기준으로 읽어요.',
	CapabilityPaymaster:
		'수수료를 다른 곳에서 대신 낼 수 있어요. 이 요청은 지갑에 {host}의 페이마스터를 써 달라고 해요(ERC-7677). 누가 어떤 조건으로 내는지는 지갑과 그 서비스가 정하며, 여기서는 시뮬레이션하지 않아요.',
	CapabilityPaymasterNoHost:
		'수수료를 다른 곳에서 대신 낼 수 있어요. 이 요청은 지갑에 페이마스터를 써 달라고 해요(ERC-7677). 누가 어떤 조건으로 내는지는 지갑과 그 서비스가 정하며, 여기서는 시뮬레이션하지 않아요.',
	CapabilityOptional:
		'요청에 선택 사항으로 표시된 지갑 기능이 있어요: {name}. 이 기능이 없는 지갑은 이를 무시할 수 있어요.',
	CapabilityRequired:
		'요청이 필수로 요구하는 지갑 기능이 있어요: {name}. 이 기능을 지원하지 않는 지갑은 요청 전체를 거부해야 해요(EIP-5792). 이 기능이 무엇을 하는지는 분석 범위 밖이에요.',
	BatchRunInOrder: '호출은 순서대로 시뮬레이션해요. 각 호출은 앞선 호출이 바꾼 상태를 이어받아요.',
	BatchRunAccountNoCode:
		'호출을 계정이 순서대로 보내는 트랜잭션 {n}건으로 실행해요. 각 호출에서 보내는 쪽(msg.sender)은 이 계정이에요. 이 호출들을 한 번에 실행하려면 지갑이 먼저 이 계정에 코드를 위임해야 해요(EIP-7702). 그 위임은 이 요청에 없고, 시뮬레이션하지도 않아요.',
	BatchRunAccountDelegated:
		'이 계정은 {delegate}에 위임된 코드를 실행해요. 여기서는 계정이 호출을 직접 보낸 것으로 실행해요. 지갑이 실제로 거쳐 갈 그 코드는 실행하지 않았고, 그 코드는 여기 보이지 않는 확인이나 효과를 더할 수 있어요.',
	BatchRunAccountContract:
		'이 계정은 컨트랙트(스마트 계정)예요. 여기서는 계정이 각 호출을 직접 보낸 것처럼 실행해요. 실제로는 계정 자체 코드가 호출을 실행하며, 여기 보이지 않는 확인, 수수료, 효과를 더할 수 있어요.',
	BatchRunAccountNotRead:
		'각 호출을 계정이 직접 보낸 것으로 순서대로 실행해요(msg.sender와 tx.origin은 이 계정). 이 계정이 일반 계정인지, 위임된 계정인지, 컨트랙트인지는 읽지 않았어요. 스마트 계정이나 EIP-7702를 쓰는 지갑은 일괄 호출을 코드를 거쳐 실행하며, 그 코드는 여기 보이지 않는 확인이나 효과를 더할 수 있어요.',
	BatchCapabilitiesNotRun: '요청이 요구한 지갑 기능({names})은 실행하지 않아요.',
	RunStoppedInBuiltin: `{address} 내부에서 실행이 멈췄어요. 이 네트워크에서 이 주소의 코드는 내장 기능을 가리키는 자리 표시용 코드이고, Elume에서는 그 기능을 실행하지 않아요. ${NO_EFFECTS}`,
	RunStoppedInNamedBuiltin: `{address} 내부에서 실행이 멈췄어요. 이 네트워크에서 이 주소는 {builtin}에 해당하며, Elume에서 실행하지 않는 내장 기능이에요. ${NO_EFFECTS}`,
	RunStoppedAtReservedAddress: `실행 중에 {address} 주소를 호출했어요. 이 주소에는 코드가 없고 이더리움 프리컴파일도 아니지만, 이 네트워크에서는 내장 기능일 수 있어요. Elume에서는 내장 기능을 실행하지 않아요. ${NO_EFFECTS}`,
	RunUsedAbsentOpcode: `실행 중에 이 네트워크에 없는 옵코드를 실행했어요: {opcode}. Elume에서는 이더리움 방식대로 실행했어요. ${NO_EFFECTS}`,
	RunReadUnknownValue: `실행 중에 {opcode} 옵코드로 값을 읽었는데, 이 네트워크에서 그 값이 무엇인지 Elume에서는 알지 못해요. ${NO_EFFECTS}`,
	RunOutcomeInconclusive: '확인되지 않음: 성공도 실패도 아님',
	RunOutcomeNotRun: '실행 안 함: 앞선 호출이 성공하지 않음',
	RunOutcomeSucceeds: '성공',
	RunUsedOpcodeNotModelled: `실행 중에 금액을 담아 {opcode} 옵코드를 실행했어요. 이 네트워크는 이를 자체 방식으로 확인하고 기록하며, Elume에서는 그 방식을 반영하지 않아요. ${NO_EFFECTS}`,
	RunReadL1BlockHash: `실행 중에 BLOCKHASH를 읽었어요. 이 네트워크에서 BLOCKHASH는 ArbOS가 보관하는 이더리움 블록 해시로 응답하는데, Elume에서는 이를 반영하지 않아요. ${NO_EFFECTS}`,
	RunUsedMissingNativeCoin: `실행 중에 네이티브 코인을 옮기거나 읽었지만, 이 네트워크에는 네이티브 코인이 없어요. 금액 전송은 거부되고 모든 잔액은 0으로 읽혀요. ${NO_EFFECTS}`,
	RunPrecompileInputTooLarge: `실행 중에 프리컴파일 {address}에 입력 {length}바이트를 넘겼어요. 이 네트워크에서 이 프리컴파일이 받는 최대 크기({max}바이트)보다 커서, Elume의 실행에서는 성공해도 체인에서는 실패할 수 있어요. ${NO_EFFECTS}`,
	RunValueRefused: `실행 중에 {address} 주소로 네이티브 USDC를 보내거나 그 주소에서 네이티브 USDC를 옮겨 오는데, 이 네트워크는 이를 거부해요(제로 주소이거나 차단 목록에 있는 계정). ${NO_EFFECTS}`,
	RunBelowReserve: `MON을 쓴 뒤 {address} 주소에 남는 잔액이 10 MON 미만이 돼요. Monad의 최소 보유 잔액 규칙에 따라 되돌려질 수 있어요. ${NO_EFFECTS}`,
	RunGasAboveUnconfirmedCap: `요청이 지정한 가스({gas})가 Elume에서 이 네트워크의 트랜잭션당 한도로 보는 값({cap})보다 많아요. 이 한도는 네트워크 자체 자료와 대조하지 않은 값이라, 네트워크가 이 트랜잭션을 거부할지는 알 수 없어요. ${NO_EFFECTS}`,
	NetworkRules:
		'이 블록 기준 {network}의 자체 규칙(Elume 규칙 표 기준): {fork}, 이더리움 {spec} 규칙 기반. 여기서 반영하지 않은 것: {gaps}.',
	NetworkRulesComplete:
		'이 블록 기준 {network}의 자체 규칙(Elume 규칙 표 기준): {fork}, 이더리움 {spec} 규칙 기반. 표에 다르다고 적힌 항목은 모두 반영했어요.',
	NetworkRulesReplayed:
		'이 블록 기준 {network}의 자체 규칙(Elume 규칙 표 기준): {fork}, 이더리움 {spec} 규칙 기반. 이 네트워크의 트랜잭션 {n}건을 표본으로 뽑아 네트워크 자체 트레이스와 대조해 다시 실행했고(2026년 11월), 수수료를 빼면 모두 체인과 같은 성공 여부, 실행 가스, 로그, 상태 변경이 나왔어요. 여기서 반영하지 않은 것: {gaps}.',
	NetworkRulesBuiltinsReplayed:
		'이 블록 기준 {network}의 자체 규칙(Elume 규칙 표 기준): {fork}, 이더리움 {spec} 규칙 기반이며, 네트워크의 네이티브 코인 내장 기능도 여기서 실행해요. 이 네트워크의 트랜잭션 {n}건(2026년 11월에 표본으로 뽑은 블록 전체)을 체인의 영수증(receipt)과 대조해 다시 실행했고, 수수료를 빼면 모두 체인과 같은 성공 여부, 가스 사용량, 로그가 나왔으며 블록 끝의 모든 계정 네이티브 잔액도 일치했어요. 여기서 반영하지 않은 것: {gaps}.',
	NetworkRulesBuiltinsUnreplayed:
		'이 블록 기준 {network}의 자체 규칙(Elume 규칙 표 기준): {fork}, 이더리움 {spec} 규칙 기반이며, 네트워크의 네이티브 코인 내장 기능도 여기서 실행해요. 다만 이 내장 기능 코드는 이 네트워크가 아니라 테스트넷의 영수증(receipt)과만 대조해 다시 실행했어요. 여기서 반영하지 않은 것: {gaps}.',
	NetworkRulesUnknown:
		'이더리움의 현재 규칙({fork}, {spec} 기반): Elume에서는 체인 ID {chain}의 규칙을 알지 못해요. 그래서 규칙이 다른 부분(가스 비용, 수수료, 내장 기능, 블록 값을 읽는 방식)에서는 여기 보이는 결과가 그 네트워크의 실제 결과와 다를 수 있어요.',
	NetworkRulesUnknownAtBlock:
		'이더리움의 현재 규칙({fork}, {spec} 기반): Elume 규칙 표에는 {network}의 규칙이 더 나중 블록부터만 있어요. 그래서 규칙이 다른 부분에서는 여기 보이는 결과가 그 네트워크에서 실제로 일어난 결과와 다를 수 있어요.',
	RulesUnconfirmed:
		'{network}의 자체 자료와 대조하지 않았기 때문에, 다음 항목에서는 실행 결과가 체인과 다를 수 있어요: {items}.',
	// --- 다른 문장에 들어가는 조각 ---
	InCode: '{ident}',
	// --- ERC-7730 표시 ---
	DescriptorInRegistry: '공식 레지스트리의 {path}',
	DescriptorInRegistryViaImplementation:
		'공식 레지스트리의 {path}, 프록시의 구현 컨트랙트에 연결됨(컨트랙트 확인 참고)',
	DescriptorNoneFoundNoReason: '찾지 못함',
	DescriptorNoneForAddress:
		'찾지 못함: 체인 ID {chain}, 주소 {address}에 대한 표시 정의 파일이 없음',
	DescriptorNoneUnsupportedDomain:
		'조회하지 않음: 표시 정의 파일은 도메인에 chainId와 verifyingContract가 모두 있는 EIP-712 메시지일 때만 조회함',
	RenderedWithErc20Template:
		'레지스트리에 이 컨트랙트의 표시 정의 파일은 없지만, 함수 셀렉터가 ERC-20 함수의 것이라 인자를 ERC-20 호출로 보여 줘요. 셀렉터는 4바이트뿐이라, 이 컨트랙트가 표준 토큰처럼 동작하는지는 확인되지 않았어요.',
	TemplateSaysWithFields:
		'“{intent}”(아래 필드 포함): 셀렉터가 가리키는 ERC-20 함수로 디코딩한 인자예요. 호출이 실제로 무엇을 하는지는 컨트랙트 코드가 정해요.',
	TemplateSays:
		'“{intent}”: 셀렉터가 가리키는 ERC-20 함수로 디코딩한 인자예요. 호출이 실제로 무엇을 하는지는 컨트랙트 코드가 정해요.',
	DescriptorSaysWithFieldsAttested:
		'“{intent}”(아래 필드 포함). 표시 정의 파일 작성자의 설명을 요청의 인자에 대응시킨 것으로, 컨트랙트 코드에서 나온 것이 아니에요. 다만 내가 신뢰하는 감사 기관이 이 표시 정의 파일을 증명했어요.',
	DescriptorSaysAttested:
		'“{intent}”. 표시 정의 파일 작성자의 설명을 요청의 인자에 대응시킨 것으로, 컨트랙트 코드에서 나온 것이 아니에요. 다만 내가 신뢰하는 감사 기관이 이 표시 정의 파일을 증명했어요.',
	DescriptorSaysWithFields:
		'“{intent}”(아래 필드 포함). 표시 정의 파일 작성자의 설명을 요청의 인자에 대응시킨 것으로, 컨트랙트 코드에서 나온 것이 아니에요. 내가 신뢰하는 감사 기관 중 이 파일을 증명한 곳은 없어요.',
	DescriptorSays:
		'“{intent}”. 표시 정의 파일 작성자의 설명을 요청의 인자에 대응시킨 것으로, 컨트랙트 코드에서 나온 것이 아니에요. 내가 신뢰하는 감사 기관 중 이 파일을 증명한 곳은 없어요.',
	NamesShownForAddresses:
		'토큰 이름과 심볼은 토큰 자체 컨트랙트에서, ENS 이름은 역방향 레코드를 정방향으로 다시 확인해 가져와요. 컨트랙트는 자신을 어떤 이름으로든 부를 수 있어요. 그래서 이름마다 옆에 주소를 함께 보여 줘요.',
	DescriptorAttested:
		'감사 기관 {auditor} 주소가 이 표시 정의 파일을 증명했어요(UID {uid}). 서명이 그 감사 기관의 주소로 복원되고, 여기 표시한 표시 정의 파일의 해시를 포함하며, EAS에서 철회되지 않았어요.',
	NoTrustedAuditors:
		'설정에 감사 기관이 없어서, 이 표시 정의 파일을 증명한 곳이 있는지 확인하지 않았어요. 표시된 내용은 미리 보기예요. 감사 기관의 주소를 추가하면 그 증명을 확인할 수 있어요.',
	DescriptorKeyDiffers:
		'형식 키는 {key}, 검증된 ABI의 함수는 {abi}: 셀렉터는 같지만 타입이 달라서, 이 표시 정의 파일은 이 바이트를 실제와 다른 것으로 보여 줘요.',
	RenderingMisreads:
		'{path}: 표시 정의 파일 엔진이 읽은 값은 {shown}, 엄격한 디코딩으로 읽은 값은 {strict}.',
	UnshownArgumentsInMessage:
		'메시지에 있는 인자 {n}개를 표시 정의 파일에서 보여 주지도, 숨김으로 표시하지도 않았어요: {paths}.',
	UnshownArgumentsInCall:
		'호출에 있는 인자 {n}개를 표시 정의 파일에서 보여 주지도, 숨김으로 표시하지도 않았어요: {paths}. 컨트랙트 확인의 디코딩된 인자에는 모두 나와 있어요.',
	CoverageButTrailing:
		'{whole}의 모든 인자를 표시 정의 파일에서 보여 주거나 숨김으로 표시했지만, 그 뒤의 {bytes}바이트는 어떤 표시에도 나오지 않음',
	TrailingBytesNoRendering:
		'표시에서 읽는 모든 인자 뒤에 호출 데이터 {bytes}바이트가 더 있어요. 이 주소의 코드는 이 바이트를 읽을 수 있지만, 여기서는 무엇이 들어 있는지 보여 주지 않아요.',
	CoverageComplete: '{whole}의 모든 인자를 표시 정의 파일에서 보여 주거나 숨김으로 표시함',
	HiddenOnPurpose:
		'{paths}: 표시 정의 파일 작성자가 보여 줄 필요가 없다고 보고 항상 숨기도록 표시함',
	// --- 카드: 코드, 소스 코드, 이름, 프로필 ---
	CardHasCode: '{address}: 코드 있음',
	CardNoCode: '{address}: 코드 없음',
	HasCode: '코드 있음',
	NoCode: '코드 없음',
	SourcesReproduced: '여기서 소스 코드를 재현함',
	ChannelServesSources: '{channel}에서 검증된 소스 코드를 제공함',
	NoVerifiedSources: '검증된 소스 코드를 찾지 못함',
	SourcesNotCheckedNoCode: '소스 코드 확인 안 함: 주소에 코드가 없음',
	SourcesNotCheckedUnreadable: '소스 코드 확인 안 함: 코드를 읽지 못함',
	SourcesNotCheckedDelegated:
		'소스 코드 확인 안 함: {delegate} 주소에 위임된 계정(코드가 위임 지정자 0xef0100…)이라서 위임 대상의 소스 코드는 그 주소의 카드에 있음',
	Name: '{name}',
	ProfileNotAskedNoExplorer: '조회하지 않음: Elume에서 이 체인의 블록 탐색기를 알지 못함',
	ProfileAskedNoAnswerYet: '조회함({url}), 아직 응답 없음',
	ProfileAnswered: '응답함({url})',
	ProfileAskedNoUsableAnswer: '조회함({url}), 쓸 수 있는 응답 없음',
	ProfileAskedHttp: '조회함({url}), 쓸 수 있는 응답 없음: HTTP {status}',
	// --- 목록 ---
	OnBlockList: '이 주소는 {publisher}에서 펴낸 차단 목록 {title}에 있음(목록 항목: {entry})',
	TokenListNamesTokenWithDecimals:
		'{publisher}의 목록 {title}에서 이 주소를 토큰으로 표기함: {token}(소수점 {decimals}자리)',
	TokenListNamesTokenWithDecimalsS:
		'{publisher}의 목록 {title}에서 이 주소를 토큰으로 표기함: {token}(소수점 {decimals}자리)',
	TokenListNamesToken: '{publisher}의 목록 {title}에서 이 주소를 토큰으로 표기함: {token}',
	TokenListNamesTokenS: '{publisher}의 목록 {title}에서 이 주소를 토큰으로 표기함: {token}',
	AllowListNames: '{publisher}의 목록 {title}에서 이 주소를 다음과 같이 표기함: {entry}',
	AllowListNamesS: '{publisher}의 목록 {title}에서 이 주소를 다음과 같이 표기함: {entry}',
	OnNoList: '어느 목록에도 없음',
	ListNotLoaded: '확인하지 않음: {title} 목록을 불러오지 못함({why})',
	ListNotFetchedYet: '아직 가져오지 않음',
	ListNotFetchedForChain: '체인 ID {chain}용으로는 가져오지 않음',
	ListTooManyEntries: '항목 {n}개 초과',
	ListFileHttp: '{file}: HTTP {status}',
	ListFileTooLarge: '{file}: 크기 한도 초과',
	ListFileNotJson: '{file}: JSON 아님',
	ListFileFailed: '{file}: {reason}',
	// --- 다이제스트 ---
	DigestOf: '{digest}({covers})',
	CoversCalldataTo: '{to} 주소로 보내는 호출 데이터, {bytes}바이트',
	CoversCalldataCreation: '컨트랙트를 생성하는 호출 데이터, {bytes}바이트',
	CoversCallTo: '호출 {n}번({to} 주소로), {bytes}바이트',
	CoversCallCreation: '호출 {n}번(컨트랙트 생성), {bytes}바이트',
	CoversTypedData: '구조화 데이터',
	CoversMessage: '메시지, {bytes}바이트',
	// --- 시각 ---
	TimeAt: '{time}({unix})',
	TimeLargestDate: '{time}({unix}, uint{bits} 최댓값: 만료 없음이 아니라 실제 날짜)',
	TimeNeverLargest: '만료 없음(uint{bits} 최댓값)',
	TimeNeverInPractice: '{time}({unix}): 사실상 만료 없음',
	TimeBeyond9999: '{n}(9999년 이후): 사실상 만료 없음',
	// --- 셀렉터로 본 호출이 주는 권한 ---
	RawUnitsUnlimitedInEffect: '최소 단위 {n}, 사실상 무제한(최소 단위 2^128 이상)',
	RawUnits: '최소 단위 {n}',
	ExpiresEndOfBlock: '승인이 설정된 블록이 끝날 때(expiration 0)',
	Permit2At: 'Permit2({address})',
	NotPermit2At: '{address}(Permit2의 함수가 있지만 Permit2의 정식 주소가 아님)',
	DelegateScopeComet:
		'Compound III(Comet; allow는 CometExt 확장에 있음)에서 대리인은 계정의 기본 자산과 담보를 인출하고 옮길 수 있으며, 계정의 담보로 대출할 수 있어요(Comet의 hasPermission).',
	DelegateScopeMorpho:
		'Morpho Blue에서 권한을 받은 주소는 계정을 대신해 인출, 대출, 담보 인출을 할 수 있어요(Morpho의 _isSenderAuthorized).',
	DelegateScopeAave:
		'Aave V3에서 위임받은 쪽은 서명된 금액까지 위임한 쪽의 신용으로 대출할 수 있어요(신용 위임). 부채는 위임한 쪽이 져요.',
	DelegateScopeUnknown:
		'대리인이 그곳에서 무엇을 할 수 있는지(대출, 환매, 포지션 이동)는 그 코드에 달려 있어요.',
	SetsAllowance:
		'보내는 계정이 가진 {contract} 토큰에 대해 {spender} 주소의 승인 한도를 설정해요: {amount}. 이후 이 주소는 한도를 다 쓰거나 철회되기 전까지 언제든 그 토큰을 옮길 수 있어요.',
	RaisesAllowance:
		'보내는 계정이 가진 {contract} 토큰에 대해 {spender} 주소의 승인 한도를 {amount}만큼 늘려요. 이후 이 주소는 한도를 다 쓰거나 철회되기 전까지 언제든 그 토큰을 옮길 수 있어요.',
	ApprovesCollection:
		'보내는 계정이 {contract} 컨트랙트에 가진 모든 토큰을 {operator} 주소가 옮길 수 있게 해요. 철회하기 전까지 유효하고, 지금 가진 토큰도 나중에 생길 토큰도 포함돼요.',
	MakesOwner:
		'{owner} 주소를 {contract} 컨트랙트의 소유자로 만들어요. 소유자가 그곳에서 무엇을 할 수 있는지(업그레이드, 설정값 변경, 보유 자산 이동)는 그 코드에 달려 있어요.',
	PointsAtNewCode:
		'{contract} 컨트랙트가 새 코드를 가리키게 해요: {code}. 그때부터는 그 코드가 {contract} 컨트랙트의 동작을 정해요.',
	MakesAdmin:
		'{admin} 주소를 {contract} 컨트랙트의 관리자로 만들어요. 관리자는 이 컨트랙트를 업그레이드할 수 있어요.',
	CreditDelegation:
		'{delegatee} 주소가 보내는 계정의 신용으로 이 부채 토큰의 기초 자산을 최대 {amount}까지 대출할 수 있게 해요(Aave V3 신용 위임, {contract} 컨트랙트의 approveDelegation, Aave의 DebtTokenBase 정의 기준). 부채는 보내는 계정이 지고, 대출한 자산은 위임받은 주소로 가요.',
	SubmitsDelegateSignature:
		'{owner} 주소의 서명을 제출해요({function}). 이 서명으로 {who} 주소가 {contract} 컨트랙트에서 그 계정을 대신해 행동할 수 있게 돼요: {scope}',
	GrantsDelegate:
		'{who} 주소가 {contract} 컨트랙트에서 보내는 계정을 대신해 행동할 수 있게 해요({function}): {scope}',
	GrantsRole:
		'{contract} 컨트랙트에서 {who} 주소에 역할을 부여해요: {role}. 그 역할로 무엇을 할 수 있는지는 그 코드에 달려 있어요.',
	SendsRawUnits: '{contract} 컨트랙트의 토큰을 최소 단위 {n}만큼 {recipient} 주소로 보내요.',
	SetsAllowanceByPermit:
		'{owner} 주소가 서명한 Permit 서명으로({usable}) {senders|true:보내는 계정|false:보내는 계정이 아닌 {owner} 주소}의 {contract} 토큰에 대해 {spender} 주소의 승인 한도를 설정해요: {amount}. 이후 이 주소는 한도를 다 쓰거나 철회되기 전까지 언제든 그 토큰을 옮길 수 있어요.',
	SetsAllowanceByDaiPermit:
		'{owner} 주소가 서명한 Permit 서명으로({usable}; DAI의 allowed 방식 Permit, 무제한) {senders|true:보내는 계정|false:보내는 계정이 아닌 {owner} 주소}의 {contract} 토큰에 대해 {spender} 주소의 승인 한도를 설정해요: {amount}. 이후 이 주소는 한도를 다 쓰거나 철회되기 전까지 언제든 그 토큰을 옮길 수 있어요.',
	UsableAnyTimeDai: '언제든 사용 가능: DAI의 expiry 0은 만료되지 않음',
	UsableUntil: '사용 기한: {time}',
	SelfPermit:
		'보내는 계정이 서명한 Permit 서명(selfPermit)을 {contract} 컨트랙트가 {token} 토큰 컨트랙트에 제출하게 해요. 그러면 보내는 계정의 그 토큰에 대해 {contract} 컨트랙트가 가진 승인 한도가 다음 값이 돼요: {amount}. 한도를 다 쓰거나 철회되기 전까지 유효해요.',
	SelfPermitIfNecessary:
		'보내는 계정이 서명한 Permit 서명(selfPermit)을 {contract} 컨트랙트가 {token} 토큰 컨트랙트에 제출하게 해요. 그러면 보내는 계정의 그 토큰에 대해 {contract} 컨트랙트가 가진 승인 한도가 다음 값이 돼요: {amount}. 한도를 다 쓰거나 철회되기 전까지 유효해요(IfNecessary: 현재 승인 한도가 그 값보다 낮을 때만 제출하고, 그렇지 않으면 아무것도 제출하지 않으며 승인 한도도 그대로예요).',
	Permit2Approves:
		'{spender} 주소가 {permit2} 컨트랙트를 거쳐 보내는 계정의 {token} 토큰을 최대 {amount}까지 옮길 수 있게 해요. 기한: {until}. Permit2는 보내는 계정이 Permit2를 승인해 둔 토큰만 옮길 수 있어요.',
	Permit2SubmitsPermit:
		'{owner} 주소가 서명한 Permit 서명(사용 기한: {deadline})을 {permit2} 컨트랙트에 제출해요. 그러면 {spender} 주소가 {senders|true:보내는 계정|false:보내는 계정이 아닌 {owner} 주소}의 토큰을 다음과 같이 옮길 수 있어요: {allowances}. Permit2는 소유자가 Permit2를 승인해 둔 토큰만 옮길 수 있어요.',
	UpToAtUntil: '{token} 토큰 최대 {amount}(기한: {until})',
	Permit2MovesUnderAllowances:
		'호출한 주소가 Permit2에서 받은 승인 한도 안에서 {permit2} 컨트랙트가 다음을 옮기게 해요: {moves}.',
	Permit2MovesBySignature: '{permit2} 컨트랙트가 소유자의 서명으로 다음을 옮기게 해요: {moves}.',
	MovesFromSender: '{token} 토큰 {amount}, 보내는 계정에서 {to} 주소로',
	MovesFrom: '{token} 토큰 {amount}, {from} 주소에서 {to} 주소로',
	MovesAt: '{contract} 컨트랙트에서 {from} 주소의 자산을 {to} 주소로 옮겨요: {what}.',
	AmountOfTokenId: '토큰 ID {id} {n}개',
	TokenId: '토큰 ID {id}',
	RawUnitsOrTokenId: '최소 단위 {id}(또는 토큰 ID {id})',
	BySelector:
		'{what} 4바이트 셀렉터로 식별한 함수: {signature}. 다른 함수가 같은 셀렉터를 가질 수 있고, 실제 동작은 그 컨트랙트의 코드가 정해요.',
	InCallsBySelector:
		'{path}에서: {what} 4바이트 셀렉터로 식별한 함수: {signature}. 다른 함수가 같은 셀렉터를 가질 수 있고, 실제 동작은 그 컨트랙트의 코드가 정해요.',
	InnerCall: '내부 호출 {n}번({signature})',
	// --- 요청의 형태 ---
	AddressIfIncluded: '{address}(트랜잭션이 블록에 포함되면)',
	CreateAddressNoSender: '알 수 없음: 요청에 보내는 계정이 없음',
	CreateAddressNoNonce: '알 수 없음: 논스에 따라 달라지는데, 요청에서는 논스를 지갑에 맡김',
	PlainTransferByShape:
		'호출 데이터가 없어서 호출되는 함수가 없어요. 받는 주소가 컨트랙트라면 receive나 fallback 코드는 그래도 실행돼요. 이 부분은 확인하지 않았어요.',
	CallsFunctionOn:
		'{to} 주소에서 함수를 호출해요: {selector}. 아래 컨트랙트 확인에서 가능한 범위까지 함수를 식별하고 인자를 디코딩해요. 표시 정의 파일이 있으면 ERC-7730 섹션에서 그 파일이 인자를 어떻게 설명하는지 보여 줘요.',
	CallsFunctionOnRecipient:
		'받는 주소에서 함수를 호출해요: {selector}. 아래 컨트랙트 확인에서 가능한 범위까지 함수를 식별하고 인자를 디코딩해요. 표시 정의 파일이 있으면 ERC-7730 섹션에서 그 파일이 인자를 어떻게 설명하는지 보여 줘요.',
	CallWithoutSelector:
		'호출 데이터가 4바이트보다 짧아서 어떤 함수도 가리키지 않아요. 받는 주소의 fallback 코드가 이 데이터를 받게 돼요.',
	DeploymentInitCode:
		'받는 주소가 없어서, 호출 데이터를 새 컨트랙트의 init code로 써요. 그 컨트랙트가 무엇을 하는지는 살펴보지 않았어요.',
	// --- 요약 ---
	NotReducedToItems: '요약 항목으로 줄이지 않았어요. 알려진 내용은 아래 전체 보고서에 있어요.',
	ItemsFromRequestData:
		'요청의 효과가 시뮬레이션에 나타나지 않아서, 여기 항목은 실행해서 보인 것이 아니라 요청 데이터에 적힌 내용이에요.',
	BackNotSplitPerItem:
		'이 주문은 항목 {given}개를 함께 내주고, 그 대가로 주문자는 항목 하나를 받아요. 돌려받는 것은 내주는 항목별로 나뉘지 않아서, 여기 각 항목이 아니라 위의 주문에 표시했어요.',
	// --- 서명 ---
	TokenHonoursPermitUnchecked:
		'검증 주소의 컨트랙트가 EIP-2612를 명세대로 구현하는지는 확인하지 않았어요. 그 코드가 정해요.',
	// --- 실행에서 쓰는 승인 한도 ---
	OnlyLosesAssets:
		'관찰된 상태에서는 {account}에서 자산이 빠져나가기만 해요(가스 제외). 결제나 선물도 이렇게 보이고, 서명자가 의도하지 않은 곳으로 자산을 보내는 요청도 이렇게 보여요. 자산이 어디로 가는지 확인해 보세요.',
	AllowanceLeftNotDetermined:
		'이번 실행에서 {owner} 주소가 {spender} 주소에 {token} 토큰에 대한 승인을 주었고, 그 뒤 {spender} 주소가 그 토큰을 옮겼어요. 호출 후 토큰의 allowance()가 응답하지 않아서, 남은 승인 한도는 확인할 수 없어요.',
	// --- 컨트랙트 확인 ---
	SelectorNotInAbi:
		'위 ABI에 없는 셀렉터예요: {selector}. 이 호출은 이 확인에서 식별하지 못한 코드(커스텀 프록시나 fallback 함수)로 갈 수 있어요.',
	NotAContract:
		'읽은 블록 기준으로 RPC가 이 주소에서 코드를 돌려주지 않았어요. 지금은 여기서 실행되는 함수가 없고, 호출 데이터는 데이터일 뿐이에요. 나중에 이 주소에 코드가 배포될 수는 있어요. 그 밖에는 조회하지 않았어요.',
	// --- 시뮬레이션이 반영하지 않는 것 ---
	SafeExecViaExecTransaction:
		'서명자가 Safe의 execTransaction을 호출하는 방식으로 실행했어요. 그래서 체인에서처럼 Safe 자체 코드가 호출을 보내요(msg.sender는 Safe이고, DELEGATECALL은 대상의 코드를 Safe 자신의 컨텍스트에서 실행해요). 여기서는 서명자가 실행자 역할을 대신해요. tx.origin과 execTransaction의 호출자가 서명자이고, 실행자를 제한하는 가드가 있다면 다른 실행자에게는 다른 결과를 낼 수 있어요. ETH는 함께 보내지 않아요. ETH를 함께 보내는 실행자가 있다면 그만큼 Safe가 호출에 쓸 수 있는 자산이 늘어나요.',
	ApprovalsAsApprovedHashes:
		'소유자 동의는 Safe의 approved-hash 서명(v = 1)으로 대신 넣었어요. 실제 트랜잭션에는 소유자의 실제 서명이 들어가요. Safe의 확인은 둘을 똑같이 다루지만, 서명 바이트를 검사하는 가드에는 여기서 다른 바이트가 보여요.',
	SafeExecDirect:
		'Safe가 대상을 직접 호출하는 방식으로 실행했어요. msg.sender는 체인에서처럼 Safe이고, tx.origin은 실행하는 쪽이 아니라 Safe예요. 실행하지 않은 것: 소유자 서명과 필요 서명 수, 논스 확인, 호출 전후 가드의 확인, 가스 환급(gasPrice). Safe 코드 자체도 실행하지 않았고, Safe 1.3.0과 1.4.1이 호출하는 방식(공개된 소스 코드 기준)대로 호출했어요.',
	NewContractNotExamined:
		'코드는 크기만 보여 줘요. 무엇을 하는지, 공개된 소스 코드와 일치하는지는 여기서 확인하지 않았어요.',
	UserOpExecutionContext:
		'계정은 EntryPoint가 호출해요(실제 오퍼레이션처럼 msg.sender는 EntryPoint). 다만 여기서 tx.origin은 번들러가 아니라 EntryPoint이고, callGasLimit은 적용하지 않아요.',
	RunThroughEntryPoint:
		'번들러가 보내는 방식대로 보냈어요. 이 오퍼레이션 하나만 넣은 handleOps를, 수수료 수령자를 겸하는 모의 번들러가 호출해요. 그래서 EntryPoint의 검증(서명, 논스, 선납금, 페이마스터), 실행, postOp가 체인에서처럼 실행돼요. 여기서는 기본 수수료 없이 가스 가격을 매기므로 내는 수수료는 달라요. 같은 번들에 담긴 번들러의 다른 오퍼레이션은 실행하지 않아요.',
	RefusedThenRunDirectly:
		'EntryPoint가 이 오퍼레이션을 거부했어요(검증 참고). 실패 원인이 번들러만 채워 줄 수 있는 부분이 아니라면, 이 오퍼레이션은 그대로 보내도 실행되지 않아요. 여기 보이는 것은 validateUserOp, 선납금, 페이마스터 없이 계정의 호출을 직접 실행한 결과예요. 즉 호출이 실행된다면 무엇을 하는지를 보여 줄 뿐, 이 오퍼레이션을 보냈을 때 일어날 일은 아니에요.',
	FailingOperationStillIncluded:
		'계정의 호출이 실패해도 EntryPoint는 오퍼레이션을 블록에 포함하고, 계정(또는 페이마스터)은 수수료를 그대로 내요. 되돌려지는 것은 호출의 효과뿐이에요.',
	// --- 해시나 링크로 입력한 트랜잭션 ---
	RpcYours: '직접 설정한 RPC({host})',
	RpcRelay: 'Elume 중계 서버',
	RpcPublic: '공개 RPC({host})',
	NetworkById: '체인 ID {id}',
	LinkTestnet:
		'{host} 링크는 테스트 네트워크 {network}의 것이에요. Elume에서는 이 네트워크를 다루지 않으며, 이 트랜잭션을 다른 네트워크에서 찾지도 않아요.',
	LinkUserOperation:
		'{host} 링크는 ERC-4337 유저 오퍼레이션을 가리켜요. 이 해시는 트랜잭션의 해시가 아니고, Elume에서는 아직 유저 오퍼레이션을 조회하지 않아요. 이 오퍼레이션을 담은 번들을 설명하려면 그 트랜잭션의 해시를 붙여 넣어 주세요.',
	LinkSafeTransaction:
		'{host} 링크는 Safe 트랜잭션을 가리켜요. 이 해시는 Safe 자체의 해시이며 체인의 트랜잭션이 아니고, Elume에서는 아직 이런 해시를 조회하지 않아요. 서명하려는 요청을 붙여 넣거나, 이 Safe 트랜잭션을 실행한 트랜잭션의 해시를 붙여 넣어 주세요.',
	LinkNetworkNotRun: '{host} 링크가 가리키는 체인 ID {chain}의 네트워크는 Elume에서 다루지 않아요.',
	LinkNotATransaction:
		'{host} 사이트는 Elume에서 아는 블록 탐색기지만, 이 페이지는 트랜잭션 페이지가 아니에요. 트랜잭션 하나의 링크(…/tx/0x…)나 해시를 붙여 넣어 주세요.',
	LinkHostUnknown:
		'링크의 사이트({host})는 Elume에서 모르는 곳이에요. 그래서 링크에서 네트워크를 정하지 않았어요.',
	LinkNamesNoNetwork: '링크({host})에 네트워크가 나와 있지 않아요.',
	LinkUnknownNetwork:
		'링크({host})에 적힌 네트워크 이름 {name}에 해당하는 네트워크를 Elume에서는 알지 못해요. 그래서 링크에서 네트워크를 정하지 않았어요.',
	TxProbing:
		'Elume 중계 서버를 통해 지원하는 네트워크 {n}개에서 트랜잭션 {hash} 조회 중(지금까지 {answered}개 응답)…',
	TxFetching: '{network}에서 트랜잭션 {hash} 조회 중…',
	TxNotFound:
		'{network}에서 해시 {hash}의 트랜잭션을 찾지 못했어요. {rpc}의 응답으로는 그런 트랜잭션이 없어요. 다른 네트워크에 있거나, 이 노드가 아직 보지 못했거나, 멤풀에서 빠졌거나 다른 트랜잭션으로 교체됐을 수 있어요(어느 멤풀에서 본 상황일 뿐이라 노드에 사실로 기록되지 않아요). 또는 트랜잭션 해시가 아니라 유저 오퍼레이션, Safe 트랜잭션, 메시지, 블록의 해시일 수도 있어요.',
	TxNotFoundMaybeUserOperation:
		'{host}에서는 트랜잭션 페이지에 ERC-4337 유저 오퍼레이션도 해시로 보여 줘요. 이 해시가 그런 오퍼레이션일 수 있고, Elume에서는 아직 유저 오퍼레이션을 조회하지 않아요.',
	TxIsBlockHash: '{network}의 블록 {block} 해시예요. 트랜잭션 해시가 아니에요.',
	TxNotOnRelay:
		'Elume 중계 서버가 지원하는 네트워크 {n}개({networks})에서 이 해시의 트랜잭션을 찾지 못했어요. 찾아볼 네트워크를 고르면 그 네트워크의 RPC로 조회해요.',
	TxRelayIncomplete:
		'Elume 중계 서버가 지원하는 네트워크 {n}개 중 {answered}개에서 응답이 왔고, 그 네트워크에서는 이 해시의 트랜잭션을 찾지 못했어요. 응답하지 않은 네트워크: {unanswered}. 찾아볼 네트워크를 골라 주세요.',
	TxOnSeveral:
		'이 해시의 트랜잭션이 네트워크 {n}개에 있어요: {networks}. 같은 해시가 실제로 여러 네트워크에 있을 수 있어요(체인 ID 없이 서명돼 다시 전송된 트랜잭션, 키 없는 배포 등). 설명할 것을 하나 골라 주세요.',
	TxLookupFailed: '{network}에서 트랜잭션 {hash}의 정보를 읽지 못했어요: {why}',
	TxNotRequestDeposit:
		'L1에서 체인이 만든 예치 트랜잭션(타입 {kind})이에요. 이 체인에서는 아무도 서명하지 않았으므로 설명할 요청이 없어요. 영수증(receipt)만 보여 드려요.',
	TxNotRequestSystem:
		'체인이 스스로 만든 트랜잭션(타입 {kind})이에요. 아무도 서명하지 않았으므로 설명할 요청이 없어요. 영수증(receipt)만 보여 드려요.',
	TxNotRequestTempo:
		'Tempo 트랜잭션(타입 0x76: 자체 수수료 규칙을 가진 일괄 호출)이에요. Elume에서는 아직 이 트랜잭션을 요청으로 재구성하지 않아요. 영수증(receipt)만 보여 드려요.',
	TxNotRequestUnknown:
		'타입 {kind} 트랜잭션이에요. Elume에서는 이 타입을 요청으로 재구성하지 않아요. 영수증(receipt)만 보여 드려요.',
	TxNotRebuilt: '{rpc}에서 돌려준 트랜잭션으로는 요청을 재구성할 수 없어요: {why}',
	MinedSucceeded: '성공: 블록 {block}, 트랜잭션 {count}건 중 {position}번째, {time}.',
	MinedFailed:
		'실패(revert): 블록 {block}, 트랜잭션 {count}건 중 {position}번째, {time}. 실패한 트랜잭션은 보낸 사람의 논스와 잔액(수수료) 말고는 아무것도 바꾸지 않아요.',
	MinedReceiptUnread:
		'블록 {block}, 트랜잭션 {count}건 중 {position}번째, {time}. 영수증(receipt)을 읽지 못해 성공했는지 알 수 없어요: {why}',
	MinedPending:
		'{rpc}의 응답 기준으로 아직 블록에 포함되지 않았어요(그 RPC의 최신 블록 {head}). 지금 보낸다고 보고 설명해요.',
	MinedFee: '낸 수수료: {fee}(가스 {gas}, 가스당 {price}).',
	MinedFeeL1: '낸 수수료: {fee}(가스 {gas}, 가스당 {price}, L1 데이터 수수료 {l1}).',
	MinedConfirmations: '블록 {head} 기준, 이 트랜잭션 뒤로 블록 {n}개가 더 쌓였어요.',
	MinedFrom: '{rpc}에서 받은 트랜잭션과 영수증(receipt) 기준.',
	MinedSenderIsCoinbase:
		'블록 헤더에 따르면 보낸 사람 {sender} 주소가 이 블록의 수수료 수령 주소(coinbase)이기도 해요.',
	MinedPre155:
		'체인 ID 없이 서명됐어요(EIP-155 이전 방식). 이 서명을 받아들이는 네트워크라면 어디서든 유효하고, 여기 나온 네트워크는 이 트랜잭션을 찾은 곳이에요.',
	MinedRebuilt:
		'아래 요청은 {rpc}에서 돌려준 트랜잭션 {hash}에서 재구성했어요: 보낸 사람, 받는 사람, 금액, 데이터, 가스 한도, 논스, 그리고 있는 경우 액세스 리스트, 블롭 해시, 위임 서명 목록까지.',
	MinedArbitrumGas:
		'재구성한 가스 한도는 트랜잭션의 한도 {limit}에서, L1 데이터용으로 쓰였다고 영수증(receipt)에 적힌 가스 {l1}만큼을 뺀 값이에요. 실행에 실제로 주어진 가스예요.',
	MinedBundle:
		'이 트랜잭션은 유저 오퍼레이션 {n}건을 묶은 번들이에요(ERC-4337 handleOps). 아래에서 설명하는 것은 번들러의 호출이에요. 오퍼레이션 하나를 설명하려면 그 오퍼레이션의 요청이 필요하고, 해시로 오퍼레이션을 조회하는 기능은 아직 없어요.',
	MinedFeeNotIncluded:
		'다시 실행한 잔액에는 수수료가 빠져 있어요. 실제로 낸 수수료는 영수증(receipt)의 값이에요.',
	MinedFeeNotIncludedBlob:
		'다시 실행한 잔액에는 가스 수수료가 빠져 있지만, 재실행에서 부과하는 블롭 수수료는 들어 있어요. 실제로 낸 가스 수수료는 영수증(receipt)의 값이에요.',
	MinedLaterNotChecked:
		'이 트랜잭션이 남긴 상태는 블록에 포함되기 직전을 기준으로 다시 실행한 결과예요. 지금도 유효한지는 여기서 확인하지 않아요.',
	MomentBeforeApplied:
		'이 트랜잭션 직전 시점으로 재실행: 블록 {parent} 이후 상태에, 블록 {block}에서 이 트랜잭션 앞에 있던 트랜잭션 {n}건을 반영했어요({rpc}의 블록 트레이스 기준).',
	MomentBeforeFirst:
		'이 트랜잭션 직전 시점으로 재실행: 이 트랜잭션은 블록 {block}의 첫 트랜잭션이라, 블록 {parent} 이후 상태에 반영할 앞선 트랜잭션이 없어요.',
	MomentBeforeNotApplied:
		'이 트랜잭션 직전이 아니라 블록 {block}의 시작 시점으로 재실행했어요. 그 블록에서 앞선 트랜잭션 {n}건이 바꾼 내용은 반영하지 않았어요({why}).',
	MomentBeforeUnread: '이 트랜잭션 직전 상태를 읽지 못했어요: {why}',
	MomentNow: '같은 호출을 지금 보낸다고 보고 최신 상태(블록 {block})에서 재실행했어요.',
	NowPreface:
		'이 트랜잭션은 이미 블록에 포함됐어요(블록 {block}, 온체인 결과: {status}). 이 트랜잭션의 논스는 이미 쓰였으므로(논스 {nonce}) 그대로 다시 보낼 수 없어요. 이번에는 논스를 무시하고 호출만 다시 실행해요. 한 번 성공한 호출도 반복하면 실패할 수 있어요: 이미 체결된 주문, 이미 쓰인 서명이나 논스, 지난 기한이나 블록 시각.',
	NowPrefaceNext:
		'이 트랜잭션은 이미 블록에 포함됐어요(블록 {block}, 온체인 결과: {status}). 이 트랜잭션의 논스는 이미 쓰였으므로(논스 {nonce}, 보낸 사람의 다음 논스 {next}) 그대로 다시 보낼 수 없어요. 이번에는 논스를 무시하고 호출만 다시 실행해요. 한 번 성공한 호출도 반복하면 실패할 수 있어요: 이미 체결된 주문, 이미 쓰인 서명이나 논스, 지난 기한이나 블록 시각.',
	NowAuthorizations:
		'이 트랜잭션의 위임 서명 {n}개는 지금은 이미 쓰인 논스로 서명됐어요. 프로토콜은 이런 위임 서명을 건너뛰므로, 이번 실행에서는 원래 트랜잭션과 달리 이를 적용하지 않아요.',
	MinedOriginal: '영수증(receipt) 기준 원래 트랜잭션의 온체인 결과: {status}.',
	RerunAgrees: '재실행 결과: {status}. 영수증(receipt) 기준 온체인 결과와 같아요.',
	RerunNotReproduced:
		'온체인 결과: {chain}. 여기서 재실행한 결과: {run}. 재실행이 이 트랜잭션을 재현하지 못했으므로, 재실행에서 옮겨진 내용을 실제로 일어난 일로 보여 주지 않아요.',
	RerunGasSame: '가스 {gas}, 영수증(receipt)의 값과 같아요.',
	RerunGasDiffers:
		'가스가 달라요: 여기서는 {run}, 체인에서는 {chain}. 여기의 상태나 규칙이 체인과 완전히 같지 않아서, 재실행이 정확하지 않아요.',
	RerunGasNotCompared: '가스를 영수증(receipt)의 값과 비교하지 않았어요: {why}.',
	NetworkByIdListed: '체인 ID {id}',
	ListNoEntriesForChain:
		'불러왔지만 체인 ID {chain}의 항목이 없어서, 이 체인에서는 아무것도 확인하지 않음',
	DelegateScopeVenus:
		'Venus에서는 승인된 대리인이 계정을 대신해 빌릴 수 있고(부채는 계정에, 자금은 대리인에게: borrowBehalf), 계정이 예치한 자산을 상환받아 대리인에게 지급하게 할 수도 있음(redeemBehalf, redeemUnderlyingBehalf): 담보를 가져가고 부채는 계정에 남길 수 있음(Venus 마켓 코드는 comptroller.approvedDelegates를 확인함).',
	GapRpcFailed: '{method}: {why}'
} satisfies Templates;
