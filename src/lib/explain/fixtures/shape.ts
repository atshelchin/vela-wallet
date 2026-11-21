// Fixtures written with only the fields they are about. The generated types
// grow with every core round; a fixture typed against them in full breaks on
// each additive field. Typed as a deep partial of the generated type, a fixture
// still has every field it does give checked (names, enum tags, value types),
// and the reader under test is defensive about what is absent.
import type { ReportJson } from '../types.ts';

export type DeepPartial<T> = T extends (infer U)[]
	? DeepPartial<U>[]
	: T extends object
		? { [K in keyof T]?: DeepPartial<T[K]> }
		: T;

/** A report fixture: checked field by field, complete only where it needs to be. */
export const report = (x: DeepPartial<ReportJson>): ReportJson => x as ReportJson;
