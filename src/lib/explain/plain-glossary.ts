/**
 * The curated glossary the plain paragraph may gloss from (at most one entry per paragraph): a
 * term, how it is written, and one short inline gloss in each language. The model may paraphrase
 * a gloss, never define a term otherwise; the verifier holds it to these words.
 *
 * Its keys are the UI glossary's (`src/lib/ui/i18n/glossary`) where that glossary has the term,
 * with a form in common (`plain-glossary.spec.ts` checks it), so the paragraph and the Simple
 * mode's underlined terms say the same thing; `delegate`, `revoke` and `userOperation` are terms
 * the UI glossary does not have yet. Kept here because nothing in `explain/` imports the UI.
 */
import { type ExplainKey } from '#lib/explain/lang.ts';
export interface PlainGloss {
	key: string;
	/** The term as the paragraph keeps it. */
	term: Record<ExplainKey, string>;
	/** How it is written in a sentence, longest first. */
	forms: Record<ExplainKey, string[]>;
	/** One short gloss: what it lets happen, no verdict, no advice. */
	gloss: Record<ExplainKey, string>;
}

export const PLAIN_GLOSSARY: PlainGloss[] = [
	{
		key: 'allowance',
		term: { en: 'approve', zh: '授权', 'zh-TW': '授權' },
		forms: {
			en: ['allowance', 'approval', 'approve'],
			zh: ['授权'],
			'zh-TW': ['授權額度', '授權']
		},
		gloss: {
			en: 'lets it take this token from you later',
			zh: '允许它之后从你这里转走这种代币',
			'zh-TW': '讓它之後可以從你這裡轉走這種代幣'
		}
	},
	{
		key: 'unlimited',
		term: { en: 'unlimited', zh: '无上限', 'zh-TW': '無上限' },
		forms: {
			en: ['unlimited', 'no limit', 'any amount'],
			zh: ['无上限', '不设上限'],
			'zh-TW': ['無上限', '不設上限', '沒有上限']
		},
		// What the term adds is that no figure caps it. "All of this token you hold, now and later"
		// was carried into the sentence beside the card's own "all your X" (round 8: "may take all
		// of your FIONA, now and later").
		gloss: {
			en: 'no cap on how much it may take',
			zh: '能转走的数额没有上限',
			'zh-TW': '能轉走的數量沒有上限'
		}
	},
	{
		key: 'permit2',
		term: { en: 'Permit2', zh: 'Permit2', 'zh-TW': 'Permit2' },
		forms: { en: ['Permit2'], zh: ['Permit2'], 'zh-TW': ['Permit2'] },
		gloss: {
			en: "Uniswap's contract for managing token allowances",
			zh: 'Uniswap 统一管理代币授权的合约',
			'zh-TW': 'Uniswap 集中管理代幣授權的合約'
		}
	},
	{
		key: 'signature',
		term: { en: 'signature', zh: '签名', 'zh-TW': '簽名' },
		forms: { en: ['signature', 'signing'], zh: ['签名'], 'zh-TW': ['簽名'] },
		gloss: {
			en: 'signing alone sends nothing to the chain',
			zh: '签名本身不上链',
			'zh-TW': '光是簽署，鏈上不會有任何變動'
		}
	},
	{
		key: 'order',
		term: { en: 'order', zh: '订单', 'zh-TW': '訂單' },
		forms: { en: ['order'], zh: ['订单'], 'zh-TW': ['訂單'] },
		gloss: {
			en: 'a signed offer others can fill before it expires',
			zh: '签好的买卖意向，别人可在截止前成交',
			'zh-TW': '簽好的交易意向，別人可以在截止時間前成交'
		}
	},
	{
		key: 'delegate',
		term: { en: 'delegate', zh: '委托', 'zh-TW': '委託' },
		forms: { en: ['delegate', 'delegation'], zh: ['委托'], 'zh-TW': ['委託'] },
		gloss: {
			en: 'lets it act for you there',
			zh: '让对方在那里代你操作',
			'zh-TW': '讓對方在那裡代你操作'
		}
	},
	{
		key: 'eip7702',
		term: { en: 'EIP-7702', zh: 'EIP-7702', 'zh-TW': 'EIP-7702' },
		forms: { en: ['EIP-7702'], zh: ['EIP-7702'], 'zh-TW': ['EIP-7702'] },
		gloss: {
			en: "the account runs that contract's code from then on",
			zh: '账户此后运行那个合约的代码',
			'zh-TW': '帳戶從此執行那個合約的程式碼'
		}
	},
	{
		key: 'safe',
		term: { en: 'Safe', zh: 'Safe', 'zh-TW': 'Safe' },
		forms: { en: ['Safe'], zh: ['Safe'], 'zh-TW': ['Safe'] },
		gloss: {
			en: "a multisig wallet: its assets move only with enough owners' signatures",
			zh: '多签钱包，要足够多的签名者同意才能动用资产',
			'zh-TW': '多簽錢包：要有規定人數的擁有者同意，才能動用資產'
		}
	},
	{
		key: 'revoke',
		term: { en: 'revoke', zh: '撤销授权', 'zh-TW': '撤銷授權' },
		forms: { en: ['revoke', 'revokes'], zh: ['撤销授权', '撤销'], 'zh-TW': ['撤銷授權', '撤銷'] },
		gloss: {
			en: 'sets what it may still take to zero',
			zh: '把对方还能转走的额度设为 0',
			'zh-TW': '把對方還能轉走的額度設為 0'
		}
	},
	{
		key: 'userOperation',
		term: { en: 'user operation', zh: '用户操作', 'zh-TW': '使用者操作' },
		forms: { en: ['user operation'], zh: ['用户操作'], 'zh-TW': ['使用者操作'] },
		gloss: {
			en: 'calls your smart account runs, submitted to the chain by a bundler',
			zh: '智能账户要执行的调用，由打包者提交上链',
			'zh-TW': '智能帳戶要執行的呼叫，由 Bundler 送上鏈'
		}
	}
];

/** The UI glossary key each entry matches, where that glossary has the term. */
export const UI_KEY: Record<string, string | null> = {
	allowance: 'allowance',
	unlimited: 'unlimited',
	permit2: 'permit2',
	signature: 'signature',
	order: 'order',
	delegate: null,
	eip7702: 'eip7702',
	safe: 'safe',
	revoke: null,
	userOperation: null
};
