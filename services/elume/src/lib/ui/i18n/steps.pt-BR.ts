/**
 * As linhas de progresso do núcleo ("Reading the latest block…") e alguns valores frequentes, em
 * português do Brasil: `{}` é o valor do núcleo, colocado como está em `{0}`, `{1}`… Só quem escreve
 * a localidade pt-BR edita este arquivo (docs/locales.md).
 */
import type { StepWords } from './steps.ts';

export const STEPS_PT_BR = {
	lines: {
		'Reading the latest block…': 'Lendo o bloco mais recente…',
		'Reading the chain…': 'Lendo os dados da rede…',
		'Reading the code on chain…': 'Lendo o código na blockchain…',
		"Reading the implementation's code…": 'Lendo o código do contrato de implementação…',
		'Reading balances…': 'Lendo os saldos…',
		"Reading the moved tokens' balances before and after…":
			'Lendo os saldos dos tokens movimentados, antes e depois…',
		'Reading the ERC-7730 registry and rendering with its descriptor…':
			'Lendo o registro ERC-7730 e montando a exibição com o descritor…',
		"Asking CoW's API for the app data…": 'Consultando a API da CoW sobre o app data…',
		'Starting the simulation…': 'Iniciando a simulação…',
		'Simulating: round {}, {} state reads so far…':
			'Simulando: rodada {0}, leituras de estado até agora: {1}…',
		'Reading state: round {}, {} reads so far…':
			'Lendo o estado: rodada {0}, leituras até agora: {1}…',
		'Asking {} for verified sources…': 'Pedindo o código-fonte verificado ao serviço {0}…',
		'Asking {} for verified sources for the implementation…':
			'Pedindo ao serviço {0} o código-fonte verificado do contrato de implementação…',
		'Checking whether it is a proxy…': 'Conferindo se é um proxy…',
		'Looking up the selector on 4byte.sourcify.dev…': 'Procurando o seletor em 4byte.sourcify.dev…',
		'Looking up transaction {} on {}…': 'Procurando a transação {0} na rede {1}…',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'Procurando a transação {0} pelo relay do Elume nas redes que ele atende (total: {1}; já responderam: {2})…',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'Lendo o perfil do endereço {0} (rede, explorador de blocos, provedores)…',
		'Reading…': 'Lendo…',
		"of the chain's native coin (18 decimals)": 'na moeda nativa da rede (18 casas decimais)',
		none: 'não há',
		'not set': 'não definido'
	},
	compiling: 'Compilando o código-fonte do contrato no navegador…',
	nativeUnit: '{n} na moeda nativa da rede (18 casas decimais)'
} satisfies StepWords;
