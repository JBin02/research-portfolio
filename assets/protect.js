// Copy deterrent for the whole site: text cannot be selected, copied, cut, or dragged out,
// and pictures and videos have no right-click menu. Links, buttons and scrolling work as usual.
// The matching CSS (user-select, user-drag) is at the top of styles.css.
(() => {
  const block = event => event.preventDefault();
  for (const type of ['copy', 'cut', 'selectstart', 'dragstart']) document.addEventListener(type, block);
  document.addEventListener('contextmenu', event => {
    if (event.target instanceof Element && event.target.closest('img, picture, video, canvas, svg')) event.preventDefault();
  });
})();
