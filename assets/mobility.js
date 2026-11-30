(() => {
  const sequence = document.getElementById('mobility-sequence');
  const stage = sequence?.querySelector('#mobility-stage');
  const identity = stage?.querySelector('.hero-inner');
  if (!identity || !window.matchMedia || !window.requestAnimationFrame) return;

  const cue = sequence.querySelector('.mobility-cue');
  const networkGraphic = stage.querySelector('.mobility-network');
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

  function appearance(progress, stageHeight) {
    const titleFade = ease(0.02, 0.28, progress);
    const cueFade = ease(0.02, 0.19, progress);
    const graphicFade = 1 - ease(0.84, 1, progress);

    return {
      '--route-draw': 1 - ease(0.03, 0.72, progress),
      '--network-opacity': ease(0.04, 0.26, progress) * graphicFade,
      '--vehicle-opacity': ease(0.62, 0.75, progress),
      '--hero-photo-opacity': (1 - 0.38 * ease(0.04, 0.65, progress)) * graphicFade,
      '--localization-opacity': ease(0.17, 0.32, progress),
      '--perception-opacity': ease(0.32, 0.49, progress),
      '--planning-opacity': ease(0.49, 0.66, progress),
      '--scene-y': `${-Math.min(92, stageHeight * 0.10) * ease(0.16, 0.64, progress)}px`,
      '--title-opacity': 1 - titleFade,
      '--title-y': `${-Math.min(48, stageHeight * 0.06) * titleFade}px`,
      '--cue-opacity': 1 - cueFade,
      '--ending-opacity': ease(0.86, 1, progress),
    };
  }

  function paint() {
    frame = 0;
    if (!enabled) return;

    const bounds = sequence.getBoundingClientRect();
    const stageBounds = stage.getBoundingClientRect();
    // The wrapper keeps moving while its sticky stage occupies one viewport.
    const travel = Math.max(1, bounds.height - stageBounds.height);
    const progress = clip(-bounds.top / travel);
    const visuals = appearance(progress, stageBounds.height);
    for (const [name, value] of Object.entries(visuals)) stage.style.setProperty(name, value);

    hideIdentity(visuals['--title-opacity'] === 0);
    cue?.toggleAttribute('inert', visuals['--cue-opacity'] === 0);
    const visible = !document.hidden && stageBounds.bottom > 0 && stageBounds.top < window.innerHeight;
    setNetworkMotion(visible && progress > 0.62 && progress < 1);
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
    for (const name of Object.keys(appearance(0, 0))) stage.style.removeProperty(name);
    hideIdentity(false);
    cue?.removeAttribute('inert');
    setNetworkMotion(false);
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.visualViewport?.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('hashchange', schedule);
  window.addEventListener('pageshow', schedule);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) setNetworkMotion(false);
    else schedule();
  });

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
