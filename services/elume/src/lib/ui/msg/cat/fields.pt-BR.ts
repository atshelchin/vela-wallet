/**
 * Mensagens do núcleo, campos (posição do estado, origem da ABI, listas, escopo do relatório), em
 * português do Brasil. Mesmo sentido do modelo do núcleo, mesmos slots. As posições de estado
 * (StatePos*) começam todas por "o estado …", porque entram depois de "sobre" nas frases de base
 * (basis.pt-BR.ts). Espalhado em `PT_BR` (`../pt-BR.ts`).
 */
import type { MsgKey, Template } from '../types.ts';

export const PT_BR_FIELDS = {
	StatePosFirst:
		'o estado logo antes da primeira transação (índice 0) do bloco {block}, ou seja, o estado após o bloco {parent} ({hash})',
	StatePosApplied:
		'o estado logo antes da transação nº {nth} (índice {index}) do bloco {block}, ou seja, o estado após o bloco {parent} ({hash}) com {index|one:{index} transação anterior do bloco já aplicada|many:{index} transações anteriores do bloco já aplicadas|other:{index} transações anteriores do bloco já aplicadas}',
	StatePosNotApplied:
		'o estado após o bloco {parent} ({hash}), sem {index|one:{index} transação anterior|many:{index} transações anteriores|other:{index} transações anteriores} do bloco {block} (a transação é a nº {nth}, índice {index})',
	StatePosRunIn: 'o estado após o bloco {parent} ({hash}), executado no bloco {block}',
	StatePosAfter: 'o estado após o bloco {parent} ({hash})',
	AbiNamesReproduced:
		'Os nomes da função e dos parâmetros vêm da ABI do código-fonte obtido de {channel}, compilado aqui e conferido com o código na rede, e não de um descritor de assinatura clara (Clear Signing).',
	AbiNamesReproducedVia:
		'Os nomes da função e dos parâmetros vêm da ABI (a da implementação {implementation}) do código-fonte obtido de {channel}, compilado aqui e conferido com o código na rede, e não de um descritor de assinatura clara (Clear Signing).',
	AbiNamesChannel:
		'Os nomes da função e dos parâmetros vêm da ABI que {channel} fornece, aceita com base apenas no que {channel} diz (sem compilação aqui), e não de um descritor de assinatura clara (Clear Signing).',
	AbiNamesChannelVia:
		'Os nomes da função e dos parâmetros vêm da ABI (a da implementação {implementation}) que {channel} fornece, aceita com base apenas no que {channel} diz (sem compilação aqui), e não de um descritor de assinatura clara (Clear Signing).',
	AbiTypesFromDatabase:
		'Os tipos da função vêm de um banco de assinaturas (4byte) que corresponde ao seletor: sem nomes de parâmetros, e outra função pode ter o mesmo seletor.',
	AbiFromListedCode:
		'A função vem da assinatura publicada de um contrato que o Elume lista, cujo código aqui corresponde ao registrado para ele.',
	AbiNotDecodedBecause: 'A chamada não foi decodificada: {why}.',
	NotDecodedCheckRunning: 'a análise do contrato ainda está em andamento',
	NotDecodedNoChain: 'nenhuma rede em que procurar o contrato',
	NotCheckedNoChain: 'nenhuma rede em que procurar',
	SourcesNotCheckedBecause: 'código-fonte não conferido: {why}',
	NotCheckedNoCode: 'não há código no endereço',
	NotCheckedUnreadable: 'não foi possível ler o código',
	NotCheckedDelegated:
		'uma conta delegada ao endereço {delegate} (o código dela é o designador de delegação 0xef0100…): o código-fonte do delegado está no cartão dele',
	NoDescriptorNoCode:
		'o endereço não tem código no bloco lido: nenhuma função é executada ali, então nenhum descritor lê a chamada',
	NoDescriptorNoneRegistered: 'não há descritor registrado para este contrato',
	ReportScope:
		'Isso é uma classificação, não uma análise de segurança. Ela identifica que tipo de assinatura é pedida, o que a solicitação contém literalmente, de onde vêm o código-fonte e a ABI do código chamado, quais são os argumentos da chamada segundo essa ABI, como um descritor ERC-7730 descreve a solicitação quando o registro tem um, e o que muda ao executá-la sobre o estado atual quando ela pode ser simulada. Uma simulação mostra o estado daquele bloco, não o estado da blockchain que a solicitação vai encontrar; por isso, uma lista de riscos vazia não significa que a solicitação seja segura.',
	ListLicenceNoneStated: 'nenhuma informada',
	ListLicenceNotStated: 'não informada',
	ListNoteFileNoLicence: 'o arquivo da lista não informa licença',
	ListNoteRepoNoLicence: 'o repositório não indica licença',
	ListNoteOfacNightly: 'gerada toda noite a partir da lista do Tesouro dos EUA',
	ListNoteFrozenSince: 'o arquivo de endereços não muda desde {month}',
	ListNoteUserAdded: 'adicionada nas suas configurações',
	ListNoneEnabled: 'nenhuma lista está ativada',
	ListsNoneOfLoaded: 'não consta em nenhuma das listas carregadas; não conferidas: {missing}',
	ListCouldNotLoad: 'não foi possível carregar a lista {title} ({why})',
	BasisTheChannel: 'o serviço',
	BasisCanonicalAddress:
		'o contrato verificador do domínio, lido na solicitação, está no endereço oficial de {name} (lista do Elume; não se confere aqui se o contrato neste endereço, nesta rede, é de fato {name})',
	BasisSafeTargetCode:
		'o código do destino, lido na blockchain, com hash calculado aqui e encontrado entre as implantações que o Safe publica (safe-deployments, cada uma conferida na rede principal); a operação da chamada lida na mensagem assinada',
	BasisPrecompileTable:
		'a tabela do Elume com as regras de cada rede (simulate/chains.rs): os pré-compilados do fork mais recente que a tabela registra para a rede, os do Ethereum segundo as especificações de execução desse fork (0x01–0x0a, os BLS12-381 da EIP-2537 em 0x0b–0x11, P256VERIFY em 0x100), com as mudanças próprias da rede; numa rede que a tabela não tem, só os nove originais',
	GapSourcifyFailed: 'Sourcify: {why}',
	GapBlockscoutFailed: 'Blockscout: {why}',
	CoversAuthorization:
		'a autorização para delegar ao endereço {delegate} na rede {chain}, nonce {nonce}',
	CoversUserOperation:
		'a operação de usuário, para o EntryPoint {entry_point} dela, na rede {chain}',
	DigestGapNoCalldata:
		'a chamada não leva dados (é uma simples transferência de valor): a ERC-8213 define um Calldata Digest só para dados de chamada não vazios',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'valor máximo de uint{bits}',
	ArgBytes: '{n|=0:{n} bytes|one:{n} byte|many:{n} bytes|other:{n} bytes}',
	ArgBytesMaybeCall:
		'{n|=0:{n} bytes|one:{n} byte|many:{n} bytes|other:{n} bytes}; começam com {selector}, que pode ser um seletor de função: talvez seja uma chamada, que não é decodificada aqui',
	ArgBytesReadBelow: '{n|=0:{n} bytes|one:{n} byte|many:{n} bytes|other:{n} bytes}; leitura abaixo',
	SchemaRouterPlan: 'Plano do Universal Router: comandos executados em ordem',
	ItemParts: '{parts}',
	ItemCallTo: 'chamada para {target}',
	ItemDelegatecallTo: 'delegatecall para {target}',
	ItemStaticcallTo: 'staticcall para {target}',
	ItemTheContractItself: 'o próprio contrato',
	ItemValueWei: 'valor de {wei} wei',
	ItemNoCalldata: 'sem dados da chamada: uma transferência simples',
	ItemCalldataTooShort:
		'{n|=0:{n} bytes|one:{n} byte|many:{n} bytes|other:{n} bytes} de dados da chamada: pouco demais para indicar uma função',
	ItemCallsSeeSection: 'chama {selector}; veja a seção “{section} › chamada {n}”',
	ItemMayFail: 'pode falhar sem reverter as demais',
	ItemInputDecoded: 'entrada decodificada com o formato do próprio comando',
	ItemSubPlan:
		'{n|one:um subplano de {n} comando, numerado como {number}.n|many:um subplano de {n} comandos, numerados como {number}.n|other:um subplano de {n} comandos, numerados como {number}.n}',
	ItemV4Actions: 'ações da V4: {actions}',
	ItemPositionManagerCall:
		'dados da chamada que o roteador envia ao gerenciador de posições dele, função {selector}',
	ItemPositionManagerData: 'dados da chamada que o roteador envia ao gerenciador de posições dele',
	ItemNotInterpreted: 'não interpretado',
	ItemDoesNotDecode: 'não foi possível decodificar a entrada',
	RowWarnAddressName: 'Não foi possível resolver o nome do endereço',
	RowWarnToken: 'Não foi possível identificar o token',
	RowWarnChain: 'Não foi possível obter as informações da rede',
	RowWarnTimestamp: 'Não foi possível interpretar o valor de data e hora',
	RowWarnNftCollection: 'Não foi possível obter o nome da coleção de NFTs',
	RowWarnBlockTimestamp: 'Não foi possível obter o horário do bloco',
	UntilAllowanceSpentOrRevoked: 'até a permissão ser usada por completo ou revogada',
	UntilRevoked: 'até ser revogada',
	UntilSpentOrRevoked: 'até ser usada por completo ou revogada',
	UntilAllowanceDoesNotExpire: 'a permissão em si não expira',
	UntilAnyTime: 'a qualquer momento',
	UntilNowAndLater: 'agora e no futuro',
	UntilRevokedBy:
		'{whose|AccountYours:até você revogá-la|AccountTheSenders:até o remetente revogá-la|other:até o Safe revogá-la}',
	ExplorerNotKnown: 'o Elume não conhece um explorador de blocos para esta rede',
	NotStated: 'não informado',
	ChainSkippedFormat:
		'o formato não é um dos que o Elume interpreta, ou não foi possível calcular o digest dele',
	ChainSkippedNoSigner:
		'a solicitação não indica o signatário, e estas leituras são sobre o estado dele',
	ChainSkippedNoChain:
		'a solicitação não indica a rede: informe um ID de rede acima e analise de novo',
	CreateByTheTransaction: 'CREATE pela própria transação, a partir de {creator}',
	CreateBy: 'CREATE por {creator}',
	Create2By: 'CREATE2 por {creator}, salt {salt}',
	CreationHow:
		'{scheme}; código de inicialização com {n|=0:{n} bytes|one:{n} byte|many:{n} bytes|other:{n} bytes}, keccak {hash}',
	CreationHowSends:
		'{scheme}; código de inicialização com {n|=0:{n} bytes|one:{n} byte|many:{n} bytes|other:{n} bytes}, keccak {hash}; envia {wei} wei',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;
