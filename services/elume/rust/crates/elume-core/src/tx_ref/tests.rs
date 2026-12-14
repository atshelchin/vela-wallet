use super::*;

/// The worked example's hash (a public Ethereum transaction).
const H: &str = "0x93f7505340545a2039a09482352e088767ca41e91a9dd0d7f1ff8f1abfd19782";

fn chain_of(text: &str) -> Option<u64> {
    match parse(text) {
        Some(Parsed::Tx(t)) => {
            assert_eq!(t.hash, H, "{text}");
            t.chain_id
        }
        other => panic!("{text}: {other:?}"),
    }
}

/// One link per explorer of the 20 networks, and the runs' testnets.
#[test]
fn every_explorer_names_its_network() {
    let rows: &[(&str, u64)] = &[
        // Ethereum
        ("https://etherscan.io/tx/{H}", 1),
        ("https://eth.blockscout.com/tx/{H}", 1),
        ("https://www.oklink.com/ethereum/tx/{H}", 1),
        ("https://www.oklink.com/zh-hans/eth/tx/{H}", 1),
        // BNB Chain
        ("https://bscscan.com/tx/{H}", 56),
        ("https://www.oklink.com/bsc/tx/{H}", 56),
        // Base
        ("https://basescan.org/tx/{H}", 8453),
        ("https://base.blockscout.com/tx/{H}", 8453),
        // Polygon
        ("https://polygonscan.com/tx/{H}", 137),
        ("https://polygon.blockscout.com/tx/{H}", 137),
        // Arbitrum One, and Nova (run)
        ("https://arbiscan.io/tx/{H}", 42_161),
        ("https://arbitrum.blockscout.com/tx/{H}", 42_161),
        ("https://www.oklink.com/arbitrum-one/tx/{H}", 42_161),
        ("https://nova.arbiscan.io/tx/{H}", 42_170),
        // Avalanche C-Chain
        ("https://snowscan.xyz/tx/{H}", 43_114),
        ("https://snowtrace.io/tx/{H}", 43_114),
        ("https://snowtrace.io/tx/{H}?chainid=43114", 43_114),
        (
            "https://build.avax.network/explorer/mainnet/c-chain/tx/{H}",
            43_114,
        ),
        // OP Mainnet
        ("https://optimistic.etherscan.io/tx/{H}", 10),
        ("https://explorer.optimism.io/tx/{H}", 10),
        ("https://www.oklink.com/optimism/tx/{H}", 10),
        // Monad
        ("https://monadscan.com/tx/{H}", 143),
        ("https://monadvision.com/tx/{H}", 143),
        ("https://monadexplorer.com/tx/{H}", 143),
        // Robinhood Chain
        ("https://robinhoodchain.blockscout.com/tx/{H}", 4663),
        ("https://robin.etherscan.io/tx/{H}", 4663),
        // Arc (an Etherscan subdomain that is not Ethereum)
        ("https://explorer.arc.io/tx/{H}", 5042),
        ("https://arc.etherscan.io/tx/{H}", 5042),
        ("https://testnet.arcscan.app/tx/{H}", 5_042_002),
        ("https://explorer.testnet.arc.io/tx/{H}", 5_042_002),
        // X Layer
        ("https://www.oklink.com/x-layer/tx/{H}", 196),
        ("https://www.oklink.com/xlayer/tx/{H}", 196),
        ("https://www.oklink.com/x-layer/evm/tx/{H}", 196),
        ("https://web3.okx.com/explorer/x-layer/tx/{H}", 196),
        ("https://web3.okx.com/zh-hans/explorer/x-layer/tx/{H}", 196),
        // Mantle
        ("https://mantlescan.xyz/tx/{H}", 5000),
        ("https://explorer.mantle.xyz/tx/{H}", 5000),
        // Gnosis
        ("https://gnosisscan.io/tx/{H}", 100),
        ("https://gnosis.blockscout.com/tx/{H}", 100),
        // Tempo, and Moderato (run)
        ("https://explore.tempo.xyz/tx/{H}", 4217),
        ("https://explore.tempo.xyz/receipt/{H}", 4217),
        ("https://explore.mainnet.tempo.xyz/tx/{H}", 4217),
        ("https://explore.testnet.tempo.xyz/tx/{H}", 42_431),
        // World Chain
        ("https://worldscan.org/tx/{H}", 480),
        (
            "https://worldchain-mainnet.explorer.alchemy.com/tx/{H}",
            480,
        ),
        // Celo
        ("https://celoscan.io/tx/{H}", 42_220),
        ("https://celo.blockscout.com/tx/{H}", 42_220),
        ("https://explorer.celo.org/mainnet/tx/{H}", 42_220),
        // Unichain
        ("https://uniscan.xyz/tx/{H}", 130),
        ("https://explorer.unichain.org/tx/{H}", 130),
        ("https://unichain.blockscout.com/tx/{H}", 130),
        // Ink
        ("https://explorer.inkonchain.com/tx/{H}", 57_073),
        // Soneium
        ("https://soneium.blockscout.com/tx/{H}", 1868),
        ("https://explorer.soneium.org/tx/{H}", 1868),
        ("https://soneium.slam.vision/tx/{H}", 1868),
        ("https://web3.okx.com/explorer/soneium/tx/{H}", 1868),
        // Kaia, and Kairos (run)
        ("https://kaiascan.io/tx/{H}", 8217),
        ("https://www.oklink.com/kaia/tx/{H}", 8217),
        ("https://kairos.kaiascan.io/tx/{H}", 1001),
        // Ethereum's testnets Elume runs
        ("https://sepolia.etherscan.io/tx/{H}", 11_155_111),
        ("https://eth-sepolia.blockscout.com/tx/{H}", 11_155_111),
        ("https://hoodi.etherscan.io/tx/{H}", 560_048),
        // Analysis tools
        ("https://dashboard.tenderly.co/tx/mainnet/{H}", 1),
        ("https://dashboard.tenderly.co/tx/base/{H}/debugger", 8453),
        ("https://dashboard.tenderly.co/tx/42161/{H}", 42_161),
        (
            "https://dashboard.tenderly.co/tx/gnosis-chain/{H}/gas-usage",
            100,
        ),
        ("https://app.blocksec.com/explorer/tx/eth/{H}", 1),
        ("https://app.blocksec.com/phalcon/explorer/tx/eth/{H}", 1),
        ("https://openchain.xyz/trace/ethereum/{H}", 1),
        ("https://explorer.blockscout.com/chain/8453/tx/{H}", 8453),
    ];
    for (template, want) in rows {
        let text = template.replace("{H}", H);
        assert_eq!(chain_of(&text), Some(*want), "{text}");
    }
    // Every one of the 20 networks has a row.
    for id in [
        1, 56, 8453, 137, 42_161, 43_114, 10, 143, 4663, 5042, 196, 5000, 100, 4217, 480, 42_220,
        130, 57_073, 1868, 8217,
    ] {
        assert!(rows.iter().any(|(_, c)| *c == id), "no row for {id}");
    }
}

/// Sub-pages, fragments, query tools, case and whitespace.
#[test]
fn wrappers_around_the_same_link() {
    for template in [
        "https://etherscan.io/tx/{H}#eventlog",
        "https://etherscan.io/tx/{H}#internal",
        "https://etherscan.io/tx/{H}#statechange",
        "https://etherscan.io/tx/{H}#aa",
        "https://etherscan.io/tx/{H}/advanced",
        "https://etherscan.io/vmtrace?txhash={H}",
        "https://etherscan.io/inputdatadecoder?tx={H}",
        "https://etherscan.io/getRawTx?tx={H}",
        "https://eth.blockscout.com/tx/{H}?tab=logs",
        "https://eth.blockscout.com/tx/{H}/internal-transactions",
        "https://eth.blockscout.com/tx/{H}/logs",
        "https://eth.blockscout.com/tx/{H}/state",
        "https://eth.blockscout.com/tx/{H}/raw-trace",
        "https://eth.blockscout.com/tx/{H}/token-transfers",
        "  https://etherscan.io/tx/{H}  ",
        "HTTPS://ETHERSCAN.IO/tx/{H}",
        "http://etherscan.io/tx/{H}",
        "etherscan.io/tx/{H}",
        "https://etherscan.io:443/tx/{H}",
    ] {
        let text = template.replace("{H}", H);
        assert_eq!(chain_of(&text), Some(1), "{text}");
    }
    // The hash in capitals.
    let upper = format!("https://etherscan.io/tx/0x{}", H[2..].to_uppercase());
    assert_eq!(chain_of(&upper), Some(1));
}

#[test]
fn a_bare_hash() {
    for text in [
        H.to_owned(),
        format!("  {H}\n"),
        H[2..].to_owned(),
        format!("0x{}", H[2..].to_uppercase()),
        format!("\"{H}\""),
    ] {
        match parse(&text) {
            Some(Parsed::Tx(t)) => {
                assert_eq!(t.hash, H);
                assert_eq!(t.chain_id, None);
                assert_eq!(t.host, None);
            }
            other => panic!("{text:?}: {other:?}"),
        }
    }
}

/// Not a transaction reference: left to the request classifier.
#[test]
fn not_a_reference() {
    for text in [
        format!("look at {H} please"),
        format!("{H} {H}"),
        "0x1234".to_owned(),
        // 31 and 33 bytes.
        format!("0x{}", "ab".repeat(31)),
        format!("0x{}", "ab".repeat(33)),
        r#"{"method":"eth_sendTransaction","params":[]}"#.to_owned(),
        "https://example.com/about".to_owned(),
        format!("see https://etherscan.io/tx/{H}"),
    ] {
        assert_eq!(parse(&text), None, "{text}");
    }
}

/// Test networks Elume does not run: refused by name, never their mainnet.
#[test]
fn testnets_are_refused_by_name() {
    let rows: &[(&str, &str)] = &[
        ("https://sepolia.basescan.org/tx/{H}", "Base Sepolia"),
        ("https://base-sepolia.blockscout.com/tx/{H}", "Base Sepolia"),
        ("https://testnet.bscscan.com/tx/{H}", "BNB Chain Testnet"),
        ("https://amoy.polygonscan.com/tx/{H}", "Polygon Amoy"),
        ("https://sepolia.arbiscan.io/tx/{H}", "Arbitrum Sepolia"),
        ("https://sepolia-optimism.etherscan.io/tx/{H}", "OP Sepolia"),
        ("https://testnet.monadscan.com/tx/{H}", "Monad Testnet"),
        ("https://testnet.monadvision.com/tx/{H}", "Monad Testnet"),
        (
            "https://explorer.testnet.chain.robinhood.com/tx/{H}",
            "Robinhood Chain Testnet",
        ),
        ("https://sepolia.mantlescan.xyz/tx/{H}", "Mantle Sepolia"),
        (
            "https://gnosis-chiado.blockscout.com/tx/{H}",
            "Gnosis Chiado",
        ),
        (
            "https://sepolia.worldscan.org/tx/{H}",
            "World Chain Sepolia",
        ),
        (
            "https://worldchain-sepolia.explorer.alchemy.com/tx/{H}",
            "World Chain Sepolia",
        ),
        ("https://sepolia.celoscan.io/tx/{H}", "Celo Sepolia"),
        (
            "https://explorer.celo.org/alfajores/tx/{H}",
            "Celo Alfajores",
        ),
        ("https://sepolia.uniscan.xyz/tx/{H}", "Unichain Sepolia"),
        (
            "https://explorer-sepolia.inkonchain.com/tx/{H}",
            "Ink Sepolia",
        ),
        (
            "https://soneium-minato.blockscout.com/tx/{H}",
            "Soneium Minato",
        ),
        ("https://minato.slam.vision/tx/{H}", "Soneium Minato"),
        ("https://holesky.etherscan.io/tx/{H}", "Holesky"),
        ("https://testnet.snowscan.xyz/tx/{H}", "Avalanche Fuji"),
        (
            "https://build.avax.network/explorer/fuji/c-chain/tx/{H}",
            "Avalanche Fuji",
        ),
        (
            "https://www.oklink.com/x-layer-testnet/tx/{H}",
            "X Layer Testnet",
        ),
    ];
    for (template, network) in rows {
        let text = template.replace("{H}", H);
        match parse(&text) {
            Some(Parsed::Refused(LinkRefusal::Testnet { network: n, .. })) => {
                assert_eq!(n, *network, "{text}");
            }
            other => panic!("{text}: {other:?}"),
        }
    }
}

/// A site Elume does not know: the hash, never a network from it.
#[test]
fn an_unknown_host_gives_the_hash_only() {
    for template in [
        "https://example-explorer.io/tx/{H}",
        "https://scan.example.org/transaction/{H}?x=1",
        "https://foo.example/view?hash={H}",
        // An Etherscan subdomain not in the table is not Ethereum.
        "https://mega.etherscan.io/tx/{H}",
    ] {
        let text = template.replace("{H}", H);
        match parse(&text) {
            Some(Parsed::Tx(t)) => {
                assert_eq!(t.hash, H);
                assert_eq!(t.chain_id, None, "{text}");
                assert_eq!(t.chain_not_taken, Some(ChainNotTaken::UnknownHost));
                assert!(t.host.is_some());
            }
            other => panic!("{text}: {other:?}"),
        }
    }
    // Two different hashes on an unknown site: neither is taken.
    let two = format!(
        "https://example.io/{H}/{}",
        "0x".to_owned() + &"11".repeat(32)
    );
    assert_eq!(parse(&two), None);
}

/// Links whose network is not in the link.
#[test]
fn links_without_a_network() {
    for (template, why) in [
        ("https://blockscan.com/tx/{H}", ChainNotTaken::NoneInLink),
        (
            "https://dashboard.tenderly.co/tx/{H}/debugger",
            ChainNotTaken::NoneInLink,
        ),
        (
            "https://app.blocksec.com/explorer/tx/bsc/{H}",
            ChainNotTaken::UnknownName { name: "bsc".into() },
        ),
        (
            "https://www.oklink.com/fantom/tx/{H}",
            ChainNotTaken::UnknownName {
                name: "fantom".into(),
            },
        ),
        (
            "https://dashboard.tenderly.co/tx/worldchain/{H}",
            ChainNotTaken::UnknownName {
                name: "worldchain".into(),
            },
        ),
    ] {
        let text = template.replace("{H}", H);
        match parse(&text) {
            Some(Parsed::Tx(t)) => {
                assert_eq!(t.chain_id, None, "{text}");
                assert_eq!(t.chain_not_taken, Some(why), "{text}");
            }
            other => panic!("{text}: {other:?}"),
        }
    }
}

#[test]
fn user_operations_and_safe_transactions_are_refused() {
    let safe = format!(
        "https://app.safe.global/transactions/tx?safe=eth:0x0000000000000000000000000000000000000001&id=multisig_0x0000000000000000000000000000000000000001_{H}"
    );
    assert!(matches!(
        parse(&safe),
        Some(Parsed::Refused(LinkRefusal::SafeTransaction { .. }))
    ));
    for template in [
        "https://jiffyscan.xyz/userOpHash/{H}?network=mainnet",
        "https://eth.blockscout.com/op/{H}",
        "https://base.blockscout.com/op/{H}",
    ] {
        let text = template.replace("{H}", H);
        assert!(
            matches!(
                parse(&text),
                Some(Parsed::Refused(LinkRefusal::UserOperation { .. }))
            ),
            "{text}"
        );
    }
    // Etherscan's /tx/ may hold a user operation's hash: said if not found.
    match parse(&format!("https://etherscan.io/tx/{H}")) {
        Some(Parsed::Tx(t)) => assert!(t.may_be_user_operation),
        other => panic!("{other:?}"),
    }
    match parse(&format!("https://eth.blockscout.com/tx/{H}")) {
        Some(Parsed::Tx(t)) => assert!(!t.may_be_user_operation),
        other => panic!("{other:?}"),
    }
}

#[test]
fn other_avalanche_l1s_and_unrun_chain_ids_are_refused() {
    for template in [
        "https://snowtrace.io/tx/{H}?chainid=432204",
        "https://dashboard.tenderly.co/tx/250/{H}",
        "https://explorer.blockscout.com/chain/250/tx/{H}",
    ] {
        let text = template.replace("{H}", H);
        assert!(
            matches!(
                parse(&text),
                Some(Parsed::Refused(LinkRefusal::NetworkNotRun { .. }))
            ),
            "{text}"
        );
    }
}

#[test]
fn a_known_explorer_page_that_is_not_a_transaction() {
    for text in [
        "https://etherscan.io/address/0x0000000000000000000000000000000000000001".to_owned(),
        format!("https://etherscan.io/block/{H}"),
        "https://basescan.org/".to_owned(),
    ] {
        assert!(
            matches!(
                parse(&text),
                Some(Parsed::Refused(LinkRefusal::NotATransaction { .. }))
            ),
            "{text}"
        );
    }
}
