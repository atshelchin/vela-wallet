// The management CLI as served at /sub3.mjs: examples/cli/sub3.mjs with the contract ABI inlined (so the one
// file runs anywhere with `npm install viem`) and this deployment's environment as its default.
import source from '../../../../examples/cli/sub3.mjs?raw';
import abi from '../../../../interfaces/abi/Sub3Checkout.v2.json?raw';
import { ENVIRONMENT } from '../config';

export const ABI_IMPORT =
	"import abi from '../../interfaces/abi/Sub3Checkout.v2.json' with { type: 'json' };";
export const DEFAULT_ENVIRONMENT = "const DEFAULT_ENVIRONMENT = 'production';";

/** Inline the ABI and set the default environment; fails the build if the source no longer matches. */
export function serveCli(code: string, abiJson: string, environment: string): string {
	for (const marker of [ABI_IMPORT, DEFAULT_ENVIRONMENT])
		if (code.split(marker).length !== 2)
			throw new Error(`examples/cli/sub3.mjs: expected ${marker}`);
	return code
		.replace(ABI_IMPORT, () => `const abi = ${JSON.stringify(JSON.parse(abiJson))};`)
		.replace(DEFAULT_ENVIRONMENT, () => `const DEFAULT_ENVIRONMENT = '${environment}';`);
}

export const cli: string = serveCli(source, abi, ENVIRONMENT);
