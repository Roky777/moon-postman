const splash = () => document.querySelector('.game-launch');
const decoded = new Map();

export function setLaunchProgress(value) {
  const screen = splash();
  if (!screen || screen.dataset.launchState === 'error') return;
  const meter = screen.querySelector('progress');
  const percent = Math.max(meter.value, Math.min(100, Math.round(value)));
  if (percent === meter.value) return;
  meter.value = percent;
  screen.style.setProperty('--launch-progress', percent + '%');
  screen.querySelector('.launch-percent').textContent = percent + '%';
}

export function decodeGameImage(source) {
  const url = new URL(source, document.baseURI).href;
  if (!decoded.has(url)) {
    const image = new Image();
    image.src = url;
    const ready = image.decode().then(() => image).catch(error => {
      decoded.delete(url);
      throw new Error('Could not load ' + url, {cause: error});
    });
    decoded.set(url, ready);
  }
  return decoded.get(url);
}

export async function loadLaunchScene(scene, backgrounds = [], start = 65, fonts = []) {
  const images = [...scene.querySelectorAll('img[src]')].map(image => image.decode());
  const art = [...new Set(backgrounds)].map(decodeGameImage);
  const type = fonts.map(font => document.fonts.load(font).catch(() => {}));
  // The illustrated loader can fall back to its solid background and text.
  const splashArt = [...(splash()?.querySelectorAll('img') ?? [])].map(image => image.decode().catch(() => {}));
  const tasks = [...images, ...art, ...type, ...splashArt];
  let complete = 0;
  await Promise.all(tasks.map(async task => {
    await task;
    setLaunchProgress(start + (98 - start) * ++complete / tasks.length);
  }));
}

export function finishLaunch(play) {
  const screen = splash();
  if (!screen) {
    play?.();
    return;
  }
  if (screen.dataset.launchState === 'error') return;
  setLaunchProgress(100);
  if (!play) {
    const game = document.querySelector('[data-launch-inert]');
    if (game) game.inert = false;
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
      delete screen.dataset.launchState;
      showLaunchError();
    }
  }, {once: true});
}

export function showLaunchError() {
  const screen = splash();
  if (!screen) return false;
  screen.dispatchEvent(new Event('launcherror'));
  return true;
}
