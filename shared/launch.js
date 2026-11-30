const splash = () => document.querySelector('.game-launch');

export function setLaunchProgress(value) {
  const screen = splash();
  if (!screen) return;
  const meter = screen.querySelector('progress');
  const percent = Math.max(meter.value, Math.min(100, Math.round(value)));
  meter.value = percent;
  screen.querySelector('.launch-percent').textContent = percent + '%';
}

export async function loadLaunchScene(scene, backgrounds = [], start = 65) {
  if (!splash()) return;
  const images = [...scene.querySelectorAll('img')];
  for (const src of backgrounds) {
    const image = new Image();
    image.src = src;
    images.push(image);
  }
  images.push(...splash().querySelectorAll('img'));
  let complete = 0;
  await Promise.allSettled(images.map(async image => {
    try { await image.decode(); }
    finally { setLaunchProgress(start + (93 - start) * ++complete / images.length); }
  }));
}

export function finishLaunch(play) {
  const screen = splash();
  if (!screen) {
    play?.();
    return;
  }
  setLaunchProgress(100);
  if (!play) {
    screen.remove();
    return;
  }
  screen.dataset.launchState = 'ready';
  screen.querySelector('.launch-loading').hidden = true;
  const button = screen.querySelector('.launch-play');
  button.hidden = false;
  button.addEventListener('click', () => {
    try {
      play();
      screen.remove();
    } catch (error) {
      console.error(error);
      showLaunchError();
    }
  }, {once: true});
  // Keyboard users already waiting on the document can Tab straight to Play.
}

export function showLaunchError() {
  const screen = splash();
  if (!screen) return false;
  screen.querySelector('.launch-loading').hidden = false;
  screen.querySelector('.launch-label').textContent = 'Couldn’t load the game';
  screen.querySelector('.launch-track').hidden = true;
  const play = screen.querySelector('.launch-play');
  if (play) play.hidden = true;
  const retry = screen.querySelector('.launch-retry');
  retry.hidden = false;
  retry.onclick = () => location.reload();
  return true;
}
