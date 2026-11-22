// The page's English, the source of every translation (messages/<locale>.json, one per language of i18n.js).
// Keys say where the text is. {name} is filled in by the page; an object is chosen by {count}'s plural form.
// Markup: only <code>, <strong>, <em>, <small> and <a> (its address comes from the page). Notes for translators
// are in ../../messages.context.json.
export default {
	'page.title': 'sub3 example',
	'page.brand': 'sub3 example',
	'page.networkLabel': 'Network',
	'page.signOut': 'Sign out',
	'page.loading': 'Loading…',
	'page.language': 'Language',

	'suggest.text': 'This page is also in English.',
	'suggest.action': 'Read it in English',
	'suggest.dismiss': 'No thanks',

	'intro.title': 'A small app that takes payments with sub3',
	'intro.lead': 'Use it as a customer would, and see the code behind each step.',
	'intro.skipSteps': 'Skip the steps',
	'intro.everything': 'Everything at once.',
	'intro.guidedTour': 'Take the guided tour',

	'setup.needsSandbox': 'Sandbox: test USDC is free from <a>the faucet</a>. About two minutes.',
	'setup.fundsSandbox': 'Test USDC on Arc Testnet is free from <a>the faucet</a>.',
	'setup.needsMainnet': 'Mainnet: payments are real USDC.',
	'setup.needsTrySandbox': '<a>Try the sandbox</a> for free.',
	'setup.fundsMainnet': 'Real USDC here.',
	'setup.fundsSwitch': '<a>Switch to the sandbox</a>.',
	'setup.needsLocal': 'Local sub3 stack.',

	'network.production': 'Mainnet',
	'network.sandbox': 'Sandbox',
	'network.local': 'Local',

	'step.userSees': 'Your user sees',
	'step.codeDoes': 'Your code does',
	'step.showCode': 'Show the code',
	'step.opens': 'Opens',
	'step.serverAsks': 'Your server asks',
	'step.inBrowser': 'In the browser, <code>public/app.js</code>',
	'step.sr': 'Step {step} of 5:',
	'step.srDone': 'Step {step} of 5, done:',

	'step1.title': 'Sign in with a wallet',
	'step1.button': 'Sign in with a wallet',
	'step1.signedInAs': 'Signed in as {address}',
	'step1.yourWallet': 'your wallet',
	'step1.dev':
		'The user signs a message with their wallet. sub3 returns a JWT that your server verifies: no passwords.',
	'step1.popup': 'Open sub3 in a popup instead',
	'step1.serverCaption':
		"On the server, <code>sub3.mjs</code>: the token's subject is the user's address",

	'step2.title': 'See what the app knows about you',
	'step2.account': 'Your account',
	'step2.refresh': 'Refresh',
	'step2.tryAgain': 'Try again',
	'step2.dev':
		"One question per user. Allowance and credits are this app's own numbers, not sub3's.",
	'step2.sub3Answers': 'sub3 answers',
	'step2.rawLabel': "sub3's answer to GET /v1/access",
	'step2.accessCaption':
		'On the server, <code>sub3.mjs</code>: the one read, cached for 30 seconds',
	'step2.rulesCaption':
		"<code>config.mjs</code>: this app's rules turn the answer into what the user may do",
	'step2.next': 'Next: buy something',

	'account.plan': 'Plan',
	'account.allowance': 'Allowance',
	'account.credits': 'Credits',
	'account.lifetime': 'Lifetime',
	'account.nonePlan': 'None',
	'account.noneAllowance': 'None',
	'account.noneLifetime': 'None',
	'account.planUntil': '{plan}, until {date}',
	'account.allowanceLeft': { one: '{count} left this cycle', other: '{count} left this cycle' },
	'account.allowanceOf': {
		one: '{count} of {per} left this cycle',
		other: '{count} of {per} left this cycle'
	},
	'account.creditsConfirming': {
		one: '{credits} ({count} payment confirming)',
		other: '{credits} ({count} payments confirming)'
	},
	'account.signInFirst': 'Sign in first.',
	'account.loadFailed': 'Could not load your account. You are still signed in.',

	'step3.title': "Buy something on sub3's checkout",
	'step3.shopTitle': 'What you can buy',
	'step3.upgradeNote': 'An upgrade starts now at full price; the rest of the old plan is lost.',
	'step3.dev':
		'Items and prices come from sub3. Each button is a link to its checkout, and the money goes straight to the merchant.',
	'step3.firstButtonOpens': 'The first button opens',
	'step3.helperCaption': '<code>public/sub3.js</code>, the helper to copy into your frontend',
	'step3.skip': 'Skip this step',

	'shop.nothingForSale': 'This product has nothing for sale yet.',
	'shop.signInToBuy': 'Sign in to buy.',
	'shop.subscribe': 'Subscribe',
	'shop.renew': 'Renew',
	'shop.upgrade': 'Upgrade',
	'shop.after': 'After {date}',
	'shop.subscribe1': 'Subscribe: 1 month',
	'shop.subscribe12': 'Subscribe: 12 months',
	'shop.renew1': 'Renew: 1 month',
	'shop.renew12': 'Renew: 12 months',
	'shop.upgrade1': 'Upgrade: 1 month',
	'shop.upgrade12': 'Upgrade: 12 months',
	'shop.price': '{price}',
	'shop.priceMonthly': '{price}<small> / month</small>',
	'shop.priceOnce': '{price}<small> once</small>',
	'shop.tierRuns': { one: '{count} run a month.', other: '{count} runs a month.' },
	'shop.tierRunsPremium': {
		one: '{count} run a month, premium feature.',
		other: '{count} runs a month, premium feature.'
	},
	'shop.tierYear': '12 months: {price}.',
	'shop.yourPlan': 'Your plan, until {date}.',
	'shop.lifetimeDetail': 'Premium feature, for good. Runs still cost credits.',
	'shop.owned': 'You own this.',
	'shop.ownedButton': 'Owned',
	'shop.buy': 'Buy',
	'shop.buy5': 'Buy 5',
	'shop.perRun': { one: '{count} per run.', other: '{count} per run.' },
	'shop.packDetail': {
		one: '{count} credit, {cost} per run.',
		other: '{count} credits, {cost} per run.'
	},

	'step4.title': 'Come back and see what changed',
	'step4.checkAgain': 'Check again',
	'step4.dev':
		'The result in the URL is only a hint. Your server looks the order up and reads access again: no webhooks.',
	'step4.caption': 'On the server, <code>sub3.mjs</code>: pending until the payment is confirmed',
	'step4.aside':
		"A result that never arrives is found later: <code>syncPacks</code> lists the user's orders (<code>GET /v1/orders</code>) and credits each receipt once.",

	'change.nothingYet': 'Nothing bought yet',
	'change.whatShows': 'What a payment changes shows here.',
	'change.confirmed': 'Payment confirmed',
	'change.nothingChanged': 'Nothing changed in your account.',
	'change.checking': 'Checking your payment…',
	'change.notYet': 'Payment not confirmed yet',
	'change.notLost': 'It will not be lost.',
	'step4.next': 'Next: use it',

	'step5.title': 'Use what you bought',
	'step5.feature': 'Uppercase a text',
	'step5.textLabel': 'Text',
	'step5.run': 'Run',
	'step5.premium': 'Use the premium feature {rule}',
	'step5.dev':
		"Charged in this app's own ledger, in one transaction: allowance first, then credits. sub3 is not called.",
	'step5.pageSends': 'Your page sends',
	'step5.fail': 'Make the next run fail',
	'step5.serverCaption': 'On the server, <code>app.mjs</code>',
	'step5.ledgerCaption':
		'<code>ledger.mjs</code>, inside <code>reserve</code>: one database transaction',
	'step5.aside':
		'A retry with the same <code>Idempotency-Key</code> is not charged again, and a failed run gives back what it took.',
	'step5.finish': 'Finish',
	'step5.skipToEnd': 'Skip to the end',

	'use.runsLeft': { one: '{count} run left this cycle', other: '{count} runs left this cycle' },
	'use.credits': { one: '{count} credit', other: '{count} credits' },
	'use.have': 'You have {what}.',
	'use.haveBoth': 'You have {runs} and {credits}.',
	'use.signInToRun': 'Sign in to run it.',
	'use.unlocked': '(unlocked)',
	'use.locked': '(locked)',
	'use.newId': '<a new id per click>',
	'use.buyPack': 'Buy {item} for {price}',
	'use.tookAllowance': "Took {cost} from this cycle's allowance.",
	'use.tookCredits': 'Took {cost} from your credits.',
	'use.noPacks': 'This product sells no credit packs.',

	'summary.signedInAs': 'Signed in as {address}',
	'summary.signedIn': 'Signed in',
	'summary.planLeft': {
		one: '{plan}, {count} left this cycle',
		other: '{plan}, {count} left this cycle'
	},
	'summary.noPlan': 'No plan',
	'summary.credits': { one: '{count} credit', other: '{count} credits' },
	'summary.nothingBought': 'Nothing bought',
	'summary.bought': 'Bought {item}',
	'summary.skipped': 'Skipped',
	'summary.confirmed': 'Confirmed by your server',
	'summary.confirming': 'Confirming',
	'summary.ran': { one: 'Ran {count} time', other: 'Ran {count} times' },

	'notice.confirming': 'Payment received, waiting for confirmation…',
	'notice.stillConfirming': 'Still confirming. Refresh in a minute; the payment will not be lost.',
	'notice.paymentConfirmed': 'Payment confirmed: {item}.',

	'activity.title': 'What just happened',
	'log.config': {
		one: '{product}: {count} item read from sub3 (GET /v1/products).',
		other: '{product}: {count} items read from sub3 (GET /v1/products).'
	},
	'log.signedIn': 'Signed in',
	'log.signedInDetail':
		'sub3 /login returned a session token; your backend verified it (sub3.mjs verifySession).',
	'log.askedAccess': 'Your backend asked sub3 what this wallet has',
	'log.checkout': 'Checkout',
	'log.checkoutDetail':
		'Paid {item} on sub3 /checkout. The result is only a hint: your backend checked the order and re-read sub3.',
	'log.afterPayment': 'After the payment',
	'log.refreshed': 'Refreshed (packs paid since are credited once, from GET /v1/orders)',
	'log.access': '{why}: {state}. Credits {credits} come from your ledger.',
	'log.accessTier': '{tier} (level {level}) until {date}, cycle {cycle}',
	'log.accessNone': 'no active tier',
	'log.accessOwns': '{state}, owns {items}',
	'log.ranIt': 'Ran it',
	'log.ranAllowance':
		"charged {cost} from this cycle's allowance in your ledger (ledger.mjs reserve).",
	'log.ranCredits': 'charged {cost} from your credits in your ledger (ledger.mjs reserve).',
	'log.refused': 'Refused',
	'log.refusedDetail': 'POST /api/run answered {status}: {message}',
	'log.error': 'Error',

	'next.title': 'Add sub3 to your own app',
	'next.lead': 'Two hosted pages and one API question. No SDK, no API key.',
	'next.create': 'Create your product',
	'next.dashboard': 'Open the sandbox dashboard',
	'next.agent': 'Give your coding agent one sentence',
	'next.prompt': 'Add sub3 to this app for my product <handle/key>, following {url}.',
	'next.copy': 'Copy',
	'next.copied': 'Copied',
	'next.selected': 'Selected',
	'next.yourself': 'Or write it yourself',
	'next.guide': 'Step-by-step guide',
	'next.source': 'Source of this demo',
	'next.showAll': 'Show everything at once',
	'next.startAgain': 'Start again',

	'footer.about': 'A demo of sub3.',
	'footer.source': 'Source',
	'footer.guide': 'Integration guide',

	// What sub3's pages and this app's server answer, in the user's words.
	'errors.checkoutCancelled': 'Checkout cancelled. Nothing was paid.',
	'errors.signInCancelled': 'Sign-in cancelled.',
	'errors.alreadyOwned': 'You already own this item.',
	'errors.windowClosed': 'The sub3 window was closed. If you did pay, Refresh finds the payment.',
	'errors.popupBlocked': 'The popup was blocked. Allow popups or use redirects.',
	'errors.couldNotStart': 'This demo could not start. {reason}. <a>Reload the page</a>',
	'errors.serverAnswered': 'The server answered {status}',
	'errors.signInFirst': 'Sign in first',
	'errors.signInAgain': 'Sign in again',
	'errors.invalidSession': 'Invalid session',
	'errors.sessionUnchecked': 'Could not check your session; try again',
	'errors.premiumNeeds':
		'The premium feature needs a tier of level {level} or higher, or any lifetime item',
	'errors.notEnoughCredits': 'Not enough credits: buy a pack to continue',
	'errors.stillRunning': 'This action is still running',
	'errors.actionFailed': 'The action failed; nothing was charged',
	'errors.keyReused': 'This Idempotency-Key was used for another request',
	'errors.notYourOrder': 'This order is not for this product and account',
	'errors.invalidOrder': 'Invalid order',
	'errors.unreachable': 'sub3 could not be reached; try again',
	'errors.busy': 'sub3 could not answer right now; try again',
	'errors.unexpected': 'Unexpected answer from sub3',
	'errors.unexpectedReceipt': 'Unexpected receipt from sub3',
	'errors.somethingWrong': 'Something went wrong'
};
