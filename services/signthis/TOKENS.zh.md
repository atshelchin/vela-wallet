# 签名页认识的网络和代币

签名页内置一张网络和代币表。它据此显示的内容是签名页自己推算出的事实（SPEC.zh.md §4）：代币金额以该代币自己的单位和符号显示，网络显示名称。这张表是签名页哈希字节的一部分，因此只会随签名页的新版本改变。

- **代币只凭链 ID 和合约地址识别，两者都取自被签名的内容**：执行该调用的 `SafeOp` 或 `SafeTx` 的 domain 中的链 ID，以及调用发往的地址。只有地址不说明任何东西；链 ID 没有被签名的调用（在哈希内部，或在其他类型化数据中）不显示代币。
- **被签名的整数始终可见。** 以代币单位表示的金额以大字显示；以最小单位表示的整数和合约地址以小字放在旁边。不认识的代币或网络照旧显示：最小单位的整数、地址、链 ID。
- **金额是精确的**：整数除以 10^decimals，用十进制运算，小数点为 `.`，不舍入、不加分隔符，所有语言中都一样。
- **网络的币**：链自己的币，随调用发送的数值和网络费都以它支付。Tempo 没有这种币：它的数值以 wei 显示。

范围：Vela Wallet（第一个使用者）默认显示的 20 个网络、这些网络上的稳定币和包装币，以及 Ethereum 上的常见代币。符号和小数位数是合约自己的 `symbol()` 和 `decimals()`。同一条链上两个合约的符号读起来相同时（₮ 视同 T），只收录发行方自己的那一个。每一项都在其链上读取过，并在一个独立来源（发行方的地址列表，或 CoinGecko、Uniswap 的代币列表）中、同一条链的同一地址上找到；`bun vectors/tokens/verify.ts` 会重新检查整张表，有任何不符即失败，`vectors/tokens/verified.json` 记录了检查了什么、何时检查。

本文档由 `src/core/known-data.ts` 生成（`bun dev/tokens-doc.ts`）。

## 1. 网络

| 网络 | 链 ID | 币 | 小数位数 |
| --- | --- | --- | --- |
| Ethereum | 1 | ETH | 18 |
| Optimism | 10 | ETH | 18 |
| BNB Chain | 56 | BNB | 18 |
| Gnosis | 100 | xDAI | 18 |
| Unichain | 130 | ETH | 18 |
| Polygon | 137 | POL | 18 |
| Monad | 143 | MON | 18 |
| X Layer | 196 | OKB | 18 |
| World Chain | 480 | ETH | 18 |
| Soneium | 1868 | ETH | 18 |
| Tempo | 4217 | 无 | — |
| Robinhood Chain | 4663 | ETH | 18 |
| Mantle | 5000 | MNT | 18 |
| Arc | 5042 | USDC | 18 |
| Kaia | 8217 | KAIA | 18 |
| Base | 8453 | ETH | 18 |
| Arbitrum | 42161 | ETH | 18 |
| Celo | 42220 | CELO | 18 |
| Avalanche | 43114 | AVAX | 18 |
| Ink | 57073 | ETH | 18 |

## 2. 代币

19 个网络上的 93 个代币，按链 ID、再按地址排列。

### Ethereum · 1

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| UNI | 18 | `0x1f9840a85d5af5bf1d1762f925bdaddc4201f984` |
| WBTC | 8 | `0x2260fac5e5542a773aa44fbcfedf7c193bc2c599` |
| LINK | 18 | `0x514910771af9ca656af840dff83e8264ecf986ca` |
| LDO | 18 | `0x5a98fcbea516cf06857215779fd812ca3bef1b32` |
| DAI | 18 | `0x6b175474e89094c44da98b954eedeac495271d0f` |
| PYUSD | 6 | `0x6c3ea9036406852006290770bedfcaba0e23a0e8` |
| wstETH | 18 | `0x7f39c581f595b53c5cb19bd0b3f8da6c935e2ca0` |
| AAVE | 18 | `0x7fc66500c84a76ad7e9c93437bfc5ac33e2ddae9` |
| USDC | 6 | `0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48` |
| rETH | 18 | `0xae78736cd615f374d3085123a210448e74fc6393` |
| stETH | 18 | `0xae7ab96520de3a18e5e111b5eaab095312d7fe84` |
| cbETH | 18 | `0xbe9895146f7af43049ca1c1ae358b0541ea49704` |
| COMP | 18 | `0xc00e94cb662c3520282e6f5717214004a7f26888` |
| WETH | 18 | `0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2` |
| CRV | 18 | `0xd533a949740bb3306d119cc777fa900ba034cd52` |
| USDT | 6 | `0xdac17f958d2ee523a2206206994597c13d831ec7` |

### Optimism · 10

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| USD₮0 | 6 | `0x01bff41798a0bcf287b996046ca68b395dbc1071` |
| USDC | 6 | `0x0b2c639c533813f4aa9d7837caf62653d097ff85` |
| WETH | 18 | `0x4200000000000000000000000000000000000006` |
| USDT | 6 | `0x94b008aa00579c1307b0ef2c499ad98a8ce58e58` |
| DAI | 18 | `0xda10009cbd5d07dd0cecc66161fc93d7c9000da1` |

### BNB Chain · 56

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| DAI | 18 | `0x1af3f329e8be154074d8769d1ffa4ee058b1dbc3` |
| USDT | 18 | `0x55d398326f99059ff775485246999027b3197955` |
| USDC | 18 | `0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d` |
| USD1 | 18 | `0x8d0d000ee44948fc98c9b98a4fa4921476f08b0d` |
| WBNB | 18 | `0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c` |
| BUSD | 18 | `0xe9e7cea3dedca5984780bafc599bd69add087d56` |

### Gnosis · 100

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| USDT | 6 | `0x4ecaba5870353805a9f068101a40e0f32ed605c6` |
| USDC | 6 | `0xddafbb505ad214d7b80b1f830fccc89b60fb7a83` |
| WXDAI | 18 | `0xe91d153e0b41518a2ce8dd3d7944fa863463a97d` |

### Unichain · 130

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| USDC | 6 | `0x078d782b760474a361dda0af3839290b0ef57ad6` |
| PYUSD | 6 | `0x0d2f98904d88909072ea6e61105cbbf78e6207c5` |
| DAI | 18 | `0x20cab320a855b39f724131c69424240519573f81` |
| WETH | 18 | `0x4200000000000000000000000000000000000006` |
| USDT | 6 | `0x588ce4f028d8e7b53b687865d6a67b3a54c75518` |
| USD₮0 | 6 | `0x9151434b16b9763660705744891fa906f660ecc5` |

### Polygon · 137

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| WPOL | 18 | `0x0d500b1d8e8ef31e21c99d1db9a6444d3adf1270` |
| USDC | 6 | `0x3c499c542cef5e3811e1192ce70d8cc03d5c3359` |
| DAI | 18 | `0x8f3cf7ad23cd3cadbd9735aff958023239c6a063` |
| PYUSD | 6 | `0x99af3eea856556646c98c8b9b2548fe815240750` |
| pUSD | 6 | `0xc011a7e12a19f7b1f670d46f03b03f3342e82dfb` |
| USDT0 | 6 | `0xc2132d05d31c914a87c6611c10748aeb04b58e8f` |

### Monad · 143

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| WMON | 18 | `0x3bd359c1119da7da1d913d1c4d2b7c461115433a` |
| USDC | 6 | `0x754704bc059f8c67012fed69bc8a327a5aafb603` |
| USDT0 | 6 | `0xe7cd86e13ac4309349f30b3435a9d337750fc82d` |

### X Layer · 196

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| USDT | 6 | `0x1e4a5963abfd975d8c9021ce480b42188849d41d` |
| USD₮0 | 6 | `0x779ded0c9e1022225f8e0630b35a9b54be713736` |
| USDC | 6 | `0xb6ceceab302e2e4948951ee7843fc24e92933061` |
| WOKB | 18 | `0xe538905cf8410324e03a5a23c1c177a474d59b2b` |

### World Chain · 480

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| WETH | 18 | `0x4200000000000000000000000000000000000006` |
| USDC | 6 | `0x79a02482a880bce3f13e09da970dc34db4cd24d1` |

### Soneium · 1868

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| USD₮0 | 6 | `0x102d758f688a4c1c5a80b116bd945d4455460282` |
| USDT | 6 | `0x3a337a6ada9d885b6ad95ec48f9b75f197b5ae35` |
| WETH | 18 | `0x4200000000000000000000000000000000000006` |
| USDC.e | 6 | `0xba9986d2381edf1da03b0b9c1f8b00dc4aacc369` |

### Tempo · 4217

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| pathUSD | 6 | `0x20c0000000000000000000000000000000000000` |
| USDT0 | 6 | `0x20c00000000000000000000014f22ca97301eb73` |
| USDC.e | 6 | `0x20c000000000000000000000b9537d11c60e8b50` |

### Mantle · 5000

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| USDC | 6 | `0x09bc4e0d864854c6afb6eb9a9cdf58ac190d0df9` |
| USDT | 6 | `0x201eba5cc46d216ce6dc03f6a759e8e766e956ae` |
| USDT0 | 6 | `0x779ded0c9e1022225f8e0630b35a9b54be713736` |
| WMNT | 18 | `0x78c1b0c915c4faa5fffa6cabf0219da63d7f4cb8` |

### Arc · 5042

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| USDC | 6 | `0x3600000000000000000000000000000000000000` |

### Kaia · 8217

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| WKLAY | 18 | `0x19aac5f612f524b754ca7e7c41cbfa2e981a4432` |
| oUSDC | 6 | `0x754288077d0ff82af7a5317c7cb8c444d421d103` |
| USD₮ | 6 | `0xd077a400968890eacc75cdc901f0356c943e4fdb` |
| USDC.e | 6 | `0xe2053bcf56d2030d2470fb454574237cf9ee3d4b` |

### Base · 8453

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| WETH | 18 | `0x4200000000000000000000000000000000000006` |
| DAI | 18 | `0x50c5725949a6f0c72e6c4a641f24049a917db0cb` |
| EURC | 6 | `0x60a3e35cc302bfa44cb288bc5a4f316fdb1adb42` |
| USDC | 6 | `0x833589fcd6edb6e08f4c7c32d4f71b54bda02913` |
| USDbC | 6 | `0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca` |
| USDT | 6 | `0xfde4c96c8593536e31f229ea8f37b2ada2699bb2` |

### Arbitrum · 42161

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| PYUSD | 6 | `0x46850ad61c2b7d64d08c9c754f45254596696984` |
| WETH | 18 | `0x82af49447d8a07e3bd95bd0d56f35241523fbab1` |
| USDC | 6 | `0xaf88d065e77c8cc2239327c5edb3a432268e5831` |
| DAI | 18 | `0xda10009cbd5d07dd0cecc66161fc93d7c9000da1` |
| USD₮0 | 6 | `0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9` |

### Celo · 42220

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| CELO | 18 | `0x471ece3750da237f93b8e339c536989b8978a438` |
| USD₮ | 6 | `0x48065fbbe25f71c9282ddf5e1cd6d6a887483d5e` |
| USDm | 18 | `0x765de816845861e75a25fca122bb6898b8b1282a` |
| USDC | 6 | `0xceba9300f2b948710d2653dd7b07f33a8b32118c` |
| axlUSDC | 6 | `0xeb466342c4d449bc9f53a865d5cb90586f405215` |

### Avalanche · 43114

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| USDt | 6 | `0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7` |
| USDC.e | 6 | `0xa7d7079b0fead91f3e65f86e8915cb59c1a4c664` |
| WAVAX | 18 | `0xb31f66aa3c1e785363f0875a1b74e27b85fd66c7` |
| USDC | 6 | `0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e` |
| USDT.e | 6 | `0xc7198437980c041c805a1edcba50c1ce5db95118` |
| DAI.e | 18 | `0xd586e7f844cea2f87f50152665bcbc2c279d8d70` |
| axlUSDC | 6 | `0xfab550568c688d5d8a52c7d794cb93edc26ec0ec` |

### Ink · 57073

| 符号 | 小数位数 | 合约 |
| --- | --- | --- |
| USD₮0 | 6 | `0x0200c29006150606b650577bbe7b6248f58470c1` |
| USDC | 6 | `0x2d270e6886d130d724215a266106e6832161eaed` |
| WETH | 18 | `0x4200000000000000000000000000000000000006` |

Robinhood Chain (4663) 上没有收录代币。
