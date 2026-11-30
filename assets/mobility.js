(() => {
  const sequence = document.getElementById('mobility-sequence');
  const stage = sequence?.querySelector('#mobility-stage');
  const identity = stage?.querySelector('.hero-inner');
  if (!identity || !window.matchMedia || !window.requestAnimationFrame) return;

  const cue = sequence.querySelector('.mobility-cue');
  const networkGraphic = stage.querySelector('.mobility-network');
  const properties = [
    '--carriage-opacity', '--motor-opacity', '--ordinary-opacity', '--title-y', '--title-opacity',
    '--modern-solid', '--modern-edge', '--environment-opacity', '--aerial-opacity', '--network-opacity',
    '--network-dash', '--ending-opacity', '--cue-opacity',
  ];
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = false;
  let frame = 0;
  let networkPlaying;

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

  function setNetworkMotion(playing) {
    if (networkPlaying === playing) return;
    networkPlaying = playing;
    if (playing) networkGraphic?.unpauseAnimations?.();
    else networkGraphic?.pauseAnimations?.();
  }

  function paint() {
    frame = 0;
    if (!enabled) return;

    const bounds = sequence.getBoundingClientRect();
    const stageHeight = stage.getBoundingClientRect().height;
    // The wrapper keeps moving while its sticky stage occupies one viewport.
    const travel = Math.max(1, bounds.height - stageHeight);
    const progress = clip(-bounds.top / travel);
    const titleFade = ease(0.02, 0.24, progress);
    const titleDistance = Math.min(48, stageHeight * 0.06);
    const cueFade = ease(0.02, 0.19, progress);
    const modernEdge = -6 + 140 * ease(0.49, 0.75, progress);
    const network = ease(0.70, 0.85, progress);
    const networkOpacity = network * (1 - ease(0.91, 1, progress));
    const values = [
      ease(0.02, 0.28, progress),
      ease(0.18, 0.40, progress),
      ease(0.33, 0.53, progress),
      `${-titleDistance * titleFade}px`,
      1 - titleFade,
      `${modernEdge - 28}%`,
      `${modernEdge}%`,
      ease(0.52, 0.78, progress),
      1 - 0.91 * network,
      networkOpacity,
      1 - network,
      ease(0.80, 1, progress),
      1 - cueFade,
    ];
    properties.forEach((name, index) => stage.style.setProperty(name, values[index]));

    hideIdentity(titleFade === 1);
    cue?.toggleAttribute('inert', cueFade === 1);
    setNetworkMotion(networkOpacity > 0);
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
      paint();
      return;
    }
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    properties.forEach(name => stage.style.removeProperty(name));
    hideIdentity(false);
    cue?.removeAttribute('inert');
    setNetworkMotion(false);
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
    observer.observe(sequence);
  }

  setNetworkMotion(false);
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
