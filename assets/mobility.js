(() => {
  const sequence = document.getElementById('mobility-sequence');
  const stage = sequence?.querySelector('#mobility-stage');
  const identity = stage?.querySelector('.hero-inner');
  if (!identity || !window.matchMedia || !window.requestAnimationFrame) return;

  const cue = sequence.querySelector('.mobility-cue');
  const actions = stage.querySelector('.hero-actions');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = false;
  let frame = 0;

  function clip(value) {
    return Math.max(0, Math.min(1, value));
  }

  function ease(start, end, progress) {
    const amount = clip((progress - start) / (end - start));
    return amount * amount * (3 - 2 * amount);
  }

  function paint() {
    frame = 0;
    if (!enabled) return;

    const bounds = stage.getBoundingClientRect();
    const progress = -bounds.top / Math.max(1, bounds.height);
    const title = 1 - ease(0.04, 0.38, progress);
    const arrow = 1 - ease(0.045, 0.29, progress);
    const actionsOpacity = 1 - ease(0.51, 0.86, progress);
    stage.style.setProperty('--artwork-opacity', 1 - ease(0.17, 0.96, progress));
    stage.style.setProperty('--title-opacity', title);
    stage.style.setProperty('--cue-opacity', arrow);
    stage.style.setProperty('--actions-opacity', actionsOpacity);
    identity.toggleAttribute('inert', title === 0);
    cue?.toggleAttribute('inert', arrow === 0);
    actions?.toggleAttribute('inert', actionsOpacity === 0);
  }

  function schedule() {
    if (enabled && !frame) frame = window.requestAnimationFrame(paint);
  }

  function syncMotion() {
    const nextEnabled = !motion.matches;
    if (enabled === nextEnabled) return;
    enabled = nextEnabled;
    if (enabled) {
      paint();
      return;
    }
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    for (const name of ['--artwork-opacity', '--title-opacity', '--cue-opacity', '--actions-opacity']) stage.style.removeProperty(name);
    identity.removeAttribute('inert');
    cue?.removeAttribute('inert');
    actions?.removeAttribute('inert');
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.visualViewport?.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('hashchange', schedule);
  window.addEventListener('pageshow', schedule);

  if (motion.addEventListener) motion.addEventListener('change', syncMotion);
  else motion.addListener(syncMotion);

  if (window.ResizeObserver) {
    const observer = new window.ResizeObserver(schedule);
    observer.observe(stage);
  }

  syncMotion();

  // Content fetched above a deep link can move its target after native navigation.
  const initialHash = window.location.hash;
  const anchor = document.getElementById(initialHash.slice(1));
  const isHistoryRestore = window.performance?.getEntriesByType('navigation')[0]?.type === 'back_forward';
  if (!isHistoryRestore && anchor && !sequence.contains(anchor) &&
      (sequence.compareDocumentPosition(anchor) & Node.DOCUMENT_POSITION_FOLLOWING)) {
    const pendingAnchor = new AbortController();
    for (const event of ['wheel', 'pointerdown', 'keydown']) {
      window.addEventListener(event, () => pendingAnchor.abort(), { passive: true, signal: pendingAnchor.signal });
    }
    function alignAnchor() {
      if (!pendingAnchor.signal.aborted && window.location.hash === initialHash) {
        anchor.scrollIntoView({ block: 'start', behavior: 'instant' });
        schedule();
      }
    }
    const ready = typeof portfolioContentReady !== 'undefined' ? portfolioContentReady : Promise.resolve();
    ready.then(() => {
      window.requestAnimationFrame(() => {
        alignAnchor();
        pendingAnchor.abort();
      });
    });
  }
})();
