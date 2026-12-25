// Мобильные переходы — отдельный режим. Длинные панели остаются в
// потоке документа, без внутреннего скролла и без обрезки содержимого.
(() => {
  const main = document.querySelector('main');
  const problem = main?.querySelector('.problem-frame');
  const aboutStage = main?.querySelector('.about-stage');
  const about = aboutStage?.querySelector('.about-screen');
  const faq = main?.querySelector('.faq-screen');
  const closingStage = main?.querySelector('.closing-stage');
  const closing = closingStage?.querySelector('.closing-panel');
  const forest = main?.querySelector('.forest-stage');
  if (!main || !problem || !aboutStage || !about || !faq || !closingStage || !closing || !forest) return;

  const media = matchMedia('(max-width: 850px) and (prefers-reduced-motion: no-preference)');
  const clamp = n => Math.max(0, Math.min(1, n));
  const ease = n => { const t = clamp(n); return t*t*(3-2*t); };
  let queued = false;
  const px = n => n.toFixed(2) + 'px';
  const set = (el, name, value) => {
    if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
  };
  function render() {
    queued = false;
    const enabled = media.matches;
    main.classList.toggle('has-mobile-panel-motion', enabled);
    if (!enabled) {
      main.classList.remove('is-mobile-advantages-underlay');
      aboutStage.classList.remove('is-mobile-about-moving');
      closingStage.classList.remove('is-mobile-closing-moving');
      return;
    }
    // Дистанции следующих панелей остаются в стабильных svh.
    // На телефоне лес занимает 100dvh, но участок его зума — 120svh;
    // их разница позволяет измерить svh без колебаний панели браузера.
    const vh = matchMedia('(max-width: 720px)').matches
      ? Math.round((forest.parentElement.offsetHeight - forest.clientHeight) / 1.2)
      : forest.clientHeight;
    if (!vh) return;
    const enter = .7 * vh, exit = .7 * vh;
    set(main, '--mobile-view', px(vh));
    set(main, '--mobile-enter', px(enter));
    set(main, '--mobile-exit', px(exit));
    set(main, '--mobile-problem-height', px(problem.offsetHeight));
    set(main, '--mobile-faq-height', px(faq.offsetHeight));

    const h = about.offsetHeight, w = about.offsetWidth;
    const reading = Math.max(0, h - vh);
    const p = -aboutStage.getBoundingClientRect().top;
    const leaveStart = enter + reading;
    const incoming = 1 - ease(p / enter);
    const outgoing = ease((p - leaveStart) / exit);
    // В середине translateY постоянно равно enter: каждый пиксель
    // прокрутки соответствует пикселю настоящей длинной карточки.
    let y = enter;
    if (p < enter) y = Math.max(0, p) + (vh + .08 * w + 24)*incoming;
    else if (p > leaveStart) {
      y = enter + Math.min(exit, p-leaveStart) - (vh + .08*w+24)*outgoing;
    }
    set(aboutStage, '--mobile-about-y', px(y));
    set(aboutStage, '--mobile-about-x', px(w*.055*(-incoming + outgoing)));
    set(aboutStage, '--mobile-about-origin', px(p > leaveStart ? h : 0));
    set(aboutStage, '--mobile-about-angle', (4.5*incoming - 3.5*outgoing).toFixed(3)+'deg');
    set(aboutStage, '--mobile-about-scale', (1-.045*(incoming+outgoing)).toFixed(5));
    set(aboutStage, '--mobile-about-radius', px(42*Math.min(1,2*(incoming+outgoing))));
    const moving = (p > -vh && p < enter) || (p > leaveStart && p < leaveStart+exit);
    aboutStage.classList.toggle('is-mobile-about-moving', moving);
    // Нижний зелёный экран расположен ровно под уходящей панелью.
    main.classList.toggle('is-mobile-advantages-underlay', p >= leaveStart - 1);

    const c = -closingStage.getBoundingClientRect().top;
    const cw = closing.offsetWidth;
    const left = 1 - ease(c/enter);
    set(main, '--mobile-faq-opacity', (1-ease((c/enter-.78)/.22)).toFixed(4));
    const cy = c < enter ? Math.max(0, c) + (vh + .08*cw+24)*left : enter;
    set(closingStage, '--mobile-closing-y', px(cy));
    set(closingStage, '--mobile-closing-x', px(-cw*.055*left));
    set(closingStage, '--mobile-closing-angle', (4.5*left).toFixed(3)+'deg');
    set(closingStage, '--mobile-closing-scale', (1-.045*left).toFixed(5));
    closingStage.classList.toggle('is-mobile-closing-moving', c > -vh && c < enter);
  }
  function schedule() {
    if (!queued) { queued = true; requestAnimationFrame(render); }
  }
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', schedule, {passive:true});
  media.addEventListener?.('change', schedule);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(schedule);
    [problem, about, faq, closing, forest].forEach(el => observer.observe(el));
  }
  document.fonts?.ready.then(schedule);
  render();
  // Перейти по якорю сразу к читаемому экрану, а не к его скрытому началу.
  function revealAnchor() {
    if (!media.matches || !['#about','#advantages','#signup'].includes(location.hash)) return;
    requestAnimationFrame(() => {
      const anchor = document.getElementById(location.hash.slice(1));
      if (anchor) scrollTo({top: scrollY + anchor.getBoundingClientRect().top, behavior:'instant'});
      schedule();
    });
  }
  window.addEventListener('hashchange', revealAnchor);
  revealAnchor();
})();
