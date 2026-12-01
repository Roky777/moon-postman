// Runs independently of the game modules, so a failed module can still offer a retry.
(() => {
  const screen = document.querySelector('.game-launch');
  if (!screen) return;
  const meter = screen.querySelector('progress');
  const retry = screen.querySelector('.launch-retry');
  let timer;

  function fail() {
    if (!screen.isConnected || screen.dataset.launchState === 'ready') return;
    clearTimeout(timer);
    screen.dataset.launchState = 'error';
    screen.querySelector('.launch-loading').hidden = false;
    screen.querySelector('.launch-label').textContent = 'Couldn’t load the game';
    screen.querySelector('.launch-track').hidden = true;
    const play = screen.querySelector('.launch-play');
    if (play) play.hidden = true;
    retry.hidden = false;
  }

  function watch() {
    clearTimeout(timer);
    if (screen.isConnected && !screen.dataset.launchState && !document.hidden) {
      timer = setTimeout(fail, 30000);
    }
  }

  retry.onclick = () => location.reload();
  screen.addEventListener('launcherror', fail);
  window.addEventListener('error', event => {
    if (event.target instanceof HTMLScriptElement && event.target.type === 'module') fail();
  }, true);
  const observer = new MutationObserver(watch);
  observer.observe(meter, {attributeFilter: ['value']});
  observer.observe(screen, {attributeFilter: ['data-launch-state']});
  document.addEventListener('visibilitychange', watch);
  watch();
})();
