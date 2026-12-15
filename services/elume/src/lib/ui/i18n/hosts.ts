/**
 * The privacy page's host list (#lib/hosts.ts, English: the one source, also served by
 * `/api/v1/config`) in each served locale's words, keyed by entry id (`hosts.<key>.ts`). English
 * is the list itself (`null`); a served locale without its file is a type error.
 */
import type { HostId, HostWords } from '#lib/hosts.ts';
import type { LangKey } from '#lib/locale/registry.ts';
import { hostsZh } from './hosts.zh.ts';
import { hostsId } from './hosts.id.ts';
import { hostsVi } from './hosts.vi.ts';
import { hostsKo } from './hosts.ko.ts';
import { hostsJa } from './hosts.ja.ts';
import { hostsIt } from './hosts.it.ts';
import { hostsTr } from './hosts.tr.ts';
import { hostsEsMx } from './hosts.es-MX.ts';
import { hostsFr } from './hosts.fr.ts';
import { hostsDe } from './hosts.de.ts';
import { hostsPtBr } from './hosts.pt-BR.ts';
import { hostsZhHk } from './hosts.zh-HK.ts';
import { hostsRu } from './hosts.ru.ts';
import { hostsZhTw } from './hosts.zh-TW.ts';

export type { HostWords } from '#lib/hosts.ts';

export const HOST_WORDS: Record<LangKey, Readonly<Record<HostId, HostWords>> | null> = {
	en: null,
	zh: hostsZh,
	id: hostsId,
	vi: hostsVi,
	ko: hostsKo,
	ja: hostsJa,
	it: hostsIt,
	tr: hostsTr,
	'es-MX': hostsEsMx,
	fr: hostsFr,
	de: hostsDe,
	'pt-BR': hostsPtBr,
	'zh-HK': hostsZhHk,
	ru: hostsRu,
	'zh-TW': hostsZhTw
};
