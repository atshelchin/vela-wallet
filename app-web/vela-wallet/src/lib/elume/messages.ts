/**
 * Spec 110 I2, I3: the words of the explained block and of an account's
 * Elume row — no imports, so the build-time i18n engine can read the keys.
 */
/** The leaves of `componentsUi.signing.elume`. */
export const ELUME_KEYS = [
	'explain',
	'privacy',
	'signingIn',
	'signInFailed',
	'armed',
	'waiting',
	'says',
	'more',
	'read',
	'nothing',
	'noPlan',
	'noPoints',
	'signedOut',
	'watch',
	'gradeFact',
	'gradeSimulation',
	'gradeInference',
	'gradeClaim',
	'gradeInconclusive',
	'settingsTitle',
	'settingsOff',
	'settingsOn',
	'settingsPlan',
	'settingsNoPlan',
	'settingsPoints',
	'settingsManage',
	'settingsDisconnect',
	'settingsDisconnected'
] as const;
export type ElumeMessages = Record<(typeof ELUME_KEYS)[number], string>;
