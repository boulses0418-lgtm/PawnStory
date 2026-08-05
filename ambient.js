(() => {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const shop = document.querySelector('#shop');
  let timer;
  const schedule = () => {
    const delay = 180000 + Math.random() * 120000;
    timer = window.setTimeout(() => {
      if (shop.classList.contains('active')) {
        shop.classList.add('ambient-lightning');
        window.setTimeout(() => shop.classList.remove('ambient-lightning'), 340);
      }
      schedule();
    }, delay);
  };
  schedule();
  window.addEventListener('pagehide', () => window.clearTimeout(timer), { once: true });
})();
