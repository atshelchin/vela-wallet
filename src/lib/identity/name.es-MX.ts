/**
 * Nombres de identidades (`name.ts`) en español de México: el nombre de un protocolo listado queda
 * como es, con el producto primero y el protocolo entre paréntesis ("Universal Router v2
 * (Uniswap)"), porque "de la Uniswap" / "del Permit2" adivinaría el género del nombre; la red sin
 * nombre, por su ID; y la frase para la dirección de un protocolo listado en una red que su
 * listado no cubre.
 */
import type { NameWords } from './name.ts';

export const NAMES_ES_MX = {
	chains: {},
	chain: 'red {id}',
	// {chain} es el nombre de la red donde está listado o "red 5"; {what}, el nombre de un
	// protocolo: los dos después de un sustantivo o entre paréntesis.
	sameAddress:
		'misma dirección que el contrato {what} ({chain}); no se confirmó que sea el mismo contrato',
	protocols: [
		[/^Safe's (MultiSend(?:CallOnly)? [\d.]+)$/, 'herramienta de lotes de Safe ({a})'],
		[/^(.+)'s settlement$/, 'contrato de liquidación ({a})'],
		[/^(.+?)'s (.+)$/, '{b} ({a})']
	]
} satisfies NameWords;
