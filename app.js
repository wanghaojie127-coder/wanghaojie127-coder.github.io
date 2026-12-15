const menu = document.querySelector('.menu-btn');
const nav = document.querySelector('#navlinks');
const links = [...nav.querySelectorAll('a')];

function showMenu(open) {
  nav.classList.toggle('show', open);
  menu.setAttribute('aria-expanded', String(open));
}
menu.addEventListener('click', () => showMenu(!nav.classList.contains('show')));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) showMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('show')) {
    showMenu(false);
    menu.focus();
  }
});
function updateNav() {
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const current = atEnd ? links.at(-1) : links.filter(link =>
    document.querySelector(link.hash).getBoundingClientRect().top <= 110).at(-1);
  links.forEach(link => {
    if (link === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
updateNav();
addEventListener('scroll', updateNav, {passive:true});
addEventListener('resize', updateNav);

// Let the page scroll normally. Only the three highlight panels snap horizontally.
const strip = document.querySelector('.highlights');
const cards = [...strip.children];
const dots = [...document.querySelectorAll('.pager button')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let selected = 1;
function centerCard(index, animate) {
  const offset = cards[index].getBoundingClientRect().left - strip.getBoundingClientRect().left;
  strip.scrollTo({left:strip.scrollLeft + offset + (cards[index].offsetWidth - strip.clientWidth) / 2,
    behavior:animate && !reduced.matches ? 'smooth' : 'instant'});
}
dots.forEach((dot, index) => dot.addEventListener('click', () => centerCard(index, true)));
strip.addEventListener('scroll', () => {
  if (strip.scrollWidth <= strip.clientWidth) return;
  const mid = strip.getBoundingClientRect().left + strip.clientWidth / 2;
  const distances = cards.map(card => Math.abs(card.getBoundingClientRect().left + card.offsetWidth / 2 - mid));
  selected = distances.indexOf(Math.min(...distances));
  dots.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === selected)));
}, {passive:true});
new ResizeObserver(() => centerCard(selected, false)).observe(strip);
centerCard(selected, false);

// Clusters of discrete pixels share a horizontal sweep phase.
const pixels = document.querySelector('.pixels');
function drawPulse() {
  const width = pixels.clientWidth;
  const u = pixels.offsetHeight / 154;
  if (!width || !u) return;
  const limit = Math.ceil(width / (19.2 * u));
  const step = 9.6;
  const peaks = width < 650 ? [-Math.round(limit * .66), Math.round(limit * .66)] :
    [-.61,-.30,.30,.61].map(position => Math.round(limit * position));
  const points = new Map();
  for (const peak of peaks) {
    [0,-1,0,0,1,-6,5,0,0,-1,-2,-1,0].forEach((y, j) => points.set(peak + j - 5, y));
  }
  const frag = document.createDocumentFragment();
  for (let x = -limit; x <= limit; x++) {
    if (Math.abs(x) > .84 * limit && x % 2) continue;
    const y = points.get(x) || 0;
    const previous = points.get(x - 1) || 0;
    const start = y === previous ? y : previous + Math.sign(y - previous);
    for (let k = Math.min(start,y); k <= Math.max(start,y); k++) {
      const pixel = document.createElement('i');
      if (k) pixel.className = 'spike';
      pixel.style.cssText = '--x:' + (x*step-3.1) + ';--y:' + (k*step+5.9) + ';--t:' + ((x+limit)/(2*limit));
      frag.append(pixel);
    }
  }
  pixels.replaceChildren(frag);
}
new ResizeObserver(drawPulse).observe(pixels);
const wave = document.querySelector('.meter');
for (let i = -22; i <= 22; i++) {
  const bar = document.createElement('i');
  bar.style.height = (14 + 85 * Math.exp(-(i*i)/48) * (.42 + .58 * Math.cos(i*1.02)**2)) + '%';
  wave.append(bar);
}

function enter() {
  if (reduced.matches || !Element.prototype.animate) return;
  const group = [];
  function rise(selector, delay, stagger = 0, shift = '16px') {
    document.querySelectorAll(selector).forEach((node, i) => {
      group.push(node.animate([{opacity:0, transform:'translateY('+shift+')'}, {opacity:1, transform:'translateY(0)'}],
        {duration:580, delay:delay+i*stagger, easing:'cubic-bezier(.18,.72,.18,1)', fill:'backwards'}));
    });
  }
  rise('.logo',0);
  rise('.links a, .nav-end',80,55);
  rise('.hero h1 b',120,90,'105%');
  rise('.lead',300);
  rise('.glass',360);
  rise('.glass a',410);
  rise('.report, .revenue',420,80);
  rise('.ticks,.guide',670);
  document.querySelectorAll('.series').forEach((line,i) => {
    group.push(line.animate([{strokeDashoffset:1,strokeDasharray:'1'}, {strokeDashoffset:0,strokeDasharray:'1'}],
      {duration:760,delay:700+i*75,fill:'backwards',easing:'ease-out'}));
  });
  group.push(document.querySelector('.endpoints').animate([{opacity:0},{opacity:1}],{duration:200,delay:1480,fill:'backwards'}));
  group.push(wave.animate([{clipPath:'inset(0 50%)'},{clipPath:'inset(0 0)'}],{duration:750,delay:700,fill:'backwards'}));
  const start = document.timeline.currentTime;
  if (start !== null) group.forEach(animation => animation.startTime = start);
  reduced.addEventListener('change', () => group.forEach(a => a.cancel()), {once:true});
}
enter();
