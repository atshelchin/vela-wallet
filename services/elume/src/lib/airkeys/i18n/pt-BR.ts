/** Textos do painel do AirKeys, português do Brasil (estrutura: ver en.ts). */
import type { AirKeysStrings } from './en.ts';

export const airkeysPtBr = {
	title: 'Uma solicitação de assinatura do AirKeys',
	digits: {
		label: 'Compare com o seu celular',
		compare: 'O celular mostra os primeiros dígitos do que ele assina. Eles precisam ser iguais.',
		how: 'calculado aqui pelo Elume a partir da solicitação'
	},
	what: {
		safeTx: 'Uma transação da Safe',
		typed: (type: string) => `Dados tipados: ${type}`,
		message: 'Uma mensagem (personal_sign)',
		messageHex: 'Uma mensagem, em bytes (não é texto imprimível)',
		safe: 'Safe',
		contract: 'Contrato verificador',
		chain: 'Rede',
		chainHow: 'nomeada a partir do chainId assinado',
		safeTxHash: 'O digest é o safeTxHash desta transação.',
		safeTxHashHow:
			'o hash da própria Safe para uma transação; depende de o contrato ser uma Safe (v1.3.0 ou posterior), o que não é conferido aqui'
	},
	signer: {
		label: (index: number) => `Assina com a conta #${index} do AirKeys`,
		eoa: 'uma conta comum (EOA)',
		how: 'a solicitação a indica; o celular só assina se for a sua própria conta nesse número'
	},
	proves: {
		title: 'O que os mesmos dígitos provam',
		yes: 'O celular está prestes a assinar os dados que o Elume leu aqui.',
		no: 'O Elume não consegue ver o celular, então não pode saber se o celular escaneou este mesmo código. Oito dígitos são uma conferência curta: alguém determinado poderia criar outros dados que começam com eles.',
		not: 'Os dígitos não dizem nada sobre o que os dados fazem. O relatório abaixo explica isso.'
	},
	details: {
		title: 'O digest e o que o Elume explica',
		digest: 'O digest completo',
		typedHow: 'EIP-712: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191: keccak256("\\x19Ethereum Signed Message:\\n" ‖ comprimento ‖ mensagem)',
		copy: 'Copiar o digest',
		id: 'ID da solicitação',
		checks: (method: string) =>
			`Abaixo, o Elume a explica como ${method} desta conta. Reconstruindo essa solicitação, o digest é o mesmo.`,
		checksHow: 'o digest calculado de novo a partir da solicitação do mecanismo',
		checksFailed:
			'Reconstruindo a solicitação que o Elume daria ao seu mecanismo, o digest não é o mesmo, então o Elume não a explica.',
		threshold:
			'A assinatura de um só proprietário não a executa. A Safe a executa quando proprietários suficientes (o seu limite) tiverem assinado. O relatório abaixo lê da rede os proprietários, o limite e o nonce quando consegue.',
		request: 'A solicitação dada ao mecanismo',
		below:
			'Abaixo está o relatório habitual do Elume para essa solicitação. Cada afirmação tem o seu próprio rótulo.'
	},
	stopped: {
		head: 'Esta é uma solicitação do AirKeys, mas não é válida. O celular a recusa.',
		reason: 'Motivo',
		rule: 'Conferido aqui pelo Elume, pelas regras do protocolo AirKeys. Nada é assinado, então não há dígitos para comparar.',
		why: {
			too_large: 'A solicitação tem mais de 1 MiB.',
			not_json: 'A solicitação não é um único objeto JSON em UTF-8.',
			member_twice: 'Um objeto tem o mesmo membro duas vezes.',
			bad_number:
				'Um número JSON que não é um inteiro de até 2^53 − 1 (escreva um maior como string).',
			lone_surrogate: 'Um texto tem um escape de surrogate isolado, que não é um caractere.',
			null_field: 'Um campo é null.',
			version: 'Só a versão 1 do protocolo ("airkeys": 1) é lida.',
			type: 'O Elume lê apenas solicitações "evm-sign" do AirKeys.',
			unknown_field: 'Um campo que o protocolo não define.',
			missing_field: 'Falta um campo que o protocolo exige.',
			bad_id: 'O id precisa ter de 1 a 64 letras, dígitos, "_" ou "-".',
			bad_from: '"from" precisa ser um objeto com "index" e "address".',
			bad_index: 'O número da conta precisa ser um inteiro de 0 a 2147483647.',
			bad_address: 'O endereço não é 0x seguido de 40 dígitos hexadecimais.',
			bad_checksum: 'As maiúsculas e minúsculas do endereço não batem com o seu checksum EIP-55.',
			both_payloads: 'Há "typedData" e "message": uma solicitação traz exatamente um.',
			no_payload: 'Não há "typedData" nem "message": não há nada para assinar.',
			bad_message:
				'A mensagem precisa ser 0x e hexadecimal em minúsculas, dois dígitos por byte, pelo menos um byte.',
			bad_typed_data:
				'Os dados tipados não podem ser hasheados como o eth_signTypedData_v4 os hasheia.'
		} as Record<string, string>
	},
	privacy:
		'Ler esta solicitação e calcular o seu digest acontece nesta página: a solicitação não é enviada ao servidor do Elume. Para explicar o que ela faz, o Elume lê a rede como em qualquer solicitação.',
	privacyLink: 'O que é enviado, e para onde'
} satisfies AirKeysStrings;
