/** SignThisパネルの文言、日本語（構成はen.tsを参照）。 */
import type { SignThisStrings } from './en.ts';

export const signthisJa = {
	title: 'SignThisの署名リクエスト',
	lede: 'Elumeは、SignThisの署名ページ自身のコードを使い、署名ページと同じ方法でこのリクエストをこのブラウザ内で読みました。',
	method: {
		get: '既存のパスキーで署名します',
		create: '新しいパスキーを作成します'
	},
	challenge: {
		label: 'Elumeがリクエストから計算したチャレンジ',
		compare: '署名ページに表示される指紋と照らし合わせてください。同じでなければなりません。',
		equal: 'リクエスト元が自分で計算したチャレンジ（expect）と一致します。',
		differs: 'リクエスト元が自分で計算したチャレンジ（expect）と一致しません。リクエスト元の値は',
		differsMeans:
			'署名ページはこのリクエストに「mismatch」と答え、何にも署名しません。以下はレシピに書かれている内容です。',
		how: 'SignThis自身のコードがここでリクエストから計算',
		copy: 'チャレンジをコピー',
		fingerprint: '指紋',
		fingerprintSha256: '指紋は、このチャレンジのSHA-256の先頭です。'
	},
	stopped: {
		malformed: '署名ページはこのリクエストを読めません。答えは「malformed」です。',
		unsupported: '署名ページはこのリクエストに対応していません。答えは「unsupported」です。',
		refused: '署名ページはこのリクエストに署名しません。答えは「refused」です。',
		reason: 'SignThisのコードが示す理由',
		rule: 'これはSignThis自身のルールで、SignThis自身のコードが適用しています。何も署名されないため、Elumeには照合するチャレンジも説明する内容もありません。',
		why: {
			hash_of_signed_message:
				'0x19で始まるデータのハッシュは、そのとおりに表示されるよう、EIP-712またはEIP-191のステップとして書く必要があります。',
			bad_operation: 'ある実行のoperationが0（call）でも1（delegatecall）でもありません。',
			delegatecall_target:
				'SignThisのリスト（MultiSend、MultiSendCallOnly）にないアドレスへのdelegatecallです。アカウントをそのアドレスのコードに委ねることになります。',
			delegatecall_data:
				'dataが正しい形式のmultiSendではないdelegatecallです。署名ページはすべての項目を読める必要があります。',
			delegatecall_in_batch: 'バッチの項目そのものがdelegatecallです。',
			no_expiry: 'validUntilが0のSafeOpです。その署名は永久に有効になります。',
			too_large: 'リクエストが1 MiBを超えています。署名ページが読み取れる上限です。'
		} as Record<string, string>
	},
	rp: {
		label: 'リクエスト元が想定するrpId',
		note: 'これを確認できるのは署名ページだけです。Elumeは確認しません。'
	},
	facts: {
		amount: '金額（トークン単位）',
		noLimit: '（上限なし）',
		tokenHow:
			'SignThisのコードが、署名されるチェーンとトークンアドレスから、SignThis内蔵のトークン表で算出（Elumeのトークンリストとは別のもの。下のレポートはElumeのリストを使います）',
		coinHow: 'チェーンのネイティブ通貨での金額。通貨名はSignThis内蔵の表によるもの',
		networkHow: '署名されるチェーンIDから、SignThis内蔵のネットワーク表で名付けたもの'
	},
	differ: {
		says: (said: string, signed: string) =>
			`リクエスト元は${said}と言っています。署名される内容は${signed}です。`,
		title: '署名される内容と異なります',
		how: 'SignThis自身のコードが検出。明らかな違いを指摘するだけで、主張が正しいとは決して言いません'
	},
	read: {
		title: '署名される内容',
		forAccount: (kind: string) => `このアカウントのための署名（形式：${kind}）`,
		chain: 'チェーン',
		module: 'Safe 4337モジュール（検証コントラクト）',
		entryPoint: 'EntryPoint',
		multisig: '承認されるトランザクションのマルチシグ',
		calls: 'アカウントが実行する内容',
		message: 'メッセージ',
		messageHex: 'メッセージのバイト列（表示できるテキストではありません）',
		typed: (type: string) => `型付きデータ：${type}`,
		text: 'チャレンジはこのテキストそのもので、そのまま署名されます',
		values:
			'SignThisはこのレシピに構造を認識しませんでした。すべての値は「すべての値」にあります。',
		send: (value: string) => `${value} weiを送ります`,
		to: '送り先',
		token: 'トークンコントラクト',
		value: '金額（wei）',
		unread: (bytes: number) => `SignThisが読めない${bytes}バイトのデータを伴う呼び出し`,
		opaque: '不透明：内容を隠している可能性があります',
		batch: (n: number) => `${n}件の呼び出しのバッチ`,
		delegate: (name: string) => `${name}へのdelegatecallで実行`,
		executes: 'このアカウントが実行します：',
		controls: 'アカウントを管理する者が変わります',
		refund: 'ガス代の払い戻しがあります（gasPriceが0より大きい）',
		fee: 'ネットワーク手数料の上限（wei）',
		feeNote:
			'署名されたガス上限とmaxFeePerGasから計算：(verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas。',
		paymaster:
			'paymasterが指定されています（paymasterAndDataが空ではありません）。手数料はpaymasterが支払う場合があります。',
		validUntil: '有効期限',
		validAfter: '有効開始',
		deploys: (bytes: number) =>
			`initCodeが空ではありません（${bytes}バイト）。この操作はまずアカウントをデプロイします。`,
		byDelegatecall: 'delegatecallで',
		found: 'SignThisが、ハッシュされる値の中から見つけたものです。',
		sender: '送信者（アカウント）',
		entryPointVersion: (v: string) => `EntryPoint（v${v}）`,
		creation: {
			title: 'まずアカウントを作成します',
			factory: 'ファクトリー',
			singleton: '実装（singleton）',
			owners: 'オーナー',
			threshold: 'しきい値',
			fallbackHandler: 'フォールバックハンドラー',
			setup: 'その後setupがdelegatecallで実行します：',
			payment: '作成の支払い'
		},
		claims: 'リクエスト元の主張（署名されません）',
		name: '新しいパスキーの名前',
		all: (values: number, opaque: number) =>
			opaque === 0
				? `すべての値（${values}件）`
				: `すべての値（${values}件、うち不透明${opaque}件）`
	},
	source: {
		signed: '署名対象',
		signedMeans: '署名される内容の一部：名前や値を変えると、コントラクトが拒否する署名になります',
		page: '算出',
		pageMeans: 'SignThisのコードが署名されるバイト列から算出',
		requester: 'リクエスト元の主張',
		requesterMeans: 'リクエスト元がそう言っているだけで、署名されず、確認もできません'
	},
	derived: {
		title: 'Elumeが以下で説明する内容',
		'safe-op': (n: number) =>
			n === 1
				? 'この操作が実行されるときにSafeが行う呼び出し。Safeのアドレスから、そのチェーンで送られます。'
				: `この操作が実行されるときにSafeが順に行う${n}件の呼び出し。Safeのアドレスから、そのチェーンで、分割できない1つのバッチとして送られます。`,
		'safe-op-whole':
			'操作全体：エンジンはSafeOpをこのアカウントのERC-4337ユーザーオペレーションとして読みます。',
		'user-op': (n: number) =>
			n === 1
				? 'このユーザーオペレーションが実行されるときにアカウントが行う呼び出し。アカウントのアドレスから、そのチェーンで送られます。'
				: `このユーザーオペレーションが実行されるときにアカウントが順に行う${n}件の呼び出し。アカウントのアドレスから、そのチェーンで、分割できない1つのバッチとして送られます。`,
		'user-op-whole':
			'ユーザーオペレーション全体：エンジンはこれをこのアカウントのERC-4337ユーザーオペレーションとして読みます。',
		creation:
			'これらのオーナー、しきい値、ファクトリー、setupは、署名されるinitCodeがエンコードしている内容そのものです。',
		creationAddress:
			'ファクトリーがSafeOpのSafeのアドレスにアカウントを作成するかどうかは、ここでは確認していません。',
		creationSetup:
			'setupのdelegatecallが新しいアカウントに何をするかは、ここでは実行も説明もしていません。',
		attributed: (v: string) =>
			`送信者とチェーンは、ハッシュされる値のうち、EntryPoint v${v}がユーザーオペレーションでそれらを置く位置の値です。リクエストのほかの部分はそれらを示していません。`,
		executesAccount:
			'アカウントがこれらの呼び出しを行うことは、一般的な実装（Coinbase Smart Wallet、ERC-7579アカウント）でのexecute関数の動作に基づきます。アカウントのコードはここでは確認していません。',
		atomicAccount:
			'アカウントのバッチ関数は、1つでも失敗するとすべての呼び出しを取り消すものとみなし、エンジンには分割できない1つのバッチとして渡します。アカウントのコードはここでは確認していません。',
		runAccount:
			'レポートは、アカウントが直接送ったものとして呼び出しを実行します。EntryPointやアカウントの検証（パスキーの署名、nonce）は実行しないため、この操作が受け付けられるかどうかは分かりません。',
		'safe-tx':
			'Safeトランザクションそのもの：エンジンはSafe自身のexecTransactionを通して実行します。',
		message: 'Safeが署名するメッセージ。Safeのpersonal_signリクエストとして読みます。',
		'typed-data':
			'Safeが署名する型付きデータ。Safeのeth_signTypedData_v4リクエストとして読みます。',
		approval:
			'この署名が承認するマルチシグのトランザクション。メンバーアカウントのeth_signTypedData_v4リクエストとして読みます。',
		checks:
			'エンジンに渡す内容からリクエストを組み立て直すと、同じチャレンジになります。エンジンが読むのは署名される内容そのものです。',
		checksFailed:
			'エンジンに渡す内容からリクエストを組み立て直すと同じチャレンジにならないため、Elumeは説明しません。',
		checksHow: 'エンジンに渡すリクエストからチャレンジを計算し直した結果',
		executes:
			'Safeがこれらの呼び出しを行うことは、Safe4337Moduleのコードに基づきます。executeUserOpはSafeにその呼び出しを実行させ、MultiSendへのdelegatecallは各項目をSafeからの呼び出しとして実行します。検証コントラクトのアドレスにあるモジュールは、ここでは確認していません。',
		erc1271:
			'これがSafe自身の署名（ERC-1271）として扱われることは、Safeのフォールバックハンドラー（CompatibilityFallbackHandler）に基づきます。ここでは確認していません。',
		approves:
			'これがメンバーの承認として扱われることは、マルチシグがこのトランザクションのデータに対してメンバーのisValidSignatureでコントラクト署名を確認することに基づきます。ここでは確認していません。',
		signer:
			'リクエストには、どのオーナーが署名するかが書かれていません。エンジンには署名者としてSafe自身のアドレスを渡すため、実行に必要な承認は仮定になります（どれかはレポートに示されます）。',
		atomic:
			'MultiSendは項目を順に実行し、1つでも失敗するとすべて取り消します。エンジンには分割できない1つのバッチとして渡します。',
		limitsTitle: '以下のレポートでは分からないこと',
		run: 'レポートは、Safeが直接送ったものとして呼び出しを実行します。EntryPoint、モジュール、アカウントの検証（パスキーの署名、nonce）は実行しないため、この操作が受け付けられるかどうかは分かりません。',
		gas: 'paymasterは指定されていません。ERC-4337では、ネットワーク手数料はアカウントが支払い、上限は上記の値です。レポートの実行では手数料は引かれません。',
		gasPaymaster:
			'paymasterが指定されています。ネットワーク手数料はアカウントではなくpaymasterが支払う場合があります。Elumeはpaymasterを読まず、確認もしません。',
		window:
			'EntryPointは、署名された有効期間内でのみこの操作を受け付けます。レポートの実行では有効期間を考慮しません。',
		undeployed:
			'アカウントはまずinitCodeでデプロイされます。レポートの実行ではデプロイせず、現在のチェーン上の状態のアドレスから呼び出しを送ります。',
		userOp: 'SafeOpをユーザーオペレーションとして説明する',
		calls: 'Safeが行う呼び出しとして説明する',
		userOpAccount: 'ユーザーオペレーションとして説明する',
		callsAccount: 'アカウントが行う呼び出しとして説明する',
		request: 'エンジンに渡したリクエスト',
		below:
			'以下は、そのリクエストに対するElumeの通常のレポートです。各記述にはそれぞれのラベルが付いています。'
	},
	none: {
		text: 'このチャレンジは、サインインや証明用のナンスなどのテキストです。Elumeは署名される内容を示せますが、サイトやコントラクトがそれで何をするかは分かりません。',
		create:
			'新しいパスキーです。認証器は鍵を証明するときにこのチャレンジを記録しますが、これはどのトランザクションも承認しません。Elumeのエンジンが説明する内容はありません。',
		unattributed:
			'SignThisはハッシュされる内容の中に呼び出しを見つけましたが、どのアカウントがどのチェーンで行うのかを定めるものはリクエストにありません。Elumeは署名される内容を示し、これらの呼び出しをどのアカウントにも帰属させません。',
		other:
			'Elumeは署名される内容を示せますが、コントラクトがそれで何をするかは分かりません。SignThisはこのレシピにトランザクション、メッセージ、型付きデータを認識しませんでした。'
	},
	privacy:
		'このリクエストを読み、チャレンジを計算する処理は、このページの中で行われます。リクエストはElumeのサーバーに送られません（リンクでは#の後ろに入っており、ブラウザはアドレスのこの部分を送りません）。何をするかを説明するときは、ほかのリクエストと同じくチェーンを読みます。呼び出しとそのアドレスは、RPCノード（既定ではElumeのリレー）と公開レジストリに送られます。',
	privacyLink: '何がどこに送られるか'
} satisfies SignThisStrings;
