/**
 * Строки хода проверки от ядра («Reading the latest block…») и несколько частых значений
 * по-русски: `{}` — значение ядра, оно ставится на место `{0}`, `{1}`… как есть. Только автор
 * русской локали правит этот файл (docs/locales.md).
 */
import type { StepWords } from './steps.ts';

export const STEPS_RU = {
	lines: {
		'Reading the latest block…': 'Читаем последний блок…',
		'Reading the chain…': 'Читаем данные сети…',
		'Reading the code on chain…': 'Читаем код в сети…',
		"Reading the implementation's code…": 'Читаем код контракта реализации…',
		'Reading balances…': 'Читаем балансы…',
		"Reading the moved tokens' balances before and after…":
			'Читаем балансы переведённых токенов до и после…',
		'Reading the ERC-7730 registry and rendering with its descriptor…':
			'Читаем реестр ERC-7730 и разбираем запрос по файлу описания…',
		"Asking CoW's API for the app data…": 'Запрашиваем app data у API CoW…',
		'Starting the simulation…': 'Запускаем симуляцию…',
		'Simulating: round {}, {} state reads so far…':
			'Симуляция: раунд {0}, прочитано значений состояния: {1}…',
		'Reading state: round {}, {} reads so far…': 'Читаем состояние: раунд {0}, прочитано: {1}…',
		'Asking {} for verified sources…': 'Запрашиваем верифицированный исходный код у {0}…',
		'Asking {} for verified sources for the implementation…':
			'Запрашиваем верифицированный исходный код контракта реализации у {0}…',
		'Checking whether it is a proxy…': 'Проверяем, прокси ли это…',
		'Looking up the selector on 4byte.sourcify.dev…': 'Ищем селектор на 4byte.sourcify.dev…',
		'Looking up transaction {} on {}…': 'Ищем транзакцию {0} в сети {1}…',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'Ищем транзакцию {0} через ретранслятор Elume в обслуживаемых им сетях (всего: {1}, уже ответили: {2})…',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'Читаем профиль {0} (сеть, обозреватель блоков, провайдеры)…',
		'Reading…': 'Читаем…',
		"of the chain's native coin (18 decimals)": 'в нативной монете сети (18 десятичных знаков)',
		none: 'нет',
		'not set': 'не задано'
	},
	compiling: 'Компилируем исходный код контракта в браузере…',
	nativeUnit: '{n} в нативной монете сети (18 десятичных знаков)'
} satisfies StepWords;
