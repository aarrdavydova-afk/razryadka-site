// Параллакс: только позиция скролла управляет кадром.
// Нет таймеров для параллакса и scroll-snap; глобальное сглаживание колеса — в motion.js.
// Видео цветка запускается сразу после полного проявления текста, независимо от оставшегося скролла.
(() => {
  const section = document.querySelector('.forest-scroll');
  const stage = document.querySelector('.forest-stage');
  const world = document.querySelector('.forest-world');
  const ui = document.querySelector('.forest-interface');
  const fade = document.querySelector('.forest-fade');
  const problem = document.querySelector('.next-screen');
  const problemFrame = document.querySelector('.problem-frame');
  const problemAnchor = document.querySelector('.problem-anchor');
  const flower = document.querySelector('.problem-flower');
  const layers = [...document.querySelectorAll('.forest-layer')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // Размер исходного фрейма и общая точка приближения — олени слева.
  const scene = { width: 1680, height: 900, focusX: 450, focusY: 670 };
  // Дальний фон, земля, дерево, передние растения/свечение.
  const zoom = [1.32, 1.48, 1.68, 1.88];
  const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  let queued = false;
  let flowerStarted = false;

  // Сохраняем оригинальное видео и все кадры: весь ролик за 2 секунды.
  const flowerDuration = 2;
  function setFlowerSpeed() {
    if (Number.isFinite(flower.duration) && flower.duration > 0) {
      flower.playbackRate = flower.duration / flowerDuration;
    }
  }
  flower.addEventListener('loadedmetadata', setFlowerSpeed);
  setFlowerSpeed();

  function updateFlower(fullyRevealed) {
    if (!fullyRevealed || reduced.matches) {
      if (flowerStarted || flower.currentTime > 0) {
        flower.pause();
        flower.currentTime = 0;
      }
      flowerStarted = false;
      return;
    }
    if (flowerStarted) return;
    flowerStarted = true;
    flower.muted = true;
    setFlowerSpeed();
    flower.play().catch(() => { flowerStarted = false; });
  }

  function render() {
    queued = false;
    const rect = section.getBoundingClientRect();
    const stageHeight = stage.clientHeight;
    const p = clamp(-rect.top / Math.max(1, section.offsetHeight - stageHeight));
    const fit = Math.max(stage.clientWidth / scene.width, stageHeight / scene.height);
    world.style.setProperty('--fit', fit);

    const motion = reduced.matches ? 0 : p * (0.32 + 0.68 * p);
    const pan = motion;
    const tx = (scene.width / 2 - scene.focusX) * pan;
    const ty = (scene.height / 2 - scene.focusY) * pan;

    // Одинаковая точка схода сохраняет направление к оленям,
    // но независимые масштабы дают ощущение движения в глубину.
    layers.forEach((layer, i) => {
      const scale = 1 + zoom[i] * motion;
      layer.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
    });

    const uiOpacity = 1 - smoothstep(.075, .36, p);
    ui.style.opacity = uiOpacity.toFixed(5);
    ui.style.transform = reduced.matches ? 'none' : `translate3d(0, ${-24 * smoothstep(.06,.41,p)}px,0)`;
    ui.inert = uiOpacity < .035;
    // Все слои леса начинают затухать вместе раньше; конечный кадр точно #071B10.
    const forestFade = smoothstep(.34, .90, p);
    fade.style.opacity = forestFade.toFixed(5);

    // Секция перекрывает последний однотонный кадр: текст и сетка
    // проявляются на месте только после полного затухания леса.
    // Текст полностью проявляется до конца закреплённого участка.
    const revealDistance = Math.max(1, problemAnchor.offsetTop);
    const revealProgress = clamp(-problem.getBoundingClientRect().top / revealDistance);
    const problemOpacity = forestFade < 1 ? 0 : (reduced.matches ? Number(revealProgress > 0) : smoothstep(0, 1, revealProgress));
    problemFrame.style.setProperty('--problem-opacity', problemOpacity.toFixed(5));
    problemFrame.classList.toggle('is-revealed', problemOpacity > .98);
    updateFlower(problemOpacity >= 1);
  }

  function schedule() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(render);
    }
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  reduced.addEventListener?.('change', schedule);
  render();
})();

// «Преимущества»: цветущая ветка и три независимые группы текста.
// Видео запускается при входе на экран; текст — отдельно по фактической позиции в окне.
(() => {
  const screen = document.querySelector('.advantages-screen');
  const bloom = screen?.querySelector('.advantages-bloom');
  if (!screen || !bloom) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let started = false;
  const heading = screen.querySelector('.advantages-heading');
  const groups = [...screen.querySelectorAll('.advantage')];
  let textQueued = false;
  // Начало сохраняет прежний темп. В последней трети плавно ускоряем
  // исходное видео, чтобы раскрытие цветов не замедлялось к финалу.
  const setSpeed = () => {
    const progress = Number.isFinite(bloom.duration) && bloom.duration > 0
      ? bloom.currentTime / bloom.duration : 0;
    const t = Math.max(0, Math.min(1, (progress - .55) / .4));
    const rate = 1.2 + .9 * t * t * (3 - 2 * t);
    if (Math.abs(bloom.playbackRate - rate) > .015) bloom.playbackRate = rate;
  };
  bloom.addEventListener('loadedmetadata', setSpeed);
  bloom.addEventListener('timeupdate', setSpeed);
  bloom.addEventListener('seeked', setSpeed);
  setSpeed();
  screen.classList.add('is-motion-ready');
  function start() {
    if (started) return;
    started = true;
    screen.classList.add('is-revealed');
    if (reduced.matches) return;
    bloom.muted = true;
    setSpeed();
    bloom.play().catch(() => {
      if (started) screen.classList.add('is-video-unavailable');
    });
  }
  function reset() {
    heading?.classList.remove('is-text-revealed');
    groups.forEach(group => group.classList.remove('is-text-revealed'));
    if (!started) return;
    started = false;
    screen.classList.remove('is-revealed', 'is-video-unavailable');
    bloom.pause();
    if (Number.isFinite(bloom.duration)) bloom.currentTime = 0;
    bloom.playbackRate = 1.2;
  }
  // При перекрытии экран может физически находиться в окне, но быть
  // невидимым под панелью. Проверяем нижнюю границу голубого слоя.
  const aboutStage = document.querySelector('.about-stage');
  const aboutPanel = aboutStage?.querySelector('.about-screen');
  function coveredUntil(vh) {
    if (!aboutStage?.classList.contains('is-pinned-motion')) return 0;
    if (!aboutStage.parentElement.classList.contains('is-advantages-underlay')) return vh;
    if (aboutStage.classList.contains('is-about-offstage')) return 0;
    return Math.max(0, Math.min(vh, aboutPanel.getBoundingClientRect().bottom));
  }
  function updateVideo(bounds, vh, covered) {
    if (bounds.top < vh*.92 && bounds.bottom > 0 && covered < vh*.96) start();
    else if (bounds.top >= vh*.92 || covered >= vh*.999) reset();
  }
  // Не запускаем текст вместе с видео, пока экран ещё далеко внизу.
  // На десктопе ждём, когда верх секции окажется в верхних 18% окна;
  // у каждой группы проверяем реальные границы номера и последнего абзаца.
  // На узком экране это работает отдельно для каждой группы при прокрутке.
  function updateText() {
    textQueued = false;
    const vh = window.innerHeight;
    const bounds = screen.getBoundingClientRect();
    const covered = coveredUntil(vh);
    updateVideo(bounds, vh, covered);
    if (bounds.top >= vh * .92 || covered >= vh*.999) {
      heading?.classList.remove('is-text-revealed');
      groups.forEach(group => group.classList.remove('is-text-revealed'));
      return;
    }
    if (bounds.top > vh * .18 || bounds.bottom <= 0) return;
    if (heading && (covered <= 0 || heading.getBoundingClientRect().top >= covered - 2) && heading.getBoundingClientRect().top <= vh * .58) heading.classList.add('is-text-revealed');
    groups.forEach((group, i) => {
      if (group.classList.contains('is-text-revealed')) return;
      if (i > 0 && !groups[i-1].classList.contains('is-text-revealed')) return;
      const number = group.querySelector('.advantage-number').getBoundingClientRect();
      const description = group.querySelector('.advantage-description').getBoundingClientRect();
      // Группа должна быть видна целиком (с запасом снизу), а не только начать
      // входить в окно. Для длинного блока на маленьком экране ждём его начало.
      const tooTall = description.bottom - number.top > vh * .72;
      if ((covered <= 0 || number.top >= covered - 2) && number.top <= vh * (tooTall ? .5 : .76) && (tooTall || description.bottom <= vh * .92)) {
        group.classList.add('is-text-revealed');
      }
    });
  }
  function scheduleText() {
    if (!textQueued) {
      textQueued = true;
      requestAnimationFrame(() => requestAnimationFrame(updateText));
    }
  }
  window.addEventListener('scroll', scheduleText, {passive: true});
  window.addEventListener('resize', scheduleText, {passive: true});
  document.fonts?.ready.then(scheduleText);
  updateText();
  reduced.addEventListener?.('change', () => {
    if (reduced.matches) bloom.pause();
    else if (started) { setSpeed(); bloom.play().catch(() => screen.classList.add('is-video-unavailable')); }
  });
})();

// На сенсорном экране завеса открывается под пальцем и закрывается
// сразу после отпускания, ухода с карточки или начала обычного скролла.
(() => {
  const audience = document.querySelector('.audience-screen');
  if (!audience) return;
  let activePointer = null;
  let revealedCard = null;

  function reveal(card) {
    if (card === revealedCard) return;
    revealedCard?.classList.remove('is-touch-revealed');
    revealedCard = card;
    revealedCard?.classList.add('is-touch-revealed');
  }
  function cardAt(x, y) {
    const card = document.elementFromPoint(x, y)?.closest('.audience-card');
    return card && audience.contains(card) ? card : null;
  }
  function reset() {
    activePointer = null;
    reveal(null);
  }
  audience.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' || activePointer !== null) return;
    const card = cardAt(event.clientX, event.clientY);
    activePointer = event.pointerId;
    reveal(card);
  }, { passive: true });
  window.addEventListener('pointermove', event => {
    if (event.pointerId === activePointer) reveal(cardAt(event.clientX, event.clientY));
  }, { passive: true });
  for (const eventName of ['pointerup', 'pointercancel']) {
    window.addEventListener(eventName, event => {
      if (event.pointerId === activePointer) reset();
    }, { passive: true });
  }
  window.addEventListener('blur', reset);
})();
