# sub3 正确性与开发者接入审查

日期：2026-11-11。范围：当前工作区合约、Rust API、托管页面、agent 文档和实际业务示例。

原先影响接入的六类问题已有对应实现和回归覆盖。开发者现在可以从
[examples/README.md](examples/README.md) 选择五种模式；订阅升级、额度和购买积分有一条明确的接入路径。
新能力尚未部署到公共网络，不能把工作区通过当成线上已支持。

## 本次补齐

| 原问题 | 当前行为 | 验证入口 |
|---|---|---|
| 多计划同时有效，后端难以判断升级 | 新产品显式启用会员模式；唯一当前计划，upgrade 全价原子替换，旧计划不复活 | Memberships.t.sol、demos.mjs |
| 计划 period 可编辑，额度周期难以确定 | 已购 period/tier 快照；确认后的 membership API 提供稳定 cycleId；续费不提前重发额度 | 合约、HTTP/SQLite 测试、demos.mjs |
| 换主合约后旧积分凭证无法补单 | 白名单 contract 参数、legacyCreditContracts、完整分页凭证和持久游标 | integration-audit.mjs、业务 HTTP 测试 |
| RPC 错误误报产品不存在 | 无法确认时 502；确认不存在才 404 | integration-audit.mjs |
| 积分包停售挡住已付款恢复 | 禁止新购买，仍可连接原钱包 Check payment | integration-audit.mjs |
| 永久方案 Invalid Date | 使用 lifetime 标记显示 Active forever | integration-audit.mjs |

普通旧产品继续保持独立计划行为；对应测试中的“两个计划同时有效”和 period 编辑是兼容性验证。
需要唯一套餐和周期的业务必须使用新会员产品，示例会检查能力并拒绝把旧模式当作会员模式。

## 接入方式

只保留三个业务动作：**验证身份、同步可信状态、授权使用或原子预留余额**。

- login：只有钱包身份；subscription：查询会员与档位；lifetime：查询永久权益。这三种不打开积分数据库。
- credits：积分包付款、确认后幂等入账、补单、原子扣减、已知失败返还。
- hybrid：会员周期额度优先，随后使用购买积分。续费延长已付期限；升级替换周期额度并保留购买积分。

核心文件为 config.mjs（业务规则）、sub3.mjs（可信验证）、ledger.mjs（事务）、server.mjs（路由），
浏览器复用一个 popup/redirect helper。React/Vue/Svelte 与 Node 服务端的适配位置写在 frameworks.md。
Python/Go/Workers 提供协议适配说明，当前可运行的完整账本参考是 Node + SQLite，并未宣称所有语言都有原生 demo。
公开 /examples.txt 与白名单源码路由让 agent 能按需读取；不暴露 .env 或数据库。

## 业务规则和并发边界

同账号立即升级须支付一个新周期的全价，作废所有旧剩余预付时间和本期额度；不折算、不退款，
购买积分保留。收银台显式展示并确认。仅受益人可以替换自己的订阅；其他人送礼不能销毁其权益。
降级、同档月年切换须等已付期限结束后再买；永久方案与会员替换分开。

链上 upgrade 校验当前 revision 及目标 price/period/tier，续费、升级或改价竞争使旧报价失败。
业务端按 cycleId 初始化一次，拒绝更旧的区块/代次，重复续费不重置当前余额。
预留前再次检查同步的会员代次/周期是否仍匹配，防止等待凭证时另一请求切换套餐而误扣新周期。
失败返还回原预留，旧周期额度不会转入新周期。购买积分及其履约标记在同一事务写入。

回调只作为同步提示；身份、套餐和积分数量均由后端验证。未验证的订单提示按用户隔离，不能抢占
他人的真实订单。分页游标与待确认订单持久化；遗漏、重复、并发回调和进程重启不会再次发放。
整数余额使用十进制字符串和 BigInt，覆盖 uint96 × 120。生产与沙盒分别验证网络、合约、issuer/audience
并隔离数据库。网络故障返回不可验证，不注销用户，也不当作免费或有效付款。

## 验证

- Solidity：65 项单元/fuzz/不变量/gas 测试通过，含 9 项会员规则测试。
- Rust：18 项测试通过，Worker release 构建通过。
- 前端：21 项测试通过；Svelte 检查 0 错误（原有生成类型文件缺失警告）。
- Node 业务示例：13 项真实数据库/HTTP 测试通过，含 8 个独立连接竞争入账与消费、事务中断回滚、
  确认重试、数据库重启、跨环境隔离、JWT 鉴权和跨周期返还。
- 本地浏览器：实际托管登录签名 → JWT → 业务后端 → 合约付款 → SQLite 最终余额；覆盖额度耗尽、充值、
  续费、下一周期、升级、功能权限、幂等、失败返还、到期后降级和旧权益迁移阻断。
- 旧流程回归：独立订阅、旧合约续费、旧积分凭证、RPC 故障、停售恢复、永久显示通过。
- 环境与鉴权回归：Arc-only 配置、EOA/智能账户、跨链登录限制和不同 JWT issuer/key。

命令与依赖见 examples/node/README.md；专项脚本为 website/tests/e2e/demos.mjs、
SUB3_AUDIT=1 node website/tests/e2e/credits.mjs、server/tests/environments.e2e.mjs。

## 明确的实现范围

这轮使用 Anvil、Mock USDC 和模拟钱包，没有部署或发送真实 Arc 交易。Arc 上原生 USDC gas 与付款共享
余额的极限边界仍需真实沙盒验证；本地 Mock 的 gas 与稳定币余额独立，不能证明该边界。
新主合约需要部署后再开启 memberships/creditPacks；旧订阅迁移未实现自动转换。已有同产品旧付费时间或
永久权益时，会员 API 返回 409，要求显式迁移；不会静默覆盖。

示例按账单周期发额度，购买积分不过期。年付按月发额度、积分过期、预约降级、自动扣款、退款属于另外的
业务策略。外部 AI/provider 超时或进程崩溃时，结果可能未知：预留保持 pending，必须按同一操作 ID 对账，
不能自动返还。SQLite 需要持久磁盘；边缘环境或其他数据库必须保留事务和唯一键语义。


## 创建体验补充

创建页按产品信息、套餐卡片和实时预览组织，价格、类型、周期、升级等级与每包积分有可见标签。
稳定套餐 key 放在开发者设置中，可显式调整；失败保留草稿并标出失败的钱包方法。
本地 UI 提供明确选择的测试账户，避免手机自动添加 HTTP loopback RPC 导致 Invalid params。
开发期的本地账户 RPC 代理限定同源 JSON POST，生产构建不安装该代理。

examples/node/create-product.mjs 支持 JSON → 校验 → 合约模拟 → 输出交易；显式 --send 才广播。
已验证无密钥本地创建、模拟不改变 nonce、重复创建不广播、JSON 与网页 productId 一致。
真实 Arc 签名需要开发者保护的 RPC/密钥或授权钱包，未替用户执行公共链创建。
隔离的浏览器测试使用独立 Kit outDir 与真实临时路径，避免覆盖运行中开发服务的 CSP。
