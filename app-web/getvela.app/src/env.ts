/**
 * The Worker's runtime environment (secrets and vars), read when the app
 * starts and imported from `$app/env/private`. None is public: nothing here
 * reaches a browser.
 *
 * The site has none today: the bug report endpoint and its GitHub token went
 * with spec 111 D18. Every variable added here must be optional; an unset
 * secret reads as `''`, which the route that needs it answers as "not
 * configured" rather than failing to start.
 */
import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({});
