// Последний экран: угловой выезд из нижнего левого края, обратимый при скролле.
(() => {
  const flow = document.querySelector('.footer-flow');
  const faq = flow?.querySelector('.faq-screen');
  const stage = flow?.querySelector('.closing-stage');
  const pin = stage?.querySelector('.closing-pin');
  const panel = pin?.querySelector('.closing-panel');
  if (!flow || !faq || !stage || !pin || !panel) return;

  const media = matchMedia('(min-width: 851px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)');
  const clamp = n => Math.max(0, Math.min(1, n));
  const ease = n => { const t = clamp(n); return t*t*(3-2*t); };
  let queued = false;
  function render() {
    queued = false;
    const enabled = media.matches;
    flow.classList.toggle('is-closing-motion', enabled);
    if (!enabled) {
      flow.classList.remove('is-closing-hidden', 'is-closing-moving');
      faq.inert = panel.inert = false;
      flow.style.removeProperty('--closing-underlay-opacity');
      return;
    }
    const height = faq.offsetHeight + 'px';
    if (flow.style.getPropertyValue('--faq-measured-height') !== height)
      flow.style.setProperty('--faq-measured-height', height);

    const travel = Math.max(1, stage.offsetHeight - pin.offsetHeight);
    const progress = clamp(-stage.getBoundingClientRect().top / travel);
    const left = 1 - ease(progress);
    const w = pin.clientWidth, h = pin.clientHeight;
    flow.style.setProperty('--closing-x', (-w * .055 * left).toFixed(2) + 'px');
    flow.style.setProperty('--closing-y', ((h + w*.055 + 24)*left).toFixed(2) + 'px');
    flow.style.setProperty('--closing-angle', (5.5*Math.pow(left,.8)).toFixed(3) + 'deg');
    flow.style.setProperty('--closing-scale', (1-.075*left).toFixed(5));
    // Оставляем видимым настоящий FAQ за панелью до последних кадров.
    // На остановке голубые поля чистые, как в макете, без торчащего текста.
    flow.style.setProperty('--closing-underlay-opacity', (1-ease((progress-.78)/.22)).toFixed(4));
    const hidden = progress <= .001;
    flow.classList.toggle('is-closing-hidden', hidden);
    flow.classList.toggle('is-closing-moving', !hidden && progress < .999);
    panel.inert = hidden;
    faq.inert = progress >= .98;
  }
  function schedule() {
    if (!queued) { queued = true; requestAnimationFrame(render); }
  }
  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('resize', schedule, {passive: true});
  media.addEventListener?.('change', schedule);
  const resizeObserver = new ResizeObserver(schedule);
  resizeObserver.observe(faq);
  render();
  function revealSignup(initial = false) {
    if (location.hash !== '#signup') return;
    requestAnimationFrame(() => {
      const anchor = document.getElementById('signup');
      if (!anchor) return;
      scrollTo({top: scrollY + anchor.getBoundingClientRect().top,
        behavior: initial || !media.matches ? 'instant' : 'smooth'});
      schedule();
    });
  }
  window.addEventListener('hashchange', () => revealSignup(false));
  revealSignup(true);

  // Formspree получает email и отметку о согласии. Метрика получает только событие.
  const form = panel.querySelector('.closing-form');
  const status = form?.querySelector('.closing-status');
  const button = form?.querySelector('button[type="submit"]');
  const email = form?.querySelector('input[name="email"]');
  const consent = form?.querySelector('#closing-consent');
  let sending = false;
  function syncSubmit() {
    if (button) button.disabled = sending || !consent?.checked;
  }
  consent?.addEventListener('change', syncSubmit);
  window.addEventListener('pageshow', syncSubmit);
  form?.addEventListener('reset', () => queueMicrotask(syncSubmit));
  syncSubmit();
  form?.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending || !form.reportValidity() || !consent?.checked) return;
    sending = true;
    const data = new FormData(form);
    syncSubmit();
    if (consent) consent.disabled = true;
    if (email) email.readOnly = true;
    form.setAttribute('aria-busy', 'true');
    if (status) status.textContent = 'Отправляем заявку…';

    try {
      const response = await fetch(form.action, {
        method: 'POST',
        body: data,
        headers: { Accept: 'application/json' }
      });
      const result = await response.json();
      if (!response.ok || result.ok === false || result.errors?.length) {
        throw new Error('Formspree rejected the submission');
      }
      form.reset();
      if (status) status.textContent = 'Спасибо! Сообщим о запуске приложения.';
      // Конверсия только после подтверждения от сервера, а не при клике.
      try {
        if (typeof window.ym === 'function') window.ym(115263396, 'reachGoal', 'signup_success');
      } catch (_) { /* Аналитика не должна мешать успешной заявке. */ }
    } catch (_) {
      if (status) status.textContent = 'Не удалось подтвердить отправку. Попробуйте позже.';
    } finally {
      sending = false;
      if (consent) consent.disabled = false;
      syncSubmit();
      if (email) email.readOnly = false;
      form.removeAttribute('aria-busy');
    }
  });
})();
