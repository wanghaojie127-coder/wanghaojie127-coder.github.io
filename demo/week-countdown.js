/**
 * Shared 7-day activity countdown for 神像祈愿 and 未来之旅.
 * Remaining time is PERIOD - (now % PERIOD), so it reaches zero and restarts at 7 days.
 */
(function () {
  'use strict';

  var PERIOD = 7 * 24 * 60 * 60 * 1000;

  function pad(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function label(ms) {
    var total = Math.floor(ms / 1000);
    var days = Math.floor(total / 86400);
    var hours = Math.floor((total % 86400) / 3600);
    var mins = Math.floor((total % 3600) / 60);
    var secs = total % 60;
    return days + '天 ' + pad(hours) + ':' + pad(mins) + ':' + pad(secs);
  }

  function tick(el) {
    var left = PERIOD - (Date.now() % PERIOD);
    el.textContent = label(left);
    window.setTimeout(function () { tick(el); }, 1000 - (Date.now() % 1000));
  }

  function start() {
    var nodes = document.querySelectorAll('[data-countdown="week"]');
    for (var i = 0; i < nodes.length; i++) tick(nodes[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
