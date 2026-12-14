# 演示视频脚本（给 Circle 评审看）

> 申请要求"至少一个可以用视频演示的 Circle 集成"。这是 **3 分钟版**，演示当前已上线的功能（Arc 主网 + USDC）。
> M1 做完后再录一版加上跨链付款。旁白用英文（评审看），操作说明用中文（给你录制时看）。
>
> 录制建议：1080p，浏览器缩放 110%，关掉无关标签和通知；手机钱包画面用投屏或单独录后剪进来。
> 提前准备：主网钱包里放 1–2 USDC；demo 页面先退出登录；sub3.dev/dashboard 先连好你的商户钱包。

---

## 0:00 – 0:20 开场

**画面**：https://sub3.dev 首页，停在标题和流程图。

**旁白**：
> sub3 lets any web app add wallet sign-in and USDC subscriptions, settled on Arc. It's live on Arc Mainnet today.
> I'll show the whole loop: a merchant sets up a product, a user signs in and pays, and the app checks access —
> all in a few minutes.

## 0:20 – 0:50 商户：创建产品

**画面**：https://sub3.dev/dashboard（已连接钱包）→ 你的商户 → 产品 `sub3/test-item` 的商品列表（Pro / Max / LifeTime / Credit-100）。指一下每个商品的价格和"复制结账链接"。

**旁白**：
> A merchant registers a handle once, then creates a product with monthly tiers, a lifetime item and credit packs.
> Everything lives in one contract on Arc; the payout address is the merchant's own wallet.

## 0:50 – 1:30 用户：登录

**画面**：https://demo.sub3.dev（主网，顶部 Mainnet 高亮）→ 点 "Sign in with sub3" → 跳到 sub3.dev/login，显示 demo 的 logo 和域名 → 选浏览器钱包（或手机扫码）→ 签名 → 回到 demo，显示地址。

**旁白**：
> The app sends the user to sub3's hosted sign-in. The user signs one message — no transaction, no cost — and comes
> back with a session token the app verifies against sub3's public keys. No API keys, no webhooks.

## 1:30 – 2:20 用户：付款

**画面**：在 demo 上点 Pro 的 "Subscribe · 1 month"（$0.10）→ sub3.dev/checkout：放慢镜头依次指"To @sub3 + 地址"、"sub3 fee"、"USDC on Arc" → 钱包确认 → 成功页显示交易 → 点交易链接打开 explorer.arc.io，指出一笔交易里 USDC 分别到了商户和 treasury。

**旁白**：
> Checkout shows exactly who gets paid and what sub3 keeps. One transaction on Arc pays the merchant directly and
> sends the fee to sub3's treasury — sub3 never holds funds. Gas is paid in USDC too, about a cent.

## 2:20 – 2:45 应用：检查权限

**画面**：回到 demo，Plan 显示 "Pro"；展开 "Developer view"，指 `GET /v1/access` 返回的 JSON（tier、level、end）。可以再点一次 "Run" 展示扣额度。

**旁白**：
> The app asks one question — GET /v1/access — and gets the user's tier, level and renewal date straight from the
> chain. That's the entire integration.

## 2:45 – 3:00 收尾：给 agent 的一句话 + 路线图

**画面**：sub3.dev 首页的那句提示词 → 一闪而过 llms.txt → 回到首页。

**旁白**：
> Developers can hand this to their coding agent in one sentence; the guide takes it from the sandbox to production.
> Next, with Circle Gateway and CCTP, users will pay with USDC from any chain, and with Circle Wallets, with just a
> passkey — all settling on Arc.

---

## M1 完成后的追加片段（约 40 秒，插在"付款"之后）

**画面**：结账页 "Pay with" 选 "USDC on Base" → 显示从 Base 转到 Arc 的进度 → 完成付款 → explorer 上展示 Base 一侧和 Arc 一侧两笔交易。

**旁白**：
> The same checkout accepts USDC from Base. Circle Gateway brings it to Arc and the merchant is paid there — the user
> never bridges by hand, and the app's integration doesn't change.
