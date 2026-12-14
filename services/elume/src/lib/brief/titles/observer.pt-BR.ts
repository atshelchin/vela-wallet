/**
 * Títulos do núcleo ditos de uma transação já enviada (quem lê não é o remetente): só os que falam
 * com quem vai assinar ("sua conta") ganham aqui a terceira pessoa ("a conta do remetente").
 */
export const OBSERVER_PT_BR: Record<string, string> = {
	'Assets leave your account and nothing comes back':
		'Ativos saem da conta do remetente e nada volta',
	'Lets another address move all your tokens of a collection':
		'Permite que outro endereço movimente todos os tokens de uma coleção que pertencem ao remetente',
	'Lets another address move one of your tokens':
		'Permite que outro endereço movimente um dos tokens do remetente'
};
