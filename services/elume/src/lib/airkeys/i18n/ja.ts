/** AirKeysパネルの文言、日本語（構成はen.tsを参照）。 */
import type { AirKeysStrings } from './en.ts';

export const airkeysJa = {
	title: 'AirKeysの署名リクエスト',
	digits: {
		label: 'スマートフォンの表示と照合',
		compare:
			'スマートフォンには、署名する内容の先頭の数桁が表示されます。両者は同じでなければなりません。',
		how: 'Elumeがここでリクエストから計算'
	},
	what: {
		safeTx: 'Safeトランザクション',
		typed: (type: string) => `型付きデータ：${type}`,
		message: 'メッセージ（personal_sign）',
		messageHex: 'メッセージ（バイト列。表示できるテキストではありません）',
		safe: 'Safe',
		contract: '検証コントラクト',
		chain: 'チェーン',
		chainHow: '署名されるchainIdから名付けたもの',
		safeTxHash: 'ダイジェストは、このトランザクションのsafeTxHashです。',
		safeTxHashHow:
			'Safe独自のトランザクションのハッシュ。コントラクトがSafe（v1.3.0以降）であることが前提で、ここでは確認していません'
	},
	signer: {
		label: (index: number) => `AirKeysアカウント#${index}で署名`,
		eoa: '通常のアカウント（EOA）',
		how: 'リクエストに書かれたもの。スマートフォンは、それがその番号の自分のアカウントである場合にのみ署名します'
	},
	proves: {
		title: '数字が同じであることが示すもの',
		yes: 'スマートフォンが署名しようとしているのは、Elumeがここで読んだデータです。',
		no: 'Elumeにはスマートフォンが見えないため、スマートフォンが撮影したのがこれと同じコードかどうかは分かりません。8桁は短い照合にすぎません。本気で狙う人なら、同じ数字で始まる別のデータを作れます。',
		not: 'この数字は、データが何をするかについては何も示しません。それは下のレポートが説明します。'
	},
	details: {
		title: 'ダイジェストとElumeが説明する内容',
		digest: 'ダイジェスト全体',
		typedHow: 'EIP-712：keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191：keccak256("\\x19Ethereum Signed Message:\\n" ‖ 長さ ‖ メッセージ)',
		copy: 'ダイジェストをコピー',
		id: 'リクエストID',
		checks: (method: string) =>
			`Elumeは以下で、これをこのアカウントからの${method}として説明します。そのリクエストから組み立て直すと、同じダイジェストになります。`,
		checksHow: 'エンジンに渡すリクエストからダイジェストを計算し直した結果',
		checksFailed:
			'Elumeがエンジンに渡すリクエストから組み立て直すと同じダイジェストにならないため、Elumeは説明しません。',
		threshold:
			'オーナー1人の署名では実行されません。十分な数のオーナー（しきい値）が署名すると、Safeが実行します。下のレポートは、可能な場合はオーナー、しきい値、nonceをチェーンから読みます。',
		request: 'エンジンに渡したリクエスト',
		below:
			'以下は、そのリクエストに対するElumeの通常のレポートです。各記述にはそれぞれのラベルが付いています。'
	},
	stopped: {
		head: 'これはAirKeysのリクエストですが、有効ではありません。スマートフォンは拒否します。',
		reason: '理由',
		rule: 'ElumeがここでAirKeysプロトコルのルールに従って確認しました。何も署名されないため、照合する数字はありません。',
		why: {
			too_large: 'リクエストが1 MiBを超えています。',
			not_json: 'リクエストがUTF-8の1つのJSONオブジェクトではありません。',
			member_twice: '同じオブジェクトに同じ名前のメンバーが2つあります。',
			bad_number:
				'2^53 − 1以下の整数ではないJSONの数値です（それより大きい数は文字列で書いてください）。',
			lone_surrogate: 'テキストに単独のサロゲートのエスケープがあり、これは文字ではありません。',
			null_field: 'nullのフィールドがあります。',
			version: '読み取るのはプロトコルのバージョン1（"airkeys": 1）だけです。',
			type: 'Elumeが読み取るのはAirKeysの"evm-sign"リクエストだけです。',
			unknown_field: 'プロトコルが定義していないフィールドです。',
			missing_field: 'プロトコルが必須とするフィールドがありません。',
			bad_id: 'idは、英字、数字、"_"、"-"からなる1〜64文字でなければなりません。',
			bad_from: '"from"は、"index"と"address"を持つオブジェクトでなければなりません。',
			bad_index: 'アカウント番号は0から2147483647までの整数でなければなりません。',
			bad_address: 'アドレスが、0xと40桁の16進数になっていません。',
			bad_checksum: 'アドレスの大文字と小文字が、EIP-55チェックサムと一致しません。',
			both_payloads:
				'"typedData"と"message"の両方があります。リクエストに含められるのはどちらか1つだけです。',
			no_payload: '"typedData"も"message"もありません。署名するものがありません。',
			bad_message:
				'メッセージは、0xと小文字の16進数（1バイトにつき2桁、1バイト以上）でなければなりません。',
			bad_typed_data: 'この型付きデータは、eth_signTypedData_v4と同じ方法でハッシュできません。'
		} as Record<string, string>
	},
	privacy:
		'このリクエストを読み、ダイジェストを計算する処理は、このページの中で行われます。リクエストはElumeのサーバーに送られません。何をするかを説明するときは、ほかのリクエストと同じくチェーンを読みます。',
	privacyLink: '何がどこに送られるか'
} satisfies AirKeysStrings;
