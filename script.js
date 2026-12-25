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
  const mobile = matchMedia('(max-width: 720px)');
  const mobileWorld = document.querySelector('.mobile-forest-world');
  const mobileLayers = [...mobileWorld.querySelectorAll('.mobile-forest-layer:not(.mobile-forest-poster)')];
  const mobilePoster = mobileWorld.querySelector('.mobile-forest-poster');
  // Три мобильных плана, каждый со своей амплитудой зума.
  // Все значения независимы от десктопного scene/zoom ниже.
  const mobileScene = { width: 940, height: 1672, focusX: 320, focusY: 1003 };
  const mobileZoom = [.20, .50, .90];
  let mobileLayersReady = false;
  let mobileLoading = false;
  function loadMobileLayers() {
    if (!mobile.matches || mobileLoading) return;
    mobileLoading = true;
    Promise.all(['forest-bg.webp', 'forest-middle.webp', 'forest-front.webp'].map(file => {
      const img = new Image();
      return new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = 'assets/mobile/' + file;
      });
    })).then(() => { mobileLayersReady = true; schedule(); }).catch(() => {
      // Если слой не загрузится, оригинальный лес продолжает работать.
      mobileLayersReady = false;
      schedule();
    });
  }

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
  let flowerRun = 0;

  // Исходное увядание с альфа-каналом: 60 кадров за 2 секунды, один проход.
  // Те же условия запуска и сброса; статичный прозрачный кадр до запуска.
  function updateFlower(shouldPlay, shouldReset) {
    if (shouldReset || reduced.matches) {
      if (flowerStarted) flower.src = flower.dataset.poster;
      flowerStarted = false;
      return;
    }
    if (!shouldPlay || flowerStarted) return;
    flowerStarted = true;
    flowerRun++;
    // Новый URL при повторном входе перезапускает анимированный WebP.
    flower.src = flower.dataset.animation + (flowerRun === 1 ? '' : '?play=' + flowerRun);
  }
  flower.addEventListener('error', () => {
    if (flower.getAttribute('src') !== flower.dataset.poster) flower.src = flower.dataset.poster;
  });

  function render() {
    queued = false;
    const rect = section.getBoundingClientRect();
    const stageHeight = stage.clientHeight;
    const p = clamp(-rect.top / Math.max(1, section.offsetHeight - stageHeight));
    let forestFade;
    if (mobile.matches) {
      loadMobileLayers();
      const viewWidth = stage.clientWidth;
      const fit = Math.max(viewWidth * 1.038 / mobileScene.width, stageHeight / mobileScene.height);
      mobileWorld.style.setProperty('--mobile-fit', fit);
      const m = reduced.matches ? 0 : p * (.45 + .55 * p);
      // Не позволяем заднему плану раскрыть пустые края на другом
      // соотношении сторон (особенно в альбомной ориентации).
      const marginX = (viewWidth / fit - mobileScene.width) / 2 - .019 * viewWidth / fit;
      const marginY = (stageHeight / fit - mobileScene.height) / 2;
      const backGrow = mobileZoom[0] * m;
      const mx = clamp((mobileScene.width / 2 - mobileScene.focusX) * m,
        viewWidth / fit - marginX - mobileScene.width - (mobileScene.width - mobileScene.focusX) * backGrow,
        -marginX + mobileScene.focusX * backGrow);
      const my = clamp((mobileScene.height / 2 - mobileScene.focusY) * m,
        stageHeight / fit - marginY - mobileScene.height - (mobileScene.height - mobileScene.focusY) * backGrow,
        -marginY + mobileScene.focusY * backGrow);
      mobileLayers.forEach((layer, i) => {
        layer.style.transform = `translate3d(${mx}px, ${my}px, 0) scale(${1 + mobileZoom[i] * m})`;
      });
      // Нулевой кадр — исходное изображение из мобильного фрейма;
      // по мере движения оно плавно передаёт изображение трём слоям.
      const parallaxBlend = mobileLayersReady && !reduced.matches ? smoothstep(.015, .18, p) : 0;
      mobilePoster.style.opacity = (1 - parallaxBlend).toFixed(5);
      mobilePoster.style.transform = `translate3d(${mx}px, ${my}px, 0) scale(${1 + mobileZoom[1] * m})`;

      mobileWorld.style.setProperty('--spark-opacity', (reduced.matches ? 0 : .8 * smoothstep(.12, .32, p) * (1-smoothstep(.72,.93,p))).toFixed(4));
      mobileWorld.style.setProperty('--spark-x', (90*m).toFixed(2)+'px');
      mobileWorld.style.setProperty('--spark-y', (-75*m).toFixed(2)+'px');

      const uiOpacity = 1 - smoothstep(.07, .35, p);
      ui.style.opacity = uiOpacity.toFixed(5);
      ui.style.transform = reduced.matches ? 'none' : `translate3d(0, ${-16 * smoothstep(.06,.40,p)}px,0)`;
      ui.inert = uiOpacity < .035;
      forestFade = smoothstep(.65, .97, p);
      fade.style.opacity = forestFade.toFixed(5);
    } else {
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
      forestFade = smoothstep(.34, .90, p);
      fade.style.opacity = forestFade.toFixed(5);
    }

    // Секция перекрывает последний однотонный кадр: текст и сетка
    // проявляются на месте только после полного затухания леса.
    // Текст полностью проявляется до конца закреплённого участка.
    const zoomDistance = Math.max(1, section.offsetHeight - stageHeight);
    const revealDistance = Math.max(1, problemAnchor.offsetTop - (mobile.matches ? zoomDistance : 0));
    const problemScroll = -problem.getBoundingClientRect().top;
    const revealProgress = clamp((problemScroll - (mobile.matches ? zoomDistance : 0)) / revealDistance);
    if (mobile.matches) {
      // Удерживаем верх длинного блока на нуле во время зума, появления
      // и короткой остановки. Потом естественно прокручиваем до цветка.
      const holdDistance = revealDistance * 3;
      const reading = Math.min(Math.max(0, problemFrame.offsetHeight - stageHeight),
        Math.max(0, problemScroll - zoomDistance - revealDistance - holdDistance));
      const pin = -reading + 'px';
      if (problemFrame.style.getPropertyValue('--mobile-problem-pin-top') !== pin) problemFrame.style.setProperty('--mobile-problem-pin-top', pin);
      // Название не движется отдельно: вся композиция прокручивается вместе.
    }
    // На мобильном отсчёт проявления начинается после всего зума,
    // на широком экране — как прежде, от якоря следующей секции.
    const problemOpacity = forestFade < 1 ? 0 : (reduced.matches ? Number(revealProgress > 0) : smoothstep(0, 1, revealProgress));
    problemFrame.style.setProperty('--problem-opacity', problemOpacity.toFixed(5));
    problemFrame.classList.toggle('is-revealed', problemOpacity > .98);
    stage.classList.toggle('is-forest-finished', mobile.matches && forestFade >= 1);
    if (mobile.matches) {
      const flowerRect = flower.getBoundingClientRect();
      const inView = flowerRect.top < stageHeight - Math.min(70, flowerRect.height * .25) && flowerRect.bottom > 0;
      updateFlower(problemOpacity >= .999 && inView, p < .8);
    } else {
      updateFlower(problemOpacity >= 1, p < .8);
    }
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
  mobile.addEventListener?.('change', schedule);
  // При скрытии панели браузера пересчитывается размер закреплённого леса.
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => { if (mobile.matches) schedule(); }).observe(stage);
  }
  window.visualViewport?.addEventListener('resize', () => { if (mobile.matches) schedule(); }, { passive: true });
  render();
})();

// «Преимущества»: цветущая ветка и три независимые группы текста.
// Видео запускается при входе на экран; текст — отдельно по фактической позиции в окне.
(() => {
  const screen = document.querySelector('.advantages-screen');
  const bloom = screen?.querySelector('.advantages-bloom');
  if (!screen || !bloom) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 720px)');
  const phoneBloom = screen.querySelector('.advantages-bloom-phone');
  let phoneStarted = false, phoneRun = 0;
  let started = false;
  const groups = [...screen.querySelectorAll('.advantage')];
  let textQueued = false;
  // Воспроизводим все исходные кадры распускающейся ветки за 3 секунды.
  const bloomDuration = 3;
  const setSpeed = () => {
    if (Number.isFinite(bloom.duration) && bloom.duration > 0) {
      bloom.playbackRate = bloom.duration / bloomDuration;
    }
  };
  bloom.addEventListener('loadedmetadata', setSpeed);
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
    groups.forEach(group => group.classList.remove('is-text-revealed'));
    if (!started) return;
    started = false;
    screen.classList.remove('is-revealed', 'is-video-unavailable');
    bloom.pause();
    if (Number.isFinite(bloom.duration)) bloom.currentTime = 0;
    setSpeed();
  }
  // При перекрытии экран может физически находиться в окне, но быть
  // невидимым под панелью. Проверяем нижнюю границу голубого слоя.
  const aboutStage = document.querySelector('.about-stage');
  const aboutPanel = aboutStage?.querySelector('.about-screen');
  function coveredUntil(vh) {
    if (aboutStage?.parentElement.classList.contains('has-mobile-panel-motion')) {
      if (!aboutStage.parentElement.classList.contains('is-mobile-advantages-underlay')) return vh;
      return Math.max(0, Math.min(vh, aboutPanel.getBoundingClientRect().bottom));
    }
    if (!aboutStage?.classList.contains('is-pinned-motion')) return 0;
    if (!aboutStage.parentElement.classList.contains('is-advantages-underlay')) return vh;
    if (aboutStage.classList.contains('is-about-offstage')) return 0;
    return Math.max(0, Math.min(vh, aboutPanel.getBoundingClientRect().bottom));
  }
  function updatePhoneBloom(bounds, vh, covered) {
    if (!phoneBloom || reduced.matches) return;
    if (!phoneBloom.getAttribute('src')) phoneBloom.src = phoneBloom.dataset.poster;
    const rect = phoneBloom.getBoundingClientRect();
    const visible = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, covered, 0));
    // Запуск только после того, как сама ветка показалась из-за «О нас».
    // Уход вниз не сбрасывает анимацию; сброс только при возвращении вверх.
    if (phoneStarted && aboutStage.getBoundingClientRect().top > 0 && covered >= vh*.999) {
      phoneStarted = false;
      phoneBloom.src = phoneBloom.dataset.poster;
    }
    // Begin as soon as the branch reaches the window, not halfway through.
    // 03 may already be visible while the uppermost pixels of the branch
    // are still just below the fold; let the first frames play in that case.
    const third = groups[2].getBoundingClientRect();
    const approaching = covered < vh*.96 && third.top <= vh*.92 &&
      third.bottom > covered && rect.top < vh + Math.min(100, vh*.18);
    if (!phoneStarted && bounds.bottom > 0 && (visible >= 8 || approaching)) {
      phoneStarted = true;
      phoneRun++;
      phoneBloom.src = phoneBloom.dataset.animation + (phoneRun === 1 ? '' : '?play=' + phoneRun);
    }
  }
  if (phoneBloom) phoneBloom.addEventListener('error', () => {
    if (phoneBloom.getAttribute('src') !== 'assets/advantages-final.png') phoneBloom.src = 'assets/advantages-final.png';
  });
  function updateVideo(bounds, vh, covered) {
    if (phone.matches) { updatePhoneBloom(bounds, vh, covered); return; }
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
    if (bounds.top >= vh * (phone.matches ? 1 : .92) || covered >= vh*.999) {
      groups.forEach(group => group.classList.remove('is-text-revealed'));
      return;
    }
    if (phone.matches) {
      if (bounds.bottom <= 0) return;
      // Only the start of the group needs to reach the uncovered viewport.
      // No waiting for the last line to scroll fully into view.
      for (const group of groups) {
        if (group.classList.contains('is-text-revealed')) continue;
        const rect = group.getBoundingClientRect();
        if (rect.top <= vh * .94 && rect.bottom > covered &&
            (covered <= 0 || rect.top >= covered - 12 || rect.bottom > covered + 30)) {
          group.classList.add('is-text-revealed');
        } else if (rect.bottom <= 0 && covered <= 0) {
          group.classList.add('is-text-revealed');
        }
      }
      return;
    }
    if (bounds.top > vh * .18 || bounds.bottom <= 0) return;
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
  phone.addEventListener?.('change', scheduleText);
  reduced.addEventListener?.('change', () => {
    if (phone.matches) { scheduleText(); return; }
    if (reduced.matches) bloom.pause();
    else if (started) { setSpeed(); bloom.play().catch(() => screen.classList.add('is-video-unavailable')); }
  });
})();

// На сенсорном экране завеса открывается под пальцем и закрывается
// сразу после отпускания, ухода с карточки или начала обычного скролла.
(() => {
  const audience = document.querySelector('.audience-screen');
  if (!audience) return;
  const phone = matchMedia('(max-width: 720px)');
  const cards = [...audience.querySelectorAll('.audience-card')];
  let pending = false;
  let scrollCard = null;
  let previousY = window.scrollY;
  let down = true;
  function updateScrollCards() {
    pending = false;
    if (!phone.matches) {
      cards.forEach(card => card.classList.remove('is-scroll-revealed'));
      scrollCard = null;
      return;
    }
    const y = window.scrollY;
    if (Math.abs(y - previousY) > 1) down = y > previousY;
    previousY = y;
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop || 0;
    const height = viewport?.height || window.innerHeight;
    const bottom = top + height;
    const trigger = top + (down ? 2/3 : 1/3) * height;
    const visible = cards.map(card => ({card, rect:card.getBoundingClientRect()}))
      .filter(({rect}) => rect.bottom > top && rect.top < bottom);
    // A single card owns the trigger line. As the next card crosses
    // it, the old one closes immediately, even if it is still visible.
    const crossing = visible.find(({rect}) => rect.top <= trigger && rect.bottom >= trigger);
    const retained = visible.some(({card}) => card === scrollCard);
    if (crossing) scrollCard = crossing.card;
    else if (!retained) {
      const qualified = visible.filter(({rect}) => down ? rect.top <= trigger : rect.bottom >= trigger);
      scrollCard = (down ? qualified.at(-1) : qualified[0])?.card || null;
    }
    cards.forEach(card => card.classList.toggle('is-scroll-revealed', card === scrollCard));
  }
  function scheduleScrollCards() {
    if (pending) return;
    if (!phone.matches) return;
    pending = true;
    requestAnimationFrame(updateScrollCards);
  }
  window.addEventListener('scroll', scheduleScrollCards, { passive: true });
  window.addEventListener('resize', scheduleScrollCards, { passive: true });
  window.visualViewport?.addEventListener('resize', scheduleScrollCards, { passive: true });
  window.visualViewport?.addEventListener('scroll', scheduleScrollCards, { passive: true });
  phone.addEventListener('change', () => {
    if (phone.matches) scheduleScrollCards();
    else updateScrollCards();
  });
  window.addEventListener('pageshow', scheduleScrollCards);
  scheduleScrollCards();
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
    if (phone.matches || event.pointerType === 'mouse' || activePointer !== null) return;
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
  phone.addEventListener('change', reset);
})();
