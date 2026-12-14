/**
 * コアのメッセージ（レポート）：リクエストの形、署名の対象、EIP-7702の認可についての日本語。
 * `JA`（`../ja.ts`）に展開されます。
 */
import type { MsgKey, Template } from '../types.ts';

export const JA_REPORT = {
	EnvelopeReadAsTransaction: 'なし：{fields}があるため、トランザクションとして読み取りました',
	EnvelopeReadAsTypedData: 'なし：{fields}があるため、EIP-712の構造化データとして読み取りました',
	EnvelopeReadAsUserOperation:
		'なし：{fields}があるため、ERC-4337のユーザーオペレーションとして読み取りました',
	EnvelopeReadAsSafeExport:
		'なし：{fields}があるため、Safeトランザクション（Safeの画面から書き出された形式）として読み取りました',
	EnvelopeReadAsAuthorization: 'なし：{fields}があるため、EIP-7702の認可として読み取りました',
	EnvelopeReadAsAuthorizationList:
		'なし：{fields}があるため、認可1件からなるEIP-7702の認可リストとして読み取りました',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: '未設定',
	ByteCount: '{n}バイト',
	ByteCountSelector: '{bytes}（セレクタ{selector}）',
	BroadcastNotStated:
		'記載なし：トランザクションのオブジェクトだけでは、送信されるのか署名だけなのかわかりません',
	BroadcastYes: 'はい：署名してネットワークに送信されます',
	BroadcastNo: 'いいえ：署名だけです。受け取った人が後から送信できます',
	ToNoRecipient: 'なし（宛先のフィールドがありません）',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: 'このチェーンのネイティブコインで{amount}（小数点以下18桁）',
	AuthorizationDelegateOnEvery: 'すべてのチェーン（チェーンID 0）で{address}に委任',
	AuthorizationDelegateOnChain: 'チェーンID {id}で{address}に委任',
	AuthorizationDelegateOnUnstated: 'チェーンの記載なしで{address}に委任',
	AuthorizationClearOnEvery:
		'すべてのチェーン（チェーンID 0）でアカウントの委任を解除（ゼロアドレス）',
	AuthorizationClearOnChain: 'チェーンID {id}でアカウントの委任を解除（ゼロアドレス）',
	AuthorizationClearOnUnstated: 'チェーンの記載なしでアカウントの委任を解除（ゼロアドレス）',
	TxTypeNotStated: 'typeも、タイプ固有のフィールドもありません。ウォレットが決めます。',
	TxTypeFromGasPrice: '「type」または「gasPrice」から判断',
	TxTypeFromAccessList: '「type」または「accessList」から判断',
	TxTypeFromFeeFields: '「type」またはEIP-1559の手数料フィールドから判断',
	TxTypeFromBlobFields: '「type」またはblobのフィールドから判断',
	TxTypeFromAuthorizationList: '「type」または認可リストから判断',
	CallSummary: '宛先：{to}・送付額：{value}・コールデータ：{calldata}',
	TypedDataFlatV1: '型付きの値を階層なしで並べたリスト（v1）',
	SignerNotStated: '記載なし',
	ContentUtf8Text: 'UTF-8のテキスト',
	ContentBytesNotText: '文字として読めないバイト列（{bytes}）',
	TupleUnsigned: 'なし：このタプルはまだ署名されていません',
	SignatureIsAnothers:
		'タプルの署名から復元されるのは{who}で、署名を求められたアカウントではありません。この署名が委任するのは{who}のアカウントです。',
	SignedAuthorizationDoes:
		'署名すると、このタプルは、手にした人なら誰でもEIP-7702トランザクション（タイプ4）に含めて、どのアカウントからでも送信できる許可になります。送信されると、プロトコルが署名者のアカウントのコードを委任先のコードに設定し、別の認可で置き換えられるまで、そのコードがアカウントの資産すべてを管理します。',
	WhatAcceptsSignature:
		'メッセージへの署名を確認するのは、それを渡された側のコードやサービスです。リクエストにはどこに渡されるかが書かれていないため、何として受け入れられるかは判定できません。',
	WhereSignatureUsed:
		'メッセージへの署名は、本文にそう書かれていない限り、特定のサイト、コントラクト、チェーンに結び付きません。どこで使われるかは、リクエストからは判定できません。',
	SubmittedNotStated: '記載なし：オペレーションだけが貼り付けられています',
	SubmittedToBundler: 'eth_sendUserOperation（バンドラーのRPC）',
	SubmittedAsTypedData: 'オペレーションに対するEIP-712の署名',
	TreatedAsUserOperation:
		'プライマリタイプ{primary}は、ERC-4337のオペレーションに署名するための既知の形式（EntryPoint v0.8以降、またはSafeの4337モジュール）なので、オペレーションが何をするかで分類しています。この判断は、型の名前とフィールドだけに基づいています。',
	DeploysAccountYes: 'はい（initCode／factoryが設定されています）',
	DeploysAccountEip7702:
		'いいえ：initCodeがEIP-7702のマーカー（EntryPoint v0.8以降）なので、送信者はEIP-7702のアカウントです',
	DeploysAccountNo: 'いいえ',
	FactoryChoosesAccount:
		'EntryPointはファクトリーを呼び出し、ここに記載された送信者をそのとおりに作成するよう求めます。実際にそうなるかはファクトリーのコード次第で、下のシミュレーションでそのコードを実行します。',
	EntryPointCanonical:
		'このアドレスは、標準のEntryPointのデプロイ先と一致します。このチェーン上のこのアドレスにあるコントラクトがそのデプロイであることは、検証していません。',
	EntryPointUnrecognized:
		'{address}は、標準のEntryPointのデプロイ先（v0.6〜v0.9）のどれでもありません。オペレーションは、ここでは特定できていないコードで検証されます。',
	EntryPointNotStated: 'リクエストにEntryPointの記載がないため、バージョンは不明です。',
	AccountCallInterpretedByCode:
		'callDataの解釈はスマートアカウントのコード次第で、アカウントの実装によって異なります。その解釈が下に表示されるのは、ERC-7730のレジストリにそのアカウントの説明がある場合だけです。',
	BadChecksum:
		'{addresses}（{n}件）は大文字と小文字が混在していますが、EIP-55のチェックサムと一致しません。入力ミスや手作業での編集でこうなることがあります。アドレスは16進数の値として読み取っています。意図したアドレスかどうかは不明です。',
	DuplicateKeys:
		'{keys}（{n}件）は、構造化データのJSONの同じオブジェクト内で2回指定されています。パーサーはどちらか一方を採用する（多くは後のほう。ここでも同じ）ため、ページに表示される内容とウォレットが署名する内容が異なる可能性があります。',
	HiddenCharacters:
		'本文に{points}が含まれています。目に見えない文字や、表示の向きを逆にする文字のため、画面に表示される内容と署名される内容が異なる可能性があります。',
	NoteParamsSwapped:
		'署名者のアドレスとデータが、メソッドの仕様とは逆の順番になっています。ウォレットはこの順番も受け付けます。',
	NoteNoDomainSeparator:
		'eth_signTypedData v1の署名は、どのアプリ、コントラクト、チェーンにも結び付きません。同じフィールドを受け付けるアプリやコントラクトであれば、どれでもこの署名を受け入れます。',
	NoteDomainWithoutChainId:
		'この署名は特定のチェーンに結び付いていないため、ほかのチェーンで再利用される可能性があります。',
	NoteLooksLikeHash:
		'署名する32バイトは読める形ではありません。ハッシュだとすれば、トランザクションを含め、どんなもののハッシュでもありえます。',
	NoteBlindSigning:
		'eth_signは、リクエストからは意味を読み取れない32バイトへの署名を求めます。JSON-RPCの仕様とgethは、署名の前に"\\x19Ethereum Signed Message:\\n32"を付けます。一方でバイト列をそのまま署名するウォレットもあり、そうして署名された生のハッシュが、トランザクションのハッシュである可能性もあります。このウォレットがどちらの方式かも、このバイト列が何を許可するかも、リクエストからは判定できません。',
	NoteDelegatesAccount:
		'このトランザクションにはEIP-7702の認可が含まれています。プロトコルが適用する認可はそれぞれ、署名者のアカウントのコードを記載のコントラクトに設定し、以後そのコントラクトがアカウントの資産すべてを管理します。それぞれが適用されるかどうかは、各認可に記載しています。',
	AuthorizationNWouldBeSkipped:
		'認可{n}はプロトコルによってスキップされます（理由：{why}）。この認可による委任は発生しません。',
	AuthorizationWouldBeSkipped:
		'この認可はプロトコルによってスキップされます（理由：{why}）。この認可による委任は発生しません。',
	AuthorizationNUndetermined: '認可{n}：{why}。',
	AuthorizationUndetermined: '{why}。',
	TupleParityNot01: 'y parityが0でも1でもなく、{parity}である',
	TupleHighS: 's値が曲線の位数の上半分にあり、EIP-7702ではこれを受け付けない（EIP-2）',
	TupleRsOutOfRange: 'rまたはsがゼロか、曲線の位数以上である',
	TupleParityInvalid: 'y parityが0でも1でもない',
	TupleNoKey: '署名からどの鍵も復元できない',
	TupleIncomplete: '署名が不完全である（r、s、yParityがすべて必要）',
	TupleRsTooLong: 'rまたはsが32バイトに収まらない',
	TupleAddressInvalid: 'addressフィールドが有効なアドレスの形式ではない',
	TupleNoNonce:
		'署名の対象であるナンスがリクエストに記載されていないため、誰が署名したかを復元できない',
	TupleNonceTooLarge: 'ナンスが64ビットに収まらない',
	TupleNonceMax: 'ナンスが2^64 − 1であり、EIP-7702ではこれを受け付けない',
	TupleNoChainId:
		'署名の対象であるchainIdがリクエストに記載されていないため、誰が署名したかを復元できない',
	TupleOtherChain:
		'チェーンID {signed}向けに署名されているが、トランザクションはチェーンID {tx}向けである',
	TupleChainUnnamed:
		'チェーンID {signed}向けに署名されているが、トランザクションにはチェーンの記載がない',
	TupleNonceNotCurrent:
		'ナンス{signed}で署名されているが、ブロック{block}でのアカウントのナンスは{current}である：{sender|true:このトランザクションはそのアカウント自身が送るので、タプルには{need}が必要|false:タプルには{need}が必要}',
	SiweAccountNotSigner:
		'メッセージはサインインするアカウントとして{account}を挙げていますが、リクエストは{signer}に署名を求めています。署名は{signer}のものになり、別のアカウントを挙げたメッセージに対するものになります。',
	NoCodeSoNoGrant:
		'ブロック{block}では呼び出し先のアドレスにコードがないため、この呼び出しはそこで何も実行せず、何も許可せず、何も動かしません。データが指す関数として読むと、次のようになります：{reading}'
} satisfies Partial<Record<MsgKey, Template>>;
