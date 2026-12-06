// Times in simulated minutes, values in cumulative rewards. No network or timers.
(() => {
  const svgNS = 'http://www.w3.org/2000/svg';
  function shape(name, attributes) {
    const element = document.createElementNS(svgNS, name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  }

  function samples(values, minutes) {
    if (!Array.isArray(values) || !values.length || !Array.isArray(minutes) ||
        minutes.length !== values.length) throw new TypeError('Supply one minute per sample');
    return values.map((value, index) => {
      const time = minutes[index];
      if (!Number.isFinite(value) || value < 0 || !Number.isFinite(time) || time < 0 ||
          (index && time <= minutes[index - 1])) throw new RangeError('Invalid monitor sample');
      return { time, value };
    });
  }

  function render(container, { expected, actual, expectedMinutes, actualMinutes, stopped = false, animate = false }) {
    const forecast = samples(expected, expectedMinutes);
    const observed = samples(actual, actualMinutes);
    const end = Math.max(1, forecast.at(-1).time, observed.at(-1).time);
    const maxValue = series => series.reduce((max, sample) => Math.max(max, sample.value), 1);
    const peak = Math.max(maxValue(forecast), maxValue(observed)) * 150 / 128;
    const coords = ({ time, value }) => [time / end * 400, 150 - value / peak * 150];
    const points = series => series.map(item => coords(item).join(',')).join(' ');
    const [lastX, lastY] = coords(observed.at(-1));
    const chart = document.createElement('div');
    chart.className = animate ? 'jerry-monitor play' : 'jerry-monitor';
    chart.innerHTML = '<div class="monitor-legend"><span><i></i>预期</span><span><i class="act"></i>实际</span><span class="t">模拟 · 现实 1 秒 = 10 分钟</span></div>';
    const svg = shape('svg', {viewBox: '0 0 400 150', preserveAspectRatio: 'none', role: 'img',
      'aria-label': '累计奖励预期与实际对比' + (stopped ? '，已在第 ' + observed.at(-1).time + ' 分钟熔断' : '')});
    const gradientId = 'monitor-area-' + (++sequence);
    const defs = shape('defs', {});
    const gradient = shape('linearGradient', {id: gradientId, x2: '0%', y2: '100%'});
    for (const [offset, opacity] of [[0, 0.18], [1, 0]]) {
      gradient.append(shape('stop', {offset, 'stop-color': '#E5483A', 'stop-opacity': opacity}));
    }
    defs.append(gradient);
    svg.append(defs);
    for (const y of [37, 75, 112]) svg.append(shape('line', {x1: 0, x2: 400, y1: y, y2: y, stroke: '#ECEBE4'}));
    svg.append(shape('polyline', {class: 'monitor-expected', points: points(forecast)}),
      shape('polygon', {class: 'monitor-area', points: points(observed) + ' ' + lastX + ',150 ' + coords(observed[0])[0] + ',150', fill: 'url(#' + gradientId + ')'}),
      shape('polyline', {class: 'monitor-actual', pathLength: 1, points: points(observed)}));
    if (stopped) svg.append(shape('line', {class: 'monitor-cut', x1: lastX, x2: lastX, y1: 0, y2: 150}),
      shape('circle', {class: 'monitor-point', cx: lastX, cy: lastY, r: 5}));
    chart.append(svg);
    container.replaceChildren(chart);
  }

  let sequence = 0;
  window.JerryMonitor = { render };
})();
