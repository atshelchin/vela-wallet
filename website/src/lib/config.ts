// Where the sub3 API and relay live. Override for local development with PUBLIC_SUB3_API (e.g. http://127.0.0.1:8788).

export const API: string = (import.meta.env.PUBLIC_SUB3_API as string | undefined) ?? 'https://api.sub3.dev';

/** The PeerConnect relay, mounted under the API's /relay. */
export const RELAY: string = `${API.replace(/^http/, 'ws')}/relay`;

/** The bridge page a wallet's dApp browser opens from the QR code. */
export const BRIDGE_PATH = '/connect';

export const SITE_NAME = 'sub3';

/** This deployment's site (PUBLIC_SUB3_SITE): https://sub3.dev, or a test deployment. */
export const SITE: string = (import.meta.env.PUBLIC_SUB3_SITE as string | undefined) ?? 'https://sub3.dev';
