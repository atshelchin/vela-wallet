//! Explorer and analysis-tool links, as data: which host names which
//! network, by exact host (never a suffix: Etherscan serves other networks
//! and testnets on its own subdomains). Sources: each explorer's own site
//! and the networks' docs, fetched 2026-11-22 (the txhash research note,
//! §7.2 and §7.3); a row marked "unverified" was taken from a third party's
//! configuration only.

/// What a host is.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Host {
    /// A mainnet explorer, or a testnet's that Elume runs: this chain.
    Chain(u64),
    /// A test network Elume does not run: refused by its name.
    Testnet(&'static str),
    /// A site for several networks, which names the network in its path or
    /// query.
    Multi(Multi),
    /// A site whose transaction links name no network.
    NoChain,
    /// Links to an ERC-4337 user operation (jiffyscan).
    UserOps,
    /// Safe's interface: a Safe transaction, not a chain transaction.
    Safe,
}

/// How a multi-network site names the network.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Multi {
    /// OKLink: `/[lang/]{slug}[/evm]/tx/<hash>`.
    OkLink,
    /// OKX's web3 explorer: `/[lang/]explorer/{slug}/tx/<hash>`.
    OkxWeb3,
    /// Blockscout's hub: `/chain/{id}/tx/<hash>` (a number only; its names
    /// are not taken).
    BlockscoutHub,
    /// Snowtrace: Avalanche's C-Chain, or `?chainid=` for another
    /// Avalanche L1.
    Snowtrace,
    /// Avalanche's builder hub: `/explorer/{mainnet|fuji}/c-chain/tx/<hash>`.
    AvaxBuild,
    /// Tenderly: `/tx/{slug or id}/<hash>`, or `/tx/<hash>` with none.
    Tenderly,
    /// Phalcon (BlockSec): `/explorer/tx/{slug}/<hash>`.
    Phalcon,
    /// OpenChain's tracer (gone since 2025): `/trace/{slug}/<hash>`.
    OpenChain,
    /// Celo's explorer: `/{mainnet|alfajores|baklava}/tx/<hash>`.
    CeloExplorer,
}

/// Every host, lowercase and without `www.`.
pub(super) const HOSTS: &[(&str, Host)] = &[
    // Ethereum (1). Sepolia and Hoodi are run.
    ("etherscan.io", Host::Chain(1)),
    ("eth.blockscout.com", Host::Chain(1)),
    ("sepolia.etherscan.io", Host::Chain(11_155_111)),
    ("eth-sepolia.blockscout.com", Host::Chain(11_155_111)),
    ("hoodi.etherscan.io", Host::Chain(560_048)),
    ("eth-hoodi.blockscout.com", Host::Chain(560_048)),
    ("holesky.etherscan.io", Host::Testnet("Holesky")),
    ("eth-holesky.blockscout.com", Host::Testnet("Holesky")),
    // BNB Chain (56).
    ("bscscan.com", Host::Chain(56)),
    ("testnet.bscscan.com", Host::Testnet("BNB Chain Testnet")),
    // Base (8453).
    ("basescan.org", Host::Chain(8453)),
    ("base.blockscout.com", Host::Chain(8453)),
    ("sepolia.basescan.org", Host::Testnet("Base Sepolia")),
    ("base-sepolia.blockscout.com", Host::Testnet("Base Sepolia")),
    // Polygon (137).
    ("polygonscan.com", Host::Chain(137)),
    ("polygon.blockscout.com", Host::Chain(137)),
    ("amoy.polygonscan.com", Host::Testnet("Polygon Amoy")),
    // Arbitrum One (42161); Nova (42170) is run.
    ("arbiscan.io", Host::Chain(42_161)),
    ("arbitrum.blockscout.com", Host::Chain(42_161)),
    ("nova.arbiscan.io", Host::Chain(42_170)),
    ("sepolia.arbiscan.io", Host::Testnet("Arbitrum Sepolia")),
    // Avalanche C-Chain (43114).
    ("snowscan.xyz", Host::Chain(43_114)),
    ("snowtrace.io", Host::Multi(Multi::Snowtrace)),
    ("build.avax.network", Host::Multi(Multi::AvaxBuild)),
    ("testnet.snowscan.xyz", Host::Testnet("Avalanche Fuji")),
    ("testnet.snowtrace.io", Host::Testnet("Avalanche Fuji")),
    ("c.testnet.snowtrace.io", Host::Testnet("Avalanche Fuji")),
    // OP Mainnet (10).
    ("optimistic.etherscan.io", Host::Chain(10)),
    ("explorer.optimism.io", Host::Chain(10)),
    ("optimism.blockscout.com", Host::Chain(10)),
    ("sepolia-optimism.etherscan.io", Host::Testnet("OP Sepolia")),
    (
        "optimism-sepolia.blockscout.com",
        Host::Testnet("OP Sepolia"),
    ),
    // Monad (143).
    ("monadscan.com", Host::Chain(143)),
    ("monadvision.com", Host::Chain(143)),
    ("monadexplorer.com", Host::Chain(143)),
    ("testnet.monadscan.com", Host::Testnet("Monad Testnet")),
    ("testnet.monadvision.com", Host::Testnet("Monad Testnet")),
    ("testnet.monadexplorer.com", Host::Testnet("Monad Testnet")),
    // Robinhood Chain (4663).
    ("robinhoodchain.blockscout.com", Host::Chain(4663)),
    ("robin.etherscan.io", Host::Chain(4663)),
    (
        "explorer.testnet.chain.robinhood.com",
        Host::Testnet("Robinhood Chain Testnet"),
    ),
    // Arc (5042); its testnet (5042002) is run.
    ("explorer.arc.io", Host::Chain(5042)),
    ("arc.etherscan.io", Host::Chain(5042)),
    ("explorer.testnet.arc.io", Host::Chain(5_042_002)),
    ("testnet.arcscan.app", Host::Chain(5_042_002)),
    // X Layer (196): OKLink and OKX's explorer, by path.
    ("oklink.com", Host::Multi(Multi::OkLink)),
    ("web3.okx.com", Host::Multi(Multi::OkxWeb3)),
    // Mantle (5000).
    ("mantlescan.xyz", Host::Chain(5000)),
    ("explorer.mantle.xyz", Host::Chain(5000)),
    ("sepolia.mantlescan.xyz", Host::Testnet("Mantle Sepolia")),
    (
        "explorer.sepolia.mantle.xyz",
        Host::Testnet("Mantle Sepolia"),
    ),
    // Gnosis (100): gnosisscan.io is Blockscout's since Etherscan's ended
    // (2026-08-11).
    ("gnosisscan.io", Host::Chain(100)),
    ("gnosis.blockscout.com", Host::Chain(100)),
    (
        "gnosis-chiado.blockscout.com",
        Host::Testnet("Gnosis Chiado"),
    ),
    // Tempo (4217); Moderato (42431) is run. (Safe's configuration calls
    // explore.tempo.xyz a testnet: stale, not copied.)
    ("explore.tempo.xyz", Host::Chain(4217)),
    ("explore.mainnet.tempo.xyz", Host::Chain(4217)),
    ("explore.testnet.tempo.xyz", Host::Chain(42_431)),
    // World Chain (480).
    ("worldscan.org", Host::Chain(480)),
    ("worldchain-mainnet.explorer.alchemy.com", Host::Chain(480)),
    (
        "sepolia.worldscan.org",
        Host::Testnet("World Chain Sepolia"),
    ),
    (
        "worldchain-sepolia.explorer.alchemy.com",
        Host::Testnet("World Chain Sepolia"),
    ),
    // Celo (42220).
    ("celoscan.io", Host::Chain(42_220)),
    ("celo.blockscout.com", Host::Chain(42_220)),
    ("explorer.celo.org", Host::Multi(Multi::CeloExplorer)),
    ("sepolia.celoscan.io", Host::Testnet("Celo Sepolia")),
    ("celo-sepolia.blockscout.com", Host::Testnet("Celo Sepolia")),
    (
        "celo-alfajores.blockscout.com",
        Host::Testnet("Celo Alfajores"),
    ),
    // Unichain (130).
    ("uniscan.xyz", Host::Chain(130)),
    ("explorer.unichain.org", Host::Chain(130)),
    ("unichain.blockscout.com", Host::Chain(130)),
    ("sepolia.uniscan.xyz", Host::Testnet("Unichain Sepolia")),
    (
        "unichain-sepolia.blockscout.com",
        Host::Testnet("Unichain Sepolia"),
    ),
    // Ink (57073).
    ("explorer.inkonchain.com", Host::Chain(57_073)),
    (
        "explorer-sepolia.inkonchain.com",
        Host::Testnet("Ink Sepolia"),
    ),
    // Soneium (1868).
    ("soneium.blockscout.com", Host::Chain(1868)),
    ("explorer.soneium.org", Host::Chain(1868)),
    ("soneium.slam.vision", Host::Chain(1868)),
    (
        "soneium-minato.blockscout.com",
        Host::Testnet("Soneium Minato"),
    ),
    ("minato.slam.vision", Host::Testnet("Soneium Minato")),
    // Kaia (8217): the path is from Safe's template (unverified live);
    // Kairos (1001) is run.
    ("kaiascan.io", Host::Chain(8217)),
    ("kairos.kaiascan.io", Host::Chain(1001)),
    // Analysis tools (§7.3).
    ("dashboard.tenderly.co", Host::Multi(Multi::Tenderly)),
    ("app.blocksec.com", Host::Multi(Multi::Phalcon)),
    ("phalcon.blocksec.com", Host::Multi(Multi::Phalcon)),
    ("openchain.xyz", Host::Multi(Multi::OpenChain)),
    ("explorer.blockscout.com", Host::Multi(Multi::BlockscoutHub)),
    ("blockscan.com", Host::NoChain),
    ("jiffyscan.xyz", Host::UserOps),
    ("app.safe.global", Host::Safe),
];

/// The Etherscan-family hosts: their `/tx/<hash>` also shows an ERC-4337
/// user operation's hash (as an "Account Abstraction Transaction").
pub(super) const ETHERSCAN_FAMILY: &[&str] = &[
    "etherscan.io",
    "sepolia.etherscan.io",
    "hoodi.etherscan.io",
    "bscscan.com",
    "basescan.org",
    "polygonscan.com",
    "arbiscan.io",
    "nova.arbiscan.io",
    "snowscan.xyz",
    "optimistic.etherscan.io",
    "monadscan.com",
    "robin.etherscan.io",
    "arc.etherscan.io",
    "mantlescan.xyz",
    "worldscan.org",
    "celoscan.io",
    "uniscan.xyz",
];

/// OKLink's network names in its paths.
pub(super) const OKLINK: &[(&str, u64)] = &[
    ("ethereum", 1),
    ("eth", 1),
    ("bsc", 56),
    ("arbitrum-one", 42_161),
    ("optimism", 10),
    ("x-layer", 196),
    ("xlayer", 196),
    ("kaia", 8217),
];

/// OKLink's and OKX's names for test networks.
pub(super) const OKLINK_TESTNETS: &[(&str, &str)] = &[
    ("x-layer-testnet", "X Layer Testnet"),
    ("xlayer-test", "X Layer Testnet"),
    ("sepolia-test", "Sepolia"),
    ("amoy-testnet", "Polygon Amoy"),
];

/// OKX's web3 explorer's network names.
pub(super) const OKX_WEB3: &[(&str, u64)] = &[("x-layer", 196), ("soneium", 1868)];

/// Tenderly's network names (no World Chain, no Kaia in its public list).
pub(super) const TENDERLY: &[(&str, u64)] = &[
    ("mainnet", 1),
    ("bnb", 56),
    ("base", 8453),
    ("polygon", 137),
    ("arbitrum", 42_161),
    ("avalanche-mainnet", 43_114),
    ("optimistic", 10),
    ("monad", 143),
    ("robinhood-chain", 4663),
    ("arc", 5042),
    ("xlayer", 196),
    ("mantle", 5000),
    ("gnosis-chain", 100),
    ("tempo", 4217),
    ("celo", 42_220),
    ("unichain", 130),
    ("ink", 57_073),
    ("soneium", 1868),
    ("sepolia", 11_155_111),
];

/// Phalcon's network names: only `eth` was seen on a page it served.
pub(super) const PHALCON: &[(&str, u64)] = &[("eth", 1)];

/// OpenChain's: only Ethereum's was ever used in the links seen.
pub(super) const OPENCHAIN: &[(&str, u64)] = &[("ethereum", 1)];
