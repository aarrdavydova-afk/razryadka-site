/* FAQ: одно раскрытие за раз. Повторный клик закрывает ответ. */
(() => {
  const section = document.querySelector('.faq-screen');
  if (!section) return;
  const entries = Array.from(section.querySelectorAll('.faq-question')).map(button => ({
    button,
    answer: document.getElementById(button.getAttribute('aria-controls'))
  })).filter(entry => entry.answer);
  let active = null;
  const setOpen = entry => {
    active = entry;
    for (const item of entries) {
      const open = item === entry;
      item.button.setAttribute('aria-expanded', String(open));
      item.answer.classList.toggle('is-open', open);
      item.answer.setAttribute('aria-hidden', String(!open));
      item.answer.inert = !open;
    }
  };
  for (const entry of entries) {
    entry.button.addEventListener('click', () => setOpen(active === entry ? null : entry));
  }
  // Нативный Enter/Space уже поддерживается кнопкой. Escape закрывает ответ.
  section.addEventListener('keydown', event => {
    if (event.key === 'Escape' && active) {
      const button = active.button;
      setOpen(null);
      button.focus();
    }
  });
  setOpen(null);
})();
