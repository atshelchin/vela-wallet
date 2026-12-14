/**
 * Les titres du cœur dits d’une transaction déjà envoyée (le lecteur n’en est pas l’expéditeur) :
 * seuls ceux qui s’adressent à celui qui va signer (« votre compte ») passent ici à la troisième
 * personne (« le compte de l’expéditeur »).
 */
export const OBSERVER_FR: Record<string, string> = {
	'Assets leave your account and nothing comes back':
		'Des actifs quittent le compte de l’expéditeur sans rien en retour',
	'Lets another address move all your tokens of a collection':
		'Permet à une autre adresse de transférer tous les jetons d’une collection détenus par l’expéditeur',
	'Lets another address move one of your tokens':
		'Permet à une autre adresse de transférer l’un des jetons de l’expéditeur'
};
