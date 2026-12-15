/** The words for a section that did not run or has not finished. */
import type { Messages } from '../i18n/en.ts';
import type { NotRun } from '../report/gather.ts';

export function notRunText(n: NotRun, t: Messages): string {
	if (n.reason === 'pending') return n.evText;
	if (n.reason === 'skipped') {
		return n.what === 'simulated'
			? t.report.notRun.skippedSimulation(n.evText)
			: t.report.notRun.skippedChain(n.evText);
	}
	return {
		checked: t.report.notRun.noChainChecked,
		rendered: t.report.notRun.noChainRendered,
		simulated: t.report.notRun.noChainSimulated,
		read: t.report.notRun.noChainRead
	}[n.what];
}

/** A section's name: the interface's word for Elume's own sections, the core's title otherwise. */
export function sectionName(section: string, t: Messages): string {
	return (
		{
			Simulation: t.report.panel.simulation,
			'Read from the chain': t.report.panel.chain,
			'App data': t.report.panel.appData
		}[section] ?? section
	);
}
