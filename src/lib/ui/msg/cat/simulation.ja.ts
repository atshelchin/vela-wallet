/**
 * コアのメッセージ（simulation）：各IDの日本語テンプレート。`JA`（`../ja.ts`）に展開されます。
 * シミュレーションの結果は事実としてではなく「今回の実行では」として述べ、チェーン上で起きることと
 * 区別します。理由として入る断片（{reason}、{why}）は普通体または体言止めで書いています。
 */
import type { MsgKey, Template } from '../types.ts';

export const JA_SIMULATION = {
	RunOutcomeReverts: 'リバート：{reason}',
	RunOutcomeHalts: '停止（{reason}）、ガスをすべて消費',
	RunOutcomeRefused: '実行前に拒否：{reason}',
	RunOutcomeApproximated: '{outcome}（近似）',
	ThroughEntryPointSucceeds:
		'handleOpsで実行：検証（アカウントと、あればペイマスターの検証。オペレーション自身の署名を使用）を通過し、アカウントの呼び出しは成功',
	ThroughEntryPointReverts: 'handleOpsで実行：検証は通過するが、アカウントの呼び出しはリバート',
	ThroughEntryPointRevertsBecause:
		'handleOpsで実行：検証は通過するが、アカウントの呼び出しはリバート（{reason}）',
	OperationCallFails:
		'EntryPointが検証を通すため、オペレーションはブロックに取り込まれて手数料を支払いますが、アカウントの呼び出しはリバートし、その影響は取り消されます。',
	OperationCallFailsBecause:
		'EntryPointが検証を通すため、オペレーションはブロックに取り込まれて手数料を支払いますが、アカウントの呼び出しはリバートし（{reason}）、その影響は取り消されます。',
	ValidationFailsHere:
		'ここでは通過しません（{why}）。以下のアカウントの呼び出しは、検証なしの近似として実行しています（バンドラーが用意するもの、つまりペイマスター、資金、アグリゲーターがないために、ここでは検証が失敗することがあります）',
	CallArgs: '{signature}：{args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:空|other:{n}件}',
	SimBlockUnread: 'ブロック{block}を読み取れなかった：{why}',
	SimLatestBlockUnread: '最新のブロックを読み取れなかった：{why}',
	SimTheBlockUnread: 'ブロックを読み取れなかった：{why}',
	SimParentBlockUnread: '親ブロックを読み取れなかった：{why}',
	SimNotRun: '未実行',
	SimTooManyRounds:
		'{n}回読み取った後もまだ状態が必要だったため、結果は不完全です。呼び出しが触れる範囲が広すぎて、ここではシミュレーションできません。',
	SimTooManyReads:
		'状態の読み取りが{n}件を超えて必要なため、結果は不完全です。ここでシミュレーションするには多すぎます',
	RpcAnsweredNotJson: '{method}がJSONではない応答を返した',
	RpcAnsweredNull: '{method}がnullを返した：ノードがそのデータを持っていない',
	FieldNotHexQuantity: '{what}が16進数の数量ではない',
	FieldTooLarge: '{what}が大きすぎる',
	FieldNotNBytes: '{what}が{n}バイトではない',
	SimCodeNotHex: 'コードが16進数ではない',
	SimStorageWordTooLong: 'ストレージのワードが32バイトを超えている',
	SimBlockHashOutOfRange: 'ブロック{block}は、BLOCKHASHが読み取れる直近256ブロックの範囲外',
	SimAncestorNotChained: '祖先のブロックが、固定したブロックにつながっていない',
	TraceNotAddress: 'トレース内の{key}がアドレスではない',
	TraceNotHex: 'トレース内の{v}が16進数ではない',
	TraceLongerThanWord: 'トレース内の{v}が1ワードより長い',
	TraceNonceNotCount: 'トレース内のナンスが数値ではない',
	TraceCodeNotHex: 'トレース内のコードが16進数ではない',
	TraceStorageNotString: 'トレース内のストレージの値が文字列ではない',
	TraceTxIndex: 'トランザクション{k}',
	TraceTxIndexHash: 'トランザクション{k}（{hash}）',
	TraceTxNotTraced: 'ノードが{tx}をトレースできなかった：{err}',
	TraceNotPrestateDiff: '{tx}のトレースがprestateの差分形式ではない',
	TraceInconsistentAccount:
		'トレースに食い違いがある：{tx}が{key}を、それより前のトランザクションが残したものとは異なるアカウントの状態から始めている',
	TraceInconsistentSlot:
		'トレースに食い違いがある：{tx}が{key}のスロット{slot}を、それより前のトランザクションが残したものとは異なる値から始めている',
	TraceNodeDidNotTrace: 'ノードがブロックをトレースしなかった（{why}）',
	TraceNotList: 'ブロックのトレースがリストではない',
	TraceIndexTooLarge: 'インデックスが大きすぎる',
	TraceTooShort:
		'ブロックのトレースにはトランザクションが{n}件しかなく、インデックス{index}のものがない',
	TraceOtherTxAtIndex:
		'ブロックのトレースのインデックス{index}にあるのは、このトランザクションではなく{hash}',
	PosTxOnOtherChain: 'トランザクション{hash}はチェーン{asked}ではなく、チェーン{chain}上にある',
	PosTxUnread: 'チェーン{chain}上でトランザクション{hash}を読み取れなかった：{why}',
	PosTxBlockHashNot32: 'トランザクションのブロックハッシュが32バイトではない',
	PosTxNotInBlockYet: 'トランザクション{hash}はまだブロックに含まれていない',
	PosTxBlockUnread: 'トランザクションのブロックを読み取れなかった：{why}',
	PosTxBlockNotRead: 'トランザクションのブロックが、読み取ったブロックではない',
	PosTxBlockNumberMismatch: 'トランザクションのブロック番号が、そのブロックの番号と一致しない',
	PositionJustBefore:
		'ブロック{block}の{nth}番目のトランザクション{tx}（インデックス{index}）の直前：ブロック{parent}の後の状態に、同じブロック内でそれより前のトランザクションを反映したもの',
	PositionJustBeforeOnChain:
		'チェーン{chain}のブロック{block}の{nth}番目のトランザクション{tx}（インデックス{index}）の直前：ブロック{parent}の後の状態に、同じブロック内でそれより前のトランザクションを反映したもの',
	PositionBlockStart:
		'トランザクション{tx}（ブロック{block}の{nth}番目、インデックス{index}）の直前ではなく、ブロック{parent}の後の状態：同じブロック内でそれより前にある{index}件のトランザクションは含みません',
	PositionBlockStartOnChain:
		'トランザクション{tx}（ブロック{block}の{nth}番目、インデックス{index}）の直前ではなく、チェーン{chain}のブロック{parent}の後の状態：同じブロック内でそれより前にある{index}件のトランザクションは含みません。',
	StateReadAtPosition:
		'{heading}。{rpc}が返したブロック{block}の状態（ハッシュ{hash}、証明なし）。読み取りはすべてこのハッシュに固定しています',
	StateReadAtBlock:
		'{rpc}が返したブロック{block}（ハッシュ{hash}、証明なし）。読み取りはすべてこのハッシュに固定しています。',
	EarlierApplied:
		'それより前の{n}件のトランザクションによる変更（アカウント{accounts}件、ストレージスロット{slots}件）を、その状態に重ねたもの：ブロック{block}についてのノード自身のトレース（debug_traceBlockByHash、prestateTracer）から取得し、各トランザクションの開始時の状態が、それより前のトランザクションが残した状態と一致することを確認しています。これらのトランザクション自体は、ここでは実行していません',
	RoundsPlain: '読み取り{n}回（状態{reads}件）',
	RoundsListed:
		'読み取り{n}回（状態{reads}件。うち{listed}件は、呼び出しのアクセスリストに含まれていたため最初に読み取りました。アクセスリストを得るための呼び出しは{by}にだけ送り、公開RPCには送っていません）',
	RoundsHinted:
		'読み取り{n}回（状態{reads}件。うち{hinted}件は、リクエストに書かれていたため先に読み取りました）。',
	RoundsListedHinted:
		'読み取り{n}回（状態{reads}件。うち{listed}件は、呼び出しのアクセスリストに含まれていたため最初に読み取りました。アクセスリストを得るための呼び出しは{by}にだけ送り、公開RPCには送っていません。また{hinted}件は、リクエストに書かれていたため先に読み取りました）',
	YourRpcOrElumes: '設定したRPCまたはElumeのRPC',
	RunInBlock: 'ブロック{run}として実行、ブロック{state}の後の状態（{time}）を使用、{rounds}',
	RunInBlockHeader:
		'ブロック{run}として、そのブロック自身のヘッダー（時刻、ガス上限、手数料の受取先）で実行、{state}を使用、{rounds}',
	TimeSameSecond: '時刻はそのブロックと同じ秒と仮定',
	TimeSecondsAfter: '時刻はそのブロックの{n}秒後と仮定',
	StateEarlierApplied: '同じブロック内でそれより前のトランザクションを反映した状態',
	StateEarlierNotApplied:
		'ブロック{block}の後の状態（同じブロック内でそれより前のトランザクションは反映していません）。',
	AnRpc: 'いずれかのRPC',
	ChainNotRead: '{reason}。不完全な結果は示さず、何も表示していません。',
	InconclusiveNoEffects: '{reason}。成功か失敗かを判定できないため、影響も表示していません。',
	InconclusiveUserOpCallFails:
		'この近似ではアカウントの呼び出しは失敗しますが、検証（validateUserOp）は実行していません。アカウントは検証で設定される状態に依存することがあり、メインネットから抽出したオペレーションでは、こうしたアカウントがここでは失敗しても、実際のオペレーションは成功していました。',
	InconclusiveFactoryCallFails:
		'この近似ではファクトリーの呼び出しが失敗します（実際のEntryPointならオペレーションを拒否します。AA13）。ただし、オペレーションの検証用ガス上限なしに、どの検証よりも前に実行したものなので、オペレーションが失敗することを示すものではありません',
	FactoryReturnedNoAddress:
		'ファクトリーはアドレスを返しませんでした。EntryPointはここで送信者アカウント{sender}を想定しています（チェーン上でもファクトリーが同じ動作をすれば、AA13またはAA14で拒否されます）。',
	FactoryReturnedOther:
		'ファクトリーが返したのは送信者アカウント{sender}ではなく{returned}でした。チェーン上でもファクトリーが同じ動作をすれば、実際のEntryPointはこれを拒否します（AA14）',
	FactoryCreatedNone:
		'今回の実行では、ファクトリーは送信者のアドレス{sender}にアカウントを作成しませんでした。アカウントがすでに存在する（その場合、実際のEntryPointはオペレーションを拒否します。AA10）か、ファクトリーが別の方法でデプロイする可能性があります。',
	FactoryCreatedNoCode:
		'ファクトリーは送信者アカウント{sender}をコードなしで作成しました。実際のEntryPointはこれを拒否します（AA15）',
	NonceNotCurrent:
		'リクエストのナンス{n}は、送信者の現在のナンス（RPCが返した値）ではありません。このトランザクションは送信者のほかのトランザクションの後でなければ実行できず、ナンス{n}がすでに使われていれば実行されることはありません。そのため、実際に実行されるときの状態でシミュレーションしたものではありません。',
	AtSenderCurrentNonce: '{address}（送信者の現在のナンスで）',
	CallDoesNotSucceed: '呼び出し{n}は成功しません（事実の項目を参照）。',
	RequestDoesNotSucceed: 'このリクエストは成功しません（事実の項目を参照）。',
	BatchAtomicRevertsWhole:
		'この一括実行はアトミック（すべて反映されるか、どれも反映されないか）のため、全体がリバートします。どの呼び出しも反映されません。',
	BatchTakenAsAtomic:
		'リクエストにアトミックかどうかの記載がないため、アトミックな一括実行とみなし、反映される変化は何も表示していません',
	BatchAtomicityNotStatedRun:
		'リクエストには、一括実行をアトミック（すべて反映されるか、どれも反映されないか）にする必要があるかどうかが書かれていません。アトミックでない形で実行すると、失敗する呼び出しより前の呼び出しは反映され、それより後の呼び出しも送信される可能性があります。',
	BatchNotAtomicCallsAfter:
		'この一括実行はアトミックではありません。呼び出し{n}より前の呼び出しは反映され（表示しています）、それより後の呼び出しを送信するかどうかはウォレット次第です。後の呼び出しはシミュレーションしていません。',
	SafeExecutionRevertsWhole:
		'Safeの実行全体がリバートします（Safe 1.3.0と1.4.1の規則では、safeTxGasとgasPriceがともに0の場合にこうなります：GS013。古いSafeでは異なる場合があります）。何も起きず、ナンスは未使用のままです。',
	SafeMarksFailed:
		'Safeはこのトランザクションを失敗として記録します（ExecutionFailure）。呼び出しの影響は取り消されますが、ナンスは使用済みになり、ガス代の払い戻しは行われます',
	SimulationCannotPromise:
		'リクエストがブロックに取り込まれるまでに、チェーンの状態（残高、価格、承認、先に処理されるほかのトランザクション）は変わることがあります。そのため、上の数値がシミュレーションした状態ではすべて正確であっても、実際の結果は異なる場合があります。',
	EventsAreTokensOwn:
		'トークンのイベントは、トークンのコントラクトが自由に発行するものです。balanceOf、symbol()、decimals()もそのコントラクト自身のコードによる応答で、コントラクトはどんなイベントでも発行でき、どんな値でも返せます。ネイティブコインの増減は、シミュレーションした状態そのものから得ています。',
	BalancesUnchanged:
		'{account}の残高に変化はありません。今回の実行では、ネイティブコインの残高も、読み取ったトークン残高（実行中のイベントに現れた各トークン）も変わりません。',
	EventsDifferByRounding:
		'{token}：イベントでは{holder}について{reported}と報告されていますが、balanceOfの変化は{read}です（差は{diff}、最小単位で{units}）。残高をシェアとして管理するトークンで生じる端数の差です。',
	EventsDisagreeWithBalance:
		'{token}：イベントでは{holder}について{reported}と報告されていますが、balanceOfの変化は{read}です。送付時に手数料を差し引くトークンやリベース型のトークンでは、このような差が生じます。発行したイベントどおりに動かないコントラクトでも同じです。観測された増減にはbalanceOfの値を使っています。',
	BalanceOfUnanswered:
		'{holder}についての{token}のbalanceOfが1ワードの値を返さないため、イベントを状態と照合できません。このトークンについてはイベントだけを表示しています。',
	KnownByAllowanceRead: '呼び出し後に読み取ったallowance()',
	KnownByApprovalEventOnly: 'Approvalイベントのみ：allowance()の応答なし',
	KnownByOperatorRead: '呼び出し後に読み取ったisApprovedForAll()',
	KnownByOperatorEventOnly: 'ApprovalForAllイベントのみ',
	KnownByPermit2Read: '呼び出し後に読み取ったPermit2のallowance()',
	KnownByPermit2EventOnly: 'Permit2のイベントのみ：allowance()の応答なし',
	MaySpend:
		'その後、{spender}は{whose|AccountYours:このアカウント|AccountTheSenders:送信者|other:Safe}の{token}を{unlimited|true:{largest|true:無制限に（uint{bits}の最大値）|false:事実上無制限に（最大{amount}：最小単位で2^128以上）}|false:最大{amount}}、いつでも使えるようになります。{whose|AccountYours:取り消す|AccountTheSenders:送信者が取り消す|other:Safeが取り消す}まで有効です（{known}）。',
	BecomesOperator:
		'{operator}は、{whose|AccountYours:このアカウント|AccountTheSenders:送信者|other:Safe}が{token}で保有するすべてのトークン（今ある分もこれから受け取る分も）のオペレーターになります（{known}）。',
	MayMoveThroughPermit2:
		'その後、{spender}はPermit2を通じて、{whose|AccountYours:このアカウント|AccountTheSenders:送信者|other:Safe}の{token}を{unlimited|true:{largest|true:無制限に（uint{bits}の最大値）|false:事実上無制限に（最大{amount}：最小単位で2^128以上）}|false:最大{amount}}動かせるようになります。{until|TimeNeverLargest:有効期限は{until}で、有効なのは|other:有効なのは{until}まで、またはそれより前に}{whose|AccountYours:取り消す|AccountTheSenders:送信者が取り消す|other:Safeが取り消す}までです（{known}）。Permit2がトークンを動かせるのは、{whose|AccountYours:このアカウント|AccountTheSenders:送信者のアカウント|other:Safe}がそのトークンでPermit2を承認している場合だけです。',
	MayTransferNft:
		'{approved}は{token}のトークン#{id}を送付できるようになります（Approvalイベント）。',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: '無制限（uint256の最大値）',
	MoveUnlimitedUint160: '無制限（uint160の最大値）',
	MoveUnlimitedInEffect: '{amount}：事実上無制限（最小単位で2^128以上）',
	MoveNftToken: 'トークン#{id}',
	MoveMultiOf: '#{id}を{n}個',
	MovePermit2Until: '{amount}{until|TimeNeverLargest:、有効期限：{until}|other:、{until}まで}',
	MoveAllGranted: 'すべてのトークン：承認',
	MoveAllRevoked: 'すべてのトークン：取り消し済み',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: '{token}のトークン',
	MoveAssetNftOf: '{token}のNFT',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: '{emitter}が発行した{event}',
	RowControlEventBefore: '{emitter}が発行した{event}（変更前：{before}）',
	RowControlEventAfter: '{emitter}が発行した{event}（変更後：{after}）',
	RowControlEventBeforeAfter: '{emitter}が発行した{event}（変更前：{before}、変更後：{after}）',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: '{rpc}が返したブロック{block}（{hash}）の状態',
	StateOfBlockAsReturned: '{rpc}が返したブロック{block}の状態（{hash}）',
	StateJustBeforeFirst: 'ブロック{block}の最初のトランザクション{tx}の直前の状態：{base}',
	StateJustBeforeApplied:
		'ブロック{block}のトランザクション{tx}の直前の状態：{base}に、それより前の{n}件のトランザクションによる変更を、ノードによるブロックのトレースから加えたもの',
	StateAtBlockStart:
		'トランザクション{tx}の直前ではなく、ブロック{block}の開始時点の状態：{base}。それより前の{n}件のトランザクションは含みません。',
	SafeHashDiffers:
		'Safeはこのトランザクションについて{computed}を計算しますが、署名されるのは{signed}です。この署名では、このSafeでこのトランザクションを実行できません（ドメイン、チェーン、バージョンのいずれかが異なります）。',
	SafeNonceUsed:
		'Safeのナンスは{nonce}です。このトランザクションのナンス{tx_nonce}はすでに使われているため、実行されることはありません。',
	SafeTooFewOwners:
		'Safeには所有者{threshold}人の確認が必要ですが、所有者は{owners}人しかいません。',
	OwnersThreshold: '所有者{owners}人のうち{threshold}人の確認が必要：{list}',
	OwnersThresholdVersion:
		'所有者{owners}人のうち{threshold}人の確認が必要（Safe {version}）：{list}',
	ExecutorIsOwner:
		'{executor}（署名者。実行者の代わりとして扱います）：所有者であるため、トランザクションを送信すること自体が本人の確認として数えられます。',
	ExecutorNotOwner:
		'{executor}（署名者。実行者の代わりとして扱います）：このSafeの所有者ではありません',
	SignerNotAnOwner:
		'{executor}はSafeの所有者に含まれないため、その署名は必要署名数に数えられません。以下の実行では、代わりに所有者{n}人が確認したと仮定しています。',
	NoOtherApprovalNeeded: 'ほかの確認は不要：必要署名数が1で、署名者が所有者です',
	ApprovalsAssumed:
		'今回の実行では、{owners}がこのトランザクションそのもの（そのハッシュ、つまり署名ダイジェスト）を確認したと仮定しています。そのためにSafeのapprovedHashesへ値を書き込み、Safeのほかの部分は変えていません（ハッシュの事前承認を使うときに消去するSafeでは、ここでも消去されます。その書き込みは変更として表示しません）。確認が足りなければ、Safeはこのトランザクションをまったく実行しません。どの所有者が確認しても動作は変わりません。ただし、ガードが確認者を調べる場合は別です。',
	SafeNonceNext: '{nonce}（Safeの次のナンス）：今すぐ実行できます',
	EarlierSafeTxsAssumed:
		'Safeのナンスは{nonce}で、このトランザクションのナンスはそれより{n}後です。そのため、その前に待機している{n}件のトランザクションが先に実行される必要があります。今回の実行ではSafeのナンスをこのトランザクションのものに設定し、ほかには何も仮定していません。それらのトランザクションによる変更はシミュレーションしていません。',
	GuardNoneByVersion: 'なし：このバージョンのSafeにはガードがありません',
	GuardRuns: '{guard}：呼び出しの前後に行うチェックは、このシミュレーションで実行しています。',
	GuardNoneSet: '設定なし',
	GuardNotRead:
		'読み取っていません（getStorageAtが応答しませんでした）。ガードがあれば、このシミュレーションでも実行されます。',
	SafeExecutesCallFails:
		'Safeはこのトランザクションを失敗として記録します（ExecutionFailure）。呼び出しの影響は取り消されますが、ナンスは使用済みになり、ガス代の払い戻しは行われます（下に表示）。',
	SafeRevertMeaning: '{revert}：{meaning}',
	SafeRevertNotOwnError:
		'{revert}（Safe自身のエラーではありません。ガードか、呼び出しそのものが拒否した可能性があります）',
	SafeWouldNotExecute:
		'execTransactionは{why}でリバートします。何も起きず、ナンスは未使用のままです。影響は表示していません。',
	SafeExecutionFailsHere:
		'ここでの実行では、execTransactionは{why}でリバートします。署名者が実行し、ETHを添えずに（execTransactionはpayableで、実行者が添えたETHは呼び出しに使えるSafeの資金になります）、この状態で実行した場合の結果です。別の実行者、ETHの添付、より多いガス、後の状態であれば成功することもあります。実際に起きる変化としては、何も表示していません。',
	SafeRefusedNothingSimulated: '{why}何もシミュレーションしておらず、影響も表示していません。',
	NothingSimulated: '何もシミュレーションしておらず、影響も表示していません。',
	RevocationAssumed:
		'リクエストに署名済みの委任の認可（EIP-7702）が含まれていないため、今回の実行では、送信者がこのチェーン向けに、アカウントの次のナンスで署名すると仮定しています。ゼロアドレスへの委任の認可はアカウントの委任を解除し、それ以降アカウントはコードを実行しません。ナンスやチェーンが違えば、委任はそのまま残ります。',
	SafeRefundAtZeroGasPrice:
		'このトランザクションはガス価格を設定しているため、Safeはガス代の払い戻しを支払い、そのためのコードもこのシミュレーションで実行されます。ただし、このシミュレーションではGASPRICEが0になります。ETHでの払い戻し（署名されたガス価格とトランザクションのガス価格の低い方で支払われます）は、ここでは何も支払われず、実際より低く表示されます。ガストークンでの払い戻しはチェーン上と同じように支払われます。',
	DelegatecallEmulated:
		'呼び出し先のコードを、この1回の呼び出しに限りSafe自身のコードの代わりに置いてSafeを呼び出すことで、Safeの権限で（Safeのアドレス、ストレージ、残高で）実行しています。実際の実行との違い：コードから見える呼び出し元は署名者（実行者の代わり）です。呼び出しの内側から読むSafe自身のコード（自身のアドレスへのEXTCODESIZE、EXTCODECOPY）は、ここでは呼び出し先のコードですが、チェーン上ではSafeプロキシのコードです。また、その前後で行われるSafeのチェック、ガード、払い戻しは実行していません。',
	SafeRefundNotSimulated:
		'このトランザクションはガス価格を設定しているため、実行するとSafeはガス代の払い戻しも支払います（最低額と受取人は上の署名の項目にあります）。この支払いは、ここに示す変更には含まれていません。',
	AccountDeploymentApproximated:
		'ファクトリーは、EntryPointのSenderCreator（EntryPointが最初に作るコントラクト。標準のEntryPointについてイーサリアムのメインネットで確認済みで、ほかのチェーンでは未確認）とみなした{caller}によって、データ付きで呼び出されます。そのためtx.originはこのコントラクトになり、検証用のガス上限は適用されません。結果にはEntryPoint自身のチェック（senderがまだ存在しないこと、ファクトリーがそれを作成してアドレスを返すこと）を適用します。そのいずれかに反する実行は、失敗ではなく判定できないものとして扱います。',
	AccountDeploymentApproximatedUnnamed:
		'ファクトリーは、EntryPointのSenderCreator（EntryPointが最初に作るコントラクト。標準のEntryPointについてイーサリアムのメインネットで確認済みで、ほかのチェーンでは未確認）とみなしたコントラクトによって、データ付きで呼び出されます。そのためtx.originはこのコントラクトになり、検証用のガス上限は適用されません。結果にはEntryPoint自身のチェック（senderがまだ存在しないこと、ファクトリーがそれを作成してアドレスを返すこと）を適用します。そのいずれかに反する実行は、失敗ではなく判定できないものとして扱います。',
	ExecuteUserOpCalled:
		'callDataがexecuteUserOpで始まるため、アカウントは、オペレーション全体と、EntryPointと同じ方法でElumeで計算したそのハッシュとともに呼び出されます。署名フィールドはリクエストのものです（まだ署名されていないオペレーションでは空です）。',
	ValidationNotRun:
		'アカウントのvalidateUserOp（署名、ナンス）と、EntryPointへの前払い（prefund）は実行しておらず、ペイマスターも実行していません。前払いによる残高の変化は表示していません。また、検証に失敗するオペレーションはそもそも実行されません。',
	BalancesTruncated:
		'残高が変わったトークン保有者の数が、シミュレーションで読み取るbalanceOfの上限（{n}件）を超えています。残りはイベントだけで表示しています。',
	AddressPublishedOf: '{address}（{name}の公開アドレス）',
	OwnersAdded: '{owners}を追加',
	OwnersRemoved: '{owners}を削除',
	OwnersCountChanges: '所有者を{from}人から{to}人に',
	ThresholdChanges: '必要な所有者の確認を{from}件から{to}件に',
	ModulesEnabled:
		'{modules}を有効化：モジュールは所有者の確認なしに、Safeから任意のトランザクションを実行できます。',
	ModulesDisabled: '{modules}を無効化',
	ModulesDuringRun:
		'{modules}（{n}件）を有効化し、終了前に再び無効化（SafeのEnabledModuleイベントとDisabledModuleイベント）：このトランザクションの実行中は、所有者の確認なしにSafeの代わりに操作できますが、終了後はできません。',
	GuardChanges:
		'{from}から{to}へ：ガードは所有者が実行するすべてのトランザクションを実行の前後に確認し、拒否できます',
	FallbackHandlerChanges:
		'{from}から{to}へ：Safe自身が実装していない呼び出し（EIP-1271の署名検証を含む）に応答するコントラクト',
	SingletonAtPublished: '{address}（{name}、公開アドレス）',
	SafeImplementationToSingleton:
		'{from}から{to}へ：コードのハッシュから、{name}のコードと特定しています。それ以降、SafeはSafeが公開しているそのバージョンのコードを実行し、所有者、必要署名数、モジュールはストレージの内容のまま変わりません。',
	SafeImplementationChanges:
		'Safeプロキシが実装コントラクトを保持するスロット0が、{from}から{to}に変わります。それ以降Safeはそのアドレスのコードを実行し、Safeを誰が管理し、何を保有するかはそのコードが決めます。{what}',
	NewCodeNotSingleton:
		'そのコードは{name}のもので、Safeのシングルトンではありません。SafeはSafeとしての機能を果たさなくなります。',
	NewCodeNone:
		'そのアドレスにはコードがありません。それ以降Safeは何も実行せず、Safeへの呼び出しは何もしなくなります。',
	NewCodeUnknown:
		'そのコード（{bytes}バイト）は、Safeが公開しているどのシングルトンとも一致しません（safe-deploymentsとコードハッシュで照合）。',
	NewCodeUnread: 'そのコードを読み取れませんでした（{why}）。',
	NewCodeNotRead: 'そのコードは読み取っていません。',
	SafeStateUnread:
		'Safeの状態を読み取れなかったため、Safe自身のexecTransactionは実行していません：{reason}。代わりに呼び出しをエミュレートしています（下記参照）。Safeのチェックは含まれていません。',
	NotRunAsSafe:
		'{account}はSafeとして実行していません。このアカウントは{check|SafeCheckOwners:Safeと同じようには所有者を返しません（getOwners）|SafeCheckThreshold:Safeと同じようには必要署名数を返しません（getThreshold）|SafeCheckNonce:Safeと同じようにはナンスを返しません（nonce）|SafeCheckHash:Safeと同じようにはトランザクションハッシュを計算しません（getTransactionHash）}。代わりに呼び出しをエミュレートしています（下記参照）。',
	AccountNotASafe:
		'{account}は{check|SafeCheckOwners:Safeと同じようには所有者を返しません（getOwners）|SafeCheckThreshold:Safeと同じようには必要署名数を返しません（getThreshold）|SafeCheckNonce:Safeと同じようにはナンスを返しません（nonce）|SafeCheckHash:Safeと同じようにはトランザクションハッシュを計算しません（getTransactionHash）}。このアカウント向けに署名されたSafeトランザクションは、それがSafeか、Safeと同じように動作する場合にだけ実行されます。以下の影響は、Safeが行ったものとして呼び出しをエミュレートした結果で、実際に起きることを示すものではありません。',
	SimulationIncomplete: '{reason}。部分的な結果は示さず、何も表示していません。',
	EarlierNotApplied:
		'反映していません：ブロック{block}内でそれより前にある{n}件のトランザクションが、この状態に含まれていません（{reason}）。それらが何を変えたとしても、ここには反映されません',
	HandleOpsRunIncomplete: '実行が完了しなかった（{why}）',
	HandleOpsNoUserOperationEvent:
		'handleOpsがこのオペレーションのUserOperationEventを発行しなかった',
	EntryPointRefuses: 'EntryPointが拒否：{reason}',
	EntryPointRefusesWithRevert: 'EntryPointが拒否：{reason}（{inner}）',
	EntryPointRefusesBundlerNotAllowed:
		'EntryPointが拒否：{reason}（BundlerNotAllowed：ペイマスターは許可したバンドラーからのオペレーションしか受け付けず、ここで代わりに使うバンドラーはそれに含まれません）。',
	HandleOpsReverts: 'handleOpsがリバート（{reason}）',
	HandleOpsDidNotComplete: 'handleOpsが完了しなかった（{outcome}）',
	HandleOpsDidNotRun: 'handleOpsは実行されなかった',
	RevertDecodedChannel:
		'リバート：カスタムエラー{signature}（{selector}。取得元が提供する{contract}のABIでの定義による）',
	RevertDecodedChannelArgs:
		'リバート：カスタムエラー{signature}（{selector}。取得元が提供する{contract}のABIでの定義による）：{args}',
	RevertDecodedReproduced:
		'リバート：カスタムエラー{signature}（{selector}。Elumeで再現した{contract}のソースコードのABIでの定義による）',
	RevertDecodedReproducedArgs:
		'リバート：カスタムエラー{signature}（{selector}。Elumeで再現した{contract}のソースコードのABIでの定義による）：{args}',
	DecodedCustomError: '{signature}：{contract}のABIが定義するカスタムエラー',
	DecodedCustomErrorArgs: '{signature}（{args}）：{contract}のABIが定義するカスタムエラー',
	RevertedIn: '{address}、呼び出しの深さ{depth}（1は呼び出し先のコントラクト自身）',
	RevertedInRunning:
		'{code}のコードを実行している{address}、呼び出しの深さ{depth}（1は呼び出し先のコントラクト自身）',
	RevertNoReason: '理由の記載なし',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code})：{what}',
	RevertKnownCustom: 'カスタムエラー{error}（{selector}、{whose}のもの）、{bytes}バイト',
	RevertCustom: 'カスタムエラー{selector}（{bytes}バイト）',
	RevertNotAnError: 'エラーではない{bytes}バイト',
	CreatedNoCode: '作成済み、コードなし',
	CreatedWithCode: '作成済み：コード{bytes}バイト',
	CreatedThenDestroyed: '破棄：作成された後、同じトランザクション内で自身のSELFDESTRUCTにより削除',
	CreatedThenUndone: '取り消し：作成された後、呼び出し元によってリバート',
	NotCreatedReverts: '未作成：初期化コードがリバート',
	NotCreatedHalts: '未作成：初期化コードが停止（{reason}）',
	NotCreatedCollision: '未作成：そのアドレスにはすでにコードかナンスがある（衝突）',
	NotCreatedNeverRuns: '未作成：実行されない（{reason}）',
	NotEveryCreationListed: '呼び出しは{n}件の作成を試みます。最初の{max}件を表示しています。',
	AccountCreatedWithImplementation:
		'今回の実行でアカウントが作成され、EIP-1967の実装スロットが{implementation}に設定されます（空の状態からの設定で、最初の初期化です。管理者の変更ではありません）。',
	AccountImplementationChanges:
		'EIP-1967の実装スロットが{from}から{to}に変わります。それ以降アカウントはそのアドレスのコードを実行し、アカウントを誰が管理し、何を保有するかはそのコードが決めます。',
	ModuleBecomesValidator:
		'{module}がバリデーター（ERC-7579）になります。所有者の鍵と同じように、アカウントの操作を許可できます。',
	ModuleBecomesExecutor:
		'{module}がエグゼキューター（ERC-7579）になります。所有者の関与なしに、アカウントに任意の呼び出しを実行させられます。',
	ModuleInstalledFallback:
		'{module}：フォールバックハンドラー（ERC-7579）。アカウントが実装していない呼び出しに応答します。',
	ModuleInstalledHook:
		'{module}：フック（ERC-7579）。アカウントの呼び出しの前後に実行され、呼び出しを拒否できます',
	ModuleInstalledOther:
		'{module}：モジュール（ERC-7579）。何ができるかはその種類で決まりますが、その種類はERC-7579が定義するものではありません。',
	ModuleRemovedValidator: '{module}：バリデーター（ERC-7579）',
	ModuleRemovedExecutor: '{module}：エグゼキューター（ERC-7579）',
	ModuleRemovedFallback: '{module}：フォールバックハンドラー（ERC-7579）',
	ModuleRemovedHook: '{module}：フック（ERC-7579）',
	ModuleRemovedOther: '{module}：モジュール（ERC-7579）',
	AccountOwnerChanges:
		'アカウントは、所有者が{from}から{to}に変わったと報告しています（OwnershipTransferred）。新しい所有者がアカウントを管理します。',
	AuthorizationAppliedCleared:
		'適用：{who}の委任は解除されます（そのブロック時点のナンスとコードで適用可能でした）',
	AuthorizationApplied:
		'適用：{who}はそれ以降{to}のコードを実行します（そのブロック時点のナンスとコードで適用可能でした）。',
	AuthorizationNonceSender:
		'認可のナンスは{nonce}で、{who}（送信者）のブロック時点のナンスは{n}です。認可が適用される前に、自身のトランザクションによって{next}に上がるため、受け付けられるのはナンス{next}だけです',
	AuthorizationNonceOther: '認可のナンスは{nonce}で、{who}のブロック時点のナンスは{n}です。',
	AuthorizationNonceUnread:
		'認可のナンス（{nonce}）がブロック時点の{who}のナンスと一致しないか、{who}が委任以外のコードを持っています（今回の実行では委任は適用されていません。このアカウントのナンスはここでは読み取っていません）',
	AuthorizationSkipped:
		'{who}が署名した{to}への委任の認可は、今回の実行ではプロトコルによってスキップされます（{why}）。この認可によってアカウントは委任されず、実行結果もそのとおりに示しています。',
	StorageSafeSingleton:
		'Safeプロキシの実装コントラクト（masterCopy）。公開されているソースコードでは最初のストレージ変数',
	StorageSafeNonce: 'Safeのナンス（Safe 1.1.1から1.4.1ではスロット5に保存）'
} satisfies Partial<Record<MsgKey, Template>>;
