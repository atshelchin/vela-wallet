//! Each network's own rules, as data: which Ethereum rules (`SpecId`) a block
//! runs under and what the network does differently around them. One table,
//! [`NETWORKS`]; [`Rules::of`] resolves it for one run.
//!
//! A row names the fork it starts and when (a block number, a block time or,
//! on Arbitrum, the ArbOS version its header carries). Sources are given per
//! network; where they did not settle something, the row says so with an
//! [`Unconfirmed`] item, which the run states, rather than a guess.
//!
//! What a network runs that Ethereum's rules cannot (its built-in functions:
//! precompiles, native tokens, Stylus programs) is listed in
//! [`Network::natives`]: a run that enters one is inconclusive, never a
//! success or a failure. Elume does not execute any of them. What the run
//! does not model at all (fees above all) is listed as [`Gap`]s, which the
//! run also states.
//!
//! Research behind the table (2026-11-22): `scratchpad/chains/` in the
//! session that wrote it (op-stack-rules-table.md, l1s-arbitrum-rules-table.md,
//! new-l1s.md, arc-l3-spec.md); every row's own source is in its comment.

use std::{borrow::Cow, sync::Mutex};

use revm::{
    precompile::{Precompile, PrecompileSpecId, Precompiles, modexp, secp256r1},
    primitives::{Address, hardfork::SpecId},
};

use SpecId::{
    AMSTERDAM, BERLIN, BYZANTIUM, CANCUN, FRONTIER, HOMESTEAD, ISTANBUL, LONDON, MERGE, OSAKA,
    PETERSBURG, PRAGUE, SHANGHAI, SPURIOUS_DRAGON, TANGERINE,
};

/// When a row starts: the first block at or after it runs under it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Since {
    Block(u64),
    /// A block time, unix seconds.
    Time(u64),
    /// The ArbOS version in the header's mixHash (bytes 16..24).
    ArbOs(u64),
}

/// Where a run is: what a row's start is compared with.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Point {
    pub block: u64,
    pub time: u64,
    pub arbos: Option<u64>,
}

impl Since {
    fn reached(self, p: Point) -> bool {
        match self {
            Self::Block(b) => p.block >= b,
            Self::Time(t) => p.time >= t,
            Self::ArbOs(v) => p.arbos.is_some_and(|a| a >= v),
        }
    }
}

/// The most gas one transaction may have.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Cap {
    /// None but the block's gas limit.
    None,
    /// More is invalid: the transaction is refused (EIP-7825 and its kin).
    Reject(u64),
    /// More is held back, never refused (Arbitrum: execution gets the cap).
    Hold(u64),
}

/// Ethereum's blob fee parameters (EIP-4844, EIP-7691, EIP-7918), per fork.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct BlobParams {
    pub target: u64,
    pub max: u64,
    pub fraction: u64,
    /// The lowest blob base fee, wei.
    pub min: u64,
    /// EIP-7918: the blob base fee follows the execution base fee.
    pub eip7918: bool,
}

/// What BLOBBASEFEE reads.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Blob {
    /// From the header's `excessBlobGas`, with these parameters.
    Eth(BlobParams),
    /// Always 1 (no blobs on the network).
    One,
    /// The opcode does not exist on the network.
    Absent,
    /// Not known to Elume: a run that reads it is inconclusive.
    Unknown,
}

/// The P256VERIFY precompile at 0x100, where the network's differs from the
/// one revm's `SpecId` has.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum P256 {
    /// As the `SpecId` has it (absent before Osaka, EIP-7951 from it).
    Spec,
    /// RIP-7212, 3,450 gas.
    Rip7212,
    /// EIP-7951's (6,900 gas) under an earlier `SpecId`.
    Eip7951,
}

/// How the network's precompile set differs from its `SpecId`'s.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct Pre {
    pub p256: P256,
    /// No KZG point evaluation at 0x0a.
    pub no_kzg: bool,
    /// No BLS12-381 at 0x0b–0x11.
    pub no_bls: bool,
    /// Osaka's modexp (EIP-7823, EIP-7883) under an earlier `SpecId`.
    pub osaka_modexp: bool,
}

const SPEC_PRE: Pre = Pre {
    p256: P256::Spec,
    no_kzg: false,
    no_bls: false,
    osaka_modexp: false,
};
const P256_3450: Pre = Pre {
    p256: P256::Rip7212,
    ..SPEC_PRE
};

/// Who COINBASE names.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Coinbase {
    /// The header's `miner`.
    Header,
    /// This address, whatever the header says.
    Fixed([u8; 20]),
    /// Not in the header and not known: a run that reads it is inconclusive.
    Unknown,
}

/// What PREVRANDAO (DIFFICULTY before the Merge) reads.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Randao {
    /// geth's rule: the header's difficulty where it is not zero, else its
    /// mixHash.
    Header,
    /// Always zero.
    Zero,
    /// Not known: a run that reads it is inconclusive.
    Unknown,
}

/// What NUMBER reads.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Number {
    Header,
    /// Ethereum's block number, from the header's `l1BlockNumber` (or its
    /// mixHash bytes 8..16); BLOCKHASH then answers from ArbOS's store.
    L1,
}

/// One fork of a network: from when, its name, and its rules.
#[derive(Clone, Copy, Debug)]
pub struct Fork {
    pub since: Since,
    pub name: &'static str,
    pub spec: SpecId,
    pub cap: Cap,
    /// (code, initcode) size limits where not the `SpecId`'s.
    pub code: Option<(usize, usize)>,
    pub blob: Blob,
    pub pre: Pre,
    /// Largest input bn254 pairing (0x08) accepts.
    pub bn254_max: Option<usize>,
    /// Largest inputs BLS12-381 G1 MSM (0x0c), G2 MSM (0x0e) and pairing
    /// (0x0f) accept.
    pub bls_max: Option<(usize, usize, usize)>,
    /// Opcodes the `SpecId` has and the network does not.
    pub absent: &'static [u8],
    pub coinbase: Coinbase,
}

const fn fork(since: Since, name: &'static str, spec: SpecId) -> Fork {
    Fork {
        since,
        name,
        spec,
        cap: Cap::None,
        code: None,
        blob: Blob::Unknown,
        pre: SPEC_PRE,
        bn254_max: None,
        bls_max: None,
        absent: &[],
        coinbase: Coinbase::Header,
    }
}

/// What a network's built-in function is, as far as Elume names it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Builtin {
    /// Arbitrum's precompiles (ArbSys 0x64 … 0x74).
    ArbitrumPrecompile,
    /// NodeInterface (0xc8, 0xc9): answered by the node, never in a block.
    ArbitrumNodeInterface,
    /// ArbOS's own account.
    ArbOs,
    /// A Stylus (WebAssembly) program.
    StylusProgram,
    /// BNB Chain's own precompiles (0x64 … 0x70).
    BnbPrecompile,
    /// A CAS20 token (BEP-702).
    Cas20Token,
    /// CAS20's factory and registries.
    Cas20System,
    /// A B20 token (Base's native tokens).
    B20Token,
    /// Base's registries, token factory, transaction context, nonce manager.
    BaseSystem,
    /// Celo's transfer precompile (0xfd), behind the CELO token.
    CeloTransfer,
    /// Avalanche's native-asset precompiles and its coinbase (0x0100…).
    AvalancheNativeAsset,
    /// Avalanche Warp messaging (0x0200…0005).
    AvalancheWarp,
    /// Arc's native-coin precompiles (0x1800…).
    ArcNativeCoin,
    /// A TIP-20 token (Tempo's stablecoins).
    Tip20Token,
    /// Tempo's fee manager, exchange, registries and keychain.
    TempoSystem,
    /// Monad's staking precompile (0x1000).
    MonadStaking,
    /// Monad's reserve-balance precompile (0x1001).
    MonadReserve,
    /// Kaia's own precompiles (0x3fd–0x3ff).
    KaiaPrecompile,
    /// 0x09–0x0b, which are Kaia's own for contracts deployed before its
    /// Istanbul fork.
    KaiaLegacyPrecompile,
}

/// Which addresses (or code) a [`Native`] covers.
#[derive(Clone, Copy, Debug)]
pub enum Match {
    Addr([u8; 20]),
    /// An address of 18 zero bytes and these last two, inclusive.
    Low(u16, u16),
    /// An address starting with these bytes and zero up to this index.
    Prefix(&'static [u8], usize),
    /// Code starting with these bytes.
    Code(&'static [u8]),
}

#[derive(Clone, Copy, Debug)]
pub struct Native {
    pub since: Since,
    pub at: Match,
    pub what: Builtin,
}

const fn native(since: Since, at: Match, what: Builtin) -> Native {
    Native { since, at, what }
}

/// What a run on the network does not model. Each is stated with the run.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Gap {
    /// The L1 data fee an L2 charges on top of gas.
    L1DataFee,
    /// The OP Stack operator fee.
    OperatorFee,
    /// Arbitrum's L1 data cost, charged as gas within the gas limit.
    ArbitrumL1Gas,
    /// Where the network sends fees (not burned, as Ethereum's base fee is).
    FeeRecipient,
    /// The network's system transactions.
    SystemTransactions,
    /// Avalanche gives no gas refunds.
    NoRefunds,
    /// Avalanche charges at least half the gas limit (ACP-194).
    HalfLimitCharged,
    /// Monad charges the whole gas limit.
    GasLimitCharged,
    /// Polygon's PIP-88 gas costs (storage, some precompiles).
    Pip88Gas,
    /// Monad's gas costs (cold access, storage pages, memory, precompiles).
    MonadGas,
    /// Tempo's state-creation gas (250,000 per new slot or account).
    TempoGas,
    /// Mantle's gas scaling by tokenRatio before Arsia.
    MantleTokenRatio,
    /// Kaia's computation-cost limit.
    KaiaComputationCost,
    /// Paying fees in a token (Celo CIP-64, Tempo's fee tokens).
    FeeToken,
    /// Base's 200 ms blocks: the next block's second is a guess.
    SubsecondBlocks,
    /// Arc's Transfer log for every native USDC movement.
    ArcTransferLogs,
    /// What Monad refuses an EIP-7702-delegated account.
    MonadDelegatedLimits,
}

/// What the table's sources did not settle; stated with the run.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Unconfirmed {
    /// The per-transaction gas limit used.
    TxGasCap,
    /// The contract-size limits used.
    CodeSize,
    /// Precompile input limits.
    PrecompileLimits,
    /// P256VERIFY's price.
    P256Price,
    /// The EIP-7623 calldata floor.
    CalldataFloor,
    /// Which Ethereum rules the network started with.
    GenesisRules,
    /// That revm's Amsterdam covers all of the network's.
    RevmAmsterdam,
}

/// One network's rules.
#[derive(Debug)]
pub struct Network {
    pub id: u64,
    pub name: &'static str,
    /// Seconds between blocks, for the time of a block not yet made.
    pub block_time: u64,
    /// From when blocks come faster than one a second and share their
    /// second's timestamp (Base's Denim): the next block's time is taken as
    /// the latest block's.
    pub subsecond_from: Option<u64>,
    /// In order; before the first, Elume does not know the network's rules.
    pub forks: &'static [Fork],
    pub randao: Randao,
    pub number: Number,
    pub natives: &'static [Native],
    /// Code of one byte other than STOP marks a built-in (not on Ethereum).
    pub one_byte: bool,
    /// Empty-code addresses of 18 zero bytes and these last two, not an
    /// Ethereum precompile: may be built-ins the table does not list.
    pub reserved_low: Option<(u16, u16)>,
    /// (from, until) each gap holds.
    pub gaps: &'static [(Since, Option<Since>, Gap)],
    pub unconfirmed: &'static [(Since, Option<Since>, Unconfirmed)],
    /// The native coin's ERC-20 view and how many decimals fewer it shows
    /// (Arc: USDC at 0x3600…, 18 − 6 = 12; `NativeFiatTokenV2_2`
    /// `DECIMALS_SCALING_FACTOR`).
    pub native_view: Option<([u8; 20], u32)>,
    /// Arc: from when Elume runs its native-coin built-ins and value checks
    /// (`arc.rs`, Zero8's rules); before, they stay inconclusive.
    pub arc_from: Option<u64>,
    /// The network has no native coin (Tempo): a value transfer or a balance
    /// read is not what Ethereum's rules do.
    pub no_native_coin: bool,
    /// Monad's reserve balance, wei: a run leaving an account below it after
    /// spending its coin may revert on chain.
    pub reserve: Option<(u128, u64)>,
    /// Kaia: 0x09–0x0b are Kaia's own for callers deployed before its
    /// Istanbul fork (not read here): a call whose input fits the modern
    /// precompile runs as that, any other is inconclusive (audit item 12).
    pub kaia_legacy: bool,
    /// Arc: value transfers check the blocklist and refuse address zero.
    pub value_checks: bool,
    /// Sampled transactions replayed against the network's own traces, all
    /// matched (rust/tools/sim-replay chains.mjs, November 2026; pinned by
    /// `other_chains_replay_as_their_traces_record`).
    pub replayed: Option<u32>,
    /// Transactions of whole blocks replayed against the chain's receipts
    /// (status, gas used, logs) and every account's balance at each block's
    /// end, all matched, with the network's built-ins run here
    /// (rust/tools/sim-replay arc.mjs, November 2026; pinned by
    /// `arc_replays_as_its_receipts_record`).
    pub receipts_replayed: Option<u32>,
}

const ETHEREUM_LIKE: Network = Network {
    id: 0,
    name: "",
    block_time: 1,
    subsecond_from: None,
    forks: &[],
    randao: Randao::Header,
    number: Number::Header,
    natives: &[],
    one_byte: true,
    reserved_low: None,
    gaps: &[],
    unconfirmed: &[],
    arc_from: None,
    native_view: None,
    no_native_coin: false,
    kaia_legacy: false,
    reserve: None,
    value_checks: false,
    replayed: None,
    receipts_replayed: None,
};

const fn a(prefix: &[u8], last: &[u8]) -> [u8; 20] {
    let mut out = [0u8; 20];
    let mut i = 0;
    while i < prefix.len() {
        out[i] = prefix[i];
        i += 1;
    }
    let mut j = 0;
    while j < last.len() {
        out[20 - last.len() + j] = last[j];
        j += 1;
    }
    out
}

const EIP7825: u64 = 1 << 24;
const CANCUN_BLOBS: BlobParams = BlobParams {
    target: 3,
    max: 6,
    fraction: 3_338_477,
    min: 1,
    eip7918: false,
};
const PRAGUE_BLOBS: BlobParams = BlobParams {
    target: 6,
    max: 9,
    fraction: 5_007_716,
    min: 1,
    eip7918: false,
};
const OSAKA_BLOBS: BlobParams = BlobParams {
    eip7918: true,
    ..PRAGUE_BLOBS
};
const BPO1_BLOBS: BlobParams = BlobParams {
    target: 10,
    max: 15,
    fraction: 8_346_193,
    min: 1,
    eip7918: true,
};
const BPO2_BLOBS: BlobParams = BlobParams {
    target: 14,
    max: 21,
    fraction: 11_684_671,
    min: 1,
    eip7918: true,
};

const fn eth(since: Since, name: &'static str, spec: SpecId, blobs: BlobParams) -> Fork {
    let mut f = fork(since, name, spec);
    f.blob = Blob::Eth(blobs);
    if spec as u8 >= OSAKA as u8 {
        f.cap = Cap::Reject(EIP7825);
    }
    f
}

use Since::{ArbOs, Block, Time};

// --- Ethereum ---------------------------------------------------------------

/// Ethereum mainnet. geth `params/chainspecs/mainnet.json`; Shanghai on
/// checked on chain (l1s-arbitrum-rules-table §1.1). Blob parameters per
/// EIP-7691 and the BPO schedule (§2.4; the formula reproduces two chain
/// values exactly, §7.1). Blocks before Spurious Dragon have no EIP-170
/// limit (revm by `SpecId`).
const MAINNET_FORKS: &[Fork] = &[
    fork(Block(0), "Frontier", FRONTIER),
    fork(Block(1_150_000), "Homestead", HOMESTEAD),
    fork(Block(2_463_000), "Tangerine Whistle", TANGERINE),
    fork(Block(2_675_000), "Spurious Dragon", SPURIOUS_DRAGON),
    fork(Block(4_370_000), "Byzantium", BYZANTIUM),
    fork(Block(7_280_000), "Petersburg", PETERSBURG),
    fork(Block(9_069_000), "Istanbul", ISTANBUL),
    fork(Block(12_244_000), "Berlin", BERLIN),
    fork(Block(12_965_000), "London", LONDON),
    fork(Block(15_537_394), "Paris", MERGE),
    fork(Time(1_681_338_455), "Shanghai", SHANGHAI),
    eth(Time(1_710_338_135), "Cancun", CANCUN, CANCUN_BLOBS),
    eth(Time(1_746_612_311), "Prague", PRAGUE, PRAGUE_BLOBS),
    eth(Time(1_764_798_551), "Osaka", OSAKA, OSAKA_BLOBS),
    eth(Time(1_765_290_071), "BPO1", OSAKA, BPO1_BLOBS),
    eth(Time(1_767_747_671), "BPO2", OSAKA, BPO2_BLOBS),
];

/// Sepolia. geth `params/chainspecs/sepolia.json`; blocks found on chain
/// (§1.2). Amsterdam (2026-10-06) keeps BPO2's blob parameters (the file
/// lists none for it); whether revm 43's AMSTERDAM covers every EIP of
/// EIP-7773 was not verified.
const SEPOLIA_FORKS: &[Fork] = &[
    fork(Block(0), "London", LONDON),
    fork(Block(1_450_409), "Paris", MERGE),
    fork(Time(1_677_557_088), "Shanghai", SHANGHAI),
    eth(Time(1_706_655_072), "Cancun", CANCUN, CANCUN_BLOBS),
    eth(Time(1_741_159_776), "Prague", PRAGUE, PRAGUE_BLOBS),
    eth(Time(1_760_427_360), "Osaka", OSAKA, OSAKA_BLOBS),
    eth(Time(1_761_017_184), "BPO1", OSAKA, BPO1_BLOBS),
    eth(Time(1_761_607_008), "BPO2", OSAKA, BPO2_BLOBS),
    eth(Time(1_791_294_816), "Amsterdam", AMSTERDAM, BPO2_BLOBS),
];

/// Hoodi. geth `params/chainspecs/hoodi.json` (§1.3); its Amsterdam was
/// postponed (geth v1.17.10).
const HOODI_FORKS: &[Fork] = &[
    eth(Block(0), "Cancun", CANCUN, CANCUN_BLOBS),
    eth(Time(1_742_999_832), "Prague", PRAGUE, PRAGUE_BLOBS),
    eth(Time(1_761_677_592), "Osaka", OSAKA, OSAKA_BLOBS),
    eth(Time(1_762_365_720), "BPO1", OSAKA, BPO1_BLOBS),
    eth(Time(1_762_955_544), "BPO2", OSAKA, BPO2_BLOBS),
];

// --- BNB Chain --------------------------------------------------------------

/// bsc `params/config.go` `BSCChainConfig` and `core/vm/contracts.go`
/// @4bd1c730 (§1.4). P256 at RIP-7212's price from Haber, EIP-7951 from
/// Osaka/Mendel; blob parameters stay Cancun's (`DefaultPragueBlobConfigBSC
/// = DefaultCancunBlobConfig`) and EIP-7918 is off (bsc v1.7.1 #3531).
const BNB_BLOBS: BlobParams = CANCUN_BLOBS;
const fn bnb(since: Since, name: &'static str, spec: SpecId) -> Fork {
    let mut f = fork(since, name, spec);
    f.blob = Blob::Eth(BNB_BLOBS);
    if spec as u8 >= OSAKA as u8 {
        f.cap = Cap::Reject(EIP7825);
    } else {
        f.pre = P256_3450;
    }
    f
}
const BNB_FORKS: &[Fork] = &[
    fork(Block(0), "Istanbul (genesis)", ISTANBUL),
    fork(Block(31_302_048), "Hertz", LONDON),
    fork(Time(1_705_996_800), "Kepler", SHANGHAI),
    fork(Time(1_713_419_340), "Feynman", SHANGHAI),
    bnb(Time(1_718_863_500), "Haber", CANCUN),
    bnb(Time(1_742_436_600), "Pascal", PRAGUE),
    bnb(Time(1_745_903_100), "Lorentz", PRAGUE),
    bnb(Time(1_751_250_600), "Maxwell", PRAGUE),
    bnb(Time(1_768_357_800), "Fermi", PRAGUE),
    bnb(Time(1_777_343_400), "Mendel", OSAKA),
    bnb(Time(1_787_625_000), "Pasteur", OSAKA),
    // 2026-12-08 02:30 UTC: CAS20 and 0x70 milliTimestamp (BEP-718).
    bnb(Time(BNB_JENNER), "Jenner", OSAKA),
];
pub const BNB_JENNER: u64 = 1_796_697_000;
/// §3 BNB Chain: precompiles 0x64–0x69 (and 0x70 from Jenner) have no
/// code; CAS20 routes by address prefix (BEP-702, reth-bsc
/// `src/evm/precompiles/cas20/`), so a token need not exist yet. System
/// contracts 0x1000–0x3000 have real code and run (`core/systemcontracts`).
const BNB_NATIVES: &[Native] = &[
    // Audit item 14 (bnb-chain/bsc @4bd1c730 `core/vm/contracts.go`):
    // 0x64–0x65 from genesis, 0x66–0x67 from Luban, 0x68–0x69 from Feynman.
    native(Block(0), Match::Low(0x64, 0x65), Builtin::BnbPrecompile),
    native(
        Block(29_020_050),
        Match::Low(0x66, 0x67),
        Builtin::BnbPrecompile,
    ),
    native(
        Time(1_713_419_340),
        Match::Low(0x68, 0x69),
        Builtin::BnbPrecompile,
    ),
    native(
        Time(BNB_JENNER),
        Match::Low(0x70, 0x70),
        Builtin::BnbPrecompile,
    ),
    native(
        Time(BNB_JENNER),
        Match::Prefix(&[0xca, 0x52], 10),
        Builtin::Cas20Token,
    ),
    native(
        Time(BNB_JENNER),
        Match::Addr(a(&[0xca, 0x5f], &[])),
        Builtin::Cas20System,
    ),
    native(
        Time(BNB_JENNER),
        Match::Addr(a(&[0x70, 0x20], &[0x01])),
        Builtin::Cas20System,
    ),
    native(
        Time(BNB_JENNER),
        Match::Addr(a(&[0x70, 0x20], &[0x02])),
        Builtin::Cas20System,
    ),
];

// --- Polygon PoS ------------------------------------------------------------

/// bor `params/config.go` `BorMainnetChainConfig` and `core/vm/` @c72e2485
/// (§1.5): from Napoli BLOBHASH and BLOBBASEFEE are invalid opcodes
/// (`newCancunInstructionSet`), KZG 0x0a absent until Madhugiri and again
/// from LisovoPro; code limit 32,768 from Ahmedabad (measured); COINBASE is
/// the block signer before Rio (not in the header: unknown here) and
/// `BorConfig.Coinbase` from it (measured); the 2^24 cap from Madhugiri.
const POLYGON_COINBASE: [u8; 20] = [
    0x7e, 0xe4, 0x1d, 0x8a, 0x25, 0x64, 0x10, 0x00, 0x66, 0x1b, 0x1e, 0xf5, 0xe6, 0xae, 0x8a, 0x00,
    0x40, 0x04, 0x66, 0xb0,
];
const NO_BLOB_OPS: &[u8] = &[0x49, 0x4a];
const POLYGON_CAP: u64 = 1 << 25;
const fn polygon(since: Since, name: &'static str, spec: SpecId, era: u8) -> Fork {
    let mut f = fork(since, name, spec);
    f.coinbase = Coinbase::Unknown;
    if era >= 1 {
        // Napoli on.
        f.absent = NO_BLOB_OPS;
        f.blob = Blob::Absent;
        f.pre = Pre {
            no_kzg: true,
            ..P256_3450
        };
    }
    if era >= 2 {
        f.code = Some((32_768, 49_152));
    }
    if era >= 3 {
        f.coinbase = Coinbase::Fixed(POLYGON_COINBASE);
    }
    if era >= 4 {
        // Madhugiri: KZG back, Osaka's modexp, the cap; still Prague's opcodes.
        f.pre = Pre {
            osaka_modexp: true,
            ..P256_3450
        };
        // Audit item 1: bor's own cap, 2^25 (0xPolygon/bor develop @c72e2485
        // `params/protocol_params.go` L32 `MaxTxGas = 1 << 25`,
        // `core/state_transition.go` L373-379: Madhugiri or Osaka).
        f.cap = Cap::Reject(POLYGON_CAP);
    }
    if era >= 5 {
        // Lisovo: Osaka (CLZ, EIP-7951), KZG removed.
        f.pre = Pre {
            no_kzg: true,
            ..SPEC_PRE
        };
    }
    f
}
const POLYGON_FORKS: &[Fork] = &[
    polygon(Block(0), "Petersburg (genesis)", PETERSBURG, 0),
    polygon(Block(3_395_000), "Istanbul", ISTANBUL, 0),
    polygon(Block(14_750_000), "Berlin", BERLIN, 0),
    polygon(Block(23_850_000), "London (Jaipur)", LONDON, 0),
    polygon(Block(38_189_056), "Delhi", LONDON, 0),
    polygon(Block(44_934_656), "Indore", LONDON, 0),
    polygon(Block(50_523_000), "Shanghai", SHANGHAI, 0),
    polygon(Block(54_876_000), "Napoli", CANCUN, 1),
    polygon(Block(62_278_656), "Ahmedabad", CANCUN, 2),
    polygon(Block(73_440_256), "Bhilai", PRAGUE, 2),
    polygon(Block(77_414_656), "Rio", PRAGUE, 3),
    polygon(Block(80_084_800), "Madhugiri", PRAGUE, 4),
    polygon(Block(81_424_000), "Dandeli", PRAGUE, 4),
    polygon(Block(83_756_500), "Lisovo", OSAKA, 5),
    polygon(Block(85_268_500), "Giugliano", OSAKA, 5),
    polygon(Block(POLYGON_CHICAGO), "Chicago", OSAKA, 5),
    polygon(Block(89_531_000), "Valencia", OSAKA, 5),
    polygon(Block(91_949_700), "Austin", OSAKA, 5),
    polygon(Block(96_787_900), "Uburu", OSAKA, 5),
];
const POLYGON_CHICAGO: u64 = 87_218_600;

// --- Avalanche C-Chain ------------------------------------------------------

/// avalanchego `upgrade/upgrade.go` and `vms/evm/imp/cchain/cparams` @446915a2
/// (§1.6): no refunds from Apricot Phase 1 (`ShouldRefundGas`); never Prague
/// or Osaka; no blobs (BLOBBASEFEE measured 1); P256 at EIP-7951's price
/// from Granite (measured 6,900); no transaction gas cap.
const fn avax(since: Since, name: &'static str, spec: SpecId) -> Fork {
    let mut f = fork(since, name, spec);
    f.blob = Blob::One;
    f
}
const AVALANCHE_FORKS: &[Fork] = &[
    fork(Time(0), "Launch", ISTANBUL),
    fork(Time(1_617_199_200), "Apricot Phase 1", ISTANBUL),
    fork(Time(AVAX_AP2), "Apricot Phase 2", BERLIN),
    fork(Time(1_629_813_600), "Apricot Phase 3", LONDON),
    fork(Time(1_632_344_400), "Apricot Phase 4", LONDON),
    fork(Time(1_638_468_000), "Apricot Phase 5", LONDON),
    fork(Time(1_662_494_400), "Apricot Phase 6", LONDON),
    fork(Time(1_666_108_800), "Banff", LONDON),
    fork(Time(1_682_434_800), "Cortina", LONDON),
    fork(Time(AVAX_DURANGO), "Durango", SHANGHAI),
    avax(Time(1_734_368_400), "Etna", CANCUN),
    avax(Time(1_744_124_400), "Fortuna", CANCUN),
    Fork {
        pre: AVAX_P256,
        ..avax(Time(1_763_568_000), "Granite", CANCUN)
    },
    Fork {
        pre: AVAX_P256,
        ..avax(Time(AVAX_HELICON), "Helicon", CANCUN)
    },
];
const AVAX_AP2: u64 = 1_620_644_400;
/// P256 at 0x100 from Granite, at EIP-7951's price (`vm.P256Verify`;
/// measured 6,900 gas), under Cancun.
const AVAX_P256: Pre = Pre {
    p256: P256::Eip7951,
    ..SPEC_PRE
};
const AVAX_DURANGO: u64 = 1_709_740_800;
const AVAX_HELICON: u64 = 1_790_089_200;
/// §3 Avalanche: NativeAssetBalance / NativeAssetCall (`graft/coreth/
/// nativeasset/contract.go` lines 28–30) and the coinbase stub, which a
/// value transfer to reverts on chain; Warp (`precompile/contracts/warp`).
const AVALANCHE_NATIVES: &[Native] = &[
    native(
        Time(AVAX_AP2),
        Match::Addr(a(&[0x01], &[])),
        Builtin::AvalancheNativeAsset,
    ),
    native(
        Time(AVAX_AP2),
        Match::Addr(a(&[0x01], &[0x01])),
        Builtin::AvalancheNativeAsset,
    ),
    native(
        Time(AVAX_AP2),
        Match::Addr(a(&[0x01], &[0x02])),
        Builtin::AvalancheNativeAsset,
    ),
    native(
        Time(AVAX_DURANGO),
        Match::Addr(a(&[0x02], &[0x05])),
        Builtin::AvalancheWarp,
    ),
];

// --- Gnosis -----------------------------------------------------------------

/// Nethermind `src/Nethermind/Chains/gnosis.json` @eeea2801, blocks found on
/// chain (l1s-arbitrum §Gnosis); blobs: target 1, max 2, fraction 1,112,826,
/// minimum 1 gwei (measured), EIP-7918 from Osaka (reth_gnosis
/// `src/blobs.rs`). Blocks before Istanbul: not in the sources.
const GNOSIS_BLOBS: BlobParams = BlobParams {
    target: 1,
    max: 2,
    fraction: 1_112_826,
    min: 1_000_000_000,
    eip7918: false,
};
/// Before Shanghai no code-size limit (Nethermind `gnosis.json`
/// `maxCodeSizeTransitionTimestamp` = Shanghai's; audit, settled).
const NO_CODE_LIMIT: Option<(usize, usize)> = Some((usize::MAX, usize::MAX));
const GNOSIS_FORKS: &[Fork] = &[
    Fork {
        code: NO_CODE_LIMIT,
        ..fork(Block(7_298_030), "Istanbul", ISTANBUL)
    },
    Fork {
        code: NO_CODE_LIMIT,
        ..fork(Block(16_101_500), "Berlin", BERLIN)
    },
    Fork {
        code: NO_CODE_LIMIT,
        ..fork(Block(19_040_000), "London", LONDON)
    },
    Fork {
        code: NO_CODE_LIMIT,
        ..fork(Block(25_349_537), "Merge", MERGE)
    },
    fork(Block(GNOSIS_SHANGHAI), "Shanghai", SHANGHAI),
    eth(Block(32_880_680), "Cancun", CANCUN, GNOSIS_BLOBS),
    eth(Block(39_827_053), "Prague", PRAGUE, GNOSIS_BLOBS),
    eth(
        Block(45_669_629),
        "Osaka",
        OSAKA,
        BlobParams {
            eip7918: true,
            ..GNOSIS_BLOBS
        },
    ),
];
const GNOSIS_SHANGHAI: u64 = 29_242_932;

// --- Arbitrum ---------------------------------------------------------------

/// Keyed by the ArbOS version (OffchainLabs/go-ethereum `params/config.go`:
/// Shanghai ≥ 11, Cancun ≥ 20, Prague ≥ 40, Osaka ≥ 50) and nitro
/// `gethhook/geth-hook.go` for the precompile sets (§1.7, §2.6):
/// BLOBBASEFEE is invalid ("not supported on Arbitrum"); no KZG before
/// ArbOS 30, P256 at RIP-7212's price ArbOS 30–49, no BLS before 50; from
/// ArbOS 50 gas above `PerTxGasLimit` (32,000,000) is held, never refused.
/// ArbOS 0 (no version in the header) is Arbitrum Classic: not known here.
const fn arb(since: Since, name: &'static str, spec: SpecId) -> Fork {
    let mut f = fork(since, name, spec);
    // Audit item 13 (OffchainLabs/nitro @ccc5c828 `arbos/tx_processor.go`
    // L659-662): before ArbOS 50 gas above `PerBlockGasLimit` (32,000,000
    // from ArbOS 6, `l2pricing/model.go`) is held; the header's gas limit is
    // artificial. (Then it bounds execution, intrinsic gas aside.)
    f.cap = Cap::Hold(32_000_000);
    f.blob = Blob::Absent;
    if spec as u8 >= CANCUN as u8 {
        f.absent = &[0x4a];
    }
    f
}
const fn arb_forks(code: Option<(usize, usize)>) -> [Fork; 6] {
    [
        Fork {
            code,
            ..arb(ArbOs(1), "ArbOS", MERGE)
        },
        Fork {
            code,
            ..arb(ArbOs(11), "ArbOS", SHANGHAI)
        },
        Fork {
            code,
            pre: Pre {
                no_kzg: true,
                ..SPEC_PRE
            },
            ..arb(ArbOs(20), "ArbOS", CANCUN)
        },
        Fork {
            code,
            pre: P256_3450,
            ..arb(ArbOs(30), "ArbOS", CANCUN)
        },
        Fork {
            code,
            pre: Pre {
                no_bls: true,
                ..P256_3450
            },
            ..arb(ArbOs(40), "ArbOS", PRAGUE)
        },
        Fork {
            code,
            cap: Cap::Hold(32_000_000),
            ..arb(ArbOs(50), "ArbOS", OSAKA)
        },
    ]
}
const ARB_FORKS: [Fork; 6] = arb_forks(None);
/// Robinhood Chain: code 98,304 and initcode 196,608 (measured on chain).
const ROBINHOOD_FORKS: [Fork; 6] = arb_forks(Some((98_304, 196_608)));
/// §3 Arbitrum: ArbOS precompiles 0x64–0x74 (code 0xfe), NodeInterface
/// 0xc8/0xc9 (RPC-only; empty on Nova and Robinhood), ArbOS's address
/// 0xa4b05, and Stylus programs by code prefix (`core/state/
/// statedb_arbitrum.go` `IsStylus*Prefix`).
const ARB_NATIVES: &[Native] = &[
    native(
        ArbOs(1),
        Match::Low(0x64, 0x74),
        Builtin::ArbitrumPrecompile,
    ),
    native(
        ArbOs(1),
        Match::Low(0xc8, 0xc9),
        Builtin::ArbitrumNodeInterface,
    ),
    native(
        ArbOs(1),
        Match::Addr(a(&[], &[0x0a, 0x4b, 0x05])),
        Builtin::ArbOs,
    ),
    native(
        ArbOs(1),
        Match::Code(&[0xef, 0xf0, 0x00]),
        Builtin::StylusProgram,
    ),
    native(
        ArbOs(1),
        Match::Code(&[0xef, 0xf0, 0x01]),
        Builtin::StylusProgram,
    ),
    native(
        ArbOs(1),
        Match::Code(&[0xef, 0xf0, 0x02]),
        Builtin::StylusProgram,
    ),
];
const ARB_GAPS: &[(Since, Option<Since>, Gap)] = &[
    (ArbOs(1), None, Gap::ArbitrumL1Gas),
    (ArbOs(1), None, Gap::FeeRecipient),
];
const ARB_UNCONFIRMED: &[(Since, Option<Since>, Unconfirmed)] = &[
    // Before ArbOS 50 the held gas is `PerBlockGasLimit`, ArbOS state, and
    // bounds execution only; from 50 `getMaxTxGasLimit()` = 32,000,000 was
    // read on One, Nova and Robinhood (audit, settled).
    (ArbOs(1), Some(ArbOs(50)), Unconfirmed::TxGasCap),
    (ArbOs(40), None, Unconfirmed::CalldataFloor),
];

// --- OP Stack ---------------------------------------------------------------

/// The OP Stack's forks and their Ethereum rules (op-revm `src/spec.rs`
/// `into_eth_spec`, `src/precompiles.rs` @65e8033; op-stack-rules-table §1–2):
/// BLOBBASEFEE is 1 from Ecotone; P256 at 3,450 from Fjord, Osaka's from
/// Karst; bn254 pairing input capped from Granite, BLS12-381 from Isthmus
/// (Jovian and Lagoon lower them); EIP-7825 from Karst (deposits aside).
#[derive(Clone, Copy, PartialEq, Eq)]
enum Op {
    Bedrock,
    Canyon,
    Ecotone,
    Fjord,
    Granite,
    Isthmus,
    Jovian,
    Karst,
    Lagoon,
    /// Base's Osaka: Karst's rules but Jovian's precompile limits.
    Azul,
}
const ISTHMUS_BLS: (usize, usize, usize) = (513_760, 488_448, 235_008);
const JOVIAN_BLS: (usize, usize, usize) = (288_960, 278_784, 156_672);
const LAGOON_BLS: (usize, usize, usize) = (130_720, 130_752, 130_560);
const fn op(since: u64, name: &'static str, level: Op) -> Fork {
    let spec = match level {
        Op::Bedrock => MERGE,
        Op::Canyon => SHANGHAI,
        Op::Ecotone | Op::Fjord | Op::Granite => CANCUN,
        Op::Isthmus | Op::Jovian => PRAGUE,
        Op::Karst | Op::Lagoon | Op::Azul => OSAKA,
    };
    let mut f = fork(Time(since), name, spec);
    f.blob = Blob::One;
    match level {
        Op::Bedrock | Op::Canyon | Op::Ecotone => {}
        Op::Fjord => f.pre = P256_3450,
        Op::Granite => {
            f.pre = P256_3450;
            f.bn254_max = Some(112_687);
        }
        Op::Isthmus => {
            f.pre = P256_3450;
            f.bn254_max = Some(112_687);
            f.bls_max = Some(ISTHMUS_BLS);
        }
        Op::Jovian => {
            f.pre = P256_3450;
            f.bn254_max = Some(81_984);
            f.bls_max = Some(JOVIAN_BLS);
        }
        Op::Karst => {
            f.bn254_max = Some(57_600);
            f.bls_max = Some(JOVIAN_BLS);
            f.cap = Cap::Reject(EIP7825);
        }
        Op::Lagoon => {
            f.bn254_max = Some(57_600);
            f.bls_max = Some(LAGOON_BLS);
            f.cap = Cap::Reject(EIP7825);
        }
        Op::Azul => {
            f.bn254_max = Some(81_984);
            f.bls_max = Some(JOVIAN_BLS);
            f.cap = Cap::Reject(EIP7825);
        }
    }
    f
}

/// OP Mainnet: superchain-registry `op.toml` @c3944bf. Before Bedrock
/// (block 105,235,063) the legacy OVM chain, not known here.
const OPTIMISM_FORKS: &[Fork] = &[
    op(1_686_068_903, "Bedrock", Op::Bedrock),
    op(1_704_992_401, "Canyon", Op::Canyon),
    op(1_708_560_000, "Delta", Op::Canyon),
    op(1_710_374_401, "Ecotone", Op::Ecotone),
    op(1_720_627_201, "Fjord", Op::Fjord),
    op(1_726_070_401, "Granite", Op::Granite),
    op(1_736_445_601, "Holocene", Op::Granite),
    op(1_746_806_401, "Isthmus", Op::Isthmus),
    op(1_764_691_201, "Jovian", Op::Jovian),
    op(1_783_526_401, "Karst", Op::Karst),
    op(1_799_683_201, "Lagoon", Op::Lagoon),
];
/// Base: its own upgrades since leaving the Superchain (base/base
/// `crates/common/chains/src/config.rs:472-477` @76fa46d): Azul (Osaka,
/// Jovian's precompile limits kept), Beryl (B20 tokens), Cobalt, Denim.
const BASE_FORKS: &[Fork] = &[
    op(1_686_789_347, "Bedrock", Op::Bedrock),
    op(1_704_992_401, "Canyon", Op::Canyon),
    op(1_708_560_000, "Delta", Op::Canyon),
    op(1_710_374_401, "Ecotone", Op::Ecotone),
    op(1_720_627_201, "Fjord", Op::Fjord),
    op(1_726_070_401, "Granite", Op::Granite),
    op(1_736_445_601, "Holocene", Op::Granite),
    op(1_746_806_401, "Isthmus", Op::Isthmus),
    op(1_764_691_201, "Jovian", Op::Jovian),
    op(1_779_991_200, "Azul", Op::Azul),
    op(BASE_BERYL, "Beryl", Op::Azul),
    op(BASE_COBALT, "Cobalt", Op::Azul),
    op(1_793_901_600, "Denim", Op::Azul),
];
const BASE_BERYL: u64 = 1_782_410_400;
const BASE_COBALT: u64 = 1_790_791_200;
/// base/base `crates/common/precompiles/src/` @76fa46d: B20 tokens by
/// prefix (`b20_factory/variant.rs:24-68`: 0xb2, then nine zero bytes),
/// code 0xef; ActivationRegistry 0x8453…01, PolicyRegistry 0x8453…02 (0xef);
/// B20Factory 0xB20f…, TxContext 0x8130…aa02 and NonceManager 0x8130…aa01
/// with no code at all (which Ethereum's rules would run as a success).
const BASE_NATIVES: &[Native] = &[
    native(
        Time(BASE_BERYL),
        Match::Prefix(&[0xb2], 10),
        Builtin::B20Token,
    ),
    native(
        Time(BASE_BERYL),
        Match::Addr(a(&[0x84, 0x53], &[0x01])),
        Builtin::BaseSystem,
    ),
    native(
        Time(BASE_BERYL),
        Match::Addr(a(&[0x84, 0x53], &[0x02])),
        Builtin::BaseSystem,
    ),
    native(
        Time(BASE_BERYL),
        Match::Addr(a(&[0xb2, 0x0f], &[])),
        Builtin::BaseSystem,
    ),
    native(
        Time(BASE_COBALT),
        Match::Addr(a(&[0x81, 0x30], &[0xaa, 0x01])),
        Builtin::BaseSystem,
    ),
    native(
        Time(BASE_COBALT),
        Match::Addr(a(&[0x81, 0x30], &[0xaa, 0x02])),
        Builtin::BaseSystem,
    ),
];
/// World Chain: Bedrock to Ecotone at genesis (registry).
const WORLD_FORKS: &[Fork] = &[
    op(1_719_335_639, "Ecotone (genesis)", Op::Ecotone),
    op(1_721_826_000, "Fjord", Op::Fjord),
    op(1_727_780_400, "Granite", Op::Granite),
    op(1_738_238_400, "Holocene", Op::Granite),
    op(1_764_072_000, "Isthmus", Op::Isthmus),
    op(1_777_593_600, "Jovian", Op::Jovian),
    op(1_789_992_000, "Karst", Op::Karst),
];
/// Unichain, Ink, Soneium: Granite at genesis (registry), Karst with OP.
const UNICHAIN_FORKS: &[Fork] = &[
    op(1_730_748_359, "Granite (genesis)", Op::Granite),
    op(1_736_445_601, "Holocene", Op::Granite),
    op(1_746_806_401, "Isthmus", Op::Isthmus),
    op(1_764_691_201, "Jovian", Op::Jovian),
    op(1_783_526_401, "Karst", Op::Karst),
    op(1_799_683_201, "Lagoon", Op::Lagoon),
];
const INK_FORKS: &[Fork] = &[
    op(1_733_498_411, "Granite (genesis)", Op::Granite),
    op(1_742_396_400, "Holocene", Op::Granite),
    op(1_746_806_401, "Isthmus", Op::Isthmus),
    op(1_764_691_201, "Jovian", Op::Jovian),
    op(1_783_526_401, "Karst", Op::Karst),
    op(1_799_683_201, "Lagoon", Op::Lagoon),
];
const SONEIUM_FORKS: &[Fork] = &[
    op(1_733_134_751, "Granite (genesis)", Op::Granite),
    op(1_738_573_200, "Holocene", Op::Granite),
    op(1_746_806_401, "Isthmus", Op::Isthmus),
    op(1_764_691_201, "Jovian", Op::Jovian),
    op(1_783_526_401, "Karst", Op::Karst),
    op(1_799_683_201, "Lagoon", Op::Lagoon),
];
/// Mantle: its own upgrades (mantle-xyz/op-geth `params/mantle.go`,
/// mantle-xyz/reth `mantle-reth/crates/chainspec/src/lib.rs:47-99`
/// @96dd3d5). Before its v2 genesis (block 61,171,946) Mantle v1, not known
/// here. P256 from Everest (its price there assumed RIP-7212's); Skadi is
/// Shanghai, Cancun and Prague at once, its precompile limits not
/// verified; Limb plain Ethereum Osaka (its 2^24 cap not verified on chain).
const MANTLE_FORKS: &[Fork] = &[
    // Audit item 16: v2's genesis, block 61,171,946 (read on rpc.mantle.xyz).
    fork(Time(1_710_474_204), "v2 (Bedrock)", MERGE),
    Fork {
        pre: P256_3450,
        ..fork(Time(MANTLE_EVEREST), "Everest", MERGE)
    },
    Fork {
        pre: P256_3450,
        blob: Blob::One,
        ..fork(Time(MANTLE_SKADI), "Skadi", PRAGUE)
    },
    Fork {
        blob: Blob::One,
        // Audit item 9: Mantle's op-geth skips EIP-7825 on OP chains
        // (mantle-xyz/op-geth @a45c5d3f `core/state_transition.go` L654
        // `!IsOptimism() && isOsaka`); mantle-reth not checked: unconfirmed.
        ..fork(Time(MANTLE_LIMB), "Limb", OSAKA)
    },
    Fork {
        blob: Blob::One,
        ..fork(Time(MANTLE_ARSIA), "Arsia", OSAKA)
    },
];
const MANTLE_EVEREST: u64 = 1_742_367_600;
const MANTLE_SKADI: u64 = 1_756_278_000;
const MANTLE_LIMB: u64 = 1_768_374_000;
const MANTLE_ARSIA: u64 = 1_776_841_200;
/// Celo L2 (celo-org/celo-kona `crates/celo-revm` @f4d2f38; Jovian from
/// celo-kona's config, `isJovian()` true on chain): code size 65,536
/// (`constants.rs:5 CELO_MAX_CODE_SIZE`), its initcode limit not found
/// (revm's rule, twice the code limit, is used); no Karst (CLZ refused on
/// chain). Before the L2 (block 31,056,500) Celo L1, not known here.
const CELO_CODE: Option<(usize, usize)> = Some((65_536, 131_072));
const CELO_FORKS: &[Fork] = &[
    Fork {
        code: CELO_CODE,
        ..op(CELO_L2, "Cel2 (Granite)", Op::Granite)
    },
    Fork {
        code: CELO_CODE,
        ..op(1_752_073_200, "Isthmus", Op::Isthmus)
    },
    Fork {
        code: CELO_CODE,
        ..op(1_774_958_788, "Jovian", Op::Jovian)
    },
];
const CELO_L2: u64 = 1_742_957_258;
/// X Layer: OP Stack from block 42,810,021 (okx/xlayer-reth
/// `crates/chainspec/res/genesis/xlayer-mainnet.json` @ad05254), Isthmus at
/// that genesis, Jovian with OP; no Karst (CLZ refused on chain). Before,
/// Polygon CDK: not known here.
const XLAYER_FORKS: &[Fork] = &[
    op(1_761_579_057, "Isthmus (genesis)", Op::Isthmus),
    op(1_764_691_201, "Jovian", Op::Jovian),
];
const OP_GAPS: &[(Since, Option<Since>, Gap)] = &[
    (Time(0), None, Gap::L1DataFee),
    (Time(1_746_806_401), None, Gap::OperatorFee),
];

// --- Arc --------------------------------------------------------------------

/// circlefin/arc-node `crates/execution-config/src/hardforks.rs` and
/// `assets/{testnet,mainnet}/genesis.json` @v0.8.6 (new-l1s §Arc): Prague
/// at testnet genesis, Osaka 2026-05-27, Arc's Zero forks; mainnet Osaka and
/// Zero3–Zero6 at genesis. PREVRANDAO always 0, BLOBBASEFEE 1 (docs
/// `build/evm-differences.md`).
const ARC_TESTNET_FORKS: &[Fork] = &[
    Fork {
        blob: Blob::One,
        ..fork(Time(0), "Prague (genesis)", PRAGUE)
    },
    Fork {
        blob: Blob::One,
        ..fork(Block(11_172_019), "Zero3", PRAGUE)
    },
    Fork {
        blob: Blob::One,
        ..fork(Block(26_148_086), "Zero4", PRAGUE)
    },
    eth_one(Time(1_779_890_400), "Osaka"),
    eth_one(Time(1_779_894_517), "Zero6"),
    eth_one(Time(1_781_791_200), "Zero7"),
    eth_one(Time(1_788_447_600), "Zero8"),
];
const ARC_MAINNET_FORKS: &[Fork] = &[
    eth_one(Time(0), "Zero6 (genesis)"),
    eth_one(Time(1_789_052_400), "Zero8"),
];
const fn eth_one(since: Since, name: &'static str) -> Fork {
    Fork {
        blob: Blob::One,
        cap: Cap::Reject(EIP7825),
        ..fork(since, name, OSAKA)
    }
}
/// `0x1800…0000`–`…00ff`: NativeCoinAuthority, NativeCoinControl,
/// SystemAccounting, CallFrom, PQ verify, and placeholders (code 0x01 on the
/// testnet, 0xef on mainnet).
/// USDC's ERC-20 view of the native coin (docs `contract-addresses.md`).
const ARC_USDC: [u8; 20] = {
    let mut a = [0u8; 20];
    a[0] = 0x36;
    a
};
const ARC_NATIVES: &[Native] = &[native(
    Time(0),
    Match::Prefix(&[0x18], 19),
    Builtin::ArcNativeCoin,
)];

// --- Tempo ------------------------------------------------------------------

/// tempoxyz/tempo `crates/chainspec/src/genesis/{presto,moderato}.json` and
/// `crates/primitives/src/address.rs` @c688e9c (new-l1s §Tempo): Osaka at
/// genesis, Tempo's T forks on top; a 30M transaction cap (docs
/// `quickstart/evm-compatibility.md`); no native coin.
const fn tempo(since: Since, name: &'static str) -> Fork {
    Fork {
        // tempoxyz/tempo @c688e9ca `crates/hardfork/src/lib.rs` L319-323:
        // EIP-7825's 2^24 before T1A, 30,000,000 from it (audit item 8).
        cap: Cap::Reject(30_000_000),
        // What the header's miner is to COINBASE here was not examined.
        coinbase: Coinbase::Unknown,
        ..fork(since, name, OSAKA)
    }
}
const fn tempo_genesis() -> Fork {
    Fork {
        cap: Cap::Reject(EIP7825),
        ..tempo(Time(0), "T0")
    }
}
/// `crates/chainspec/src/genesis/{presto,moderato}.json` @c688e9ca:
/// t1aTime, t13Time, t14Time (audit item 7: Moderato's T13 is its own).
const TEMPO_FORKS: &[Fork] = &[
    tempo_genesis(),
    tempo(Time(1_770_908_400), "T1A"),
    tempo(Time(1_793_718_000), "T13"),
    tempo(Time(TEMPO_T14), "T14"),
];
const MODERATO_FORKS: &[Fork] = &[
    tempo_genesis(),
    tempo(Time(1_771_858_800), "T1A"),
    tempo(Time(1_793_286_000), "T13"),
    tempo(Time(MODERATO_T14), "T14"),
];
pub const TEMPO_T14: u64 = 1_796_742_000;
pub const MODERATO_T14: u64 = 1_795_532_400;
/// `crates/contracts/src/precompiles/mod.rs` `SYSTEM_PRECOMPILES` and
/// `crates/precompiles/src/lib.rs` `call_tempo` @c688e9ca: every TIP-20 by
/// prefix, the system precompiles, ZoneFactory (T10, code 0xef),
/// ZoneVerifier (T13: real EVM code on chain, which the node never runs: it
/// dispatches the address natively) and ConfigurableAccount (T14). The
/// `0x1c00…` addresses are Zone L2 predeploys, not Tempo's (audit 3–6).
const fn tempo_natives(t10: u64, t13: u64, t14: u64) -> [Native; 18] {
    let sys = Builtin::TempoSystem;
    [
        native(
            Time(0),
            Match::Prefix(&[0x20, 0xc0], 12),
            Builtin::Tip20Token,
        ),
        native(Time(0), Match::Addr(a(&[0x20, 0xfc], &[])), sys),
        native(Time(0), Match::Addr(a(&[0xfe, 0xec], &[])), sys),
        native(Time(0), Match::Addr(a(&[0xde, 0xc0], &[])), sys),
        native(Time(0), Match::Addr(a(&[0x40, 0x3c], &[])), sys),
        native(Time(0), Match::Addr(a(&[0xaa, 0xaa, 0xaa, 0xaa], &[])), sys),
        native(
            Time(0),
            Match::Addr(a(&[0x4e, 0x4f, 0x4e, 0x43, 0x45], &[])),
            sys,
        ),
        native(Time(0), Match::Addr(a(&[0xb1, 0x0c], &[])), sys),
        native(Time(0), Match::Addr(a(&[0x51, 0x65, 0x30], &[])), sys),
        native(Time(0), Match::Addr(a(&[0xfd, 0xc0], &[])), sys),
        native(Time(0), Match::Addr(a(&[0x4d, 0x50, 0x50], &[])), sys),
        native(Time(0), Match::Addr(a(&[0x10, 0x60], &[])), sys),
        native(Time(0), Match::Addr(a(&[0xc0, 0x77, 0xe0], &[])), sys),
        native(Time(0), Match::Addr(a(&[0xcc, 0xcc, 0xcc, 0xcc], &[])), sys),
        native(
            Time(0),
            Match::Addr(a(&[0xcc, 0xcc, 0xcc, 0xcc], &[0x01])),
            sys,
        ),
        native(Time(t10), Match::Addr(a(&[0x5a, 0xf2], &[])), sys),
        native(Time(t13), Match::Addr(a(&[0x5a, 0x56], &[])), sys),
        native(Time(t14), Match::Addr(a(&[0xaa, 0xcc], &[])), sys),
    ]
}
const TEMPO_NATIVES: [Native; 18] = tempo_natives(1_787_320_800, 1_793_718_000, TEMPO_T14);
const MODERATO_NATIVES: [Native; 18] = tempo_natives(1_787_234_400, 1_793_286_000, MODERATO_T14);

// --- Monad ------------------------------------------------------------------

/// category-labs/monad `category/execution/monad/chain/monad_mainnet.cpp`
/// and `category/vm/evm/traits.hpp` @33c5821 (new-l1s §Monad): Cancun before
/// MONAD_FOUR (mainnet went from THREE to SIX), Prague to MONAD_EIGHT, Osaka
/// from NINE; code 128 KB, initcode 256 KB; P256 from MONAD_FOUR; a 30M
/// transaction cap (docs `developer-essentials/gas-pricing.md`; not
/// EIP-7825).
const fn monad(since: u64, name: &'static str, spec: SpecId) -> Fork {
    Fork {
        cap: Cap::Reject(30_000_000),
        // What the header's miner is to COINBASE here was not examined.
        coinbase: Coinbase::Unknown,
        // Audit items 10, 11 (category-labs/monad @33c5821a
        // `category/vm/evm/traits.hpp` L734-740, `eip_7951_active`): code
        // 128 KB from MONAD_TWO; initcode 256 KB and P256 at EIP-7951's price
        // from MONAD_FOUR (SIX on mainnet, the first Prague revision).
        code: if spec as u8 >= PRAGUE as u8 {
            Some((131_072, 262_144))
        } else {
            Some((131_072, 49_152))
        },
        pre: if spec as u8 >= OSAKA as u8 {
            SPEC_PRE
        } else if spec as u8 >= PRAGUE as u8 {
            Pre {
                p256: P256::Eip7951,
                ..SPEC_PRE
            }
        } else {
            SPEC_PRE
        },
        ..fork(Time(since), name, spec)
    }
}
const MONAD_FORKS: &[Fork] = &[
    monad(0, "MONAD_TWO", CANCUN),
    monad(1_755_091_800, "MONAD_THREE", CANCUN),
    monad(MONAD_SIX, "MONAD_SIX", PRAGUE),
    monad(1_762_525_800, "MONAD_SEVEN", PRAGUE),
    monad(1_763_649_000, "MONAD_EIGHT", PRAGUE),
    monad(MONAD_NINE, "MONAD_NINE", OSAKA),
    monad(1_788_359_400, "MONAD_TEN", OSAKA),
];
const MONAD_NINE: u64 = 1_773_930_600;
/// The first revision at or after MONAD_FOUR on mainnet: staking and the
/// reserve balance from here (`traits.hpp` `staking_active`,
/// `reserve_balance_active`; audit item 15).
const MONAD_SIX: u64 = 1_762_266_600;

// --- Kaia -------------------------------------------------------------------

/// kaiachain/kaia `params/config.go` lines 48–121 @0f9ad84 (new-l1s §Kaia).
/// Kaia's gas rules before its Shanghai fork were not examined, so earlier
/// blocks are not known here. No transaction cap found in the source (not
/// verified at run time).
/// COINBASE (Kaia's reward base, or the proposer) was not examined.
const fn kaia(since: Since, name: &'static str, spec: SpecId) -> Fork {
    Fork {
        coinbase: Coinbase::Unknown,
        ..fork(since, name, spec)
    }
}
const KAIA_FORKS: &[Fork] = &[
    kaia(Block(135_456_000), "Shanghai", SHANGHAI),
    kaia(Block(147_534_000), "Cancun", CANCUN),
    kaia(Block(162_900_480), "Kaia", CANCUN),
    kaia(Block(190_670_000), "Prague", PRAGUE),
    kaia(Block(213_333_000), "Osaka", OSAKA),
];
const KAIROS_FORKS: &[Fork] = &[
    kaia(Block(131_608_000), "Shanghai", SHANGHAI),
    kaia(Block(141_367_000), "Cancun", CANCUN),
    kaia(Block(156_660_000), "Kaia", CANCUN),
    kaia(Block(187_930_000), "Prague", PRAGUE),
    kaia(Block(209_134_000), "Osaka", OSAKA),
    kaia(Block(233_366_400), "Permissionless", OSAKA),
];
/// `blockchain/vm/contracts.go` lines ~825–945: vmLog 0x3fd, feePayer 0x3fe,
/// validateSender 0x3ff; for code deployed before Kaia's Istanbul (account
/// `vmVersion` 0, not read here) 0x09–0x0b are those three instead.
const KAIA_NATIVES: &[Native] = &[native(
    Block(0),
    Match::Low(0x3fd, 0x3ff),
    Builtin::KaiaPrecompile,
)];

// --- The table --------------------------------------------------------------

/// Every network Elume has rules for.
pub static NETWORKS: &[Network] = &[
    Network {
        id: 1,
        name: "Ethereum",
        block_time: 12,
        forks: MAINNET_FORKS,
        one_byte: false,
        ..ETHEREUM_LIKE
    },
    Network {
        id: 11_155_111,
        name: "Sepolia",
        block_time: 12,
        forks: SEPOLIA_FORKS,
        one_byte: false,
        unconfirmed: &[(Time(1_791_294_816), None, Unconfirmed::RevmAmsterdam)],
        ..ETHEREUM_LIKE
    },
    Network {
        id: 560_048,
        name: "Hoodi",
        block_time: 12,
        forks: HOODI_FORKS,
        one_byte: false,
        ..ETHEREUM_LIKE
    },
    Network {
        id: 56,
        name: "BNB Chain",
        forks: BNB_FORKS,
        natives: BNB_NATIVES,
        gaps: &[
            (Block(0), None, Gap::FeeRecipient),
            (Block(0), None, Gap::SystemTransactions),
        ],
        unconfirmed: &[(Time(1_742_436_600), None, Unconfirmed::CalldataFloor)],
        replayed: Some(38),
        ..ETHEREUM_LIKE
    },
    Network {
        id: 137,
        name: "Polygon",
        forks: POLYGON_FORKS,
        gaps: &[
            (Block(POLYGON_CHICAGO), None, Gap::Pip88Gas),
            (Block(23_850_000), None, Gap::FeeRecipient),
            (Block(0), None, Gap::SystemTransactions),
        ],
        unconfirmed: &[(Block(73_440_256), None, Unconfirmed::CalldataFloor)],
        ..ETHEREUM_LIKE
    },
    Network {
        id: 43_114,
        name: "Avalanche C-Chain",
        forks: AVALANCHE_FORKS,
        natives: AVALANCHE_NATIVES,
        gaps: &[
            (Time(1_617_199_200), None, Gap::NoRefunds),
            (Time(AVAX_HELICON), None, Gap::HalfLimitCharged),
            (Time(0), None, Gap::FeeRecipient),
        ],
        // Istanbul from genesis (avalanchego `vms/evm/imp/cchain/genesis.go`;
        // audit, settled).
        ..ETHEREUM_LIKE
    },
    Network {
        id: 100,
        name: "Gnosis",
        block_time: 5,
        forks: GNOSIS_FORKS,
        gaps: &[(Block(19_040_000), None, Gap::FeeRecipient)],
        // The calldata floor from Prague (`eip7623TransitionTimestamp`) and no
        // code-size limit before Shanghai: settled by the audit.
        ..ETHEREUM_LIKE
    },
    Network {
        id: 42_161,
        name: "Arbitrum One",
        forks: &ARB_FORKS,
        number: Number::L1,
        natives: ARB_NATIVES,
        gaps: ARB_GAPS,
        unconfirmed: ARB_UNCONFIRMED,
        replayed: Some(35),
        ..ETHEREUM_LIKE
    },
    Network {
        id: 42_170,
        name: "Arbitrum Nova",
        forks: &ARB_FORKS,
        number: Number::L1,
        natives: ARB_NATIVES,
        gaps: ARB_GAPS,
        unconfirmed: ARB_UNCONFIRMED,
        ..ETHEREUM_LIKE
    },
    Network {
        id: 4663,
        name: "Robinhood Chain",
        forks: &ROBINHOOD_FORKS,
        number: Number::L1,
        natives: ARB_NATIVES,
        gaps: ARB_GAPS,
        unconfirmed: ARB_UNCONFIRMED,
        ..ETHEREUM_LIKE
    },
    Network {
        id: 10,
        name: "OP Mainnet",
        block_time: 2,
        forks: OPTIMISM_FORKS,
        gaps: OP_GAPS,
        ..ETHEREUM_LIKE
    },
    Network {
        id: 8453,
        name: "Base",
        block_time: 2,
        // Audit item 2 (base/base @76fa46dd `crates/common/genesis/src/
        // feature.rs` `SubsecondBlocks`, Denim): a block every 200 ms, five
        // to a second, each stamped with its second.
        subsecond_from: Some(1_793_901_600),
        forks: BASE_FORKS,
        natives: BASE_NATIVES,
        gaps: &[
            (Time(0), None, Gap::L1DataFee),
            (Time(1_746_806_401), None, Gap::OperatorFee),
            (Time(1_793_901_600), None, Gap::SubsecondBlocks),
        ],
        ..ETHEREUM_LIKE
    },
    Network {
        id: 480,
        name: "World Chain",
        block_time: 2,
        forks: WORLD_FORKS,
        gaps: OP_GAPS,
        ..ETHEREUM_LIKE
    },
    Network {
        id: 130,
        name: "Unichain",
        forks: UNICHAIN_FORKS,
        gaps: OP_GAPS,
        ..ETHEREUM_LIKE
    },
    Network {
        id: 57_073,
        name: "Ink",
        forks: INK_FORKS,
        gaps: OP_GAPS,
        ..ETHEREUM_LIKE
    },
    Network {
        id: 1868,
        name: "Soneium",
        block_time: 2,
        forks: SONEIUM_FORKS,
        gaps: OP_GAPS,
        ..ETHEREUM_LIKE
    },
    Network {
        id: 5000,
        name: "Mantle",
        block_time: 2,
        forks: MANTLE_FORKS,
        gaps: &[
            (Time(0), Some(Time(MANTLE_ARSIA)), Gap::MantleTokenRatio),
            (Time(0), None, Gap::L1DataFee),
            (Time(MANTLE_ARSIA), None, Gap::OperatorFee),
        ],
        // Everest's P256 at 3,450 (op-geth `params/protocol_params.go` L183
        // `P256VerifyGasEverest`) and no precompile input limits (op-geth
        // `core/vm/contracts.go`): settled by the audit.
        unconfirmed: &[(Time(MANTLE_LIMB), None, Unconfirmed::TxGasCap)],
        ..ETHEREUM_LIKE
    },
    Network {
        id: 42_220,
        name: "Celo",
        forks: CELO_FORKS,
        natives: &[native(
            Time(CELO_L2),
            Match::Low(0xfd, 0xfd),
            Builtin::CeloTransfer,
        )],
        gaps: &[
            (Time(0), None, Gap::L1DataFee),
            (Time(0), None, Gap::FeeRecipient),
            (Time(0), None, Gap::FeeToken),
        ],
        // Code 65,536 and initcode 131,072, measured by the audit (forno).
        ..ETHEREUM_LIKE
    },
    Network {
        id: 196,
        name: "X Layer",
        forks: XLAYER_FORKS,
        gaps: OP_GAPS,
        ..ETHEREUM_LIKE
    },
    Network {
        id: 5042,
        name: "Arc",
        forks: ARC_MAINNET_FORKS,
        randao: Randao::Zero,
        natives: ARC_NATIVES,
        gaps: &[
            (Time(0), Some(Time(1_789_052_400)), Gap::ArcTransferLogs),
            (Time(0), None, Gap::FeeRecipient),
        ],
        value_checks: true,
        receipts_replayed: Some(74),
        // Zero8 (with Zero7) at 2026-09-10 15:00 UTC (`hardforks.rs`).
        arc_from: Some(1_789_052_400),
        native_view: Some((ARC_USDC, 12)),
        ..ETHEREUM_LIKE
    },
    Network {
        id: 5_042_002,
        name: "Arc Testnet",
        forks: ARC_TESTNET_FORKS,
        randao: Randao::Zero,
        natives: ARC_NATIVES,
        gaps: &[
            (Time(0), Some(Time(1_788_447_600)), Gap::ArcTransferLogs),
            (Time(0), None, Gap::FeeRecipient),
        ],
        value_checks: true,
        // Zero8 at 2026-09-03 15:00 UTC (`hardforks.rs`).
        receipts_replayed: Some(75),
        arc_from: Some(1_788_447_600),
        native_view: Some((ARC_USDC, 12)),
        ..ETHEREUM_LIKE
    },
    Network {
        id: 4217,
        name: "Tempo",
        forks: TEMPO_FORKS,
        randao: Randao::Unknown,
        natives: &TEMPO_NATIVES,
        gaps: &[
            (Time(0), None, Gap::TempoGas),
            (Time(0), None, Gap::FeeToken),
        ],
        // 30M from T1A, confirmed in the source (audit item 8).
        no_native_coin: true,
        ..ETHEREUM_LIKE
    },
    Network {
        id: 42_431,
        name: "Tempo Moderato",
        forks: MODERATO_FORKS,
        randao: Randao::Unknown,
        natives: &MODERATO_NATIVES,
        gaps: &[
            (Time(0), None, Gap::TempoGas),
            (Time(0), None, Gap::FeeToken),
        ],
        // 30M from T1A, confirmed in the source (audit item 8).
        no_native_coin: true,
        ..ETHEREUM_LIKE
    },
    Network {
        id: 143,
        name: "Monad",
        forks: MONAD_FORKS,
        randao: Randao::Unknown,
        natives: &[
            native(
                Time(MONAD_SIX),
                Match::Low(0x1000, 0x1000),
                Builtin::MonadStaking,
            ),
            native(
                Time(MONAD_NINE),
                Match::Low(0x1001, 0x1001),
                Builtin::MonadReserve,
            ),
        ],
        gaps: &[
            (Time(0), None, Gap::MonadGas),
            (Time(0), None, Gap::GasLimitCharged),
            (Time(0), None, Gap::MonadDelegatedLimits),
        ],
        unconfirmed: &[
            (Time(0), None, Unconfirmed::TxGasCap),
            (Time(0), None, Unconfirmed::CodeSize),
        ],
        // 10 MON (docs `developer-essentials/reserve-balance.md`).
        reserve: Some((10_000_000_000_000_000_000, MONAD_SIX)),
        ..ETHEREUM_LIKE
    },
    Network {
        id: 8217,
        name: "Kaia",
        forks: KAIA_FORKS,
        randao: Randao::Unknown,
        natives: KAIA_NATIVES,
        // The range Kaia reserves (`blockchain/vm/precompiles.go`).
        reserved_low: Some((0x0001, 0x03ff)),
        kaia_legacy: true,
        gaps: &[(Block(0), None, Gap::KaiaComputationCost)],
        unconfirmed: &[(Block(0), None, Unconfirmed::TxGasCap)],
        ..ETHEREUM_LIKE
    },
    Network {
        id: 1001,
        name: "Kaia Kairos",
        forks: KAIROS_FORKS,
        randao: Randao::Unknown,
        natives: KAIA_NATIVES,
        reserved_low: Some((0x0001, 0x03ff)),
        kaia_legacy: true,
        gaps: &[(Block(0), None, Gap::KaiaComputationCost)],
        unconfirmed: &[(Block(0), None, Unconfirmed::TxGasCap)],
        ..ETHEREUM_LIKE
    },
];

/// The network with this chain ID, where the table has it.
#[must_use]
pub fn network(chain_id: u64) -> Option<&'static Network> {
    NETWORKS.iter().find(|n| n.id == chain_id)
}

/// Seconds between blocks, for the time of a block not yet made: the
/// network's, else one.
#[must_use]
pub fn block_time(chain_id: u64, time: u64) -> u64 {
    match network(chain_id) {
        Some(n) if n.subsecond_from.is_some_and(|t| time >= t) => 0,
        Some(n) => n.block_time,
        None => 1,
    }
}

/// Coinbase, PREVRANDAO and blob reads Elume does not know on a network, by
/// opcode: a run that executes one of them is inconclusive.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum OpWhy {
    /// The network does not have the opcode.
    Absent,
    /// What it reads on the network is not known.
    Unknown,
    /// BLOCKHASH answers Ethereum's block hashes from ArbOS's store.
    L1BlockHash,
    /// BALANCE or SELFBALANCE on a network without a native coin.
    NoNativeCoin,
    /// The network runs it its own way, which Elume does not model (Arc's
    /// value-bearing CREATE and SELFDESTRUCT).
    NotModelled,
}

/// The rules of one run, resolved.
#[derive(Clone, Debug)]
pub struct Rules {
    pub chain: u64,
    /// `None`: the table does not have the network, or not at this block.
    pub network: Option<&'static Network>,
    /// Its name, where the table has the network (at this block or not).
    pub name: Option<&'static str>,
    pub fork: Cow<'static, str>,
    pub spec: SpecId,
    pub cap: Cap,
    pub code: Option<(usize, usize)>,
    pub blob: Blob,
    pub pre: Pre,
    pub bn254_max: Option<usize>,
    pub bls_max: Option<(usize, usize, usize)>,
    pub coinbase: Coinbase,
    pub randao: Randao,
    pub number: Number,
    /// Opcodes a run must not rely on, and why.
    pub watch: Vec<(u8, OpWhy)>,
    pub point: Point,
    /// Arc's built-ins run (`arc.rs`).
    pub arc: bool,
}

impl Rules {
    /// The rules at `point` on `chain_id`. A network the table lacks, or a
    /// block before its first row, runs under Ethereum's current rules (the
    /// mainnet fork at the run's time), and says so.
    #[must_use]
    pub fn of(chain_id: u64, point: Point) -> Self {
        let table = network(chain_id);
        let row = table.and_then(|n| n.forks.iter().rev().find(|f| f.since.reached(point)));
        let (net, fork) = match (table, row) {
            (Some(n), Some(f)) => (Some(n), *f),
            _ => {
                // Ethereum's fork at this time; block numbers of another
                // chain say nothing about Ethereum's.
                let at = Point {
                    block: u64::MAX,
                    ..point
                };
                let f = MAINNET_FORKS
                    .iter()
                    .rev()
                    .find(|f| f.since.reached(at))
                    .copied()
                    .unwrap_or(MAINNET_FORKS[0]);
                (None, f)
            }
        };
        let randao = net.map_or(Randao::Header, |n| n.randao);
        let number = net.map_or(Number::Header, |n| n.number);
        let blob = match (net, fork.blob) {
            // Another network's blob fee is not Ethereum's.
            (None, _) => Blob::Unknown,
            (Some(_), b) => b,
        };
        let mut watch: Vec<(u8, OpWhy)> = fork.absent.iter().map(|o| (*o, OpWhy::Absent)).collect();
        if fork.spec.is_enabled_in(CANCUN) {
            match blob {
                Blob::Absent => watch.push((0x4a, OpWhy::Absent)),
                Blob::Unknown => watch.push((0x4a, OpWhy::Unknown)),
                Blob::Eth(_) | Blob::One => {}
            }
        }
        if randao == Randao::Unknown {
            watch.push((0x44, OpWhy::Unknown));
        }
        if fork.coinbase == Coinbase::Unknown {
            watch.push((0x41, OpWhy::Unknown));
        }
        if number == Number::L1 {
            watch.push((0x40, OpWhy::L1BlockHash));
        }
        if net.is_some_and(|n| n.no_native_coin) {
            watch.push((0x31, OpWhy::NoNativeCoin));
            watch.push((0x47, OpWhy::NoNativeCoin));
        }
        watch.sort_unstable_by_key(|(o, _)| *o);
        watch.dedup_by_key(|(o, _)| *o);
        let fork_name = match (net, point.arbos) {
            (Some(n), Some(v)) if n.number == Number::L1 => Cow::Owned(format!("ArbOS {v}")),
            _ => Cow::Borrowed(fork.name),
        };
        Self {
            chain: chain_id,
            network: net,
            name: table.map(|n| n.name),
            fork: fork_name,
            spec: fork.spec,
            cap: match net {
                Some(_) => fork.cap,
                None if fork.spec.is_enabled_in(OSAKA) => Cap::Reject(EIP7825),
                None => Cap::None,
            },
            code: fork.code,
            blob,
            pre: fork.pre,
            bn254_max: fork.bn254_max,
            bls_max: fork.bls_max,
            coinbase: fork.coinbase,
            randao,
            number,
            watch,
            point,
            arc: net
                .and_then(|n| n.arc_from)
                .is_some_and(|t| point.time >= t),
        }
    }

    /// The network's rules are Elume's, not Ethereum's stood in.
    #[must_use]
    pub fn known(&self) -> bool {
        self.network.is_some()
    }

    /// What it does not model, in force at this run.
    #[must_use]
    pub fn gaps(&self) -> Vec<Gap> {
        let Some(n) = self.network else {
            return Vec::new();
        };
        let mut out: Vec<Gap> = n
            .gaps
            .iter()
            .filter(|(from, until, _)| {
                from.reached(self.point) && until.is_none_or(|u| !u.reached(self.point))
            })
            .map(|(.., g)| *g)
            .collect();
        out.dedup();
        out
    }

    #[must_use]
    pub fn unconfirmed(&self) -> Vec<Unconfirmed> {
        let Some(n) = self.network else {
            return Vec::new();
        };
        n.unconfirmed
            .iter()
            .filter(|(from, until, _)| {
                from.reached(self.point) && until.is_none_or(|u| !u.reached(self.point))
            })
            .map(|(.., u)| *u)
            .collect()
    }

    /// The built-in at this address (with this code), in force at this run.
    #[must_use]
    pub fn native(&self, address: &[u8; 20], code: &[u8]) -> Option<Builtin> {
        let n = self.network?;
        n.natives
            .iter()
            .filter(|x| x.since.reached(self.point))
            .find(|x| matches(x.at, address, code))
            .map(|x| x.what)
    }

    /// Code of one byte other than STOP is a built-in's mark here: on every
    /// network but Ethereum's (and its testnets).
    #[must_use]
    pub fn one_byte_marks_builtins(&self) -> bool {
        self.network.is_none_or(|n| n.one_byte)
    }

    /// Empty-code addresses in this range, not precompiles, may be built-ins
    /// the table does not list: every low address on a network the table
    /// lacks.
    #[must_use]
    pub fn reserved_low(&self) -> Option<(u16, u16)> {
        match self.network {
            None if self.chain != 1 => Some((0x0001, 0xffff)),
            None => None,
            Some(n) => n.reserved_low,
        }
    }

    /// The native coin's ERC-20 view, where the network has one.
    #[must_use]
    pub fn native_view(&self) -> Option<([u8; 20], u32)> {
        self.network.and_then(|n| n.native_view)
    }

    #[must_use]
    pub fn kaia_legacy(&self) -> bool {
        self.network.is_some_and(|n| n.kaia_legacy)
    }

    #[must_use]
    pub fn no_native_coin(&self) -> bool {
        self.network.is_some_and(|n| n.no_native_coin)
    }

    #[must_use]
    pub fn reserve(&self) -> Option<u128> {
        self.network
            .and_then(|n| n.reserve)
            .filter(|(_, from)| self.point.time >= *from)
            .map(|(r, _)| r)
    }

    #[must_use]
    pub fn value_checks(&self) -> bool {
        self.network.is_some_and(|n| n.value_checks)
    }

    /// The precompile set the run uses: the `SpecId`'s, changed as the
    /// network changes it.
    #[must_use]
    pub fn precompiles(&self) -> &'static Precompiles {
        precompiles(self.spec, self.pre)
    }

    /// What the run says of its rules.
    #[must_use]
    pub fn used(&self) -> RulesUsed {
        RulesUsed {
            chain: self.chain,
            network: self.name,
            known: self.known(),
            fork: self.fork.to_string(),
            spec: self.spec,
            gaps: self.gaps(),
            unconfirmed: self.unconfirmed(),
            replayed: self.network.and_then(|n| n.replayed),
            builtins_run: self.arc,
            block_time: block_time(self.chain, self.point.time),
            receipts_replayed: self.network.and_then(|n| n.receipts_replayed),
        }
    }
}

/// The rules a simulation ran under, as it states them.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct RulesUsed {
    pub chain: u64,
    /// The network's name, where the table has it.
    pub network: Option<&'static str>,
    /// The table has its rules at the run's block (else Ethereum's current
    /// rules stood in).
    pub known: bool,
    pub fork: String,
    pub spec: SpecId,
    pub gaps: Vec<Gap>,
    pub unconfirmed: Vec<Unconfirmed>,
    pub replayed: Option<u32>,
    /// The network's native-coin built-ins ran here (Arc).
    pub builtins_run: bool,
    /// Seconds the run's block is assumed after the latest one.
    pub block_time: u64,
    pub receipts_replayed: Option<u32>,
}

impl Blob {
    /// Ethereum's parameters, where BLOBBASEFEE follows them.
    #[must_use]
    pub fn eth(self) -> Option<BlobParams> {
        match self {
            Self::Eth(p) => Some(p),
            _ => None,
        }
    }
}

impl RulesUsed {
    /// The `SpecId` as a name: "Osaka".
    #[must_use]
    pub fn spec_name(&self) -> String {
        spec_name(self.spec)
    }
}

/// A `SpecId` as a name: "Osaka", "Spurious Dragon".
#[must_use]
pub fn spec_name(spec: SpecId) -> String {
    match spec {
        SpecId::SPURIOUS_DRAGON => "Spurious Dragon".into(),
        SpecId::MERGE => "Merge".into(),
        s => {
            let raw = format!("{s:?}").to_ascii_lowercase();
            let mut c = raw.chars();
            c.next()
                .map(|f| f.to_ascii_uppercase().to_string() + c.as_str())
                .unwrap_or_default()
        }
    }
}

fn matches(at: Match, address: &[u8; 20], code: &[u8]) -> bool {
    match at {
        Match::Addr(x) => *address == x,
        Match::Low(from, to) => {
            address[..18].iter().all(|b| *b == 0)
                && (from..=to).contains(&u16::from_be_bytes([address[18], address[19]]))
        }
        Match::Prefix(p, zeros_to) => {
            address.starts_with(p) && address[p.len()..zeros_to].iter().all(|b| *b == 0)
        }
        Match::Code(p) => code.starts_with(p),
    }
}

/// The precompile set for `spec` changed by `pre`: built once per pair and
/// kept (a handful exist).
fn precompiles(spec: SpecId, pre: Pre) -> &'static Precompiles {
    static MADE: Mutex<Vec<(SpecId, Pre, &'static Precompiles)>> = Mutex::new(Vec::new());
    let base = Precompiles::new(PrecompileSpecId::from_spec_id(spec));
    if pre == SPEC_PRE {
        return base;
    }
    let mut made = MADE
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner);
    if let Some((.., p)) = made.iter().find(|(s, p, _)| *s == spec && *p == pre) {
        return p;
    }
    let mut remove = Precompiles::default();
    let at = |n: u16| -> Address {
        let mut b = [0u8; 20];
        b[18..].copy_from_slice(&n.to_be_bytes());
        Address::from(b)
    };
    let mut drop: Vec<Address> = Vec::new();
    if pre.no_kzg {
        drop.push(at(0x0a));
    }
    if pre.no_bls {
        drop.extend((0x0b..=0x11).map(at));
    }
    let mut set = base.clone();
    if !drop.is_empty() {
        remove.extend(
            drop.iter()
                .filter_map(|a| base.get(a).cloned())
                .collect::<Vec<Precompile>>(),
        );
        set = set.difference(&remove);
    }
    match pre.p256 {
        P256::Spec => {}
        P256::Rip7212 => set.extend([secp256r1::P256VERIFY]),
        P256::Eip7951 => set.extend([secp256r1::P256VERIFY_OSAKA]),
    }
    if pre.osaka_modexp {
        set.extend([modexp::OSAKA]);
    }
    let leaked: &'static Precompiles = Box::leak(Box::new(set));
    made.push((spec, pre, leaked));
    leaked
}

/// The excess blob gas of the block after one with `excess` and `used`
/// (EIP-4844, with EIP-7918's rule where it applies), given that block's
/// execution base fee.
#[must_use]
pub fn next_excess_blob_gas(p: BlobParams, excess: u64, used: u64, basefee: u64) -> u64 {
    const GAS_PER_BLOB: u64 = 1 << 17;
    const BLOB_BASE_COST: u128 = 1 << 13;
    let target = p.target * GAS_PER_BLOB;
    let max = p.max * GAS_PER_BLOB;
    if excess.saturating_add(used) < target {
        return 0;
    }
    if p.eip7918
        && BLOB_BASE_COST * u128::from(basefee)
            > u128::from(GAS_PER_BLOB) * blob_base_fee(p, excess)
    {
        return excess + used * (max - target) / max.max(1);
    }
    excess + used - target
}

/// BLOBBASEFEE for a block with `excess` blob gas.
#[must_use]
pub fn blob_base_fee(p: BlobParams, excess: u64) -> u128 {
    revm::context_interface::block::blob::fake_exponential(p.min, excess, p.fraction)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 2026-11-22 00:00 UTC.
    const NOW: u64 = 1_795_305_600;

    fn now(chain: u64) -> Rules {
        Rules::of(
            chain,
            Point {
                block: u64::MAX / 2,
                time: NOW,
                arbos: Some(61),
            },
        )
    }

    /// The twenty networks Elume supports, with the fork, Ethereum rules
    /// and gas cap each runs under today (and the testnets the table has).
    #[test]
    fn every_network_has_named_rules_now() {
        let r = Cap::Reject(EIP7825);
        let want: [(u64, &str, SpecId, Cap); 26] = [
            (1, "BPO2", OSAKA, r),
            (56, "Pasteur", OSAKA, r),
            (8453, "Denim", OSAKA, r),
            (137, "Uburu", OSAKA, Cap::Reject(1 << 25)),
            (42_161, "ArbOS 61", OSAKA, Cap::Hold(32_000_000)),
            (43_114, "Helicon", CANCUN, Cap::None),
            (10, "Karst", OSAKA, r),
            (143, "MONAD_TEN", OSAKA, Cap::Reject(30_000_000)),
            (4663, "ArbOS 61", OSAKA, Cap::Hold(32_000_000)),
            (5042, "Zero8", OSAKA, r),
            (196, "Jovian", PRAGUE, Cap::None),
            (5000, "Arsia", OSAKA, Cap::None),
            (100, "Osaka", OSAKA, r),
            (4217, "T13", OSAKA, Cap::Reject(30_000_000)),
            (480, "Karst", OSAKA, r),
            (42_220, "Jovian", PRAGUE, Cap::None),
            (130, "Karst", OSAKA, r),
            (57_073, "Karst", OSAKA, r),
            (1868, "Karst", OSAKA, r),
            (8217, "Osaka", OSAKA, Cap::None),
            // Testnets.
            (11_155_111, "Amsterdam", AMSTERDAM, r),
            (560_048, "BPO2", OSAKA, r),
            (5_042_002, "Zero8", OSAKA, r),
            (42_431, "T13", OSAKA, Cap::Reject(30_000_000)),
            (1001, "Permissionless", OSAKA, Cap::None),
            (42_170, "ArbOS 61", OSAKA, Cap::Hold(32_000_000)),
        ];
        for (chain, fork, spec, cap) in want {
            let rules = now(chain);
            assert!(rules.known(), "{chain}");
            assert_eq!(
                (rules.fork.as_ref(), rules.spec, rules.cap),
                (fork, spec, cap),
                "{chain}"
            );
        }
        // Every network in the table is one of them, each once.
        assert_eq!(NETWORKS.len(), want.len());
        for n in NETWORKS {
            assert_eq!(NETWORKS.iter().filter(|m| m.id == n.id).count(), 1);
            assert!(want.iter().any(|w| w.0 == n.id), "{}", n.id);
        }
    }

    /// Rows are in order: of each kind of start, each later than the last.
    #[test]
    fn rows_are_in_order() {
        for n in NETWORKS {
            let (mut block, mut time, mut arbos) = (None, None, None);
            for f in n.forks {
                let (last, at) = match f.since {
                    Since::Block(b) => (&mut block, b),
                    Since::Time(t) => (&mut time, t),
                    Since::ArbOs(v) => (&mut arbos, v),
                };
                assert!(last.is_none_or(|l| l < at), "{} {}", n.name, f.name);
                *last = Some(at);
            }
        }
    }

    /// A network the table lacks: Ethereum's current rules, said as such,
    /// with every safety net (one-byte code, empty low addresses, an unknown
    /// blob fee).
    #[test]
    fn an_unknown_network_runs_ethereums_current_rules() {
        let rules = now(999_999);
        assert!(!rules.known());
        assert_eq!((rules.fork.as_ref(), rules.spec), ("BPO2", OSAKA));
        assert_eq!(rules.cap, Cap::Reject(EIP7825));
        assert!(rules.one_byte_marks_builtins());
        assert_eq!(rules.reserved_low(), Some((1, 0xffff)));
        assert!(rules.watch.contains(&(0x4a, OpWhy::Unknown)));
        assert!(rules.gaps().is_empty() && rules.unconfirmed().is_empty());
        // A known network before its first row: the same, with its name.
        let classic = Rules::of(
            42_161,
            Point {
                block: 1,
                time: NOW,
                arbos: Some(0),
            },
        );
        assert!(!classic.known());
        assert_eq!(classic.name, Some("Arbitrum One"));
    }

    #[test]
    fn mainnet_forks_by_block_then_time() {
        let at = |block, time| {
            Rules::of(
                1,
                Point {
                    block,
                    time,
                    arbos: None,
                },
            )
        };
        assert_eq!(at(7_999_999, 1_560_000_000).spec, PETERSBURG);
        assert_eq!(at(15_537_394, 1_663_224_162).spec, MERGE);
        // Before Osaka, no transaction cap; from it, EIP-7825's.
        assert_eq!(at(21_856_958, 1_739_000_000).cap, Cap::None);
        assert_eq!(at(23_935_694, 1_764_798_551).cap, Cap::Reject(EIP7825));
        // Ethereum is the one network where code of one byte is code.
        assert!(!at(24_000_000, NOW).one_byte_marks_builtins());
        assert!(at(24_000_000, NOW).reserved_low().is_none());
    }

    /// BNB Chain's CAS20 tokens are built-ins from Jenner (2026-12-08 02:30
    /// UTC), not before: the same address is an ordinary account until then.
    #[test]
    fn cas20_follows_jenner() {
        let token = a(&[0xca, 0x52], &[0x01, 0x02]);
        let at = |time| {
            Rules::of(
                56,
                Point {
                    block: u64::MAX / 2,
                    time,
                    arbos: None,
                },
            )
        };
        assert_eq!(at(BNB_JENNER - 1).native(&token, &[]), None);
        assert_eq!(at(BNB_JENNER - 1).fork, "Pasteur");
        assert_eq!(
            at(BNB_JENNER).native(&token, &[]),
            Some(Builtin::Cas20Token)
        );
        assert_eq!(at(BNB_JENNER).fork, "Jenner");
        let factory = a(&[0xca, 0x5f], &[]);
        assert_eq!(
            at(BNB_JENNER).native(&factory, &[]),
            Some(Builtin::Cas20System)
        );
        // Not a CAS20 address: a non-zero byte inside the prefix's zeros.
        let other = a(&[0xca, 0x52, 0x01], &[0x01]);
        assert_eq!(at(BNB_JENNER).native(&other, &[]), None);
        // BNB Chain's system contracts are no built-ins: their code runs.
        for low in [0x1000u16, 0x2002, 0x3000] {
            let addr = a(&[], &low.to_be_bytes());
            assert_eq!(at(NOW).native(&addr, &[0x60, 0x80]), None);
        }
        assert_eq!(at(NOW).reserved_low(), None);
    }

    /// BLOBBASEFEE from the header's excess blob gas: mainnet's values at
    /// blocks 24,200,000 and 26,467,730 (read on chain; rules table §7.1),
    /// Gnosis's minimum of 1 gwei.
    #[test]
    fn blob_base_fee_from_excess_blob_gas() {
        assert_eq!(blob_base_fee(BPO2_BLOBS, 170_475_583), 2_168_784);
        assert_eq!(blob_base_fee(BPO2_BLOBS, 188_075_628), 9_780_766);
        assert_eq!(blob_base_fee(BPO2_BLOBS, 0), 1);
        assert_eq!(blob_base_fee(GNOSIS_BLOBS, 0), 1_000_000_000);
        // The next block's excess (EIP-4844), and EIP-7918's when the
        // execution base fee dominates.
        let blob = 1 << 17;
        assert_eq!(next_excess_blob_gas(CANCUN_BLOBS, 0, 2 * blob, 0), 0);
        assert_eq!(
            next_excess_blob_gas(CANCUN_BLOBS, 10 * blob, 6 * blob, 0),
            13 * blob
        );
        assert_eq!(
            next_excess_blob_gas(OSAKA_BLOBS, 10 * blob, 9 * blob, 1_000_000_000),
            10 * blob + 9 * blob * 3 / 9
        );
        assert_eq!(
            next_excess_blob_gas(OSAKA_BLOBS, 10 * blob, 9 * blob, 1),
            13 * blob
        );
    }

    #[test]
    fn precompile_sets_follow_the_network() {
        let p256 = a(&[], &[0x01, 0x00]);
        let kzg = Address::with_last_byte(0x0a);
        let bls = Address::with_last_byte(0x0b);
        // Celo and X Layer today: Prague with P256 at RIP-7212's price.
        for chain in [42_220, 196] {
            let set = now(chain).precompiles();
            assert!(set.contains(&Address::from(p256)), "{chain}");
            assert_eq!(set.get(&Address::from(p256)).map(|_| ()), Some(()));
        }
        assert!(!Precompiles::new(PrecompileSpecId::PRAGUE).contains(&Address::from(p256)));
        // Polygon today: no KZG; BLOBHASH and BLOBBASEFEE do not exist.
        let polygon = now(137);
        assert!(!polygon.precompiles().contains(&kzg));
        assert!(polygon.precompiles().contains(&Address::from(p256)));
        assert!(polygon.watch.contains(&(0x49, OpWhy::Absent)));
        assert!(polygon.watch.contains(&(0x4a, OpWhy::Absent)));
        assert_eq!(polygon.code, Some((32_768, 49_152)));
        assert_eq!(polygon.coinbase, Coinbase::Fixed(POLYGON_COINBASE));
        // Avalanche today: Cancun with P256 at EIP-7951's price.
        assert!(now(43_114).precompiles().contains(&Address::from(p256)));
        assert!(!now(43_114).precompiles().contains(&bls));
        // Arbitrum at ArbOS 40: Prague without BLS.
        let arb40 = Rules::of(
            42_161,
            Point {
                block: 0,
                time: 0,
                arbos: Some(40),
            },
        );
        assert_eq!(arb40.spec, PRAGUE);
        assert!(!arb40.precompiles().contains(&bls));
        assert!(arb40.precompiles().contains(&Address::from(p256)));
    }

    #[test]
    fn arbitrum_reads_ethereums_block_number() {
        let rules = now(42_161);
        assert_eq!(rules.number, Number::L1);
        assert!(rules.watch.contains(&(0x40, OpWhy::L1BlockHash)));
        assert!(rules.watch.contains(&(0x4a, OpWhy::Absent)));
        assert_eq!(
            rules.native(&a(&[], &[0x64]), &[0xfe]),
            Some(Builtin::ArbitrumPrecompile)
        );
        assert_eq!(
            rules.native(&[0x42; 20], &[0xef, 0xf0, 0x00, 0x01]),
            Some(Builtin::StylusProgram)
        );
        // `0x…dEaD` is an ordinary account here.
        assert_eq!(rules.native(&a(&[], &[0xde, 0xad]), &[]), None);
        assert_eq!(rules.reserved_low(), None);
        assert_eq!(rules.gaps(), [Gap::ArbitrumL1Gas, Gap::FeeRecipient]);
        assert_eq!(rules.unconfirmed(), [Unconfirmed::CalldataFloor]);
    }

    /// Every kind of entry, on the network that has it.
    #[test]
    fn native_entries_by_kind() {
        let cases: [(u64, [u8; 20], &[u8], Builtin); 11] = [
            (8453, a(&[0xb2], &[0x12, 0x34]), &[0xef], Builtin::B20Token),
            (8453, a(&[0xb2, 0x0f], &[]), &[], Builtin::BaseSystem),
            (
                8453,
                a(&[0x81, 0x30], &[0xaa, 0x02]),
                &[],
                Builtin::BaseSystem,
            ),
            (42_220, a(&[], &[0xfd]), &[], Builtin::CeloTransfer),
            (43_114, a(&[0x02], &[0x05]), &[0x01], Builtin::AvalancheWarp),
            (
                43_114,
                a(&[0x01], &[]),
                &[0x73, 0x00],
                Builtin::AvalancheNativeAsset,
            ),
            (5042, a(&[0x18], &[0x05]), &[0xef], Builtin::ArcNativeCoin),
            (
                4217,
                a(&[0x20, 0xc0], &[0x01, 0x02, 0x03]),
                &[0xef],
                Builtin::Tip20Token,
            ),
            (4217, a(&[0xfe, 0xec], &[]), &[0xef], Builtin::TempoSystem),
            (143, a(&[], &[0x10, 0x00]), &[], Builtin::MonadStaking),
            (8217, a(&[], &[0x03, 0xfe]), &[], Builtin::KaiaPrecompile),
        ];
        for (chain, address, code, what) in cases {
            assert_eq!(now(chain).native(&address, code), Some(what), "{chain}");
            // Not on Ethereum.
            assert_eq!(now(1).native(&address, code), None, "{chain}");
        }
        // Base's natives began with Beryl.
        let before = Rules::of(
            8453,
            Point {
                block: 0,
                time: BASE_BERYL - 1,
                arbos: None,
            },
        );
        assert_eq!(before.native(&a(&[0xb2, 0x0f], &[]), &[]), None);
        // Polygon's 0x1001 and 0x1010 are contracts with code: no built-ins.
        assert_eq!(now(137).native(&a(&[], &[0x10, 0x10]), &[0x60]), None);
        assert_eq!(now(137).reserved_low(), None);
    }

    #[test]
    fn what_a_run_does_not_model_is_stated_by_network() {
        assert!(now(1).gaps().is_empty());
        assert!(now(10).gaps().contains(&Gap::L1DataFee));
        assert!(now(137).gaps().contains(&Gap::Pip88Gas));
        assert!(now(43_114).gaps().contains(&Gap::NoRefunds));
        assert!(now(43_114).gaps().contains(&Gap::HalfLimitCharged));
        assert!(now(143).gaps().contains(&Gap::GasLimitCharged));
        // Mantle's token ratio ended with Arsia.
        assert!(!now(5000).gaps().contains(&Gap::MantleTokenRatio));
        let before_arsia = Rules::of(
            5000,
            Point {
                block: 0,
                time: MANTLE_ARSIA - 1,
                arbos: None,
            },
        );
        assert!(before_arsia.gaps().contains(&Gap::MantleTokenRatio));
        assert_eq!(now(11_155_111).unconfirmed(), [Unconfirmed::RevmAmsterdam]);
        // Unknown values watched: Tempo, Monad and Kaia's PREVRANDAO.
        for chain in [4217, 143, 8217] {
            assert!(
                now(chain).watch.contains(&(0x44, OpWhy::Unknown)),
                "{chain}"
            );
        }
        assert!(now(4217).watch.contains(&(0x31, OpWhy::NoNativeCoin)));
    }

    #[test]
    fn spec_names() {
        assert_eq!(spec_name(OSAKA), "Osaka");
        assert_eq!(spec_name(SPURIOUS_DRAGON), "Spurious Dragon");
        assert_eq!(spec_name(MERGE), "Merge");
    }
}

#[cfg(test)]
mod audit_tests {
    //! One test per correction of the independent audit (22 Nov 2026,
    //! scratchpad `verify-chains/findings.md`, items 1–16).
    use super::*;

    fn at(chain: u64, block: u64, time: u64, arbos: Option<u64>) -> Rules {
        Rules::of(chain, Point { block, time, arbos })
    }
    const NOW: u64 = 1_795_305_600;

    #[test]
    fn item_1_polygon_caps_at_2_pow_25() {
        assert_eq!(at(137, 80_084_800, NOW, None).cap, Cap::Reject(1 << 25));
        assert_eq!(at(137, 96_787_900, NOW, None).cap, Cap::Reject(1 << 25));
        assert_eq!(at(137, 80_084_799, NOW, None).cap, Cap::None);
    }

    #[test]
    fn item_2_base_blocks_share_their_second_from_denim() {
        assert_eq!(block_time(8453, 1_793_901_599), 2);
        assert_eq!(block_time(8453, 1_793_901_600), 0);
        assert!(
            at(8453, 0, NOW, None)
                .gaps()
                .contains(&Gap::SubsecondBlocks)
        );
        assert!(
            !at(8453, 0, 1_793_901_599, None)
                .gaps()
                .contains(&Gap::SubsecondBlocks)
        );
    }

    #[test]
    fn items_3_to_6_tempos_built_ins() {
        let verifier = a(&[0x5a, 0x56], &[]);
        let factory = a(&[0x5a, 0xf2], &[]);
        let account = a(&[0xaa, 0xcc], &[]);
        for chain in [4217, 42_431] {
            let r = at(chain, 0, NOW, None);
            // ZoneVerifier: run natively though it holds EVM code on chain.
            assert_eq!(
                r.native(&verifier, &[0x60, 0x80]),
                Some(Builtin::TempoSystem)
            );
            assert_eq!(r.native(&factory, &[0xef]), Some(Builtin::TempoSystem));
            // The zone L2 predeploys are not Tempo's.
            assert_eq!(r.native(&a(&[0x1c], &[0x01]), &[]), None);
        }
        // ConfigurableAccount from T14: Moderato 2026-11-25, Tempo 2026-12-08.
        assert_eq!(
            at(42_431, 0, MODERATO_T14 - 1, None).native(&account, &[]),
            None
        );
        assert_eq!(
            at(42_431, 0, MODERATO_T14, None).native(&account, &[]),
            Some(Builtin::TempoSystem)
        );
        assert_eq!(at(4217, 0, MODERATO_T14, None).native(&account, &[]), None);
        assert_eq!(
            at(4217, 0, TEMPO_T14, None).native(&account, &[]),
            Some(Builtin::TempoSystem)
        );
    }

    #[test]
    fn items_7_and_8_tempo_forks_and_cap() {
        // Moderato's T13 (2026-10-29) is its own; Tempo's is 2026-11-03.
        assert_eq!(at(42_431, 0, 1_793_286_000, None).fork, "T13");
        assert_eq!(at(4217, 0, 1_793_286_000, None).fork, "T1A");
        // 2^24 before T1A, 30M from it; confirmed, so not stated unconfirmed.
        assert_eq!(at(4217, 0, 1_770_908_399, None).cap, Cap::Reject(1 << 24));
        assert_eq!(
            at(4217, 0, 1_770_908_400, None).cap,
            Cap::Reject(30_000_000)
        );
        assert!(at(4217, 0, NOW, None).unconfirmed().is_empty());
    }

    #[test]
    fn item_9_mantle_has_no_cap_still_unconfirmed() {
        let r = at(5000, 0, NOW, None);
        assert_eq!(r.cap, Cap::None);
        assert_eq!(r.unconfirmed(), [Unconfirmed::TxGasCap]);
        // Everest's P256 price and Skadi's limits are settled.
        assert!(at(5000, 0, 1_750_000_000, None).unconfirmed().is_empty());
    }

    #[test]
    fn items_10_and_11_monads_p256_and_initcode_by_revision() {
        let p256 = Address::from(a(&[], &[0x01, 0x00]));
        let six = at(143, 0, 1_762_266_600, None);
        assert_eq!(six.pre.p256, P256::Eip7951);
        assert!(six.precompiles().contains(&p256));
        assert_eq!(six.code, Some((131_072, 262_144)));
        let two = at(143, 0, 1_700_000_000, None);
        assert_eq!(two.code, Some((131_072, 49_152)));
        assert!(!two.precompiles().contains(&p256));
    }

    #[test]
    fn item_12_kaias_old_precompiles_are_no_longer_listed_by_address() {
        let r = at(8217, 213_333_000, NOW, None);
        assert!(r.kaia_legacy());
        assert_eq!(r.native(&a(&[], &[0x09]), &[]), None);
        assert_eq!(
            r.native(&a(&[], &[0x03, 0xfe]), &[]),
            Some(Builtin::KaiaPrecompile)
        );
    }

    #[test]
    fn item_13_arbitrum_holds_gas_before_arbos_50() {
        assert_eq!(at(42_161, 0, NOW, Some(20)).cap, Cap::Hold(32_000_000));
        assert_eq!(at(42_161, 0, NOW, Some(61)).cap, Cap::Hold(32_000_000));
        assert_eq!(
            at(42_161, 0, NOW, Some(20)).unconfirmed(),
            [Unconfirmed::TxGasCap]
        );
    }

    #[test]
    fn item_14_bnbs_precompiles_by_their_forks() {
        let low = |n: u8| a(&[], &[n]);
        assert_eq!(at(56, 29_020_049, 0, None).native(&low(0x66), &[]), None);
        assert_eq!(
            at(56, 29_020_050, 0, None).native(&low(0x66), &[]),
            Some(Builtin::BnbPrecompile)
        );
        assert_eq!(
            at(56, u64::MAX / 2, 1_713_419_339, None).native(&low(0x68), &[]),
            None
        );
        assert_eq!(
            at(56, u64::MAX / 2, 1_713_419_340, None).native(&low(0x68), &[]),
            Some(Builtin::BnbPrecompile)
        );
        assert_eq!(
            at(56, 0, 0, None).native(&low(0x64), &[]),
            Some(Builtin::BnbPrecompile)
        );
    }

    #[test]
    fn item_15_monads_staking_and_reserve_from_revision_six() {
        let staking = a(&[], &[0x10, 0x00]);
        assert_eq!(at(143, 0, 1_762_266_599, None).native(&staking, &[]), None);
        assert_eq!(at(143, 0, 1_762_266_599, None).reserve(), None);
        assert_eq!(
            at(143, 0, 1_762_266_600, None).native(&staking, &[]),
            Some(Builtin::MonadStaking)
        );
        assert!(at(143, 0, 1_762_266_600, None).reserve().is_some());
    }

    #[test]
    fn item_16_mantle_v2_starts_at_its_genesis() {
        assert!(!at(5000, 0, 1_710_474_203, None).known());
        assert!(at(5000, 0, 1_710_474_204, None).known());
    }

    #[test]
    fn settled_flags_are_no_longer_stated() {
        assert!(at(42_220, 0, NOW, None).unconfirmed().is_empty());
        assert!(at(100, 40_000_000, NOW, None).unconfirmed().is_empty());
        assert_eq!(
            at(100, 20_000_000, 0, None).code,
            Some((usize::MAX, usize::MAX))
        );
        assert!(at(43_114, 0, 1_600_000_000, None).unconfirmed().is_empty());
    }
}
