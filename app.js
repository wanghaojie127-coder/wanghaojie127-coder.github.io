const notice = document.createElement('dialog');
notice.setAttribute('aria-labelledby', 'notice-text');
notice.innerHTML = '<p id="notice-text"></p><form method="dialog"><button class="btn">关闭</button></form>';
document.body.append(notice);
for (const button of document.querySelectorAll('[data-notice]')) {
  button.onclick = () => {
    notice.querySelector('p').textContent = button.dataset.notice;
    notice.showModal();
  };
}

const links = [...document.querySelectorAll('.links a')];
function updateNav() {
  const atEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const current = atEnd ? links.at(-1) : links.filter(link =>
    document.querySelector(link.hash).getBoundingClientRect().top <= 110).at(-1);
  links.forEach(link => {
    if (link === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
if (links.length) {
  updateNav();
  addEventListener('scroll', updateNav, {passive: true});
  addEventListener('resize', updateNav);
}

// An illustrative replay. The activity can supply its own samples to the same renderer.
JerryMonitor.render(document.querySelector('#hero-chart'), {
  expected: [15, 22, 32, 44, 50, 60, 80, 88],
  actual: [15, 23, 34, 54, 92, 128],
  expectedMinutes: [0, 6, 12, 18, 24, 30, 36, 40],
  actualMinutes: [0, 6, 12, 18, 23, 26],
  stopped: true,
  animate: true
});
