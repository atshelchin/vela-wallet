/**
 * Español de México. Las claves son las mismas de en.ts (el tipo `Messages` lo comprueba). Se habla
 * de tú, sin el pronombre cuando el verbo ya dice quién es; los botones van en infinitivo. Ningún
 * juicio ni consejo: Elume dice qué se leyó y cómo se sabe, nunca si hay que firmar. Números,
 * fechas y plurales vienen de `Intl` (`format.ts`: en es-MX, `one`, `many` y `other`; con cifras,
 * `many` es igual a `other`); un conteo que puede ser cero tiene su propia frase ("ya no te quedan
 * puntos"). Tabla de texto plano: las comillas “ ” y los espacios se escriben aquí mismo.
 * Las afirmaciones del motor (títulos, detalles, fundamentos) no se traducen aquí.
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import type { Messages, TemplateWords } from './en.ts';
import { dateFor, pluralFor, type PluralForms } from './format.ts';

const p = pluralFor('es-MX');
const d = dateFor('es-MX');

/** Un conteo con su sustantivo: "1 hecho", "3 hechos", "1,000,000 hechos". */
const c = (n: number, one: string, other: string) => p.count(n, { one, many: other, other });
/** "1 punto", "2 puntos", "1,000,000 puntos". */
const pts = (n: number) => c(n, 'punto', 'puntos');
/** "1 punto más", "3 puntos más". */
const morePts = (n: number) => `${pts(n)} más`;
/** Lo que te queda: "te queda 1 punto", "te quedan 3 puntos", "ya no te quedan puntos". */
const left = (n: number) =>
	n === 0
		? 'ya no te quedan puntos'
		: p.form(n, { one: 'te queda', other: 'te quedan' } as PluralForms) + ` ${pts(n)}`;

type Template = (item: GistItem, w: TemplateWords) => TicketLine[];

type Leg = { amount: GistItem['amount']; asset: GistItem['asset'] };
/** Un monto y su activo, tal como los da el motor; los calificadores, en palabras. */
const value = (leg: Leg, w: TemplateWords, lead: string[] = []): GistPart[] => {
	const a = leg.amount;
	return [
		...lead.map((text) => ({ t: 'word' as const, text })),
		...(a?.at_least && !lead.length ? [{ t: 'word' as const, text: 'al menos' }] : []),
		...(a?.at_most && !lead.length ? [{ t: 'word' as const, text: 'hasta' }] : []),
		...(a?.increase ? [{ t: 'word' as const, text: '+' }] : []),
		...(a ? [{ t: 'amount' as const, amount: a, text: w.amount(a) }] : []),
		...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
		...(a?.raw && !a.unlimited ? [{ t: 'note' as const, text: 'unidades base' }] : [])
	];
};
const action = (text: string): TicketLine => ({ line: 'action', parts: [{ t: 'verb', text }] });
const valueLine = (leg: Leg, w: TemplateWords, lead: string[] = []): TicketLine[] =>
	leg.amount || leg.asset ? [{ line: 'value', parts: value(leg, w, lead) }] : [];
const partyLine = (p: GistItem['party'], w: TemplateWords): TicketLine[] =>
	p ? [{ line: 'party', parts: [{ t: 'party', party: p, label: w.role(p) }] }] : [];
const untilLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.until
		? [{ line: 'until', parts: [{ t: 'until', until: i.until, text: w.until(i.until) }] }]
		: i.usable_until
			? [
					{
						line: 'until',
						parts: [{ t: 'until', until: i.usable_until, text: w.usable(i.usable_until) }]
					}
				]
			: [];
const accountLine = (i: GistItem, w: TemplateWords, label = w.fromAccount): TicketLine[] =>
	i.account ? [{ line: 'account', parts: [{ t: 'account', address: i.account, label }] }] : [];
const viaLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.via ? [{ line: 'via', parts: [{ t: 'note', text: w.hook(i.via.phase) }] }] : [];
/** `sign`: un cambio de saldo se lee como tal ("− 1 ETH", "+ 207.48 USDC"). */
const simple =
	(verb: string, sign?: '−' | '+'): Template =>
	(i, w) => [
		...viaLine(i, w),
		action(verb),
		...valueLine(i, w, sign ? [sign] : []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	];

/** Una parte como fila etiqueta–valor: el monto y el activo, sin palabra delante (la etiqueta lo dice). */
const rowLine = (label: string, leg: Leg, w: TemplateWords, star = false): TicketLine[] =>
	leg.amount || leg.asset
		? [
				{
					line: 'row',
					label,
					parts: [
						...(leg.amount?.increase ? [{ t: 'word' as const, text: '+' }] : []),
						...(leg.amount
							? [{ t: 'amount' as const, amount: leg.amount, text: w.amount(leg.amount) }]
							: []),
						...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
						...(star ? [{ t: 'note' as const, text: '*' }] : []),
						...(leg.amount?.raw && !leg.amount.unlimited && !star
							? [{ t: 'note' as const, text: 'unidades base' }]
							: [])
					]
				}
			]
		: [];

/** El límite de un intercambio (lo mínimo que se recibe, la cotización) como fila; `*` si su unidad se supone. */
const boundRow = (i: GistItem, bound: GistItem['counter_min'], label: string, w: TemplateWords) =>
	bound
		? rowLine(
				label,
				{
					amount: bound.amount,
					asset: bound.amount.raw && !bound.unit_assumed ? null : (i.counter?.asset ?? null)
				},
				w,
				bound.unit_assumed
			)
		: [];

const templates: Record<GistKind, Template> = {
	Send: simple('Enviar', '−'),
	Receive: simple('Recibir', '+'),
	Allow: simple('Aprobar'),
	AllowOnce: simple('Aprobar una vez'),
	AllowAll: simple('Aprobar todo'),
	Revoke: simple('Revocar'),
	Order: (i, w) => [
		action('Ofrecer un intercambio'),
		...rowLine(i.amount?.at_most ? 'Das hasta' : 'Das', i, w),
		...(i.counter
			? rowLine(
					`${i.counter.amount?.at_least ? 'Recibes al menos' : 'Recibes'}${i.counter_for_all ? ', en total' : ''}`,
					i.counter,
					w
				)
			: []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	],
	Delegate: simple('Ceder el control de la cuenta'),
	Control: (i, w) => [
		...viaLine(i, w),
		action('Ceder el control'),
		...accountLine(i, w, 'sobre'),
		...partyLine(i.party, w),
		...untilLine(i, w)
	],
	Execute: simple('Ejecutar'),
	Deploy: simple('Desplegar un contrato'),
	SignMessage: simple('Firmar un mensaje'),
	SignIn: (i, w) => simple('Iniciar sesión')(signInUntil(i), w),
	Call: simple('Llamar'),
	NoMovement: simple('No se mueve nada'),
	Hook: simple('Ejecutar una llamada'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('Intercambiar'),
		...rowLine('Pagas', i, w),
		...(i.counter ? rowLine('Recibes', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [
					{
						line: 'caption' as const,
						parts: [{ t: 'note' as const, text: 'según la simulación sobre el estado actual' }]
					}
				]
			: []),
		...boundRow(i, i.counter_min, 'Al menos', w),
		...boundRow(i, i.counter_quoted, 'Cotizado', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [
							{
								t: 'note' as const,
								text: `* suponiendo que el valor está en unidades del token ${i.counter?.asset?.symbol ?? 'que recibes'}`
							}
						]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

/** La palabra de dirección antes de la otra parte. */
const roles: Record<GistRole, string> = {
	Recipient: 'a',
	Sender: 'de',
	Spender: 'para',
	Operator: 'para',
	Delegate: 'a',
	Verifier: 'en',
	Target: 'en',
	Site: 'en',
	Controller: 'a',
	Via: 'vía'
};

const THEME = { system: 'del sistema', light: 'claro', dark: 'oscuro' } as const;

export const esMx = {
	meta: {
		originalShort: 'Original',
		original: 'Original en inglés',
		language: 'Idioma',
		offer: 'Leer esta página en español',
		offerDismiss: 'No, gracias'
	},
	common: {
		copy: (what: string) => `Copiar ${what}`,
		copied: (what: string) => `Se copió: ${what}`,
		copyFailed: 'No se pudo copiar: el navegador no permitió el acceso al portapapeles',
		value: 'valor',
		address: 'dirección',
		token: 'token',
		account: 'cuenta',
		callData: 'datos de la llamada',
		hookTarget: 'destino del hook',
		slot: 'slot',
		code: 'código',
		link: 'Enlace',
		none: 'Ninguno.',
		enlargeIcon: 'Ampliar el ícono',
		close: 'Cerrar',
		whole: 'ver todo',
		less: 'ver menos',
		escapes: 'caracteres invisibles mostrados como secuencias de escape',
		/** Una serie de líneas vacías o espacios en el texto de un tercero, colapsada en esta marca (u23 F4). */
		blankLines: (n: number) => `[${c(n, 'línea vacía colapsada', 'líneas vacías colapsadas')}]`,
		blankSpaces: (n: number) => `[${c(n, 'espacio colapsado', 'espacios colapsados')}]`,
		/** Respuestas crudas de los nodos, plegadas en una frase (u23 D8): la frase y el botón que las abre. */
		foldedAttempts: 'ninguno de los nodos consultados lo logró',
		foldedDetail: 'detalle técnico',
		you: 'tú'
	},
	nav: {
		skip: 'Saltar al contenido',
		home: 'Elume, inicio',
		main: 'Principal',
		inspect: 'Analizar',
		docs: 'Desarrolladores',
		account: 'Cuenta',
		accountOf: 'Cuenta:',
		theme: (which: 'system' | 'light' | 'dark') => `Tema: ${THEME[which]}. Cambiar el tema`,
		footer: 'Pie de página',
		principle: 'Te explicamos lo que firmas y te mostramos lo que hace.'
	},
	basis: {
		tag: {
			Verified: 'comprobado',
			Rpc: 'RPC, sin comprobar',
			Claim: 'afirmación',
			Simulated: 'simulado',
			Inference: 'inferencia',
			Inconclusive: 'no concluyente'
		},
		short: {
			Inconclusive: 'sin certeza'
		},
		meaning: {
			Verified:
				'Calculado o comprobado aquí, a partir de la propia solicitud o de datos ya comprobados (un hash, una decodificación, una compilación).',
			Rpc: 'Lo que respondió un nodo sobre la cadena. Sin comprobar: un nodo puede equivocarse o mentir.',
			Claim:
				'Lo que dice un tercero: un servicio de código fuente, un registro de descriptores, el propio evento de un token. Se toma tal como lo dice.',
			Simulated:
				'Observado al ejecutar la solicitud en revm sobre el estado de un bloque indicado. Es un resultado en esas condiciones, no una promesa.',
			Inference:
				'Lo que Elume deduce a partir de la forma, el selector o una convención. Por naturaleza es incierto, y así se indica.',
			Inconclusive: 'No se pudo determinar aquí; se dice por qué. Nunca equivale a “ninguno”.'
		}
	},
	kind: {
		Transaction: 'Transacción',
		'Batch of calls (EIP-5792)': 'Lote de llamadas',
		'Typed data (EIP-712)': 'Mensaje estructurado',
		'Message (personal_sign)': 'Mensaje',
		'Raw signature (eth_sign)': 'Firma sin formato',
		'ERC-4337 user operation': 'Operación de usuario',
		'EIP-7702 authorization': 'Autorización EIP-7702'
	} as Record<string, string>,
	chain: (id: string) => `red ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `×${p.number(n)}`,
		unlimited: 'Sin límite',
		never: 'No vence',
		usable: (when: string) => `se puede usar hasta ${when}`,
		until: (when: string) => `hasta ${when}`,
		native: 'moneda nativa',
		fromAccount: 'de la cuenta',
		hook: (phase: string): string =>
			phase === 'pre'
				? 'Mediante un hook, antes del intercambio'
				: phase === 'post'
					? 'Mediante un hook, después del intercambio'
					: 'Mediante un hook'
	},
	ticket: {
		notReduced: 'Elume no pudo reducir esto a una acción simple',
		editRequest: 'Editar la solicitud',
		copyAddress: (address: string) => `Copiar la dirección ${address}`
	},
	amount: {
		what: 'monto',
		copy: (value: string) => `Copiar ${value}`
	},
	identity: {
		KnownProtocol: 'Una dirección que Elume tiene registrada con este nombre',
		ContractName: 'El nombre propio del contrato, tomado de su código fuente verificado',
		Ens: 'Un nombre ENS al que resuelve la dirección',
		SelfDeclared:
			'Un nombre que el propio contrato se da: cualquiera puede ponerle a su contrato el nombre que quiera',
		ExplorerName:
			'El nombre que le da un explorador de bloques: es lo que afirma el explorador, no se comprobó aquí',
		unnamed: 'sin nombre'
	},
	details: {
		compare: 'Compáralo con tu billetera',
		compareLede:
			'La pantalla de confirmación de la billetera debería mostrar exactamente estos valores. Una página puede mostrarle a Elume una solicitud y a la billetera otra: un valor distinto lo delata.',
		compareTechnical:
			'Si la billetera también muestra los campos técnicos (una vista avanzada como los detalles avanzados de MetaMask o “View Raw” en Rabby, o la pantalla de una billetera de hardware), esos también deben coincidir:',
		compareKey: {
			network: 'Red',
			from: 'Firmante',
			to: 'Para',
			value: 'Valor',
			calldata: 'Datos de la llamada',
			selector: 'Selector de la función',
			verifying: 'Contrato verificador',
			domain: 'Nombre del dominio',
			primaryType: 'Tipo principal',
			separator: 'Separador de dominio',
			messageHash: 'Hash del mensaje',
			digest: 'Hash que se firma',
			digestPrefixed: 'Hash que se firma, si la billetera agrega el prefijo de mensaje',
			digestRaw: 'Hash que se firma, si la billetera firma los bytes tal cual',
			entryPoint: 'EntryPoint',
			nonce: 'Nonce',
			data: 'Datos firmados',
			callTo: 'Para',
			callValue: 'Valor'
		},
		compareCall: (n: number) => `Llamada ${p.number(n)}`,
		compareUpgrade:
			'Si tu billetera dice que va a convertir tu cuenta en una cuenta inteligente, es porque así ejecuta este lote: es un cambio aparte en tu cuenta y no forma parte de esta solicitud.',
		notSet: 'sin definir'
	},
	report: {
		stale:
			'La solicitud o la configuración cambió después de generarse este resultado. Vuelve a analizar para actualizarlo.',
		classification: 'Clasificación',
		classificationPrefix: 'Clasificación: ',
		copyLink: 'Copiar enlace',
		linkCopied: 'Enlace copiado',
		atBlock: (n: string) => `Simulado en el bloque histórico ${p.number(Number(n))}`,
		atTx: (hash: string) =>
			`Simulado justo antes de la transacción ${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash}`,
		atClear: 'Quitar el bloque histórico y volver a ejecutar sobre el estado más reciente',
		sections: 'Secciones del reporte',
		part: {
			signing: 'Qué estás firmando',
			sent: 'Qué se envió',
			now: 'Qué hace ahora',
			later: 'Qué les permite hacer a otros después',
			unknown: 'Qué sigue sin saberse',
			evidence: 'Evidencia'
		},
		nextShare: (n: number) => (n === 1 ? 'El siguiente:' : `Los siguientes ${p.number(n)}:`),
		stillChecking: (sections: string[]) =>
			`Todavía se está comprobando: ${sections.join(' · ')}. Las secciones se completan a medida que llegan sus respuestas.`,
		factsFromRequest: 'Hechos leídos de la solicitud',
		whatIsSigned: 'Qué se firma',
		notComputed: 'No se calculó (más abajo).',
		descriptorSays: 'Qué dice su descriptor ERC-7730',
		noRendering: 'Sin visualización.',
		seeWhy: 'Ver por qué, en la evidencia',
		inferences: 'Inferencias (inciertas)',
		effects: 'Efectos (lo que hace la solicitud)',
		simulation: 'Simulación',
		nowEmpty:
			'Este reporte no enumera ningún efecto ni tiene simulación para esta solicitud. Eso no significa que no haga nada: revisa lo que sigue sin saberse.',
		permissions: 'Permisos otorgados',
		noneInterpreted: 'No se interpretó ninguno: revisa abajo lo que no se puede determinar.',
		chainShows: 'Qué muestra la cadena sobre esta firma',
		hooks: 'Hooks que nombra el appData de la orden',
		hookBefore: 'Antes de los intercambios:',
		hookAfter: 'Después de los intercambios:',
		hookLine: (gas: string) => `Límite de gas ${gas}; datos de la llamada`,
		hookFrom: (dapp: string) => `; de ${dapp}`,
		risks: 'Riesgos potenciales',
		noRisks:
			'No se encontró ninguno en esta etapa. Eso no quiere decir que la solicitud no tenga riesgos.',
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'Hasta ahora no aparece ningún riesgo potencial.',
				notFinished.length ? `Sin terminar: ${notFinished.join('; ')}.` : '',
				notChecked.length ? `Sin comprobar: ${notChecked.join('; ')}.` : '',
				'Eso no quiere decir que la solicitud no tenga riesgos.'
			]
				.filter(Boolean)
				.join(' '),
		unknownLede:
			'Todo lo que el reporte no pudo establecer, reunido de todas las secciones. Cada punto sigue también en su lugar dentro de la evidencia.',
		notFinished: 'Aún sin terminar',
		notCheckedHeading: 'Sin comprobar',
		undetermined: 'No determinado, no concluyente o no modelado',
		nothingUnknown:
			'Ninguna sección de este reporte marca algo como no determinado o no concluyente. Eso no significa que se sepa todo: lee el alcance.',
		evidenceLede:
			'Todas las secciones del reporte completas, tal como las generó el motor de análisis. Todo lo que aparece arriba sale de alguna de ellas.',
		expandAll: 'Expandir todo',
		collapseAll: 'Contraer todo',
		request: 'La solicitud',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				c(facts, 'hecho', 'hechos'),
				risks > 0 ? c(risks, 'riesgo potencial', 'riesgos potenciales') : '',
				effects > 0 ? c(effects, 'efecto', 'efectos') : '',
				c(inferences, 'inferencia', 'inferencias')
			]
				.filter(Boolean)
				.join(' · '),
		showInEvidence: 'Mostrar en la evidencia: ',
		notRun: {
			noChainChecked: 'Sin comprobar: la solicitud no indica ninguna red.',
			noChainRendered: 'Sin visualizar: la solicitud no indica ninguna red.',
			noChainSimulated: 'Sin simular: la solicitud no indica ninguna red.',
			noChainRead: 'Sin leer: la solicitud no indica ninguna red.',
			skippedSimulation: (why: string) => `Sin simular: ${why}.`,
			skippedChain: (why: string) => `Sin leer: ${why}.`,
			hint: 'Ingresa un chain ID arriba y vuelve a analizar.',
			hintEmbed: 'Pasa un chain ID junto con la solicitud.'
		},
		panel: {
			signature: 'Qué permite esta firma',
			simulation: 'Simulación',
			chain: 'Leído de la cadena',
			appData: 'El appData de la orden',
			readable: (title: string) => `ERC-7730 · ${title}`
		}
	},
	findings: {
		risks: 'Riesgos potenciales',
		noRisks:
			'No se encontró ninguno en esta etapa. Eso no quiere decir que la solicitud no tenga riesgos.',
		effects: 'Efectos (lo que hace la solicitud)',
		inferences: 'Inferencias (inciertas)',
		factsContract: 'Hechos establecidos sobre este contrato',
		factsDescriptor: 'Hechos sobre el descriptor',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				c(facts, 'hecho', 'hechos'),
				risks > 0 ? c(risks, 'riesgo potencial', 'riesgos potenciales') : '',
				inferences > 0 ? c(inferences, 'inferencia', 'inferencias') : ''
			].filter(Boolean),
		notCheckedContract:
			'Sin comprobar: la solicitud no indica ninguna red. Ingresa un chain ID arriba y vuelve a analizar.',
		notRenderedReadable:
			'Sin visualizar: la solicitud no indica ninguna red. Ingresa un chain ID arriba y vuelve a analizar.',
		readableMeta: (intent: string) => `“${intent}” · según el descriptor`,
		noRendering: 'Sin visualización'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'Qué se firma',
				grants > 0 ? c(grants, 'permiso', 'permisos') : '',
				chain ? 'leído de la cadena' : '',
				appData ? 'el appData de la orden' : '',
				unknowns ? 'lo que no se puede determinar' : ''
			].filter(Boolean),
		signed: 'Qué se firma',
		notComputed: 'No se calculó (más abajo).',
		grants: 'Permisos otorgados',
		noneInterpreted: 'No se interpretó ninguno: revisa abajo lo que no se puede determinar.',
		risks: 'Riesgos potenciales (leídos del mensaje)',
		noRisks:
			'No se encontró ninguno en el mensaje. Eso no quiere decir que firmarlo no tenga riesgos.',
		chain: 'Leído de la cadena (sin comprobar)',
		notRead: (why: string) => `Sin leer: ${why}.`,
		chainFindings: 'Qué muestra la cadena sobre esta firma',
		nothingStops: 'Nada impide que se use.',
		appData: 'El appData de la orden (el que corresponde a su hash appData firmado)',
		askedOutside: 'Se consultó a un servicio externo',
		before: 'Antes de los intercambios',
		after: 'Después de los intercambios',
		appRisks: 'Riesgos potenciales (leídos del appData)',
		undetermined: 'No determinado',
		effects: 'Efectos de la llamada aprobada (lo que hace, no un riesgo en sí)',
		unknowns: 'Lo que no se puede determinar aquí',
		nothingListed: 'No se enumera nada.'
	},
	simulation: {
		notSimulated: 'Sin simular',
		notSimulatedNoChain: 'Sin simular: la solicitud no indica la red',
		skipped: (why: string) => `Sin simular: ${why}.`,
		noChain:
			'Sin simular: la solicitud no indica ninguna red. Ingresa un chain ID arriba y vuelve a analizar.',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'Cómo se ejecutó',
				c(observed, 'cambio de saldo', 'cambios de saldo'),
				c(movements, 'evento de token', 'eventos de token'),
				storage > 0
					? c(storage, 'cambio en el almacenamiento', 'cambios en el almacenamiento')
					: '',
				created > 0 ? c(created, 'contrato creado', 'contratos creados') : ''
			]
				.filter(Boolean)
				.join(' · '),
		howItRan: 'Cómo se ejecutó',
		problems: 'Problemas observados',
		noProblems: 'No se observó ninguno en esta ejecución.',
		observed: 'Cambios de saldo (observados en el estado simulado)',
		noObserved: 'No se observaron cambios de saldo.',
		movements: 'Movimientos de tokens (según los eventos de los propios tokens)',
		noMovements: 'No se observaron eventos estándar de tokens.',
		storage: 'Cambios en el almacenamiento (en el estado simulado)',
		created: 'Contratos creados (tal como los ejecutó la simulación)',
		heuristics: 'Heurísticas (patrones que vale la pena revisar, no hallazgos)',
		noHeuristics: 'Ningún patrón coincidió. Eso no quiere decir que la solicitud no tenga riesgos.',
		unsupported: 'Sin simular, o aproximado',
		noUnsupported: 'Nada más allá de los límites que se indican abajo.',
		inferences: 'Suposiciones, y lo que una simulación no puede prometer',
		col: {
			account: 'Cuenta',
			asset: 'Activo',
			change: 'Cambio',
			readFrom: 'Leído de',
			event: 'Evento',
			from: 'De',
			to: 'Para',
			amount: 'Monto',
			slot: 'Slot',
			before: 'Antes',
			after: 'Después',
			holds: 'Lo que guarda',
			address: 'Dirección',
			how: 'Cómo',
			result: 'Resultado'
		},
		you: '(tú)',
		notKnown: 'no se sabe',
		notDerived: 'no se dedujo',
		token: 'token',
		from: 'de',
		to: 'a',
		more: 'Cambios en el almacenamiento y contratos creados, en la evidencia de la simulación'
	},
	args: {
		standing: {
			Reproduced: {
				label: 'Argumentos, decodificados con la ABI reproducida',
				note: 'Los bytes tal como los leen los tipos del propio contrato. Lo que hace la llamada lo decide su código.'
			},
			Channel: {
				label:
					'Argumentos, decodificados con la ABI del servicio de código fuente (sin reproducir)',
				note: 'Los tipos y los nombres son lo que afirma ese servicio.'
			},
			Database: {
				label: 'Argumentos, si la función tiene esta firma de la base de datos',
				note: 'De 4byte, sin nombres: el selector puede corresponder a otra firma de función.'
			},
			ListedCode: {
				label:
					'Argumentos, decodificados con la interfaz del protocolo que Elume tiene registrado en esta dirección',
				note: 'El código en esta dirección es el registrado para ese protocolo, así que se usa su interfaz.'
			}
		},
		none: 'Sin argumentos.',
		name: 'Nombre',
		type: 'Tipo',
		value: 'Valor'
	},
	rendering: {
		standing: {
			Attested: {
				label: 'Versión del descriptor con atestación de un auditor en quien confías',
				note: 'La atestación respalda el descriptor, no esta solicitud ni su resultado.'
			},
			Unattested: {
				label:
					'Vista previa: versión del descriptor, sin atestación de un auditor en quien confíes',
				note: 'Cualquiera puede subir un descriptor al registro. Léelo como una afirmación.'
			},
			Template: {
				label: 'Inferencia: la plantilla ERC-20 de Elume, elegida por el selector de la función',
				note: 'No se confirmó que el contrato se comporte como un token estándar.'
			}
		}
	},
	form: {
		request:
			'Una transacción, una solicitud de firma o una autorización EIP-7702 que copiaste de una billetera',
		placeholder:
			'Pega lo que tu billetera te pide firmar (una transacción, una solicitud de firma, una autorización EIP-7702), o el hash de una transacción o un enlace de un explorador de bloques',
		local:
			'Sin conectar tu billetera, sin claves. Analizar envía las direcciones y la llamada de la solicitud a los servicios indicados',
		examplesLink: 'Ver ejemplos →',
		guide: {
			ask: '¿Cómo copio la solicitud desde mi billetera?',
			sent: '¿Ya la enviaste? Pega el hash de la transacción o su página en un explorador de bloques (Etherscan, Blockscout, OKLink…): Elume la lee de la cadena y la explica tal como estaba justo antes de entrar en un bloque, o como si se enviara ahora.',
			hide: 'Ocultar',
			pick: 'Tu billetera',
			transaction: 'Una transacción',
			signature: 'Una firma',
			missing: 'Lo que no trae la copia:',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'Haz clic en el ícono de controles deslizantes, arriba a la derecha (“Show advanced details”); se queda activado para las siguientes confirmaciones.',
						'Desplázate hasta la sección “Data”.',
						'Haz clic en el ícono de copiar de la fila “Data”: copia el calldata completo (si MetaMask no puede decodificar la llamada, la muestra en “Hex”). Pégalo aquí.',
						'La dirección a la que se envía: en “Interacting with”, haz clic en la dirección y luego en “Copy address to clipboard”.'
					],
					sig: [
						'Haz clic en el ícono de copiar de la fila “Message” (aparece aunque esté contraída).',
						'Mensaje estructurado: se copia todo el objeto EIP-712 (domain, types, primaryType, message). Pégalo aquí.',
						'Mensaje simple (personal_sign): se copia el texto decodificado, con los caracteres invisibles escritos como \\uXXXX, así que no siempre son los bytes exactos. Una “Sign-in request” copia sus campos ya interpretados (JSON), no el texto original.'
					],
					missing:
						'La copia de una transacción es solo su calldata. No trae la dirección a la que se envía ni la red: Elume te pide la dirección (el paso 4 la copia) y luego la red. Tampoco trae el monto de moneda nativa que se envía con ella, y aquí no hay campo para eso: léelo en la pantalla de la billetera. Un lote de llamadas (EIP-7702) no tiene un “Data” general: cada llamada tiene el suyo.'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: [
						'Toca la fila “Advanced details”.',
						'En el panel “Advanced details”, toca el ícono de copiar de la fila “Data”. Pégalo aquí.'
					],
					sig: [
						'Toca la fila “Message”.',
						'Toca el ícono de copiar en la parte superior del panel “Message”: el mensaje estructurado se copia tal como lo envió el sitio. Pégalo aquí.'
					],
					missing:
						'La copia de una transacción es solo su calldata: Elume te pide la dirección a la que se envía y la red; el monto de moneda nativa que se envía con ella no viene incluido, y aquí no hay campo para eso. Una transacción EIP-7702 no tiene fila “Data”; un lote muestra el “Data” de cada llamada.'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'Haz clic en “View Raw >”, arriba a la derecha de la tarjeta de la acción.',
						'La pestaña DATA es la transacción completa (chainId, from, to, value, data, y el nonce y el gas que fijó Rabby); HEX es solo el calldata.',
						'La ventana emergente no tiene botón de copiar: selecciona el texto de DATA, cópialo y pégalo aquí.'
					],
					sig: [
						'Mensaje estructurado: haz clic en el ícono de copiar junto al título “Sign Typed Data”; copia exactamente lo que envió el sitio.',
						'Texto: el ícono de copiar junto a “Sign Text” copia el texto decodificado; “View Raw >” → DATA muestra el parámetro sin formato (normalmente en hex).',
						'Pégalo aquí.'
					],
					missing:
						'DATA no deja nada fuera (el nonce y el gas son los que fijó Rabby). HEX por sí solo es el calldata: en ese caso Elume te pide la dirección a la que se envía y la red, y el monto de moneda nativa que se envía no viene incluido.'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: [
						'Toca “View Raw”.',
						'Toca el ícono de copiar de DATA (la transacción completa; HEX es solo el calldata) y pégalo aquí.'
					],
					sig: [
						'La solicitud lleva el título “Sign Typed Data” o “Sign Text”.',
						'Toca “View Raw”, luego el ícono de copiar de DATA, y pégalo aquí.'
					],
					missing:
						'DATA no deja nada fuera (el nonce y el gas son los que fijó Rabby). HEX por sí solo es el calldata: en ese caso Elume te pide la dirección a la que se envía y la red, y el monto de moneda nativa que se envía no viene incluido.'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'Abre la transacción en la cola (o en “Review details”) y despliega “Transaction details”.',
						'La pestaña “JSON” tiene los campos de la SafeTx con un botón de copiar: cópialos y pégalos aquí.',
						'La pestaña “Data” muestra To, Value, Data (con botón de copiar), Operation (“0 (call)” / “1 (delegate call)”) y Nonce.',
						'La pestaña “Hashes” tiene “Domain hash”, “Message hash” y “safeTxHash”, cada uno con opción de copiar: compáralos en el paso ⑤.'
					],
					sig: [
						'Un mensaje fuera de la cadena: el botón de copiar junto a “Message:”. Pégalo aquí.',
						'“SafeMessage details” muestra “SafeMessage hash”, “Domain hash” y “Message hash”: compáralos en el paso ⑤.'
					],
					missing:
						'El JSON trae solo los campos de la SafeTx: no incluye la dirección del Safe ni la red.'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'Abre la pestaña “Data” (de “Overview / Details / Data”).',
						'Haz clic en “Copy”: copia el calldata. Pégalo aquí.'
					],
					sig: [
						'Extensión: haz clic en el botón de copiar de “Overview”.',
						'Celular: la tarjeta “Message” tiene “Copy”. Pégalo aquí.'
					],
					missing:
						'La copia de una transacción es solo su calldata: Elume te pide la dirección a la que se envía y la red; el monto de moneda nativa que se envía con ella no viene incluido, y aquí no hay campo para eso. Rainbow para celular no muestra el calldata sin formato de las transacciones.'
				}
			},
			other: {
				name: 'Otra billetera',
				says: [
					'Esta guía solo cubre las billeteras de arriba, cuyos botones para copiar se revisaron en su propio código. Si tu billetera no te deja copiar una solicitud, Elume no puede leerla antes de que firmes.',
					'Lo que sí funciona: una vez enviada la transacción, pega aquí su hash o su página en un explorador de bloques.',
					'Nunca pegues código en la consola de tu navegador porque un sitio o una persona te lo pida: así empiezan muchos robos de fondos de billeteras.'
				],
				docs: 'Para desarrolladores: capturar una solicitud en tu propia computadora'
			}
		},
		advanced: 'Configuración avanzada',
		set: {
			chain: (id: string) => `red ${id}`,
			at: 'estado en un punto fijo',
			rpc: 'tu RPC',
			trust: 'confiar en los servicios de código fuente',
			auditors: 'auditores en quienes confías',
			appData: 'appData de la orden'
		},
		contractChecks: 'Comprobaciones de contratos',
		at: 'Estado en un bloque, o justo antes de una transacción (opcional; vacío: el más reciente)',
		atPlaceholder: 'latest, un número de bloque o el hash de una transacción',
		atByMoment:
			'No se usa con una transacción ingresada por su hash: el momento que aparece arriba de su reporte fija el estado.',
		rpc: 'Tu RPC para la red de la solicitud (opcional)',
		verify: 'Verificar el código fuente',
		verifyBrowser: 'compilándolo en este navegador',
		verifyTrust: 'no: confiar en la verificación de Sourcify o Blockscout',
		descriptors: 'Descriptores ERC-7730',
		auditors: 'Auditores en quienes confías (direcciones, opcional; ERC-8176)',
		auditorsHint:
			'De forma predeterminada no se confía en ningún auditor. Sin uno, cada descriptor se muestra como vista previa.',
		appDataLegend: 'El appData de una orden de CoW',
		appData: 'El appData, si la página que pide la firma lo muestra (opcional)',
		appDataHint:
			'Solo se usa si su keccak256 es el appData firmado de la orden. Si no, se consulta la API de CoW solo con ese hash, y su respuesta se usa únicamente si su hash coincide.',
		inspect: 'Analizar',
		clear: 'Borrar'
	},
	inspect: {
		title: 'Analizar una solicitud de firma',
		metaTitle: 'Analizar una solicitud de firma · Elume',
		badLink:
			'No se pudo leer la solicitud de este enlace: la parte después de #r= está dañada o incompleta. Pega directamente la solicitud.',
		description:
			'Pega una solicitud de firma y mira qué hace, qué les permite hacer a otros y qué sigue sin saberse; cada dato indica cómo se sabe.'
	},
	privacy: {
		metaTitle: 'A dónde van tus datos · Elume',
		title: 'A dónde van tus datos',
		description:
			'Qué se queda en tu navegador cuando analizas una solicitud, y cada servicio con el que se comunica la página o el servidor, con exactamente lo que se envía.',
		lede:
			'Elume nunca se conecta a tu billetera y nunca necesita tus claves. Lo que pegas se queda en esta página hasta que presionas Analizar; entonces se envía lo que nombra, para leer la cadena, los contratos y las listas. Quién recibe qué:',
		summary: (data: string) => [
			'Antes de Analizar, las estadísticas de páginas de Elume (tj.appsdata.org): una visita por cada página que abres (su dirección sin la parte después del #, título, página de origen, idioma, tamaño de pantalla), nunca lo que pegas. El interruptor está abajo.',
			'Al Analizar, el relay de Elume (este sitio, que reenvía a Alchemy): las lecturas de la cadena para las direcciones involucradas, y la transacción completa (from, to, value, datos de la llamada) para la simulación; para un hash de transacción, el hash.',
			'Al Analizar, Sourcify y Blockscout: las direcciones involucradas (código fuente de los contratos, nombres, perfiles de direcciones); GoPlus: como máximo cuatro direcciones que nombra el reporte, mientras su interruptor esté activado.',
			`Al Analizar, ${data}: el ID de cadena y las direcciones de los tokens (nombres, logotipos); las listas que mantienes activadas (GitHub, Uniswap) se descargan completas, como máximo una vez al día, sin nada de la solicitud.`,
			'Solo cuando tú lo pides: la explicación con IA (openrouter.ai, a través del servidor de Elume) y el inicio de sesión (sub3.dev). La lista completa de hosts está al final de esta página.'
		],
		analytics:
			"Las estadísticas (Rybbit, en `tj.appsdata.org`) solo se cargan en elume.dev, nunca en `/embed`, y están configuradas para contar solo visitas a páginas: Elume revisa esa configuración antes de cargarlas, y si no coincide no las carga. La grabación de sesiones está desactivada en la etiqueta del script y bloqueada por la política de seguridad de la página. El script guarda un identificador de visitante aleatorio en este navegador (localStorage `rybbit-visitor-id`). No se carga nada cuando tu navegador envía Global Privacy Control o Do Not Track; si no, para desactivarlas en este navegador, desactiva el interruptor de abajo.",
		countViews: 'Contar mis visitas a páginas en las estadísticas de Elume (este navegador)',
		countViewsOff: 'Desactivado: desde ahora, este navegador no envía visitas a páginas.',
		staysTitle: 'Lo que se queda en la página',
		stays: [
			'El reporte se calcula en este navegador. Lo que pegas se guarda solo en esta pestaña (sobrevive a una recarga, no a cerrar la pestaña).',
			'Un enlace a un reporte (`/inspect#r=…`) lleva la solicitud después del `#`: los navegadores nunca envían esa parte a un servidor.',
			'Elume nunca necesita tu clave privada ni tu frase de recuperación, e analizar no le pide nada a tu billetera. Para iniciar sesión (es opcional), firmas un mensaje.',
			'Este navegador guarda tu zona horaria en una cookie (`elume.tz`, solo su nombre, por ejemplo `America/Mexico_City`), que se envía con cada solicitud de página para que las horas que escribe el servidor estén en tu zona. Si eliges un idioma, se guarda en localStorage (`elume.lang`), solo para que el sitio deje de ofrecerte otro.'
		],
		rpcTitle: 'Lectura de la cadena',
		rpc: 'Para leer la cadena, la página envía la llamada (cuenta de origen, destinatario, valor, datos de la llamada) a un nodo RPC: de forma predeterminada, al relay de Elume. Si configuras tu propio nodo en Configuración avanzada, se consulta primero ese; si falla, el relay de Elume y luego nodos públicos.',
		ownRpc: 'Consultar primero tu propio nodo RPC',
		listsTitle: 'Listas de direcciones y GoPlus',
		listsLede:
			'Estos interruptores se aplican a todos los análisis en este navegador y se guardan en él (localStorage). Cada lista se descarga completa, como máximo una vez al día: su servidor ve tu dirección IP, y nada sobre la solicitud; una lista desactivada no se descarga, y el reporte no compara direcciones con ella.',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: 'Lista de tokens, de Uniswap Labs: da el nombre de los tokens (símbolo, decimales). Viene de tokens.uniswap.org.'
			},
			'safe-deployments': {
				name: 'Safe deployments',
				what: 'Lista de permitidos, de Safe: las direcciones de los contratos propios de Safe. Viene de GitHub.'
			},
			'uniswap-deployments': {
				name: 'Uniswap deployments',
				what: 'Lista de permitidos, de Uniswap Labs: los contratos de Uniswap en cada red. Viene de GitHub, con el chain ID en el nombre del archivo.'
			},
			ofac: {
				name: 'Sanciones de la OFAC',
				what: 'Lista de bloqueo, de 0xB10C: direcciones sancionadas, generada cada noche a partir de la lista del Departamento del Tesoro de Estados Unidos. Viene de GitHub.'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: 'Lista de bloqueo, de ScamSniffer: direcciones denunciadas ante ScamSniffer; el archivo no ha cambiado desde febrero de 2024. Viene de GitHub.'
			}
		} as Record<string, { name: string; what: string }>,
		goplus: {
			name: 'GoPlus address security',
			what: 'Un servicio de código cerrado que responde sin clave de API; su respuesta se muestra como lo que afirma GoPlus. Activado de forma predeterminada.',
			sent: 'Mientras está activado, cada dirección con perfil se envía a GoPlus en api.gopluslabs.io, con el chain ID: las direcciones que nombra el resumen del reporte y la zona de una orden restringida de Seaport, como máximo cuatro por análisis; nunca la cuenta del propio firmante, y nunca quien desplegó un contrato.'
		},
		tokenList: {
			label: 'Tu propia lista de tokens',
			hint: 'Una URL https a una lista en formato Uniswap Token Lists. Tu navegador la descarga como máximo una vez al día; su servidor ve tu dirección IP, nada sobre la solicitud.',
			invalid: 'No se guardó: la URL debe empezar con https:// e indicar un servidor.',
			save: 'Guardar',
			remove: 'Quitar'
		},
		profiles:
			'Los perfiles de direcciones no tienen interruptor: cada dirección con perfil se consulta en la instancia de Blockscout de la red, y cada contrato con perfil, en Sourcify (consulta la tabla de abajo).',
		saved: 'Guardado. Se aplica desde el siguiente análisis.',
		hostsTitle: 'Todos los servicios con los que se puede comunicar el sitio o un análisis',
		hosts:
			'Es la misma lista que el servidor publica en `/api/v1/config`: se mantiene una sola vez en el código y se prueba contra los servidores con los que el motor realmente se comunica.',
		cols: {
			host: 'Servidor',
			use: 'Para qué',
			sends: 'Qué se envía',
			when: 'Cuándo, y desde dónde'
		},
		side: {
			browser: 'tu navegador',
			server: 'el servidor de Elume',
			both: 'tu navegador o el servidor de Elume'
		} as Record<string, string>,
		aiTitle: '“Explicar en palabras sencillas”',
		ai: (provider: string, writer: string, verifier: string) =>
			`“Explicar en palabras sencillas” envía el reporte, que incluye tu dirección y los datos de la llamada, al servidor de Elume, que lo pasa a través de ${provider} al modelo que escribe la explicación (${writer}) y al modelo que la revisa (${verifier}).`,
		aiOff: 'Este servidor no ofrece explicaciones en palabras sencillas.',
		aiUnknown:
			'No se pudo obtener la configuración del servidor, así que esta página no puede decir qué modelos usa “Explicar en palabras sencillas”.',
		aiCache:
			'Las líneas de explicación comprobadas se guardan en caché en el servidor hasta 7 días, con un hash de la evidencia como clave y sin datos que identifiquen tu cuenta.',
		csp: 'La política de seguridad de contenido de la página no restringe las conexiones a estos servidores: esto dice lo que hace la página, no lo que se le impide hacer.'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: 'Aprobación de token sin límite',
				blurb:
					'La aprobación de USDC que se firmó durante el secuestro del front-end de Curve (agosto de 2022), simulada sobre el estado actual de la cadena.'
			},
			'permit2-approve': {
				title: 'Aprobación de Permit2 a una dirección desconocida',
				blurb:
					'Permit2.approve para USDC: el monto más grande posible, con una aprobación que nunca vence, a una dirección de prueba.'
			},
			'uniswapx-order': {
				title: 'Orden de UniswapX',
				blurb:
					'Una orden real de subasta holandesa (Dutch V2), firmada a través de Permit2 y ejecutada en mainnet.'
			},
			'cow-hooks': {
				title: 'Orden de CoW con hooks',
				blurb:
					'Una orden real de CoW Protocol cuyo appData nombra hooks; el documento se obtiene por su hash.'
			},
			eip7702: {
				title: 'Delegación EIP-7702',
				blurb:
					'Una cuenta delega su código a un contrato de 29 bytes; se simula en la posición de la propia transacción.'
			},
			userop: {
				title: 'Operación de usuario ERC-4337',
				blurb: 'Una cuenta inteligente que envía USDC, con una firma que su cuenta no acepta.'
			},
			'safe-multisend': {
				title: 'Transacción de Safe',
				blurb:
					'Un lote real de Safe{Wallet} (MultiSend) tal como lo firma un propietario, reconstruido a partir de su ejecución en mainnet.'
			},
			'personal-sign': {
				title: 'Sign-In with Ethereum',
				blurb: 'Un mensaje de inicio de sesión con personal_sign (formato EIP-4361).'
			}
		}
	},
	landing: {
		metaTitle: 'Elume · Entiende lo que firmas',
		description:
			'Elume explica las solicitudes de firma de Ethereum con datos etiquetados según su evidencia: qué firmas, qué les permite hacer a otros y qué sigue sin saberse. Elume no te dice si debes firmar o no.',
		title: 'Entiende lo que firmas.'
	},
	ai: {
		auto: 'Explicar automáticamente',
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? 'Se explicó automáticamente' : 'La explicación de IA se ejecutó automáticamente'}${billed && n ? `; usa ${pts(n)} solo cuando se genera una explicación` : ''}`,
		askEachTime: 'Mejor pregúntame cada vez',
		dismiss: 'Seguir en automático (ocultar nota)',
		no: 'No',
		gate: {
			line: (n: number | null) =>
				n
					? `La explicación de IA requiere iniciar sesión · ${pts(n)} por solicitud`
					: 'La explicación de IA requiere iniciar sesión',
			go: 'Iniciar sesión y explicar',
			details: 'Detalles',
			points: [
				'Firmas con tu billetera un mensaje de inicio de sesión en sub3.dev; no cuesta nada',
				'Este reporte (con tu dirección) se envía a Elume y a los modelos de IA',
				'Todo lo demás en el navegador es gratis, sin iniciar sesión'
			],
			privacy: 'A dónde van tus datos'
		},
		costTag: (n: number) => pts(n),
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) =>
			`Qué se envía: este reporte, que contiene tu dirección y los datos de la llamada (nunca tus claves). Va al servidor de Elume, que lo pasa ${ai?.provider ? `a través de ${ai.provider} ` : ''}al ${ai?.writer ? `modelo que escribe la explicación (${ai.writer})` : 'modelo que escribe la explicación'} y al ${ai?.verifier ? `modelo que la revisa (${ai.verifier})` : 'modelo que la revisa'}.`,
		sendGo: 'Enviar y explicar',
		signin: {
			what: 'El inicio de sesión es a través de sub3.dev, el servicio de inicio de sesión y pagos que usa Elume: tu billetera muestra un mensaje de inicio de sesión para firmar (una firma que puedes pegar aquí y analizar antes). Iniciar sesión no cuesta nada.',
			window:
				'El botón abre una ventana nueva en sub3.dev. Después de iniciar sesión, regresas aquí y empieza la explicación.',
			cost: (n: number) =>
				`Una explicación en palabras sencillas de una solicitud usa ${pts(n)} (un plan te da puntos); si no se genera ninguna, no se usa nada.`,
			free: 'Analizar en el navegador es gratis y no requiere iniciar sesión.',
			go: 'Iniciar sesión con sub3 y explicar',
			back: 'Iniciaste sesión con sub3: ya empieza la explicación.'
		},
		cancel: 'Cancelar',
		waiting: 'Esperando a que termine el reporte…',
		noPoints:
			'Ya no te quedan puntos. Compra un paquete de puntos o espera el siguiente ciclo de tu plan.',
		noPlan: (frozen: number) =>
			`No tienes un plan activo: los puntos se usan con un plan, así que primero suscríbete.${frozen > 0 ? ` Después ${frozen === 1 ? 'podrás volver a usar tu punto' : `podrás volver a usar tus ${p.number(frozen)} puntos`}.` : ''}`,
		subscribe: (price: string) => `Suscribirse · ${price} al mes`,
		buy: (price: string) => `Comprar puntos · ${price}`,
		yourAccount: 'Tu cuenta',
		tooMany: (seconds?: number) =>
			seconds
				? `Demasiadas solicitudes. Vuelve a intentarlo en ${p.number(seconds)} s.`
				: 'Demasiadas solicitudes. Vuelve a intentarlo en un momento.',
		notConfigured:
			'Las explicaciones en palabras sencillas no están disponibles en este servidor por ahora.',
		noAnswer: 'El servidor de Elume no respondió. Revisa la conexión.',
		retry: 'Reintentar',
		ownWording: 'la redacción del propio reporte',
		recorded: 'Esta explicación de IA se guardó junto con el caso',
		cost: (n: number) =>
			`Una explicación de una solicitud usa ${pts(n)}; si no se genera ninguna, no se usa nada. Si vuelves a consultar la misma solicitud en menos de un día, ves el último resultado y no se usa ningún punto.`,
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? 'Esta solicitud ya se contó en las últimas 24 horas: no se usó ningún punto.'
				: c.kind === 'plan' || c.kind === 'pack'
					? `${c.points === 1 ? 'Se usó 1 punto' : `Se usaron ${p.number(c.points)} puntos`}${c.kind === 'plan' ? ' de tu plan' : ' de un paquete de puntos'}${typeof c.left === 'number' ? `; ${left(c.left)}` : ''}.`
					: ''
	},
	sandbox: {
		badge: 'Sandbox: dinero de prueba',
		hint: 'La facturación usa el sandbox de sub3: USDC de prueba en Arc Testnet'
	},
	account: {
		metaTitle: 'Cuenta · Elume',
		title: 'Cuenta',
		lede: 'Analizar en el navegador es gratis y no requiere cuenta: pegar una solicitud, el reporte completo, la simulación, la evidencia, los enlaces directos y el reporte incrustable. Una cuenta solo sirve para la explicación en palabras sencillas y la API HTTP.',
		yours: 'Tu cuenta',
		unavailableTitle: 'No disponible aquí',
		unavailable: 'Este servidor no tiene cuentas configuradas. Para analizar no necesitas ninguna:',
		inspectLink: 'analiza una solicitud',
		offTitle: 'La facturación está desactivada en este servidor',
		off: 'Es una instalación de desarrollo local: la API y las explicaciones están abiertas, con una identidad de desarrollo fija.',
		signInTitle: 'Iniciar sesión',
		signInText:
			'sub3 es el servicio de inicio de sesión y pagos que usa Elume. Iniciar sesión ahí ya es una firma: tu billetera muestra un mensaje de inicio de sesión, que puedes pegar aquí y analizar antes. No hay transacción ni costo, y Elume nunca ve ninguna clave. La sesión se guarda en este navegador hasta siete días.',
		signIn: 'Iniciar sesión con sub3',
		freeNote:
			'Analizar en tu navegador es gratis, sin iniciar sesión; una explicación de IA y el análisis a través de la API usan puntos.',
		signedIn: 'Sesión iniciada',
		confirming: 'Confirmando la dirección con el servidor…',
		validUntil: (when: number) => `Sesión válida hasta ${d.time(when)}.`,
		refresh: 'Actualizar',
		signOut: 'Cerrar sesión',
		plan: 'Plan y puntos',
		activeUntil: (end: number) => `activo hasta el ${d.day(end)}`,
		ended: (end: number) => `terminó el ${d.day(end)}`,
		noPlan: 'Sin plan.',
		balance: (n: number) =>
			n === 0 ? 'Ya no te quedan puntos' : n === 1 ? 'Te queda 1 punto' : `Te quedan ${pts(n)}`,
		planPart: (n: number, end: number | null) =>
			n === 1
				? `1 de ellos es un punto del plan de este ciclo${end ? `, que vence el ${d.day(end)}` : ', que vence con el ciclo'}.`
				: `${p.number(n)} de ellos son puntos del plan de este ciclo${end ? `, que vencen el ${d.day(end)}` : ', que vencen con el ciclo'}.`,
		frozen: (n: number) =>
			n === 1
				? 'Tienes 1 punto más que podrás usar cuando tengas un plan activo.'
				: `Tienes ${p.number(n)} puntos más que podrás usar cuando tengas un plan activo.`,
		rule: (n: number) =>
			`Analizar en tu navegador no usa puntos. Una explicación de IA de una solicitud usa ${pts(n)}, igual que analizar una solicitud a través de la API. Si vuelves a consultar la misma solicitud en menos de un día, obtienes el último resultado y no se usa ningún punto; calcularla de nuevo usa ${morePts(n)}. Si falla, no se usa nada.`,
		autoExplain: (n: number) =>
			`Explicar automáticamente con IA cuando se abre un reporte (${pts(n)} por solicitud)`,
		pending: 'Todavía se está confirmando un pago.',
		buyTitle: 'Plan y paquetes de puntos',
		buyText: (sandbox: boolean) =>
			`Se paga con USDC en la página de pago de sub3${sandbox ? ', en una red de prueba con USDC de prueba' : ''}. Elume suma los puntos cuando el pago se confirma en la cadena.`,
		planEyebrow: 'Plan',
		planPoints: (n: number) => `${pts(n)} por ciclo`,
		packEyebrow: 'Paquete de puntos',
		perMonth: 'al mes',
		packTitle: (n: string) => (n === '1' ? '1 punto' : `${n} puntos`),
		packNeedsPlan: 'Los paquetes de puntos recargan un plan: primero suscríbete.',
		renew: 'Renovar',
		subscribe: 'Suscribirse',
		buy: 'Comprar',
		freeTitle: 'Gratis, sin cuenta',
		free: [
			'El reporte completo de cualquier solicitud: clasificación, contratos y código fuente, argumentos, descriptores ERC-7730, lecturas de la cadena, la simulación y todo lo que no se pudo determinar.',
			'Enlaces directos a un reporte (`/inspect#r=…`) y el reporte incrustable (`/embed`) para billeteras y dapps.',
			'El reporte se calcula en tu navegador, que lee la cadena a través de un nodo RPC. La API está explicada en la documentación.'
		],
		docsLink: 'la documentación para desarrolladores',
		apiError: {
			invalid_request: 'El servidor no aceptó la solicitud.',
			sign_in: 'Vuelve a iniciar sesión.',
			payment_required: 'Para esto se necesitan puntos.',
			not_found: 'No disponible en este servidor.',
			too_large: 'El reporte es demasiado grande para enviarlo.',
			rate_limited: 'Demasiadas solicitudes. Vuelve a intentarlo en un momento.',
			not_configured: 'No disponible en este servidor.',
			upstream:
				'Un servicio del que depende el servidor no respondió. Vuelve a intentarlo en un momento.',
			network: 'El servidor no respondió.',
			other: (status: number) => `El servidor respondió con un error (HTTP ${status}).`,
			saidBy: { server: 'texto del propio servidor', browser: 'texto del propio navegador' }
		},
		notice: {
			expired: 'Tu sesión venció o ya no es válida. Vuelve a iniciar sesión.',
			explainExpired: 'Tu sesión venció. Vuelve a iniciar sesión para obtener la explicación.',
			invalid: 'La sesión no es válida; vuelve a iniciar sesión.',
			mismatch:
				'No se pudo confirmar el inicio de sesión para esta dirección. Vuelve a iniciar sesión.',
			notConfigured: 'El inicio de sesión no está configurado en este servidor.',
			wrongSite: 'Ese enlace no lleva al sitio de sub3 de este servidor.',
			confirmed: 'Pago confirmado.',
			confirming: 'Pago recibido; esperando la confirmación…',
			stillConfirming:
				'Todavía se está confirmando. Actualiza en un minuto: el pago aparece aquí en cuanto se confirme.',
			closed: 'La ventana de sub3 se cerró antes de terminar.',
			cancelled: 'Cancelado.',
			ignored: 'Se ignoró un resultado de inicio de sesión o de pago que esta página no pidió.',
			sub3: 'sub3 se detuvo antes de terminar.',
			sub3By: 'texto de sub3',
			audience: (origin: string, audience: string) =>
				`Desde este sitio (${origin}) no se puede iniciar sesión; ábrelo en ${audience} para iniciar sesión.`
		}
	},
	embed: {
		metaTitle: 'Reporte de Elume',
		open: 'Abrir en Elume',
		waiting: 'Esperando una solicitud.',
		waitingHint:
			"Pásala en el fragmento de la URL (`#r=…`) o con `postMessage({ type: 'elume:inspect', request })`.",
		foot: 'Te explicamos lo que firmas y te mostramos lo que hace.'
	},
	docs: {
		metaTitle: 'Desarrolladores · Elume',
		description:
			'Elume para agentes y desarrolladores de apps: la API HTTP, los paquetes de puntos con x402, el reporte incrustable, los enlaces directos y el modelo de evidencia.',
		eyebrow: 'Para agentes y desarrolladores de apps',
		title: 'Desarrolladores',
		lede: 'Un solo motor, dos formas de usarlo: el reporte gratuito en un navegador (también incrustado y por enlace directo) y una API HTTP para agentes y backends. Los agentes pueden leer todo lo de abajo de una sola vez en `/llms.txt`, y el esquema legible por máquinas en `/api/v1/openapi.json`.',
		shortcut: 'En la página Analizar, presiona ⌘/Ctrl + Enter para analizar.',
		server: 'Este servidor',
		billing: 'facturación',
		billingMode: {
			live: 'en producción',
			sandbox: 'sandbox',
			off: 'desactivada',
			unconfigured: 'sin configurar'
		},
		colon: ': ',
		sentenceGap: ' ',
		aiAvailable: 'Explicación de IA',
		available: 'disponible',
		notConfigured: 'sin configurar',
		prices: (n: number) => `precio: ${pts(n)} por solicitud`,
		notAvailable: 'la API de pago no está disponible aquí: ',
		onPage: 'En esta página',
		toc: {
			evidence: 'El modelo de evidencia',
			deepLink: 'Enlaces directos',
			capture: 'Capturar una solicitud (desarrolladores)',
			embed: 'Incrustar el reporte',
			api: 'API HTTP',
			x402: 'Pagar como agente (x402)',
			errors: 'Errores'
		},
		evidenceText:
			'Un reporte es un conjunto de datos: hechos (una etiqueta y un valor) y hallazgos (un título y un detalle), clasificados como hechos, efectos, riesgos potenciales, inferencias y aspectos desconocidos. Cada uno lleva un `basis`: cómo se sabe. Ningún campo trae una evaluación de riesgo de la solicitud; no la deduzcas.',
		evidencePoints: [
			'Del más fuerte al más débil: Verified, Rpc, Claim, Simulated, Inference, Inconclusive. Un dato que se apoya en varios vale lo que el más débil.',
			'Una sección que todavía se está ejecutando está pendiente; lo pendiente, lo omitido o lo no comprobado es no determinado, nunca “ninguno”.',
			'Cada reporte trae también un `gist`: la lista breve que hace el propio motor de lo que la solicitud hace y permite; cada elemento repite un dato del reporte, con el `basis` de ese dato.',
			'Y un `brief`: la lectura en palabras sencillas como datos; cada línea es un id con campos (slots) etiquetados por rol, más sus condiciones. Muestra todas las condiciones de una línea, o no muestres la línea. Los campos y las condiciones de cada id: `/api/v1/brief-table.json`.',
			'La explicación de IA es una reformulación: cada oración cita ids de evidencia (`E1`, `E2`, …, de `evidence`), lleva el `basis` más débil entre ellos, y se descarta si no cita nada o si da un veredicto.'
		],
		deepLinkText:
			'Enlaza directamente a un reporte: `/inspect#r=<JSON en base64url>`, con `{ request, chain?, at?, appData? }`. El fragmento en sí nunca se envía a un servidor; el navegador del visitante calcula el reporte y, para leer la cadena, envía la llamada y las direcciones a un nodo RPC (el relay de Elume de forma predeterminada) y a registros públicos. Empieza la ruta con el prefijo de un idioma para elegirlo (`/zh-hans/inspect#r=…` para chino simplificado). “Copiar enlace” en un reporte genera uno.',
		deepLinkCode: 'Crear un enlace directo',
		captureText:
			'Para desarrolladores que prueban su propio sitio en su propia computadora, con una billetera que no puede copiar una solicitud: en la consola para desarrolladores de esa página, antes de hacer clic en el botón del sitio, ejecuta la línea de abajo. Cada solicitud que el sitio le hace a la billetera queda registrada como JSON; pega en Elume la línea con eth_sendTransaction, wallet_sendCalls, eth_signTypedData_v4 o personal_sign. Hazlo solo en un sitio que tú controles, y nunca ejecutes código que alguien más te envíe.',
		captureCode: 'Registrar lo que una página le pide a la billetera',
		captureCaveats: [
			'Muestra lo que envió el sitio, no lo que firmará la billetera: la billetera puede cambiar el nonce y el gas.',
			'Si no aparece nada en el registro, el sitio usa otro objeto proveedor (EIP-6963).',
			'La pestaña Red (Network) no muestra las solicitudes a la billetera (pasan por mensajes dentro de la página): un eth_estimateGas o un eth_call que aparezca ahí es solo la estimación del propio sitio.'
		],
		embedText:
			'`/embed` es el reporte sin el resto del sitio, para un iframe en una billetera o una dapp. Calcula el reporte en el navegador del usuario final (lee la cadena a través de un nodo RPC, el relay de Elume de forma predeterminada) y es gratis. Pasa la solicitud por el fragmento (como arriba, `/embed#r=…`) o por mensaje:',
		embedCode: 'Incrustarlo y comunicarse con él',
		embedTable: {
			message: 'Mensaje',
			direction: 'Sentido',
			body: 'Contenido',
			toFrame: 'hacia el marco',
			fromFrame: 'desde el marco',
			inspect: '`request` (objeto o texto exacto), `chain?`, `at?`, `appData?`, `lang?`',
			ready: 'ya está escuchando',
			report:
				'`report`: el resultado del motor como JSON simple, cuando terminaron todas las secciones',
			resize: '`height` en píxeles CSS'
		},
		embedNote:
			'Solo se leen los mensajes de la ventana que lo incrusta; el primero fija su origen, y `elume:report` y `elume:resize` van solo a ese origen. Una solicitud que se pasa solo en el fragmento se muestra, pero no se envía ningún reporte a la ventana. Agrega `?theme=light` o `?theme=dark` para fijar el tema, y `?lang=zh` para el idioma.',
		apiText:
			'JSON de entrada y de salida, CORS abierto, enteros grandes como cadenas decimales. El servidor ejecuta el mismo motor que el navegador, con dos diferencias que indica en `meta`: se ejecuta en el servidor (`ranOn`) y nunca compila el código fuente de los contratos: la verificación es la del servicio de código fuente (`sources: "trusted-channel"`).',
		configNoteStrong: 'Depende de la configuración del servidor.',
		configNote:
			'Los endpoints de pago necesitan que la facturación de sub3 esté configurada (en producción o en sandbox); si no, responden `503 not_configured`. Con la facturación desactivada (solo en desarrollo local) están abiertos. La explicación también necesita un modelo de lenguaje configurado (`ai` en `/api/v1/config`).',
		endpoints: {
			endpoint: 'Endpoint',
			auth: 'Autenticación',
			what: 'Qué hace',
			public: 'pública',
			bearerOrX402: 'Bearer (paquetes de puntos con x402)',
			bearer: 'Bearer',
			config: 'Modo de facturación, sitio y producto de sub3, si hay IA disponible, precios.',
			inspect:
				'Un reporte de una solicitud; con `explain: true`, también una explicación, al mismo precio.',
			explain:
				'Una explicación de un reporte (del navegador o de inspect). La evidencia se vuelve a calcular en el servidor.',
			account: 'Plan, puntos y enlaces de compra.',
			openapi: 'El esquema.'
		},
		inspectTitle: 'Inspect',
		inspectText:
			'Campos opcionales: `chain` (si la solicitud no indica ninguna red), `at` (`"latest"`, un número de bloque o el hash de una transacción: el estado justo antes de ella), `rpc` (solo https), `appData` (el documento de una orden de CoW, con los bytes exactos), `auditors` (direcciones de auditores ERC-8176), `explain`, `locale`.',
		request: 'Solicitud',
		deadline:
			'Si la ejecución se corta por el límite de tiempo, la respuesta sigue siendo 200, con `meta.complete: false` y las secciones sin terminar en `meta.pending`: esas secciones quedan sin determinar; no significa que no haya nada.',
		explainTitle: 'Explain',
		signInTitle: 'Inicio de sesión',
		signInText:
			'La identidad es un token de sesión de sub3 (un JWT EdDSA cuya audiencia es este origen), enviado como `Authorization: Bearer`. Las personas lo obtienen con el inicio de sesión alojado de sub3 (la página de la cuenta lo hace); los agentes que solo tienen la clave de una billetera siguen el inicio de sesión sin interfaz descrito en `/llms.txt`.',
		x402Cost: (n: number) =>
			`Costo: ${pts(n)} por solicitud (inspect, con o sin \`explain\`; o explain). Primero se usan los puntos del plan y luego los paquetes de puntos, que recargan un plan y solo se pueden usar mientras haya uno activo. No se usa nada en una ejecución que falla o no produce nada. La misma solicitud enviada otra vez en menos de un día devuelve el resultado guardado la última vez (\`meta.stored\`) y no usa ningún punto; para calcularla de nuevo, envía \`fresh: true\`, por ${morePts(n)}.`,
		x402Steps: [
			'Llama a la API. Si no hay puntos, responde `402 payment_required`: con `reason: "no_points"`, enlaces `purchase` (los recursos x402 de sub3 para paquetes de puntos) y un `checkout` alojado; o, sin un plan activo, con `reason: "no_plan"` y la página alojada `subscribe` del plan, para una persona.',
			'Si `pending` > 0, todavía se está confirmando un pago: espera y vuelve a intentar; no pagues otra vez.',
			'Si no, haz GET a una `purchase[].url` con un cliente x402 (esquema `exact`). sub3 la liquida y responde con la orden de compra.',
			'Repite la misma solicitud (una `Idempotency-Key` hace que se cobre una sola vez). Elume lee la orden de compra en sub3 y suma sus puntos exactamente una vez.'
		],
		x402More:
			'Los pasos exactos, los encabezados y las reglas para reintentar están en `/llms.txt`.',
		errorsShape: '`{ "error": "<para personas>", "code": "<para programas>" }`',
		errorCols: { status: 'Estado', code: 'Código', meaning: 'Significado' },
		errors: {
			invalid_request: 'El cuerpo no es una solicitud que esta API pueda leer.',
			sign_in: 'Falta el token, venció o es de otro origen.',
			payment_required:
				'No hay puntos que usar: no queda ninguno (`no_points`) o no hay un plan activo (`no_plan`); se incluye qué comprar.',
			too_large: 'El cuerpo es demasiado grande.',
			conflict:
				'La misma solicitud ya se está ejecutando para esta cuenta; vuelve a intentarlo cuando termine.',
			rate_limited:
				'Demasiadas solicitudes de esta cuenta o dirección en poco tiempo (igual para inspect que para explain); espera los segundos que indica `Retry-After`.',
			unfaithful:
				'Ninguna explicación pasó la revisión contra la evidencia. No se usó ningún punto.',
			not_configured:
				'No está configurado aquí, o sub3 o el modelo no respondió: es desconocido, nunca “sin pagar”.'
		}
	},
	error: {
		notFoundTitle: 'Página no encontrada',
		notFound: 'No hay ninguna página en esta URL.',
		noCase: 'No hay ningún caso en esta URL.',
		failedTitle: 'No se pudo mostrar esta página',
		failed: 'Algo salió mal al mostrarla. Intenta volver a cargarla.',
		status: (code: number) => `Error ${code}`,
		metaTitle: (title: string) => `${title} · Elume`,
		inspect: 'Analizar una solicitud',
		cases: 'Ver los casos'
	}
} satisfies Messages;
