/**
 * Mensagens do núcleo, relatório (envelope, transação, tupla EIP-7702, operação de usuário,
 * observações sobre a solicitação), em português do Brasil. Mesmo sentido do modelo do núcleo,
 * mesmos slots. As redes de uma autorização (Chain*) já trazem a preposição ("na rede {id}"),
 * porque só entram depois de um endereço. Espalhado em `PT_BR` (`../pt-BR.ts`).
 */
import type { MsgKey, Template } from '../types.ts';

export const PT_BR_REPORT = {
	EnvelopeReadAsTransaction: 'nenhum: lido como transação porque tem {fields}',
	EnvelopeReadAsTypedData: 'nenhum: lido como mensagem estruturada EIP-712 porque tem {fields}',
	EnvelopeReadAsUserOperation: 'nenhum: lido como operação de usuário ERC-4337 porque tem {fields}',
	EnvelopeReadAsSafeExport:
		'nenhum: lido como transação do Safe (no formato que a interface do Safe exporta) porque tem {fields}',
	EnvelopeReadAsAuthorization: 'nenhum: lido como autorização EIP-7702 porque tem {fields}',
	EnvelopeReadAsAuthorizationList:
		'nenhum: lido como lista de autorizações EIP-7702 com um item porque tem {fields}',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: 'não definido',
	ByteCount: '{n|=0:{n} bytes|one:{n} byte|many:{n} bytes|other:{n} bytes}',
	ByteCountSelector: '{bytes} (seletor {selector})',
	BroadcastNotStated:
		'não informado: um objeto de transação sozinho não diz se ela é enviada ou apenas assinada',
	BroadcastYes: 'sim: assinada e enviada para a rede',
	BroadcastNo: 'não: apenas assinada; quem a receber pode enviá-la depois',
	ToNoRecipient: 'nenhum (sem campo de destinatário)',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: '{amount} da moeda nativa da rede (18 casas decimais)',
	TxTypeNotStated: 'Sem tipo e sem campos próprios de um tipo: a carteira decide.',
	TxTypeFromGasPrice: 'Deduzido de “type” ou de “gasPrice”.',
	TxTypeFromAccessList: 'Deduzido de “type” ou de “accessList”.',
	TxTypeFromFeeFields: 'Deduzido de “type” ou dos campos de taxa da EIP-1559.',
	TxTypeFromBlobFields: 'Deduzido de “type” ou dos campos de blob.',
	TxTypeFromAuthorizationList: 'Deduzido de “type” ou da lista de autorizações.',
	CallSummary: 'para {to} · valor {value} · dados da chamada {calldata}',
	TypedDataFlatV1: 'uma lista simples de valores tipados (v1)',
	SignerNotStated: 'não informado',
	ContentUtf8Text: 'texto UTF-8',
	ContentBytesNotText: 'bytes que não formam texto legível, {bytes}',
	TupleUnsigned: 'nenhum: a tupla ainda não foi assinada',
	SignatureIsAnothers:
		'A assinatura da tupla recupera o endereço {who}, e não a conta que deveria assiná-la: ela delega a conta do endereço {who}.',
	SignedAuthorizationDoes:
		'Depois de assinada, esta tupla é uma autorização que qualquer pessoa que a tenha pode incluir numa transação EIP-7702 (tipo 4), enviada por qualquer conta: o protocolo então troca o código da conta do signatário pelo do delegado, e esse código controla tudo o que a conta tem, até que outra autorização o substitua.',
	WhatAcceptsSignature:
		'Uma assinatura de mensagem é validada pelo código ou serviço que a receber; a solicitação não diz qual, então não está determinado como ela será aceita.',
	WhereSignatureUsed:
		'Nada numa assinatura de mensagem a vincula a um site, contrato ou rede, a não ser o próprio texto dela; a solicitação não permite determinar onde ela será usada.',
	SubmittedNotStated: 'não informado: a operação foi colada sozinha',
	SubmittedToBundler: 'eth_sendUserOperation (RPC do bundler)',
	SubmittedAsTypedData: 'uma assinatura EIP-712 sobre a operação',
	TreatedAsUserOperation:
		'O tipo primário {primary} é um formato de assinatura conhecido para operações ERC-4337 (EntryPoint v0.8+ ou o módulo 4337 do Safe), então ele é classificado pelo que a operação faria. Isso se baseia apenas no nome e nos campos do tipo.',
	DeploysAccountYes: 'sim (initCode / factory definido)',
	DeploysAccountEip7702:
		'não: o initCode é o marcador da EIP-7702 (EntryPoint v0.8+), então o remetente é uma conta EIP-7702',
	DeploysAccountNo: 'não',
	FactoryChoosesAccount:
		'O EntryPoint chama a factory e exige que ela crie exatamente o remetente indicado aqui; se ela faz isso depende do código da factory, que a simulação abaixo executa.',
	EntryPointCanonical:
		'O endereço corresponde a uma implantação oficial do EntryPoint. Não se conferiu se o contrato neste endereço, nesta rede, é de fato essa implantação.',
	EntryPointUnrecognized:
		'O endereço {address} não é uma das implantações oficiais do EntryPoint (v0.6 a v0.9). A operação seria validada por um código que o Elume não identificou.',
	EntryPointNotStated: 'A solicitação não indica o EntryPoint, então a versão dele é desconhecida.',
	AccountCallInterpretedByCode:
		'O callData é interpretado pelo código da conta inteligente, que varia conforme a implementação da conta; ele só aparece abaixo se o registro ERC-7730 descrever essa conta.',
	BadChecksum:
		'{n|one:O endereço {addresses} está escrito|many:Os endereços {addresses} estão escritos|other:Os endereços {addresses} estão escritos} com maiúsculas e minúsculas que não formam o checksum EIP-55 {n|one:dele|many:deles|other:deles}: um erro de digitação ou uma edição manual pode causar isso. {n|one:O endereço é lido|many:Os endereços são lidos|other:Os endereços são lidos} pelos dígitos hexadecimais; não se sabe se {n|one:é o pretendido|many:são os pretendidos|other:são os pretendidos}.',
	DuplicateKeys:
		'{n|one:A chave {keys} aparece|many:As chaves {keys} aparecem|other:As chaves {keys} aparecem} duas vezes num mesmo objeto do JSON da mensagem estruturada. Os leitores de JSON ficam com uma das duas (a maioria com a última, como aqui), então o que uma página mostra e o que uma carteira assina podem ser diferentes.',
	HiddenCharacters:
		'O texto contém {points}: caracteres invisíveis ou que invertem a direção em que o texto aparece, então o que a tela mostra pode ser diferente do que é assinado.',
	NoteParamsSwapped:
		'O endereço do signatário e os dados estão invertidos em relação à especificação do método. As carteiras aceitam essa ordem, embora não seja a da especificação.',
	NoteNoDomainSeparator:
		'O eth_signTypedData v1 não vincula a assinatura a nenhum app, contrato ou rede: qualquer coisa que aceite estes campos aceitará esta assinatura.',
	NoteDomainWithoutChainId:
		'A assinatura não está vinculada a uma única rede e pode ser reaproveitada em outras.',
	NoteLooksLikeHash:
		'Os 32 bytes a assinar não são legíveis. Se forem um hash, pode ser o hash de qualquer coisa, inclusive de uma transação.',
	NoteBlindSigning:
		'O eth_sign pede a assinatura de 32 bytes cujo significado a solicitação não consegue mostrar. A especificação JSON-RPC e o geth acrescentam "\\x19Ethereum Signed Message:\\n32" antes de assinar; algumas carteiras assinam os bytes como estão, e um hash bruto assinado assim pode ser o de uma transação. A solicitação não permite determinar qual das duas coisas esta carteira faz, nem o que os bytes autorizam.',
	NoteDelegatesAccount:
		'A transação traz autorizações EIP-7702: cada uma que o protocolo aplica troca o código da conta do signatário dela pelo do contrato indicado, que passa a controlar tudo o que essa conta tem. Junto de cada uma, está indicado se ela se aplica.',
	AuthorizationNWouldBeSkipped:
		'A autorização {n} seria ignorada pelo protocolo: {why}. Nenhuma delegação resulta dela.',
	AuthorizationWouldBeSkipped:
		'A autorização seria ignorada pelo protocolo: {why}. Nenhuma delegação resulta dela.',
	AuthorizationNUndetermined: 'Autorização {n}: {why}.',
	AuthorizationUndetermined: '{why^}.',
	TupleParityNot01: 'a paridade y é {parity}, e não 0 ou 1',
	TupleHighS:
		'o valor s está na metade superior da ordem da curva, o que a EIP-7702 recusa (EIP-2)',
	TupleRsOutOfRange: 'o r ou o s é zero ou não é menor que a ordem da curva',
	TupleParityInvalid: 'a paridade y não é 0 nem 1',
	TupleNoKey: 'a assinatura não recupera nenhuma chave',
	TupleIncomplete: 'a assinatura está incompleta (são necessários r, s e yParity)',
	TupleRsTooLong: 'o r ou o s não cabe em 32 bytes',
	TupleAddressInvalid: 'o endereço dela não é um endereço válido',
	TupleNoNonce:
		'a solicitação não informa o nonce, que a assinatura cobre: não é possível recuperar quem assinou',
	TupleNonceTooLarge: 'o nonce não cabe em 64 bits',
	TupleNonceMax: 'o nonce é 2^64 − 1, o que a EIP-7702 recusa',
	TupleNoChainId:
		'a solicitação não informa o chainId, que a assinatura cobre: não é possível recuperar quem assinou',
	TupleOtherChain: 'ela foi assinada para a rede {signed}, e a transação é para a rede {tx}',
	TupleChainUnnamed: 'ela foi assinada para a rede {signed}, e a transação não indica rede',
	AuthorizationDelegateOnEvery: 'delegar ao endereço {address} em todas as redes (ID de rede 0)',
	AuthorizationDelegateOnChain: 'delegar ao endereço {address} na rede de ID {id}',
	AuthorizationDelegateOnUnstated: 'delegar ao endereço {address} em uma rede não informada',
	AuthorizationClearOnEvery:
		'remover a delegação da conta (endereço zero) em todas as redes (ID de rede 0)',
	AuthorizationClearOnChain: 'remover a delegação da conta (endereço zero) na rede de ID {id}',
	AuthorizationClearOnUnstated:
		'remover a delegação da conta (endereço zero) em uma rede não informada',
	TupleNonceNotCurrent:
		'ela foi assinada para o nonce {signed}, e o nonce da conta no bloco {block} é {current}: {sender|true:a própria conta envia esta transação, então a tupla precisa trazer {need}|false:a tupla precisa trazer {need}}',
	SiweAccountNotSigner:
		'A mensagem indica {account} como a conta que faz login, e a solicitação pede que {signer} a assine: a assinatura seria de {signer}, sobre uma mensagem que indica outra conta.',
	NoCodeSoNoGrant:
		'No bloco {block} não há código no endereço chamado, então a chamada não executa nada lá e não autoriza nem move nada. Lida pela função que os dados dela indicam, seria: {reading}'
} satisfies Partial<Record<MsgKey, Template>>;
