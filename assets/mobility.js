(() => {
  const sequence = document.getElementById('mobility-sequence');
  const stage = sequence?.querySelector('#mobility-stage');
  const identity = stage?.querySelector('.hero-inner');
  if (!identity || !window.matchMedia || !window.requestAnimationFrame) return;

  const eraMarkers = {
    horse: sequence.querySelector('[data-mobility-era="horse"]'),
    carriage: sequence.querySelector('[data-mobility-era="carriage"]'),
    motor: sequence.querySelector('[data-mobility-era="motor"]'),
    autonomous: sequence.querySelector('[data-mobility-era="autonomous"]'),
  };
  if (Object.values(eraMarkers).some(marker => !marker)) return;

  const properties = [
    '--early-opacity', '--carriage-opacity', '--motor-opacity', '--auto-opacity', '--scene-pan', '--title-y',
    '--title-opacity', '--waypoints-opacity', '--waypoints-dash', '--ending-opacity',
  ];
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = false;
  let frame = 0;
  let needsMeasure = true;
  let travel = 0;
  let stickyTop = 0;
  let panDistance = 0;
  let titleDistance = 0;
  let era;

  function clip(value) {
    return Math.max(0, Math.min(1, value));
  }

  function ease(start, end, progress) {
    const amount = clip((progress - start) / (end - start));
    return amount * amount * (3 - 2 * amount);
  }

  function showEra(nextEra) {
    if (era === nextEra) return;
    for (const [key, marker] of Object.entries(eraMarkers)) {
      if (key === nextEra) marker.setAttribute('aria-current', 'step');
      else marker.removeAttribute('aria-current');
    }
    era = nextEra;
  }

  function hideIdentity(away) {
    stage.classList.toggle('mobility-title-away', away);
    identity.toggleAttribute('inert', away);
  }

  function paint() {
    frame = 0;
    if (!enabled) return;

    const bounds = sequence.getBoundingClientRect();
    if (needsMeasure) {
      travel = bounds.height - stage.offsetHeight;
      stickyTop = Number.parseFloat(window.getComputedStyle(stage).top) || 0;
      panDistance = Math.min(28, stage.clientWidth * 0.025);
      titleDistance = Math.min(54, stage.offsetHeight * 0.065);
      needsMeasure = false;
    }

    const progress = travel > 0 ? clip((stickyTop - bounds.top) / travel) : 0;
    const carriage = ease(0.15, 0.31, progress);
    const motor = ease(0.39, 0.56, progress);
    const autonomous = ease(0.64, 0.83, progress);
    const titleFade = ease(0.04, 0.27, progress);
    const values = [
      carriage < 1 ? 1 : 0,
      motor < 1 ? carriage : 0,
      autonomous < 1 ? motor : 0,
      autonomous,
      `${-panDistance * ease(0.08, 0.89, progress)}px`,
      `${-titleDistance * titleFade}px`,
      1 - titleFade,
      ease(0.73, 0.85, progress),
      100 * (1 - ease(0.73, 0.91, progress)),
      ease(0.85, 1, progress),
    ];
    properties.forEach((name, index) => stage.style.setProperty(name, values[index]));

    let nextEra = 'horse';
    if (carriage >= 0.5) nextEra = 'carriage';
    if (motor >= 0.5) nextEra = 'motor';
    if (autonomous >= 0.5) nextEra = 'autonomous';
    showEra(nextEra);
    hideIdentity(titleFade === 1);
  }

  function schedule() {
    if (enabled && !frame) frame = window.requestAnimationFrame(paint);
  }

  function measure() {
    needsMeasure = true;
    schedule();
  }

  function syncMotion() {
    const nextEnabled = !motion.matches;
    if (enabled === nextEnabled) return;
    enabled = nextEnabled;
    sequence.classList.toggle('mobility-enabled', enabled);
    if (enabled) {
      measure();
      return;
    }
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    properties.forEach(name => stage.style.removeProperty(name));
    hideIdentity(false);
    showEra(null);
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', measure, { passive: true });
  window.visualViewport?.addEventListener('resize', measure, { passive: true });
  window.addEventListener('hashchange', schedule);
  window.addEventListener('pageshow', measure);

  if (motion.addEventListener) motion.addEventListener('change', syncMotion);
  else motion.addListener(syncMotion);

  if (window.ResizeObserver) {
    const observer = new window.ResizeObserver(measure);
    observer.observe(sequence);
    observer.observe(stage);
  }

  syncMotion();

  // Adding the sticky section changes the offset of downstream deep links.
  const initialHash = window.location.hash;
  const anchor = document.getElementById(initialHash.slice(1));
  if (enabled && anchor && !sequence.contains(anchor) &&
      (sequence.compareDocumentPosition(anchor) & Node.DOCUMENT_POSITION_FOLLOWING)) {
    const pendingAnchor = new AbortController();
    for (const event of ['wheel', 'pointerdown', 'keydown']) {
      window.addEventListener(event, () => pendingAnchor.abort(), { passive: true, signal: pendingAnchor.signal });
    }
    function alignAnchor() {
      if (enabled && !pendingAnchor.signal.aborted && window.location.hash === initialHash) {
        anchor.scrollIntoView({ block: 'start', behavior: 'instant' });
        schedule();
      }
    }
    window.requestAnimationFrame(alignAnchor);
    const ready = typeof portfolioContentReady !== 'undefined' ? portfolioContentReady : Promise.resolve();
    ready.then(() => {
      window.requestAnimationFrame(() => {
        alignAnchor();
        pendingAnchor.abort();
      });
    });
  }
})();
