# 实时对账曲线

首页对账卡使用同一个 SVG 渲染器。Grok 可在未来之旅的运营抽屉内放一个容器，加载以下两个静态文件。组件不需要框架、构建依赖或网络 API。

```html
<link rel="stylesheet" href="/shared/monitor/chart.css">
<div id="journey-chart"></div>
<script src="/shared/monitor/chart.js"></script>
<script>
  const chart = document.querySelector('#journey-chart');
  JerryMonitor.render(chart, {
    expectedMinutes: [0, 10, 20],
    expected: [0, 100, 200],
    actualMinutes: [0, 10, 20],
    actual: [0, 105, 480],
    stopped: true
  });
</script>
```

| 参数 | 含义 |
| --- | --- |
| `container` | 调用方提供的 DOM 容器。每次调用替换容器里的曲线。多个容器可独立更新。 |
| `expectedMinutes`、`expected` | 预期曲线的模拟分钟和累计发放量。 |
| `actualMinutes`、`actual` | 实际曲线的模拟分钟和累计发放量，可早于预期曲线结束。 |
| `stopped` | 可选，默认 false。传 true 时在最后一个实际样本处标记熔断。 |
| `animate` | 可选，默认 false。首页首次渲染传 true，按高保真稿绘制 2.4 秒。减少动态效果模式直接显示终态。 |

每条曲线至少一个点，分钟和值数组等长，均为非负有限数，分钟严格递增。预期与实际共用坐标轴。收到新采样时，用完整历史数据再次调用 `render`，实时更新时使用默认的静态绘制。无效输入抛出异常并保留当前图形。

采样时钟、阈值判定、暂停发奖和恢复由调用方维护。首页使用独立的示例数据及告警文案，第 26 分钟实际发放量为同期预期的 2.4 倍。
