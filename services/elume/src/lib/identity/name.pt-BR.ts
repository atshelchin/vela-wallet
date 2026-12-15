/**
 * Nomes de identidades (`name.ts`) em português do Brasil: o nome de um protocolo listado fica como
 * é, com o produto antes e o protocolo entre parênteses ("Universal Router v2 (Uniswap)"), porque
 * "da Uniswap" / "do Permit2" adivinharia o gênero do nome; a rede sem nome, pelo ID; e a frase
 * para o endereço de um protocolo listado numa rede que a listagem não cobre.
 */
import type { NameWords } from './name.ts';

export const NAMES_PT_BR = {
	chains: {},
	chain: 'rede {id}',
	// {chain} é o nome de uma rede ou "rede 5"; {what}, o nome de um protocolo: ambos depois de um
	// substantivo ou entre parênteses.
	sameAddress:
		'mesmo endereço que o contrato {what} tem em outra rede ({chain}); não foi confirmado que seja o mesmo contrato',
	protocols: [
		[/^Safe's (MultiSend(?:CallOnly)? [\d.]+)$/, 'ferramenta de lote do Safe ({a})'],
		[/^(.+)'s settlement$/, 'contrato de liquidação ({a})'],
		[/^(.+?)'s (.+)$/, '{b} ({a})']
	]
} satisfies NameWords;
