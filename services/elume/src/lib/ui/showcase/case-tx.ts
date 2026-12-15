/**
 * Elume's recorded cases by the mined transaction each was built from (its snapshot's `meta.tx`,
 * held to it by snapshots.spec.ts): a transaction looked up by its hash that is one of them links
 * to its case (u23 D9). A small table, so the page loads no snapshot to know it.
 */
export const CASE_OF_TX: Readonly<Record<string, string>> = {
	'0x7bcec7b96e7dc77e321eb04d00f6e39944e9065adca98b3e80a24da9cdca4e12': 'aave-borrow',
	'0xbfaeb3d36aa73f0af14374537291af4e504e2ae373f965f99145530e8febb39a': 'approve-permit2',
	'0xd1b29f19c27887383c63deb37453b8c03d5033010447a16b42dd0fa3fa5d6de7':
		'bayc-instagram-transfer-2022',
	'0x46deef0f52e3a983b67abf4714448a41dd7ffd6d32d32da69d62081c68ad7882': 'bybit-2025',
	'0x13f39959a34403267d3ad54ec1a4eca929b08b9b67376635fc9974c38651d2c9': 'curve-dns-approve-2022',
	'0x1ddc8cecbcaad5396fdf59ff8cddd8edd15f82f1e26779e581b7a4785a5f5e06':
		'eip7702-batch-approve-2025',
	'0x4ae899024f8bfcb3448364dc603db2e6ed4eab7b3a8649176230d7e33e644d44': 'kevin-rose-seaport-2023',
	'0x66741e50d6bf84e06368470d3929b6c421b7590027257024dfd59c133f129741': 'lido-stake',
	'0xb5d28e8a9d5829c12a095b7e870593959f4afd52aa3d866969d85baeeb37c64e': 'okx-swap-fails',
	'0xd330ff045ba48d8f1b783542083f64736fd90af08b82a99eef9019afd677f0df': 'pepe-permit2-batch-2024',
	'0x2246ec5062dd1cd37704523e1d6a6e10eed0a0df61ccb14600cfcd492aa01404': 'permit2-signature',
	'0x7856552db409fe51e17339ab1e0e1ce9c85d68bf0f4de4c110fc4e372ea02fb1': 'radiant-2024-arbitrum',
	'0xa29000875e0327d1b1a51fb1bcae8ac6da7fce4154546e201a0c00b2597938cc': 'safe-multisend',
	'0x037f7e637aa65f0c1da70d53d337f4addd806d057d1bd48f9cd2f6c3822b15d0': 'safe-revoke',
	'0x7274d7038c82c9dc401ce79d2ea18cddb74db31d26c6fa7cefd5436dcf6a7d33': 'send-eth',
	'0x7ff584000854a298e33d34c8713d848383f0ca596d3f22478f49325b6641652f': 'send-usdc',
	'0x803f1f0f5f5e0b1843263eefa5617c3561a76e0fd657a0b6677e70952f0cbe65': 'uniswap-swap',
	'0x13c3b14fbba7fe6d5767bf32606f25e8739999298f7549fbb2217b8ba62b3cc2': 'uniswapx-order',
	'0x9df7ac477966607d6e870dbcb8f02a828e7cabb8dac1a3aaccfb794f6bcf7fb0': 'userop',
	'0x119fa67a150033ba1f9f7ebe2c599ce48099350fca3a3b0d9bc9346392e60afe': 'utb-swap-fails',
	'0x75eee705a234bf047050140197aeb9616418435688cfed4d072be75fcb9be0e2': 'venus-update-delegate-2025'
};

/** The recorded case built from this transaction, if any. */
export const caseOfTx = (hash: string | null | undefined): string | null =>
	(hash && CASE_OF_TX[hash.toLowerCase()]) || null;
