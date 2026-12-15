/**
 * The core's messages, simulation: each id's Korean template. Spread into `KO` (`../ko.ts`), whose
 * `satisfies Templates` keeps every id worded. This file is the Korean writer's alone
 * (docs/locales.md).
 *
 * No particle that depends on the final sound follows a slot: a head noun carries it
 * (「{spender} 주소가」「{hash} 트랜잭션은」), or the value stands after a label (「토큰: {token}」).
 * Short error fragments and row values are nominal (「…읽지 못함: {why}」), so they read whole after
 * a colon, in brackets or before 「. 」; whole sentences are 해요체. The allowance lines put the token
 * after a label (「토큰: {token}」) because it is either a symbol or 「{token} 컨트랙트의 토큰」.
 * Observer (TheSenders) lines speak of 보낸 사람 in the past tense.
 */
import type { MsgKey, Template } from '../types.ts';

export const KO_SIMULATION = {
	RunOutcomeReverts: '실패(revert): {reason}',
	RunOutcomeHalts: '중단됨({reason}), 가스 모두 소진',
	RunOutcomeRefused: '실행 전 거부됨: {reason}',
	RunOutcomeApproximated: '{outcome}(근사 실행 기준)',
	ThroughEntryPointSucceeds:
		'handleOps로 실행: 유저 오퍼레이션에 들어 있는 서명으로 계정의 검증(페이마스터가 있으면 페이마스터의 검증도) 통과, 계정의 호출 성공',
	ThroughEntryPointReverts: 'handleOps로 실행: 검증은 통과했지만 계정의 호출이 실패함',
	ThroughEntryPointRevertsBecause:
		'handleOps로 실행: 검증은 통과했지만 계정의 호출이 실패함: {reason}',
	OperationCallFails:
		'EntryPoint에서 검증을 통과해 블록에 포함되고 수수료도 내지만, 계정의 호출은 실패해요. 그 호출의 효과는 되돌려져요.',
	OperationCallFailsBecause:
		'EntryPoint에서 검증을 통과해 블록에 포함되고 수수료도 내지만, 계정의 호출은 실패해요({reason}). 그 호출의 효과는 되돌려져요.',
	ValidationFailsHere:
		'여기서는 통과하지 못했어요: {why}. 아래 계정 호출은 검증 없이 근사로 실행했어요(번들러가 채워 주는 페이마스터, 자금, 애그리게이터가 없어서 여기서 검증이 실패할 수 있어요).',
	CallArgs: '{signature}: {args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:비어 있음|other:항목 {n}개}',
	SimBlockUnread: '블록 {block} 정보를 읽지 못함: {why}',
	SimLatestBlockUnread: '최신 블록을 읽지 못함: {why}',
	SimTheBlockUnread: '블록을 읽지 못함: {why}',
	SimParentBlockUnread: '부모 블록을 읽지 못함: {why}',
	SimNotRun: '실행하지 않음',
	SimTooManyRounds:
		'상태를 {n}회에 걸쳐 읽은 뒤에도 더 필요해서 완료하지 못함. 호출이 건드리는 상태가 너무 많아 여기서는 시뮬레이션할 수 없음',
	SimTooManyReads:
		'상태를 {n}회보다 많이 읽어야 해서 완료하지 못함. 여기서 시뮬레이션하기에는 너무 많음',
	RpcAnsweredNotJson: '{method} 응답이 JSON이 아님',
	RpcAnsweredNull: '{method} 응답이 null임: 노드에 그 데이터가 없음',
	FieldNotHexQuantity: '{what}: 16진수 수량이 아님',
	FieldTooLarge: '{what}: 값이 너무 큼',
	FieldNotNBytes: '{what}: {n}바이트가 아님',
	SimCodeNotHex: '코드가 16진수가 아님',
	SimStorageWordTooLong: '스토리지 워드 하나가 32바이트보다 김',
	SimBlockHashOutOfRange: '블록 {block}: BLOCKHASH로 읽을 수 있는 최근 256개 블록 범위 밖',
	SimAncestorNotChained: '조상 블록 하나가 고정된 블록과 이어지지 않음',
	TraceNotAddress: '트레이스 안의 {key} 값이 주소가 아님',
	TraceNotHex: '트레이스 안의 {v} 값이 16진수가 아님',
	TraceLongerThanWord: '트레이스 안의 {v} 값이 워드 하나보다 김',
	TraceNonceNotCount: '트레이스 안의 논스 하나가 정수 값이 아님',
	TraceCodeNotHex: '트레이스 안의 코드가 16진수가 아님',
	TraceStorageNotString: '트레이스 안의 스토리지 값 하나가 문자열이 아님',
	TraceTxIndex: '{k}번 트랜잭션',
	TraceTxIndexHash: '{k}번 트랜잭션({hash})',
	TraceTxNotTraced: '노드가 {tx}의 트레이스를 만들지 못함: {err}',
	TraceNotPrestateDiff: '{tx}의 트레이스가 prestate 차이 형식이 아님',
	TraceInconsistentAccount:
		'트레이스가 일관되지 않음: {tx} 시작 시점의 {key} 계정 상태가 앞선 트랜잭션이 남긴 상태와 다름',
	TraceInconsistentSlot:
		'트레이스가 일관되지 않음: {tx} 시작 시점의 {key} 계정 슬롯 {slot} 값이 앞선 트랜잭션이 남긴 값과 다름',
	TraceNodeDidNotTrace: '노드가 블록 트레이스를 만들지 않음({why})',
	TraceNotList: '블록 트레이스가 목록 형식이 아님',
	TraceIndexTooLarge: '인덱스가 너무 큼',
	TraceTooShort: '블록 트레이스에 트랜잭션이 {n}건뿐이라 인덱스 {index} 위치에 트랜잭션이 없음',
	TraceOtherTxAtIndex:
		'블록 트레이스의 인덱스 {index} 위치에 이 트랜잭션이 아닌 {hash} 트랜잭션이 있음',
	PosTxOnOtherChain: '{hash} 트랜잭션이 체인 {asked}에 있지 않고 체인 {chain}에 있음',
	PosTxUnread: '체인 {chain}에서 {hash} 트랜잭션을 읽지 못함: {why}',
	PosTxBlockHashNot32: '트랜잭션의 블록 해시가 32바이트가 아님',
	PosTxNotInBlockYet: '{hash} 트랜잭션이 아직 블록에 포함되지 않음',
	PosTxBlockUnread: '트랜잭션이 포함된 블록을 읽지 못함: {why}',
	PosTxBlockNotRead: '트랜잭션이 포함된 블록이 읽은 블록과 다름',
	PosTxBlockNumberMismatch: '트랜잭션에 적힌 블록 번호가 그 블록의 번호와 다름',
	PositionJustBefore:
		'{tx} 트랜잭션 직전, 블록 {block}의 {nth} 트랜잭션(인덱스 {index}): 블록 {parent} 이후 상태에 이 블록의 앞선 트랜잭션을 반영한 상태',
	PositionJustBeforeOnChain:
		'{tx} 트랜잭션 직전, 체인 {chain} 블록 {block}의 {nth} 트랜잭션(인덱스 {index}): 블록 {parent} 이후 상태에 이 블록의 앞선 트랜잭션을 반영한 상태',
	PositionBlockStart:
		'블록 {parent} 이후 상태({tx} 트랜잭션 직전이 아님. 이 트랜잭션은 블록 {block}의 {nth} 트랜잭션, 인덱스 {index}): 같은 블록에서 그 앞에 있는 트랜잭션 {index}건이 빠져 있음',
	PositionBlockStartOnChain:
		'체인 {chain} 블록 {parent} 이후 상태({tx} 트랜잭션 직전이 아님. 이 트랜잭션은 블록 {block}의 {nth} 트랜잭션, 인덱스 {index}): 같은 블록에서 그 앞에 있는 트랜잭션 {index}건이 빠져 있음',
	StateReadAtPosition:
		'{heading}. {rpc}에서 받은 블록 {block}의 상태(해시 {hash}, 검증 안 됨). 모든 읽기를 이 해시에 고정함',
	StateReadAtBlock:
		'{rpc}에서 받은 블록 {block}(해시 {hash}, 검증 안 됨). 모든 읽기를 이 해시에 고정함',
	EarlierApplied:
		'그 앞의 트랜잭션 {n}건이 바꾼 내용(계정 {accounts}개, 스토리지 슬롯 {slots}개)을 이 상태 위에 반영함. 노드가 직접 만든 블록 {block} 트레이스(debug_traceBlockByHash, prestateTracer)에서 가져왔고, 각 트랜잭션의 시작 상태를 앞선 트랜잭션이 남긴 상태와 대조함. 여기서 다시 실행하지는 않음',
	RoundsPlain: '{n}회에 걸쳐 읽음(상태 항목 {reads}개)',
	RoundsListed:
		'{n}회에 걸쳐 읽음(상태 항목 {reads}개, 그중 {listed}개는 호출의 액세스 리스트에 들어 있어서 먼저 읽음. 액세스 리스트를 만들려고 호출을 {by}에만 보냈고, 공개 RPC에는 보내지 않음)',
	RoundsHinted:
		'{n}회에 걸쳐 읽음(상태 항목 {reads}개, 그중 {hinted}개는 요청에 나와 있어서 미리 읽음)',
	RoundsListedHinted:
		'{n}회에 걸쳐 읽음(상태 항목 {reads}개, 그중 {listed}개는 호출의 액세스 리스트에 들어 있어서 먼저 읽음. 액세스 리스트를 만들려고 호출을 {by}에만 보냈고, 공개 RPC에는 보내지 않음. {hinted}개는 요청에 나와 있어서 미리 읽음)',
	YourRpcOrElumes: '내 RPC 또는 Elume RPC',
	RunInBlock: '블록 {run}에서 실행, 블록 {state} 이후 상태 기준({time}), {rounds}',
	RunInBlockHeader:
		'블록 {run}에서 블록 자체의 헤더(시각, 가스 한도, 수수료 수령 주소)로 실행, 기준 상태: {state}, {rounds}',
	TimeSameSecond: '시각은 그 블록과 같은 초로 가정',
	TimeSecondsAfter: '시각은 그 블록보다 {n}초 뒤로 가정',
	StateEarlierApplied: '이 블록의 앞선 트랜잭션을 반영한 상태',
	StateEarlierNotApplied: '블록 {block} 이후 상태, 이 블록의 앞선 트랜잭션은 반영하지 않음',
	AnRpc: 'RPC 한 곳',
	ChainNotRead: '{reason}. 일부만 보여 주는 대신 아무것도 보여 주지 않아요.',
	InconclusiveNoEffects: '{reason}. 성공인지 실패인지 보여 줄 수 없어서, 효과도 보여 주지 않아요.',
	InconclusiveUserOpCallFails:
		'이 근사 실행에서는 계정의 호출이 실패하지만, 검증(validateUserOp)은 실행하지 않았어요. 계정은 검증 단계에서 설정한 상태에 의존할 수 있어요. 표본으로 살펴본 메인넷 오퍼레이션에서는, 이런 계정이 여기서 실패했어도 실제 오퍼레이션은 성공했어요.',
	InconclusiveFactoryCallFails:
		'이 근사 실행에서는 팩토리 호출이 실패해요(실제 EntryPoint라면 이 오퍼레이션을 거부해요, AA13). 하지만 오퍼레이션의 검증 가스 한도 없이, 어떤 검증보다도 먼저 실행했기 때문에 이것만으로는 오퍼레이션이 실패한다고 볼 수 없어요.',
	FactoryReturnedNoAddress:
		'팩토리가 주소를 돌려주지 않았어요. EntryPoint에서 기대하는 주소: sender {sender}. 팩토리가 온체인에서도 똑같이 동작한다면 실제 EntryPoint는 이를 거부해요(AA13 또는 AA14)',
	FactoryReturnedOther:
		'팩토리가 sender 주소 {sender} 대신 {returned} 주소를 돌려줬어요. 팩토리가 온체인에서도 똑같이 동작한다면 실제 EntryPoint는 이를 거부해요(AA14)',
	FactoryCreatedNone:
		'이번 실행에서 팩토리가 sender 주소 {sender}에 계정을 만들지 않았어요. 계정이 이미 있을 수도 있고(그러면 실제 EntryPoint는 오퍼레이션을 거부해요, AA10), 팩토리가 다른 방법으로 배포할 수도 있어요',
	FactoryCreatedNoCode:
		'팩토리가 만든 sender 주소 {sender}에 코드가 없어요. 실제 EntryPoint는 이를 거부해요(AA15)',
	NonceNotCurrent:
		'요청의 논스({n})가 보내는 계정의 현재 논스(RPC 응답 기준)와 달라요. 이 트랜잭션은 보내는 계정의 다른 트랜잭션이 실행된 뒤에야 실행될 수 있고, 그 논스가 이미 쓰였다면 영영 실행되지 않아요. 그래서 실제로 만나게 될 상태에서 실행한 결과가 아니에요',
	AtSenderCurrentNonce: '{address}(보내는 계정의 현재 논스 기준)',
	CallDoesNotSucceed: '{n}번째 호출이 성공하지 않아요(사실 항목 참고).',
	RequestDoesNotSucceed: '이 요청은 성공하지 않아요(사실 항목 참고).',
	BatchAtomicRevertsWhole:
		'일괄 호출을 한꺼번에 실행해야 하므로 전체가 되돌려짐: 어떤 호출도 반영되지 않음',
	BatchTakenAsAtomic:
		'요청에 원자적 실행 여부가 나와 있지 않아 한꺼번에 실행하는 것으로 보고, 반영되는 호출은 하나도 표시하지 않음',
	BatchAtomicityNotStatedRun:
		'요청에 일괄 호출을 한꺼번에 실행해야 하는지 나와 있지 않아요. 하나씩 따로 실행한다면 실패한 호출 앞의 호출은 반영되고, 그 뒤의 호출도 여전히 보내질 수 있어요.',
	BatchNotAtomicCallsAfter:
		'이 일괄 호출은 한꺼번에 실행할 필요가 없어요. {n}번째 호출 앞의 호출은 반영되고(표시됨), 그 뒤의 호출을 보낼지는 지갑이 정해요. 뒤의 호출은 시뮬레이션하지 않았어요.',
	SafeExecutionRevertsWhole:
		'Safe 실행 전체가 되돌려짐(safeTxGas와 gasPrice가 0이면 Safe 1.3.0과 1.4.1 규칙상 GS013, 이전 버전 Safe는 다를 수 있음): 아무 일도 일어나지 않고 논스도 사용되지 않음',
	SafeMarksFailed:
		'Safe가 트랜잭션을 실패로 표시함(ExecutionFailure): 호출의 효과는 되돌려지지만, 논스는 사용되고 가스 환급이 있으면 그대로 지급됨',
	SimulationCannotPromise:
		'요청이 블록에 포함되기 전에 체인 상태가 바뀔 수 있어요(잔액, 가격, 승인 한도, 먼저 처리되는 다른 트랜잭션). 그래서 위의 모든 숫자가 실행 당시 상태에서는 정확하더라도 결과는 달라질 수 있어요.',
	EventsAreTokensOwn:
		'토큰 이벤트는 토큰 컨트랙트가 스스로 내보낸 것이고, balanceOf, symbol(), decimals()의 응답도 그 컨트랙트 자체의 코드가 내놓은 값이에요. 컨트랙트는 무엇이든 내보내거나 답할 수 있어요. 네이티브 코인의 변화는 시뮬레이션한 상태 자체에서 나와요.',
	BalancesUnchanged:
		'{account}의 잔액 변화 없음: 이번 실행에서 네이티브 잔액도, 읽은 토큰 잔액(실행 중 이벤트에 나온 모든 토큰)도 바뀌지 않음',
	EventsDifferByRounding:
		'{token}: 이벤트상 {holder} 주소의 변동은 {reported}, balanceOf 변동은 {read}(차이 {diff}, 최소 단위 {units}). 잔액을 지분(share)으로 관리하는 토큰에서 생기는 반올림 차이예요.',
	EventsDisagreeWithBalance:
		'{token}: 이벤트상 {holder} 주소의 변동은 {reported}, balanceOf 변동은 {read}. 전송 수수료가 붙는 토큰이나 리베이스 토큰이 이렇게 보이고, 이벤트를 내보내고도 그대로 처리하지 않는 컨트랙트도 이렇게 보여요. 관찰된 변화는 balanceOf 기준이에요.',
	BalanceOfUnanswered:
		'{token} 토큰의 {holder} 주소에 대한 balanceOf가 단일 워드로 응답하지 않아서, 이벤트를 상태와 대조할 수 없어요. 이 토큰은 이벤트만 보여 줘요.',
	KnownByAllowanceRead: '호출 뒤에 읽은 allowance()',
	KnownByApprovalEventOnly: 'Approval 이벤트만 있음, allowance()는 응답하지 않음',
	KnownByOperatorRead: '호출 뒤에 읽은 isApprovedForAll()',
	KnownByOperatorEventOnly: 'ApprovalForAll 이벤트만 있음',
	KnownByPermit2Read: '호출 뒤에 읽은 Permit2의 allowance()',
	KnownByPermit2EventOnly: 'Permit2 이벤트만 있음, Permit2의 allowance()는 응답하지 않음',
	MayTransferNft:
		'{approved} 주소가 {token} 컬렉션의 #{id} 토큰을 옮길 수 있어요(Approval 이벤트).',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: '무제한(uint256 최댓값)',
	MoveUnlimitedUint160: '무제한(uint160 최댓값)',
	MoveUnlimitedInEffect: '{amount}: 사실상 무제한(최소 단위 2^128 이상)',
	MoveNftToken: '토큰 #{id}',
	MoveMultiOf: '#{id} {n}개',
	MovePermit2Until: '{amount}{until|TimeNeverLargest:, 만료 설정: {until}|other:, 기한: {until}}',
	MoveAllGranted: '모든 토큰: 승인',
	MoveAllRevoked: '모든 토큰: 철회',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: '{token} 컨트랙트의 토큰',
	MoveAssetNftOf: '{token} 컨트랙트의 NFT',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: '{emitter} 주소에서 내보낸 {event}',
	RowControlEventBefore: '{emitter} 주소에서 내보낸 {event}, 이전 값 {before}',
	RowControlEventAfter: '{emitter} 주소에서 내보낸 {event}, 이후 값 {after}',
	RowControlEventBeforeAfter:
		'{emitter} 주소에서 내보낸 {event}, 이전 값 {before}, 이후 값 {after}',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: '{rpc}에서 받은 블록 {block}의 상태({hash})',
	StateOfBlockAsReturned: '{rpc}에서 받은 블록 {block}의 상태({hash})',
	StateJustBeforeFirst: '블록 {block}의 첫 트랜잭션인 {tx} 트랜잭션 직전 상태: {base}',
	StateJustBeforeApplied:
		'블록 {block}의 {tx} 트랜잭션 직전 상태: {base}에 노드의 블록 트레이스에서 가져온 앞선 트랜잭션 {n}건의 변경을 반영',
	StateAtBlockStart:
		'{tx} 트랜잭션 직전이 아닌 블록 {block} 시작 시점의 상태: {base}, 앞선 트랜잭션 {n}건은 반영하지 않음',
	SafeHashDiffers:
		'Safe가 계산한 이 트랜잭션의 해시: {computed}. 서명 대상: {signed}. 이 서명은 이 Safe에서 이 트랜잭션에 유효하지 않아요(도메인, 체인 또는 버전이 달라요).',
	SafeNonceUsed:
		'Safe의 현재 논스: {nonce}. 이 트랜잭션의 논스({tx_nonce})는 이미 사용되어, 이 트랜잭션은 절대 실행될 수 없어요.',
	SafeTooFewOwners: 'Safe에 필요한 동의는 {threshold}건인데 소유자는 {owners}명이에요.',
	OwnersThreshold: '소유자 {owners}명 중 {threshold}명이 동의해야 해요: {list}',
	OwnersThresholdVersion:
		'소유자 {owners}명 중 {threshold}명이 동의해야 해요(Safe {version}): {list}',
	ExecutorIsOwner:
		'{executor}: 서명자(이 시뮬레이션에서 실제 실행자 자리에 넣은 주소). 소유자라서 트랜잭션을 보내는 것만으로 동의로 인정됨',
	ExecutorNotOwner:
		'{executor}: 서명자(이 시뮬레이션에서 실제 실행자 자리에 넣은 주소). 이 Safe의 소유자가 아님',
	SignerNotAnOwner:
		'{executor} 주소는 Safe 소유자가 아니어서, 이 주소의 서명은 필요 서명 수에 포함되지 않아요. 아래 실행은 대신 소유자 {n}명이 동의한다고 가정해요.',
	NoOtherApprovalNeeded: '다른 동의는 필요 없음: 필요 서명 수가 1이고 서명자가 소유자임',
	ApprovalsAssumed:
		'이번 실행은 {owners} 주소가 바로 이 트랜잭션(그 해시, 즉 서명 다이제스트)에 동의한다고 가정해요. 이 동의를 Safe의 approvedHashes에 기록하고, Safe의 다른 것은 바꾸지 않아요(동의를 사용하면서 지우는 Safe라면 여기서도 지우며, 그 기록은 변화로 표시하지 않아요). 동의가 부족하면 Safe는 이 트랜잭션을 아예 실행하지 않아요. 어떤 소유자가 동의하는지는 트랜잭션이 하는 일에 영향을 주지 않아요. 다만 가드가 동의한 소유자를 확인한다면 달라질 수 있어요.',
	SafeNonceNext: '{nonce}, Safe의 다음 논스: 지금 실행할 수 있음',
	EarlierSafeTxsAssumed:
		'Safe의 현재 논스: {nonce}. 이 트랜잭션의 논스는 그보다 {n} 커서, 그 앞에 대기 중인 트랜잭션 {n}건이 먼저 실행되어야 해요. 이번 실행은 Safe의 논스를 이 트랜잭션의 논스로 맞추고 다른 것은 가정하지 않아요. 앞선 트랜잭션이 바꾸는 내용은 시뮬레이션하지 않았어요.',
	GuardNoneByVersion: '없음: 이 Safe 버전에는 가드가 없음',
	GuardRuns: '{guard}: 호출 전후의 가드 확인이 이 시뮬레이션에서 실행됨',
	GuardNoneSet: '설정되지 않음',
	GuardNotRead: '읽지 못함(getStorageAt 응답 없음). 가드가 있다면 이 시뮬레이션에서도 실행됨',
	SafeExecutesCallFails:
		'Safe가 트랜잭션을 실패로 표시해요(ExecutionFailure). 호출의 효과는 되돌려지지만, 논스는 사용되고 가스 환급이 있으면 그대로 지급돼요(아래 표시).',
	SafeRevertMeaning: '{revert}: {meaning}',
	SafeRevertNotOwnError: '{revert}(Safe 자체 오류가 아님. 가드나 호출 자체가 거부했을 수 있음)',
	SafeWouldNotExecute:
		'execTransaction 호출이 실패해요. 사유: {why}. 아무 일도 일어나지 않고 논스도 사용되지 않아요. 효과는 표시하지 않아요.',
	SafeExecutionFailsHere:
		'여기서 실행한 조건에서는 execTransaction 호출이 실패해요. 사유: {why}. 실행 조건: 서명자가 실행하고, ETH를 함께 보내지 않았으며(execTransaction은 payable이라 실행자가 보낸 ETH는 그 호출에서 Safe의 것이 돼요), 이 상태에서 실행했어요. 다른 실행자, 함께 보내는 ETH, 더 많은 가스, 나중의 상태라면 성공할 수도 있어요. 일어나는 일로 표시하는 것은 없어요.',
	SafeRefusedNothingSimulated: '{why} 시뮬레이션하지 않았고, 효과도 표시하지 않아요.',
	NothingSimulated: '시뮬레이션하지 않았고, 효과도 표시하지 않아요.',
	RevocationAssumed:
		'요청에 위임 서명이 들어 있지 않아서, 이번 실행은 보내는 계정이 이 체인용으로 계정의 다음 논스를 써서 제로 주소를 대상으로 위임 서명을 한다고 가정해요. 이런 위임 서명은 계정의 위임을 지우고, 그 뒤로 계정은 코드를 실행하지 않아요. 논스나 체인이 틀리면 위임은 그대로 남아요.',
	SafeRefundAtZeroGasPrice:
		'이 트랜잭션은 가스 가격을 지정하므로 Safe가 가스비를 환급하고, 그 코드도 여기서 실행돼요. 하지만 이 시뮬레이션에서는 GASPRICE가 0으로 읽혀요. ETH로 주는 환급(서명된 가스 가격과 트랜잭션의 가스 가격 중 낮은 쪽 기준)은 여기서 0이 되어 실제보다 적게 표시되고, 가스 토큰으로 주는 환급은 온체인과 똑같이 지급돼요.',
	DelegatecallEmulated:
		'대상의 코드를 Safe로서(Safe의 주소, 스토리지, 잔액) 실행했어요. 이 한 번의 호출에 한해 Safe 자체 코드 대신 그 코드를 넣고 Safe를 호출하는 방식이에요. 실제 실행과 다른 점: 코드가 보는 호출자는 서명자예요(이 시뮬레이션에서 실제 실행자 자리에 넣은 주소). 호출 안에서 읽는 Safe 자체의 코드(자기 주소에 대한 EXTCODESIZE, EXTCODECOPY)는 여기서는 대상의 코드이고 온체인에서는 Safe 프록시의 코드예요. 그리고 그 앞뒤의 Safe 확인, 가드, 환급은 실행하지 않았어요.',
	SafeRefundNotSimulated:
		'이 트랜잭션은 가스 가격을 지정하므로, 실행하면 Safe가 가스비도 환급해요(최소 금액과 받는 주소는 위 서명 항목에 있어요). 이 지급은 여기 표시한 변화에 포함되지 않아요.',
	AccountDeploymentApproximated:
		'{caller} 주소에서 팩토리를 그 데이터로 호출했어요. 이 주소는 EntryPoint의 SenderCreator(EntryPoint가 처음 만든 컨트랙트)로 간주했어요(표준 EntryPoint에 대해 이더리움 메인넷에서만 확인했고, 다른 체인에서는 확인하지 않았어요). 그래서 tx.origin은 그 컨트랙트이고, 검증 가스 한도는 적용되지 않아요. 결과에는 EntryPoint 자체의 확인을 적용했어요(sender가 아직 없어야 하고, 팩토리가 sender를 만들고 그 주소를 돌려줘야 해요). 이 중 하나라도 어긴 실행은 실패가 아니라 결론을 낼 수 없는 결과로 봐요.',
	AccountDeploymentApproximatedUnnamed:
		'한 컨트랙트에서 팩토리를 그 데이터로 호출했어요. 이 컨트랙트는 EntryPoint의 SenderCreator(EntryPoint가 처음 만든 컨트랙트)로 간주했어요(표준 EntryPoint에 대해 이더리움 메인넷에서만 확인했고, 다른 체인에서는 확인하지 않았어요). 그래서 tx.origin은 그 컨트랙트이고, 검증 가스 한도는 적용되지 않아요. 결과에는 EntryPoint 자체의 확인을 적용했어요(sender가 아직 없어야 하고, 팩토리가 sender를 만들고 그 주소를 돌려줘야 해요). 이 중 하나라도 어긴 실행은 실패가 아니라 결론을 낼 수 없는 결과로 봐요.',
	ExecuteUserOpCalled:
		'callData가 executeUserOp로 시작해서, 오퍼레이션 전체와 그 해시(여기서 EntryPoint와 같은 방식으로 계산)를 넣어 계정을 호출해요. 서명 필드는 요청에 있는 값을 써요(아직 서명하지 않은 오퍼레이션이면 비어 있어요).',
	ValidationNotRun:
		'계정의 validateUserOp(서명, 논스)와 EntryPoint로의 사전 예치(prefund)는 실행하지 않았고, 페이마스터도 실행하지 않았어요. 사전 예치는 표시되지 않은 잔액 변화이고, 검증에 실패한 오퍼레이션은 아예 실행되지 않아요.',
	BalancesTruncated:
		'토큰 잔액이 바뀐 보유자가 시뮬레이션 한 번에 읽는 balanceOf {n}회보다 많아요. 나머지는 이벤트로만 보여 줘요.',
	AddressPublishedOf: '{address}({name}의 공개 주소)',
	OwnersAdded: '{owners} 추가',
	OwnersRemoved: '{owners} 제거',
	OwnersCountChanges: '소유자 수: {from}명 → {to}명',
	ThresholdChanges: '필요 서명 수: {from} → {to}',
	ModulesEnabled:
		'{modules} 모듈 활성화: 모듈은 소유자 동의 없이 Safe에서 어떤 트랜잭션이든 실행할 수 있음',
	ModulesDisabled: '{modules} 모듈 비활성화',
	ModulesDuringRun:
		'{modules} 모듈을 활성화하고 끝나기 전에 다시 비활성화함(Safe의 EnabledModule, DisabledModule 이벤트): 이 트랜잭션이 실행되는 동안에는 모듈 {n}개가 소유자 동의 없이 Safe를 대신해 실행할 수 있고, 그 뒤로는 할 수 없음',
	GuardChanges:
		'{from} → {to}: 가드는 소유자가 실행하는 모든 트랜잭션을 실행 전후에 확인하고 거부할 수 있음',
	FallbackHandlerChanges:
		'{from} → {to}: Safe 자체에 구현되지 않은 호출(EIP-1271 서명 확인 포함)에 응답하는 컨트랙트',
	SingletonAtPublished: '{address}({name}, 공개된 주소)',
	SafeImplementationToSingleton:
		'{from} → {to}: 코드 해시로 보면 {name}의 코드예요. 그 뒤로 Safe는 그 버전의 Safe 자체 코드를 실행하고, 소유자, 필요 서명 수, 모듈은 스토리지에 적힌 대로 유지돼요.',
	SafeImplementationChanges:
		'Safe 프록시가 구현 컨트랙트를 보관하는 슬롯 0: {from} → {to}. 그 뒤로 Safe는 그 주소의 코드를 실행하고, 그 코드가 Safe를 누가 제어하는지와 Safe가 가진 자산을 결정해요. {what}',
	NewCodeNotSingleton:
		'그 코드는 {name}의 코드로, Safe 싱글톤이 아니에요. Safe는 더 이상 Safe로 동작하지 않게 돼요.',
	NewCodeNone:
		'그 주소에는 코드가 없어요. 그 뒤로 Safe는 아무것도 실행하지 않고, Safe에 대한 호출은 아무 일도 하지 않게 돼요.',
	NewCodeUnknown:
		'그 코드({bytes}바이트)는 공개된 Safe 싱글톤 중 어느 것도 아니에요(safe-deployments, 코드 해시 기준).',
	NewCodeUnread: '그 코드를 읽지 못했어요({why}).',
	NewCodeNotRead: '그 코드는 읽지 않았어요.',
	SafeStateUnread:
		'Safe 상태를 읽지 못해서 Safe 자체의 execTransaction은 실행하지 않았어요. 사유: {reason}. 대신 호출을 에뮬레이션했어요(아래 참고). Safe의 확인 절차는 포함되지 않아요.',
	NotRunAsSafe:
		'{account} 계정은 Safe로 실행하지 않았어요. 이 계정은 {check|SafeCheckOwners:Safe처럼 소유자 목록을 돌려주지 않아요(getOwners)|SafeCheckThreshold:Safe처럼 필요 서명 수를 돌려주지 않아요(getThreshold)|SafeCheckNonce:Safe처럼 논스를 돌려주지 않아요(nonce)|SafeCheckHash:Safe처럼 트랜잭션 해시를 계산하지 않아요(getTransactionHash)}. 대신 호출을 에뮬레이션했어요(아래 참고).',
	AccountNotASafe:
		'{account} 계정은 {check|SafeCheckOwners:Safe처럼 소유자 목록을 돌려주지 않아요(getOwners)|SafeCheckThreshold:Safe처럼 필요 서명 수를 돌려주지 않아요(getThreshold)|SafeCheckNonce:Safe처럼 논스를 돌려주지 않아요(nonce)|SafeCheckHash:Safe처럼 트랜잭션 해시를 계산하지 않아요(getTransactionHash)}. 이 계정을 위해 서명한 Safe 트랜잭션은 이 계정이 Safe이거나 Safe처럼 동작할 때만 실행돼요. 아래 효과는 Safe가 호출한 것처럼 에뮬레이션한 결과이고, 실제로 일어난다는 뜻이 아니에요.',
	SimulationIncomplete: '{reason}. 일부 결과만 보여 주는 대신 아무것도 보여 주지 않아요.',
	EarlierNotApplied:
		'반영 안 됨: 블록 {block}에서 그 앞에 있는 트랜잭션 {n}건이 이 상태에 빠져 있음({reason}). 그 트랜잭션이 바꾼 내용은 여기 반영되지 않음',
	HandleOpsRunIncomplete: '실행이 끝나지 않음({why})',
	HandleOpsNoUserOperationEvent:
		'handleOps가 이 오퍼레이션에 대한 UserOperationEvent를 내보내지 않음',
	EntryPointRefuses: 'EntryPoint에서 거부함: {reason}',
	EntryPointRefusesWithRevert: 'EntryPoint에서 거부함: {reason}({inner})',
	EntryPointRefusesBundlerNotAllowed:
		'EntryPoint에서 거부함: {reason}(BundlerNotAllowed: 이 페이마스터는 허용한 번들러의 오퍼레이션만 받는데, 여기서 대신 쓴 번들러는 허용 목록에 없음)',
	HandleOpsReverts: 'handleOps 호출 실패({reason})',
	HandleOpsDidNotComplete: 'handleOps 호출이 끝나지 않음({outcome})',
	HandleOpsDidNotRun: 'handleOps가 실행되지 않음',
	RevertDecodedChannel:
		'실패(revert): 사용자 정의 오류 {signature}({selector}, 소스 출처에서 제공한 {contract} 컨트랙트의 ABI 기준)',
	RevertDecodedChannelArgs:
		'실패(revert): 사용자 정의 오류 {signature}({selector}, 소스 출처에서 제공한 {contract} 컨트랙트의 ABI 기준): {args}',
	RevertDecodedReproduced:
		'실패(revert): 사용자 정의 오류 {signature}({selector}, {contract} 컨트랙트의 재현된 소스 코드 ABI 기준)',
	RevertDecodedReproducedArgs:
		'실패(revert): 사용자 정의 오류 {signature}({selector}, {contract} 컨트랙트의 재현된 소스 코드 ABI 기준): {args}',
	DecodedCustomError: '{signature}: {contract} 컨트랙트의 사용자 정의 오류(ABI 정의 기준)',
	DecodedCustomErrorArgs:
		'{signature}({args}): {contract} 컨트랙트의 사용자 정의 오류(ABI 정의 기준)',
	RevertedIn: '{address}, 호출 깊이 {depth}(1은 호출된 컨트랙트 자체)',
	RevertedInRunning:
		'{code} 주소의 코드를 실행하는 {address}, 호출 깊이 {depth}(1은 호출된 컨트랙트 자체)',
	RevertNoReason: '사유 없음',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code}): {what}',
	RevertKnownCustom: '사용자 정의 오류 {error}({selector}, {whose}에서 정의), {bytes}바이트',
	RevertCustom: '사용자 정의 오류 {selector}({bytes}바이트)',
	RevertNotAnError: '오류 형식이 아닌 {bytes}바이트',
	CreatedNoCode: '생성됨, 코드 없음',
	CreatedWithCode: '생성됨: 코드 {bytes}바이트',
	CreatedThenDestroyed: '파기됨: 생성된 뒤 같은 트랜잭션에서 자신의 SELFDESTRUCT로 제거됨',
	CreatedThenUndone: '되돌려짐: 생성된 뒤 호출한 쪽에서 되돌림(revert)',
	NotCreatedReverts: '생성되지 않음: 초기화 코드가 실패함(revert)',
	NotCreatedHalts: '생성되지 않음: 초기화 코드가 중단됨({reason})',
	NotCreatedCollision: '생성되지 않음: 주소에 이미 코드나 논스가 있음(충돌)',
	NotCreatedNeverRuns: '생성되지 않음: 실행되지 않음({reason})',
	NotEveryCreationListed: '호출이 생성을 {n}건 시도해요. 처음 {max}건만 표시해요.',
	AccountCreatedWithImplementation:
		'이번 실행에서 계정이 생성되고, EIP-1967 구현 슬롯이 {implementation} 주소로 설정됨(빈 상태에서 처음 초기화한 것이며, 제어권 변경이 아님)',
	AccountImplementationChanges:
		'EIP-1967 구현 슬롯: {from} → {to}. 그 뒤로 계정은 그 주소의 코드를 실행하고, 그 코드가 계정을 누가 제어하는지와 계정이 가진 자산을 결정해요.',
	ModuleBecomesValidator:
		'{module} 모듈이 검증기(validator, ERC-7579)가 돼요. 소유자의 키처럼 계정의 오퍼레이션을 허가할 수 있어요.',
	ModuleBecomesExecutor:
		'{module} 모듈이 실행기(executor, ERC-7579)가 돼요. 소유자 없이도 계정이 무엇이든 호출하게 할 수 있어요.',
	ModuleInstalledFallback: '{module}: 폴백 핸들러(ERC-7579). 계정에 구현되지 않은 호출에 응답함',
	ModuleInstalledHook: '{module}: 훅(ERC-7579). 계정의 호출 전후에 실행되고, 호출을 거부할 수 있음',
	ModuleInstalledOther:
		'{module}: 모듈(ERC-7579). 할 수 있는 일은 모듈 유형에 따르는데, 이 유형은 ERC-7579에 정의되어 있지 않음',
	ModuleRemovedValidator: '{module}: 검증기(validator, ERC-7579)',
	ModuleRemovedExecutor: '{module}: 실행기(executor, ERC-7579)',
	ModuleRemovedFallback: '{module}: 폴백 핸들러(ERC-7579)',
	ModuleRemovedHook: '{module}: 훅(ERC-7579)',
	ModuleRemovedOther: '{module}: 모듈(ERC-7579)',
	AccountOwnerChanges:
		'계정에서 알린 소유자 변경: {from} → {to}(OwnershipTransferred). 새 소유자가 계정을 제어해요.',
	AuthorizationAppliedCleared:
		'적용됨: {who} 계정의 위임이 해제됨(그 블록 기준 논스와 코드가 허용함)',
	AuthorizationApplied:
		'적용됨: 그 뒤로 {who} 계정이 {to} 주소의 코드를 실행함(그 블록 기준 논스와 코드가 허용함)',
	AuthorizationNonceSender:
		'위임 서명의 논스: {nonce}. {who} 계정(보내는 계정)의 그 블록 기준 논스: {n}. 위임 서명이 적용되기 전에 자체 트랜잭션으로 {next}까지 올라가므로, 논스 {next}만 받아들여짐',
	AuthorizationNonceOther: '위임 서명의 논스: {nonce}. {who} 계정의 그 블록 기준 논스: {n}',
	AuthorizationNonceUnread:
		'위임 서명의 논스({nonce})가 그 블록 기준 {who} 계정의 논스와 다르거나, {who} 계정에 위임이 아닌 다른 코드가 있음(실행 결과 위임이 적용되지 않았고, 그 계정의 논스는 여기서 읽지 않음)',
	AuthorizationSkipped:
		'{to} 주소를 위임 대상으로 한 {who} 계정의 위임 서명을 이번 실행에서 프로토콜이 건너뛰었어요: {why}. 이 위임 서명으로는 계정이 위임되지 않고, 실행 결과도 그렇게 보여 줘요.',
	MaySpend:
		'이후 {spender} 주소가 언제든 {whose|AccountYours:내|AccountTheSenders:보낸 사람의|other:Safe의} 토큰을 {unlimited|true:{largest|true:한도 없이(uint{bits} 최댓값)|false:사실상 한도 없이(상한 {amount}: 최소 단위로 2^128 이상)}|false:최대 {amount}까지} 옮길 수 있게 돼요. 토큰: {token}. {whose|AccountYours:철회하기|AccountTheSenders:보낸 사람이 철회하기|other:Safe에서 철회하기} 전까지 유효해요(근거: {known}).',
	BecomesOperator:
		'{operator} 주소가 {token} 컬렉션에서 {whose|AccountYours:내가|AccountTheSenders:보낸 사람이|other:Safe가} 가진 모든 토큰의 오퍼레이터가 돼요. 지금 가진 것과 앞으로 가질 것 모두 해당돼요(근거: {known}).',
	MayMoveThroughPermit2:
		'이후 {spender} 주소가 Permit2를 통해 {whose|AccountYours:내|AccountTheSenders:보낸 사람의|other:Safe의} 토큰을 {unlimited|true:{largest|true:한도 없이(uint{bits} 최댓값)|false:사실상 한도 없이(상한 {amount}: 최소 단위로 2^128 이상)}|false:최대 {amount}까지} 옮길 수 있게 돼요. 토큰: {token}. {until|TimeNeverLargest:만료 설정: {until}. |other:기한({until})이 지나거나 }{whose|AccountYours:철회하기|AccountTheSenders:보낸 사람이 철회하기|other:Safe에서 철회하기} 전까지 유효해요(근거: {known}). Permit2는 {whose|AccountYours:내 계정이|AccountTheSenders:보낸 사람 계정이|other:Safe가} 그 토큰에서 Permit2를 승인해 둔 경우에만 토큰을 옮길 수 있어요.',
	StorageSafeSingleton:
		'Safe 프록시의 구현 컨트랙트(masterCopy). 공개된 소스 코드 기준 첫 번째 스토리지 변수',
	StorageSafeNonce: 'Safe의 논스(Safe 1.1.1부터 1.4.1까지는 슬롯 5에 저장)'
} satisfies Partial<Record<MsgKey, Template>>;
