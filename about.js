(() => {
  const section = document.querySelector('.about-screen');
  if (!section) return;
  const deck = section.querySelector('.about-deck');
  const cards = [...section.querySelectorAll('.about-practice')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 850px)');
  const touch = matchMedia('(hover: none)');
  let pointerInside = false, keyboard = false, leaveTimer;
  let activeInput = false;
  function refresh(delay = 0) {
    clearTimeout(leaveTimer);
    const keyboardFocus = keyboard && deck.contains(document.activeElement);
    const spread = pointerInside || keyboardFocus || activeInput || compact.matches || touch.matches;
    deck.classList.toggle('is-touch', compact.matches || touch.matches);
    if (spread) deck.classList.add('is-spread');
    else leaveTimer = setTimeout(() => deck.classList.remove('is-spread'), delay);
  }
  deck.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return;
    pointerInside = true; refresh();
  });
  deck.addEventListener('pointerleave', event => {
    if (event.pointerType === 'touch') return;
    pointerInside = false; refresh(150);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab') keyboard = true;
  });
  document.addEventListener('pointerdown', () => { keyboard = false; });
  deck.addEventListener('focusin', event => {
    activeInput = event.target.matches('.about-answer');
    refresh();
  });
  deck.addEventListener('focusout', () => {
    requestAnimationFrame(() => {
      activeInput = deck.contains(document.activeElement) && document.activeElement.matches('.about-answer');
      refresh(150);
    });
  });
  compact.addEventListener?.('change', () => refresh());
  touch.addEventListener?.('change', () => refresh());
  refresh();
  // Reveal only once when a card is genuinely visible.
  if ('IntersectionObserver' in window && !reduced.matches) {
    section.classList.add('is-motion-ready');
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add('is-visible'); observer.unobserve(entry.target);
      }
    }, { threshold:.22, rootMargin:'0px 0px -3% 0px' });
    cards.forEach(card => observer.observe(card));
  }
  // Votes are interactive, but no personal information is sent or collected.
  for (const card of cards) {
    const buttons = [...card.querySelectorAll('.about-vote')];
    const status = card.querySelector('.about-vote-status');
    for (const button of buttons) button.addEventListener('click', () => {
      const wasSelected = button.getAttribute('aria-pressed') === 'true';
      for (const peer of buttons) {
        peer.setAttribute('aria-pressed', String(!wasSelected && peer === button));
        peer.classList.toggle('is-other-vote', !wasSelected && peer !== button);
      }
      status.textContent = wasSelected ? 'Выбор отменён' : 'Выбрано: ' + button.getAttribute('aria-label');
    });
  }
  const breath = section.querySelector('.about-practice-1');
  const toggle = breath.querySelector('.about-breath-toggle');
  const circles = breath.querySelector('.about-breath-circles');
  let breathAnimation = null;
  let cycle = 0;
  toggle.addEventListener('click', () => {
    // Scale the circle shapes only; the "Дыши" label is a stationary sibling.
    const currentCycle = ++cycle;
    breathAnimation?.cancel();
    if (reduced.matches || !circles) return;
    toggle.setAttribute('aria-label', 'Начать дыхательное упражнение заново');
    breathAnimation = circles.animate([
      { transform: 'scale(1)', offset: 0, easing: 'cubic-bezier(.4,0,.4,1)' },
      { transform: 'scale(.70)', offset: .4, easing: 'cubic-bezier(.4,0,.4,1)' },
      { transform: 'scale(1)', offset: 1 }
    ], { duration: 10000, iterations: 1, fill: 'none' });
    breathAnimation.finished.then(() => {
      if (currentCycle !== cycle) return;
      breathAnimation = null;
      toggle.setAttribute('aria-label', 'Начать дыхательное упражнение: вдох 4 секунды, выдох 6 секунд');
    }).catch(() => { /* An interrupted cycle is restarted by the next click. */ });
  });
})();
