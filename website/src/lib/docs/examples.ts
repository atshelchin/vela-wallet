// Explicit public source list. Never expose .env files, databases or arbitrary filesystem paths.
import source0 from '../../../../examples/README.md?raw';
import source1 from '../../../../examples/frameworks.md?raw';
import source2 from '../../../../examples/node/README.md?raw';
import source3 from '../../../../examples/node/.env.example?raw';
import source4 from '../../../../examples/node/package.json?raw';
import source5 from '../../../../examples/node/package-lock.json?raw';
import source6 from '../../../../examples/node/config.mjs?raw';
import source7 from '../../../../examples/node/server.mjs?raw';
import source8 from '../../../../examples/node/sub3.mjs?raw';
import source9 from '../../../../examples/node/ledger.mjs?raw';
import source10 from '../../../../examples/node/public/index.html?raw';
import source11 from '../../../../examples/node/public/app.js?raw';
import source12 from '../../../../examples/node/public/sub3.js?raw';
import source13 from '../../../../examples/node/test/http.test.mjs?raw';
import source14 from '../../../../examples/node/test/ledger.test.mjs?raw';
import source15 from '../../../../examples/node/test/ledger-worker.mjs?raw';

import source16 from '../../../../examples/create-product.md?raw';
import source17 from '../../../../examples/node/product.mjs?raw';
import source18 from '../../../../examples/node/create-product.mjs?raw';
import source19 from '../../../../examples/node/product.local.json?raw';
import source20 from '../../../../examples/node/test/product.test.mjs?raw';

export const sources: Record<string, string> = {
	'README.md': source0,
	'create-product.md': source16,
	'node/product.mjs': source17,
	'node/create-product.mjs': source18,
	'node/product.local.json': source19,
	'node/test/product.test.mjs': source20,
	'frameworks.md': source1,
	'node/README.md': source2,
	'node/.env.example': source3,
	'node/package.json': source4,
	'node/package-lock.json': source5,
	'node/config.mjs': source6,
	'node/server.mjs': source7,
	'node/sub3.mjs': source8,
	'node/ledger.mjs': source9,
	'node/public/index.html': source10,
	'node/public/app.js': source11,
	'node/public/sub3.js': source12,
	'node/test/http.test.mjs': source13,
	'node/test/ledger.test.mjs': source14,
	'node/test/ledger-worker.mjs': source15
};
