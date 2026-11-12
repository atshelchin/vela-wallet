# Circle Developer Grant 申请材料

申请入口：https://www.circle.com/grant（提交在 Questbook 门户 circle.questbook.app）。资助 1 万–10 万 USDC，
大多数 1 万–2 万，按里程碑发放；2.5 万以上需要明显的使用量。（信息截至 2026-11-12，提交前再核对一次官网。）

## 文件

| 文件 | 给谁看 | 用途 |
|---|---|---|
| [application.md](application.md) | Circle 评审（英文） | 申请正文，对应门户里的各栏：项目、问题、方案、为什么 Arc、Circle 集成、已完成内容、数据、路线图、里程碑、生态价值、团队 |
| [milestones.md](milestones.md) | Circle 评审（英文） | 里程碑详细说明：范围、验收标准、周期、预算 |
| [architecture.md](architecture.md) | Circle 评审（英文） | 现在的架构和加入 Gateway/CCTP、Wallets、Nanopayments 后的架构 |
| [security.md](security.md) | Circle 评审（英文） | 安全设计、测试、不变量、覆盖率、Slither 结果逐条说明、威胁模型 |
| [demo-video-script.md](demo-video-script.md) | 你录视频用 | 3 分钟演示脚本：中文操作说明 + 英文旁白 |
| [review-qa.md](review-qa.md) | 你准备评审会用 | 可能被问到的问题和英文参考回答 |
| [legal/terms-draft.md](legal/terms-draft.md)、[legal/privacy-draft.md](legal/privacy-draft.md) | 律师 | 服务条款、隐私政策初稿，**需要法律确认后才能上线** |

所有 `[TODO: …]` 都是需要你填或决定的地方：`grep -rn "TODO" docs/grant`。

## 已核实的事实（写进材料前查过官方文档）

- Gateway 支持 Arc 主网（域 26）。
- CCTP V2 支持 Arc（域 26，标准转账 + Forwarding Service；Arc 作为源链没有 Fast Transfer，转入 Arc 不受影响）。
- Circle Wallets 三种钱包（开发者控制、用户控制、Modular/passkey）都支持 Arc 主网。
- Nanopayments 基于 Gateway + x402；Arc 主网是否已上线，官方说法不一致，材料里写成"视可用性而定"。
- 合约：Foundry 测试 56 个，4 个不变量，`Sub3Checkout.sol` 行覆盖率 100%；Slither 8 条（3 条 Medium 均为有意设计/误报，见 security.md）。
- Gas：续费约 30.8 万，新用户首次付款约 51.7 万；按 Arc 主网 25 gwei 约 $0.008–0.013。

## 你需要准备的

- [ ] **团队**：每个人的姓名或化名、角色、背景、做过的上线项目链接（如 Vela Wallet、biubiu.tools）、GitHub / X
- [ ] **主体**：个人还是公司、所在地、联系邮箱；终审时的 KYC/KYB；收款的 Arc 地址
- [ ] **金额**：每个里程碑的金额（建议总额约 2 万：M1 ~7k、M2 ~5k、M3 ~4k、M4 ~4k）和验收数字
- [ ] **真实使用量**：3–5 个真实商户在主网收款（先接你自己的产品），提交当天刷新 application.md 第 7 节
- [ ] **录演示视频**：按 demo-video-script.md，上传后把链接填进 application.md
- [ ] **合规立场**：review-qa.md 里 compliance 一题
- [ ] **法律文件**：找律师确认条款和隐私政策
- [ ] **提交并参加评审会**

## 我接下来可以做的（需要你点头）

- 公开数据页 `sub3.dev/stats`：用链上数据展示商户数、付款笔数和金额，评审可以自己核对。
- M1 跨链付款：先在 sandbox 做出原型，用来录"跨链付款"那段视频，也让申请里的 M1 有实物支撑。
- 服务条款和隐私页面上线到 sub3.dev（等律师确认后）。

## 建议顺序

1. 第 1–2 周：接入你自己的 2–3 个产品到主网；我做数据页和 M1 原型。
2. 第 2–3 周：录视频；填完所有 TODO；律师看条款。
3. 第 3–4 周：提交。
