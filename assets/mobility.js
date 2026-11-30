(() => {
  const sequence = document.getElementById('mobility-sequence');
  const stage = sequence?.querySelector('#mobility-stage');
  const artwork = stage?.querySelector('.mobility-artwork');
  const identity = stage?.querySelector('.hero-inner');
  if (!artwork || !identity || !window.matchMedia || !window.requestAnimationFrame) return;

  const cue = sequence.querySelector('.mobility-cue');
  const header = document.querySelector('.site-header');
  const properties = [
    '--carriage-opacity', '--motor-opacity', '--ordinary-opacity', '--title-y', '--title-opacity',
    '--modern-solid', '--modern-edge', '--environment-opacity', '--ending-opacity', '--cue-opacity',
  ];
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = window.matchMedia('(max-width: 680px)');
  let enabled = false;
  let frame = 0;

  function clip(value) {
    return Math.max(0, Math.min(1, value));
  }

  function ease(start, end, progress) {
    const amount = clip((progress - start) / (end - start));
    return amount * amount * (3 - 2 * amount);
  }

  function hideIdentity(away) {
    stage.classList.toggle('mobility-title-away', away);
    identity.toggleAttribute('inert', away);
  }

  function paint() {
    frame = 0;
    if (!enabled) return;

    const bounds = stage.getBoundingClientRect();
    const artBounds = artwork.getBoundingClientRect();
    const headerHeight = header?.getBoundingClientRect().height ?? 0;
    // Finish while the top of the autonomous car is still below the fixed navigation.
    const visibleDistance = artBounds.top - bounds.top + artBounds.height * 0.53 - headerHeight - 18;
    const scrollDistance = Math.min(bounds.height * (mobile.matches ? 0.49 : 0.62), Math.max(1, visibleDistance));
    const progress = clip(-bounds.top / scrollDistance);
    const titleFade = ease(0.03, 0.32, progress);
    const titleDistance = Math.min(48, bounds.height * 0.06);
    const cueFade = ease(0.02, 0.25, progress);
    const modernEdge = -6 + 140 * ease(0.64, 1, progress);
    const values = [
      ease(0.02, 0.30, progress),
      ease(0.20, 0.50, progress),
      ease(0.40, 0.66, progress),
      `${-titleDistance * titleFade}px`,
      1 - titleFade,
      `${modernEdge - 28}%`,
      `${modernEdge}%`,
      ease(0.74, 1, progress),
      0.16 * ease(0.88, 1, progress),
      1 - cueFade,
    ];
    properties.forEach((name, index) => stage.style.setProperty(name, values[index]));

    hideIdentity(titleFade === 1);
    cue?.toggleAttribute('inert', cueFade === 1);
  }

  function schedule() {
    if (enabled && !frame) frame = window.requestAnimationFrame(paint);
  }

  function syncMotion() {
    const nextEnabled = !motion.matches;
    if (enabled === nextEnabled) return;
    enabled = nextEnabled;
    sequence.classList.toggle('mobility-enabled', enabled);
    if (enabled) {
      schedule();
      return;
    }
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    properties.forEach(name => stage.style.removeProperty(name));
    hideIdentity(false);
    cue?.removeAttribute('inert');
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
