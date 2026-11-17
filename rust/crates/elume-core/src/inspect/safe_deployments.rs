//! Safe{Wallet}'s own contracts on Ethereum mainnet, from safe-global's
//! safe-deployments (src/assets, versions 1.1.1 to 1.5.0, the deployments
//! listed for chain 1), each one's published code hash checked against the
//! code at its address on mainnet (November 2026: 50 of 50 match). A
//! contract is recognized by its code's hash, computed here, not by its
//! address alone: the same code anywhere is the same contract.

/// One published deployment.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Deployment {
    pub version: &'static str,
    /// Safe's contract name: `MultiSendCallOnly`, `GnosisSafe`, `Safe`…
    pub name: &'static str,
    /// `canonical` or `eip155` (the deployment's kind in safe-deployments).
    pub kind: &'static str,
    pub address: &'static str,
    pub code_hash: &'static str,
}

pub const DEPLOYMENTS: &[Deployment] = &[
    Deployment {
        version: "1.1.1",
        name: "CreateAndAddModules",
        kind: "canonical",
        address: "0xf61a721642b0c0c8b334ba3763ba1326f53798c0",
        code_hash: "0x83941bb48a3e3302a6e502e61513981ad02f3870f2d15e6d9cd301d616a0ba38",
    },
    Deployment {
        version: "1.1.1",
        name: "CreateCall",
        kind: "canonical",
        address: "0x8538fcbccba7f5303d2c679fa5d7a629a8c9bf4a",
        code_hash: "0x9de5afc9afd2bc0e329d9b4fa34955da45bb8e11587c645c5ff5287d7507adeb",
    },
    Deployment {
        version: "1.1.1",
        name: "DefaultCallbackHandler",
        kind: "canonical",
        address: "0xd5d82b6addc9027b22dca772aa68d5d74cdbdf44",
        code_hash: "0x919a9f5dd111a01f7a8e4b1f5c6a972bb2d1441c67bdec71de6a09d0be92f5b9",
    },
    Deployment {
        version: "1.1.1",
        name: "GnosisSafe",
        kind: "canonical",
        address: "0x34cfac646f301356faa8b21e94227e3583fe3f5f",
        code_hash: "0x56b8be58b5ad629a621593a2e5e5e8e9a28408dc06e95597497b303902772e45",
    },
    Deployment {
        version: "1.1.1",
        name: "MultiSend",
        kind: "canonical",
        address: "0x8d29be29923b68abfdd21e541b9374737b49cdad",
        code_hash: "0xe4e9b4d4c1e3ff06cd51afe0b51eb1b22c0bab51eab38d428ee74540a5ff603e",
    },
    Deployment {
        version: "1.1.1",
        name: "ProxyFactory",
        kind: "canonical",
        address: "0x76e2cfc1f5fa8f6a5b3fc4c8f4788f0116861f9b",
        code_hash: "0x0f0bb9c13be3b595d6f0fde841d5247a96f7e315bd8b97e1363553bee9a7d995",
    },
    Deployment {
        version: "1.2.0",
        name: "GnosisSafe",
        kind: "canonical",
        address: "0x6851d6fdfafd08c0295c392436245e5bc78b0185",
        code_hash: "0x2ae2d1231f0d754a7fa4f5e5d0e5554085e1b500d8e09f95aaaaa3f49c0db922",
    },
    Deployment {
        version: "1.3.0",
        name: "CompatibilityFallbackHandler",
        kind: "canonical",
        address: "0xf48f2b2d2a534e402487b3ee7c18c33aec0fe5e4",
        code_hash: "0x03e69f7ce809e81687c69b19a7d7cca45b6d551ffdec73d9bb87178476de1abf",
    },
    Deployment {
        version: "1.3.0",
        name: "CompatibilityFallbackHandler",
        kind: "eip155",
        address: "0x017062a1de2fe6b99be3d9d37841fed19f573804",
        code_hash: "0x03e69f7ce809e81687c69b19a7d7cca45b6d551ffdec73d9bb87178476de1abf",
    },
    Deployment {
        version: "1.3.0",
        name: "CreateCall",
        kind: "canonical",
        address: "0x7cbb62eaa69f79e6873cd1ecb2392971036cfaa4",
        code_hash: "0x8155d988823a4f6f1bcbc76a64af8e510c4ce68819290d43cf24956bd24dee82",
    },
    Deployment {
        version: "1.3.0",
        name: "CreateCall",
        kind: "eip155",
        address: "0xb19d6ffc2182150f8eb585b79d4abcd7c5640a9d",
        code_hash: "0x8155d988823a4f6f1bcbc76a64af8e510c4ce68819290d43cf24956bd24dee82",
    },
    Deployment {
        version: "1.3.0",
        name: "GnosisSafe",
        kind: "canonical",
        address: "0xd9db270c1b5e3bd161e8c8503c55ceabee709552",
        code_hash: "0xbba688fbdb21ad2bb58bc320638b43d94e7d100f6f3ebaab0a4e4de6304b1c2e",
    },
    Deployment {
        version: "1.3.0",
        name: "GnosisSafe",
        kind: "eip155",
        address: "0x69f4d1788e39c87893c980c06edf4b7f686e2938",
        code_hash: "0xbba688fbdb21ad2bb58bc320638b43d94e7d100f6f3ebaab0a4e4de6304b1c2e",
    },
    Deployment {
        version: "1.3.0",
        name: "GnosisSafeL2",
        kind: "canonical",
        address: "0x3e5c63644e683549055b9be8653de26e0b4cd36e",
        code_hash: "0x21842597390c4c6e3c1239e434a682b054bd9548eee5e9b1d6a4482731023c0f",
    },
    Deployment {
        version: "1.3.0",
        name: "GnosisSafeL2",
        kind: "eip155",
        address: "0xfb1bffc9d739b8d520daf37df666da4c687191ea",
        code_hash: "0x21842597390c4c6e3c1239e434a682b054bd9548eee5e9b1d6a4482731023c0f",
    },
    Deployment {
        version: "1.3.0",
        name: "MultiSend",
        kind: "canonical",
        address: "0xa238cbeb142c10ef7ad8442c6d1f9e89e07e7761",
        code_hash: "0x0208282bd262360d0320862c5ac70f375f5ed3b9d89a83a615b4d398415bdc83",
    },
    Deployment {
        version: "1.3.0",
        name: "MultiSend",
        kind: "eip155",
        address: "0x998739bfdaadde7c933b942a68053933098f9eda",
        code_hash: "0x81db0e4afdf5178583537b58c5ad403bd47a4ac7f9bde2442ef3e341d433126a",
    },
    Deployment {
        version: "1.3.0",
        name: "MultiSendCallOnly",
        kind: "canonical",
        address: "0x40a2accbd92bca938b02010e17a5b8929b49130d",
        code_hash: "0xa9865ac2d9c7a1591619b188c4d88167b50df6cc0c5327fcbd1c8c75f7c066ad",
    },
    Deployment {
        version: "1.3.0",
        name: "MultiSendCallOnly",
        kind: "eip155",
        address: "0xa1dabef33b3b82c7814b6d82a79e50f4ac44102b",
        code_hash: "0xa9865ac2d9c7a1591619b188c4d88167b50df6cc0c5327fcbd1c8c75f7c066ad",
    },
    Deployment {
        version: "1.3.0",
        name: "GnosisSafeProxyFactory",
        kind: "canonical",
        address: "0xa6b71e26c5e0845f74c812102ca7114b6a896ab2",
        code_hash: "0x337d7f54be11b6ed55fef7b667ea5488db53db8320a05d1146aa4bd169a39a9b",
    },
    Deployment {
        version: "1.3.0",
        name: "GnosisSafeProxyFactory",
        kind: "eip155",
        address: "0xc22834581ebc8527d974f8a1c97e1bea4ef910bc",
        code_hash: "0x337d7f54be11b6ed55fef7b667ea5488db53db8320a05d1146aa4bd169a39a9b",
    },
    Deployment {
        version: "1.3.0",
        name: "SignMessageLib",
        kind: "canonical",
        address: "0xa65387f16b013cf2af4605ad8aa5ec25a2cba3a2",
        code_hash: "0x3ac65dea3cc9dd0d7b7b800f834e3d73415b4e944bb94555c3e4a08fb137e918",
    },
    Deployment {
        version: "1.3.0",
        name: "SignMessageLib",
        kind: "eip155",
        address: "0x98ffbbf51bb33a056b08ddf711f289936aaff717",
        code_hash: "0x3ac65dea3cc9dd0d7b7b800f834e3d73415b4e944bb94555c3e4a08fb137e918",
    },
    Deployment {
        version: "1.3.0",
        name: "SimulateTxAccessor",
        kind: "canonical",
        address: "0x59ad6735bcd8152b84860cb256dd9e96b85f69da",
        code_hash: "0xb3fb9763869f2c09a2ac5a425d2dd6060bf7ef46b3899049d71a711e71e00f04",
    },
    Deployment {
        version: "1.3.0",
        name: "SimulateTxAccessor",
        kind: "eip155",
        address: "0x727a77a074d1e6c4530e814f89e618a3298fc044",
        code_hash: "0x66712e1d9161706f826d8d74a3cc03db0289b2530a1202f24d52986952b69a02",
    },
    Deployment {
        version: "1.4.1",
        name: "CompatibilityFallbackHandler",
        kind: "canonical",
        address: "0xfd0732dc9e303f09fcef3a7388ad10a83459ec99",
        code_hash: "0x7c6007a5d711cea8dfd5d91f5940ec29c7f200fe511eb1fc1397b367af3c42f9",
    },
    Deployment {
        version: "1.4.1",
        name: "CreateCall",
        kind: "canonical",
        address: "0x9b35af71d77eaf8d7e40252370304687390a1a52",
        code_hash: "0x2b3060c55fcb8275653e99ad511a71f67ba76934ed66a7d74d6e68b52afff889",
    },
    Deployment {
        version: "1.4.1",
        name: "MultiSend",
        kind: "canonical",
        address: "0x38869bf66a61cf6bdb996a6ae40d5853fd43b526",
        code_hash: "0x0e4f7fc66550a322d1e7688e181b75e217e662a4f3f4d6a29b22bc61217c4b77",
    },
    Deployment {
        version: "1.4.1",
        name: "MultiSendCallOnly",
        kind: "canonical",
        address: "0x9641d764fc13c8b624c04430c7356c1c7c8102e2",
        code_hash: "0xecd5bd14a08c5d2122379900b2f272bdf107a7e92423c10dd5fe3254386c9939",
    },
    Deployment {
        version: "1.4.1",
        name: "Safe",
        kind: "canonical",
        address: "0x41675c099f32341bf84bfc5382af534df5c7461a",
        code_hash: "0x1fe2df852ba3299d6534ef416eefa406e56ced995bca886ab7a553e6d0c5e1c4",
    },
    Deployment {
        version: "1.4.1",
        name: "SafeL2",
        kind: "canonical",
        address: "0x29fcb43b46531bca003ddc8fcb67ffe91900c762",
        code_hash: "0xb1f926978a0f44a2c0ec8fe822418ae969bd8c3f18d61e5103100339894f81ff",
    },
    Deployment {
        version: "1.4.1",
        name: "SafeMigration",
        kind: "canonical",
        address: "0x526643f69b81b008f46d95cd5ced5ec0edffdac6",
        code_hash: "0xc00d7921460cd5a05393e7772e634bd7d212f356356aa3a77f0120a9b8e25e99",
    },
    Deployment {
        version: "1.4.1",
        name: "SafeProxyFactory",
        kind: "canonical",
        address: "0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67",
        code_hash: "0x50c3cdc4074750a7a974204a716c999edd37482f907608d960b2b025ee0b3317",
    },
    Deployment {
        version: "1.4.1",
        name: "SafeToL2Migration",
        kind: "canonical",
        address: "0xff83f6335d8930cbad1c0d439a841f01888d9f69",
        code_hash: "0xa83e7be2fa20c96dc9575e3937239d552f3831ea437d7c96397eec8736f0cba0",
    },
    Deployment {
        version: "1.4.1",
        name: "SafeToL2Setup",
        kind: "canonical",
        address: "0xbd89a1ce4dde368ffab0ec35506eece0b1ffdc54",
        code_hash: "0x2f25df28caf984366ee584e13241707e85dcd5a6ea0c14267928dafc1fd6274b",
    },
    Deployment {
        version: "1.4.1",
        name: "SignMessageLib",
        kind: "canonical",
        address: "0xd53cd0ab83d845ac265be939c57f53ad838012c9",
        code_hash: "0x525c754a46b79e05543a59bb61e8de3c9eee0d955a59352409cbe67ea1077528",
    },
    Deployment {
        version: "1.4.1",
        name: "SimulateTxAccessor",
        kind: "canonical",
        address: "0x3d4ba2e0884aa488718476ca2fb8efc291a46199",
        code_hash: "0x91f82615581fc73b190b83d72e883608b25e392f72322035df1b13d51766cf8d",
    },
    Deployment {
        version: "1.5.0",
        name: "CompatibilityFallbackHandler",
        kind: "canonical",
        address: "0x3efcbb83a4a7afcb4f68d501e2c2203a38be77f4",
        code_hash: "0x3c6a85bcf7b563daa624b884b4e9a1b9fa5371edde7be945d998071a48f28bbc",
    },
    Deployment {
        version: "1.5.0",
        name: "CreateCall",
        kind: "canonical",
        address: "0x2ef5ecfbea521449e4de05edb1ce63b75eda90b4",
        code_hash: "0x6b7d8d29bdf7004c4617d95041923774f3f7e74b056bff55c1861c9ec92ce54f",
    },
    Deployment {
        version: "1.5.0",
        name: "ExtensibleFallbackHandler",
        kind: "canonical",
        address: "0x85a8ca358d388530ad0fb95d0cb89dd44fc242c3",
        code_hash: "0xba5bafdfba82e226b6dc8ae29bedf5026bd854ab4bee00128ca322717a5f2acf",
    },
    Deployment {
        version: "1.5.0",
        name: "MultiSend",
        kind: "canonical",
        address: "0x218543288004cd07832472d464648173c77d7eb7",
        code_hash: "0xca1147a12963172a93910c5cb2bfa5ad0e941c7f03fc7eb017dd06a8ea4e5604",
    },
    Deployment {
        version: "1.5.0",
        name: "MultiSendCallOnly",
        kind: "canonical",
        address: "0xa83c336b20401af773b6219ba5027174338d1836",
        code_hash: "0xcdbdcec38d2f1c7d961b0029ff8416b7e86e9974d6f0e9c9580c7d17fcfb6663",
    },
    Deployment {
        version: "1.5.0",
        name: "Safe",
        kind: "canonical",
        address: "0xff51a5898e281db6dfc7855790607438df2ca44b",
        code_hash: "0xdda019cbd7c867a533a2a86e5c53434fdc50b13122b5a5ddb4a8df61b31c20f2",
    },
    Deployment {
        version: "1.5.0",
        name: "SafeL2",
        kind: "canonical",
        address: "0xedd160febbd92e350d4d398fb636302fccd67c7e",
        code_hash: "0x180193227186ccb85316c94db1f0d156ed932b14712cfaac78901899178572dc",
    },
    Deployment {
        version: "1.5.0",
        name: "SafeMigration",
        kind: "canonical",
        address: "0x6439e7abd8bb915a5263094784c5cf561c4172ac",
        code_hash: "0x52d7472fa02c3a574544f9b5a4ed4c7777e4e3315217e368926b51e1cc6014ea",
    },
    Deployment {
        version: "1.5.0",
        name: "SafeProxyFactory",
        kind: "canonical",
        address: "0x14f2982d601c9458f93bd70b218933a6f8165e7b",
        code_hash: "0x967dae4cda22b0c9ef7f31b010bdc1ceb0af9904b0c3dc060b5302e4c18a4529",
    },
    Deployment {
        version: "1.5.0",
        name: "SafeToL2Setup",
        kind: "canonical",
        address: "0x900c7589200010d6c6ecaae5b06ebe653bc2d82a",
        code_hash: "0xf6034d841bcbff8912aa55526b0f1609212536aaf60bb16f5e8a269a4ab38f18",
    },
    Deployment {
        version: "1.5.0",
        name: "SignMessageLib",
        kind: "canonical",
        address: "0x4ffef8222648872b3de295ba1e49110e61f5b5aa",
        code_hash: "0xd61840855da008da59a00fc03fb71455b4f70bdca1f56f9504f072ed8d90c50e",
    },
    Deployment {
        version: "1.5.0",
        name: "SimulateTxAccessor",
        kind: "canonical",
        address: "0x07efa797c55b5dde3698d876b277abb6b893654c",
        code_hash: "0x706db4bb6151f75a5b3845724174e201c59046dfbe65b4e5909ad4b88f8f752d",
    },
    Deployment {
        version: "1.5.0",
        name: "TokenCallbackHandler",
        kind: "canonical",
        address: "0x54e86d004d71a8d2112ec75face57d730b0433f3",
        code_hash: "0xcbc723172700efa52cc33ee26c7fc7e284edc8097f9dc307857fe525fec98cd8",
    },
];

/// The published deployment whose code is `code`, by its keccak256 hash.
#[must_use]
pub fn by_code(code: &[u8]) -> Option<&'static Deployment> {
    if code.is_empty() {
        return None;
    }
    let hash = crate::clear_signing::value::hex(&crate::clear_signing::value::keccak(code));
    DEPLOYMENTS.iter().find(|d| d.code_hash == hash)
}

impl Deployment {
    /// A Safe singleton: what a Safe proxy runs as its implementation.
    #[must_use]
    pub fn is_singleton(&self) -> bool {
        matches!(self.name, "GnosisSafe" | "GnosisSafeL2" | "Safe" | "SafeL2")
    }

    /// For text: `Safe's MultiSendCallOnly 1.3.0`.
    #[must_use]
    pub fn describe(&self) -> String {
        format!("Safe's {} {}", self.name, self.version)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_table_is_well_formed() {
        for d in DEPLOYMENTS {
            assert_eq!(d.address.len(), 42, "{d:?}");
            assert_eq!(d.code_hash.len(), 66, "{d:?}");
            assert_eq!(d.address, d.address.to_ascii_lowercase());
        }
        assert!(by_code(&[]).is_none());
        assert!(by_code(&[0x60, 0x00]).is_none());
    }
}
