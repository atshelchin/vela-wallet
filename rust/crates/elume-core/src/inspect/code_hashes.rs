//! The runtime code hash of each address elume's tables list, on the chains it is listed for and
//! elume's archive node serves (Ethereum, OP Mainnet, BNB Chain, Polygon, Base, Arbitrum One):
//! keccak256 of `eth_getCode` at the block noted, read by `record_code_hashes`. Safe's
//! deployments carry the hash safe-deployments publishes instead (`safe_deployments.rs`).

/// (chain ID, address, runtime code hash, block read at).
pub(crate) const CODE_HASHES: &[(u64, &str, &str, u64)] = &[
    (
        1,
        "0x000000000022d473030f116ddee9f6b43ac78ba3",
        "0xc67d1657868aa5146eaf24fb879fb1fdec3d2d493b3683a61c9c2f4fb2851131",
        26458108,
    ), // Permit2
    (
        1,
        "0xc92e8bdf79f0507f65a392b0ab4667716bfe0110",
        "0x500097799c1379a3728ed70b17de4132de2c07f6937b041c361deaade22b6a5e",
        26458108,
    ), // CoW Protocol's vault relayer
    (
        1,
        "0x60bf78233f48ec42ee3f101b9a05ec7878728006",
        "0x58f74d6a04f9921f6325a9a46c4000b6fecd926c335f087375ff7fa50f8dd7ff",
        26458108,
    ), // CoW Protocol's HooksTrampoline
    (
        1,
        "0x01dcb88678aedd0c4cc9552b20f4718550250574",
        "0x84eeeaaa67c276f581e682ba815d760cafa2ab16dd41f60248a5e77b3b6e2932",
        26458108,
    ), // CoW Protocol's HooksTrampoline
    (
        1,
        "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789",
        "0xc93c806e738300b5357ecdc2e971d6438d34d8e4e17b99b758b1f9cac91c8e70",
        26458108,
    ), // ERC-4337 EntryPoint v0.6
    (
        1,
        "0x0000000071727de22e5e9d8baf0edac6f37da032",
        "0x8db5ff695839d655407cc8490bb7a5d82337a86a6b39c3f0258aa6c3b582fc58",
        26458108,
    ), // ERC-4337 EntryPoint v0.7
    (
        1,
        "0x4337084d9e255ff0702461cf8895ce9e3b5ff108",
        "0x44e632a24c6f2600cbd5b5b8b4c2d372359112c8b5774297f5fd0a9e64f11f86",
        26458108,
    ), // ERC-4337 EntryPoint v0.8
    (
        1,
        "0x433709009b8330fda32311df1c2afa402ed8d009",
        "0x14ee3fe0191de027aecf20ffd7dbd985f5023b898fa429485d2dfe2286b42750",
        26458108,
    ), // ERC-4337 EntryPoint v0.9
    (
        1,
        "0x0000000000000068f116a894984e2db1123eb395",
        "0x74499ac0cce14428e4b41541d5e44f28f5a6882a1051d0118867c2a93cd5aec0",
        26458108,
    ), // Seaport 1.6
    (
        1,
        "0x00000000000000adc04c56bf30ac9d3c0aaf14dc",
        "0x30bd6d5686b2afa68fa12d7f8838c8532dbace05325226f4ab2da7ecb0b6ee1b",
        26458108,
    ), // Seaport 1.5
    (
        1,
        "0x00000000000001ad428e4906ae43d8f9852d0dd6",
        "0x365d36de9776e4daf3766d3f61940bdf207fafe200e8996cf306fc479a6d1981",
        26458108,
    ), // Seaport 1.4
    (
        1,
        "0x00000000006c3852cbef3e08e8df289169ede581",
        "0x10d057856431f2ab588283913327d804f0098256f7f446dad1ad7e166bff4fa3",
        26458108,
    ), // Seaport 1.1
    (
        1,
        "0x9008d19f58aabd9ed0d60971565aa8510560ab41",
        "0x744d58584e38d214eb190629f131d5cf8b8703bd68e04452f9692177c37c4bc9",
        26458108,
    ), // CoW Protocol's settlement
    (
        1,
        "0x111111125421ca6dc452d289314280a0f8842a65",
        "0xa5a286be4b80006cc547d7e899871aa01a0e0551e2a509233375405f92098c2f",
        26458108,
    ), // 1inch AggregationRouterV6
    (
        1,
        "0x6000da47483062a0d734ba3dc7576ce6a0b645c4",
        "0x2c40c62a66e1f1c254a739de6e1e25b126f7dd677de74fa715a43d1114d89946",
        26458108,
    ), // UniswapX's ExclusiveDutchOrderReactor
    (
        1,
        "0x00000011f84b9aa48e5f8aa8b9897600006289be",
        "0xb9a2f8c1e26718dcbfd6b091dc077b3e3412f3cb3841913865a4f8dbbc835400",
        26458108,
    ), // UniswapX's V2DutchOrderReactor
    (
        1,
        "0x0000000015757c461808ea25eb309638b62681cf",
        "0x8bdf6c7344be9e7a346fa45575b360362562d85575a3cecbc409cf5cd57c4e30",
        26458108,
    ), // UniswapX's V3DutchOrderReactor
    (
        1,
        "0xef1c6e67703c7bd7107eed8303fbe6ec2554bf6b",
        "0x986ec41ff2d7c67fa2e502d2a864033149dc120ef11e516fa584a7e3eceac346",
        26458108,
    ), // Uniswap's Universal Router v1
    (
        1,
        "0x3fc91a3afd70395cd496c647d5a6cc9d4b2b7fad",
        "0xc4f0904cd0f741bb3ab2a16013d23b4d72eec59e3cb24879f0f0ba0c3fea24d9",
        26458108,
    ), // Uniswap's Universal Router v1.2 (with v2 pools)
    (
        1,
        "0x66a9893cc07d91d95644aedd05d03f95e1dba8af",
        "0x6a5f46971b50c6e1b7eef97902311444e479d734e4f80ad88367783cf373fe7f",
        26458108,
    ), // Uniswap's Universal Router v2
    (
        1,
        "0x4c82d1fbfe28c977cbb58d8c7ff8fcf9f70a2cca",
        "0x70c9ea2b275087aea3d57ae48e2d30e272a07ff5b6c7974bd47c21478b37face",
        26458108,
    ), // Uniswap's Universal Router v2.1.1
    (
        1,
        "0x23617e59a5925b2a4bf75d73ff6711cd0b29de85",
        "0x55e6b334152096d60367d7ab24241948b31e8d0e66adc8b81cba049a19f9d2ac",
        26458108,
    ), // Uniswap's Universal Router v2.1.2
    (
        10,
        "0x000000000923439a92dae8930613568824108631",
        "0x8bdf6c7344be9e7a346fa45575b360362562d85575a3cecbc409cf5cd57c4e30",
        159800334,
    ), // UniswapX's V3DutchOrderReactor
    (
        10,
        "0xb555edf5dcf85f42ceef1f3630a52a108e55a654",
        "0x6ca3e455e9c9e77ea11f5c368e849ffb9d443a89921d7833187551f68d090da4",
        159800334,
    ), // Uniswap's Universal Router v1
    (
        10,
        "0xec8b0f7ffe3ae75d7ffab09429e3675bb63503e4",
        "0xd185f013b0d85be2c4ec1d1451cba4389b5a7c48d5fcbfbc3c8f7967ef796a5d",
        159800334,
    ), // Uniswap's Universal Router v1.2 (without v2 pools)
    (
        10,
        "0xcb1355ff08ab38bbce60111f1bb2b784be25d7e8",
        "0xb802ddd2475fd3da72325995cb33acc04904036f8b77e36d8b103445c9baa4a4",
        159800334,
    ), // Uniswap's Universal Router v1.2 (with v2 pools)
    (
        10,
        "0x851116d9223fabed8e56c0e6b8ad0c31d98b3507",
        "0x4f6c277b785393c8af39c5aeb47e5b48810f43de789a747434873dd2c40d945e",
        159800334,
    ), // Uniswap's Universal Router v2
    (
        10,
        "0x8b844f885672f333bc0042cb669255f93a4c1e6b",
        "0x0f90866ae08546645fe610bc122ef1ce1d3f10e256068c19e63819ede22c375e",
        159800334,
    ), // Uniswap's Universal Router v2.1.1
    (
        10,
        "0xc09255d86db563cbc11c2fcf4a0c512e160111b4",
        "0xba894f04adabac264993bc9ef53287533533d1448b8c20704db67d04ef514ef2",
        159800334,
    ), // Uniswap's Universal Router v2.1.2
    (
        56,
        "0xc92e8bdf79f0507f65a392b0ab4667716bfe0110",
        "0x500097799c1379a3728ed70b17de4132de2c07f6937b041c361deaade22b6a5e",
        134743547,
    ), // CoW Protocol's vault relayer
    (
        56,
        "0x60bf78233f48ec42ee3f101b9a05ec7878728006",
        "0x58f74d6a04f9921f6325a9a46c4000b6fecd926c335f087375ff7fa50f8dd7ff",
        134743547,
    ), // CoW Protocol's HooksTrampoline
    (
        56,
        "0x01dcb88678aedd0c4cc9552b20f4718550250574",
        "0x84eeeaaa67c276f581e682ba815d760cafa2ab16dd41f60248a5e77b3b6e2932",
        134743547,
    ), // CoW Protocol's HooksTrampoline
    (
        56,
        "0x9008d19f58aabd9ed0d60971565aa8510560ab41",
        "0x681b39b3355153c3f8ff25d44d73abeca42b51e499d9c54d7354121405a004c4",
        134743547,
    ), // CoW Protocol's settlement
    (
        56,
        "0x00000000a55e50c71b70db3c8b58749cd1e18eb2",
        "0x8bdf6c7344be9e7a346fa45575b360362562d85575a3cecbc409cf5cd57c4e30",
        134743547,
    ), // UniswapX's V3DutchOrderReactor
    (
        56,
        "0xec8b0f7ffe3ae75d7ffab09429e3675bb63503e4",
        "0x02b5e180a26e88ffae672d36eeb153a8232cc0d7b0c00132e85ad49f066b620c",
        134743547,
    ), // Uniswap's Universal Router v1.2 (without v2 pools)
    (
        56,
        "0x8b844f885672f333bc0042cb669255f93a4c1e6b",
        "0x080335c24226d69ac77599e549142816c09dc99e206a0e7bb977d8ceb4472f31",
        134743547,
    ), // Uniswap's Universal Router v2.1.1
    (
        56,
        "0x5dc88340e1c5c6366864ee415d6034cadd1a9897",
        "0x67d4de1a221951f553c8cb00b4ee8bcf1e57fcfa196af0e4bcb670e7bc099720",
        134743547,
    ), // Uniswap's Universal Router v1
    (
        56,
        "0x4dae2f939acf50408e13d58534ff8c2776d45265",
        "0x58441c7476ff60acb59bc7793d05c6e6f8dc8cfd4101b88dcddbd900798e30c1",
        134743547,
    ), // Uniswap's Universal Router v1.2 (with v2 pools)
    (
        56,
        "0x1906c1d672b88cd1b9ac7593301ca990f94eae07",
        "0x4899c516cf2f0b82251ab88630a9b326d1a2668855c553f9f5a0ea2de993e63b",
        134743547,
    ), // Uniswap's Universal Router v2
    (
        56,
        "0xdc264714f68d84cf29bc605589405e78bdbe7c9f",
        "0xe867d0c9a826a351e9d8cefc0fa947d71a497b9ecb0395380814a064fc8465a4",
        134743547,
    ), // Uniswap's Universal Router v2.1.2
    (
        137,
        "0xc92e8bdf79f0507f65a392b0ab4667716bfe0110",
        "0x500097799c1379a3728ed70b17de4132de2c07f6937b041c361deaade22b6a5e",
        97662662,
    ), // CoW Protocol's vault relayer
    (
        137,
        "0x60bf78233f48ec42ee3f101b9a05ec7878728006",
        "0x58f74d6a04f9921f6325a9a46c4000b6fecd926c335f087375ff7fa50f8dd7ff",
        97662662,
    ), // CoW Protocol's HooksTrampoline
    (
        137,
        "0x01dcb88678aedd0c4cc9552b20f4718550250574",
        "0x84eeeaaa67c276f581e682ba815d760cafa2ab16dd41f60248a5e77b3b6e2932",
        97662662,
    ), // CoW Protocol's HooksTrampoline
    (
        137,
        "0x9008d19f58aabd9ed0d60971565aa8510560ab41",
        "0xe264ecc678de6464b9365ff73e07858e2c2b07adcd5c8209cb04ebe0e9ef2c14",
        97662662,
    ), // CoW Protocol's settlement
    (
        137,
        "0x00000000bab6e234db8ad638b6a6395b7c499bc4",
        "0x8bdf6c7344be9e7a346fa45575b360362562d85575a3cecbc409cf5cd57c4e30",
        97662662,
    ), // UniswapX's V3DutchOrderReactor
    (
        137,
        "0x8b844f885672f333bc0042cb669255f93a4c1e6b",
        "0xc5d286e502a7078af6bb28cd02fa525b47809c351d54cc660465f3fa8d68476f",
        97662662,
    ), // Uniswap's Universal Router v2.1.1
    (
        137,
        "0xdc264714f68d84cf29bc605589405e78bdbe7c9f",
        "0x370874a6575cc7bd5cef1d58b30d0ce5905a90a54e955695573d2e896f1e9733",
        97662662,
    ), // Uniswap's Universal Router v2.1.2
    (
        137,
        "0x4c60051384bd2d3c01bfc845cf5f4b44bcbe9de5",
        "0xf5582a6c0f8c313be717a087ae7694d1564ff22c5df366fe46f98fa359d98445",
        97662662,
    ), // Uniswap's Universal Router v1
    (
        137,
        "0x643770e279d5d0733f21d6dc03a8efbabf3255b4",
        "0x77cf62ceec06a3c81123232e69ef6bbdeaba25949364664e660d94cc82234113",
        97662662,
    ), // Uniswap's Universal Router v1.2 (without v2 pools)
    (
        137,
        "0xec7be89e9d109e7e3fec59c222cf297125fefda2",
        "0xca4217d92cbf15d249d5d3a0900186d9a058999a0620e586090bbd8e2ffeb145",
        97662662,
    ), // Uniswap's Universal Router v1.2 (with v2 pools)
    (
        137,
        "0x1095692a6237d83c6a72f3f5efedb9a670c49223",
        "0xcce7316a5fce11c6c4f929a17f94f9bb90c4bec70d84a264dbed476c92de9f95",
        97662662,
    ), // Uniswap's Universal Router v2
    (
        8453,
        "0xc92e8bdf79f0507f65a392b0ab4667716bfe0110",
        "0x500097799c1379a3728ed70b17de4132de2c07f6937b041c361deaade22b6a5e",
        60045482,
    ), // CoW Protocol's vault relayer
    (
        8453,
        "0x60bf78233f48ec42ee3f101b9a05ec7878728006",
        "0x58f74d6a04f9921f6325a9a46c4000b6fecd926c335f087375ff7fa50f8dd7ff",
        60045482,
    ), // CoW Protocol's HooksTrampoline
    (
        8453,
        "0x01dcb88678aedd0c4cc9552b20f4718550250574",
        "0x84eeeaaa67c276f581e682ba815d760cafa2ab16dd41f60248a5e77b3b6e2932",
        60045482,
    ), // CoW Protocol's HooksTrampoline
    (
        8453,
        "0x9008d19f58aabd9ed0d60971565aa8510560ab41",
        "0x851476c2307a7c011d2435d5e5aaae3a41c517f52461b5abefe2a4e42114cbf6",
        60045482,
    ), // CoW Protocol's settlement
    (
        8453,
        "0x000000008a8330b5d1f43a62bf4c673a49f27ba0",
        "0x8bdf6c7344be9e7a346fa45575b360362562d85575a3cecbc409cf5cd57c4e30",
        60045482,
    ), // UniswapX's V3DutchOrderReactor
    (
        8453,
        "0x3fc91a3afd70395cd496c647d5a6cc9d4b2b7fad",
        "0x22012aadd3eee0619c2f965721019fa66ae1b6218556ef7f985f842a9b72c899",
        60045482,
    ), // Uniswap's Universal Router v1.2 (with v2 pools)
    (
        8453,
        "0xec8b0f7ffe3ae75d7ffab09429e3675bb63503e4",
        "0xbee1ab9c385cd0c1650595f09184f767073439e5092f04b7d8e8481f53d3c8a5",
        60045482,
    ), // Uniswap's Universal Router v1.2 (without v2 pools)
    (
        8453,
        "0xfdf682f51fe81aa4898f0ae2163d8a55c127fbc7",
        "0x4436f45787722467059726381c27a999d0725a7a8b6ae2c4217223987275e3ef",
        60045482,
    ), // Uniswap's Universal Router v2.1.1
    (
        8453,
        "0x6ff5693b99212da76ad316178a184ab56d299b43",
        "0x27713951fb0660a1422b710122022d90723d883dc7b72949be79cb2957d234e0",
        60045482,
    ), // Uniswap's Universal Router v2
    (
        8453,
        "0xd6145b2d3f379919e8cdeda7b97e37c4b2ca9c40",
        "0x816c75fe7f6ccf8fe8b14825091e8dff301fe7ffd4b962f89b2981a747facc08",
        60045482,
    ), // Uniswap's Universal Router v2.1.2
    (
        42161,
        "0xc92e8bdf79f0507f65a392b0ab4667716bfe0110",
        "0x500097799c1379a3728ed70b17de4132de2c07f6937b041c361deaade22b6a5e",
        526009460,
    ), // CoW Protocol's vault relayer
    (
        42161,
        "0x60bf78233f48ec42ee3f101b9a05ec7878728006",
        "0x58f74d6a04f9921f6325a9a46c4000b6fecd926c335f087375ff7fa50f8dd7ff",
        526009460,
    ), // CoW Protocol's HooksTrampoline
    (
        42161,
        "0x01dcb88678aedd0c4cc9552b20f4718550250574",
        "0x84eeeaaa67c276f581e682ba815d760cafa2ab16dd41f60248a5e77b3b6e2932",
        526009460,
    ), // CoW Protocol's HooksTrampoline
    (
        42161,
        "0x9008d19f58aabd9ed0d60971565aa8510560ab41",
        "0xc5d94a317d3c8f717d4238b1a4bee2bc9cec18697c82e1d63865833ebdbd523c",
        526009460,
    ), // CoW Protocol's settlement
    (
        42161,
        "0xb274d5f4b833b61b340b654d600a864fb604a87c",
        "0x045d83619950542c5c87cc5301bb983a52a7d4d391d622dc3a49144188ef9a81",
        526009460,
    ), // UniswapX's V3DutchOrderReactor
    (
        42161,
        "0xec8b0f7ffe3ae75d7ffab09429e3675bb63503e4",
        "0x63efaba02b0a5186569dedb59ef43f65c8a1baa97af465409ebf689fcc8fcc6c",
        526009460,
    ), // Uniswap's Universal Router v1.2 (without v2 pools)
    (
        42161,
        "0x8b844f885672f333bc0042cb669255f93a4c1e6b",
        "0x044f2b705121c45ed323e44121bf020ce429925e4fd3d8e659a43974d86569ee",
        526009460,
    ), // Uniswap's Universal Router v2.1.1
    (
        42161,
        "0x4c60051384bd2d3c01bfc845cf5f4b44bcbe9de5",
        "0xa244981ab07751747d6a0f5aaadd2fffe587fc35c2e93797eef1cb5234cc2b22",
        526009460,
    ), // Uniswap's Universal Router v1
    (
        42161,
        "0x5e325eda8064b456f4781070c0738d849c824258",
        "0x48e9b982377e2c3fa10bba22b247624b5e225a8883a8e8015377d4b493cf20c1",
        526009460,
    ), // Uniswap's Universal Router v1.2 (with v2 pools)
    (
        42161,
        "0xa51afafe0263b40edaef0df8781ea9aa03e381a3",
        "0xc15e8e18812f640245cac34716a18270e3d3288e99b328a410401888ff484720",
        526009460,
    ), // Uniswap's Universal Router v2
    (
        42161,
        "0x2d01411773c8c24805306e89a41f7855c3c4fe65",
        "0x51536ca9d25ebbc535351834b75115ba1843fb402c003d65ead6c760be6cc1c0",
        526009460,
    ), // Uniswap's Universal Router v2.1.2
];
