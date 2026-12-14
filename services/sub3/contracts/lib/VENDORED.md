# Vendored: the contracts' Foundry libraries

These two libraries were git submodules of sub3's own repository. When sub3 moved
into the Vela Wallet repository (`services/sub3`) they became plain files, so one
clone builds the contracts with nothing fetched. Each directory is the upstream
tree at the commit below, unmodified (`git archive <commit>`), and keeps its own
licence.

| Directory                 | Upstream                                                                                         | Commit                                     | Tag     | Licence                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------ | ------- | ----------------------------------------- |
| `forge-std`               | [github.com/foundry-rs/forge-std](https://github.com/foundry-rs/forge-std)                       | `f3dae6e6ee381f25eb6a246f7da9b85c91a68219` | v1.17.0 | MIT or Apache-2.0 (`LICENSE-MIT`, `LICENSE-APACHE`) |
| `openzeppelin-contracts`  | [github.com/OpenZeppelin/openzeppelin-contracts](https://github.com/OpenZeppelin/openzeppelin-contracts) | `c64a1edb67b6e3f4a15cca8909c9482ad33a02b0` | v5.4.0  | MIT (`LICENSE`)                           |

`../foundry.lock` records the same two commits.

Not vendored: OpenZeppelin's own submodules (`lib/erc4626-tests`, `lib/forge-std`,
`lib/halmos-cheatcodes`), which only its own test suite uses. sub3 reaches
OpenZeppelin through `@openzeppelin/contracts/` (`../foundry.toml`), which maps to
`openzeppelin-contracts/contracts/` alone.

## Check

```sh
git clone https://github.com/OpenZeppelin/openzeppelin-contracts /tmp/oz
mkdir /tmp/oz-tree
git -C /tmp/oz archive c64a1edb67b6e3f4a15cca8909c9482ad33a02b0 | tar -x -C /tmp/oz-tree
diff -r /tmp/oz-tree services/sub3/contracts/lib/openzeppelin-contracts   # no output
```

The same with `forge-std` at `f3dae6e`.

## Update

Replace the directory with `git archive <new commit>` of the upstream tree, update
this table and `../foundry.lock`, then run `forge build` and `forge test` in
`services/sub3/contracts`.
