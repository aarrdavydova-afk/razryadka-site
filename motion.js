// Плавность колеса: используем настоящую прокрутку документа,
// поэтому параллакс, видео, наблюдатели и якоря не надо переделывать.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  let frame = 0, target = scrollY, current = scrollY, last = 0;
  let previousWritten = scrollY;
  const root = document.documentElement;
  // Чуть более длинная инерция, одинаковая на мониторах с разной частотой.
  const smoothingTime = 185;
  const maxScroll = () => Math.max(0, document.scrollingElement.scrollHeight - innerHeight);
  function cancel() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0; target = current = previousWritten = scrollY; last = 0;
    root.classList.remove('is-wheel-smoothing');
  }
  function scrollStep(now) {
    // При внешней прокрутке не бороться с клавиатурой, фокусом или якорем.
    if (Math.abs(scrollY - previousWritten) > 3) { cancel(); return; }
    target = clamp(target, 0, maxScroll());
    const dt = clamp(now - last, 1, 64);
    last = now;
    current += (target - current) * (1 - Math.exp(-dt / smoothingTime));
    const done = Math.abs(target - current) < .6;
    if (done) current = target;
    // Отключаем CSS smooth только на время собственного RAF: иначе
    // некоторые браузеры повторно запускают плавность на каждом кадре.
    window.scrollTo(0, current);
    previousWritten = scrollY;
    if (done) { frame = 0; root.classList.remove('is-wheel-smoothing'); }
    else frame = requestAnimationFrame(scrollStep);
  }
  function nestedScroll(event, delta) {
    for (const element of event.composedPath()) {
      if (!(element instanceof HTMLElement)) continue;
      if (element === document.body || element === document.documentElement) break;
      if (!/auto|scroll/.test(getComputedStyle(element).overflowY)) continue;
      if (delta > 0 && element.scrollTop + element.clientHeight < element.scrollHeight - 1) return true;
      if (delta < 0 && element.scrollTop > 0) return true;
    }
    return false;
  }
  document.addEventListener('wheel', event => {
    if (reduced.matches || event.defaultPrevented ||
        event.ctrlKey || event.metaKey || event.shiftKey ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY) || !event.deltaY) return;
    if (!event.cancelable) { cancel(); return; }
    const mode = event.deltaMode;
    const delta = event.deltaY * (mode === 1 ? 18 : mode === 2 ? innerHeight : 1);
    if (nestedScroll(event, delta)) { cancel(); return; }
    if (!frame) target = scrollY;
    const next = clamp(target + delta, 0, maxScroll());
    if (next === target && !frame) return;
    event.preventDefault();
    target = next;
    if (!frame) {
      root.classList.add('is-wheel-smoothing');
      current = previousWritten = scrollY;
      last = performance.now();
      frame = requestAnimationFrame(scrollStep);
    }
  }, {passive:false, capture:true});
  window.addEventListener('pointerdown', cancel, {passive:true});
  window.addEventListener('touchstart', cancel, {passive:true});
  window.addEventListener('keydown', event => {
    if (['Tab','ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key)) cancel();
  });
  document.addEventListener('visibilitychange', cancel);
  window.addEventListener('hashchange', cancel);
  reduced.addEventListener?.('change', cancel);
})();

// «О нас»: закреплённая панель без собственной подложки.
// На входе под ней «Проблема», на выходе — «Преимущества».
// Вход -> полностью открытый экран -> полный выход.
(() => {
  const stage = document.querySelector('.about-stage');
  const pin = stage?.querySelector('.about-pin');
  const panel = pin?.querySelector('.about-screen');
  const main = stage?.parentElement;
  const previous = main?.querySelector('.problem-frame');
  if (!stage || !pin || !panel || !main || !previous) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 850px)');
  const clamp = n => Math.min(1, Math.max(0, n));
  const ease = n => { const t = clamp(n); return t*t*(3-2*t); };
  let queued = false;
  function render() {
    queued = false;
    const enabled = !reduced.matches && !compact.matches;
    stage.classList.toggle('is-pinned-motion', enabled);
    main.classList.toggle('has-overlap-motion', enabled);
    if (!enabled) {
      panel.inert = false;
      main.classList.remove('is-advantages-underlay');
      stage.classList.remove('is-about-moving', 'is-about-offstage');
      return;
    }
    // Высота «Проблемы» может превышать высоту окна на широком мониторе.
    // Компенсируем именно реальную высоту: край кадра не сдвигается.
    const measured = previous.offsetHeight + 'px';
    if (main.style.getPropertyValue('--problem-frame-height') !== measured) {
      main.style.setProperty('--problem-frame-height', measured);
    }
    const bounds = stage.getBoundingClientRect();
    const h = pin.clientHeight;
    const w = pin.clientWidth;
    const travel = Math.max(1, stage.offsetHeight - h);
    const position = Math.min(travel, Math.max(0, -bounds.top));
    const enterEnd = travel*.35;
    const exitStart = travel*.65;
    // Меняем нижний слой только в середине, когда панель непрозрачна
    // и полностью покрывает окно. На обратном скролле — симметрично.
    main.classList.toggle('is-advantages-underlay', position >= travel*.5);
    const enter = 1 - ease(position/enterEnd);
    const exit = ease((position-exitStart)/(travel-exitStart));
    const motion = enter + exit; // Ровно ноль на протяжении всей остановки.
    // Дистанция с запасом на наклон углов: в крайних положениях
    // голубой экран гарантированно целиком за пределами окна.
    const enterDistance = h + .055*w + 24;
    const exitDistance = h + .04*w + 24;
    const x = w*.055*(-enter + exit);
    const y = enterDistance*enter - exitDistance*exit;
    const angle = 5.5*Math.pow(enter, .8) - 3.5*exit;
    const scale = 1-.075*motion;
    stage.style.setProperty('--about-slide-x', x.toFixed(2)+'px');
    stage.style.setProperty('--about-slide-y', y.toFixed(2)+'px');
    stage.style.setProperty('--about-slide-angle', angle.toFixed(3)+'deg');
    stage.style.setProperty('--about-slide-scale', scale.toFixed(5));
    stage.style.setProperty('--about-slide-radius', (Math.min(w*.029, 64)*motion).toFixed(2)+'px');
    const offstage = position <= .5 || position >= travel-.5;
    stage.classList.toggle('is-about-offstage', offstage);
    stage.classList.toggle('is-about-moving', motion > .001 &&
      bounds.top < h && bounds.bottom > 0 && !offstage);
    // Не даём фокусировать элементы полностью скрытой панели.
    panel.inert = offstage;
  }
  function schedule() {
    if (!queued) { queued = true; requestAnimationFrame(render); }
  }
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', schedule, {passive:true});
  reduced.addEventListener?.('change', schedule);
  compact.addEventListener?.('change', schedule);
  render();
  // Якоря учитывают окончательное положение экранов после настройки закрепления.
  function revealAnchor(initial = false) {
    if (!['#about','#advantages','#faq'].includes(location.hash) || !stage.classList.contains('is-pinned-motion')) return;
    requestAnimationFrame(() => {
      const anchor = document.getElementById(location.hash.slice(1));
      if (!anchor) return;
      scrollTo({top: scrollY + anchor.getBoundingClientRect().top, behavior: initial || reduced.matches ? 'instant' : 'smooth'});
      schedule();
    });
  }
  window.addEventListener('hashchange', () => revealAnchor(false));
  if (['#about','#advantages','#faq'].includes(location.hash)) revealAnchor(true);
})();
