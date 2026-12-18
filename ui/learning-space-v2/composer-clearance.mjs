// Layout only. The desktop A2 panel lives inside the world, which fills the shell.
export function observeComposerClearance(shell, composer) {
  const key = '--mw-discovery-bottom';
  function update() {
    const bottom = shell.getBoundingClientRect().bottom;
    const top = composer.getBoundingClientRect().top;
    if (Number.isFinite(bottom) && Number.isFinite(top)) {
      shell.style.setProperty(key, `${Math.max(12, Math.ceil(bottom - top + 12))}px`);
    }
  }
  update();
  const observer = new ResizeObserver(update);
  observer.observe(shell);
  observer.observe(composer);
  window.addEventListener('resize', update);
  return () => { observer.disconnect(); window.removeEventListener('resize', update); shell.style.removeProperty(key); };
}
