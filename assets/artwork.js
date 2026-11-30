(() => {
  const panel = document.getElementById('artwork-panel');
  const opener = document.getElementById('artwork-open');
  const closer = document.getElementById('artwork-close');
  if (!panel || !opener || !closer) return;

  const supportsModal = typeof panel.showModal === 'function' && typeof panel.close === 'function';

  function restoreFocus() {
    if (panel.hasAttribute('open')) return;
    opener.setAttribute('aria-expanded', 'false');
    opener.focus({ preventScroll: true });
  }

  function dismiss() {
    if (!panel.hasAttribute('open')) return;
    if (supportsModal) {
      panel.close();
    } else {
      panel.removeAttribute('open');
      restoreFocus();
    }
  }

  opener.addEventListener('click', () => {
    if (panel.hasAttribute('open')) return;
    if (supportsModal) panel.showModal();
    else panel.setAttribute('open', '');
    opener.setAttribute('aria-expanded', 'true');
    closer.focus({ preventScroll: true });
  });

  closer.addEventListener('click', dismiss);
  panel.addEventListener('close', restoreFocus);

  if (!supportsModal) {
    panel.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      dismiss();
    });
  }
})();
