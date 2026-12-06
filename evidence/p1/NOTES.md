# 给 Grok 的 P1 交接

在 `/demo/journey/` 的运营抽屉加载 `/shared/monitor/chart.css` 和 `/shared/monitor/chart.js`，容器挂载后调用 `JerryMonitor.render(container, options)`。使用示例、参数、更新和恢复方式见[共享组件说明](../../shared/monitor/README.md)。首页使用同一渲染器；每次实时更新传最新的两组分钟、累计量和熔断状态。

| 公共文件 | 本次改动 |
| --- | --- |
| `index.html`、`style.css` | 新首屏、两行经历、对账卡、移动端与减少动态效果样式。 |
| `app.js` | 首屏一次性回放，向组件传入示例采样。 |
| `shared/monitor/chart.js`、`chart.css`、`README.md` | 渲染器、独立样式、公开接口。 |
| `work/{hub,journey,wish}/index.html` | 对应 Demo 的懒加载 iframe 与全屏试玩入口。 |
| `data/posts.json`、`build.py` | 文章字段使用 href，构建时校验并渲染。 |
| `README.md`、`evidence/p1/` | 本地预览、截图、自查和交接说明。 |

Grok 的两个 Demo 目录与基线 0726a7f 一致。现有试玩入口会打开旧版 Demo，旧活动名命中位置见[验收清单](checklist.md)。
