// Explicit public source list, served at /examples/<path>. Never expose .env files, databases or arbitrary paths.
import readme from '../../../../examples/README.md?raw';
import createProduct from '../../../../examples/create-product.md?raw';
import frameworks from '../../../../examples/frameworks.md?raw';
import cliPackage from '../../../../examples/cli/package.json?raw';
import cliTest from '../../../../examples/cli/sub3.test.mjs?raw';
import nodeReadme from '../../../../examples/node/README.md?raw';
import nodeEnv from '../../../../examples/node/.env.example?raw';
import nodePackage from '../../../../examples/node/package.json?raw';
import nodeConfig from '../../../../examples/node/config.mjs?raw';
import nodeServer from '../../../../examples/node/server.mjs?raw';
import nodeSub3 from '../../../../examples/node/sub3.mjs?raw';
import nodeLedger from '../../../../examples/node/ledger.mjs?raw';
import nodeSqlite from '../../../../examples/node/sqlite.mjs?raw';
import nodeAppRoutes from '../../../../examples/node/app.mjs?raw';
import nodeLogo from '../../../../examples/node/public/logo.svg?raw';
import testingReadme from '../../../../examples/testing/README.md?raw';
import testingFake from '../../../../examples/testing/fake-sub3.mjs?raw';
import cloudflareReadme from '../../../../examples/cloudflare/README.md?raw';
import cloudflareWrangler from '../../../../examples/cloudflare/wrangler.jsonc?raw';
import cloudflareWorker from '../../../../examples/cloudflare/worker.mjs?raw';
import cloudflarePackage from '../../../../examples/cloudflare/package.json?raw';
import nodeIndex from '../../../../examples/node/public/index.html?raw';
import nodeApp from '../../../../examples/node/public/app.js?raw';
import nodeBrowser from '../../../../examples/node/public/sub3.js?raw';
import nodeI18n from '../../../../examples/node/public/i18n.js?raw';
import nodeEnglish from '../../../../examples/node/public/messages/en.js?raw';
import nodeHttpTest from '../../../../examples/node/test/http.test.mjs?raw';
import nodeLedgerTest from '../../../../examples/node/test/ledger.test.mjs?raw';
import nodeLedgerWorker from '../../../../examples/node/test/ledger-worker.mjs?raw';
import agentReadme from '../../../../examples/agent/README.md?raw';
import agentPackage from '../../../../examples/agent/package.json?raw';
import agentSource from '../../../../examples/agent/agent.mjs?raw';
import agentTest from '../../../../examples/agent/test/agent.test.mjs?raw';
import { cli } from './cli';

export const sources: Record<string, string> = {
	'README.md': readme,
	'create-product.md': createProduct,
	'frameworks.md': frameworks,
	'cli/sub3.mjs': cli,
	'cli/package.json': cliPackage,
	'cli/sub3.test.mjs': cliTest,
	'node/README.md': nodeReadme,
	'node/.env.example': nodeEnv,
	'node/package.json': nodePackage,
	'node/config.mjs': nodeConfig,
	'node/sub3.mjs': nodeSub3,
	'node/ledger.mjs': nodeLedger,
	'node/sqlite.mjs': nodeSqlite,
	'node/app.mjs': nodeAppRoutes,
	'node/server.mjs': nodeServer,
	'node/public/sub3.js': nodeBrowser,
	'node/public/app.js': nodeApp,
	'node/public/index.html': nodeIndex,
	'node/public/i18n.js': nodeI18n,
	'node/public/messages/en.js': nodeEnglish,
	'node/public/logo.svg': nodeLogo,
	'node/test/http.test.mjs': nodeHttpTest,
	'node/test/ledger.test.mjs': nodeLedgerTest,
	'node/test/ledger-worker.mjs': nodeLedgerWorker,
	'testing/README.md': testingReadme,
	'testing/fake-sub3.mjs': testingFake,
	'cloudflare/README.md': cloudflareReadme,
	'cloudflare/wrangler.jsonc': cloudflareWrangler,
	'cloudflare/worker.mjs': cloudflareWorker,
	'cloudflare/package.json': cloudflarePackage,
	'agent/README.md': agentReadme,
	'agent/package.json': agentPackage,
	'agent/agent.mjs': agentSource,
	'agent/test/agent.test.mjs': agentTest
};
