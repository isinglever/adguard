# 小红书增强与净化（Surge Module）

整合小红书去广告、无水印保存、画质增强与基于 2026-12-25（小红书 iOS 9.60.1）抓包补充的底栏市集实验及埋点/弹窗拦截。

## 功能概览

- **去广告与弹窗**
  - 拦截广告域名（`ads-*-*.xhscdn.com`、`t-ads.xiaohongshu.com`）及高频遥测域名（`t2.xiaohongshu.com`、`apm-native.xiaohongshu.com`），屏蔽 `xiaohongshu.com` / `rnote.com` 的 QUIC 流量确保 HTTP/2 MITM 生效。
  - Map Local 直接拦截惊喜弹窗、新版开屏异步优化（`splash_async_optimization`）、广告归因（`ads_engage`、`ads/apple/record`）、增长触达（`nuc_reach_decide`、`inapp-push`）及信息流引导横幅。
  - 过滤开屏广告、首页赞助/带货/商品/直播卡片、搜索页 Banner/热搜/默认词/广告结果、关注页及主页「可能感兴趣的人」、详情页小部件与投票贴纸。
- **底栏市集控制与防强跳**
  - 始终关闭 `flag_exp` 中的 `hot_launch_diversion_market*` 及 `switch_config` 中的 `ios_market_hot_launch_diversion`，阻止热启动强跳市集 Tab。
  - 开启「关闭底栏市集」参数时，将 `flag_exp` 中的 `show_mall_tab_bar_exp`、`ios_mall_2tab_first_request_prefetch`、`ios_mall_home_tab_idle_preload_exp` 等置为关闭。
- **去水印、解锁保存与画质增强**
  - 解除图文、视频、实况照片（LivePhoto）及评论区图片/LivePhoto/视频/表情包的保存限制并替换为无水印流。
  - 解除笔记正文长按复制限制。
  - 支持 `2k`（默认 2160px）、`original`（原图 PNG）或 `off` 画质档位。

## 使用说明

1. 在 Surge 中删除或停用原有的第三方小红书模块，导入 `module/xiaohongshu.module`。
2. 确保开启 **Rewrite**、**Scripting** 和 **MITM**。
3. **彻底杀掉小红书后台并清理 App 缓存**后重新冷启动即可生效；可在 Surge 模块参数页随时调整开关。

本地验证：`node js/xiaohongshu.test.js`。
